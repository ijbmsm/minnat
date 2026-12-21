/**
 * 사주 용어의 영어·일본어 이름과 짧은 설명.
 * 한국어 용어를 소리만 옮기면 외국인은 못 읽는다 — 이름 + 무슨 뜻인지 한 줄을 늘 같이 붙인다.
 * 일본어는 일본 四柱推命 에서 쓰는 이름(比肩·印綬 등)을 따른다. 일본 독자는 이미 아는 말이다.
 */
import type { Stem, Branch, Element, Sipshin } from '../constants';
import type { Lang } from './locale';

type L<T = string> = Record<Lang, T>;

export const STEM_SLUG: Record<Stem, string> = {
  갑: 'yang-wood', 을: 'yin-wood', 병: 'yang-fire', 정: 'yin-fire', 무: 'yang-earth',
  기: 'yin-earth', 경: 'yang-metal', 신: 'yin-metal', 임: 'yang-water', 계: 'yin-water',
};
export const SLUG_STEM: Record<string, Stem> = Object.fromEntries(
  Object.entries(STEM_SLUG).map(([k, v]) => [v, k as Stem]),
);

export const STEM_INTL: Record<Stem, { hanja: string; roman: string; name: L; image: L }> = {
  갑: { hanja: '甲', roman: 'Gap',    name: { en: 'Yang Wood',  ja: '甲（きのえ）' },     image: { en: 'a tall tree',          ja: '大樹' } },
  을: { hanja: '乙', roman: 'Eul',    name: { en: 'Yin Wood',   ja: '乙（きのと）' },     image: { en: 'flowers and vines',    ja: '草花・つる' } },
  병: { hanja: '丙', roman: 'Byeong', name: { en: 'Yang Fire',  ja: '丙（ひのえ）' },     image: { en: 'the sun',              ja: '太陽' } },
  정: { hanja: '丁', roman: 'Jeong',  name: { en: 'Yin Fire',   ja: '丁（ひのと）' },     image: { en: 'a candle flame',       ja: 'ともしび' } },
  무: { hanja: '戊', roman: 'Mu',     name: { en: 'Yang Earth', ja: '戊（つちのえ）' },   image: { en: 'a mountain',           ja: '山' } },
  기: { hanja: '己', roman: 'Gi',     name: { en: 'Yin Earth',  ja: '己（つちのと）' },   image: { en: 'a field of soil',      ja: '田畑の土' } },
  경: { hanja: '庚', roman: 'Gyeong', name: { en: 'Yang Metal', ja: '庚（かのえ）' },     image: { en: 'raw iron ore',         ja: '鉄・原石' } },
  신: { hanja: '辛', roman: 'Sin',    name: { en: 'Yin Metal',  ja: '辛（かのと）' },     image: { en: 'a cut jewel',          ja: '宝石' } },
  임: { hanja: '壬', roman: 'Im',     name: { en: 'Yang Water', ja: '壬（みずのえ）' },   image: { en: 'the ocean',            ja: '大海・大河' } },
  계: { hanja: '癸', roman: 'Gye',    name: { en: 'Yin Water',  ja: '癸（みずのと）' },   image: { en: 'rain and dew',         ja: '雨・露' } },
};

export const BRANCH_INTL: Record<Branch, { hanja: string; roman: string; animal: L; name: L }> = {
  자: { hanja: '子', roman: 'Ja',   animal: { en: 'Rat',     ja: 'ネズミ' },   name: { en: 'Rat',     ja: '子（ね）' } },
  축: { hanja: '丑', roman: 'Chuk', animal: { en: 'Ox',      ja: '牛' },       name: { en: 'Ox',      ja: '丑（うし）' } },
  인: { hanja: '寅', roman: 'In',   animal: { en: 'Tiger',   ja: '虎' },       name: { en: 'Tiger',   ja: '寅（とら）' } },
  묘: { hanja: '卯', roman: 'Myo',  animal: { en: 'Rabbit',  ja: 'ウサギ' },   name: { en: 'Rabbit',  ja: '卯（う）' } },
  진: { hanja: '辰', roman: 'Jin',  animal: { en: 'Dragon',  ja: '竜' },       name: { en: 'Dragon',  ja: '辰（たつ）' } },
  사: { hanja: '巳', roman: 'Sa',   animal: { en: 'Snake',   ja: '蛇' },       name: { en: 'Snake',   ja: '巳（み）' } },
  오: { hanja: '午', roman: 'O',    animal: { en: 'Horse',   ja: '馬' },       name: { en: 'Horse',   ja: '午（うま）' } },
  미: { hanja: '未', roman: 'Mi',   animal: { en: 'Goat',    ja: '羊' },       name: { en: 'Goat',    ja: '未（ひつじ）' } },
  신: { hanja: '申', roman: 'Sin',  animal: { en: 'Monkey',  ja: '猿' },       name: { en: 'Monkey',  ja: '申（さる）' } },
  유: { hanja: '酉', roman: 'Yu',   animal: { en: 'Rooster', ja: '鶏' },       name: { en: 'Rooster', ja: '酉（とり）' } },
  술: { hanja: '戌', roman: 'Sul',  animal: { en: 'Dog',     ja: '犬' },       name: { en: 'Dog',     ja: '戌（いぬ）' } },
  해: { hanja: '亥', roman: 'Hae',  animal: { en: 'Pig',     ja: '猪' },       name: { en: 'Pig',     ja: '亥（い）' } },
};

