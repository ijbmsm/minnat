"use client";

import { useEffect, useState } from "react";
import { kakaoEnabled, preloadKakao, shareToKakao } from "@/lib/kakao";

/**
 * 공유 버튼 — 휴대폰에서는 기기 공유 창(카카오톡·메시지 등)을 먼저 띄운다.
 * 카카오톡 버튼은 NEXT_PUBLIC_KAKAO_JS_KEY 가 있을 때만 보인다 (src/lib/kakao.ts).
 * 미리보기 카드는 각 페이지의 og:image(/api/og/card)가 그린다.
 */
export function ShareBar({ url, title, text }: { url: string; title: string; text?: string }) {
  const [copied, setCopied] = useState(false);
  const [canShare, setCanShare] = useState(false);
  useEffect(() => {
    setCanShare(typeof navigator !== "undefined" && typeof navigator.share === "function");
    if (kakaoEnabled) preloadKakao();
  }, []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* 복사 권한 없음 */
    }
  }
  async function kakao() {
    if (!(await shareToKakao(url))) await copy();
  }
  async function share() {
    try {
      await navigator.share({ title, text: text ?? title, url });
    } catch {
      /* 취소 */
    }
  }

  const enc = encodeURIComponent;
  const links = [
    { label: "X", href: `https://x.com/intent/post?text=${enc(title)}&url=${enc(url)}` },
    { label: "스레드", href: `https://www.threads.net/intent/post?text=${enc(`${title} ${url}`)}` },
    { label: "페이스북", href: `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}` },
  ];
  const btn =
    "inline-flex h-9 items-center rounded-full border border-line px-3.5 text-meta text-fg-2 transition-colors hover:border-line-strong hover:text-white";

  return (
    <div className="flex flex-wrap items-center gap-2">
      {kakaoEnabled && (
        <button
          type="button"
          onClick={kakao}
          className="inline-flex h-9 items-center rounded-full bg-[#FEE500] px-3.5 text-meta font-semibold text-[#191919] transition-opacity hover:opacity-90"
        >
          카카오톡
        </button>
      )}
      {canShare && (
        <button type="button" onClick={share} className={`${btn} border-line-strong bg-raised text-white`}>
          공유하기
        </button>
      )}
      <button type="button" onClick={copy} className={btn} aria-live="polite">
        {copied ? "복사했어요" : "링크 복사"}
      </button>
      {links.map((l) => (
        <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer" className={btn}>
          {l.label}
        </a>
      ))}
    </div>
  );
}
