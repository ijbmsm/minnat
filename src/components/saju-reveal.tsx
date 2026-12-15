"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { CSSProperties, ReactNode } from "react";
import { mix } from "@/lib/saju-ink";

/**
 * 결과가 열리는 순간 한 번만 — 먹이 번지듯 글자가 맺히고, 뒤에서 금빛 고리가 한 번 퍼진다.
 * transform·opacity·filter 만 움직여 휴대폰에서도 가볍다. 움직임 줄이기 설정이면 그냥 보인다.
 */
export function InkReveal({ children, delay = 0, style, play = true }: { children: ReactNode; delay?: number; style?: CSSProperties; play?: boolean }) {
  const reduce = useReducedMotion();
  if (reduce || !play) return <span style={style}>{children}</span>;
  return (
    <motion.span
      style={{ display: "inline-block", ...style }}
      initial={{ opacity: 0, scale: 1.35, filter: "blur(14px)", y: 4 }}
      animate={{ opacity: 1, scale: 1, filter: "blur(0px)", y: 0 }}
      transition={{ duration: 0.9, delay, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.span>
  );
}

/** 글자 뒤 금빛 고리 한 번 (부모는 position: relative) */
export function RevealRing({ color = "var(--sj-gold)", size = 150, delay = 0.25, style }: { color?: string; size?: number; delay?: number; style?: CSSProperties }) {
  const reduce = useReducedMotion();
  if (reduce) return null;
  return (
    <motion.span
      aria-hidden
      style={{
        position: "absolute", left: "50%", top: "50%", width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2,
        borderRadius: "50%", border: `1.5px solid ${color}`, pointerEvents: "none", boxShadow: `0 0 40px ${mix(color, 0x55)}`,
        ...style,
      }}
      initial={{ opacity: 0.85, scale: 0.35 }}
      animate={{ opacity: 0, scale: 1.6 }}
      transition={{ duration: 1.1, delay, ease: "easeOut" }}
    />
  );
}

/** 한 줄 문장이 아래서 올라오며 나타남 */
export function RiseIn({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: CSSProperties }) {
  const reduce = useReducedMotion();
  if (reduce) return <div style={style}>{children}</div>;
  return (
    <motion.div style={style} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay, ease: "easeOut" }}>
      {children}
    </motion.div>
  );
}