export const ELEMENT_INTL: Record<Element, {
  hanja: string; name: L; key: 'wood' | 'fire' | 'earth' | 'metal' | 'water';
  /** 이 기운이 맡는 것 */
  gist: L;
  /** 하나도 없을 때 */
  lack: L;
  /** 너무 많을 때 */
  excess: L;
  /** 한국 사주에서 흔히 말하는 행운의 색·방향 */
  lucky: L;
}> = {
  목: {
    hanja: '木', key: 'wood', name: { en: 'Wood', ja: '木（もく）' },
    gist: { en: 'growth, plans and new starts', ja: '成長・計画・始まり' },
    lack: {
      en: 'Starting things can feel heavy. Small daily habits and time outdoors help you get moving.',
      ja: '物事を始めるのが重く感じがち。小さな習慣や外に出る時間が背中を押してくれます。',
    },
    excess: {
      en: 'Lots of plans at once. Finishing one before the next keeps the energy from scattering.',
      ja: '計画が一度にあふれがち。ひとつ終えてから次へ進むと力が散りません。',
    },
    lucky: { en: 'green, east, mornings', ja: '緑・東・朝' },
  },
  화: {
    hanja: '火', key: 'fire', name: { en: 'Fire', ja: '火（か）' },
    gist: { en: 'passion, visibility and warmth', ja: '情熱・表現・ぬくもり' },
    lack: {
      en: 'You may hold back from showing what you can do. Speaking up a little earlier pays off.',
      ja: '自分の力を見せるのを控えがち。少し早めに声を上げると報われます。',
    },
    excess: {
      en: 'Big bursts of energy that burn out fast. Rest is part of the plan, not a break from it.',
      ja: '勢いは強いけれど燃え尽きやすい。休むことも計画のうちです。',
    },
    lucky: { en: 'red, south, midday', ja: '赤・南・昼' },
  },
  토: {
    hanja: '土', key: 'earth', name: { en: 'Earth', ja: '土（ど）' },
    gist: { en: 'stability, trust and patience', ja: '安定・信頼・忍耐' },
    lack: {
      en: 'Routines can slip. A fixed place and time for the important things keeps you grounded.',
      ja: '生活のリズムが崩れやすい。大事なことに決まった場所と時間を作ると落ち着きます。',
    },
    excess: {
      en: 'Comfortable can turn into stuck. One small change a month keeps things fresh.',
      ja: '居心地のよさが停滞に変わりがち。月にひとつ小さな変化を。',
    },
    lucky: { en: 'yellow and beige, the center, between seasons', ja: '黄色・ベージュ・中央・季節の変わり目' },
  },
  금: {
    hanja: '金', key: 'metal', name: { en: 'Metal', ja: '金（ごん）' },
    gist: { en: 'decisions, standards and focus', ja: '決断・基準・集中' },
    lack: {
      en: 'Saying no can be hard. Writing down your own rules makes decisions lighter.',
      ja: '断るのが苦手になりがち。自分のルールを書き出すと決断が楽になります。',
    },
    excess: {
      en: 'High standards can sound sharp to others. Leading with one kind word softens it.',
      ja: '基準の高さが厳しく聞こえることも。ひとこと優しい言葉を先に。',
    },
    lucky: { en: 'white and silver, west, evenings', ja: '白・銀・西・夕方' },
  },
  수: {
    hanja: '水', key: 'water', name: { en: 'Water', ja: '水（すい）' },
    gist: { en: 'wisdom, flexibility and rest', ja: '知恵・柔軟さ・休息' },
    lack: {
      en: 'You may push through without pausing. Sleep and quiet time are where your best ideas come from.',
      ja: '立ち止まらずに走り続けがち。睡眠と静かな時間がいちばんの発想源です。',
    },
    excess: {
      en: 'Thinking can turn into overthinking. Setting a deadline for a decision helps.',
      ja: '考えすぎてしまうことも。決める期限を先に決めておくと楽です。',
    },
    lucky: { en: 'black and navy, north, night', ja: '黒・紺・北・夜' },
  },
};

