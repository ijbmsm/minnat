import Link from "next/link";
import { Nav } from "@/components/nav";
import { BreadcrumbJsonLd } from "@/components/json-ld";
import { pageMeta, jsonLd, SITE_URL } from "@/lib/seo";
import {
  HANJI, HANJI_FRAME, HANJI_TYPE, SUMUK, HanjiChapter, HanjiDivider, HanjiLead, HanjiNote, HanjiPage, HanjiPrice, HanjiTable, HanjiTag, hanjiButton, smallAnimal,
} from "@/components/saju-hanji";
import { SAMJAE_PATH, TTI, samjaeOf, ttiPagePath, ttiYear } from "@/lib/saju/zodiac-year";

/**
 * 2027 삼재 띠 — "2027 삼재" 검색에 답하는 쪽. 띠별 삼재 여부를 계산만 한다 (LLM 없음).
 */
const YEAR = 2027;
/** 편 하나 — 위에 붓 자국 */
function Part({ children }: { children: React.ReactNode }) {
  return <section style={{ marginTop: HANJI.sectionPad, minWidth: 0 }}><HanjiDivider />{children}</section>;
}

const now = TTI.filter((t) => samjaeOf(t.branch, YEAR));
const next = TTI.filter((t) => samjaeOf(t.branch, YEAR + 1) === "들삼재");
const yearsOf = (branch: (typeof TTI)[number]) => ttiYear(branch, YEAR).birthYears.slice(-5).map((y) => `${String(y).slice(2)}년생`).join("·");

export const metadata = pageMeta({
  title: `2027 삼재 띠 — ${now.map((t) => t.name).join("·")} 날삼재`,
  description: `2027년 정미년 삼재는 ${now.map((t) => `${t.name}(${yearsOf(t)})`).join(", ")}이고 날삼재(나가는 삼재)예요. 2028년 들삼재는 ${next.map((t) => t.name).join("·")}예요. 띠별로 정리했어요.`,
  path: SAMJAE_PATH(YEAR),
  kicker: "사주",
  keywords: ["2027 삼재", "2027년 삼재 띠", "정미년 삼재", "날삼재", "2028 삼재", ...now.map((t) => `${t.name} 삼재`)],
});

