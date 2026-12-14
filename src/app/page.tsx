import Link from "next/link";
import { Nav } from "@/components/nav";
import { pageMeta } from "@/lib/seo";
import { STATUS_LABEL, listRadarIssues } from "@/lib/radar";
import { RadarSpark } from "@/components/radar-spark";

export const metadata = {
  // 루트 page 에는 layout 의 title.template 이 적용되지 않는다 — 여기서 완성된 제목을 준다
  ...pageMeta({
    title: "술자리 — 정치 팩트체크 · 무료 사주팔자",
    description:
      "공식 처분(기소·판결·징계)만 모은 정치 사건 기록과 전통 명리학 계산 기반 무료 사주 풀이.",
    path: "/",
  }),
};

// 사주 무료 여부는 서버 설정(SAJU_FREE_MODE)을 따른다 — credits.ts 의 isSajuFree 와 같은 규칙
const SAJU_FREE = process.env.SAJU_FREE_MODE !== "0";

const CARDS = [
  {
    href:  "/politics",
    label: "정치",
    desc:  "공식 처분만 모은 사건 기록",
    glow:  "radial-gradient(ellipse at 20% 0%, rgba(255,255,255,0.04) 0%, transparent 60%)",
  },
  {
    href:  "/saju",
    label: "사주",
    desc:  SAJU_FREE ? "지금은 모든 풀이 무료" : "원국은 로그인 없이 무료",
    glow:  "radial-gradient(ellipse at 80% 0%, rgba(255,255,255,0.04) 0%, transparent 60%)",
  },
];

// 지금 뜨는 이슈 세 개를 첫 화면에 보인다 — 처음 온 사람이 지금 무슨 얘기가 도는지 바로 보게
export const revalidate = 120;

export default async function LandingPage() {
  const now = (await listRadarIssues(12)).filter((i) => i.status !== "past").slice(0, 3);
  return (
    <>
      <Nav />
      <main className="flex min-h-dvh flex-col items-center justify-center px-4 pb-16">

        {/* 로고 */}
        <div className={`${now.length > 0 ? "mb-10" : "mb-16"} text-center`}>
          <h1
            className="text-6xl font-bold text-white tracking-tight"
            style={{ fontFamily: "'Shilla Culture', serif", WebkitTextStroke: "0.5px currentColor" }}
          >
            술자리
          </h1>
          <p className="mt-4 text-sm text-fg-3">술자리에서 꼭 나오는 두 이야기, 정치와 사주</p>
        </div>

        {/* 지금 뜨는 이슈 */}
        {now.length > 0 && (
          <section className="mb-6 w-full max-w-[440px]">
            <div className="mb-2 flex items-baseline justify-between px-1">
              <h2 className="m-0 flex items-center gap-2 text-meta font-semibold text-fg-2">
                <span aria-hidden className="live-dot h-1.5 w-1.5 rounded-full bg-accent" />
                지금 뜨는 이슈
              </h2>
              <Link href="/now" className="text-meta text-fg-3 hover:text-white">전체 보기</Link>
            </div>
            <ol className="m-0 flex list-none flex-col gap-2 p-0">
              {now.map((i, n) => (
                <li key={i.slug}>
                  <Link
                    href={`/now/${i.slug}`}
                    className="flex items-start gap-3 rounded-2xl border border-line px-4 py-3.5 transition-colors hover:border-white/[0.16]"
                    style={{ background: "rgba(255,255,255,0.018)" }}
                  >
                    <span className="mt-px tabular-nums text-meta font-semibold text-fg-3">{n + 1}</span>
                    <span className="flex-1">
                      <span className="block text-body font-semibold leading-[1.4] text-white [text-wrap:pretty]">
                        {i.explain.headline || i.title}
                      </span>
                      <span className="mt-1 block text-caption text-fg-3">
                        {STATUS_LABEL[i.status]} · {i.section}
                      </span>
                    </span>
                    <RadarSpark hours={i.signals.hourly} className="mt-1 shrink-0" />
                  </Link>
                </li>
              ))}
            </ol>
          </section>
        )}

        {/* 카드 */}
        <div className="grid grid-cols-2 gap-3 w-full max-w-[440px]">
          {CARDS.map(({ href, label, desc, glow }) => (
            <Link
              key={href}
              href={href}
              className="group relative flex flex-col overflow-hidden rounded-2xl border border-line p-7 min-h-[220px] transition-all duration-300 hover:border-white/[0.16]"
              style={{ background: `${glow}, rgba(255,255,255,0.018)` }}
            >
              {/* 상단 광택 */}
              <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent" />
              {/* hover 내부 밝기 */}
              <div className="pointer-events-none absolute inset-0 bg-white/[0.015] opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

              {/* 타이틀 — 카드 중앙 */}
              <div className="relative flex flex-1 items-center justify-center">
                <p
                  className="text-5xl font-bold tracking-tight text-white"
                  style={{ fontFamily: "'Shilla Culture', serif", WebkitTextStroke: "0.5px currentColor" }}
                >
                  {label}
                </p>
              </div>
              {/* 카드만 봐서는 뭘 하는 곳인지 몰라 그냥 나가는 경우가 있어 한 줄 설명을 단다 */}
              <p className="relative mt-3 text-center text-meta leading-snug text-fg-3">{desc}</p>

            </Link>
          ))}
        </div>

      </main>
    </>
  );
}
