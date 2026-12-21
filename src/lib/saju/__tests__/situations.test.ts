import { describe, expect, it } from 'vitest';
import { calcSajuServer } from '../server';
import { analyzeChart } from '../chart';
import { memberFacts, pairChemi, type GroupMember } from '../group';
import { situationsOf, bestSituation, drinkRoleOf, drinkRoleTitle, DRINK_ROLE, SITUATIONS } from '../situations';

function member(y: number, m: number, d: number, sex: 'male' | 'female', id = `${y}${m}${d}`): GroupMember {
  const fp = calcSajuServer(y, m, d, null, sex);
  return { id, name: id, ...memberFacts(analyzeChart(fp)), moon: null };
}

describe('상황별 궁합', () => {
  const a = member(1993, 5, 21, 'male');
  const b = member(1994, 11, 3, 'female');

  it('세 상황이 순서대로 나오고 술자리는 단톡방 짝 점수와 같다', () => {
    const ss = situationsOf(a, b);
    expect(ss.map((s) => s.key)).toEqual(SITUATIONS.map((s) => s.key));
    expect(ss[0].pct).toBe(pairChemi(a, b).pct);
    for (const s of ss) {
      expect(s.pct).toBeGreaterThanOrEqual(0);
      expect(s.pct).toBeLessThanOrEqual(100);
      expect(s.line.length).toBeGreaterThan(0);
    }
  });

  it('같은 두 사람이면 늘 같은 결과, 순서 바꿔도 점수는 같다', () => {
    expect(situationsOf(a, b)).toEqual(situationsOf(a, b));
    expect(situationsOf(b, a).map((s) => s.pct)).toEqual(situationsOf(a, b).map((s) => s.pct));
  });

  it('bestSituation 은 제일 높은 상황', () => {
    const ss = situationsOf(a, b);
    expect(bestSituation(ss).pct).toBe(Math.max(...ss.map((s) => s.pct)));
  });
});

describe('술자리 역할', () => {
  it('네 역할이 고르게 나온다 (각 15% 이상)', () => {
    const cnt: Record<string, number> = {};
    let n = 0;
    for (let t = Date.UTC(1970, 0, 1); t < Date.UTC(2004, 0, 1); t += 13 * 86400000) {
      const d = new Date(t);
      const m = member(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), n % 2 ? 'male' : 'female');
      const r = drinkRoleOf(m);
      cnt[r] = (cnt[r] ?? 0) + 1;
      n++;
    }
    for (const role of Object.keys(DRINK_ROLE)) expect((cnt[role] ?? 0) / n).toBeGreaterThan(0.15);
  });

  it('제목에 일주 별명과 역할이 들어간다', () => {
    const t = drinkRoleTitle(member(1994, 11, 3, 'female'));
    expect(t.nickname.length).toBeGreaterThan(0);
    expect(t.label).toBe(DRINK_ROLE[t.role].label);
  });

  it('무서운 말은 안 쓴다', () => {
    const words = Object.values(DRINK_ROLE).flatMap((r) => [r.label, r.line]).join(' ');
    expect(words).not.toMatch(/파탄|이별|불행|죽|망/);
  });
});
