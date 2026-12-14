/**
 * 수집기가 언론사 이름 대신 주소(dailian.co.kr)를 넣은 기사를 사람이 읽는 이름으로 바꾼다.
 * 표에 없는 주소는 www. 등만 떼고 그대로 둔다.
 */
const HOSTS: Record<string, string> = {
  "polinews.co.kr": "폴리뉴스",
  "ajunews.com": "아주경제",
  "dailian.co.kr": "데일리안",
  "sisajournal.com": "시사저널",
  "shinailbo.co.kr": "신아일보",
  "newspim.com": "뉴스핌",
  "kyeonggi.com": "경기일보",
  "gukjenews.com": "국제뉴스",
  "etoday.co.kr": "이투데이",
  "ytn.co.kr": "YTN",
  "tf.co.kr": "더팩트",
  "inews24.com": "아이뉴스24",
  "huffingtonpost.kr": "허프포스트코리아",
  "yonhapnewstv.co.kr": "연합뉴스TV",
  "pinpointnews.co.kr": "핀포인트뉴스",
  "heraldcorp.com": "헤럴드경제",
  "businesspost.co.kr": "비즈니스포스트",
  "einfomax.co.kr": "연합인포맥스",
  "dt.co.kr": "디지털타임스",
  "newscj.com": "천지일보",
  "hidomin.com": "경북도민일보",
  "newsis.com": "뉴시스",
  "kwnews.co.kr": "강원일보",
  "daejonilbo.com": "대전일보",
  "ohmynews.com": "오마이뉴스",
  "news1.kr": "뉴스1",
  "goodmorningcc.com": "굿모닝충청",
  "mbn.co.kr": "MBN",
  "kukinews.com": "쿠키뉴스",
  "newstomato.com": "뉴스토마토",
  "fntoday.co.kr": "파이낸셜투데이",
  "eroun.net": "이로운넷",
  "kyeongin.com": "경인일보",
  "m-economynews.com": "M이코노미뉴스",
  "newstnt.com": "뉴스티앤티",
  "joseilbo.com": "조세일보",
  "mediatoday.co.kr": "미디어오늘",
  "cpbc.co.kr": "가톨릭평화방송",
  "yna.co.kr": "연합뉴스",
  "chosun.com": "조선일보",
  "donga.com": "동아일보",
  "joongang.co.kr": "중앙일보",
  "hani.co.kr": "한겨레",
  "khan.co.kr": "경향신문",
  "hankookilbo.com": "한국일보",
  "segye.com": "세계일보",
  "kmib.co.kr": "국민일보",
  "seoul.co.kr": "서울신문",
  "munhwa.com": "문화일보",
  "nocutnews.co.kr": "노컷뉴스",
  "mk.co.kr": "매일경제",
  "hankyung.com": "한국경제",
  "sedaily.com": "서울경제",
  "edaily.co.kr": "이데일리",
  "mt.co.kr": "머니투데이",
  "asiae.co.kr": "아시아경제",
  "fnnews.com": "파이낸셜뉴스",
  "news.kbs.co.kr": "KBS",
  "kbs.co.kr": "KBS",
  "imbc.com": "MBC",
  "sbs.co.kr": "SBS",
  "jtbc.co.kr": "JTBC",
  "ichannela.com": "채널A",
  "tvchosun.com": "TV조선",
  "pressian.com": "프레시안",
};

export function outletName(raw: string | null | undefined): string | null {
  const name = (raw ?? "").trim();
  if (!name) return null;
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(name)) return name;
  let host = name.toLowerCase().replace(/^(www|m|news|biz)\./, "");
  while (host) {
    if (HOSTS[host]) return HOSTS[host];
    const dot = host.indexOf(".");
    if (dot < 0 || host.indexOf(".", dot + 1) < 0) break;
    host = host.slice(dot + 1);
  }
  return name.toLowerCase().replace(/^www\./, "");
}
