"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { INK } from "@/lib/saju-ink";
import { SAJU_CARD_FRAME } from "@/components/saju-ui";
import { track } from "@/lib/analytics";
import { BirthDateInput } from "./saju-birth-input";
import { GoldButton, SANS, SERIF } from "./saju-compat-ui";
import { InviteShareActions } from "./saju-invite-share";
import { NewYearOffer } from "./saju-paywall";
import { parseWrappedCode, wrappedLines, wrappedOgPath, wrappedPagePath, WRAPPED_MINE_KEY } from "@/lib/saju/wrapped";
import type { WrappedResponse } from "@/app/api/saju/wrapped/route";

interface Form { year: string; month: string; day: string; sex: "male" | "female" | "" }
const EMPTY: Form = { year: "", month: "", day: "", sex: "" };

const field = {
  width: "100%", boxSizing: "border-box" as const, border: `1px solid ${INK.cardLine}`, borderRadius: 10,
  background: INK.bg, outline: "none", color: INK.ink, fontFamily: SANS, fontSize: 18, padding: "14px 12px",
};
const card = { ...SAJU_CARD_FRAME, padding: "18px 16px" };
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
    } catch { setErr("인터넷 연결이 잠깐 끊겼어요. 다시 눌러 주세요."); }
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
        로그인 없이 볼 수 있어요. 생일은 계산에만 쓰고 저장하지 않아요.
      </p>
    </div>
  );
}

