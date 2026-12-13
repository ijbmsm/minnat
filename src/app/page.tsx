import Link from "next/link";
import { Nav } from "@/components/nav";
import { pageMeta } from "@/lib/seo";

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

export default function LandingPage() {
  return (
    <>
      <Nav />
      <main className="flex min-h-dvh flex-col items-center justify-center px-4 pb-16">

        {/* 로고 */}
        <div className="mb-16 text-center">
          <h1
            className="text-6xl font-bold text-white tracking-tight"
            style={{ fontFamily: "'Shilla Culture', serif", WebkitTextStroke: "0.5px currentColor" }}
          >
            술자리
          </h1>
          <p className="mt-4 text-sm text-white/45">술자리에서 꼭 나오는 두 이야기, 정치와 사주</p>
        </div>

        {/* 카드 */}
        <div className="grid grid-cols-2 gap-3 w-full max-w-[440px]">
          {CARDS.map(({ href, label, desc, glow }) => (
            <Link
              key={href}
              href={href}
              className="group relative flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] p-7 min-h-[220px] transition-all duration-300 hover:border-white/[0.16]"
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
              <p className="relative mt-3 text-center text-[13px] leading-snug text-white/55">{desc}</p>

            </Link>
          ))}
        </div>

      </main>
    </>
  );
}