export default function Samjae2027Page() {
  const url = `${SITE_URL}${SAMJAE_PATH(YEAR)}`;
  const faq = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: "2027년 삼재 띠는?",
        acceptedAnswer: { "@type": "Answer", text: `2027년 정미년 삼재는 ${now.map((t) => t.name).join("·")}이고, 세 해 중 마지막인 날삼재예요.` },
      },
      {
        "@type": "Question",
        name: "2028년 삼재 띠는?",
        acceptedAnswer: { "@type": "Answer", text: `2028년 무신년에는 ${next.map((t) => t.name).join("·")}가 들삼재에 들어가요.` },
      },
    ],
  };
  const body = { ...HANJI_TYPE.body, margin: "14px 0 0" } as const;

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(faq) }} />
      <BreadcrumbJsonLd
        items={[
          { name: "술자리", url: SITE_URL },
          { name: "사주", url: `${SITE_URL}/saju` },
          { name: "2027 운세", url: `${SITE_URL}/saju/2027` },
          { name: "2027 삼재", url },
        ]}
      />
      <Nav />
      <HanjiPage title="2027 삼재 띠" kicker="丁未年 · 붉은 양의 해" sub="2027 정미년에 삼재인 띠와 2028년에 삼재가 시작되는 띠를 정리했어요.">
        <section>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
            <HanjiChapter mark="三災" title="2027년 삼재인 띠" />
            <HanjiPrice price={null} />
          </div>
          <HanjiLead sub="세 해 중 마지막 해인 날삼재예요.">{now.map((t) => t.name).join(" · ")}</HanjiLead>
          <div style={{ display: "grid", gridTemplateColumns: `repeat(${now.length}, minmax(0, 1fr))`, gap: 8, marginTop: 24 }}>
            {now.map((t) => (
              <Link key={t.slug} href={ttiPagePath(YEAR, t.slug)} style={{ display: "block", minWidth: 0, textAlign: "center", textDecoration: "none", color: HANJI.ink }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`${SUMUK}/ink-${t.slug}.webp`} alt={t.animal} width={900} height={900} style={{ display: "block", width: "100%", maxWidth: 168, height: "auto", margin: "0 auto" }} />
                <span style={{ ...HANJI_TYPE.strong, display: "block", marginTop: 6, fontWeight: 700 }}>{t.name}</span>
                <span style={{ ...HANJI_TYPE.tail, display: "block", marginTop: 2, lineHeight: 1.5, wordBreak: "keep-all" }}>{yearsOf(t)}</span>
              </Link>
            ))}
          </div>
        </section>

        <Part>
          <HanjiChapter mark="由來" title="삼재가 뭐예요" />
          <p style={body}>
            전통적으로 띠마다 아홉 해 주기로 세 해씩 조심하라고 본 시기예요. 첫해를 들삼재, 둘째 해를 눌삼재, 셋째 해를 날삼재라고 불러요.
            2027년은 돼지·토끼·양띠의 셋째 해라 삼재가 끝나 가는 해예요.
          </p>
        </Part>

        <Part>
          <HanjiChapter mark="十二支" title="띠별로 보면" />
          <HanjiNote style={{ margin: "10px 0 16px" }}>띠 이름을 누르면 그 띠의 2027 운세로 가요.</HanjiNote>
          <HanjiTable>
            <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
              {TTI.map((t, i) => {
                const s = samjaeOf(t.branch, YEAR);
                const s2 = samjaeOf(t.branch, YEAR + 1);
                return (
                  <li key={t.slug} style={{ borderTop: i ? `1px solid ${HANJI.rule}` : "none", background: s ? HANJI.paperLight : undefined }}>
                    <Link href={ttiPagePath(YEAR, t.slug)} style={{ display: "grid", gridTemplateColumns: "36px minmax(0, 1fr) auto", alignItems: "center", gap: 10, minHeight: 52, padding: "0 8px", textDecoration: "none", color: HANJI.ink }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={smallAnimal(t.branch)} alt="" width={128} height={128} loading="lazy" style={{ display: "block", width: 36, height: 36, objectFit: "contain" }} />
                      <span style={{ ...HANJI_TYPE.strong, fontWeight: 700 }}>{t.name}</span>
                      {s ? <HanjiTag>2027 {s}</HanjiTag>
                        : <span style={{ ...HANJI_TYPE.desc, color: s2 ? HANJI.ink2 : HANJI.ink3 }}>{s2 ? `2028 ${s2}` : "삼재 아님"}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </HanjiTable>
          <HanjiNote style={{ marginTop: 12 }}>띠는 입춘(양력 2월 4일 무렵) 기준이에요. 1월이나 2월 초에 태어났다면 한 해 앞 띠일 수 있어요.</HanjiNote>
        </Part>

        {/* 이 화면에서 하나뿐인 테두리 칸 — 생일 넣고 내 카드 보기 */}
        <div style={{ ...HANJI_FRAME, marginTop: HANJI.sectionPad }}>
          <p style={{ ...HANJI_TYPE.head, margin: 0, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>내 사주로 본 2027 운세 카드<HanjiPrice price={null} /></p>
          <p style={{ ...HANJI_TYPE.desc, margin: "8px 0 0" }}>
            삼재는 띠 하나로 보는 풀이예요. 생일을 넣으면 내 사주로 본 2027 키워드와 좋은 달이 나와요. 로그인 없이 볼 수 있어요.
          </p>
          <Link href="/saju/2027?utm_source=samjae" style={{ ...hanjiButton(true), display: "inline-flex", alignItems: "center", justifyContent: "center", marginTop: 18, textDecoration: "none" }}>
            생일 넣고 내 카드 보기
          </Link>
        </div>
      </HanjiPage>
    </>
  );
}
