"use client";

import { useContext, useEffect, useState } from "react";
import { HanjiCtx } from "@/components/saju-hanji-panel";
import { hanjiButton } from "@/components/saju-hanji";
import { track } from "@/lib/analytics";
import { kakaoEnabled, preloadKakao, shareToKakao } from "@/lib/kakao";
import { SITE_URL } from "@/lib/seo";
import { INK } from "@/lib/saju-ink";

const SERIF = 'var(--font-noto-serif-kr), "Apple SD Gothic Neo", serif';

/** 궁합 초대 링크 보내기 버튼 묶음 — 카카오톡(키가 있을 때) · 공유 시트 · 링크 복사 */
export function InviteShareActions({ path, hookLine, place, text: textOverride, title = "술자리 궁합", event = "saju_invite_share", quiet = false }: {
  path: string; hookLine: string; place: string;
  /** 공유 시트에 같이 보낼 문장 (없으면 궁합 초대 문장) */
  text?: string; title?: string;
  event?: "saju_invite_share" | "saju_group_share" | "saju_wrapped_share";
  /** 한지 화면에서 주 버튼이 따로 있을 때 — 보내기 버튼도 먹색 선으로 낮춘다 (주 버튼은 한 화면에 하나) */
  quiet?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  useEffect(() => { if (kakaoEnabled) preloadKakao(); }, []);
  const url = (from: string) => `${typeof window !== "undefined" ? window.location.origin : SITE_URL}${path}?from=${from}`;

  async function copy() {
    track(event, { via: "copy", place });
    try { await navigator.clipboard.writeText(url("link")); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* ignore */ }
  }
  async function share() {
    const text = textOverride ?? `내 사주에 "${hookLine}" 이렇게 나왔는데, 생년월일만 넣으면 우리 궁합도 바로 나와`;
    if (typeof navigator.share === "function") {
      track(event, { via: "sheet", place });
      try { await navigator.share({ title, text, url: url("link") }); return; } catch { /* 취소 */ return; }
    }
    await copy();
  }
  async function kakao() {
    track(event, { via: "kakao", place });
    if (!(await shareToKakao(`${SITE_URL}${path}?from=kakao`))) await share();
  }

  // 한지 화면 안에서는 네모 버튼 (docs/saju-hanji-spec.md): 주 버튼은 먹색 면, 나머지는 먹색 선. 카카오 노랑은 카카오 버튼 규정이라 그대로
  const hj = useContext(HanjiCtx);
  const primary: React.CSSProperties = hj
    ? { ...hanjiButton(true), flex: 1, minHeight: 48, padding: "0 12px", fontSize: 14.5 }
    : { flex: 1, padding: "13px 0", borderRadius: 2, border: "none", cursor: "pointer", fontFamily: SERIF, fontSize: 14.5, fontWeight: 600, background: INK.gold, color: "var(--sj-on-gold)" };
  const ghost: React.CSSProperties = hj
    ? { ...hanjiButton(false), flex: 1, minHeight: 48, padding: "0 12px", fontSize: 14.5 }
    : { flex: 1, padding: "12px 0", borderRadius: 2, border: `1px solid ${INK.cardLine}`, cursor: "pointer", background: "transparent", color: INK.ink70, fontFamily: SERIF, fontSize: 14.5 };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {kakaoEnabled && (
        <button onClick={kakao} style={{ ...primary, background: "#FEE500", color: "#191919", borderColor: "#FEE500" }}>카카오톡으로 보내기</button>
      )}
      <div style={{ display: "flex", gap: 8 }}>
        <button onClick={share} style={kakaoEnabled || (hj && quiet) ? ghost : primary}>
          {kakaoEnabled ? "다른 앱으로" : "카톡·문자로 보내기"}
        </button>
        <button onClick={copy} style={ghost}>{copied ? "복사했어요" : "링크 복사"}</button>
      </div>
    </div>
  );
}
