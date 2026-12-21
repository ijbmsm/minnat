/**
 * 사주 엔진 골든 테스트셋
 *
 * 목적: ad-hoc 리뷰로 두더지 잡기 대신 CI가 자동으로 회귀를 잡도록.
 * 케이스 출처: KASI 만세력, 이석영 사주첩경 예제, 직접 계산 검증.
 *
 * 케이스 추가 규칙:
 *  1. 출처 / 계산 근거 주석 필수
 *  2. 경계 케이스 포함 (절기 전후, 자시경계, KST 00:xx, UTC 날짜 롤오버)
 *  3. 결과 변경 시 반드시 출처 재확인 후 수정
 *
 * 주의: 서울(127°E)의 진태양시는 KST보다 약 508min(longitude) + EOT(≈-16~+14) 보정.
 *       "23:00 KST"가 진태양시로 22:XX 亥時가 될 수 있으므로 시주는 KST ≠ 진태양시.
 */

import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, it, expect } from 'vitest';
import {
  buildSeolgiIndex, latestJieBefore, prevJieBefore, nextJieAfter,
  type SeolgiRow,
} from '../seolgi-loader';
import { computeFourPillars, fromKST } from '../engine';
import { equationOfTimeMinutes } from '../eot';
import { lunarToSolar } from '../lunar';
import type { FourPillars } from '../engine';

// ── 절기 인덱스 로드 ──
function loadIndex() {
  const filePath = join(process.cwd(), 'public', 'seolgi.json');
  const rows: SeolgiRow[] = JSON.parse(readFileSync(filePath, 'utf-8'));
  return buildSeolgiIndex(rows);
}
const INDEX = loadIndex();

function calc(
  year: number, month: number, day: number,
  hour: number | null, sex: 'male' | 'female',
  opts: { minute?: number; longitude?: number; rule?: 'midnight' | 'zi_hour' } = {},
): FourPillars {
  const birth = fromKST(
    year, month, day, hour,
    opts.minute ?? 0,
    opts.longitude ?? 127.0,
    opts.rule ?? 'midnight',
    // 이 골든셋은 진태양시(균시차 포함) 계산을 손으로 검산한 케이스다. 사이트 기본값(local_mean)과 별개로 고정한다.
    'true_solar',
  );
  return computeFourPillars(INDEX, birth, sex);
}

