import { Suspense, cache } from "react";
import { josa } from "@/lib/saju/compat-plain";
import { iljuCard, iljuOgPath } from "@/lib/saju/ilju";
import { notFound } from "next/navigation";
import { Nav } from "@/components/nav";
import Skeleton from "./skeleton";
import { SajuPage } from "@/components/saju-page";
import { loadPublicReading as loadPublicReadingRaw } from "@/lib/saju/reading-public";
import { readingLead } from "@/lib/saju/reading-body";
import { chartTraitsOf } from "@/lib/saju/chart-traits";
import type { Metadata } from "next";
import { readingCardPath, readingCardText, sectionsVersion } from "@/lib/saju/reading-share";

export const dynamic = "force-dynamic";

// generateMetadata 와 페이지가 같은 요청에서 두 번 조회하지 않게 한다
const loadPublicReading = cache(loadPublicReadingRaw);

/** 마크다운 기호를 걷고 앞부분만 — 서버 요약용 */
function excerpt(body: string, max = 360): string {
  const plain = body.replace(/[#*_>`~-]+/g, " ").replace(/\s+/g, " ").trim();
  return plain.length > max ? `${plain.slice(0, max).trimEnd()}…` : plain;
}

const TYPE_LABEL: Record<string, string> = {
  full:   "종합 사주",
  love:   "연애운",
  career: "직업운",
  today:  "오늘 운세",
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const reading = await loadPublicReading(id);
  if (!reading) return { title: "사주 풀이" };

  const typeLabel = TYPE_LABEL[reading.type] ?? "사주 풀이";
  const dm = reading.chart.day.stem;
  const dayPillar = `${dm}${reading.chart.day.branch}`;

  // 미리보기 카드는 출생정보 없이 그린다. 풀이 글이 있으면 그 풀이 카드(총평 제목·첫 문단), 없으면 일주 카드
  const card = iljuCard(dm, reading.chart.day.branch);
  const secs = reading.ai_sections ?? [];
  // 고민을 적고 받은 풀이는 첫 섹션이 고민에 답하며 시작한다 — 링크만 붙여도 펼쳐지는 미리보기엔 일주 카드를 쓴다
  const head = secs.length && !reading.has_concern ? readingCardText(secs, "og").headline : "";
  const image = head
    ? `https://drinkplace.kr${readingCardPath(id, "og", sectionsVersion(secs))}`
    : `https://drinkplace.kr${iljuOgPath(dm, reading.chart.day.branch, chartTraitsOf(reading.chart).group)}`;

  return {
    title: `${dayPillar} ${typeLabel}`,
    description: `${dayPillar} 일주의 ${typeLabel}${josa(typeLabel, '이에요', '예요')}. 전통 명리학으로 계산하고 AI가 풀이를 써요.`,
    alternates: { canonical: `https://drinkplace.kr/saju/view/${id}` },
    openGraph: {
      title: head ? `${head} · ${dayPillar} 일주 ${typeLabel}` : `나는 ${dayPillar} 일주, ${card.nickname}`,
      description: head ? `${card.nickname} 일주의 ${typeLabel} 풀이예요. 내 사주도 무료로 볼 수 있어요.` : `${chartTraitsOf(reading.chart).line} · ${typeLabel}`,
      url: `https://drinkplace.kr/saju/view/${id}`,
      images: [{
        url: image,
        width: 1200,
        height: 630,
      }],
    },
    twitter: { card: "summary_large_image" },
  };
}

export default async function PublicSajuPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  // 스트리밍(Suspense) 전에 존재부터 확인한다 — 여기서 notFound() 해야 상태 코드가 404 로 나간다
  const reading = await loadPublicReading(id);
  if (!reading) notFound();

  const dm = reading.chart.day.stem;
  // 일간 정해진 문구 대신 여덟 글자 전체에서 고른 한 줄·키워드 (chart-traits.ts)
  const traits = chartTraitsOf(reading.chart);
  const dayPillar = `${dm}${reading.chart.day.branch}`;
  const typeLabel = TYPE_LABEL[reading.type] ?? "사주 풀이";
  const first = reading.ai_sections?.find((sec) => sec.body?.trim());

  return (
    <>
      <Nav />
      <Suspense fallback={<Skeleton />}>
        <SajuPage readingId={id} publicApi />
      </Suspense>
      {/*
        서버 렌더 요약. 풀이 본문은 클라이언트가 불러오므로 이게 없으면 봇에게는 빈 페이지다(소프트 404).
        출생정보는 넣지 않는다 — 일주·키워드·첫 섹션 발췌만.
      */}
      <section
        aria-label="풀이 요약"
        style={{
          maxWidth: 640, margin: "0 auto", padding: "32px 20px 64px",
          borderTop: "1px solid rgb(var(--sj-ink-rgb) / 0.085)",
          fontFamily: "var(--font-noto-serif-kr), serif", color: "rgb(var(--sj-ink-rgb) / 0.70)",
        }}
      >
        <h2 style={{ fontSize: 16, fontWeight: 500, color: "rgb(var(--sj-ink-rgb) / 0.94)", margin: "0 0 8px" }}>
          {dayPillar} 일주 · {typeLabel} 요약
        </h2>
        <p style={{ fontSize: 13, margin: "0 0 12px", color: "rgb(var(--sj-ink-rgb) / 0.56)" }}>{traits.keywords.join(" · ")}</p>
        <p style={{ fontSize: 14, lineHeight: 1.75, margin: "0 0 12px" }}>{traits.line} {traits.detail}</p>
        {first && (
          <>
            <h3 style={{ fontSize: 14, fontWeight: 500, color: "rgb(var(--sj-ink-rgb) / 0.94)", margin: "16px 0 6px" }}>{first.title}</h3>
            <p style={{ fontSize: 14, lineHeight: 1.75, margin: 0 }}>{excerpt(readingLead(first.body))}</p>
          </>
        )}
      </section>
    </>
  );
}
