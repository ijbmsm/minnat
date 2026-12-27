/**
 * 스레드 자동 게시의 글감 — 72종 (60일주 + 12띠). 일주는 하루 한 건, A/B 기간에는 띠 글이 같은 날 한 건 더 (threadsSlotsOnDay). AI 를 쓰지 않는다 (비용 0).
 * 그림: 일주는 사이트의 일주 카드(ilju.ts), 띠는 Higgsfield 로 그린 수묵 그림(public/saju/sumuk/tti-2027/)에 이름과 달을 얹은 띠 카드(og tti-card).
 * 2026-12-25 홍보 플랜: 사용자가 매일 손댈 여력이 없어 "한 번 만들어 두면 도는 것" 만 한다.
 *
 * 문구는 에이전트 + agy 검토를 거쳤다 (2026-12-25 사용자: "말투나 내용들은 언제나 에이전트1 + agy가 검토하고 진행").
 * 검토에서 고친 것: 첫 줄을 이름표가 아니라 읽을 이유로 / "깔고 앉아"(반대 뜻으로 읽힌다) 삭제 / 명사로 끊던 강점 줄을 두 문장으로 /
 * 띠 글에 "2027년은 양의 해" 를 먼저 / 겁주는 말·단정 누그러뜨리기 / "다음 해 1월" → "2028년 1월" + 이유 / 권유 한 줄을 넷으로 돌리기.
 * 2차 검토(둘 다 "고치고 내보냄")에서 고친 것: 겹말·호응 여덟 군데, "자기 관리" 띄어쓰기, 달 설명 줄 자리, 권유의 사실 표현(태어난 시간·무료로 보이는 범위), 띠 첫 줄.
 * 일지 십신 한 줄은 뺐다 — 글을 검토할 때 화면의 값(getBranchSipshin)이 자·오·사·해에서 본기 음양과 달랐다 (2026-12-27 본기 기준으로 고침. 검토를 통과한 72건은 그대로 둔다).
 */
import { BRANCHES, BRANCH_DATA, STEMS, type Stem } from './constants';
import { iljuCard, iljuCardPath } from './ilju';
import { TTI, ttiYear, type Relation, type Tti } from './zodiac-year';

export const THREADS_SITE = 'https://drinkplace.kr';
/** 첫 게시일 (KST). 이날이 0번이다 */
export const THREADS_START = '2026-12-26';
const YEAR = 2027;

export interface ThreadsPost {
  /** 0~71 */
  slot: number;
  kind: 'ilju' | 'tti';
  text: string;
  /** 그림 주소 (공개). 게시물에는 항상 그림이 붙는다 */
  imageUrl: string;
  link: string;
}

/**
 * 일간 열 가지 — 첫 줄(hook: 멈춰 읽게 하는 버릇 한 줄) / 강점 한 문장 / 조심할 장면과 줄일 것 하나.
 * hook 은 일주 페이지의 한 줄(interpret.ts vibe)에서 왔다. 갑·무·정만 검토에서 고쳤다 (앞말과 어긋남 / 부정문으로 시작 / 계와 같은 말).
 * care 의 이유절은 첫 줄과 같은 말이면 뺐다 (정·무·신·임).
 * who(비유 두 문장)는 2026-12-27 부터 글에 넣지 않는다 — 첫 줄과 같은 말을 되풀이했다. 문장은 남겨 둔다.
 */
