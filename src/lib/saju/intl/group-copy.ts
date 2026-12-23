/**
 * 단톡방 궁합(Group chemistry) 영어·일본어 문구. 계산은 한국어판과 같다 (group.ts · kundali.ts · situations.ts).
 * 한국어 판정 문장(chemi.ts VERDICT, group.ts LANDMINE_LINE …)은 단계(CompatLevel)로 다시 고른다.
 */
import type { CompatLevel } from '../compat';
import type { DrinkRole } from '../situations';
import type { GroupMember } from '../group';
import type { Element } from '../constants';
import { STEM_DATA, type Branch, type Stem } from '../constants';
import { BRANCH_INTL } from './names';
import type { Lang } from './locale';

type L = Record<Lang, string>;

export const LEVEL_INTL: Record<CompatLevel, L> = {
  '천생연분': { en: 'Soulmates', ja: '最高の相性' },
  '좋음':     { en: 'Great match', ja: '好相性' },
  '보통':     { en: 'Half and half', ja: 'ふつう' },
  '노력 필요': { en: 'Takes effort', ja: '努力が必要' },
  '주의':     { en: 'Handle with care', ja: '要注意' },
};

/** 친구 사이 판정 한 줄 (chemi.ts VERDICT.friend 와 같은 단계) */
export const PAIR_LINE: Record<CompatLevel, L> = {
  '천생연분': { en: 'When these two meet, a second round is a given.', ja: 'この二人が会えば、二次会は当たり前。' },
  '좋음':     { en: 'They can go months without texting and still be close.', ja: '連絡しなくても長く続く仲。' },
  '보통':     { en: 'Half in sync, half not.', ja: '合うところ半分、合わないところ半分。' },
  '노력 필요': { en: 'They clash now and then, but one drink fixes it.', ja: 'たまにぶつかっても、一杯飲めば元どおり。' },
  '주의':     { en: 'Maybe skip the one-on-one drinks.', ja: '二人きりで飲むのはほどほどに。' },
};

/** 제일 덜 맞는 둘 (group.ts LANDMINE_LINE 과 같은 단계) */
export const LOW_LINE: Record<CompatLevel, L> = {
  '천생연분': { en: 'No landmines here. Even the lowest pair gets along great.', ja: 'この部屋に地雷はなし。いちばん低い二人も相性抜群。' },
  '좋음':     { en: 'No landmines here. Even the lowest pair is fine.', ja: 'この部屋に地雷はなし。いちばん低い二人も無難です。' },
  '보통':     { en: 'If these two pick the menu, it will take a while.', ja: 'この二人がメニューを選ぶと時間がかかります。' },
  '노력 필요': { en: 'Leave them alone and it goes quiet. Seat someone between them.', ja: '二人きりにすると静かになります。間に誰か座らせて。' },
  '주의':     { en: 'Put them on the same team and the game never ends.', ja: '同じチームにするとゲームが終わりません。' },
};

export const ROLE_INTL: Record<DrinkRole, { label: L; line: L }> = {
  mood:      { label: { en: 'Mood maker', ja: 'ムードメーカー' }, line: { en: 'Always the one giving the toast.', ja: '乾杯の音頭はいつもこの人。' } },
  treasurer: { label: { en: 'Treasurer', ja: '会計係' }, line: { en: 'Fastest at splitting the bill.', ja: '割り勘の計算がいちばん早い。' } },
  second:    { label: { en: 'Next-bar instigator', ja: '二次会言い出し係' }, line: { en: 'Checks the menu, not the last train.', ja: '終電より次の店のメニューを見ている。' } },
  taxi:      { label: { en: 'Gets everyone home', ja: 'タクシー手配係' }, line: { en: 'Keeps asking if everyone got home safe.', ja: 'みんな無事に帰れたか最後まで確認する。' } },
};

/** 오늘 계산할 사람의 이유 (group.ts pickPayer 와 같은 순서) */
export function payerWhy(m: Pick<GroupMember, 'money' | 'pals'>, lang: Lang): string {
  if (m.money > 0) return lang === 'en'
    ? `Has the most "money" characters in their chart (${m.money}).`
    : `命式の「お金」の文字（財星）がいちばん多いです（${m.money}つ）。`;
  if (m.pals > 0) return lang === 'en'
    ? `Has the most "friend" characters in their chart (${m.pals}).`
    : `命式の「仲間」の文字（比劫）がいちばん多いです（${m.pals}つ）。`;
  return lang === 'en' ? 'Nobody stands out, so the first one in pays.' : '差がないので、最初に入った人が払います。';
}

