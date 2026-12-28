"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

/**
 * 영어·일본어 사주 화면(/en, /ja)은 자기 바닥글을 쓴다 — 한국어 바닥글의 정치 링크를 보이지 않게.
 * 사주 화면(/saju)은 사주 바닥글을 쓴다 — 연애운 밑에 법원·검찰 얘기가 붙어 "정치 사이트에서 사주를 판다" 로 읽혔다 (2026-12-24 사용자 비평 두 편, 사용자 결정).
 */
export function FooterSwitch({ children, saju }: { children: React.ReactNode; saju: React.ReactNode }) {
  const p = usePathname() ?? "";
  // 사주에서 넘어온 로그인 화면도 사주 바닥글 — 결제하러 가는 길에 정치 사이트 소개가 나오지 않게 (2026-12-28)
  const [fromSaju, setFromSaju] = useState(false);
  useEffect(() => {
    setFromSaju(p === "/auth/login" && (new URLSearchParams(window.location.search).get("next") ?? "").startsWith("/saju"));
  }, [p]);
  if (fromSaju) return <>{saju}</>;
  if (/^\/(en|ja)(\/|$)/.test(p)) return null;
  if (/^\/saju(\/|$)/.test(p)) return <>{saju}</>;
  return <>{children}</>;
}
