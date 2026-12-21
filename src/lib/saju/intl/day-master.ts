/**
 * 일간(Day Master) 10종 고정 풀이 — 영어·일본어.
 * 한국어 DAY_MASTER_PROFILE(interpret.ts)과 같은 성격 축을 따르되, 외국 독자가 처음 읽는 글로 다시 썼다.
 * kdrama: K드라마로 들어온 사람에게 건네는 한 줄. 실제 작품·인물 이름은 쓰지 않는다.
 */
import type { Stem } from '../constants';
import type { Lang } from './locale';

export interface DayMasterText {
  title: string;
  oneLine: string;
  nature: string;
  strengths: string;
  watchOut: string;
  work: string;
  love: string;
  kdrama: string;
}

export const DAY_MASTER_INTL: Record<Stem, Record<Lang, DayMasterText>> = {
  갑: {
    en: {
      title: 'Yang Wood — the tall tree',
      oneLine: 'Straight, steady and always growing upward.',
      nature: 'Like a tall tree, you grow in one direction and do not bend easily. Once you decide, you keep going. People lean on you because you stand still when others sway.',
      strengths: 'Drive, honesty and loyalty. You set a goal and walk straight at it.',
      watchOut: 'You can be stubborn. Bending a little is not the same as breaking.',
      work: 'Natural team lead, founder or the person who builds the long-term plan.',
      love: 'Protective and loyal. You show love by showing up, not by saying it.',
      kdrama: 'In a K-drama, you are the eldest son who quietly carries the whole family business.',
    },
    ja: {
      title: '甲（きのえ）— 大樹',
      oneLine: 'まっすぐで揺るがず、いつも上へ伸びていく人。',
      nature: '大きな木のように、ひとつの方向へまっすぐ伸びていきます。一度決めたら折れません。周りが揺れるときも動じないので、自然と頼られる存在です。',
      strengths: '推進力・誠実さ・義理堅さ。目標を決めたら一直線。',
      watchOut: '頑固になりがち。少ししなることは、折れることとは違います。',
      work: 'リーダー、創業者、長期計画を描く役に向きます。',
      love: '守ってくれる誠実なタイプ。言葉より行動で愛を示します。',
      kdrama: '韓国ドラマなら、家業を黙って背負う長男役。',
    },
  },
  을: {
    en: {
      title: 'Yin Wood — flowers and vines',
      oneLine: 'Soft on the outside, impossible to stop on the inside.',
      nature: 'Like a vine, you find a way around every wall. You read the room fast and adapt, and people often underestimate how far you plan ahead.',
      strengths: 'Social sense, empathy and survival skills. You fit in anywhere.',
      watchOut: 'Keeping your real thoughts hidden can make people guess wrong about you.',
      work: 'Great in roles that need people skills: design, marketing, coordination, hospitality.',
      love: 'Sweet and attentive, and you remember the small things.',
      kdrama: 'In a K-drama, you are the second lead who everyone ends up rooting for.',
    },
    ja: {
      title: '乙（きのと）— 草花・つる',
      oneLine: '外はやわらかく、内側は誰にも止められない人。',
      nature: 'つるのように、どんな壁も回り込んで伸びていきます。空気を読むのが早く、柔軟に合わせながら、実は先の先まで考えています。',
      strengths: '社交性・共感力・生き抜く力。どこでもなじめます。',
      watchOut: '本音を隠しすぎると、周りに誤解されることがあります。',
      work: 'デザイン、マーケティング、調整役、接客など人と関わる仕事に向きます。',
      love: '甘く気配り上手。小さなことをよく覚えています。',
      kdrama: '韓国ドラマなら、最後には誰もが応援したくなるサブ主人公。',
    },
  },
  병: {
    en: {
      title: 'Yang Fire — the sun',
      oneLine: 'You walk in and the room lights up.',
      nature: 'Like the sun, you shine on everyone at once. You are open, warm and hard to ignore, and your mood sets the mood of the whole group.',
      strengths: 'Energy, optimism and presence. You make people feel included.',
      watchOut: 'You can act on impulse and feel low when no one is watching.',
      work: 'Stage, sales, teaching, broadcasting: anywhere being seen is part of the job.',
      love: 'Generous and expressive. You love loudly and forgive quickly.',
      kdrama: 'In a K-drama, you are the idol trainee who wins over the whole dorm by episode two.',
    },
    ja: {
      title: '丙（ひのえ）— 太陽',
      oneLine: 'その人が入ると、部屋がぱっと明るくなる。',
      nature: '太陽のように、みんなを一度に照らします。オープンで温かく、つい目が行く存在。あなたの気分がその場の空気を決めます。',
      strengths: '活力・前向きさ・存在感。人を輪に入れるのが上手です。',
      watchOut: '勢いで動きがちで、注目されないと元気がなくなることも。',
      work: '舞台、営業、教育、放送など「見られること」が仕事になる場で輝きます。',
      love: '気前がよく表現豊か。大きく愛して、すぐに許します。',
      kdrama: '韓国ドラマなら、2話目で寮の全員を味方にする練習生。',
    },
  },
  정: {
    en: {
      title: 'Yin Fire — the candle flame',
      oneLine: 'Small light, deep focus, long memory.',
      nature: 'Like a candle, you burn quietly but intensely. You go deep into one thing and care about doing it right. Few people see how much you think.',
      strengths: 'Focus, craft and sincerity. When you trust someone, it is for good.',
      watchOut: 'You worry a lot and remember hurts for a long time.',
      work: 'Research, writing, design, medicine: work that rewards detail and care.',
      love: 'Romantic and devoted. You notice what others miss.',
      kdrama: 'In a K-drama, you are the quiet writer whose diary turns out to be the whole plot.',
    },
    ja: {
      title: '丁（ひのと）— ともしび',
      oneLine: '小さな光、深い集中、長い記憶。',
      nature: 'ろうそくの火のように、静かに、でも強く燃えます。ひとつのことを深く掘り下げ、きちんと仕上げたい人。頭の中の考えの多さに気づく人はわずかです。',
      strengths: '集中力・職人気質・真心。信じた相手はとことん信じます。',
      watchOut: '心配性で、傷ついたことを長く覚えています。',
      work: '研究、執筆、デザイン、医療など、丁寧さが報われる仕事に向きます。',
      love: 'ロマンチックで一途。人が見逃すことに気づきます。',
      kdrama: '韓国ドラマなら、日記が物語そのものだった物静かな作家。',
    },
  },
  무: {
    en: {
      title: 'Yang Earth — the mountain',
      oneLine: 'Calm, solid, the one everyone trusts.',
      nature: 'Like a mountain, you do not move easily and you hold a lot. People bring you their problems because you stay calm and keep your word.',
      strengths: 'Reliability, patience and big-hearted acceptance. You build relationships that last.',
      watchOut: 'Change can feel like a threat. People may call you slow.',
      work: 'Management, real estate, public service, finance: roles where trust is the product.',
      love: 'Steady and safe. You are in it for the long run.',
      kdrama: 'In a K-drama, you are the café owner everyone in the neighborhood confides in.',
    },
    ja: {
      title: '戊（つちのえ）— 山',
      oneLine: '落ち着いていて揺るがない、誰もが信頼する人。',
      nature: '山のように、簡単には動かず、多くを受け止めます。冷静で約束を守るので、人は悩みをあなたに持ってきます。',
      strengths: '信頼感・忍耐・包容力。長く続く関係を築きます。',
      watchOut: '変化を脅威に感じがち。「のんびりしている」と言われることも。',
      work: '管理職、不動産、公務、金融など、信頼そのものが価値になる仕事。',
      love: '安定していて安心できる人。長い目で付き合います。',
      kdrama: '韓国ドラマなら、町内の誰もが打ち明けに来るカフェのオーナー。',
    },
  },
  기: {
    en: {
      title: 'Yin Earth — the garden soil',
      oneLine: 'Practical, caring, quietly makes everything grow.',
      nature: 'Like rich soil, you help things grow. You notice what people need before they ask and you get it ready without fuss.',
      strengths: 'Practical sense, care and hard work. You keep everything running.',
      watchOut: 'Too much worry can make you timid. You do not have to carry everyone.',
      work: 'Education, HR, nursing, operations, cooking: work that looks after people.',
      love: 'Thoughtful and nurturing. Love, to you, is a full fridge.',
      kdrama: 'In a K-drama, you are the friend who always has side dishes ready when someone shows up crying.',
    },
    ja: {
      title: '己（つちのと）— 田畑の土',
      oneLine: '現実的で思いやり深く、そっと何でも育てる人。',
      nature: '肥えた土のように、周りのものを育てます。頼まれる前に必要なものに気づき、さりげなく準備しておく人です。',
      strengths: '現実感覚・気配り・勤勉さ。物事を回し続ける力があります。',
      watchOut: '心配しすぎて臆病になることも。全員を背負わなくて大丈夫です。',
      work: '教育、人事、看護、運営、料理など、人を支える仕事に向きます。',
      love: '思いやりがあり世話好き。あなたにとって愛とは、満たされた冷蔵庫。',
      kdrama: '韓国ドラマなら、泣いて訪ねてきた友にいつもおかずを用意している親友。',
    },
  },
  경: {
    en: {
      title: 'Yang Metal — raw iron',
      oneLine: 'Direct, fair and impossible to bend.',
      nature: 'Like raw iron, you are strong and a little rough. You say what you think and stand up for what is right, even when it costs you.',
      strengths: 'Decisiveness, a sense of justice and follow-through.',
      watchOut: 'You can seem cold. People may need to hear the kindness you feel.',
      work: 'Law, engineering, the military, surgery, sports: where clear rules and courage matter.',
      love: 'Loyal and protective. You fix problems rather than talk about them.',
      kdrama: 'In a K-drama, you are the prosecutor who will not drop the case, no matter who calls.',
    },
    ja: {
      title: '庚（かのえ）— 鉄・原石',
      oneLine: 'まっすぐで公正、決して曲がらない人。',
      nature: '原石のように強く、少し荒削り。思ったことを言い、損をしても正しいことのために立ち上がります。',
      strengths: '決断力・正義感・やり抜く力。',
      watchOut: '冷たく見られることも。心にある優しさを、言葉でも伝えてみて。',
      work: '法律、技術職、警察・軍、外科、スポーツなど、明確なルールと勇気が必要な場。',
      love: '一途で守ってくれる人。話し合うより問題を解決します。',
      kdrama: '韓国ドラマなら、誰から電話が来ても事件を手放さない検事。',
    },
  },
  신: {
    en: {
      title: 'Yin Metal — the cut jewel',
      oneLine: 'Refined, sensitive, high standards.',
      nature: 'Like a jewel, you are sharp, polished and a little delicate. You have a strong sense of beauty and your own standard for everything.',
      strengths: 'Taste, polish and self-discipline. Your details are on another level.',
      watchOut: 'You hurt easily, and pride can cost you chances.',
      work: 'Fashion, beauty, finance, design, editing: work where quality shows.',
      love: 'Picky at first, deeply devoted once you choose.',
      kdrama: 'In a K-drama, you are the top stylist who never shows when they are hurt.',
    },
    ja: {
      title: '辛（かのと）— 宝石',
      oneLine: '洗練されていて繊細、基準が高い人。',
      nature: '宝石のように、鋭く磨かれていて、少し繊細。美意識が強く、何事にも自分なりの基準があります。',
      strengths: 'センス・完成度・自己管理。細部へのこだわりが別格です。',
      watchOut: '傷つきやすく、プライドのせいでチャンスを逃すことも。',
      work: 'ファッション、美容、金融、デザイン、編集など、質が表に出る仕事。',
      love: '最初は慎重、選んだ相手にはとことん尽くします。',
      kdrama: '韓国ドラマなら、傷ついても決して顔に出さないトップスタイリスト。',
    },
  },
  임: {
    en: {
      title: 'Yang Water — the ocean',
      oneLine: 'Big ideas, wide horizons, always moving.',
      nature: 'Like the ocean, you are wide and free. Your thinking covers a lot of ground and you pick up new things fast.',
      strengths: 'Creativity, planning and adaptability. You see the big picture.',
      watchOut: 'You can lose interest before finishing. Depth comes from staying a little longer.',
      work: 'Strategy, trade, travel, media, startups: work with room to explore.',
      love: 'Fun and open-minded. You need a partner who gives you space.',
      kdrama: 'In a K-drama, you are the free-spirited traveler who shows up and changes everyone\'s plans.',
    },
    ja: {
      title: '壬（みずのえ）— 大海',
      oneLine: '大きな発想、広い視野、いつも動いている人。',
      nature: '大海のように広く自由。考えの幅が広く、新しいことをすぐに吸収します。',
      strengths: '創造性・企画力・適応力。全体像が見えています。',
      watchOut: '仕上げる前に興味が移りがち。もう少しとどまると深みが出ます。',
      work: '戦略、貿易、旅行、メディア、スタートアップなど、自由に動ける仕事。',
      love: '楽しく心が広い人。自由をくれる相手と相性がいいです。',
      kdrama: '韓国ドラマなら、ふらりと現れてみんなの予定を変えてしまう旅人。',
    },
  },
  계: {
    en: {
      title: 'Yin Water — rain and dew',
      oneLine: 'Gentle, intuitive, feels everything.',
      nature: 'Like soft rain, you are quiet but you reach everywhere. You sense how people feel without being told, and your inner world is rich.',
      strengths: 'Empathy, intuition and sensitivity. You read hearts.',
      watchOut: 'Decisions can stall, and your own feelings can be hard to sort out.',
      work: 'Counseling, art, music, writing, research: work that runs on insight.',
      love: 'Tender and imaginative. You love in small, meaningful gestures.',
      kdrama: 'In a K-drama, you are the one with the secret that makes the final episode make sense.',
    },
    ja: {
      title: '癸（みずのと）— 雨・露',
      oneLine: 'やさしく直感的で、すべてを感じとる人。',
      nature: '小雨のように静かでも、どこまでも染みわたります。言われなくても人の気持ちがわかり、内面の世界がとても豊かです。',
      strengths: '共感力・直感・感受性。人の心が読めます。',
      watchOut: '決断が止まりがちで、自分の気持ちの整理が難しいことも。',
      work: 'カウンセリング、アート、音楽、執筆、研究など、洞察が力になる仕事。',
      love: '優しく想像力豊か。小さくて意味のあるしぐさで愛を伝えます。',
      kdrama: '韓国ドラマなら、最終回ですべての謎を解く秘密を抱えた人。',
    },
  },
};
