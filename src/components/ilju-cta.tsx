"use client";

import Link from "next/link";
import { useEffect } from "react";
import { track } from "@/lib/analytics";
import { INK } from "@/lib/saju-ink";

const SERIF = 'var(--font-noto-serif-kr), "Apple SD Gothic Neo", serif';

/** 일주 카드 페이지의 행동 버튼 — 누른 수를 센다 (ilju_cta_click) */
export function IljuCta({ pillar }: { pillar: string }) {
  useEffect(() => { track("ilju_view", { pillar }); }, [pillar]);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <Link href="/saju/full?from=ilju" onClick={() => track("ilju_cta_click", { pillar, to: "full" })}
        style={{ display: "block", textAlign: "center", padding: "15px 0", borderRadius: 12, background: INK.gold, color: "var(--sj-on-gold)",
          fontFamily: SERIF, fontSize: 16, fontWeight: 700, textDecoration: "none" }}>
        내 일주도 보기 · 무료, 로그인 없이
      </Link>
      <Link href="/saju/compat?mode=invite&from=ilju" onClick={() => track("ilju_cta_click", { pillar, to: "compat" })}
        style={{ display: "block", textAlign: "center", padding: "13px 0", borderRadius: 12, border: `1px solid ${INK.cardLine}`,
          color: INK.ink70, fontFamily: SERIF, fontSize: 15, textDecoration: "none" }}>
        친구랑 궁합 보기
      </Link>
    </div>
  );
}
