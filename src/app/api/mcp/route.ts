/**
 * POST /api/mcp — 술자리 무료 만세력 MCP 서버 (Streamable HTTP, stateless, JSON 응답).
 * 도구: saju_manse · day_ganji · ilju_profile. 계산만 하므로 AI 비용 0.
 * 연결 방법은 /developers 에 있다.
 */
import { NextResponse } from 'next/server';
import { getSeolgiIndex } from '@/lib/saju/server';
import { handleMcpBody, MCP_SERVER_INFO, MCP_TOOLS } from '@/lib/saju/mcp';
import { ATTRIBUTION } from '@/lib/saju/public-api';
import { ATTRIBUTION_HEADERS, CORS_HEADERS, limitOrNull, preflight } from '@/lib/public-api-http';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const limited = await limitOrNull(req);
  if (limited) return limited;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } },
      { status: 400, headers: { ...CORS_HEADERS, ...ATTRIBUTION_HEADERS } },
    );
  }
  const out = handleMcpBody(getSeolgiIndex(), body);
  if (out === null) return new NextResponse(null, { status: 202, headers: CORS_HEADERS });
  return NextResponse.json(out, { headers: { ...CORS_HEADERS, ...ATTRIBUTION_HEADERS } });
}

/** 상태 없는 서버라 SSE 스트림은 열지 않는다. 브라우저로 열면 안내를 보여 준다. */
export async function GET(req: Request) {
  if ((req.headers.get('accept') ?? '').includes('text/event-stream')) {
    return new NextResponse(null, { status: 405, headers: { ...CORS_HEADERS, Allow: 'POST, OPTIONS' } });
  }
  return NextResponse.json(
    {
      server: MCP_SERVER_INFO,
      transport: 'streamable-http (POST JSON-RPC 2.0, stateless)',
      endpoint: `${ATTRIBUTION.site}/api/mcp`,
      tools: MCP_TOOLS.map(t => ({ name: t.name, title: t.title })),
      docs: ATTRIBUTION.docs,
      attribution: ATTRIBUTION,
    },
    { headers: { ...CORS_HEADERS, ...ATTRIBUTION_HEADERS } },
  );
}

export async function DELETE() {
  return new NextResponse(null, { status: 405, headers: { ...CORS_HEADERS, Allow: 'POST, OPTIONS' } });
}

export const OPTIONS = preflight;