// ────────────────────────────────────────────────────────
describe('사주 4주 — 핵심 케이스', () => {

  it('1999-04-04 05:00 KST 수원(127°E) 남 — 병술(丙戌) 일주 (복수 플랫폼 교차검증)', () => {
    // 계산 근거:
    //   UTC = 1999-04-03 20:00
    //   doy(UTC Apr 3) = 93
    //   apparentMin = 1200 + 508 + eot(93) ≈ 1200 + 508 - 1.9 ≈ 1706 > 1440 → dayOffset=+1
    //   solarDate = UTC(Apr 3) + 1 = Apr 4 → gz=(JDN(Apr 4)+49)%60 = 22 → 丙戌
    //   (22%12=10=戌=술, 22%10=2=丙=병)
    //   dayStemIdx=2(丙) → RAT_HOUR[2%5]=RAT_HOUR[2]=4(戊) → 戊子起
    //   solarTime ≈ 04:24 → 寅時(03~05) branch=2 → stem=(4+2)%10=6(庚) → 庚寅
    const fp = calc(1999, 4, 4, 5, 'male', { longitude: 127.0 });
    expect(fp.year.stem).toBe('기');
    expect(fp.year.branch).toBe('묘');
    expect(fp.month.stem).toBe('정');
    expect(fp.month.branch).toBe('묘');
    expect(fp.day.stem).toBe('병');
    expect(fp.day.branch).toBe('술');
    expect(fp.hour?.stem).toBe('경');
    expect(fp.hour?.branch).toBe('인');
  });

  it('2024-01-01 기준점 — 甲子日 (DAY_PILLAR_OFFSET=49 검증)', () => {
    // 근거: offset=49 → JDN(2024-01-01)=2460311, (2460311+49)%60=0 → 甲子(gz=0)
    const fp = calc(2024, 1, 1, 12, 'male');
    expect(fp.day.stem).toBe('갑');
    expect(fp.day.branch).toBe('자');
    expect(fp.day.gz).toBe(0);
  });

  it('60년 주기 — 1924·1984·2044 모두 甲子年', () => {
    // 甲子 = gz=0. 1924년: mod(1924-4,60)=0. 중심 날짜 이용.
    for (const y of [1924, 1984, 2044]) {
      const fp = calc(y, 7, 1, 12, 'male');
      expect(fp.year.stem).toBe('갑');
      expect(fp.year.branch).toBe('자');
    }
  });

  it('KST 00:xx 출생 (UTC 전날) — 일주 날짜 롤오버 검증', () => {
    // 2000-03-05 01:00 KST = 2000-03-04 16:00 UTC
    // doy(UTC Mar 4) = 64. eot(64) ≈ +11.4min
    // apparentMin = 960 + 508 + 11.4 = 1479 → dayOffset=+1 → solarDate = UTC(Mar 4)+1 = Mar 5
    // JDN(2000-03-05)+59 = ? : 이 계산은 KST 날짜(Mar 5) 기준 = UTC 날짜(Mar 4)+1 = Mar 5 → 일치
    // 이전 버그: kstDay(5)+1 = Mar 6 → 틀렸음. 수정 후: utcDay(4)+1 = Mar 5 → 맞음.
    // JDN(2000-03-05) = 2451605+64 = 2451669-ish... 직접 계산 생략, 일간만 확인
    const fp = calc(2000, 3, 5, 1, 'male');
    // 수정 전이면 Mar 6 일주, 수정 후면 Mar 5 일주
    // Mar 5: JDN(2000-03-05)=2451609, (2451609+49)%60 = 2451658%60
    // 2451658/60 = 40860.96... 40860*60=2451600, 나머지=58 → gz=58 → 壬(임)戌(술)
    expect(fp.day.stem).toBe('임');
    expect(fp.day.branch).toBe('술');
  });

});

// ────────────────────────────────────────────────────────
describe('연주 — 입춘 경계', () => {

  it('2024-02-04 입춘 이전 → 癸卯年', () => {
    // 2024 입춘 = 2024-02-04 17:26 KST. 12:00 KST(UTC 03:00) < 입춘(UTC 08:26) → 2023년사주
    const fp = calc(2024, 2, 4, 12, 'male');
    expect(fp.year.stem).toBe('계');
    expect(fp.year.branch).toBe('묘');
  });

  it('2024-02-04 입춘 이후 → 甲辰年', () => {
    // 18:00 KST(UTC 09:00) > 입춘(UTC 08:26) → 2024년사주
    const fp = calc(2024, 2, 4, 18, 'male');
    expect(fp.year.stem).toBe('갑');
    expect(fp.year.branch).toBe('진');
  });

});

// ────────────────────────────────────────────────────────
describe('월주 — 절기 경계', () => {

  it('2024-04-04 청명 이전 → 卯月', () => {
    // 2024 청명 ≈ 2024-04-04 17:02 KST. 12:00 KST < 청명 → 卯月
    const fp = calc(2024, 4, 4, 12, 'male');
    expect(fp.month.branch).toBe('묘');
  });

  it('2024-04-04 청명 이후 → 辰月', () => {
    // 18:00 KST > 청명(17:02) → 辰月
    const fp = calc(2024, 4, 4, 18, 'male');
    expect(fp.month.branch).toBe('진');
  });

  it('오호둔 — 甲年(0) 寅月 → 丙 월간', () => {
    // 1974 = 甲寅년 (mod(1974-4,60)=50, stem=0甲 ✓)
    // 경칩(1974년 ≈ 3월 6일) 이전, 입춘 이후 → 寅月
    // TIGER[0%5]=2(丙), monthOrder=(2-2)%12=0, stem=(2+0)%10=2 → 丙
    const fp = calc(1974, 2, 20, 12, 'male');
    expect(fp.month.stem).toBe('병');
    expect(fp.month.branch).toBe('인');
  });

  it('오호둔 — 乙年(1) 寅月 → 戊 월간', () => {
    // 1975 = 乙卯년, TIGER[1%5]=4(戊)
    const fp = calc(1975, 2, 20, 12, 'male');
    expect(fp.month.stem).toBe('무');
    expect(fp.month.branch).toBe('인');
  });

});