/**
 * 십신 — 일간(나)과 다른 글자의 관계. 영어는 쉬운 이름 + 전통 번역명, 일본어는 四柱推命 이름.
 * theme 은 그 기운이 운(오늘·올해·10년)으로 들어올 때의 고정 풀이.
 */
export const TEN_GOD_INTL: Record<Sipshin, { name: L; classic: L; gist: L; theme: L }> = {
  비견: {
    name: { en: 'Peer', ja: '比肩' }, classic: { en: 'Companion', ja: 'ひけん' },
    gist: { en: 'people like you: friends, siblings, equals', ja: '自分と同じ立場の人・仲間・兄弟' },
    theme: {
      en: 'Your own will gets stronger. Good for going solo or teaming up with equals; less good for taking orders.',
      ja: '自分の意志が強まる時期。ひとりで進むことや対等な仲間との協力に向き、指示に従うのは窮屈に感じます。',
    },
  },
  겁재: {
    name: { en: 'Rival', ja: '劫財' }, classic: { en: 'Rob Wealth', ja: 'ごうざい' },
    gist: { en: 'competition and bold moves', ja: '競争・大胆な行動' },
    theme: {
      en: 'Competition heats up. Your drive is high, but so is spending. Keep money and friendship separate.',
      ja: '競争心が高まる時期。行動力は上がりますが出費も増えがち。お金と友情は分けておきましょう。',
    },
  },
  식신: {
    name: { en: 'Creator', ja: '食神' }, classic: { en: 'Eating God', ja: 'しょくじん' },
    gist: { en: 'making, cooking, enjoying, sharing', ja: '作る・楽しむ・分け合う' },
    theme: {
      en: 'A relaxed, productive flow. Great for making things, learning a craft and enjoying good food.',
      ja: 'ゆったりと実りのある流れ。ものづくり、技を磨くこと、おいしい食事を楽しむのに最適です。',
    },
  },
  상관: {
    name: { en: 'Performer', ja: '傷官' }, classic: { en: 'Hurting Officer', ja: 'しょうかん' },
    gist: { en: 'talent, expression, breaking rules', ja: '才能・表現・型破り' },
    theme: {
      en: 'Ideas and words come easily. Show your talent, but choose your words around bosses and rules.',
      ja: 'アイデアと言葉があふれる時期。才能を見せるチャンスですが、上司やルールの前では言葉選びを丁寧に。',
    },
  },
  편재: {
    name: { en: 'Windfall', ja: '偏財' }, classic: { en: 'Indirect Wealth', ja: 'へんざい' },
    gist: { en: 'big moves with money, travel, deals', ja: '大きなお金の動き・旅・取引' },
    theme: {
      en: 'Money and opportunities move fast. Good for deals and travel; set a limit before you spend.',
      ja: 'お金とチャンスが大きく動く時期。取引や旅に向きますが、使う前に上限を決めておきましょう。',
    },
  },
  정재: {
    name: { en: 'Steady Wealth', ja: '正財' }, classic: { en: 'Direct Wealth', ja: 'せいざい' },
    gist: { en: 'earned income, saving, careful work', ja: '働いて得るお金・貯蓄・着実さ' },
    theme: {
      en: 'Slow and steady wins. Effort turns into savings, and small careful choices add up.',
      ja: 'コツコツが実を結ぶ時期。努力が貯えに変わり、丁寧な選択が積み重なります。',
    },
  },
  편관: {
    name: { en: 'Challenger', ja: '偏官' }, classic: { en: 'Seven Killings', ja: 'へんかん' },
    gist: { en: 'pressure, tests, courage', ja: 'プレッシャー・試練・勇気' },
    theme: {
      en: 'Pressure rises and so does your courage. Tough tasks come your way; meeting them builds your name.',
      ja: 'プレッシャーとともに勇気も高まる時期。難しい課題が来ますが、乗り越えると評価が上がります。',
    },
  },
  정관: {
    name: { en: 'Order', ja: '正官' }, classic: { en: 'Direct Officer', ja: 'せいかん' },
    gist: { en: 'rules, reputation, responsibility', ja: 'ルール・評判・責任' },
    theme: {
      en: 'Structure and recognition. A good time for promotions, contracts and keeping promises.',
      ja: '秩序と評価の時期。昇進や契約、約束を守ることに追い風が吹きます。',
    },
  },
  편인: {
    name: { en: 'Intuition', ja: '偏印' }, classic: { en: 'Indirect Resource', ja: 'へんいん' },
    gist: { en: 'unusual ideas, research, gut feeling', ja: 'ひらめき・研究・直感' },
    theme: {
      en: 'Your gut feeling is sharp. Good for study, research and unusual ideas; avoid overthinking alone.',
      ja: '直感が冴える時期。勉強や研究、独創的なアイデアに向きます。ひとりで考え込みすぎないように。',
    },
  },
  정인: {
    name: { en: 'Support', ja: '印綬' }, classic: { en: 'Direct Resource', ja: 'いんじゅ' },
    gist: { en: 'learning, mentors, care from others', ja: '学び・師・人からの支え' },
    theme: {
      en: 'Help arrives. Mentors, family and teachers back you up. Great for learning and certificates.',
      ja: '支えが届く時期。師や家族、先生が力になってくれます。学びや資格取得にぴったりです。',
    },
  },
};

