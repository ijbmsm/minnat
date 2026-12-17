"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { kakaoEnabled, preloadKakao, shareToKakao } from "@/lib/kakao";
import { track } from "@/lib/analytics";

/**
 * 공유 — 버튼 하나. 누르면 고르는 창이 뜬다 (2026-12-17).
 *
 * 예전에는 카카오톡·공유하기·링크 복사·X·스레드·페이스북 여섯 개가 제목 밑에 한 줄로 늘어서
 * 읽기 전에 볼 게 너무 많았다. 지금은 "공유" 하나만 보이고, 누르면
 *  - 휴대폰: 아래에서 올라오는 창 (엄지가 닿는 곳)
 *  - PC: 버튼 바로 아래 작은 창
 * 으로 같은 선택지를 띄운다. "다른 앱으로" 는 기기 공유 창(navigator.share)이 있을 때만 보인다.
 * 카카오톡은 NEXT_PUBLIC_KAKAO_JS_KEY 가 있을 때만 보인다 (src/lib/kakao.ts).
 * 미리보기 카드는 각 페이지의 og:image(/api/og/card)가 그린다.
 */

type Via = "kakao" | "copy" | "x" | "threads" | "facebook" | "native";

interface Option {
  via: Via;
  label: string;
  icon: React.ReactNode;
  /** 동그라미 색 — 카카오톡만 노란색, 나머지는 테마 색 */
  tone?: "kakao";
  href?: string;
  onSelect?: () => void | Promise<void>;
}

