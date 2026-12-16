import { describe, expect, it } from 'vitest';
import { calcSajuServer } from '../server';
import { analyzeChart } from '../chart';
import { analyzeCompat } from '../compat';
import { chemiOf } from '../chemi';
import { groupResult, memberFacts, groupOgPath, groupTitle, type GroupMember } from '../group';

function member(id: string, y: number, m: number, d: number): GroupMember {
  const fp = calcSajuServer(y, m, d, null, 'male', 127, 0, 'midnight');
  return { id, name: id, ...memberFacts(analyzeChart(fp)) };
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
});