// ────────────────────────────────────────────────────────
describe('시주 — 진태양시 경계', () => {

  it('야자시 — 甲日 진태양시 23시대 → 일주는 甲子 그대로, 시주는 다음 날(乙) 기준 丙子', () => {
    // 2024-01-01 = 甲子日. 23:45 KST → 진태양시 ≈ 23:09 → 子時(야자시).
    // 夜子時: 日柱用當日, 時柱用次日 → 乙일의 子시 = 丙子 (예전 코드는 甲子 로 냈다: 버그)
    const fp = calc(2024, 1, 1, 23, 'male', { minute: 45 });
    expect(fp.day.stem + fp.day.branch).toBe('갑자');
    expect(fp.hour?.stem).toBe('병');
    expect(fp.hour?.branch).toBe('자');
  });

  it('조자시 — 진태양시 00시대 → 그날 일간 기준 子時 (乙丑日 00:4x → 丙子)', () => {
    // 2024-01-02 01:20 KST → 진태양시 ≈ 00:44 → solarDate = 01-02 乙丑日, 子時 → 乙庚→丙子
    const fp = calc(2024, 1, 2, 1, 'male', { minute: 20 });
    expect(fp.day.stem + fp.day.branch).toBe('을축');
    expect(fp.hour?.stem + fp.hour!.branch).toBe('병자');
  });

  it('자시설(zi_hour) — 23시대는 날이 넘어가고 시주는 야자시와 같다', () => {
    const mid = calc(2024, 1, 1, 23, 'male', { minute: 45, rule: 'midnight' });
    const zi  = calc(2024, 1, 1, 23, 'male', { minute: 45, rule: 'zi_hour' });
    expect(zi.day.stem + zi.day.branch).toBe('을축');
    expect(zi.hour!.gz).toBe(mid.hour!.gz);
  });

  it('시지 — 午時 중간(KST 12:00, 진태양시 ~12:30) → branch=6(午)', () => {
    // KST 12:00 → UTC 03:00 → apparentMin = 180+508+eot ≈ 680-700 → hour=11 → 午時(branch=6)
    // floor((680+60)/120)%12 = floor(6.17)%12 = 6 → 午 ✓
    const fp = calc(2024, 6, 1, 12, 'male');
    expect(fp.hour?.branch).toBe('오');
  });

  it('시간 미상(null) → 시주 null', () => {
    const fp = calc(1999, 4, 4, null, 'male');
    expect(fp.hour).toBeNull();
  });

});

