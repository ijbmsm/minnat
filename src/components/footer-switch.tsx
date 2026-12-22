"use client";

import { usePathname } from "next/navigation";

/** 영어·일본어 사주 화면(/en, /ja)은 자기 바닥글을 쓴다 — 한국어 바닥글의 정치 링크를 보이지 않게 */
export function FooterSwitch({ children }: { children: React.ReactNode }) {
  const p = usePathname() ?? "";
  if (/^\/(en|ja)(\/|$)/.test(p)) return null;
  return <>{children}</>;
}
