"use client";

import { useEffect, useState } from "react";
import { readThemePref, setThemePref, THEME_EVENT, type ThemePref } from "@/lib/theme";

const OPTIONS: { value: ThemePref; label: string; icon: React.ReactNode }[] = [
  {
    value: "system",
    label: "기기 설정",
    icon: (
      <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
        <rect x="2.5" y="3.5" width="15" height="10" rx="1.6" />
        <path d="M7 17h6M10 13.5V17" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    value: "light",
    label: "라이트",
    icon: (
      <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
        <circle cx="10" cy="10" r="3.4" />
        <path
          d="M10 2v1.8M10 16.2V18M2 10h1.8M16.2 10H18M4.3 4.3l1.3 1.3M14.4 14.4l1.3 1.3M4.3 15.7l1.3-1.3M14.4 5.6l1.3-1.3"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
  {
    value: "dark",
    label: "다크",
    icon: (
      <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
        <path d="M16.5 12.3A6.8 6.8 0 0 1 7.7 3.5a6.8 6.8 0 1 0 8.8 8.8Z" strokeLinejoin="round" />
      </svg>
    ),
  },
];

/**
 * 테마 고르기 — 기기 설정 / 라이트 / 다크. 고른 값은 이 기기에 남는다 (lib/theme.ts).
 * withLabels: 모바일 메뉴처럼 자리가 넓은 곳에서 글자도 함께 보인다.
 */
export function ThemeToggle({ withLabels = false, className = "" }: { withLabels?: boolean; className?: string }) {
  // 서버 HTML 에는 고른 값을 모른다 — 붙은 뒤에 읽어 표시한다 (테마 자체는 이미 스크립트가 적용해 둠)
  const [pref, setPref] = useState<ThemePref | null>(null);

  useEffect(() => {
    const sync = () => setPref(readThemePref());
    sync();
    window.addEventListener(THEME_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(THEME_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return (
    <div
      role="radiogroup"
      aria-label="화면 테마"
      className={`inline-flex items-center gap-0.5 rounded-full border border-line bg-card p-0.5 ${withLabels ? "w-full" : ""} ${className}`}
    >
      {OPTIONS.map((o) => {
        const on = pref === o.value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={withLabels ? undefined : o.label}
            title={o.label}
            onClick={() => {
              setThemePref(o.value);
              setPref(o.value);
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-full transition-colors ${
              withLabels ? "h-10 flex-1 text-small" : "h-7 w-8"
            } ${on ? "bg-raised text-fg shadow-surface" : "text-fg-3 hover:text-fg"}`}
          >
            {o.icon}
            {withLabels && <span>{o.label}</span>}
          </button>
        );
      })}
    </div>
  );
}