// ────────────────────────────────────────────────────────
describe('zi_hour 야자시/조자시', () => {

  it('야자시 — 진태양시 23시대 → zi_hour 모드에서 일주 +1 roll', () => {
    // 2023-01-15 23:50 KST → UTC 14:50 → apparentMin = 890+508+eot(15) ≈ 1389 → hour=23
    // dayOffset=0, solarDate=Jan 15.
    // midnight.day = 癸未(gz=19 기대), zi_hour.day = 甲申(gz=20)
    const midnight = calc(2023, 1, 15, 23, 'male', { minute: 50, rule: 'midnight' });
    const ziHour   = calc(2023, 1, 15, 23, 'male', { minute: 50, rule: 'zi_hour' });
    expect(ziHour.day.gz).toBe((midnight.day.gz + 1) % 60);
    expect(ziHour.trace.dayRolled).toBe(true);
  });

  it('조자시 — 진태양시 00시대 → zi_hour 모드에서 roll 없음', () => {
    // 2023-01-16 01:15 KST → UTC 16:15 → apparentMin = 975+508+eot(16) ≈ 1474 → dayOffset+1
    // solarDate=Jan 17, solarTime.hour=0 → zi_hour 조건(>=23) 미충족 → no extra roll
    const midnight = calc(2023, 1, 16, 1, 'male', { minute: 15, rule: 'midnight' });
    const ziHour   = calc(2023, 1, 16, 1, 'male', { minute: 15, rule: 'zi_hour' });
    expect(ziHour.day.gz).toBe(midnight.day.gz);
    expect(ziHour.trace.dayRolled).toBe(false);
  });

});

// ────────────────────────────────────────────────────────
describe('대운 계산', () => {

  it('양년 남성 → 순행 대운 (월주 +1 순행)', () => {
    // 甲년(양) 남 → 순행
    const fp = calc(1974, 5, 15, 12, 'male');
    const STEMS   = ['갑','을','병','정','무','기','경','신','임','계'];
    const BRANCHES = ['자','축','인','묘','진','사','오','미','신','유','술','해'];
    const ms = STEMS.indexOf(fp.month.stem);
    const mb = BRANCHES.indexOf(fp.month.branch);
    expect(fp.daeun[0].pillar.stem).toBe(STEMS[(ms + 1) % 10]);
    expect(fp.daeun[0].pillar.branch).toBe(BRANCHES[(mb + 1) % 12]);
    expect(fp.daeun[1].pillar.stem).toBe(STEMS[(ms + 2) % 10]);
  });

  it('음년 남성 → 역행 대운 (월주 -1 역행)', () => {
    // 乙년(음) 남 → 역행
    const fp = calc(1975, 5, 15, 12, 'male');
    const STEMS   = ['갑','을','병','정','무','기','경','신','임','계'];
    const BRANCHES = ['자','축','인','묘','진','사','오','미','신','유','술','해'];
    const ms = STEMS.indexOf(fp.month.stem);
    const mb = BRANCHES.indexOf(fp.month.branch);
    expect(fp.daeun[0].pillar.stem).toBe(STEMS[((ms - 1) % 10 + 10) % 10]);
    expect(fp.daeun[0].pillar.branch).toBe(BRANCHES[((mb - 1) % 12 + 12) % 12]);
  });

  it('startDisplayYear ≤ startAge, startMonths ∈ [0,11]', () => {
    const fp = calc(1999, 4, 4, 5, 'male', { longitude: 127.0 });
    const d = fp.daeun[0];
    expect(d.startDisplayYear).toBeLessThanOrEqual(d.startAge);
    expect(d.startMonths).toBeGreaterThanOrEqual(0);
    expect(d.startMonths).toBeLessThanOrEqual(11);
  });

  it('2~8 대운은 startMonths=0 (정확한 10년 간격)', () => {
    const fp = calc(1999, 4, 4, 5, 'male');
    for (let i = 1; i < fp.daeun.length; i++) {
      expect(fp.daeun[i].startMonths).toBe(0);
    }
  });

});

