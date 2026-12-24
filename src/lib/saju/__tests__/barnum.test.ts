import { describe, it, expect } from 'vitest';
import { findUniversalLines, judgeSections, judgeReading, isAnchored, findJargon, UNIVERSAL_PER_SECTION, UNIVERSAL_AVG_LIMIT } from '../barnum';
import { monthPicks, flowInputFromFacts, FLOW_DOMAINS } from '../flow';
import { buildPrompt } from '../prompt';
import { calcSajuServer } from '../server';
import { buildFactSheet } from '../factsheet';
import { VOICE_RULES } from '../voice';

/**
 * 골든 셋 — 2026-12-16 "당연한 말이 너무 많다" 피드백을 받은 실제 풀이(2.5.0)에서 뽑은 문장 모양.
 * 누구 생일에나 맞는 문장은 걸리고, 이 차트에 묶인 문장은 안 걸려야 한다.
 */
const UNIVERSAL = [
  '겉으론 단단해 보여도 혼자 있을 땐 책임감에 눌리는 날이 있지?',
  '한번 들은 말은 겉으론 웃어넘겨도 며칠씩 곱씹을 때가 있지?',
  '잘하고도 티를 못 내서 손해 보는 날이 있어.',
  '힘든 걸 말 안 하고 쌓아 두다가 어느 날 갑자기 입을 닫아 버릴 때가 있지?',
  '호감이 있어도 표현은 뒤로 미루다가 타이밍을 놓칠 때가 있잖아.',
  '부탁받으면 거절 못 하고 밥값이 슬쩍 나가잖아.',
  '사람 많은 자리도 즐기는데, 다녀오면 혼자 쉬는 시간이 꼭 필요하잖아.',
  '시동 걸 때 한참 걸리잖아.',
];

const SPECIFIC = [
  '불 기운이 하나도 없어서, 마음먹고도 첫 발을 떼는 데 남들보다 며칠 더 걸려.',
  '2027년 4월쯤 새로 맡는 일이 생기기 쉬워. 그때는 혼자 끌어안지 말고 나눠.',
  '30대 중반까지는 돈이 들어와도 오래 안 머무는 편이야.',
  '흙 기운이 셋이나 겹쳐 있어서, 한번 정한 자리를 잘 안 옮겨.',
  '9월은 계약서 같은 글자 일에서 실수가 나기 쉬운 달이야.',
];

describe('보편 문장 검사 (barnum)', () => {
  it('누구에게나 맞는 단골 공감 문장은 걸린다', () => {
    for (const s of UNIVERSAL) expect(findUniversalLines(s), s).toHaveLength(1);
  });

  it('연도·달·나이·기운 과부족에 묶인 문장은 안 걸린다', () => {
    for (const s of SPECIFIC) {
      expect(isAnchored(s), s).toBe(true);
      expect(findUniversalLines(s), s).toHaveLength(0);
    }
  });

  it('단골 표현이라도 이 차트 근거를 같은 문장에 붙이면 통과', () => {
    expect(findUniversalLines('물 기운이 아예 없어서, 서운한 말을 며칠씩 곱씹는 편이야.')).toHaveLength(0);
  });

  it('"그래서 ~" 는 앞 문장 근거를 이어받고, "~해 봐" 행동 제안은 세지 않는다', () => {
    expect(findUniversalLines('불 기운이 아예 비어 있어. 그래서 시동 걸 때 한참 걸리잖아.')).toHaveLength(0);
    expect(findUniversalLines('불편한 일이 생기면 곱씹기 전에 그날 안에 한 줄로 말해 봐.')).toHaveLength(0);
  });

  it('"지금 기운" 같은 말은 오행 근거로 치지 않는다', () => {
    expect(isAnchored('지금 기운이 좀 떨어져 있잖아.')).toBe(false);
  });

  it('호출자가 넘긴 차트 고유어(바탕 이미지)도 근거로 친다', () => {
    const s = '큰 산처럼 한번 자리 잡으면 잘 안 움직이잖아.';
    expect(findUniversalLines(s)).toHaveLength(1);
    expect(findUniversalLines(s, ['큰 산'])).toHaveLength(0);
  });

  it('섹션 판정: 보편 문장이 허용 개수를 넘으면 over', () => {
    const before = { label: '기질', title: 't', body: UNIVERSAL.slice(0, 4).join(' ') };
    const after = { label: '기질', title: 't', body: [UNIVERSAL[0], ...SPECIFIC.slice(0, 3)].join(' ') };
    const [b, a] = judgeSections([before, after]);
    expect(b.universal.length).toBeGreaterThan(UNIVERSAL_PER_SECTION);
    expect(b.over).toBe(true);
    expect(b.anchored).toBe(false);
    expect(a.over).toBe(false);
    expect(a.anchored).toBe(true);
  });
});

