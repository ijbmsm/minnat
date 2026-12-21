"use client";

import { useState } from "react";
import { cleanKeywords, MAX_KEYWORDS } from "@/lib/brief/keywords";

const box = { marginTop: 20, padding: "16px", borderRadius: 12, background: "var(--card)", border: "1px solid var(--line)" };
const btn = (primary = false) => ({
  fontSize: 15, fontWeight: 700, padding: "11px 16px", borderRadius: 10, cursor: "pointer",
  border: primary ? 0 : "1px solid var(--line-strong)", background: primary ? "var(--accent)" : "transparent",
  color: primary ? "var(--on-color)" : "var(--fg)",
});

export function BriefManage({ token, initialKeywords, initialStatus, initialWantsPay, ask, welcome }: {
  token: string; initialKeywords: string[]; initialStatus: string; initialWantsPay: boolean; ask: "pay" | "stop" | null; welcome: boolean;
}) {
  const [status, setStatus] = useState(initialStatus);
  const [wantsPay, setWantsPay] = useState(initialWantsPay);
  const [text, setText] = useState(initialKeywords.join(", "));
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function call(action: string, extra: Record<string, unknown> = {}) {
    setBusy(true); setMsg(null);
    try {
      const res = await fetch("/api/brief/manage", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ t: token, action, ...extra }) });
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !body.ok) { setMsg(body.error ?? "저장하지 못했어요."); return false; }
      return true;
    } catch { setMsg("연결이 끊겼어요."); return false; } finally { setBusy(false); }
  }

  return (
    <>
      {welcome && status === "trial" && (
        <div style={box}><p style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>체험을 시작했어요</p>
          <p style={{ margin: "6px 0 0", fontSize: 15, color: "var(--fg-2)", lineHeight: 1.7 }}>내일 아침 7시 30분에 첫 브리핑이 가요. 2주 동안 무료예요.</p></div>
      )}

      {(ask === "pay" || wantsPay) && status !== "unsubscribed" && (
        <div style={box}>
          <p style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>체험이 끝나도 계속 받을래요?</p>
          <p style={{ margin: "6px 0 12px", fontSize: 15, color: "var(--fg-2)", lineHeight: 1.7 }}>
            지금 돈을 내는 건 아니에요. 월 4만 9천 원이면 계속 받겠다고 알려 주면, 결제가 준비될 때 먼저 연락할게요.
          </p>
          {wantsPay ? (
            <p style={{ margin: 0, fontSize: 15, color: "var(--accent)", fontWeight: 600 }}>알려 줘서 고마워요. 결제가 준비되면 메일로 먼저 알려 드릴게요.</p>
          ) : (
            <button type="button" disabled={busy} style={btn(true)} onClick={async () => { if (await call("pay", { value: true })) setWantsPay(true); }}>
              월 4.9만 원이면 계속 받을래요
            </button>
          )}
        </div>
      )}

      {status !== "unsubscribed" && (
        <div style={box}>
          <label htmlFor="kw" style={{ display: "block", fontSize: 15, fontWeight: 700, marginBottom: 8 }}>키워드 <span style={{ fontWeight: 400, color: "var(--fg-3)", fontSize: 13 }}>쉼표로 구분, 최대 {MAX_KEYWORDS}개</span></label>
          <textarea id="kw" value={text} onChange={(e) => setText(e.target.value)} rows={3}
            style={{ width: "100%", boxSizing: "border-box", fontSize: 16, padding: 10, borderRadius: 10, border: "1px solid var(--line-strong)", background: "var(--canvas)", color: "var(--fg)" }} />
          <button type="button" disabled={busy} style={{ ...btn(), marginTop: 10 }}
            onClick={async () => { const k = cleanKeywords(text); if (await call("keywords", { keywords: k })) { setText(k.join(", ")); setMsg("키워드를 바꿨어요. 내일 아침 메일부터 적용돼요."); } }}>
            키워드 저장
          </button>
        </div>
      )}

      <div style={box}>
        {status === "unsubscribed" ? (
          <>
            <p style={{ margin: "0 0 10px", fontSize: 15 }}>지금은 메일을 보내지 않아요.</p>
            <button type="button" disabled={busy} style={btn(true)} onClick={async () => { if (await call("resume")) setStatus("trial"); }}>다시 받기</button>
          </>
        ) : (
          <>
            <p style={{ margin: "0 0 10px", fontSize: 15, color: ask === "stop" ? "var(--fg)" : "var(--fg-3)" }}>{ask === "stop" ? "브리핑을 그만 받을까요?" : "더 받고 싶지 않으면"}</p>
            <button type="button" disabled={busy} style={btn()} onClick={async () => { if (await call("stop")) setStatus("unsubscribed"); }}>그만 받기</button>
          </>
        )}
      </div>
      {msg && <p role="status" style={{ marginTop: 14, fontSize: 14, color: "var(--fg-2)" }}>{msg}</p>}
    </>
  );
}
