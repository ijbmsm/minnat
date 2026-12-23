import Link from "next/link";
import { NATAL_FEATURES } from "@/lib/saju/features/natal";
import { COMPAT_FEATURE } from "@/lib/saju/features/compat";
import { SAJU_GUIDE, SAJU_PAGES, type SajuPageKey } from "@/lib/saju-pages";
import { BreadcrumbJsonLd, FaqPageJsonLd } from "@/components/json-ld";
import { SITE_URL } from "@/lib/seo";

const INK = "rgb(var(--sj-ink-rgb) / 0.94)";
const INK70 = "rgb(var(--sj-ink-rgb) / 0.70)";
const HAIR = "rgb(var(--sj-ink-rgb) / 0.085)";
const ORDER: SajuPageKey[] = ["full", "today", "love", "career", "compat"];

/**
 * 사주 기능 페이지 하단 안내 (서버 렌더). 폼과 결과는 클라이언트 컴포넌트라 서버 HTML 에 설명이
 * 거의 없었다 (/saju/full 본문 452자). 검색엔진·AI 답변이 "이 풀이가 무엇을 보는지" 읽을 수 있게
 * 섹션 목록은 기능 스펙(features/)에서, 계산 재료와 FAQ 는 lib/saju-pages.ts 에서 가져온다.
 */
export function SajuGuide({ type }: { type: SajuPageKey }) {
  const page = SAJU_PAGES[type];
  const guide = SAJU_GUIDE[type];
  const spec = type === "compat" ? COMPAT_FEATURE : NATAL_FEATURES[type];
  const h2 = { color: INK, fontSize: 18, fontWeight: 600, margin: "40px 0 12px" } as const;

  return (
    <div style={{ background: "var(--sj-bg)" }}>
      <BreadcrumbJsonLd
        items={[
          { name: "술자리", url: SITE_URL },
          { name: "사주", url: `${SITE_URL}/saju` },
          { name: page.title, url: `${SITE_URL}/saju/${type}` },
        ]}
      />
      <FaqPageJsonLd items={guide.faq} />
      <section
        aria-labelledby="saju-type-guide"
        style={{ maxWidth: 880, margin: "0 auto", padding: "24px 24px 96px", color: INK70, fontSize: 14, lineHeight: 1.7 }}
      >
        <h2 id="saju-type-guide" style={{ ...h2, marginTop: 0 }}>
          {page.title} — 이 풀이에서 보는 것
        </h2>
        <p style={{ margin: "0 0 12px" }}>{page.description}</p>
        <ol style={{ margin: 0, paddingLeft: 20 }}>
          {spec.sections.map((s) => (
            <li key={s.label}>
              <strong style={{ color: INK, fontWeight: 600 }}>{s.label}</strong> — {s.subtitle}
            </li>
          ))}
        </ol>

        <h2 style={h2}>계산에 쓰는 것</h2>
        <ul style={{ margin: 0, paddingLeft: 20 }}>
          {guide.looksAt.map((t) => <li key={t}>{t}</li>)}
        </ul>
        <p style={{ margin: "12px 0 0" }}>
          태어난 달의 두 글자(월주)는 달력의 1일이 아니라 계절이 바뀌는 시각(절기) 기준으로 나눠요.{" "}
          {type === "compat"
            ? "궁합 입력에는 출생 분과 지역이 없어서, 태어난 시각은 서울 경도 기준으로 계산해요."
            : "태어난 시각은 입력한 출생 지역의 경도에 맞춰 표준시를 보정해요."}{" "}
          화면의 점수·만세력과 글 풀이는 같은 계산 엔진의 결과를 써요.
        </p>

        <h2 style={h2}>자주 묻는 질문</h2>
        <dl style={{ margin: 0 }}>
          {guide.faq.map((f) => (
            <div key={f.question} style={{ padding: "12px 0", borderBottom: `1px solid ${HAIR}` }}>
              <dt style={{ color: INK, fontWeight: 600 }}>{f.question}</dt>
              <dd style={{ margin: "4px 0 0" }}>{f.answer}</dd>
            </div>
          ))}
        </dl>

        <h2 style={h2}>다른 풀이</h2>
        <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {ORDER.filter((k) => k !== type).map((k) => (
            <li key={k} style={{ padding: "6px 0" }}>
              <Link href={`/saju/${k}`} style={{ color: INK, textDecoration: "none" }}>{SAJU_PAGES[k].title}</Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
