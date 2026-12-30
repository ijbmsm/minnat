"use client";

/** 지우기 전에 묻는 창 하나 — 브라우저 기본 창은 앱 안 브라우저에서 막히기도 하고 화면마다 모양이 달랐다 (2026-12-30) */
import { useCallback, useState, type ReactNode } from "react";
import { HANJI, HANJI_TYPE, HANJI_VARS, hanjiButton, hanjiSheet } from "@/components/saju-hanji";

interface Ask { title: string; desc?: string; yes: string; done: (ok: boolean) => void }

export function useConfirm(): [(q: Omit<Ask, "done">) => Promise<boolean>, ReactNode] {
  const [q, setQ] = useState<Ask | null>(null);
  const ask = useCallback((x: Omit<Ask, "done">) => new Promise<boolean>(done => setQ({ ...x, done })), []);
  const end = (ok: boolean) => { q?.done(ok); setQ(null); };
  const node = q && (
    <div role="dialog" aria-modal="true" aria-label={q.title} data-theme="light" onClick={e => { if (e.target === e.currentTarget) end(false); }}
      style={{ ...HANJI_VARS, position: "fixed", inset: 0, zIndex: 80, background: "rgba(20,17,14,0.55)", display: "flex", alignItems: "flex-end", justifyContent: "center", textAlign: "left" }}>
      <div style={{ ...hanjiSheet(), width: "100%", maxWidth: 480, boxSizing: "border-box", padding: "26px 22px calc(24px + env(safe-area-inset-bottom))" }}>
        <p style={{ ...HANJI_TYPE.title, margin: 0, color: HANJI.ink }}>{q.title}</p>
        {q.desc && <p style={{ ...HANJI_TYPE.desc, margin: "8px 0 0" }}>{q.desc}</p>}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 20 }}>
          <button type="button" autoFocus onClick={() => end(false)} style={hanjiButton(false)}>그대로 두기</button>
          <button type="button" onClick={() => end(true)} style={hanjiButton(true)}>{q.yes}</button>
        </div>
      </div>
    </div>
  );
  return [ask, node];
}