describe('성격 단정 평서문 (2차 강화)', () => {
  it('근거 없이 성격을 못박는 평서문도 보편 문장이다 — 2.6.0 친구 풀이에서 빠졌던 모양', () => {
    for (const s of [
      '팀에서 다들 지쳐서 손 놓을 때쯤 마지막까지 남아 일을 끝내는 사람이 너야.',
      '그 선을 누가 넘으면 화를 내기보다 표정이 딱 굳어 버리는 편이야.',
      '가까운 사람이 밀어붙이면 더 버티는 쪽이야.',
      '처음 보는 사람한테 너는 무던하고 편한 사람이야.',
    ]) expect(findUniversalLines(s), s).toEqual([expect.objectContaining({ why: '성격 단정' })]);
  });
  it('부정형("~편은 아니야")·차트 근거가 붙은 단정은 안 걸린다', () => {
    expect(findUniversalLines('인기가 아예 없는 편은 아니야.')).toHaveLength(0);
    expect(findUniversalLines('불이 없어서 마음에 불이 붙기까지 한참 걸리는 편이야.')).toHaveLength(0);
    expect(findUniversalLines('불처럼 달아오르는 쪽은 아예 없어서 시동이 느린 편이야.')).toHaveLength(0);
  });
});

describe('본문 명리 용어 (findJargon)', () => {
  it('십신·신살 이름을 잡는다 — 2.6.0 친구 풀이 강점 섹션', () => {
    expect(findJargon('장성 기운이 있어서 앞에 서고, 정관이 자리 잡아 믿음을 주고, 귀인이 도와줘.')).toEqual(['장성', '정관', '귀인']);
    expect(findJargon('지금 대운은 내 편 기운이 겹쳐.')).toEqual(['대운']);
    expect(findJargon('병오년에는 불이 들어와.')).toEqual(['병오']);
  });
  it('일상어는 안 잡는다', () => {
    for (const s of ['처음 일주일쯤 답이 느려.', '정해진 틀이 있어.', '한도를 먼저 정해 봐.', '계획을 세운 다음에 움직여.', '통근길에 5분만 걸어 봐.', '삼일간 쉬어.', '상관없어.'])
      expect(findJargon(s), s).toEqual([]);
  });
});

describe('풀이 한 편 판정', () => {
  it('섹션마다 공감 문장을 두 개씩 꽉 채운 풀이는 걸린다 (피드백 받은 2.5.0 풀이 모양)', () => {
    const sec = (i: number) => ({ label: `s${i}`, title: 't', body: [UNIVERSAL[i % 8], UNIVERSAL[(i + 1) % 8], SPECIFIC[i % 5]].join(' ') });
    const r = judgeReading([0, 1, 2, 3, 4].map(sec));
    expect(r.sections.every(v => !v.over)).toBe(true);
    expect(r.over).toBe(true);
  });
  it('공감 문장이 두 섹션에 한 줄꼴이면 통과, 섹션마다 한 줄이면 걸린다 (한도 0.5)', () => {
    expect(UNIVERSAL_AVG_LIMIT).toBe(0.5);
    const mk = (withUniversal: boolean[]) => judgeReading(withUniversal.map((u, i) => ({
      label: `s${i}`, title: 't', body: [...(u ? [UNIVERSAL[i]] : []), SPECIFIC[i], SPECIFIC[i + 1]].join(' '),
    })));
    expect(mk([true, false, true, false]).over).toBe(false);
    expect(mk([true, true, true]).over).toBe(true);
  });
});