// ────────────────────────────────────────────────────────
describe('seolgi-loader — 이진 탐색 정확성', () => {

  it('prevJieBefore < birthUTC < nextJieAfter (삼중 관계)', () => {
    const testDate = new Date('1999-04-04T20:00:00Z');
    const prev = prevJieBefore(INDEX, testDate);
    const next = nextJieAfter(INDEX, testDate);
    expect(new Date(prev.instant_utc).getTime()).toBeLessThan(testDate.getTime());
    expect(new Date(next.instant_utc).getTime()).toBeGreaterThan(testDate.getTime());
  });

  it('prevJieBefore — 2020년 전체 절기 사이 중간값 전수 검증', () => {
    // 버그 수정 전: 경로 추적형 second가 절기를 건너뛸 수 있었음
    // 수정 후: bestIdx 직접 탐색 → 모든 절기 구간에서 prevJieBefore = latestJieBefore
    const jies2020 = INDEX.jie.filter(r => r.instant_utc.startsWith('2020'));
    for (let i = 1; i < jies2020.length; i++) {
      const t1 = new Date(jies2020[i - 1].instant_utc).getTime();
      const t2 = new Date(jies2020[i].instant_utc).getTime();
      const mid = new Date(t1 + (t2 - t1) / 2);
      const prev   = prevJieBefore(INDEX, mid);
      const latest = latestJieBefore(INDEX, mid);
      // 두 절기 사이 중간점: prevJieBefore와 latestJieBefore 동일해야 함
      expect(prev.instant_utc).toBe(latest.instant_utc);
    }
  });

  it('nextJieAfter > latestJieBefore (연속 절기 순서 불변)', () => {
    const dates = [
      '1990-01-01T00:00:00Z', '2000-06-15T12:00:00Z',
      '2024-02-04T00:00:00Z', '2100-01-01T00:00:00Z',
    ];
    for (const ds of dates) {
      const d = new Date(ds);
      const latest = latestJieBefore(INDEX, d);
      const next   = nextJieAfter(INDEX, d);
      expect(new Date(latest.instant_utc).getTime())
        .toBeLessThan(new Date(next.instant_utc).getTime());
    }
  });

});

// ────────────────────────────────────────────────────────
describe('EOT (균시차) 수치 범위', () => {

  it('연중 균시차 -17 ~ +17분 이내 (Spencer 근사 실제 범위)', () => {
    // Spencer 공식 실제 범위: 약 -16.4 ~ +14.3분
    for (let doy = 1; doy <= 365; doy++) {
      const eot = equationOfTimeMinutes(doy);
      expect(eot).toBeGreaterThan(-17);
      expect(eot).toBeLessThan(17);
    }
  });

  it('극점 — doy=43 근처(약 -14.6min)와 doy=306 근처(약 +16.4min)', () => {
    // Spencer 공식: 최대 음수 ≈ doy=43(2월 중순), 최대 양수 ≈ doy=306(11월 초)
    const earlyMin = equationOfTimeMinutes(43);   // ≈ -14.6
    const lateMax  = equationOfTimeMinutes(306);  // ≈ +16.4
    expect(earlyMin).toBeLessThan(-10);
    expect(lateMax).toBeGreaterThan(10);
  });

  it('춘분(doy=81)에서 cos항 주도 — EOT ≈ -7.5min', () => {
    // B=0일 때: 9.87*sin(0) - 7.53*cos(0) - 1.5*sin(0) = -7.53
    const eot = equationOfTimeMinutes(81);
    expect(eot).toBeCloseTo(-7.53, 0); // 소수점 0자리까지 (±0.5min)
  });

});

// ────────────────────────────────────────────────────────
describe('연주 입춘 경계 — ±30분 정밀 케이스', () => {

  it('입춘 -30분 KST 16:56 → 癸卯年 (이전 사주년)', () => {
    // 2024 입춘 = 2024-02-04 17:26 KST = UTC 08:26
    // 16:56 KST = UTC 07:56 < 입춘 UTC 08:26 → 전년(2023) = 癸卯
    const fp = calc(2024, 2, 4, 16, 'male', { minute: 56 });
    expect(fp.year.stem).toBe('계');
    expect(fp.year.branch).toBe('묘');
  });

  it('입춘 +30분 KST 17:56 → 甲辰年 (당해 사주년)', () => {
    // 17:56 KST = UTC 08:56 > 입춘 UTC 08:26 → 당해(2024) = 甲辰
    const fp = calc(2024, 2, 4, 17, 'male', { minute: 56 });
    expect(fp.year.stem).toBe('갑');
    expect(fp.year.branch).toBe('진');
  });

});

