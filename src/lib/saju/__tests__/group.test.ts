import { describe, expect, it } from 'vitest';
import { calcSajuServer } from '../server';
import { analyzeChart } from '../chart';
import { analyzeCompat } from '../compat';
import { chemiOf } from '../chemi';
import { groupResult, memberFacts, groupOgPath, groupTitle, type GroupMember } from '../group';
import { moonFacts } from '../kundali';

function member(id: string, y: number, m: number, d: number): GroupMember {
  const fp = calcSajuServer(y, m, d, null, 'male', 127, 0, 'midnight');
  // 정오 KST 의 달자리 (시각 모름과 같은 기준)
  return { id, name: id, ...memberFacts(analyzeChart(fp)), moon: moonFacts(Date.UTC(y, m - 1, d, 3)) };
}

describe('group', () => {
  const ms = [member('가', 1994, 11, 3), member('나', 1995, 3, 14), member('다', 1990, 7, 21), member('라', 1997, 1, 9)];

  it('needs 3 people', () => {
    expect(groupResult(ms.slice(0, 2))).toBeNull();
    expect(groupResult(ms.slice(0, 3))?.pairs).toHaveLength(3);
  });

  it('every pair once, best first', () => {
    const r = groupResult(ms)!;
    expect(r.pairs).toHaveLength(6);
    expect(r.best.pct).toBeGreaterThanOrEqual(r.worst.pct);
    expect(r.payer.idx).toBeGreaterThanOrEqual(0);
    expect(r.payer.why.length).toBeGreaterThan(0);
  });

  it('pair % matches the 1:1 friend chemi', () => {
    const fa = calcSajuServer(1994, 11, 3, null, 'male', 127, 0, 'midnight');
    const fb = calcSajuServer(1995, 3, 14, null, 'male', 127, 0, 'midnight');
    const one = chemiOf(analyzeCompat(fa, fb, { relation: 'friend' }).analysis, 'friend');
    const r = groupResult(ms)!;
    const p = r.pairs.find((x) => x.a === 0 && x.b === 1)!;
    expect(p.pct).toBe(one.pct);
  });

  it('payer prefers more 재성', () => {
    const base = ms.slice(0, 3).map((m) => ({ ...m, money: 0, pals: 0 }));
    base[2].money = 2;
    expect(groupResult(base)!.payer.idx).toBe(2);
    base[2].money = 0; base[1].pals = 1;
    expect(groupResult(base)!.payer.idx).toBe(1);
  });

  it('title and og path', () => {
    expect(groupTitle('')).toBe('우리 단톡방');
    expect(groupOgPath('동기들', ms.slice(0, 2))).toContain('variant=group');
  });

  it('36점 궁합이 짝마다 붙고, 1등은 제일 높은 짝', () => {
    const r = groupResult(ms)!;
    for (const p of r.pairs) {
      expect(p.kundali).not.toBeNull();
      expect(p.kundali!.total).toBeGreaterThanOrEqual(0);
      expect(p.kundali!.total).toBeLessThanOrEqual(36);
    }
    const top = Math.max(...r.pairs.map((p) => p.kundali!.total));
    expect(r.kundaliBest!.kundali!.total).toBe(top);
  });

  it('달자리 없는 사람(055 전에 들어온 사람)이 있으면 그 짝만 36점이 빠진다', () => {
    const old = ms.map((m, i) => (i === 0 ? { ...m, moon: null } : m));
    const r = groupResult(old)!;
    expect(r.pairs.filter((p) => p.kundali === null)).toHaveLength(3);
    expect(r.kundaliBest).not.toBeNull();
    expect(groupResult(ms.map((m) => ({ ...m, moon: null })))!.kundaliBest).toBeNull();
  });
});
