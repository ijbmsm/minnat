import Link from "next/link";

/**
 * 모든 화면 공통 바닥글.
 * 예전엔 페이지마다 한 줄 문구가 달랐고(홈 "공식 처분 기록 기준 · 출처 표기" / 정치 "사회·제도의 반응을 측정합니다")
 * 소개·정정 요청·문의로 가는 길이 없었다. 누가 어떻게 만드는지, 틀리면 어디로 알리는지가 보여야 믿는다
 * (Stanford 웹 신뢰 지침 2·5번, NN/g 신뢰 4요소 '미리 밝히기'). 2026-12-20 UX 점검.
 */
const LINKS: { href: string; label: string }[] = [
  { href: "/politics", label: "정치" },
  { href: "/saju", label: "사주" },
  { href: "/about#how", label: "이렇게 만들어요" },
  { href: "/about", label: "점수 기준" },
  { href: "/report", label: "정정 요청·제보" },
  { href: "/saju/terms", label: "사주 이용약관·환불" },
  { href: "/developers", label: "만세력 API" },
  { href: "/about#privacy", label: "방문 기록" },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-line px-6 py-10">
      <div className="mx-auto max-w-[720px]">
        <p className="m-0 text-meta font-semibold text-fg-2">술자리</p>
        <p className="m-0 mt-1 text-caption leading-[1.7] text-fg-3">
          정치 기사를 편 가르지 않고 쉽게 풀어 기록하고, 사주를 풀어 드려요. 정치 점수에는 법원·검찰 같은 공식 기관의 결정만 반영하고, 모든 기록에 원문을 붙여요. 사주는 계산 화면과 오늘의 사주가 무료이고, 자세한 풀이는 1,000원이에요.
        </p>
        <nav aria-label="사이트 안내" className="mt-4">
          <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0">
            {LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="inline-block py-1.5 text-caption text-fg-3 transition-colors hover:text-fg">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