// ────────────────────────────────────────────────────────
describe('월주 — 子月·丑月 오호둔 10케이스', () => {

  // 子月 = 대설(~12/7) 이후, 소한(~1/5) 이전. 12/10 사용.
  // monthOrder(子=0) = (0-2+12)%12=10. stem=(startStem+10)%10.
  // TIGER=[2,4,6,8,0] (甲己·乙庚·丙辛·丁壬·戊癸 → 2·4·6·8·0)

  it('甲年(1984) 子月 → 丙子', () => {
    // 1984: gz=0=甲, TIGER[0%5=0]=2. stem=(2+10)%10=2=병
    const fp = calc(1984, 12, 10, 12, 'male');
    expect(fp.year.stem).toBe('갑');
    expect(fp.month.branch).toBe('자');
    expect(fp.month.stem).toBe('병');
  });

  it('乙年(1985) 子月 → 戊子', () => {
    // 1985: gz=1=乙, TIGER[1%5=1]=4. stem=(4+10)%10=4=무
    const fp = calc(1985, 12, 10, 12, 'male');
    expect(fp.year.stem).toBe('을');
    expect(fp.month.branch).toBe('자');
    expect(fp.month.stem).toBe('무');
  });

  it('丙年(1986) 子月 → 庚子', () => {
    // 1986: gz=2=丙, TIGER[2%5=2]=6. stem=(6+10)%10=6=경
    const fp = calc(1986, 12, 10, 12, 'male');
    expect(fp.year.stem).toBe('병');
    expect(fp.month.branch).toBe('자');
    expect(fp.month.stem).toBe('경');
  });

  it('丁年(1987) 子月 → 壬子', () => {
    // 1987: gz=3=丁, TIGER[3%5=3]=8. stem=(8+10)%10=8=임
    const fp = calc(1987, 12, 10, 12, 'male');
    expect(fp.year.stem).toBe('정');
    expect(fp.month.branch).toBe('자');
    expect(fp.month.stem).toBe('임');
  });

  it('戊年(1988) 子月 → 甲子', () => {
    // 1988: gz=4=戊, TIGER[4%5=4]=0. stem=(0+10)%10=0=갑
    const fp = calc(1988, 12, 10, 12, 'male');
    expect(fp.year.stem).toBe('무');
    expect(fp.month.branch).toBe('자');
    expect(fp.month.stem).toBe('갑');
  });

  // 丑月 = 소한(~1/5) 이후, 입춘(~2/4) 이전. 1/10 사용.
  // monthOrder(丑=1) = (1-2+12)%12=11. stem=(startStem+11)%10.
  // Jan 10은 입춘 이전 → 사주년 = 전 캘린더 연도.

  it('甲年(1984) 丑月 → 丁丑 (1985년 1월 사주년=甲)', () => {
    // 1985-01-10 → 입춘(~2/4) 이전 → 사주년=1984(甲). stem=(2+11)%10=3=정
    const fp = calc(1985, 1, 10, 12, 'male');
    expect(fp.year.stem).toBe('갑');
    expect(fp.month.branch).toBe('축');
    expect(fp.month.stem).toBe('정');
  });

  it('乙年(1985) 丑月 → 己丑 (1986년 1월 사주년=乙)', () => {
    // stem=(4+11)%10=5=기
    const fp = calc(1986, 1, 10, 12, 'male');
    expect(fp.year.stem).toBe('을');
    expect(fp.month.branch).toBe('축');
    expect(fp.month.stem).toBe('기');
  });

  it('丙年(1986) 丑月 → 辛丑 (1987년 1월 사주년=丙)', () => {
    // stem=(6+11)%10=7=신
    const fp = calc(1987, 1, 10, 12, 'male');
    expect(fp.year.stem).toBe('병');
    expect(fp.month.branch).toBe('축');
    expect(fp.month.stem).toBe('신');
  });

  it('丁年(1987) 丑月 → 癸丑 (1988년 1월 사주년=丁)', () => {
    // stem=(8+11)%10=9=계
    const fp = calc(1988, 1, 10, 12, 'male');
    expect(fp.year.stem).toBe('정');
    expect(fp.month.branch).toBe('축');
    expect(fp.month.stem).toBe('계');
  });

  it('戊年(1988) 丑月 → 乙丑 (1989년 1월 사주년=戊)', () => {
    // stem=(0+11)%10=1=을
    const fp = calc(1989, 1, 10, 12, 'male');
    expect(fp.year.stem).toBe('무');
    expect(fp.month.branch).toBe('축');
    expect(fp.month.stem).toBe('을');
  });

});

