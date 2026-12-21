/**
 * 해외용 사주 화면 문구 — 영어·일본어. 검색엔진과 AI 답변이 읽는 설명 글(FAQ)도 여기 있다.
 * 외국 독자 기준: "사주"가 뭔지 모른다고 가정하고, 한국에서 얼마나 흔한지부터 말한다.
 */
import type { Lang } from './locale';

export interface IntlCopy {
  brand: string;
  nav: { reading: string; today: string; group: string; dayMasters: string };
  landing: {
    title: string;
    metaTitle: string;
    description: string;
    keywords: string[];
    kicker: string;
    h1: string;
    lead: string;
    whyTitle: string;
    why: string[];
    howTitle: string;
    how: string[];
  };
  form: {
    title: string;
    date: string; year: string; month: string; day: string;
    time: string; unknownTime: string;
    sex: string; male: string; female: string; sexNote: string;
    city: string; cityNote: string;
    submit: string; loading: string;
    errDate: string; errTime: string; errSex: string;
    privacy: string;
    edit: string;
  };
  result: {
    title: string;
    pillarsNote: string;
    timeUnknown: string;
    dayMaster: string;
    dayMasterLink: string;
    elements: string;
    elementsNote: string;
    strongest: string;
    missing: string;
    noneMissing: string;
    strength: string;
    helpful: string;
    helpfulNone: string;
    lucky: string;
    decade: string;
    decadeNone: string;
    year: string;
    nextYear: string;
    share: string;
    shareText: (dmName: string) => string;
    copied: string;
    todayLink: string;
    ageFrom: (age: number, year: number) => string;
  };
  today: {
    metaTitle: string;
    description: string;
    kicker: string;
    h1: string;
    lead: string;
    pillarOfDay: string;
    yourDay: string;
    needBirth: string;
    general: string;
  };
  dm: {
    metaTitle: (name: string) => string;
    description: (name: string, oneLine: string) => string;
    h1: (title: string) => string;
    indexTitle: string;
    indexLead: string;
    strengths: string; watchOut: string; work: string; love: string;
    cta: string;
    others: string;
  };
  faqTitle: string;
  faq: { question: string; answer: string }[];
  footer: string;
  langSwitch: string;
}

