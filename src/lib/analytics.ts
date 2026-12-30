"use client";

import { sendGAEvent } from "@next/third-parties/google";
import type { SiteEvent } from "@/lib/site-events";

/** 사주 퍼널 이벤트 이름 — GA4 DebugView 에서 이 이름으로 필터한다. */
export type SajuEvent = Extract<SiteEvent, `saju_${string}` | `ilju_${string}`>;

/**
 * 정치 쪽 참여 이벤트 — "들어왔다가 바로 나가는" 이유를 보려면 읽은 깊이와
 * 첫 참여(반응·댓글·팔로우)까지의 단계가 필요하다.
 */
export type PoliticsEvent = Extract<SiteEvent, `issue_${string}` | `story_${string}` | 'radar_poll' | `debate_${string}` | `quiz_${string}`>;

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

/**
 * 우리 쪽 방문(운영자·점검 브라우저)을 측정에서 빼는 스위치.
 * 아무 주소에 ?notrack=1 을 붙여 한 번 열면 이 브라우저는 그때부터 기록하지 않는다(?notrack=0 으로 해제).
 * 2026-12-18: 12/17 이후 방문 기록 대부분이 운영자 확인·화면 캡처였다 — 이걸 섞으면 개선 루프가
 * 우리 클릭을 보고 화면을 바꾸게 된다.
 */
export function trackingOptedOut(search: string, store: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null): boolean {
  try {
    const flag = new URLSearchParams(search).get("notrack");
    if (store && flag === "1") store.setItem("mn_notrack", "1");
    if (store && flag === "0") store.removeItem("mn_notrack");
    if (flag === "1") return true;
    if (flag === "0") return false;
    return store?.getItem("mn_notrack") === "1";
  } catch {
    return false;
  }
}

/** 내 컴퓨터에서 띄운 개발 서버인지 — 로컬도 운영 DB 를 보기 때문에 기록을 보내면 방문 수치가 오염된다 (2026-12-24: 화면 캡처로 124건이 쌓였다) */
export function isLocalHost(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]" || hostname.endsWith(".local");
}

/** 이 브라우저를 측정에서 빼는가 — 자체 집계와 Clarity 녹화가 같이 쓴다 */
export function optedOut(): boolean {
  if (isLocalHost(window.location.hostname)) return true;
  let store: Storage | null = null;
  try { store = window.localStorage; } catch { /* 사생활 모드 등 */ }
  return trackingOptedOut(window.location.search, store);
}

/** 1st-party 비콘 (/api/t → Supabase site_events). 실패해도 무시. */
export function beacon(event: SiteEvent, props: Record<string, Primitive> = {}): void {
  try {
    if (typeof window === "undefined") return;
    if (optedOut()) return;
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
    if (optedOut()) return;
    sendGAEvent("event", event, params);
  } catch { /* ignore */ }
  beacon(event, params);
}