// ────────────────────────────────────────────────────────
describe('경도 차이 — 진태양시 시주 분파', () => {

  it('서울(127°E) vs 부산(129°E) — 동일 KST 05:30에서 시주 분파', () => {
    // 1999-04-04 05:30 KST, doy(UTC Apr3)=93, EOT(93)≈-3.7min
    // 127°E: apparentMin=1230+508-3.7=1734.3 → solar=294.3min=4:54 → 寅時(branch=2) → 庚寅
    // 129°E: apparentMin=1230+516-3.7=1742.3 → solar=302.3min=5:02 → 卯時(branch=3) → 辛卯
    const seoul = calc(1999, 4, 4, 5, 'male', { minute: 30, longitude: 127.0 });
    const busan = calc(1999, 4, 4, 5, 'male', { minute: 30, longitude: 129.0 });
    expect(seoul.hour?.branch).toBe('인');  // 寅時
    expect(busan.hour?.branch).toBe('묘');  // 卯時
  });

});

// ────────────────────────────────────────────────────────
describe('seolgi.json 범위 — 1880년 조기 생년', () => {

  it('1880-03-15 → 庚辰年 己卯月 (seolgi 최초 경계 정상 처리)', () => {
    // seolgi.json 시작: 1880-01-05 21:40 UTC (소한).
    // 경칩 1880-03-05 04:02 UTC 이후, 청명 이전 → 卯月(branch=3).
    // 사주년: 입춘 1880-02-04 09:29 UTC 이후 → 1880년 = 庚辰(gz=16).
    // 庚年 TIGER[6%5=1]=4(戊), 卯月order=(3-2)%12=1, stem=(4+1)%10=5=己 → 己卯月.
    const fp = calc(1880, 3, 15, 12, 'male');
    expect(fp.year.stem).toBe('경');
    expect(fp.year.branch).toBe('진');
    expect(fp.month.branch).toBe('묘');
    expect(fp.month.stem).toBe('기');
  });

});

// ────────────────────────────────────────────────────────
describe('절기 boundary_caution 플래그', () => {

  it('boundary_caution=true 절기 직후 출생 → trace.boundaryCaution=true', () => {
    // seolgi.json: 1881-04-04T15:30:00Z 청명이 boundary_caution=true
    // 1881-04-05 12:00 KST = UTC 03:00 → latestJieBefore = 청명(boundary=true)
    const fp = calc(1881, 4, 5, 12, 'male');
    expect(fp.trace.boundaryCaution).toBe(true);
  });

  it('일반 출생 → trace.boundaryCaution=false', () => {
    // 1999-04-04: 정묘월(boundary_caution=false)
    const fp = calc(1999, 4, 4, 5, 'male');
    expect(fp.trace.boundaryCaution).toBe(false);
  });

});

