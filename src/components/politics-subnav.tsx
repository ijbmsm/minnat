"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * 정치 메뉴는 4개까지 (UX 기준 원칙 4 "같은 건 같게 부른다").
 * - 사안: 몇 달~몇 년 이어지는 일. /politics 첫 화면과 /stories 전체 목록이 여기 속한다
 * - 기록: 처분·발언·정책 같은 하나하나의 기록. /issues 목록과 /explore 탐색이 여기 속한다
 * 예전 "스코어보드"(진영 비율)는 /politics 맨 아래로 내려갔다.
 */
const ITEMS = [
  { href: "/politics",    label: "사안",   also: ["/stories"] },
  { href: "/issues",      label: "기록",   also: ["/explore"] },
  { href: "/politicians", label: "정치인", also: [] },
  { href: "/report",      label: "제보",   also: [] },
] as const;

const POLITICS_PREFIXES = ["/politics", "/issues", "/stories", "/explore", "/politicians", "/report"];

function isPoliticsPath(p: string) {
  return POLITICS_PREFIXES.some(prefix => p.startsWith(prefix));
}

export function PoliticsSubNav() {
  const pathname = usePathname();
  if (!isPoliticsPath(pathname)) return null;

  return (
    <div className="fixed top-14 z-40 w-full border-b border-line bg-canvas/85 backdrop-blur-xl">
      <div className="mx-auto flex h-10 max-w-6xl items-center gap-0.5 px-4 overflow-x-auto scrollbar-none">
        {ITEMS.map(({ href, label, also }) => {
          const isActive =
            pathname === href ||
            (href !== "/politics" && pathname.startsWith(href)) ||
            also.some((p) => pathname.startsWith(p));
          return (
            <Link key={href} href={href} aria-current={isActive ? "page" : undefined}
              className={`flex h-8 shrink-0 items-center rounded-md px-3.5 text-meta transition-colors ${
                isActive
                  ? "bg-raised text-white font-medium"
                  : "text-fg-3 hover:text-fg-2"
              }`}>
              {label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
