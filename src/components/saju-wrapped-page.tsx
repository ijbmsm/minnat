"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { INK } from "@/lib/saju-ink";
import { track } from "@/lib/analytics";
import { BirthDateInput } from "./saju-birth-input";
import { GoldButton, SANS, SERIF } from "./saju-compat-ui";
import { InviteShareActions } from "./saju-invite-share";
import { parseWrappedCode, wrappedLines, wrappedOgPath, wrappedPagePath, WRAPPED_MINE_KEY } from "@/lib/saju/wrapped";
import type { WrappedResponse } from "@/app/api/saju/wrapped/route";

interface Form { year: string; month: string; day: string; sex: "male" | "female" | "" }
const EMPTY: Form = { year: "", month: "", day: "", sex: "" };

const field = {
  width: "100%", boxSizing: "border-box" as const, border: `1px solid ${INK.cardLine}`, borderRadius: 10,
  background: INK.bg, outline: "none", color: INK.ink, fontFamily: SANS, fontSize: 18, padding: "14px 12px",
};
const card = { border: `1px solid ${INK.cardLine}`, borderRadius: 14, background: INK.card, padding: "18px 16px" };
const label = { display: "block", fontFamily: SANS, fontSize: 14, fontWeight: 700, color: INK.ink, margin: "0 0 8px" };

function BirthForm({ button, onDone }: { button: string; onDone: (code: string) => void }) {
  const [f, setF] = useState<Form>(EMPTY);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const y = parseInt(f.year, 10), m = parseInt(f.month, 10), d = parseInt(f.day, 10);
  const ready = !!y && !!m && !!d && f.sex !== "";

  async function submit() {
    setTried(true);
    if (!ready || busy) return;
    setBusy(true); setErr(null);
    try {
      const person = { year: y, month: m, day: d, hour: null, minute: 0, sex: f.sex, longitudeE: 127.0, dayBoundaryRule: "midnight" };
      const res = await fetch("/api/saju/wrapped", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ person }) });
      const data = await res.json() as WrappedResponse & { error?: string };
      if (!res.ok || !data.code) { setErr(data.error ?? "다시 해 주세요."); return; }
      track("saju_wrapped_make", { via: "form" });
      onDone(data.code);
    } catch { setErr("네트워크가 끊겼어요. 다시 해 주세요."); }
    finally { setBusy(false); }
  }

  const sexBtn = (v: "male" | "female", text: string) => (
    <button type="button" onClick={() => setF({ ...f, sex: v })} aria-pressed={f.sex === v}
      style={{ flex: 1, minHeight: 46, borderRadius: 10, cursor: "pointer", fontFamily: SANS, fontSize: 15, fontWeight: 700,
        border: `1px solid ${f.sex === v ? INK.gold : INK.cardLine}`, background: f.sex === v ? "rgb(var(--sj-gold-rgb) / 0.12)" : INK.bg,
        color: f.sex === v ? INK.gold : INK.ink70 }}>{text}</button>
  );

  return (
    <div style={card}>
      <label htmlFor="w-birth" style={label}>생일 8자리</label>
      <BirthDateInput id="w-birth" year={f.year} month={f.month} day={f.day} minYear={1900} forceShowError={tried}
        inputStyle={field} onChange={p => setF(prev => ({ ...prev, ...p }))} />
      <div style={{ ...label, marginTop: 14 }}>성별 <span style={{ fontWeight: 400, color: INK.ink45 }}>(10년 운 방향에 써요)</span></div>
      <div style={{ display: "flex", gap: 8 }}>{sexBtn("female", "여")}{sexBtn("male", "남")}</div>
      <div style={{ marginTop: 16 }}>
        <GoldButton disabled={busy} onClick={submit}>{busy ? "잠깐만요…" : button}</GoldButton>
      </div>
      {tried && f.sex === "" && <p role="alert" style={{ margin: "10px 0 0", textAlign: "center", fontFamily: SANS, fontSize: 14, color: "#c0453a" }}>성별을 골라 주세요.</p>}
      {err && <p role="alert" style={{ margin: "10px 0 0", textAlign: "center", fontFamily: SANS, fontSize: 14, color: "#c0453a" }}>{err}</p>}
      <p style={{ margin: "10px 0 0", textAlign: "center", fontFamily: SANS, fontSize: 13, color: INK.ink45, wordBreak: "keep-all" }}>
        로그인 없이 돼요. 생일은 계산에만 쓰고 저장 안 해요.
      </p>
    </div>
  );
}

