"use client";

import { sendGAEvent } from "@next/third-parties/google";
import type { SiteEvent } from "@/lib/site-events";

/** 사주 퍼널 이벤트 이름 — GA4 DebugView 에서 이 이름으로 필터한다. */
export type SajuEvent = Extract<SiteEvent, `saju_${string}` | `ilju_${string}`>;

/**
 * 정치 쪽 참여 이벤트 — "들어왔다가 바로 나가는" 이유를 보려면 읽은 깊이와
 * 첫 참여(반응·댓글·팔로우)까지의 단계가 필요하다.
 */
export type PoliticsEvent = Extract<SiteEvent, `issue_${string}` | `story_${string}` | 'radar_poll' | `debate_${string}`>;

export type AppEvent = SajuEvent | PoliticsEvent;

type Primitive = string | number | boolean;

function randomId(): string {
  const a = new Uint8Array(12);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 20);
}

/** 브라우저마다 무작위 id (localStorage) — 순방문자 수를 세는 데만 쓴다 */
function idFrom(store: Storage, key: string): string | null {
  try {
    let v = store.getItem(key);
    if (!v) { v = randomId(); store.setItem(key, v); }
    return v;
  } catch {
    return null;
  }
}

/** 들어온 경로 표식(?from=kakao, utm_source) — 세션 안에서 유지 */
function sourceOf(): string | null {
  try {
    const q = new URLSearchParams(window.location.search);
    const s = q.get("from") ?? q.get("utm_source");
    if (s) { sessionStorage.setItem("mn_src", s); return s; }
    return sessionStorage.getItem("mn_src");
  } catch {
    return null;
  }
}

/** 1st-party 비콘 (/api/t → Supabase site_events). 실패해도 무시. */
export function beacon(event: SiteEvent, props: Record<string, Primitive> = {}): void {
  try {
    if (typeof window === "undefined") return;
    const payload = JSON.stringify({
      e: event,
      p: window.location.pathname,
      v: idFrom(localStorage, "mn_vid"),
      s: idFrom(sessionStorage, "mn_sid"),
      r: document.referrer || null,
      src: sourceOf(),
      props,
    });
    const blob = new Blob([payload], { type: "application/json" });
    if (!navigator.sendBeacon?.("/api/t", blob)) {
      void fetch("/api/t", { method: "POST", body: payload, keepalive: true, headers: { "Content-Type": "application/json" } });
    }
  } catch { /* ignore */ }
}

/** 실패해도 UI 를 막지 않는다. GA(설정돼 있으면) + 1st-party 비콘 둘 다 보낸다. */
export function track(event: AppEvent, params: Record<string, Primitive> = {}): void {
  try {
    if (typeof window === "undefined") return;
    sendGAEvent("event", event, params);
  } catch { /* ignore */ }
  beacon(event, params);
}