export function kundaliLineIntl(total: number, lang: Lang): string {
  if (lang === 'ja') {
    if (total >= 32) return 'インド式ではほぼ満点です。長く気楽に付き合える二人です。';
    if (total >= 25) return 'インド式でも相性のいい二人です。';
    if (total >= 18) return 'インド式の合格ライン（18点）は超えています。';
    return 'インド式の合格ライン（18点）は下回りますが、友達として付き合うには十分です。';
  }
  if (total >= 32) return 'Almost a perfect score the Indian way. An easy pair to stay close with for a long time.';
  if (total >= 25) return 'A strong match the Indian way too.';
  if (total >= 18) return 'Above the Indian pass mark of 18.';
  return 'Below the Indian pass mark of 18. Still plenty for a friendship.';
}

const COLOR_WORD: Record<Element, L> = {
  목: { en: 'Blue', ja: '青い' }, 화: { en: 'Red', ja: '赤い' }, 토: { en: 'Golden', ja: '黄金の' },
  금: { en: 'White', ja: '白い' }, 수: { en: 'Black', ja: '黒い' },
};

/** "Black Snake" / "黒い蛇" — 한국어 일주 별명(ilju.ts)과 같은 규칙: 일간 오행 색 + 일지 동물 */
export function nicknameIntl(stem: Stem, branch: Branch, lang: Lang): string {
  const color = COLOR_WORD[STEM_DATA[stem].element][lang];
  const animal = BRANCH_INTL[branch].animal[lang];
  return lang === 'en' ? `${color} ${animal}` : `${color}${animal}`;
}

/** 예시 방 이름 — 같은 생일 4명(group-server.ts EXAMPLE) 을 외국 독자에게 읽히는 이름으로 */
export const EXAMPLE_NAMES: Record<Lang, string[]> = {
  en: ['Jisoo', 'Minho', 'Seoyeon', 'Taehyun'],
  ja: ['ジス', 'ミンホ', 'ソヨン', 'テヒョン'],
};

export interface GroupCopy {
  title: string; metaTitle: string; description: string; lead: string;
  roomName: string; roomNameHint: string; optional: string;
  yourName: string; yourNameHint: string;
  time: string; timeUnknown: string; city: string;
  create: string; join: string; busy: string; privacy: string;
  errName: string; errDate: string;
  showExample: string; hideExample: string; exampleNote: (names: string) => string;
  best: string; worst: string; landmine: string; payer: string; roles: string;
  allPairs: (n: number) => string; fold: string;
  india: string; indiaSame: string; indiaBest: string;
  footnote: string; footnoteIndia: string; footnoteUnsure: string;
  roomTitle: (t: string) => string; members: (n: number, max: number) => string;
  inRoom: string; me: string; needMore: (n: number) => string; expired: string;
  share: string; shareBtn: string; shareText: (t: string) => string; copy: string; copied: string;
  leave: string; leaveConfirm: string; defaultRoom: string;
  err: Record<number, string>; errNet: string;
  about: string[];
}