export const STRENGTH_INTL: Record<'strong' | 'neutral' | 'weak', { name: L; text: L }> = {
  strong: {
    name: { en: 'Strong day master', ja: '身強（しんきょう）' },
    text: {
      en: 'Your core energy is well supported. You do best when you have room to act and something to spend that energy on.',
      ja: '自分を支える力が強い命式です。思い切り動ける場と、力を注げる目標があるときに輝きます。',
    },
  },
  neutral: {
    name: { en: 'Balanced day master', ja: '中和（ちゅうわ）' },
    text: {
      en: 'Your chart is close to balanced. You adapt well, and the yearly flow shapes you more than any one force.',
      ja: 'バランスに近い命式です。適応力が高く、ひとつの力よりも年ごとの流れの影響を受けやすいタイプです。',
    },
  },
  weak: {
    name: { en: 'Gentle day master', ja: '身弱（しんじゃく）' },
    text: {
      en: 'Your core energy leans on support. You grow fastest with good people around you and a pace that suits you.',
      ja: '周りの支えを力にする命式です。良い人に囲まれ、自分のペースを守るといちばん伸びます。',
    },
  },
};

/** 기둥 이름 (시·일·월·년) */
export const PALACE_INTL: Record<'시' | '일' | '월' | '년', { name: L; gist: L }> = {
  시: { name: { en: 'Hour', ja: '時柱' }, gist: { en: 'later life, inner wishes', ja: '晩年・内なる願い' } },
  일: { name: { en: 'Day', ja: '日柱' }, gist: { en: 'you and your partner', ja: '自分自身・パートナー' } },
  월: { name: { en: 'Month', ja: '月柱' }, gist: { en: 'work, family, your twenties', ja: '仕事・家族・青年期' } },
  년: { name: { en: 'Year', ja: '年柱' }, gist: { en: 'roots, ancestors, childhood', ja: 'ルーツ・祖先・幼少期' } },
};

/** 오행 색 (globals.css --sj-el-*). saju-visual 의 EL_VAR 는 클라이언트 모듈이라 서버 화면에서 못 쓴다 */
export const EL_COLOR: Record<Element, string> = {
  목: 'var(--sj-el-wood)', 화: 'var(--sj-el-fire)', 토: 'var(--sj-el-earth)', 금: 'var(--sj-el-metal)', 수: 'var(--sj-el-water)',
};

/** 표 아래 작은 글자용 — 일본어는 큰 한자 바로 아래라 읽기(괄호 안)만 */
export function shortName(name: string, lang: Lang): string {
  if (lang !== 'ja') return name;
  return /（(.+)）/.exec(name)?.[1] ?? name;
}
