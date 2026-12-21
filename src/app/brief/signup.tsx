"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { cleanKeywords, MAX_KEYWORDS, PRIVACY_NOTICE, ROLES } from "@/lib/brief/keywords";

const input = {
  width: "100%", boxSizing: "border-box" as const, fontSize: 16, padding: "11px 12px", borderRadius: 10,
  border: "1px solid var(--line-strong)", background: "var(--card)", color: "var(--fg)",
};
const labelStyle = { display: "block", fontSize: 14, fontWeight: 600, margin: "16px 0 6px" };

export function BriefSignup({ suggestions }: { suggestions: string[] }) {
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [keywords, setKeywords] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [role, setRole] = useState("");
  const [website, setWebsite] = useState("");
  const [consent, setConsent] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "done" | "pending">("idle");
  const [error, setError] = useState<string | null>(null);

  const add = (raw: string) => {
    const next = cleanKeywords([...keywords, ...raw.split(/[,\n]/)]);
    setKeywords(next);
    setDraft("");
  };
  const remove = (k: string) => setKeywords(keywords.filter((x) => x !== k));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const all = cleanKeywords([...keywords, ...draft.split(/[,\n]/)]);
    if (all.length === 0) { setError("키워드를 하나 이상 넣어 주세요."); return; }
    if (!consent) { setError("개인정보 수집·이용에 동의해 주세요."); return; }
    setState("sending");
    try {
      const res = await fetch("/api/brief/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, keywords: all, role: role || null, src: params.get("src"), website, consent }),
      });
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean; pending?: boolean; error?: string };
      if (!res.ok || !body.ok) { setError(body.error ?? "신청하지 못했어요."); setState("idle"); return; }
      setState(body.pending ? "pending" : "done");
    } catch {
      setError("연결이 끊겼어요. 다시 해 주세요.");
      setState("idle");
    }
  }

  if (state === "done" || state === "pending") {
    return (
      <div style={{ marginTop: 28, padding: "18px 16px", borderRadius: 12, background: "var(--card)", border: "1px solid var(--line)" }}>
        <p style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>신청했어요</p>
        <p style={{ margin: "6px 0 0", fontSize: 15, lineHeight: 1.7, color: "var(--fg-2)" }}>
          {state === "done"
            ? "확인 메일의 버튼을 누르면 내일 아침 7시 30분부터 와요. 메일이 안 보이면 스팸함도 봐 주세요."
            : "메일 발송을 준비하고 있어요. 준비되는 대로 확인 메일을 보낼게요."}
        </p>
      </div>
    );
  }

  const unused = suggestions.filter((s) => !keywords.includes(s)).slice(0, 10);
  return (
    <form onSubmit={submit} style={{ marginTop: 28, padding: "18px 16px", borderRadius: 12, background: "var(--card)", border: "1px solid var(--line)" }}>
      <label style={labelStyle} htmlFor="brief-email">받을 이메일</label>
      <input id="brief-email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} style={input} placeholder="name@company.com" />

      <label style={labelStyle} htmlFor="brief-kw">키워드 <span style={{ fontWeight: 400, color: "var(--fg-3)" }}>정치인·정당·법안·위원회, 최대 {MAX_KEYWORDS}개</span></label>
      {keywords.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
          {keywords.map((k) => (
            <button key={k} type="button" onClick={() => remove(k)} aria-label={`${k} 빼기`}
              style={{ fontSize: 14, padding: "5px 10px", borderRadius: 999, border: "1px solid var(--accent)", background: "var(--accent-soft)", color: "var(--fg)", cursor: "pointer" }}>
              {k} ×
            </button>
          ))}
        </div>
      )}
      <input id="brief-kw" value={draft} onChange={(e) => setDraft(e.target.value)} style={input}
        placeholder="예: 정성호, 법사위, 노란봉투법 (쉼표로 여러 개)"
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); if (draft.trim()) add(draft); } }} />
      {unused.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
          <span style={{ fontSize: 13, color: "var(--fg-3)", alignSelf: "center" }}>최근 많이 나온 이름</span>
          {unused.map((s) => (
            <button key={s} type="button" onClick={() => add(s)}
              style={{ fontSize: 13, padding: "4px 9px", borderRadius: 999, border: "1px solid var(--line-strong)", background: "transparent", color: "var(--fg-2)", cursor: "pointer" }}>
              + {s}
            </button>
          ))}
        </div>
      )}

      <label style={labelStyle} htmlFor="brief-role">하는 일 <span style={{ fontWeight: 400, color: "var(--fg-3)" }}>골라 주면 메일을 맞춰 다듬어요 (선택)</span></label>
      <select id="brief-role" value={role} onChange={(e) => setRole(e.target.value)} style={input}>
        <option value="">고르지 않음</option>
        {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
      </select>

      {/* 봇 함정: 사람에게는 안 보인다 */}
      <input type="text" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true"
        style={{ position: "absolute", left: -9999, width: 1, height: 1, opacity: 0 }} />

      <fieldset style={{ margin: "18px 0 0", padding: "12px", border: "1px solid var(--line)", borderRadius: 10 }}>
        <legend style={{ fontSize: 14, fontWeight: 600, padding: "0 4px" }}>개인정보 수집·이용 (필수)</legend>
        <dl style={{ margin: 0, fontSize: 13, lineHeight: 1.7, color: "var(--fg-2)" }}>
          {PRIVACY_NOTICE.map(([k, v]) => (
            <div key={k} style={{ display: "flex", gap: 8 }}>
              <dt style={{ flex: "0 0 64px", color: "var(--fg-3)" }}>{k}</dt>
              <dd style={{ margin: 0 }}>{v}</dd>
            </div>
          ))}
        </dl>
        <p style={{ margin: "6px 0 0", fontSize: 13, color: "var(--fg-3)" }}>동의하지 않으면 체험을 신청할 수 없어요. 모든 메일 아래에 그만 받기 링크가 있어요.</p>
        <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10, fontSize: 15, cursor: "pointer" }}>
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} style={{ width: 18, height: 18 }} />
          위 내용에 동의해요
        </label>
      </fieldset>

      {error && <p role="alert" style={{ color: "var(--danger)", fontSize: 14, margin: "12px 0 0" }}>{error}</p>}
      <button type="submit" disabled={state === "sending"}
        style={{ marginTop: 18, width: "100%", fontSize: 16, fontWeight: 700, padding: "13px 0", borderRadius: 10, border: 0, background: "var(--accent)", color: "var(--on-color)", cursor: "pointer", opacity: state === "sending" ? 0.7 : 1 }}>
        {state === "sending" ? "신청하는 중…" : "2주 무료로 받아 보기"}
      </button>
    </form>
  );
}