// ────────────────────────────────────────────────────────
describe('음력 입력 — lunarToSolar 변환 후 4주 검증', () => {

  it('음력 1999년 2월 18일 = 양력 4월 4일 → 丙戌日', () => {
    // 음력 → 양력 변환 후 동일 일주 결과 확인
    const solar = lunarToSolar(1999, 2, 18);
    expect(solar).toMatchObject({ year: 1999, month: 4, day: 4 });
    const fp = calc(solar.year, solar.month, solar.day, 5, 'male', { longitude: 127.0 });
    expect(fp.day.stem).toBe('병');
    expect(fp.day.branch).toBe('술');
  });

  it('음력 2024년 1월 1일 = 양력 2월 10일 → 甲辰年 丙寅月', () => {
    // 2024 설날 = 양력 2024-02-10. 입춘 이후(2/4) → 甲辰年.
    // 입춘 이후 경칩(3/5) 이전 → 寅月. 甲年 寅月 = 丙寅.
    const solar = lunarToSolar(2024, 1, 1);
    expect(solar).toMatchObject({ year: 2024, month: 2, day: 10 });
    const fp = calc(solar.year, solar.month, solar.day, 12, 'male');
    expect(fp.year.stem).toBe('갑');
    expect(fp.year.branch).toBe('진');
    expect(fp.month.branch).toBe('인');
    expect(fp.month.stem).toBe('병');
  });

});

// ────────────────────────────────────────────────────────
describe('표준시·서머타임 이력 보정 (tzdata Asia/Seoul)', () => {

  it('1987-07-15 00:30 (서머타임 UTC+10) — 시주 亥, 일주는 7/14 진태양시 기준', () => {
    // 시계 00:30 KDT = UTC 7/14 14:30 → apparent = 870+508+eot(195≈-6) ≈ 1372 → 22:52 → 亥時, solarDate 7/14
    // 보정 없이 +9 로 계산하면 UTC 15:30 → 1432 → 23:52 → 子時 로 시주가 바뀐다
    const fp = calc(1987, 7, 15, 0, 'male', { minute: 30 });
    expect(fp.hour?.branch).toBe('해');
    expect(fp.trace.effectiveSolarDate).toEqual({ year: 1987, month: 7, day: 14 });
    expect(fp.trace.birthUTC).toBe('1987-07-14T14:30:00.000Z');
    expect(fp.trace.tzAdjust).toContain('서머타임');
  });

  it('1986-07-15 00:30 (대조군, 표준 +9) — 시주 子', () => {
    const fp = calc(1986, 7, 15, 0, 'male', { minute: 30 });
    expect(fp.hour?.branch).toBe('자');
    expect(fp.trace.tzAdjust).toBeNull();
  });

  it('1955-06-01 03:45 (서머타임 UTC+9:30) — 시주 丑 (보정 없으면 寅)', () => {
    // 시계 03:45 KDT(+9:30) = UTC 5/31 18:15 → apparent = 1095+508+eot(151≈+2) ≈ 1605 → +1일 02:45 → 丑時
    // 보정 없이 +9 면 UTC 18:45 → 1635 → 03:15 → 寅時
    const fp = calc(1955, 6, 1, 3, 'female', { minute: 45 });
    expect(fp.hour?.branch).toBe('축');
    expect(fp.trace.tzAdjust).toContain('UTC+9:30');
  });

  it('1958-01-15 12:00 (표준시 UTC+8:30) — birthUTC 03:30Z, 라벨 표시', () => {
    const fp = calc(1958, 1, 15, 12, 'male');
    expect(fp.trace.birthUTC).toBe('1958-01-15T03:30:00.000Z');
    expect(fp.trace.tzAdjust).toContain('UTC+8:30');
  });

  it('시간 미상 입력은 보정 라벨을 붙이지 않는다 (날짜만 사용)', () => {
    const fp = calc(1987, 7, 15, null, 'male');
    expect(fp.trace.tzAdjust).toBeNull();
    expect(fp.hour).toBeNull();
  });
});
