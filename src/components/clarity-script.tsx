"use client";

import { useEffect } from "react";
import { optedOut } from "@/lib/analytics";
import { isPrivatePath } from "@/lib/saju/my-report";
import { clarityProjectId, clarityTagSrc } from "@/lib/clarity";

const CLARITY_ID = clarityProjectId(process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID);

type ClarityQueue = { (...args: unknown[]): void; q?: unknown[][] };

/**
 * Clarity 프로젝트 ID 가 있을 때만 페이지가 다 그려진 뒤 불러온다. 첫 화면 속도에 끼어들지 않는다.
 * 운영자·점검 브라우저와 로컬은 뺀다 — 2026-12-30 녹화 목록에 우리 시험 접속이 손님과 섞여 있었다.
 */
export function ClarityScript() {
  useEffect(() => {
    const w = window as unknown as { clarity?: ClarityQueue };
    if (!CLARITY_ID || w.clarity || optedOut() || isPrivatePath(window.location.pathname)) return;
    // 태그가 도착하기 전의 호출을 모아 두는 줄 — 공식 설치 코드와 같다
    const queue: ClarityQueue = (...args) => { (queue.q ??= []).push(args); };
    w.clarity = queue;
    const el = document.createElement("script");
    el.async = true;
    el.src = clarityTagSrc(CLARITY_ID);
    document.head.appendChild(el);
  }, []);
  return null;
}
