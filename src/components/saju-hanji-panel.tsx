"use client";
/**
 * 한지 화면 속 옛 칸 다리 (2026-12-23). 탭 내용(흐름·만세력·오행·대운·올해·궁합)은 예전 화면과 같이 쓰므로,
 * 칸(Panel)이 이 값을 보고 흰 카드 대신 한지 구획으로 그린다. docs/saju-style.md §4-2.
 */
import { createContext, type CSSProperties, type ReactNode } from "react";
import { SUMUK } from "@/components/saju-hanji";

/** 한지 화면 안인지 — 옛 칸(Panel)이 이 값을 보고 흰 카드 대신 한지 구획으로 그린다 */
export const HanjiCtx = createContext(false);

/** 한지 화면 속 칸 — 테두리·바탕 없이 내용만. 칸 사이는 붓 자국 하나 (같은 묶음의 첫 칸은 .hj-tab 규칙이 감춘다) */
export function HanjiPanel({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <section className="hj-panel" style={{ minWidth: 0 }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="hj-div" src={`${SUMUK}/stroke-short.png`} alt="" aria-hidden style={{ display: "block", width: 88, height: 12, margin: "26px auto 34px", opacity: 0.55 }} />
      <div style={{ ...style, border: "none", background: "transparent", borderRadius: 0, padding: 0, overflow: "visible" }}>{children}</div>
    </section>
  );
}

