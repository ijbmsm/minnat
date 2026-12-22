"use client";

/**
 * /saju 첫 화면 — 이 기기에 생일을 기억해 둔 사람에게 "오늘의 사주 바로 보기".
 * 로그인한 사람은 마이페이지(TodayButton)에 같은 게 있다. 여기는 가입 안 한 사람용 (src/lib/saju/remember.ts).
 * 처음 온 사람(서버 렌더·기억 없음)에게는 아무것도 그리지 않는다.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { loadRemembered, rememberedLabel, type RememberedBirth } from "@/lib/saju/remember";
import { track } from "@/lib/analytics";
import { kstDate } from "@/lib/saju/time";

const INK = "rgb(var(--sj-ink-rgb) / 0.94)";
const INK70 = "rgb(var(--sj-ink-rgb) / 0.70)";
const HAIR = "rgb(var(--sj-ink-rgb) / 0.085)";

export function SajuWelcomeBack() {
  const [me, setMe] = useState<RememberedBirth | null>(null);
  useEffect(() => { setMe(loadRemembered()); }, []);
  if (!me) return null;
  const { month, day } = kstDate();
  return (
    <section aria-label="오늘의 사주 바로 보기" style={{ fontFamily: "var(--font-sans), sans-serif", marginBottom: 24 }}>
      <Link
        href="/saju/today"
        onClick={() => track("saju_welcome_back_click", {})}
        style={{
          display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12,
          border: `1px solid ${HAIR}`, borderRadius: 14, padding: "14px 18px", minHeight: 56, textDecoration: "none",
        }}
      >
        <span style={{ minWidth: 0 }}>
          <span style={{ display: "block", color: INK, fontSize: 16, fontWeight: 700 }}>{month}월 {day}일 오늘의 사주 바로 보기</span>
          <span style={{ display: "block", color: INK70, fontSize: 13, marginTop: 2, wordBreak: "keep-all" }}>
            {rememberedLabel(me)} · 이 기기에 기억해 둔 생일로
          </span>
        </span>
        <span aria-hidden style={{ color: INK70, fontSize: 18 }}>→</span>
      </Link>
    </section>
  );
}