export const GROUP_COPY: Record<Lang, GroupCopy> = {
  en: {
    title: 'Group Chemistry — Korean Saju for Friends',
    metaTitle: 'Group Chemistry Test for Friends — Korean Saju + Indian 36-Point Match (K-Saju)',
    description: 'Make a room, share the link and let 3 to 8 friends add their birthdays. See who matches best, the landmine pair, who pays tonight and everyone\'s animal type. Free, no sign-up.',
    lead: 'In Korea, friends drop a saju link in the group chat and argue about the results. Make a room, share it, and once three people are in you see the whole group\'s chemistry.',
    roomName: 'Room name', roomNameHint: 'e.g. College friends', optional: '(optional)',
    yourName: 'Your name', yourNameHint: 'The name your friends use',
    time: 'Birth time', timeUnknown: "Don't know", city: 'Birth city',
    create: 'Make a room', join: 'Join this room', busy: 'One moment…',
    privacy: 'No sign-up. Everyone adds only their own birthday. Birthdays are used for the calculation and not stored.',
    errName: 'Please add your name.', errDate: 'Please enter a real birth date.',
    showExample: 'See an example result', hideExample: 'Hide example',
    exampleNote: (n) => `An example with four made-up people: ${n}`,
    best: 'Best match', worst: 'Lowest match', landmine: 'Landmine pair', payer: 'Pays tonight', roles: 'Animal types · roles at the table',
    allPairs: (n) => `See all ${n} pairs`, fold: 'Hide',
    india: 'Indian match', indiaSame: 'The Indian way agrees: same top pair. ', indiaBest: 'Top pair the Indian way:',
    footnote: 'The % comes from each person\'s day pillar and five elements. It is a fun number, the same one the Korean site uses.',
    footnoteIndia: 'The 36-point score is the Indian kundli (ashta koota) match, based on where the moon was at birth. It is meant for marriage, so between friends it is just for fun.',
    footnoteUnsure: '"~" means no birth time was given, so noon was used. The moon moves about one sign-section a day, so the score can change with the real time.',
    roomTitle: (t) => `${t} chemistry`, members: (n, max) => `${n} of ${max} in`,
    inRoom: 'In the room · animal type', me: 'You', needMore: (n) => `Results show from 3 people. ${n} more to go.`,
    expired: 'This room has ended. Make a new one and share it again.',
    share: 'Share the link with your group', shareBtn: 'Share', shareText: (t) => `Check our ${t} chemistry. Just add your birthday.`, copy: 'Copy link', copied: 'Copied',
    leave: 'Leave this room', leaveConfirm: 'Take your seat out of this room?', defaultRoom: 'Our group',
    err: { 400: 'Please check the birthday.', 404: 'This room does not exist.', 409: 'The room is full (8 people).', 410: 'This room has ended.', 429: 'Too many tries today. Please come back tomorrow.', 500: 'Something went wrong. Please try again.' },
    errNet: 'The connection dropped. Please try again.',
    about: [
      'Korean saju looks at the characters of your birth day to see how two people fit. For a group, every pair is scored and the best, the lowest and the role each person plays at the table come out.',
      'We also add the Indian 36-point (ashta koota) match from the moon\'s position, so you can see when two traditions agree.',
    ],
  },
  ja: {
    title: 'グループ相性 — 友達と韓国式四柱推命',
    metaTitle: 'グループ相性診断｜韓国式四柱推命＋インド式36点（K-サジュ）',
    description: '部屋を作ってリンクを送るだけ。3〜8人の誕生日で、いちばん相性のいい二人、地雷コンビ、今日おごる人、みんなの動物タイプがわかります。無料・登録不要。',
    lead: '韓国では、グループチャットにサジュのリンクを投げて盛り上がるのが定番。部屋を作って共有し、3人そろえばグループ全体の相性が見られます。',
    roomName: '部屋の名前', roomNameHint: '例）大学の同期', optional: '（なくてもOK）',
    yourName: 'あなたの名前', yourNameHint: '友達が呼ぶ名前',
    time: '生まれた時刻', timeUnknown: 'わからない', city: '出生地',
    create: '部屋を作る', join: 'この部屋に入る', busy: '少々お待ちください…',
    privacy: '登録不要。それぞれ自分の誕生日だけを入れます。誕生日は計算にだけ使い、保存しません。',
    errName: '名前を入れてください。', errDate: '実在する生年月日を入れてください。',
    showExample: '結果の例を見る', hideExample: '例を閉じる',
    exampleNote: (n) => `架空の4人で作った例：${n}`,
    best: 'いちばん相性のいい二人', worst: 'いちばん相性の低い二人', landmine: '地雷コンビ', payer: '今日おごる人', roles: '動物タイプ・飲み会での役割',
    allPairs: (n) => `${n}組すべて見る`, fold: '閉じる',
    india: 'インド式相性', indiaSame: 'インド式でもこの二人が1位。', indiaBest: 'インド式の1位は',
    footnote: '％は日柱と五行から出した遊びの数字です。韓国語版と同じ計算です。',
    footnoteIndia: '36点はインドのクンダリ（アシュタ・クータ）方式。生まれた瞬間の月の位置で8項目を見ます。本来は結婚の相性なので、友達同士なら遊び感覚で。',
    footnoteUnsure: '「約」は時刻がわからず正午で計算した点数です。月は1日で一区画ほど動くので、実際の時刻で変わることがあります。',
    roomTitle: (t) => `${t}の相性`, members: (n, max) => `${max}人中${n}人が参加`,
    inRoom: '参加者・動物タイプ', me: 'あなた', needMore: (n) => `3人から結果が出ます。あと${n}人。`,
    expired: '終了した部屋です。新しく作って、もう一度共有してください。',
    share: 'グループにリンクを送る', shareBtn: '共有する', shareText: (t) => `${t}の相性を見に来て。誕生日を入れるだけ。`, copy: 'リンクをコピー', copied: 'コピーしました',
    leave: 'この部屋から抜ける', leaveConfirm: 'この部屋から自分の席を外しますか？', defaultRoom: 'わたしたち',
    err: { 400: '誕生日を確認してください。', 404: 'この部屋はありません。', 409: '満員です（8人）。', 410: '終了した部屋です。', 429: '今日はこれ以上できません。明日また試してください。', 500: 'うまくいきませんでした。もう一度お試しください。' },
    errNet: '接続が切れました。もう一度お試しください。',
    about: [
      '韓国式四柱推命では、生まれた日の文字で二人の相性を見ます。グループでは全ペアを採点し、いちばん合う二人、いちばん低い二人、飲み会での役割がわかります。',
      'さらに月の位置から出すインド式36点（アシュタ・クータ）も並べるので、二つの伝統の答えが一致するかも見られます。',
    ],
  },
};
