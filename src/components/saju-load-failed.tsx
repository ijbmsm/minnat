"use client";

/** 저장된 풀이를 못 불러온 화면 — 예전에는 말없이 빈 입력 칸이 나와 기록이 사라진 것처럼 보였다 (2026-12-30) */
import Link from "next/link";
import { HANJI, HANJI_TYPE, HANJI_VARS, hanjiButton } from "@/components/saju-hanji";

export function SavedLoadFailed({ gone, message, onRetry }: { gone: boolean; message: string; onRetry: () => void }) {
  return (
    <div role="alert" data-theme="light" className="flex min-h-dvh items-center justify-center" style={{ ...HANJI_VARS, background: HANJI.paperDeep, padding: 24 }}>
      <div style={{ maxWidth: 360, width: "100%", textAlign: "center" }}>
        <p style={{ ...HANJI_TYPE.title, margin: 0, color: HANJI.ink }}>{gone ? "이 풀이를 찾지 못했어요" : "풀이를 불러오지 못했어요"}</p>
        <p style={{ ...HANJI_TYPE.desc, margin: "10px 0 0" }}>{gone ? "지운 풀이거나 다른 계정에서 받은 풀이예요." : message}</p>
        {!gone && <button type="button" onClick={onRetry} style={{ ...hanjiButton(true), width: "100%", marginTop: 22 }}>다시 불러오기</button>}
        <Link href="/saju" style={{ ...hanjiButton(false), display: "flex", alignItems: "center", justifyContent: "center", width: "100%", boxSizing: "border-box", marginTop: gone ? 22 : 8, textDecoration: "none" }}>사주 첫 화면</Link>
      </div>
    </div>
  );
}