export const COPY: Record<Lang, IntlCopy> = {
  en: {
    brand: 'K-Saju',
    nav: { reading: 'Free reading', today: 'Today', group: 'Group chemistry', dayMasters: 'Day masters' },
    landing: {
      title: 'Free Korean Saju Reading',
      metaTitle: 'Free Korean Saju Reading — Four Pillars of Destiny (K-Saju)',
      description:
        'Get your free Korean saju reading in English. Enter your birthday and birth city to see your Four Pillars, your Day Master, your five elements and your luck this year. The fortune reading Koreans actually use.',
      keywords: ['korean saju', 'saju reading', 'free saju', 'saju calculator', 'four pillars of destiny', 'korean fortune telling', 'bazi', 'day master', 'korean astrology', 'saju english'],
      kicker: 'Korean Saju',
      h1: 'Your free Korean saju reading',
      lead: 'Saju (사주) is how Koreans read fortune: from the exact moment you were born. Before a new job, a first date or a wedding, people in Korea check their saju. Here is yours, in English, free.',
      whyTitle: 'Why everyone in Korea does saju',
      why: [
        'Saju means "four pillars". Your year, month, day and hour of birth each become two characters, eight in total, so it is also called palja, "the eight characters".',
        'Those characters carry the five elements: wood, fire, earth, metal and water. How they balance in your chart describes your temperament, your strengths and the timing of your luck.',
        'In Korea, saju cafés sit next to coffee shops, friends compare readings over drinks, and couples check their compatibility before meeting the parents. It shows up in K-dramas for a reason.',
      ],
      howTitle: 'How this reading is calculated',
      how: [
        'Your birth time is converted from your city\'s clock (including daylight saving) to the actual moment, then adjusted for your city\'s longitude, the way Korean almanacs do.',
        'Year and month pillars follow the 24 solar terms, so a birthday in early February can still belong to the previous year.',
        'Everything runs in your browser. Your birthday is not sent to our server.',
      ],
    },
    form: {
      title: 'Your birth details',
      date: 'Date of birth', year: 'Year', month: 'Month', day: 'Day',
      time: 'Time of birth', unknownTime: "I don't know my birth time",
      sex: 'Sex at birth', male: 'Male', female: 'Female',
      sexNote: 'Used only to set the direction of your 10-year luck cycles, as in traditional saju.',
      city: 'Birth city', cityNote: 'Pick the closest city in the same time zone.',
      submit: 'See my saju', loading: 'Calculating…',
      errDate: 'Please enter a real date between 1900 and 2100.',
      errTime: 'Please enter your birth time, or tick "I don\'t know".',
      errSex: 'Please choose one.',
      privacy: 'Saved only on this device so you can come back to it.',
      edit: 'Change birth details',
    },
    result: {
      title: 'Your four pillars',
      pillarsNote: 'Read right to left: year, month, day, hour. The top character of the day pillar is you.',
      timeUnknown: 'Hour unknown — the reading uses six characters instead of eight.',
      dayMaster: 'Your Day Master',
      dayMasterLink: 'Read the full Day Master profile',
      elements: 'Your five elements',
      elementsNote: 'How many of your characters belong to each element.',
      strongest: 'Strongest',
      missing: 'Missing',
      noneMissing: 'All five elements are present.',
      strength: 'Chart strength',
      helpful: 'Your helpful element',
      helpfulNone: 'Your chart is close to balanced, so no single element is singled out.',
      lucky: 'Lucky colors and directions',
      decade: 'Your current 10-year luck',
      decadeNone: 'Your first 10-year luck cycle has not started yet.',
      year: 'This year',
      nextYear: 'Next year',
      share: 'Share',
      shareText: (dm) => `My Korean saju Day Master is ${dm}. What's yours?`,
      copied: 'Link copied',
      todayLink: "See today's fortune for your chart",
      ageFrom: (age, year) => `from age ${age} (${year})`,
    },
    today: {
      metaTitle: "Today's Korean Saju Fortune — Daily Pillar",
      description: "Today's pillar in the Korean calendar and what it means for your Day Master. Free daily Korean saju fortune in English.",
      kicker: 'Today',
      h1: "Today's saju fortune",
      lead: 'Every day in the Korean calendar has its own pillar. How it meets your Day Master sets the tone of your day.',
      pillarOfDay: "Today's pillar",
      yourDay: 'For you today',
      needBirth: 'Enter your birthday once to get a daily reading for your own chart.',
      general: 'In general, today is a day of',
    },
    dm: {
      metaTitle: (n) => `${n} Day Master in Korean Saju — Personality, Work & Love`,
      description: (n, o) => `What it means to be a ${n} Day Master in Korean saju (Four Pillars). ${o} Strengths, watch-outs, work and love.`,
      h1: (t) => t,
      indexTitle: 'The 10 Day Masters of Korean Saju',
      indexLead: 'Your Day Master is the top character of your day pillar. It is the core of your saju: the "you" the rest of the chart is read against.',
      strengths: 'Strengths', watchOut: 'Watch out for', work: 'At work', love: 'In love',
      cta: 'Find your Day Master',
      others: 'The other Day Masters',
    },
    faqTitle: 'Questions about Korean saju',
    faq: [
      { question: 'What is saju?', answer: 'Saju (사주, "four pillars") is the Korean way of reading fortune from the year, month, day and hour of birth. Each pillar is a pair of characters, eight in all, which carry the five elements. Koreans use it to understand personality, compatibility and the timing of luck.' },
      { question: 'Is saju the same as Chinese BaZi?', answer: 'They share the same roots: BaZi and saju both use the four pillars and the five elements. Korean saju has its own readings and is part of everyday culture in Korea, from saju cafés to compatibility checks before marriage.' },
      { question: 'Is saju the same as the Chinese zodiac?', answer: 'Your zodiac animal is only one of the eight characters (the year branch). Saju looks at all eight, and the most important one is your Day Master, the stem of your day of birth.' },
      { question: 'What is my Day Master?', answer: 'It is the top character of your day pillar, one of ten: Yang or Yin Wood, Fire, Earth, Metal or Water. It describes your core nature. Enter your birthday above to find yours.' },
      { question: 'I was born outside Korea. Does it still work?', answer: 'Yes. Pick your birth city and we convert your local clock time to the actual moment, then adjust for your longitude. That is how a Korean almanac would treat a birth abroad.' },
      { question: "What if I don't know my birth time?", answer: 'You still get six of the eight characters, including your Day Master. Only the hour pillar is left out.' },
      { question: 'Is it free?', answer: 'Yes. The reading is calculated in your browser and there is no sign-up.' },
    ],
    footer: 'K-Saju is the English edition of the free saju service at drinkplace.kr, made in Korea.',
    langSwitch: 'Language',
  },
  ja: {
    brand: 'K-サジュ',
    nav: { reading: '無料鑑定', today: '今日の運勢', group: 'グループ相性', dayMasters: '日干10タイプ' },
    landing: {
      title: '無料 韓国式四柱推命（サジュ）',
      metaTitle: '無料 韓国式四柱推命（サジュ）占い｜命式・日干・五行がすぐわかる',
      description:
        '韓国で誰もが見ている「サジュ（四柱推命）」を日本語で無料鑑定。生年月日と出生地を入れるだけで、命式（四柱八字）・日干・五行バランス・今年の運勢がわかります。登録不要。',
      keywords: ['韓国 四柱推命', 'サジュ', '韓国 占い', '四柱推命 無料', '命式 無料', '日干', '五行 診断', '今日の運勢 四柱推命', '韓国式 占い', 'K占い'],
      kicker: '韓国式四柱推命',
      h1: '無料 韓国式四柱推命（サジュ）',
      lead: '韓国では、転職や初デート、結婚の前に「サジュ（사주）」を見るのが当たり前。生まれた瞬間から運命を読む、韓国式の四柱推命です。あなたの命式を日本語で、無料で。',
      whyTitle: '韓国でサジュが愛される理由',
      why: [
        'サジュは「四つの柱」。生まれた年・月・日・時がそれぞれ二文字になり、合わせて八文字。だから「八字（パルチャ）」とも呼ばれます。',
        '八文字には木・火・土・金・水の五行が宿り、そのバランスが性格や強み、運の巡るタイミングを表します。',
        '韓国ではカフェの隣にサジュカフェがあり、友達と鑑定結果を見せ合い、カップルは両家に会う前に相性を確かめます。韓国ドラマによく出てくるのも納得です。',
      ],
      howTitle: 'この鑑定の計算方法',
      how: [
        '出生地の時計の時刻（サマータイム含む）を実際の瞬間に直し、出生地の経度で補正します。韓国の万歳暦（暦）と同じ考え方です。',
        '年柱・月柱は二十四節気で区切ります。2月上旬生まれは前の年の柱になることがあります。',
        '計算はすべてブラウザの中で行い、生年月日をサーバーに送りません。',
      ],
    },
    form: {
      title: '生まれた日時',
      date: '生年月日', year: '年', month: '月', day: '日',
      time: '生まれた時刻', unknownTime: '時刻がわからない',
      sex: '性別', male: '男性', female: '女性',
      sexNote: '伝統的なサジュと同じく、10年ごとの大運の向きを決めるためだけに使います。',
      city: '出生地', cityNote: '同じ時間帯のいちばん近い都市を選んでください。',
      submit: '命式を見る', loading: '計算中…',
      errDate: '1900〜2100年の実在する日付を入れてください。',
      errTime: '生まれた時刻を入れるか、「わからない」にチェックしてください。',
      errSex: 'どちらかを選んでください。',
      privacy: '次回のため、この端末にだけ保存します。',
      edit: '生年月日を変更',
    },
    result: {
      title: 'あなたの命式（四柱八字）',
      pillarsNote: '右から年柱・月柱・日柱・時柱。日柱の上の文字（日干）があなた自身です。',
      timeUnknown: '時刻不明のため、八文字のうち六文字で鑑定しています。',
      dayMaster: 'あなたの日干',
      dayMasterLink: '日干タイプをくわしく読む',
      elements: '五行バランス',
      elementsNote: '八文字のうち、各五行に当たる文字の数です。',
      strongest: 'いちばん多い',
      missing: 'ない五行',
      noneMissing: '五行がすべてそろっています。',
      strength: '身強・身弱',
      helpful: 'あなたを助ける五行（用神）',
      helpfulNone: 'バランスが取れた命式なので、特定の五行に偏りません。',
      lucky: 'ラッキーカラー・方位',
      decade: 'いまの大運（10年の運）',
      decadeNone: '最初の大運はまだ始まっていません。',
      year: '今年',
      nextYear: '来年',
      share: 'シェア',
      shareText: (dm) => `わたしの韓国式四柱推命の日干は「${dm}」でした。あなたは？`,
      copied: 'リンクをコピーしました',
      todayLink: '今日の運勢を見る',
      ageFrom: (age, year) => `${age}歳から（${year}年）`,
    },
    today: {
      metaTitle: '今日の運勢｜韓国式四柱推命（サジュ）の日運',
      description: '韓国の暦で見る今日の干支と、あなたの日干との関係。韓国式四柱推命の今日の運勢を日本語で無料チェック。',
      kicker: '今日の運勢',
      h1: '今日のサジュ運勢',
      lead: '暦の上では毎日に干支があります。その日の干支とあなたの日干の関係が、一日の空気を決めます。',
      pillarOfDay: '今日の干支',
      yourDay: 'あなたの今日',
      needBirth: '一度生年月日を入れると、あなたの命式に合わせた今日の運勢が見られます。',
      general: '今日はこんな日',
    },
    dm: {
      metaTitle: (n) => `日干「${n}」の性格・仕事・恋愛｜韓国式四柱推命`,
      description: (n, o) => `韓国式四柱推命（サジュ）で日干が${n}の人とは。${o} 強み・注意点・仕事・恋愛。`,
      h1: (t) => t,
      indexTitle: '韓国式四柱推命 日干10タイプ',
      indexLead: '日干は日柱の上の文字で、命式の中心。命式のほかの文字はすべて、この「自分」との関係で読みます。',
      strengths: '強み', watchOut: '気をつけたいこと', work: '仕事', love: '恋愛',
      cta: '自分の日干を調べる',
      others: 'ほかの日干',
    },
    faqTitle: 'サジュ（韓国式四柱推命）のよくある質問',
    faq: [
      { question: 'サジュとは？', answer: 'サジュ（사주＝四柱）は、生まれた年・月・日・時から運命を読む韓国の占いです。各柱が二文字、合わせて八文字に五行が宿り、性格や相性、運のタイミングを表します。日本の四柱推命と同じ根を持ちます。' },
      { question: '日本の四柱推命とは違うの？', answer: '四柱と五行、十干十二支を使う点は同じです。韓国ではサジュが日常の文化で、サジュカフェや結婚前の相性チェックなど、生活の中で気軽に使われています。読み方や言葉づかいに韓国らしさがあります。' },
      { question: '日干とは？', answer: '日柱の上の文字で、甲・乙・丙・丁・戊・己・庚・辛・壬・癸の10種類。命式の中心で、あなたの本質を表します。上のフォームに生年月日を入れると自分の日干がわかります。' },
      { question: '日本で生まれても正しく出ますか？', answer: 'はい。出生地を選ぶと、その土地の時計の時刻を実際の瞬間に直し、経度で補正して計算します。' },
      { question: '生まれた時刻がわからないときは？', answer: '時柱を除いた六文字で鑑定します。日干はわかります。' },
      { question: '無料ですか？', answer: 'はい、無料・登録不要です。計算はブラウザの中で行います。' },
    ],
    footer: 'K-サジュは、韓国の無料サジュサービス drinkplace.kr の日本語版です。',
    langSwitch: '言語',
  },
};
