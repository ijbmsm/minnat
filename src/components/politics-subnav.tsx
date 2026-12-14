"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/politics",    label: "스코어보드" },
  { href: "/issues",      label: "이슈" },
  { href: "/stories",     label: "사건 추적" },
  { href: "/explore",     label: "탐색" },
  { href: "/politicians", label: "정치인" },
  { href: "/report",      label: "제보" },
] as const;

const POLITICS_PREFIXES = ["/politics", "/issues", "/stories", "/explore", "/politicians", "/report"];

function isPoliticsPath(p: string) {
  return POLITICS_PREFIXES.some(prefix => p.startsWith(prefix));
}

export function PoliticsSubNav() {
  const pathname = usePathname();
  if (!isPoliticsPath(pathname)) return null;

  return (
    <div className="fixed top-14 z-40 w-full border-b border-line bg-canvas/70 backdrop-blur-xl">
      <div className="mx-auto flex h-10 max-w-6xl items-center gap-0.5 px-4 overflow-x-auto scrollbar-none">
        {ITEMS.map(({ href, label }) => {
          const isActive = pathname === href || (href !== "/politics" && pathname.startsWith(href));
          return (
            <Link key={href} href={href}
              className={`shrink-0 rounded-md px-3 py-1 text-caption transition-colors ${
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