export function SajuWrappedPage({ code }: { code: string | null }) {
  const router = useRouter();
  const w = parseWrappedCode(code);
  const [mine, setMine] = useState<string | null>(null);
  useEffect(() => { try { setMine(localStorage.getItem(WRAPPED_MINE_KEY)); } catch { /* ignore */ } }, []);

  // 카드 넘기기 — 손가락은 스크롤로, PC 는 버튼·키보드·마우스 끌기로
  const scroller = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [finePointer, setFinePointer] = useState(false);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  useEffect(() => {
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const h = () => setFinePointer(mq.matches);
    h();
    mq.addEventListener("change", h);
    return () => mq.removeEventListener("change", h);
  }, []);

  function cards(): HTMLElement[] {
    return scroller.current ? Array.from(scroller.current.querySelectorAll<HTMLElement>("[data-card]")) : [];
  }
  function go(i: number) {
    const el = scroller.current;
    const list = cards();
    const n = Math.max(0, Math.min(list.length - 1, i));
    const card = list[n];
    if (!el || !card) return;
    el.scrollTo({ left: card.offsetLeft - (el.clientWidth - card.clientWidth) / 2, behavior: "smooth" });
    setActive(n);
  }
  function onScroll() {
    const el = scroller.current;
    if (!el || drag.current) return;
    const mid = el.scrollLeft + el.clientWidth / 2;
    let best = 0, bestD = Infinity;
    cards().forEach((c, i) => { const d = Math.abs(c.offsetLeft + c.clientWidth / 2 - mid); if (d < bestD) { bestD = d; best = i; } });
    setActive(best);
  }
  function dragStart(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse" || !scroller.current) return;
    drag.current = { x: e.clientX, left: scroller.current.scrollLeft, moved: false };
  }
  function dragMove(e: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current, el = scroller.current;
    if (!d || !el) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) > 5) { d.moved = true; setDragging(true); el.setPointerCapture(e.pointerId); }
    if (d.moved) el.scrollLeft = d.left - dx;
  }
  function dragEnd(e: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.moved) {
      const dx = e.clientX - d.x;
      setDragging(false);
      go(dx < -40 ? active + 1 : dx > 40 ? active - 1 : active);
    }
  }
  const arrow = (side: "left" | "right", off: boolean) => ({
    position: "absolute" as const, top: "42%", left: side === "left" ? -6 : undefined, right: side === "right" ? -6 : undefined, transform: "translateY(-50%)", width: 44, height: 44, borderRadius: 999,
    border: `1px solid ${INK.cardLine}`, background: INK.card, color: INK.ink, fontSize: 26, lineHeight: 1, cursor: off ? "default" : "pointer",
    opacity: off ? 0.35 : 1, boxShadow: "0 6px 18px -8px rgba(0,0,0,0.35)", display: "flex", alignItems: "center", justifyContent: "center", paddingBottom: 3,
  });

  function open(c: string) {
    try { localStorage.setItem(WRAPPED_MINE_KEY, c); } catch { /* ignore */ }
    setMine(c);
    router.push(wrappedPagePath(c));
  }

  if (!w || !code) {
    return (
      <Shell>
        <Head title="내 2027, 카드 3장" sub="키워드 하나, 좋은 달 둘, 일·돈·연애가 나와요. 생일만 넣으면 바로 볼 수 있어요." />
        <BirthForm button="2027 보기" onDone={open} />
      </Shell>
    );
  }

  const isMine = mine === code;
  const l = wrappedLines(w);
  const shareText = `내 2027 키워드는 '${l.keyword}'래. 너도 생일 넣어 봐`;

  return (
    <Shell>
      <Head title={isMine ? "내 2027" : "친구의 2027"} sub={isMine
        ? (finePointer ? "‹ › 버튼이나 키보드 화살표로 넘겨 보세요. 카드 아래 '저장'으로 받을 수 있어요." : "옆으로 넘겨 보세요. 길게 눌러 저장해도 돼요.")
        : `친구의 키워드는 '${l.keyword}'예요. 생일만 넣으면 내 것도 바로 나와요.`} />
      <div style={{ position: "relative" }}>
        <div ref={scroller} role="region" aria-roledescription="carousel" aria-label="2027 카드 3장" tabIndex={0}
          onKeyDown={e => {
            if (e.key === "ArrowRight") { e.preventDefault(); go(active + 1); }
            else if (e.key === "ArrowLeft") { e.preventDefault(); go(active - 1); }
          }}
          onScroll={onScroll}
          onPointerDown={dragStart} onPointerMove={dragMove} onPointerUp={dragEnd} onPointerCancel={dragEnd}
          style={{ display: "flex", gap: 10, overflowX: "auto", scrollSnapType: dragging ? "none" : "x mandatory", scrollbarWidth: "none", margin: "0 -16px", padding: "0 16px 6px", outline: "none", cursor: finePointer ? (dragging ? "grabbing" : "grab") : undefined, userSelect: dragging ? "none" : undefined }}>
          {([1, 2, 3] as const).map(n => (
            <div key={n} data-card={n} style={{ flex: "0 0 82%", scrollSnapAlign: "center", display: "flex", flexDirection: "column", alignItems: "stretch" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={wrappedOgPath(code, n, "story")} alt={n === 1 ? `2027 키워드 ${l.keyword}` : n === 2 ? `2027 좋은 달 ${l.bestLine}` : "2027 일·돈·연애"}
                width={1080} height={1350} loading={n === 1 ? "eager" : "lazy"} draggable={false}
                style={{ width: "100%", height: "auto", aspectRatio: "1080 / 1350", borderRadius: 14, border: `1px solid ${INK.cardLine}`, background: "#0a0807", pointerEvents: dragging ? "none" : undefined }} />
              {isMine && (
                <a href={wrappedOgPath(code, n, "story")} download={`2027-${n}.png`} onClick={() => track("saju_wrapped_save", { n })}
                  style={{ marginTop: 8, textAlign: "center", fontFamily: SANS, fontSize: 13.5, color: INK.ink70, textDecoration: "underline", textUnderlineOffset: 3 }}>
                  {n}번 저장
                </a>
              )}
            </div>
          ))}
        </div>
        {/* PC 에선 손가락으로 못 넘겨서 버튼을 단다 (2026-12-22 사용자 제보) */}
        {finePointer && (<>
          <button type="button" aria-label="이전 카드" onClick={() => go(active - 1)} disabled={active === 0} style={arrow("left", active === 0)}>‹</button>
          <button type="button" aria-label="다음 카드" onClick={() => go(active + 1)} disabled={active === 2} style={arrow("right", active === 2)}>›</button>
        </>)}
      </div>
      <div style={{ display: "flex", justifyContent: "center", gap: 8, marginTop: 10 }}>
        {[0, 1, 2].map(i => (
          <button key={i} type="button" aria-label={`${i + 1}번 카드`} aria-current={active === i} onClick={() => go(i)}
            style={{ width: active === i ? 22 : 8, height: 8, borderRadius: 999, border: "none", padding: 0, cursor: "pointer", transition: "width 0.2s",
              background: active === i ? INK.gold : INK.cardLine }} />
        ))}
      </div>

      {/* 결제 모드가 켜졌을 때만 보인다 — 카드 바로 아래가 "더 알고 싶다" 가 생기는 자리 (2026-12-22, 이전엔 첫 화면 폼 아래에만 있었다) */}
      {isMine && <div style={{ margin: "16px -16px 0" }}><NewYearOffer /></div>}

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
