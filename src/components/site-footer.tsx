import Link from "next/link";
import { BIZ_CONTACT_DEFAULT } from "@/lib/saju/paywall/contact";

/**
 * 모든 화면 공통 바닥글.
 * 예전엔 페이지마다 한 줄 문구가 달랐고(홈 "공식 처분 기록 기준 · 출처 표기" / 정치 "사회·제도의 반응을 측정합니다")
 * 소개·정정 요청·문의로 가는 길이 없었다. 누가 어떻게 만드는지, 틀리면 어디로 알리는지가 보여야 믿는다
 * (Stanford 웹 신뢰 지침 2·5번, NN/g 신뢰 4요소 '미리 밝히기'). 2026-12-20 UX 점검.
 */
const LINKS: { href: string; label: string }[] = [
  { href: "/politics", label: "정치" },
  { href: "/saju", label: "사주" },
  // 2027-01-01: 새해 운세·만세력은 검색어가 몰리는 착지 페이지인데 봇이 거의 못 찾았다(2027 쪽 Yeti 3·Googlebot 0회).
  // 바닥글은 모든 화면에 있으니, 네이버가 하루 수백 번 읽는 정치 기사에서도 이 두 곳으로 가는 길이 생긴다.
  { href: "/saju/2027", label: "2027 운세" },
  { href: "/saju/manse", label: "만세력" },
  { href: "/about#how", label: "이렇게 만들어요" },
  { href: "/about", label: "점수 기준" },
  { href: "/report", label: "정정 요청·제보" },
  { href: "/saju/terms", label: "사주 이용약관·환불" },
  { href: "/developers", label: "만세력 API" },
  { href: "/about#privacy", label: "방문 기록" },
];

function FooterShell({ name, links, children }: { name: string; links: { href: string; label: string }[]; children: React.ReactNode }) {
  return (
    <footer className="border-t border-line px-6 py-10">
      <div className="mx-auto max-w-[720px]">
        <p className="m-0 text-meta font-semibold text-fg-2">{name}</p>
        <p className="m-0 mt-1 text-caption leading-[1.7] text-fg-3">{children}</p>
        <nav aria-label="사이트 안내" className="mt-4">
          <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0">
            {links.map((l) => (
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

export function SiteFooter() {
  return (
    <FooterShell name="술자리" links={LINKS}>
      정치 기사를 편 가르지 않고 쉽게 풀어 기록하고, 사주를 풀어 드려요. 정치 점수에는 법원·검찰 같은 공식 기관의 결정만 반영하고, 모든 기록에 원문을 붙여요. 사주는 계산 화면과 오늘의 사주가 무료이고, 자세한 풀이는 1,000원이에요.
    </FooterShell>
  );
}

/** 사주 화면의 바닥글 — 사주 얘기만 한다. 정치 쪽으로 가는 길은 "술자리 소개" 하나만 남긴다 */
const SAJU_LINKS: { href: string; label: string }[] = [
  { href: "/saju", label: "사주 첫 화면" },
  { href: "/saju/2027", label: "2027 운세" },
  { href: "/saju/manse", label: "무료 만세력" },
  { href: "/saju/terms", label: "이용약관·환불" },
  { href: "/saju/terms#privacy", label: "개인정보" },
  { href: "/developers", label: "만세력 API" },
  { href: "/about", label: "술자리 소개" },
];

export function SajuFooter() {
  return (
    <FooterShell name="술자리 사주" links={SAJU_LINKS}>
      생년월일과 태어난 시각으로 여덟 글자를 계산하고, 그 값을 근거로 풀이를 써요. 계산 화면과 오늘의 사주는 무료이고, 자세한 풀이는 1,000원이에요. 문의와 환불 요청은 {BIZ_CONTACT_DEFAULT} 로 보내 주세요.
    </FooterShell>
  );
}