export function SajuWrappedPage({ code }: { code: string | null }) {
  const router = useRouter();
  const w = parseWrappedCode(code);
  const [mine, setMine] = useState<string | null>(null);
  useEffect(() => { try { setMine(localStorage.getItem(WRAPPED_MINE_KEY)); } catch { /* ignore */ } }, []);

  function open(c: string) {
    try { localStorage.setItem(WRAPPED_MINE_KEY, c); } catch { /* ignore */ }
    setMine(c);
    router.push(wrappedPagePath(c));
  }

  if (!w || !code) {
    return (
      <Shell>
        <Head title="내 2027, 카드 3장" sub="키워드 하나, 좋은 달 둘, 연애·재물·일. 생일만 넣으면 바로 나와요." />
        <BirthForm button="2027 보기" onDone={open} />
      </Shell>
    );
  }

  const isMine = mine === code;
  const l = wrappedLines(w);
  const shareText = `내 2027 키워드는 '${l.keyword}'래. 너도 생일 넣어 봐`;

  return (
    <Shell>
      <Head title={isMine ? "내 2027" : "친구의 2027"} sub={isMine ? "옆으로 넘겨 보세요. 길게 눌러 저장해도 돼요." : `키워드는 '${l.keyword}'. 너도 생일 넣으면 바로 나와요.`} />
      <div style={{ display: "flex", gap: 10, overflowX: "auto", scrollSnapType: "x mandatory", scrollbarWidth: "none", margin: "0 -16px", padding: "0 16px 6px" }}>
        {([1, 2, 3] as const).map(n => (
          <div key={n} style={{ flex: "0 0 82%", scrollSnapAlign: "center", display: "flex", flexDirection: "column", alignItems: "stretch" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={wrappedOgPath(code, n, "story")} alt={n === 1 ? `2027 키워드 ${l.keyword}` : n === 2 ? `2027 좋은 달 ${l.bestLine}` : "2027 연애·재물·일"}
              width={1080} height={1350} loading={n === 1 ? "eager" : "lazy"}
              style={{ width: "100%", height: "auto", aspectRatio: "1080 / 1350", borderRadius: 14, border: `1px solid ${INK.cardLine}`, background: "#0a0807" }} />
            {isMine && (
              <a href={wrappedOgPath(code, n, "story")} download={`2027-${n}.png`} onClick={() => track("saju_wrapped_save", { n })}
                style={{ marginTop: 8, textAlign: "center", fontFamily: SANS, fontSize: 13.5, color: INK.ink70, textDecoration: "underline", textUnderlineOffset: 3 }}>
                {n}번 저장
              </a>
            )}
          </div>
        ))}
      </div>

      {isMine ? (
        <div style={{ marginTop: 18 }}>
          <InviteShareActions path={wrappedPagePath(code)} hookLine={shareText} text={shareText} title="내 2027" place="wrapped" event="saju_wrapped_share" />
          <p style={{ margin: "14px 0 0", textAlign: "center", fontFamily: SANS, fontSize: 12.5, color: INK.ink45, wordBreak: "keep-all" }}>
            사주 계산으로 뽑은 재미용 카드예요.
          </p>
        </div>
      ) : (
        <div style={{ marginTop: 22 }}>
          <h2 style={{ margin: "0 0 10px", fontFamily: SERIF, fontSize: 19, fontWeight: 600, textAlign: "center" }}>내 2027도 보기</h2>
          <BirthForm button="내 카드 보기" onDone={open} />
        </div>
      )}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main style={{ minHeight: "100dvh", background: INK.bg, color: INK.ink, fontFamily: SERIF, paddingTop: 56, paddingBottom: 48 }}>
      <div style={{ maxWidth: 480, margin: "0 auto", padding: "0 16px" }}>{children}</div>
    </main>
  );
}

function Head({ title, sub }: { title: string; sub: string }) {
  return (
    <div style={{ textAlign: "center", padding: "24px 0 16px" }}>
      <h1 style={{ margin: 0, fontSize: 26, fontWeight: 600, lineHeight: 1.4, wordBreak: "keep-all" }}>{title}</h1>
      <p style={{ margin: "6px 0 0", fontFamily: SANS, fontSize: 14, color: INK.ink70, wordBreak: "keep-all" }}>{sub}</p>
    </div>
  );
}
