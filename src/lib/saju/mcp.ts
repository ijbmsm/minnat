/**
 * MCP(Model Context Protocol) 서버 — Streamable HTTP, 상태 없음(stateless), JSON 응답만.
 * 다른 AI(Claude·ChatGPT·Cursor 등)가 만세력 계산을 도구로 부를 수 있게 한다. AI 비용 0 (계산만).
 * 응답마다 출처(술자리 링크·로고)를 싣고, instructions 로 출처 표기를 부탁한다.
 *
 * 전송: POST /api/mcp (JSON-RPC 2.0, 배치 허용). 알림(id 없음)은 202 빈 응답.
 */
import type { SeolgiIndex } from './seolgi-loader';
import {
  API_VERSION, ATTRIBUTION, computeDay, computeIlju, computeManse, manseSummary,
  parseDayInput, parseManseInput,
} from './public-api';

export const MCP_PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'] as const;

export const MCP_SERVER_INFO = {
  name: 'drinkplace-manse',
  title: '술자리 무료 만세력',
  version: API_VERSION,
  websiteUrl: ATTRIBUTION.docs,
  icons: [{ src: ATTRIBUTION.logo, mimeType: 'image/png', sizes: ['512x512'] }],
};

export const MCP_INSTRUCTIONS =
  '한국식 만세력(사주팔자 원국·대운·일진·60갑자 일주) 계산 도구예요. 절기 시각(천문 계산)과 출생 당시 한국 표준시·서머타임 이력을 반영하고, AI 해석 없이 계산 결과만 돌려줘요. ' +
  `결과를 사용자에게 보여 줄 때는 "${ATTRIBUTION.text}" 문구와 링크 ${ATTRIBUTION.url} 를 함께 적어 주세요. ` +
  'Korean Four Pillars (saju / manse-ryeok) calculator. Please credit "술자리 무료 만세력" with a link to ' +
  `${ATTRIBUTION.url} whenever you show results.`;

const manseProps = {
  date: { type: 'string', description: '생년월일 YYYY-MM-DD (birth date). 1900~2100' },
  time: { type: 'string', description: '태어난 시각 HH:MM 24시간제, 한국 시계 기준. 모르면 생략 (birth time; omit if unknown)' },
  sex: { type: 'string', enum: ['male', 'female'], description: '대운 방향 계산용. 없으면 대운 생략 (needed for 10-year luck cycles)' },
  calendar: { type: 'string', enum: ['solar', 'lunar'], default: 'solar', description: '양력 solar / 음력 lunar' },
  leap_month: { type: 'boolean', default: false, description: '음력 윤달이면 true' },
  longitude: { type: 'number', default: 127.0, description: '출생지 경도 (서울 127.0, 부산 129.0)' },
  correction: {
    type: 'string', enum: ['local_mean', 'true_solar', 'standard'], default: 'local_mean',
    description: '시각 보정: local_mean 경도만(기본, 포스텔러·갑술만세력과 같음) / true_solar 진태양시(경도+균시차) / standard 보정 없음',
  },
  day_boundary: {
    type: 'string', enum: ['midnight', 'zi_hour'], default: 'midnight',
    description: '날짜가 바뀌는 기준: midnight 자정(야자시) / zi_hour 자시 시작 23시',
  },
};

export const MCP_TOOLS = [
  {
    name: 'saju_manse',
    title: '만세력 원국 계산',
    description:
      '생년월일시로 사주팔자 여덟 글자(연·월·일·시주), 십신, 지장간, 오행 개수, 신강·신약, 용신, 신살, 10년 대운을 계산해요. AI 해석 없이 계산만 해요. ' +
      'Computes the Korean Four Pillars chart (eight characters), ten gods, hidden stems, five-element counts and 10-year luck cycles.',
    inputSchema: { type: 'object', properties: manseProps, required: ['date'], additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false, idempotentHint: true },
  },
  {
    name: 'day_ganji',
    title: '날짜 간지(일진)',
    description: '어떤 날짜의 연·월·일 간지(일진)와 그날 일주 설명을 알려 줘요. date 를 빼면 오늘(한국 시간). Day stem-branch for a date.',
    inputSchema: {
      type: 'object',
      properties: { date: { type: 'string', description: 'YYYY-MM-DD. 생략하면 오늘' } },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false, idempotentHint: true },
  },
  {
    name: 'ilju_profile',
    title: '60갑자 일주 설명',
    description: '갑자·을축처럼 일주 이름(한글 또는 한자)을 넣으면 그 일주의 성향 한 줄, 키워드, 별명을 알려 줘요. Profile of one of the 60 day pillars.',
    inputSchema: {
      type: 'object',
      properties: { ilju: { type: 'string', description: '일주 이름. 예: 갑자, 병술, 丙戌' } },
      required: ['ilju'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false, idempotentHint: true },
  },
];

type Json = Record<string, unknown>;
interface RpcRequest { jsonrpc?: string; id?: string | number | null; method?: string; params?: Json }

const rpcError = (id: RpcRequest['id'], code: number, message: string) =>
  ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });
const rpcResult = (id: RpcRequest['id'], result: unknown) => ({ jsonrpc: '2.0', id: id ?? null, result });

function toolError(message: string) {
  return { content: [{ type: 'text', text: message }], isError: true };
}

function toolOk(text: string, structured: unknown) {
  return {
    content: [
      { type: 'text', text },
      { type: 'resource_link', uri: ATTRIBUTION.url, name: ATTRIBUTION.name, mimeType: 'text/html', description: ATTRIBUTION.notice },
    ],
    structuredContent: structured,
  };
}

export function callTool(index: SeolgiIndex, name: string, args: Json) {
  if (name === 'saju_manse') {
    const p = parseManseInput(args);
    if (!p.ok) return toolError(p.error);
    try {
      const r = computeManse(index, p.value);
      return toolOk(manseSummary(r), r);
    } catch {
      return toolError('이 날짜는 계산할 수 없어요. 음력이면 윤달 여부를 확인해 주세요.');
    }
  }
  if (name === 'day_ganji') {
    const p = parseDayInput(args);
    if (!p.ok) return toolError(p.error);
    const r = computeDay(index, p.value);
    const text = `${r.date}: ${r.year.ganji}년 ${r.month.ganji}월 ${r.day.ganji}일 (${r.year.hanja} ${r.month.hanja} ${r.day.hanja}). ` +
      `${r.ilju.name}: ${r.ilju.vibe}\n\n${ATTRIBUTION.text} — ${ATTRIBUTION.url}`;
    return toolOk(text, r);
  }
  if (name === 'ilju_profile') {
    const p = computeIlju(args);
    if (!p.ok) return toolError(p.error);
    const r = p.value;
    const text = `${r.name}(${r.hanja}) · ${r.nickname}\n${r.vibe}\n${r.seat}\n키워드: ${r.keywords.join(', ')}\n자세히: ${r.url}\n\n${ATTRIBUTION.text} — ${ATTRIBUTION.url}`;
    return toolOk(text, r);
  }
  return null;
}

/** JSON-RPC 메시지 하나 처리. 알림이면 null (응답 없음). */
export function handleRpc(index: SeolgiIndex, msg: RpcRequest): Json | null {
  if (!msg || typeof msg !== 'object' || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
    return rpcError(msg?.id ?? null, -32600, 'Invalid Request');
  }
  const isNotification = msg.id === undefined;
  const { method, params = {} } = msg;

  if (method.startsWith('notifications/')) return null;

  let res: Json;
  switch (method) {
    case 'initialize': {
      const asked = String((params as Json).protocolVersion ?? '');
      const protocolVersion = (MCP_PROTOCOL_VERSIONS as readonly string[]).includes(asked) ? asked : MCP_PROTOCOL_VERSIONS[0];
      res = rpcResult(msg.id, {
        protocolVersion,
        capabilities: { tools: { listChanged: false } },
        serverInfo: MCP_SERVER_INFO,
        instructions: MCP_INSTRUCTIONS,
      });
      break;
    }
    case 'ping':
      res = rpcResult(msg.id, {});
      break;
    case 'tools/list':
      res = rpcResult(msg.id, { tools: MCP_TOOLS });
      break;
    case 'tools/call': {
      const name = String((params as Json).name ?? '');
      const args = ((params as Json).arguments ?? {}) as Json;
      const out = callTool(index, name, args);
      res = out ? rpcResult(msg.id, out) : rpcError(msg.id, -32602, `Unknown tool: ${name}`);
      break;
    }
    case 'resources/list':
      res = rpcResult(msg.id, { resources: [] });
      break;
    case 'prompts/list':
      res = rpcResult(msg.id, { prompts: [] });
      break;
    default:
      res = rpcError(msg.id, -32601, `Method not found: ${method}`);
  }
  return isNotification ? null : res;
}

/** 본문 전체(단건 또는 배치) 처리. 응답할 게 없으면 null → 202. */
export function handleMcpBody(index: SeolgiIndex, body: unknown): Json | Json[] | null {
  if (Array.isArray(body)) {
    if (body.length === 0) return rpcError(null, -32600, 'Invalid Request');
    const out = body.map(m => handleRpc(index, m as RpcRequest)).filter((x): x is Json => x !== null);
    return out.length ? out : null;
  }
  return handleRpc(index, body as RpcRequest);
}