const STEM_COPY: Record<Stem, { hook: string; who: string; strong: string; care: string }> = {
  갑: { hook: '리더를 안 맡으면 오히려 불안한 타입이에요. 맡으면 끝까지 책임져요.', who: '큰 나무처럼 곧게 자라는 사람이에요. 한번 정하면 잘 꺾이지 않아요.', strong: '추진력과 정직함, 의리가 강점이에요.', care: '고집을 굽히지 않을 때가 있어서, 큰 결정 앞에서는 반대 의견을 한 번 들어 보는 게 좋아요.' },
  을: { hook: '다 맞춰 주는 듯하다가 결국 자기 뜻대로 해요.', who: '덩굴처럼 어디서든 길을 찾아 올라가는 사람이에요. 겉은 부드러워도 속은 단단해요.', strong: '사교성과 공감 능력, 눈치가 강점이에요.', care: '속마음을 잘 안 꺼내서 오해를 사기 쉬워요. 서운한 건 그날 한마디로 말해 두는 게 좋아요.' },
  병: { hook: '모임이 시작되는 순간부터 자연스럽게 주인공이 돼요.', who: '태양처럼 환한 사람이에요. 그 자리에 있는 것만으로 분위기가 살아나요.', strong: '활기와 리더십, 밝은 기운이 강점이에요.', care: '마음이 앞서갈 때가 있어서, 큰돈이 드는 일은 하루 묵혀서 정하는 게 좋아요.' },
  정: { hook: '겉으론 태연한데 밤이 되면 낮에 한 말을 혼자 다시 떠올려요.', who: '촛불처럼 작아도 오래 타는 사람이에요. 한 가지를 깊이 파고들어요.', strong: '집중력과 꼼꼼함, 진심이 강점이에요.', care: '마음에 걸리는 일은 믿는 사람 한 명에게 먼저 털어놓는 게 좋아요.' },
  무: { hook: '한번 자리 잡으면 웬만해선 안 옮겨요. 그래서 곁에 있으면 안심돼요.', who: '큰 산처럼 든든한 사람이에요. 잘 흔들리지 않고 웬만한 일은 다 받아 줘요.', strong: '믿음직함과 인내, 포용력이 강점이에요.', care: '다만 새 제안은 거절하기 전에 한 번 더 들어 보는 게 좋아요.' },
  기: { hook: '말하지 않아도 필요한 걸 알고 미리 챙겨 둬요.', who: '기름진 논밭처럼 넉넉한 사람이에요. 무엇이든 잘 키워 내요.', strong: '실용성과 배려심, 성실함이 강점이에요.', care: '남의 일까지 대신 떠안기 쉬워서, 내 몫이 아닌 걱정은 하나씩 내려놓는 게 좋아요.' },
  경: { hook: '쓴소리를 할 때도 표정 하나 안 변해요.', who: '다듬기 전 원석처럼 단단하고 솔직한 사람이에요. 하고 싶은 말은 하는 편이에요.', strong: '결단력과 정의감, 추진력이 강점이에요.', care: '옳은 말이 차갑게 들릴 때가 있어서, 결론을 말하기 전에 상대 사정을 한 번 묻는 게 좋아요.' },
  신: { hook: '기분이 상해도 티는 안 내는데 절대 잊지 않아요.', who: '잘 다듬은 보석처럼 섬세한 사람이에요. 스스로 정한 기준이 높아요.', strong: '완성도와 미적 감각, 자기 관리가 강점이에요.', care: '지적을 들은 날은 답을 하루 미루는 게 좋아요.' },
  임: { hook: '아이디어는 끝없이 나오는데 실행은 종종 흐지부지돼요.', who: '큰 강처럼 넓고 자유로운 사람이에요. 생각도 행동도 반경이 넓어요.', strong: '창의성과 기획력, 적응력이 강점이에요.', care: '벌인 일 하나는 끝을 보고 다음으로 넘어가는 게 좋아요.' },
  계: { hook: '겉은 조용한데 속에서는 드라마 50부작이 펼쳐져요.', who: '이슬비처럼 조용히 스며드는 사람이에요. 말하지 않아도 분위기를 먼저 읽어요.', strong: '공감과 직관력, 섬세함이 강점이에요.', care: '결정을 미루다 때를 놓치기 쉬워서, 작은 일은 그날 안에 정하는 게 좋아요.' },
};

/** 한글 이름이 다른 낱말과 같은 일주 — 글에서 한자를 함께 적는다 */
const HANJA_WITH_NAME = new Set(['임신', '병신']);

/**
 * 일주 글의 맺음 한 줄 — 넷을 차례로. 읽는 사람 대부분은 그 일주가 아니다 → 항상 "내 일주는 뭘까" 로 넘어가게 쓴다.
 * (예전 "같은 일주여도…" 는 이미 그 일주인 사람에게만 하는 말이었다.) 하나는 2027 쪽으로 보낸다.
 */
const ILJU_INVITE: { line: string; path: string }[] = [
  { line: '내가 태어난 날의 이름은 생일을 넣으면 바로 나와요.', path: '/saju' },
  { line: '떠오르는 사람이 있다면 그 사람 생일을 넣어 보세요. 일주가 바로 나와요. 내 생일을 넣으면 내 일주도 나와요.', path: '/saju' },
  { line: '일주마다 2027년 흐름도 달라져요. 생년월일을 넣으면 내 2027년 키워드와 좋은 달이 바로 나와요.', path: '/saju/2027' },
  { line: '내 얘기 같다면 내 일주부터 확인해 보세요. 생년월일을 넣으면 로그인 없이 바로 나와요.', path: '/saju' },
];

