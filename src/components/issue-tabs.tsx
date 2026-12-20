import Link from "next/link";

/** /now 와 /big 위 탭 — 메뉴에서 '이슈' 하나로 묶은 두 갈래 (2026-12-20 UX 점검) */
export function IssueTabs({ active }: { active: "now" | "big" }) {
  const tabs = [
    { key: "now", href: "/now", label: "오늘 뜨는 일" },
    { key: "big", href: "/big", label: "며칠째 큰 일" },
  ] as const;
  return (
    <nav aria-label="이슈 갈래" className="mb-5 flex gap-1 rounded-xl border border-line bg-card p-1">
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          aria-current={active === t.key ? "page" : undefined}
          className={`flex h-10 flex-1 items-center justify-center rounded-lg text-meta font-semibold transition-colors ${
            active === t.key ? "bg-raised text-fg" : "text-fg-3 hover:text-fg"
          }`}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
