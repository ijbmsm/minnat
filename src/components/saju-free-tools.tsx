import Link from "next/link";
import { HANJI, HANJI_TYPE, HanjiChapter, HanjiPrice } from "@/components/saju-hanji";

/**
 * 사주 홈 "로그인 없이 바로" — 풀이 카드 밖의 무료 도구. 검색엔진이 따라갈 내부 링크이자 사이트링크 후보이기도 하다.
 */

export type FreeToolId = "manse" | "y2027" | "group" | "dogam" | "world";

export const FREE_TOOLS: { id: FreeToolId; href: string; name: string; desc: string }[] = [
  { id: "manse", href: "/saju/manse", name: "만세력", desc: "여덟 글자·십신·대운을 표로" },
  // 유료 풀이 "2027 새해 운세"와 헷갈리지 않게 이름을 나눈다 (2026-12-24)
  { id: "y2027", href: "/saju/2027", name: "2027 운세 카드", desc: "생일만 넣으면 카드 3장" },
  { id: "group", href: "/saju/group", name: "단톡방 궁합", desc: "3~8명 궁합을 한 번에" },
  { id: "dogam", href: "/saju/dogam", name: "오늘의 운 도감", desc: "하루 한 장 일진 카드" },
  { id: "world", href: "/saju/world", name: "나라마다 다른 나", desc: "별자리·베딕·마야력, 다른 나라에서 태어났다면" },
];

/**
 * "로그인 없이 바로" 목록. columns 2 면 넓은 화면에서 두 줄로 (최근 본 풀이가 없을 때).
 * 한지 디자인 (2026-12-24): 둥근 칸과 금선 아이콘 대신 이름 – 설명 줄. 줄 사이는 가는 괘선 (목록이라 선이 그림이다).
 */
export function SajuFreeTools({ columns = 1 }: { columns?: 1 | 2; small?: boolean }) {
  return (
    <section aria-labelledby="saju-free-tools">
      <HanjiChapter mark="無料" title="로그인 없이 바로" id="saju-free-tools" />
      <ul style={{
        listStyle: "none", margin: "14px 0 0", padding: 0, display: "grid",
        gridTemplateColumns: columns === 2 ? "repeat(2, minmax(0, 1fr))" : "minmax(0, 1fr)", columnGap: 40,
        borderTop: `1px solid ${HANJI.rule}`,
      }}>
        {FREE_TOOLS.map((t) => (
          <li key={t.href} style={{ borderBottom: `1px solid ${HANJI.rule}` }}>
            <Link href={t.href} className="sj-tool-row" style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 4px", textDecoration: "none", minHeight: 60, boxSizing: "border-box" }}>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ ...HANJI_TYPE.strong, display: "flex", alignItems: "center", gap: 8, fontWeight: 700, lineHeight: 1.35 }}>{t.name}<HanjiPrice price={null} /></span>
                <span style={{ ...HANJI_TYPE.sub, display: "block", marginTop: 2 }}>{t.desc}</span>
              </span>
              <span aria-hidden style={{ ...HANJI_TYPE.tail, flexShrink: 0 }}>›</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
