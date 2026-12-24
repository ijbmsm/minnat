import Link from "next/link";
import { NATAL_FEATURES } from "@/lib/saju/features/natal";
import { COMPAT_FEATURE } from "@/lib/saju/features/compat";
import { SAJU_GUIDE, SAJU_PAGES, type SajuPageKey } from "@/lib/saju-pages";
import { BreadcrumbJsonLd, FaqPageJsonLd } from "@/components/json-ld";
import { SITE_URL } from "@/lib/seo";
import { HANJI, HANJI_TYPE, HanjiChapter, HanjiDivider, HanjiPaper, HanjiRows } from "@/components/saju-hanji";

const ORDER: SajuPageKey[] = ["full", "today", "love", "career", "compat"];

/**
 * 사주 기능 페이지 하단 안내 (서버 렌더). 폼과 결과는 클라이언트 컴포넌트라 서버 HTML 에 설명이
 * 거의 없었다 (/saju/full 본문 452자). 검색엔진·AI 답변이 "이 풀이가 무엇을 보는지" 읽을 수 있게
 * 섹션 목록은 기능 스펙(features/)에서, 계산 재료와 FAQ 는 lib/saju-pages.ts 에서 가져온다.
 */
export function SajuGuide({ type, wide = false }: { type: SajuPageKey; wide?: boolean }) {
  const page = SAJU_PAGES[type];
  const guide = SAJU_GUIDE[type];
  const spec = type === "compat" ? COMPAT_FEATURE : NATAL_FEATURES[type];
  const head = (mark: string, title: string, id?: string) => (
    <div style={{ margin: "0 0 14px" }}>
      <HanjiDivider />
      <HanjiChapter mark={mark} title={title} id={id} />
    </div>
  );

  // 한지 디자인 (2026-12-24 "이건 왜 이래" — 한지 화면 아래에 흰 바탕 글이 그대로 붙어 있었다): 같은 종이 기둥에 편으로 나눠 쓴다
  return (
    <HanjiPaper wide={wide}>
      <BreadcrumbJsonLd
        items={[
          { name: "술자리", url: SITE_URL },
          { name: "사주", url: `${SITE_URL}/saju` },
          { name: page.title, url: `${SITE_URL}/saju/${type}` },
        ]}
      />
      <FaqPageJsonLd items={guide.faq} />
      <section aria-labelledby="saju-type-guide" style={{ maxWidth: 720 }}>
        {head("案內", "이 풀이에서 보는 것", "saju-type-guide")}
        <p style={{ ...HANJI_TYPE.desc, margin: "0 0 10px" }}>{page.description}</p>
        <HanjiRows nameWidth={92} items={spec.sections.map((s) => ({ key: s.label, name: s.label, desc: s.subtitle }))} />

        <div style={{ height: HANJI.sectionPad }} />
        {head("根據", "계산에 쓰는 것")}
        <ul style={{ ...HANJI_TYPE.desc, margin: 0, paddingLeft: 18 }}>
          {guide.looksAt.map((t) => <li key={t} style={{ padding: "3px 0" }}>{t}</li>)}
        </ul>
        <p style={{ ...HANJI_TYPE.sub, margin: "12px 0 0" }}>
          태어난 달의 두 글자(월주)는 달력의 1일이 아니라 계절이 바뀌는 시각(절기) 기준으로 나눠요.{" "}
          {type === "compat"
            ? "궁합 입력에는 출생 분과 지역이 없어서, 태어난 시각은 서울 경도 기준으로 계산해요."
            : "태어난 시각은 입력한 출생 지역의 경도에 맞춰 표준시를 보정해요."}{" "}
          화면의 점수·만세력과 글 풀이는 같은 계산 엔진의 결과를 써요.
        </p>

        <div style={{ height: HANJI.sectionPad }} />
        {head("問答", "자주 묻는 질문")}
        <dl style={{ margin: 0, borderTop: `1px solid ${HANJI.rule}` }}>
          {guide.faq.map((f) => (
            <div key={f.question} style={{ padding: "14px 0", borderBottom: `1px solid ${HANJI.rule}` }}>
              <dt style={HANJI_TYPE.strong}>{f.question}</dt>
              <dd style={{ ...HANJI_TYPE.desc, margin: "4px 0 0" }}>{f.answer}</dd>
            </div>
          ))}
        </dl>

        <div style={{ height: HANJI.sectionPad }} />
        {head("他運", "다른 풀이")}
        <ul style={{ listStyle: "none", padding: 0, margin: 0, borderTop: `1px solid ${HANJI.rule}` }}>
          {ORDER.filter((k) => k !== type).map((k) => (
            <li key={k} style={{ borderBottom: `1px solid ${HANJI.rule}` }}>
              <Link href={`/saju/${k}`} style={{ ...HANJI_TYPE.strong, display: "flex", justifyContent: "space-between", alignItems: "center", minHeight: 48, textDecoration: "none" }}>
                {SAJU_PAGES[k].title}<span aria-hidden style={HANJI_TYPE.tail}>›</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </HanjiPaper>
  );
}