/** 그 띠와 양(2027)의 사이 — {pair} 는 "쥐와 양" 처럼 채운다. 단정하지 않고("~기 쉬워요") 줄일 것 하나로 끝낸다 */
const TTI_RELATION: Record<Relation, string> = {
  본명: '양띠에게는 자기 띠의 해가 돌아와요. 자리나 계획을 다시 살필 일이 생기기 쉬워서, 새 일을 벌이기 전에 하던 일을 먼저 정리하는 게 좋아요.',
  육합: '{pair}은 서로 짝이 되는 사이예요. 사람과 일이 잘 맞물리기 쉬운 해라, 미뤄 둔 부탁이나 제안을 꺼내 보는 게 좋아요.',
  삼합: '{pair}은 한 방향으로 힘을 모으는 사이예요. 하려는 일에 사람이 모이기 쉬운 해라, 혼자 하던 일을 같이 해 보는 게 좋아요.',
  충: '{pair}은 정면으로 마주 보는 사이예요. 이사나 이직처럼 자리가 바뀌기 쉬운 해라, 큰 이동은 한 달쯤 더 알아보고 정하는 게 좋아요.',
  형: '{pair}은 의견이 자주 엇갈리는 사이예요. 조건이 어긋나 고쳐야 할 일이 생길 수 있으니, 서류와 계약은 한 번 더 확인하는 게 좋아요.',
  해: '{pair}은 서운함이 쌓이는 사이예요. 가까운 사람과 오해가 생기기 쉬우니, 서운한 일은 그 주 안에 말로 푸는 게 좋아요.',
  파: '{pair}은 세운 계획이 한 번 틀어지기 쉬운 사이예요. 큰 계획은 미리 다른 길 하나를 정해 두는 게 좋아요.',
  원진: '{pair}은 괜히 서운해지기 쉬운 사이예요. 마음이 상한 날은 말을 조금 아끼고 하루 뒤에 꺼내는 게 좋아요.',
};
const TTI_NO_RELATION = '{pair}은 특별히 묶이지도 부딪히지도 않는 사이예요. 그래서 한 해 전체보다 달마다 다른 흐름이 더 크게 느껴지기 쉬워요.';
const COUNT_WORD = ['', '하나', '둘', '셋', '넷', '다섯'];

/** 띠 카드 그림 버전 — 그림·글자 배치를 바꾸면 올린다 (스레드·CDN 이 옛 그림을 쓰지 않게) */
const TTI_CARD_VERSION = '2'; // 2 (2026-12-27): "맞는 달" → "잘 풀리는 달"
const monthWord = (m: { year: number; month: number }) => (m.year > YEAR ? `${m.year}년 ${m.month}월` : `${m.month}월`);

/** 띠 카드 그림에 얹는 글자 — 게시 글과 같은 계산에서 나온다 (그림과 글이 다른 달을 말하지 않게) */
export function ttiCardLines(tti: Tti): { year: number; good: string; rough: string } {
  const y = ttiYear(tti, YEAR);
  return { year: YEAR, good: y.goodMonths.map(monthWord).join(' · '), rough: y.roughMonths.map(monthWord).join(' · ') };
}

/** 받침이 있으면 "과", 없으면 "와" */
function gwa(word: string): string {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return code >= 0 && code <= 11171 && code % 28 !== 0 ? '과' : '와';
}

/** "잘 풀리는 달 셋과 조심할 달 하나" 의 이음말 — 앞말이 없으면 빈 말 */
function gwaAfter(word: string | undefined): string {
  return word ? `${gwa(word)} ` : '';
}

/** 글 번호(0~71)의 배치 — 다섯 건마다 띠 하나. 올리는 순서는 threadsSlotsOnDay 가 정한다 */
function slotPlan(slot: number): { kind: 'ilju'; i: number } | { kind: 'tti'; i: number } {
  const round = Math.floor(slot / 6), pos = slot % 6;
  return pos === 5 ? { kind: 'tti', i: round } : { kind: 'ilju', i: round * 5 + pos };
}

