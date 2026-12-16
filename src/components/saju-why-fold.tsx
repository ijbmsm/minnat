"use client";

import { useState, type ReactNode } from "react";
import { INK, mix } from "@/lib/saju-ink";
import { splitReadingBody } from "@/lib/saju/reading-body";

const SANS = 'var(--font-sans), "Apple SD Gothic Neo", sans-serif';

/**
 * "왜 이렇게 봤는지" — 풀이의 근거 문단을 기본으로 접어 둔다.
 * 2026-12-15 사용자 피드백: 근거를 자꾸 설명하는데 무슨 뜻인지 몰라 어렵고 지루하다.
 * 궁금한 사람만 열어 보게 한다. 종합·연애·직업·궁합 풀이가 같이 쓴다.
 */
export function WhyFold({ children, compact = false }: { children: ReactNode; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ marginTop: compact ? 12 : 14 }}>
      <button type="button" onClick={() => setOpen(v => !v)} aria-expanded={open}
        style={{
          display: "inline-flex", alignItems: "center", gap: 6, minHeight: 36, padding: "0 2px",
          background: "transparent", border: "none", cursor: "pointer",
          fontFamily: SANS, fontSize: 13.5, fontWeight: 600, color: INK.ink45,
        }}>
        <span aria-hidden style={{ display: "inline-block", fontSize: 10, transition: "transform .15s",
          transform: open ? "rotate(90deg)" : "none" }}>▶</span>
        왜 이렇게 봤는지
      </button>
      {open && (
        <div style={{ marginTop: 6, padding: "12px 14px", borderRadius: 10, background: mix(INK.ink, 0x0a),
          fontFamily: SANS, fontSize: 14.5, lineHeight: 1.75, color: INK.ink70,
          wordBreak: "keep-all", overflowWrap: "anywhere" }}>
          {children}
        </div>
      )}
    </div>
  );
}

/** 해볼 것 — 금색 띠 상자. */
export function ActionBox({ children, m = true }: { children: ReactNode; m?: boolean }) {
  return (
    <div style={{ marginTop: 14, padding: m ? "14px 16px" : "16px 18px", borderRadius: 10,
      background: mix(INK.gold, 0x14), borderLeft: `3px solid ${INK.gold}` }}>
      <p style={{ margin: "0 0 6px", fontFamily: SANS, fontSize: 12.5, fontWeight: 700, color: INK.gold }}>해볼 것</p>
      <p style={{ margin: 0, fontFamily: SANS, fontSize: m ? 15.5 : 16, color: INK.ink, lineHeight: 1.7,
        wordBreak: "keep-all", overflowWrap: "anywhere" }}>
        {children}
      </p>
    </div>
  );
}

/**
 * 용어 밑줄이 필요 없는 화면(궁합·초대)용 본문 — 본문 문단 / 접힌 근거 / 해볼 것.
 * 원국 풀이 카드(saju-page)는 용어 밑줄 때문에 같은 조각(WhyFold·ActionBox)을 직접 조립한다.
 */
export function PlainReadingBody({ body, serif = false }: { body: string; serif?: boolean }) {
  const { lead, why, action } = splitReadingBody(body);
  return (
    <>
      {lead.map((para, k) => (
        <p key={k} style={{ margin: k === lead.length - 1 ? 0 : "0 0 1em",
          fontFamily: serif ? 'var(--font-noto-serif-kr), "Apple SD Gothic Neo", serif' : SANS, fontSize: 16,
          lineHeight: 1.8, color: INK.ink, wordBreak: "keep-all", overflowWrap: "anywhere" }}>
          {para}
        </p>
      ))}
      {why.length > 0 && (
        <WhyFold compact>
          {why.map((w, k) => <p key={k} style={{ margin: k === why.length - 1 ? 0 : "0 0 0.8em" }}>{w}</p>)}
        </WhyFold>
      )}
      {action && <ActionBox>{action}</ActionBox>}
    </>
  );
}
