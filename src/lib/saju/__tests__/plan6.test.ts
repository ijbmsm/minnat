import { describe, expect, it, vi } from 'vitest';
import { dailyAllowance, dailyTryLimit, freeDailyLimit } from '../credits';
import { runPaidReading } from '../pipeline';
import { inviteFreeDecision } from '../paywall/entitle';
import { pickSeenCompat } from '../compat-server';

// 채점표 B1 — AI 가 실패한 풀이는 하루 미리보기 횟수에 세지 않는다. 시도는 따로 묶인다.
describe('B1 하루 횟수는 받은 편만 센다', () => {
  it('받은 편이 상한에 닿아야 막힌다', () => {
    const limit = freeDailyLimit();
    expect(dailyAllowance(limit - 1, limit)).toBe('ok');
    expect(dailyAllowance(limit, limit)).toBe('limit');
  });

  it('시도 상한은 받는 편 수의 두 배다 — 실패가 이어져도 여기서 멈춘다', () => {
    expect(dailyTryLimit(3)).toBe(6);
  });

  const deps = (over: Record<string, unknown>, settle: () => Promise<void>) => ({
    refresh: false, cacheKey: 'k',
    cacheGet: async () => null, cacheSet: async () => {}, cacheDel: async () => {},
    loadSeen: async () => null, onSeen: async () => {}, seenCredit: () => 'seen',
    charge: async () => ({ ok: true as const, credit: 'free', refundable: false, settle }),
    creditMessage: '', refund: async () => {},
    reserveLLM: async () => 'ok' as const, releaseLLM: async () => {},
    callLLM: async () => '[]', parse: () => [{ title: 'a', body: 'b' }],
    save: async () => 'id-1', rewardReferrer: () => {},
    ...over,
  });

  it('풀이가 나오면 한 편으로 센다', async () => {
    const settle = vi.fn(async () => {});
    const r = await runPaidReading(deps({}, settle) as never);
    expect(r.ok).toBe(true);
    expect(settle).toHaveBeenCalledOnce();
  });

  it('AI 호출이 실패하면 세지 않는다', async () => {
    const settle = vi.fn(async () => {});
    const r = await runPaidReading(deps({ callLLM: async () => { throw new Error('boom'); } }, settle) as never);
    expect(r.ok).toBe(false);
    expect(settle).not.toHaveBeenCalled();
  });

  it('AI 응답을 못 읽어도 세지 않는다', async () => {
    const settle = vi.fn(async () => {});
    const r = await runPaidReading(deps({ parse: () => { throw new Error('bad json'); } }, settle) as never);
    expect(r.ok).toBe(false);
    expect(settle).not.toHaveBeenCalled();
  });
});

// 채점표 B2 — 초대 궁합 1회 무료는 기록(풀이 줄)을 지워도 되살아나지 않는다.
describe('B2 초대 무료 1회는 주문으로 남는다', () => {
  const me = { year: 1990, month: 5, day: 17, hour: 14, minute: 0, sex: 'female', longitudeE: 127 };
  const a = { year: 1988, month: 2, day: 3 }, b = { year: 1991, month: 9, day: 9 };
  const mine = ['h-new', 'h-old'];

  it('적어 둔 주문의 두 사람과 같으면 열린다', () => {
    expect(inviteFreeDecision({ record: { subjectHash: 'h-new', partner: '1988-2-3' }, first: null, selfHashes: mine, partner: a })).toEqual({ open: true, record: false });
  });

  it('풀이 줄을 전부 지워도(first 없음) 적어 둔 주문이 있으면 다른 상대는 무료가 아니다', () => {
    expect(inviteFreeDecision({ record: { subjectHash: 'h-new', partner: '1988-2-3' }, first: null, selfHashes: mine, partner: b }).open).toBe(false);
  });

  it('주문이 없던 계정은 남아 있는 가장 오래된 초대 궁합으로 보고, 그것을 적어 둔다', () => {
    const first = { self: me, partner: a };
    expect(inviteFreeDecision({ record: null, first, firstHashes: ['h-new'], selfHashes: mine, partner: a })).toEqual({ open: true, record: true });
    expect(inviteFreeDecision({ record: null, first, firstHashes: ['h-new'], selfHashes: mine, partner: b })).toEqual({ open: false, record: true });
  });

  it('주문도 풀이도 없으면 아니다 (첫 초대인지는 따로 본다)', () => {
    expect(inviteFreeDecision({ record: null, first: null, selfHashes: mine, partner: a })).toEqual({ open: false, record: false });
  });
});

// 채점표 B3 — 산 궁합은 지시문 버전이 올라도 저장된 글 그대로다. 점수가 달라졌을 때만 다시 쓴다.
describe('B3 궁합 저장분 고르기', () => {
  const sec = [{ title: 't', body: 'b' }];
  const rows = [
    { id: 'new', cache_key: 'saju:compat:2.9:lover:A:B', ai_sections: sec, partner: { score: 72 } },
    { id: 'old', cache_key: 'saju:compat:2.3:lover:A:B', ai_sections: sec, partner: {} },
  ];

  it('지금 키로 저장된 글이 있으면 그 글', () => {
    expect(pickSeenCompat(rows, 'saju:compat:2.9:lover:A:B', 72).exact?.id).toBe('new');
  });

  it('버전만 오른 경우 — 점수가 같으면 예전 키의 글을 그대로 쓰고, 그 줄의 키로 이어 간다', () => {
    const r = pickSeenCompat(rows, 'saju:compat:3.0:lover:A:B', 72);
    expect(r.exact).toMatchObject({ id: 'new', key: 'saju:compat:2.9:lover:A:B' });
    expect(r.earlier).toBe(false);
  });

  it('점수가 달라졌으면(기준이 바뀜) 다시 쓴다 — 차감 없이', () => {
    expect(pickSeenCompat(rows, 'saju:compat:3.0:lover:A:B', 80)).toEqual({ exact: null, earlier: true });
  });

  it('점수가 안 적힌 옛 줄뿐이면 다시 쓴다', () => {
    expect(pickSeenCompat([rows[1]], 'saju:compat:3.0:lover:A:B', 72)).toEqual({ exact: null, earlier: true });
  });

  it('본 적이 없으면 아무것도 없다', () => {
    expect(pickSeenCompat([], 'k', 72)).toEqual({ exact: null, earlier: false });
  });
});