/** 들어온 길 표식 — 일주 글과 띠 글을 따로 센다 (주간 숫자 화면의 "들어온 길" 에 threads_ilju / threads_tti 로 잡힌다) */
function withFrom(path: string, kind: 'ilju' | 'tti'): string {
  return `${THREADS_SITE}${path}?from=threads_${kind}`;
}

export function threadsPostAt(slot: number): ThreadsPost {
  const s = ((slot % 72) + 72) % 72;
  const plan = slotPlan(s);
  if (plan.kind === 'tti') {
    const t = TTI[plan.i];
    const y = ttiYear(t, YEAR);
    const yearAnimal = BRANCH_DATA[y.yearBranch].animal;
    const rel = y.relations[0];
    const pair = `${t.animal}${gwa(t.animal)} ${yearAnimal}`;
    const months = (list: { year: number; month: number }[]) => list.map(monthWord).join(', ');
    // 2028년 1월이 나온 줄 바로 밑에 이유를 붙인다 (입춘 전이라 사주로는 아직 2027년)
    const monthLine = (label: string, list: { year: number; month: number }[]) => !list.length ? [] : [
      `${label} ${months(list)}이에요.`,
      ...(list.some(m => m.year > YEAR) ? [`${YEAR + 1}년 1월은 입춘 전이라 ${YEAR}년 운에 들어가요.`] : []),
    ];
    const good = COUNT_WORD[y.goodMonths.length], rough = COUNT_WORD[y.roughMonths.length];
    const title = [`${YEAR}년 ${t.name}`, [good ? `잘 풀리는 달 ${good}` : '', rough ? `조심할 달 ${rough}` : ''].filter(Boolean).join(gwaAfter(good))].filter(Boolean).join(', ');
    const monthLines = [...monthLine('띠로 보면 잘 풀리는 달은', y.goodMonths), ...monthLine('조심할 달은', y.roughMonths)].join('\n');
    const lines = [
      title,
      `${YEAR}년은 ${yearAnimal}의 해예요. ${(rel ? TTI_RELATION[rel] : TTI_NO_RELATION).replace('{pair}', pair)}`,
      monthLines,
      // 링크는 생일을 넣는 화면으로 간다 — 예전에는 띠 화면으로 보냈는데 거기에는 입력 칸이 없어서 "넣으면 나와요" 가 한 번에 되지 않았다
      `띠는 여덟 글자 중 한 글자라, 같은 ${t.name}여도 사람마다 좋은 달이 달라요. 생년월일을 넣으면 내 좋은 달이 따로 나와요.`,
    ].filter(Boolean);
    const link = withFrom(`/saju/${YEAR}`, 'tti');
    const imageUrl = `${THREADS_SITE}/api/saju/og?${new URLSearchParams({ variant: 'tti', animal: t.slug, v: TTI_CARD_VERSION }).toString()}`;
    return { slot: s, kind: 'tti', text: `${lines.join('\n\n')}\n\n${link}`, imageUrl, link };
  }
  // 60갑자 순서(갑자 → 을축 → 병인 …)로 돈다 — 천간이 날마다 바뀌어 같은 성격 글이 이어지지 않는다
  const stem = STEMS[plan.i % 10], branch = BRANCHES[plan.i % 12];
  const c = iljuCard(stem, branch);
  const copy = STEM_COPY[stem];
  const invite = ILJU_INVITE[plan.i % ILJU_INVITE.length];
  // 일주 페이지 주소는 한글이라 글에 넣으면 %EA… 로 길게 보인다 → 계산 화면으로 보낸다
  const link = withFrom(invite.path, 'ilju');
  // 첫 줄은 이름표가 아니라 "내 얘기네" 싶은 버릇 한 줄 — 일주 이름을 모르는 사람도 멈춰 읽게 (2026-12-27 사용자: "사람들이 혹할 수 있게?")
  // 둘째 문단의 성향 줄(seat)은 일지에서 나와 일주마다 다르다 — 예전에는 일간 글뿐이라 같은 천간 여섯 일주의 본문이 똑같았다
  // 일주는 띠와 달리 자기 것을 아는 사람이 드물다 — 무엇인지(태어난 날의 이름, 예순 가지)를 먼저 말한다
  // (2026-12-27 사용자: "을축이 뭔지, 누가 뭔지 그런건?"). 그날 태어난 유명인 이름은 넣지 않는다 (사용자: "빼자. 위험")
  // 임신(壬申)·병신(丙申)은 한글만 쓰면 다른 말로 읽힌다 → 이 둘만 한자를 함께 적는다 (검토 지적, 2026-12-27)
  // 한자를 앞에 두고(한자어임이 먼저 보이게), 이름은 한 번만 쓴다 — 셋째 문단 머리는 "이 일주는" 으로 받는다
  const odd = HANJA_WITH_NAME.has(c.pillar);
  const name = odd ? `${c.hanja}(${c.pillar})` : c.pillar;
  const lines = [
    copy.hook,
    `띠가 태어난 해의 이름이라면, 일주는 태어난 날의 이름이에요. 예순 가지가 있고 누구나 그중 하나예요. ${c.nickname}의 날에 태어나면 ${name}일주예요.`,
    `${odd ? '이 일주는' : `${name}일주는`} ${c.seat} ${copy.strong} ${copy.care}`,
    invite.line,
  ];
  return { slot: s, kind: 'ilju', text: `${lines.join('\n\n')}\n\n${link}`, imageUrl: `${THREADS_SITE}${iljuCardPath(stem, branch)}`, link };
}

