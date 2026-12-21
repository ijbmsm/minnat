import { describe, it, expect } from 'vitest';
import { getSeolgiIndex } from '../server';
import { computeManse, computeDay, computeIlju, parseManseInput, ATTRIBUTION } from '../public-api';
import { handleMcpBody, MCP_TOOLS } from '../mcp';

const idx = getSeolgiIndex();
const manse = (raw: Record<string, unknown>) => {
  const p = parseManseInput(raw);
  if (!p.ok) throw new Error(p.error);
  return computeManse(idx, p.value);
};

describe('공개 만세력 API', () => {
  it('기준점 1999-04-04 05:00 남 — 병술일주, 사이트와 같은 원국', () => {
    const r = manse({ date: '1999-04-04', time: '05:00', sex: 'male' });
    expect(r.pillars.day?.hanja).toBe('丙戌');
    expect(r.eightCharacters).toBe('庚寅 丙戌 丁卯 己卯'); // 시 일 월 년
    expect(r.daeun?.[0].ganji).toBe('병인');
    expect(r.attribution.url).toBe(ATTRIBUTION.url);
  });

  // 2026-12-20 갑술만세력(동경 127도30분 표준시 기준, 균시차 없음)과 대조: 乙卯 戊戌 丙戌 乙亥, 대운 8세 乙酉
  it('1995-11-03 07:28 — 연·월·일주와 대운은 갑술만세력과 같고, 시주만 보정 방식에 따라 갈린다', () => {
    const local = manse({ date: '1995-11-03', time: '07:28', sex: 'male', correction: 'local_mean' });
    expect(local.eightCharacters).toBe('乙卯 戊戌 丙戌 乙亥');
    expect(local.daeun?.[0].ganji).toBe('을유');
    expect(local.daeun?.[0].startAge).toBe(8); // 대운수 — 갑술만세력과 같은 숫자
    const byDefault = manse({ date: '1995-11-03', time: '07:28', sex: 'male' });
    expect(byDefault.eightCharacters).toBe(local.eightCharacters); // 기본값 = local_mean (2026-12-21)
    const trueSolar = manse({ date: '1995-11-03', time: '07:28', sex: 'male', correction: 'true_solar' });
    expect(trueSolar.eightCharacters).toBe('丙辰 戊戌 丙戌 乙亥'); // 11월 초 균시차 +16분 → 07:12 진태양시 → 辰시
  });

  it('시간 모름이면 시주가 비고, 성별이 없으면 대운을 빼고 답한다', () => {
    const r = manse({ date: '1999-04-04' });
    expect(r.pillars.hour).toBeNull();
    expect(r.eightCharacters.startsWith('--')).toBe(true);
    expect(r.daeun).toBeNull();
  });

  it('잘못된 입력은 계산 전에 막는다', () => {
    expect(parseManseInput({ date: '1999/04/04' }).ok).toBe(false);
    expect(parseManseInput({ date: '1800-01-01' }).ok).toBe(false);
    expect(parseManseInput({ date: '1999-04-04', time: '25:00' }).ok).toBe(false);
    expect(parseManseInput({ date: '1999-04-04', correction: 'x' }).ok).toBe(false);
    expect(parseManseInput({ date: '1999-04-04', sex: '여자' }).ok).toBe(true);
  });

  it('날짜 간지·일주 설명', () => {
    expect(computeDay(idx, { year: 1999, month: 4, day: 4 }).day.hanja).toBe('丙戌');
    const i = computeIlju({ ilju: '丙戌' });
    expect(i.ok && i.value.name).toBe('병술일주');
    expect(computeIlju({ ilju: '갑축' }).ok).toBe(false);
  });
});

describe('MCP 서버', () => {
  it('initialize 는 요청한 프로토콜 버전을 받아 주고 instructions 에 출처를 넣는다', () => {
    const r = handleMcpBody(idx, { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26' } }) as Record<string, any>;
    expect(r.result.protocolVersion).toBe('2025-03-26');
    expect(r.result.instructions).toContain(ATTRIBUTION.url);
  });

  it('알림에는 답하지 않는다 (202)', () => {
    expect(handleMcpBody(idx, { jsonrpc: '2.0', method: 'notifications/initialized' })).toBeNull();
  });

  it('도구 세 개, 호출 결과에 출처 링크', () => {
    const list = handleMcpBody(idx, { jsonrpc: '2.0', id: 2, method: 'tools/list' }) as Record<string, any>;
    expect(list.result.tools.map((t: { name: string }) => t.name)).toEqual(MCP_TOOLS.map(t => t.name));
    const call = handleMcpBody(idx, {
      jsonrpc: '2.0', id: 3, method: 'tools/call',
      params: { name: 'saju_manse', arguments: { date: '1999-04-04', time: '05:00', sex: 'male' } },
    }) as Record<string, any>;
    expect(call.result.content[0].text).toContain(ATTRIBUTION.url);
    expect(call.result.structuredContent.pillars.day.hanja).toBe('丙戌');
  });

  it('없는 도구·메서드는 JSON-RPC 오류', () => {
    const a = handleMcpBody(idx, { jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'x' } }) as Record<string, any>;
    expect(a.error.code).toBe(-32602);
    const b = handleMcpBody(idx, { jsonrpc: '2.0', id: 5, method: 'nope' }) as Record<string, any>;
    expect(b.error.code).toBe(-32601);
  });
});