describe('풀이 프롬프트 — 이 차트만의 근거를 실제로 넘긴다', () => {
  const fp = calcSajuServer(1990, 6, 15, 14, 'female', 127, 0, 'midnight');

  it('운 흐름 연도표·정해진 달이 user 메시지에 들어간다 (2.5.0 은 계산만 하고 빠뜨렸다)', () => {
    for (const type of ['full', 'love', 'career'] as const) {
      const { user } = buildPrompt(buildFactSheet(fp, 'free', type, {}), { tier: 'free', type, sex: 'female' });
      expect(user, type).toContain('[정해진 시기');
      // 종합은 달을 받지 않는다 — 해와 10년 단위만 (2026-12-24 상품의 계약). 달은 연애운·직업운·새해 운세의 몫
      if (type === 'full') expect(user, type).not.toContain('[정해진 달');
      else expect(user, type).toContain('[정해진 달');
      expect(user, type).toContain('[줄기');
    }
    // 오늘의 사주는 올해·내년 점수 두 줄만 받는다 — 10년 표와 좋은 달은 다른 풀이의 몫
    const today = buildPrompt(buildFactSheet(fp, 'free', 'today', {}), { tier: 'free', type: 'today', sex: 'female' }).user;
    expect(today).toContain('[운 흐름');
    expect(today).not.toContain('[정해진 달');
  });

  it('말투 규칙에 베껴 쓸 공감 예문이 없다 — 예문이 실제 풀이에 그대로 나왔다', () => {
    expect(VOICE_RULES).not.toContain('며칠씩 곱씹는 편이지');
    expect(VOICE_RULES).not.toContain('혼자 쉬는 시간이 꼭 필요하잖아');
    expect(VOICE_RULES).toContain('생일이 전혀 다른 사람');
  });

  it('정해진 달: 영역마다 좋은 달 2개·조심할 달 1개, 같은 사주면 같은 달', () => {
    const fs = buildFactSheet(fp, 'free', 'full', {});
    const inp = flowInputFromFacts(fs, 'female');
    const a = monthPicks(inp, 2027), b = monthPicks(inp, 2027);
    for (const d of FLOW_DOMAINS) {
      expect(a[d].best).toHaveLength(2);
      expect(a[d].best.map(p => p.month)).toEqual(b[d].best.map(p => p.month));
      expect(a[d].best.map(p => p.month)).not.toContain(a[d].worst.month);
    }
  });

  it('종합 풀이엔 [한 해] 블록(그해 등급·들어오는 기운·상하반기)과 이 차트의 [쉬운 말] 사전이 들어간다 — 달 이름은 없다', () => {
    const { user } = buildPrompt(buildFactSheet(fp, 'free', 'full', {}), { tier: 'free', type: 'full', sex: 'female' });
    const from = user.indexOf('[한 해');
    expect(from).toBeGreaterThan(-1);
    const block = user.slice(from, user.indexOf('\n\n', from));
    expect(block).toMatch(/20\d\d년 등급: (아주 좋음|좋음|보통|조심)/);
    expect(block).toMatch(/20\d\d년에 들어오는 기운:/);
    expect(block).toContain('상반기·하반기:');
    expect(block).not.toMatch(/\d{1,2}월/);
    expect(user).toContain('[쉬운 말');
    const love = buildPrompt(buildFactSheet(fp, 'free', 'love', {}), { tier: 'free', type: 'love', sex: 'female' }).user;
    expect(love).not.toContain('[한 해');
  });

  // 2026-12-23 사용자: "용어를 안쓰라는게 아냐. 용어를 쓰되 써야할곳에만 딱 믿음직스럽게 쓰고, 잘 풀어서 설명해주고."
  it('말투 규칙: 제목·본문·해볼 것은 용어 0개, 근거만 두 개까지 쉬운 뜻 먼저', () => {
    expect(VOICE_RULES).toContain('제목·본문·해볼 것에는 명리 용어를 쓰지 마');
    expect(VOICE_RULES).toContain('근거 문단에서는 근거가 되는 용어를 두 개까지');
    expect(VOICE_RULES).toContain('쉬운 뜻을 먼저 말하고 이름은 괄호로 한 번만');
    expect(VOICE_RULES).toContain('귀인');
  });

  it('말투 규칙: 해요체 하나, im-not-ai 번역투 규칙이 붙어 있다', () => {
    expect(VOICE_RULES).toContain('해요체로 써');
    expect(VOICE_RULES).not.toContain('반말로 써');
    expect(VOICE_RULES).toContain('[번역투·AI 티 금지');
  });

  it('정해진 달 이유에 명리 용어 괄호가 새지 않는다', () => {
    const { user } = buildPrompt(buildFactSheet(fp, 'free', 'love', {}), { tier: 'free', type: 'love', sex: 'female' });
    const from = user.indexOf('[정해진 달');
    const block = user.slice(from, user.indexOf('\n\n', from));
    // 연애운은 연애 한 줄 + "일·돈은 여기 없다" 한 줄 (2026-12-24 재료를 풀이마다 갈랐다)
    expect(block.split('\n')).toHaveLength(3);
    expect(block).not.toMatch(/\((정관|편관|정재|편재|식신|상관|정인|편인|비견|겁재|수|목|화|토|금)\)/);
  });
});

describe('풀이마다 재료를 가른다 — 같은 달·해를 네 풀이가 되풀이하지 않게', () => {
  const fp = calcSajuServer(1990, 6, 15, 14, 'female', 127, 0, 'midnight');
  const userOf = (type: 'full' | 'love' | 'career') => buildPrompt(buildFactSheet(fp, 'free', type, {}), { tier: 'free', type, sex: 'female' }).user;
  const picks = (u: string) => u.slice(u.indexOf('[정해진 시기'), u.indexOf('\n\n', u.indexOf('[정해진 시기')));

  it('연애운은 연애만, 직업운은 일·돈만, 종합은 전체만 받는다', () => {
    expect(picks(userOf('love'))).toMatch(/연애가 가장 좋은 해/);
    expect(picks(userOf('love'))).not.toMatch(/재물이|일이 가장|전체가/);
    expect(picks(userOf('career'))).toMatch(/일이 가장 좋은 해/);
    expect(picks(userOf('career'))).not.toMatch(/연애가/);
    expect(picks(userOf('full'))).toMatch(/전체가 가장 좋은 해/);
    expect(picks(userOf('full'))).not.toMatch(/연애가|재물이/);
  });

  it('줄기는 풀이가 달라도 같은 줄이다', () => {
    const stem = (u: string) => u.slice(u.indexOf('[줄기'), u.indexOf('\n\n', u.indexOf('[줄기')));
    expect(stem(userOf('love'))).toBe(stem(userOf('career')));
    expect(stem(userOf('love'))).toBe(stem(userOf('full')));
    expect(stem(userOf('full'))).toMatch(/성격: .+\n- 오행: .+\n- 돈: .+\n- 인연: /);
  });
});