export type ThreadsTime = 'noon' | 'eve';

/** A/B 기간 — 이 날부터 열두 날 동안 띠 글 열두 건을 하루 한 건씩 같이 올린다 */
export const THREADS_AB_FIRST_DAY = 2;   // 2026-12-28
export const THREADS_AB_DAYS = 12;       // ~ 2027-01-08

const iljuSlot = (i: number) => Math.floor(i / 5) * 6 + (i % 5);   // 일주 i(0~59) → 글 번호
const ttiSlot = (i: number) => i * 6 + 5;                            // 띠 i(0~11) → 글 번호

/**
 * 며칠째(첫 게시일 = 0)의 낮(12:30)·저녁(20:00) 글 번호. 올릴 글이 없는 칸은 null.
 *
 * 일주 글은 첫날부터 60갑자 순서로 하루 한 건이다 (0일째 갑자, 1일째 을축 …).
 *
 * A/B (2026-12-28 ~ 2027-01-08, 사용자: "모르니까 눌러 보는 것보다 아니까 '오 신기하네' 하고 들어오는 사람도 많을 것 같거든"):
 * 그 열두 날은 일주 글(자기 일주를 모르는 채로 읽는다)과 띠 글(누구나 자기 띠를 안다)을 같은 날 한 건씩 올려 날마다 짝지어 견준다.
 *  - 같은 날이라 요일·그날의 일·계정 상태가 같다. 달라지는 것은 올리는 시각뿐이다
 *  - 그래서 시각을 날마다 맞바꾼다 — 짝수 번째 날은 띠가 낮·일주가 저녁, 홀수 번째 날은 반대 (종류마다 낮 6번·저녁 6번)
 *  - 견줄 숫자는 링크 표식(threads_ilju / threads_tti)별 방문자와 생일 입력 수 (/admin/numbers)
 * 띠 글은 열두 건뿐이라 기간이 끝나면 낮 칸은 비운다 (같은 띠 글을 되풀이하지 않는다). 낮 칸에 올릴 새 글감이 생기면 여기에 넣는다.
 * 그 전(0·1일째)은 저녁 한 건뿐이었다.
 */
export function threadsSlotsOnDay(day: number): Record<ThreadsTime, number | null> {
  const ilju = iljuSlot(((day % 60) + 60) % 60);
  const t = day - THREADS_AB_FIRST_DAY;
  if (t < 0 || t >= THREADS_AB_DAYS) return { noon: null, eve: ilju };
  const tti = ttiSlot(t);
  return t % 2 === 0 ? { noon: tti, eve: ilju } : { noon: ilju, eve: tti };
}

/** KST 날짜(YYYY-MM-DD)와 시각 칸 → 그때 올릴 글. 첫 게시일보다 앞이거나 그 칸에 올릴 글이 없으면 null */
export function threadsPostOn(kstDate: string, time: ThreadsTime = 'eve'): ThreadsPost | null {
  const days = Math.round((Date.parse(`${kstDate}T00:00:00Z`) - Date.parse(`${THREADS_START}T00:00:00Z`)) / 86400000);
  if (days < 0) return null;
  const slot = threadsSlotsOnDay(days)[time];
  return slot === null ? null : threadsPostAt(slot);
}