export function ShareBar({ url, title, text }: { url: string; title: string; text?: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [canShare, setCanShare] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const panelId = useId();

  useEffect(() => {
    setCanShare(typeof navigator !== "undefined" && typeof navigator.share === "function");
    return () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
    };
  }, []);

  const close = useCallback((refocus = true) => {
    setOpen(false);
    setCopied(false);
    if (refocus) buttonRef.current?.focus();
  }, []);

  // 열리면 창 자체로 초점(손가락으로 연 경우 첫 칸에 테두리가 안 생기게), Esc 로 닫기
  useEffect(() => {
    if (!open) return;
    if (kakaoEnabled) preloadKakao();
    panelRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  const log = (via: Via) => track("issue_share", { via, page: window.location.pathname.split("/")[1] ?? "" });

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      if (closeTimer.current) clearTimeout(closeTimer.current);
      closeTimer.current = setTimeout(() => close(false), 900);
    } catch {
      /* 복사 권한 없음 — 창은 열어 둔다 */
    }
  }

  const enc = encodeURIComponent;
  const options: Option[] = [
    ...(kakaoEnabled
      ? [{
          via: "kakao" as const,
          label: "카카오톡",
          tone: "kakao" as const,
          icon: <KakaoIcon />,
          onSelect: async () => {
            close(false);
            if (!(await shareToKakao(url))) await navigator.clipboard?.writeText(url).catch(() => {});
          },
        }]
      : []),
    { via: "copy", label: copied ? "복사했어요" : "링크 복사", icon: copied ? <CheckIcon /> : <LinkIcon />, onSelect: copy },
    { via: "x", label: "X", icon: <span className="text-[17px] font-bold leading-none">𝕏</span>, href: `https://x.com/intent/post?text=${enc(title)}&url=${enc(url)}` },
    { via: "threads", label: "스레드", icon: <span className="text-[19px] font-semibold leading-none">@</span>, href: `https://www.threads.net/intent/post?text=${enc(`${title} ${url}`)}` },
    { via: "facebook", label: "페이스북", icon: <span className="text-[19px] font-bold leading-none">f</span>, href: `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}` },
    ...(canShare
      ? [{
          via: "native" as const,
          label: "다른 앱으로",
          icon: <MoreIcon />,
          onSelect: async () => {
            close(false);
            try {
              await navigator.share({ title, text: text ?? title, url });
            } catch {
              /* 취소 */
            }
          },
        }]
      : []),
  ];

  const circle = (o: Option) =>
    `flex h-12 w-12 items-center justify-center rounded-full transition-transform group-active:scale-95 ${
      o.tone === "kakao" ? "bg-[#FEE500] text-[#191919]" : "border border-line-strong bg-raised text-fg"
    }`;
  const tile =
    "group flex w-full flex-col items-center gap-1.5 rounded-xl px-1 py-2 text-caption text-fg-2 outline-none transition-colors hover:bg-raised focus-visible:bg-raised focus-visible:ring-2 focus-visible:ring-accent";

  return (
    <div className="relative inline-block">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line-strong bg-raised px-3.5 text-meta font-semibold text-fg transition-colors hover:border-fg-3"
      >
        <ShareIcon />
        공유
      </button>

      {open && (
        <>
          {/* 바깥을 누르면 닫힌다 — 휴대폰에서는 화면을 살짝 어둡게 */}
          <div aria-hidden className="fixed inset-0 z-[60] bg-black/45 sm:bg-transparent" onClick={() => close(false)} />
          <div
            ref={panelRef}
            tabIndex={-1}
            id={panelId}
            role="dialog"
            aria-label="공유하기"
            className="share-sheet fixed outline-none inset-x-0 bottom-0 z-[61] rounded-t-2xl border-t border-line bg-card px-4 pb-[max(env(safe-area-inset-bottom),20px)] pt-3 shadow-2xl sm:absolute sm:inset-x-auto sm:bottom-auto sm:left-0 sm:top-full sm:mt-2 sm:w-[296px] sm:rounded-2xl sm:border sm:px-3 sm:pb-3 sm:pt-3"
          >
            <span aria-hidden className="mx-auto mb-3 block h-1 w-10 rounded-full bg-line-strong sm:hidden" />
            <div className="mb-2 flex items-center justify-between px-1">
              <p className="m-0 text-small font-bold text-fg">공유하기</p>
              <button
                type="button"
                onClick={() => close()}
                className="rounded-full px-2 py-1 text-meta text-fg-3 transition-colors hover:text-fg"
              >
                닫기
              </button>
            </div>
            <ul className="m-0 grid list-none grid-cols-4 gap-1 p-0 sm:grid-cols-3">
              {options.map((o) => (
                <li key={o.via}>
                  {o.href ? (
                    <a
                      data-share-option
                      href={o.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => {
                        log(o.via);
                        close(false);
                      }}
                      className={tile}
                    >
                      <span className={circle(o)}>{o.icon}</span>
                      {o.label}
                    </a>
                  ) : (
                    <button
                      data-share-option
                      type="button"
                      onClick={() => {
                        log(o.via);
                        void o.onSelect?.();
                      }}
                      className={tile}
                      aria-live={o.via === "copy" ? "polite" : undefined}
                    >
                      <span className={circle(o)}>{o.icon}</span>
                      {o.label}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}

const svg = {
  width: 20,
  height: 20,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

function ShareIcon() {
  return (
    <svg {...svg} width={16} height={16}>
      <path d="M12 3v12" />
      <path d="M7 8l5-5 5 5" />
      <path d="M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" />
    </svg>
  );
}

function LinkIcon() {
  return (
    <svg {...svg}>
      <path d="M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.5 1.5" />
      <path d="M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1.5-1.5" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg {...svg}>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

function MoreIcon() {
  return (
    <svg {...svg} fill="currentColor" stroke="none">
      <circle cx="5" cy="12" r="1.8" />
      <circle cx="12" cy="12" r="1.8" />
      <circle cx="19" cy="12" r="1.8" />
    </svg>
  );
}

function KakaoIcon() {
  return (
    <svg width={22} height={22} viewBox="0 0 24 24" aria-hidden fill="currentColor">
      <path d="M12 4C7.03 4 3 7.13 3 11c0 2.5 1.68 4.7 4.2 5.94l-.86 3.13c-.08.3.26.53.51.36l3.73-2.47c.47.05.94.08 1.42.08 4.97 0 9-3.13 9-7.04S16.97 4 12 4z" />
    </svg>
  );
}
