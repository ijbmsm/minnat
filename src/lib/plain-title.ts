/**
 * 신문 제목의 한자 약칭을 화면용 한국어로 푼다.
 *
 * 크롤러는 언론사 제목을 그대로 저장한다("李, 민주당 5선 이상 중진과 만찬", "與 \"의원직 사퇴하라\"").
 * 검색으로 처음 온 사람에게 한자 약칭은 낯설고, 사이트가 기사를 베껴 붙인 것처럼 보인다(2026-12-20 UX 점검).
 * 원문 제목은 DB·메타데이터·원문 링크에 그대로 두고, 화면에 그릴 때만 바꾼다.
 *
 * 뜻이 하나로 정해지는 글자만 바꾼다. 韓(한덕수·한동훈·한국), 朴 처럼 여럿일 수 있는 건 두지 않는다.
 */
const MAP: [string, string][] = [
  ["李", "이재명"],
  ["尹", "윤석열"],
  ["文", "문재인"],
  ["與", "여당"],
  ["野", "야당"],
  ["北", "북한"],
  ["美", "미국"],
  ["中", "중국"],
  ["日", "일본"],
  ["檢", "검찰"],
  ["軍", "군"],
  ["前", "전"],
  ["現", "현"],
];

const RE = new RegExp(`[${MAP.map(([h]) => h).join("")}]`, "g");
const TABLE = new Map(MAP);

export function plainTitle(title: string | null | undefined): string {
  if (!title) return "";
  return title
    .replace(RE, (h, offset: number, s: string) => {
      const word = TABLE.get(h) ?? h;
      // 바로 뒤에 한글이 붙으면 띄운다: "前장관" → "전 장관", "與지도부" → "여당 지도부"
      const next = s[offset + 1] ?? "";
      return /[가-힣A-Za-z0-9]/.test(next) ? `${word} ` : word;
    })
    .replace(/ {2,}/g, " ")
    .trim();
}
