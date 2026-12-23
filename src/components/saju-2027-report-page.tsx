"use client";

/**
 * /saju/2027/report — 2027 정밀 풀이 입구.
 *
 * 과업 4단계 (UX 체크리스트): ① 생일·시간 넣기 → ② 내 2027 핵심(점수·열두 달 막대·좋은 달) 무료로 보기
 *   → ③ 결제하면 뭘 더 받는지 (잠긴 편 제목 + 샘플 전체) → ④ 결제.
 * 무료 맛보기는 계산값만 써서 AI 비용이 0 이다. 글은 결제가 확인된 주문에만 만든다.
 * 페이앱 계정 값이 없으면(지금) 결제 버튼은 fake door — 돈은 받지 않고, 무료로 열지도 않고 샘플을 보여 준다.
 */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { INK } from "@/lib/saju-ink";
import { track } from "@/lib/analytics";
import { BirthDateInput } from "./saju-birth-input";
import { GoldButton } from "./saju-compat-ui";
import { CheckoutSheet, ev, useReport2027Paywall } from "./saju-paywall";
import { MonthBars, Report2027Full, SANS, SERIF } from "./saju-2027-report";
import { priceOf, won } from "@/lib/saju/paywall/catalog";
import { PAYAPP_SCRIPT } from "@/lib/saju/paywall/payapp";
import type { PayResult } from "@/lib/saju/paywall/adapter";
import { REMEMBER_KEY, parseRemembered } from "@/lib/saju/remember";
import type { Report2027Chart, Report2027Data, Report2027Teaser } from "@/lib/saju/report2027";
import { SITUATIONS, SITUATION_LABEL, type Report2027Text, type Situation } from "@/lib/saju/report2027-prompt";

interface Person { year: number; month: number; day: number; hour: number | null; minute: number; sex: "male" | "female"; longitudeE: number; dayBoundaryRule: "midnight" }
const PENDING_KEY = "saju:report2027:pending";
const PAID_WAIT_MS = 4000;
const PAID_WAIT_TRIES = 150; // 4초 x 150 = 10분
const PENDING_SIT_KEY = "saju:report2027:situation";
const DOMAIN_ROWS = [["career", "일"], ["money", "돈"], ["love", "연애·관계"]] as const;

const field = {
  width: "100%", boxSizing: "border-box" as const, border: `1px solid ${INK.cardLine}`, borderRadius: 10,
  background: INK.bg, outline: "none", color: INK.ink, fontFamily: SANS, fontSize: 18, padding: "14px 12px",
};
const labelS = { display: "block", fontFamily: SANS, fontSize: 14, fontWeight: 700, color: INK.ink, margin: "0 0 8px" };

/**
 * 태어난 시간 — 시(時) 단위로 고른다 (2026-12-23 사용자: 대기업 운세처럼 지지 단위·조자시·야자시).
 * 한국 표준시 기준 구간이고, 값은 구간 한가운데 시각이라 경도 보정(약 32분)을 해도 같은 시로 떨어진다.
 */
const SI_OPTIONS: { v: string; label: string; from: number; to: number }[] = [
  { v: "0:45", label: "자시 · 조자시 (00:00~01:30)", from: 0, to: 90 },
  ...["축", "인", "묘", "진", "사", "오", "미", "신", "유", "술", "해"].map((b, i) => {
    const from = 91 + i * 120, to = from + 119, mid = from + 59;
    const hm = (t: number) => `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
    return { v: `${Math.floor(mid / 60)}:${mid % 60}`, label: `${b}시 (${hm(from)}~${hm(to)})`, from, to };
  }),
  { v: "23:45", label: "자시 · 야자시 (23:31~24:00)", from: 1411, to: 1439 },
];

/** 이 기기에 기억한 시각 → 고를 칸 값 */
function siOptionOf(hour: number, minute: number): string {
  const t = hour * 60 + minute;
  return (SI_OPTIONS.find(o => t >= o.from && t <= o.to) ?? SI_OPTIONS[0]).v;
}

function payappConfiguredInBrowser(): boolean {
  return !!(process.env.NEXT_PUBLIC_PAYAPP_USERID ?? "").trim();
}

type PayAppLite = { setDefault(k: string, v: string): void; setParam(k: string, v: string): void; setTarget(t: string): void; call(): void };

async function loadPayApp(): Promise<PayAppLite | null> {
  const w = window as unknown as { PayApp?: PayAppLite };
  if (w.PayApp) return w.PayApp;
  await new Promise<void>((ok, no) => {
    const s = document.createElement("script");
    s.src = PAYAPP_SCRIPT; s.async = true; s.onload = () => ok(); s.onerror = () => no(new Error("sdk"));
    document.head.appendChild(s);
  });
  return w.PayApp ?? null;
}

export function Saju2027ReportPage() {
  const pw = useReport2027Paywall();
  const [f, setF] = useState({ year: "", month: "", day: "", hour: "" as string, sex: "" as "" | "male" | "female" });
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [person, setPerson] = useState<Person | null>(null);
  const [teaser, setTeaser] = useState<Report2027Teaser | null>(null);
  const [sheet, setSheet] = useState(false);
  const [paid, setPaid] = useState<{ data: Report2027Data; text: Report2027Text; chart?: Report2027Chart } | null>(null);
  const [waiting, setWaiting] = useState<string | null>(null);
  const [situation, setSituation] = useState<Situation | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  // 이 기기에 기억한 생일로 채운다 (사주 다른 화면에서 넣었던 것)
  useEffect(() => {
    try {
      const r = parseRemembered(window.localStorage.getItem(REMEMBER_KEY));
      if (r) setF({ year: String(r.year), month: String(r.month), day: String(r.day), hour: r.hour === null ? "x" : siOptionOf(r.hour, r.minute ?? 0), sex: r.sex });
    } catch { /* ignore */ }
  }, []);

  /** 결제한 주문이 확인될 때까지 기다렸다 연다. 문자 링크로 폰에서 결제하는 동안 기다리니 넉넉히 10분 본다 */
  function waitForPaid(p: Person, order: string, sit: Situation | null) {
    setPerson(p);
    setErr(null);
    setWaiting("결제를 확인하는 중이에요.");
    let tries = 0, stop = false;
    const tick = async () => {
      if (stop) return;
      tries++;
      // 결제가 확인되면 같은 요청 안에서 AI가 풀이를 써서 30초~1분 걸린다. 결제 전(402)은 바로 돌아오니
      // 요청이 몇 초 넘게 걸리면 쓰는 중이라고 바꿔 보여 준다 (12-23 첫 결제: 쓰는 동안 '문자에서 결제해 주세요'가 떠서 헷갈림)
      const slow = setTimeout(() => setWaiting("결제가 확인됐어요. 내 계산값으로 정밀 풀이를 쓰는 중이에요. 1분쯤 걸려요."), 2500);
      try {
        const res = await fetch("/api/saju/2027-report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ person: p, orderId: order, situation: sit }) });
        clearTimeout(slow);
        if (res.status === 402 && tries < PAID_WAIT_TRIES) {
          setWaiting("폰으로 온 페이앱 문자에서 결제해 주세요. 결제가 끝나면 이 화면에서 바로 열려요.");
          setTimeout(tick, PAID_WAIT_MS);
          return;
        }
        const d = await res.json() as { data?: Report2027Data; text?: Report2027Text; chart?: Report2027Chart; error?: string };
        if (res.ok && d.data && d.text) { setPaid({ data: d.data, text: d.text, chart: d.chart }); setWaiting(null); track("saju_pay_success", ev(pw, "report2027", { reading: "page", via: "payapp" })); return; }
        setWaiting(null);
        setErr(res.status === 402
          ? "아직 결제가 확인되지 않았어요. 결제했다면 이 화면을 새로고침해 주세요. 돈이 나갔는데 열리지 않으면 전액 돌려드려요."
          : d.error ?? "결제 확인이 늦어지고 있어요. 이 화면을 새로고침해 주세요. 돈이 나갔는데 열리지 않으면 전액 돌려드려요.");
      } catch {
        clearTimeout(slow);
        if (tries < PAID_WAIT_TRIES) { setTimeout(tick, PAID_WAIT_MS); return; }
        setWaiting(null);
        setErr("네트워크가 끊겼어요. 이 화면을 새로고침해 주세요.");
      }
    };
    tick();
    return () => { stop = true; };
  }

  // 결제를 시작했거나 결제하고 돌아온 경우 (?order=) — 이 기기에 남긴 생일로 기다렸다 연다
  useEffect(() => {
    const order = new URLSearchParams(window.location.search).get("order");
    if (!order) return;
    let p: Person | null = null;
    try { p = JSON.parse(window.sessionStorage.getItem(PENDING_KEY) ?? "null") as Person | null; } catch { /* ignore */ }
    // 문자 링크로 다른 기기(폰)에서 결제하고 넘어오면 생일이 없다 → 다시 넣으면 preview() 가 이어서 연다
    if (!p) { setErr("결제한 생일을 다시 넣어 주시면 정밀 풀이를 열어 드려요."); return; }
    let sit: Situation | null = null;
    try { const v = window.sessionStorage.getItem(PENDING_SIT_KEY); sit = (SITUATIONS as readonly string[]).includes(v ?? "") ? v as Situation : null; } catch { /* ignore */ }
    return waitForPaid(p, order, sit);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function preview() {
    setTried(true);
    const y = parseInt(f.year, 10), m = parseInt(f.month, 10), d = parseInt(f.day, 10);
    if (!y || !m || !d || !f.sex || f.hour === "") return;
    const [hh, mi] = f.hour === "x" ? [null, 0] : f.hour.split(":").map(n => parseInt(n, 10));
    const p: Person = { year: y, month: m, day: d, hour: hh, minute: mi ?? 0, sex: f.sex, longitudeE: 127.0, dayBoundaryRule: "midnight" };
    setBusy(true); setErr(null);
    try {
      const res = await fetch("/api/saju/2027-report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ person: p }) });
      const data = await res.json() as { teaser?: Report2027Teaser; error?: string };
      if (!res.ok || !data.teaser) { setErr(data.error ?? "다시 해 주세요."); return; }
      setPerson(p); setTeaser(data.teaser);
      const order = new URLSearchParams(window.location.search).get("order");
      if (order) { waitForPaid(p, order, situation); return; }
      track("saju_lock_view", ev(pw, "report2027", { reading: "page", place: "report", hour: p.hour !== null }));
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    } catch { setErr("네트워크가 끊겼어요. 다시 해 주세요."); }
    finally { setBusy(false); }
  }

  /** 페이앱 결제 — 계정 값이 있을 때만. 결제창이 열리면 페이지가 페이앱으로 넘어가서 돌아올 때 위의 효과가 이어 받는다 */
  async function payWithPayApp(): Promise<PayResult> {
    if (!person) return { kind: "failed", reason: "no_person" };
    let vid: string | null = null;
    try { vid = window.localStorage.getItem("mn_vid"); } catch { /* ignore */ }
    const res = await fetch("/api/pay/payapp/order", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ person, variant: pw.variant, visitorId: vid ?? undefined }) });
    if (res.status === 503) return { kind: "fake" };
    if (!res.ok) return { kind: "failed", reason: "order" };
    const { params } = await res.json() as { orderId: string; params: Record<string, string> };
    try {
      window.sessionStorage.setItem(PENDING_KEY, JSON.stringify(person));
      if (situation) window.sessionStorage.setItem(PENDING_SIT_KEY, situation); else window.sessionStorage.removeItem(PENDING_SIT_KEY);
    } catch { /* ignore */ }
    const sdk = await loadPayApp().catch(() => null);
    if (!sdk) return { kind: "failed", reason: "sdk_load" };
    sdk.setDefault("userid", params.userid);
    sdk.setDefault("shopname", params.shopname);
    for (const k of ["goodname", "price", "var1", "feedbackurl", "returnurl", "redirect", "redirecturl", "smsuse", "checkretry"]) if (params[k]) sdk.setParam(k, params[k]);
    // 새 창(PayAppWindow) 대신 이 탭에서 결제창을 연다. 주문을 만든 뒤라 클릭과 떨어져 있어서 새 창은 팝업 차단에 걸리고,
    // 폰에선 이 탭이 더 자연스럽다. 문자를 보낸 뒤엔 redirecturl(이 화면 ?order=)로 돌아와 위의 효과가 결제를 기다린다.
    sdk.setTarget("_self");
    sdk.call();
    return { kind: "cancelled" }; // 결제창이 떠 있는 동안 시트는 다시 누를 수 있게 둔다
  }

  if (paid) {
    return <Shell wide><Report2027Full data={paid.data} text={paid.text} chart={paid.chart} /></Shell>;
  }

  const price = priceOf("report2027", pw.variant);
  const sexBtn = (v: "male" | "female", text: string) => (
    <button type="button" onClick={() => setF({ ...f, sex: v })} aria-pressed={f.sex === v}
      style={{ flex: 1, minHeight: 46, borderRadius: 10, cursor: "pointer", fontFamily: SANS, fontSize: 15, fontWeight: 700,
        border: `1px solid ${f.sex === v ? INK.gold : INK.cardLine}`, background: f.sex === v ? "rgb(var(--sj-gold-rgb) / 0.12)" : INK.bg,
        color: f.sex === v ? INK.gold : INK.ink70 }}>{text}</button>
  );

  return (
    <Shell wide>
      <div className={teaser ? "mx-auto max-w-[560px] lg:grid lg:max-w-none lg:grid-cols-[380px_minmax(0,1fr)] lg:items-start lg:gap-10" : "mx-auto max-w-[560px]"}>
      <div className={teaser ? "lg:sticky lg:top-20" : undefined}>
      <div style={{ textAlign: "center", padding: "24px 0 18px" }}>
        <p style={{ margin: 0, fontFamily: SANS, fontSize: 13, fontWeight: 700, color: INK.gold }}>2027 정미년</p>
        <h1 style={{ margin: "6px 0 0", fontFamily: SERIF, fontSize: 27, fontWeight: 700, lineHeight: 1.35, wordBreak: "keep-all" }}>내 2027, 열두 달 계획표</h1>
        <p style={{ margin: "8px 0 0", fontFamily: SANS, fontSize: 15, color: INK.ink70, lineHeight: 1.6, wordBreak: "keep-all" }}>
          생일과 태어난 시간으로 달마다 일·돈·연애 점수를 계산해요. 열두 달 그래프는 무료예요.
        </p>
      </div>

      {waiting ? (
        <div role="status" style={{ border: `1px solid ${INK.cardLine}`, borderRadius: 14, background: INK.card, padding: "28px 18px", textAlign: "center" }}>
          <p style={{ margin: 0, fontFamily: SERIF, fontSize: 19, fontWeight: 700, lineHeight: 1.5, wordBreak: "keep-all" }}>{waiting}</p>
          <p style={{ margin: "10px 0 0", fontFamily: SANS, fontSize: 13.5, color: INK.ink45, lineHeight: 1.6, wordBreak: "keep-all" }}>
            이 화면을 닫지 말고 기다려 주세요. 닫았다면 같은 주소를 다시 열면 이어서 열려요.
          </p>
        </div>
      ) : (
      <div style={{ border: `1px solid ${INK.cardLine}`, borderRadius: 14, background: INK.card, padding: "18px 16px" }}>
        <label htmlFor="r-birth" style={labelS}>생일 8자리</label>
        <BirthDateInput id="r-birth" year={f.year} month={f.month} day={f.day} minYear={1900} forceShowError={tried}
          inputStyle={field} onChange={p => setF(prev => ({ ...prev, ...p }))} />
        <label htmlFor="r-hour" style={{ ...labelS, marginTop: 14 }}>태어난 시간 <span style={{ fontWeight: 400, color: INK.ink45 }}>(넣으면 달이 더 정확해요)</span></label>
        <select id="r-hour" value={f.hour} onChange={e => setF({ ...f, hour: e.target.value })} style={{ ...field, fontSize: 17 }}>
          <option value="">골라 주세요</option>
          <option value="x">몰라요</option>
          {SI_OPTIONS.map(o => <option key={o.v} value={o.v}>{o.label}</option>)}
        </select>
        <div style={{ ...labelS, marginTop: 14 }}>성별</div>
        <div style={{ display: "flex", gap: 8 }}>{sexBtn("female", "여")}{sexBtn("male", "남")}</div>
        <div style={{ marginTop: 16 }}>
          <GoldButton disabled={busy} onClick={preview}>{busy ? "계산하는 중…" : "내 열두 달 보기 (무료)"}</GoldButton>
        </div>
        {tried && (f.sex === "" || f.hour === "") && (
          <p role="alert" style={{ margin: "10px 0 0", textAlign: "center", fontFamily: SANS, fontSize: 14, color: "#c0453a" }}>
            {f.hour === "" ? "태어난 시간을 골라 주세요. 모르면 '몰라요'를 고르면 돼요." : "성별을 골라 주세요."}
          </p>
        )}
        {err && <p role="alert" style={{ margin: "10px 0 0", textAlign: "center", fontFamily: SANS, fontSize: 14, color: "#c0453a" }}>{err}</p>}
        <p style={{ margin: "10px 0 0", textAlign: "center", fontFamily: SANS, fontSize: 13, color: INK.ink45 }}>로그인 없이 돼요. 생일은 계산에만 써요.</p>
      </div>
      )}
      </div>

      {teaser && (
        <div ref={resultRef} className="lg:!mt-6" style={{ marginTop: 24, display: "flex", flexDirection: "column", gap: 18, scrollMarginTop: 72 }}>
          <div>
            <p style={{ margin: 0, fontFamily: SANS, fontSize: 13, fontWeight: 700, color: INK.ink45 }}>내 2027</p>
            <p style={{ margin: "4px 0 0", fontFamily: SERIF, fontSize: 22, fontWeight: 700, lineHeight: 1.4, wordBreak: "keep-all" }}>
              {teaser.score}점, {teaser.phrase}
            </p>
            <p style={{ margin: "6px 0 0", fontFamily: SANS, fontSize: 14, color: INK.ink70, lineHeight: 1.6, wordBreak: "keep-all" }}>
              {teaser.topPercent !== null
                ? <>같은 계산 1만 건 중 <b style={{ color: INK.gold }}>상위 {teaser.topPercent}%</b>예요. 50점이 보통이에요.</>
                : teaser.score >= 50 ? <>50점이 보통이에요.</> : <>50점이 보통이라 조금 아래예요. 벌이기보다 지키는 쪽으로 가면 되는 해예요.</>}
            </p>
            <p style={{ margin: "6px 0 0", fontFamily: SANS, fontSize: 15, color: INK.ink70, lineHeight: 1.6 }}>
              좋은 달은 <b style={{ color: INK.gold }}>{teaser.best.join("월·")}월</b>, 가장 낮은 달은 <b style={{ color: INK.ink }}>{teaser.worst}월</b>이에요.
            </p>
          </div>
          <div style={{ background: INK.panel, borderRadius: 14, padding: 16 }}>
            <MonthBars totals={teaser.totals} best={teaser.best} worst={teaser.worst} caption="달마다 전체 점수 · 50이 보통" />
          </div>
          {!teaser.hourKnown && (
            <p style={{ margin: 0, fontFamily: SANS, fontSize: 13.5, color: INK.ink70, lineHeight: 1.6, wordBreak: "keep-all" }}>
              태어난 시간 없이 계산했어요. 시간을 알면 다시 넣어 보세요. 열 명 중 네 명쯤은 좋은 달이 바뀌어요.
            </p>
          )}

          <div className="grid gap-[18px] lg:grid-cols-2">
            <Taste taste={teaser.taste} />
            <LowMonth low={teaser.low} />
          </div>
          <DomainYear rows={teaser.domainYear} />

          <div style={{ border: `1px solid ${INK.cardLine}`, borderRadius: 14, background: INK.card, padding: "18px 16px" }}>
            <p style={{ margin: 0, fontFamily: SERIF, fontSize: 19, fontWeight: 700, lineHeight: 1.45, wordBreak: "keep-all" }}>
              정밀 풀이에서 더 보는 것
            </p>
            <ul style={{ margin: "12px 0 0", padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 8 }}>
              {teaser.lockedTitles.map(t => (
                <li key={t.label} style={{ display: "flex", gap: 10, fontFamily: SANS, fontSize: 14.5, lineHeight: 1.5 }}>
                  <span style={{ flex: "0 0 72px", color: INK.ink45, fontWeight: 600 }}>{t.label}</span>
                  <span style={{ flex: 1, color: INK.ink, wordBreak: "keep-all" }}>{t.title}</span>
                </li>
              ))}
            </ul>
            <p style={{ margin: "12px 0 0", fontFamily: SANS, fontSize: 13.5, color: INK.ink70, lineHeight: 1.6, wordBreak: "keep-all" }}>
              글은 결제한 뒤 내 계산값으로 새로 써요. 근거 없는 문장은 자동으로 지워요.
            </p>
            {pw.on && (
              <div style={{ marginTop: 16 }}>
                <p style={{ margin: "0 0 8px", fontFamily: SANS, fontSize: 14, fontWeight: 700, color: INK.ink }}>
                  지금 상황 <span style={{ fontWeight: 400, color: INK.ink45 }}>(고르면 달마다 할 것을 여기에 맞춰 써요)</span>
                </p>
                <div role="radiogroup" aria-label="지금 상황" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  {SITUATIONS.map(v => {
                    const on = situation === v;
                    return (
                      <button key={v} type="button" role="radio" aria-checked={on} onClick={() => setSituation(on ? null : v)}
                        style={{ minHeight: 44, borderRadius: 10, cursor: "pointer", fontFamily: SANS, fontSize: 14.5, fontWeight: 700,
                          border: `1px solid ${on ? INK.gold : INK.cardLine}`, background: on ? "rgb(var(--sj-gold-rgb) / 0.12)" : INK.bg,
                          color: on ? INK.gold : INK.ink70 }}>{SITUATION_LABEL[v]}</button>
                    );
                  })}
                </div>
              </div>
            )}
            <div style={{ marginTop: 14 }}>
              {pw.on ? (
                <GoldButton onClick={() => { setSheet(true); track("saju_unlock_click", ev(pw, "report2027", { reading: "page", place: "report", situation: situation ?? "none" })); }}>
                  {`2027 정밀 풀이 ${won(price)}`}
                </GoldButton>
              ) : (
                <p style={{ margin: 0, textAlign: "center", fontFamily: SANS, fontSize: 14, color: INK.ink70 }}>정밀 풀이는 곧 열어요.</p>
              )}
            </div>
            <p style={{ margin: "10px 0 0", textAlign: "center" }}>
              <Link href="/saju/2027/report/sample" onClick={() => track("saju_report_sample_click", ev(pw, "report2027", { place: "report" }))}
                style={{ fontFamily: SANS, fontSize: 13, color: INK.ink45, textDecoration: "underline", textUnderlineOffset: 3 }}>
                어떤 문장이 나오는지 다른 사람 샘플로 보기
              </Link>
            </p>
          </div>
        </div>
      )}

      </div>

      {sheet && teaser && (
        <CheckoutSheet product="report2027" pw={pw} reading="page" lockedTitles={teaser.lockedTitles}
          subjectNote="결제한 생일로 이 기기에서 다시 열 수 있어요."
          payWith={payappConfiguredInBrowser() ? () => payWithPayApp() : undefined}
          fakeDone={{ title: "아직 결제는 받지 않고 있어요", body: "눌러 주셔서 고마워요. 결제를 준비하는 중이라 돈은 나가지 않았어요. 정밀 풀이가 어떻게 나오는지 샘플로 먼저 보여 드릴게요.", button: "샘플 풀이 보기" }}
          onClose={() => setSheet(false)}
          onUnlocked={() => { setSheet(false); window.location.href = "/saju/2027/report/sample"; }} />
      )}
    </Shell>
  );
}

/** 내 최고의 달 맛보기 — 계산값만 (AI 없음). 분야별 점수 셋과 그 달 가장 큰 이유 한 줄 */
function Taste({ taste }: { taste: Report2027Teaser["taste"] }) {
  const top = Math.max(...DOMAIN_ROWS.map(([d]) => taste.scores[d]));
  return (
    <div style={{ background: INK.panel, borderRadius: 14, padding: "16px 16px 14px" }}>
      <p style={{ margin: 0, fontFamily: SANS, fontSize: 13, fontWeight: 700, color: INK.ink45 }}>내 최고의 달 맛보기</p>
      <p style={{ margin: "4px 0 0", fontFamily: SERIF, fontSize: 19, fontWeight: 700, lineHeight: 1.45, wordBreak: "keep-all" }}>
        {taste.month}월은 1년 중 전체 점수가 가장 높아요
      </p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, marginTop: 12 }}>
        {DOMAIN_ROWS.map(([d, label]) => (
          <div key={d} style={{ textAlign: "center" }}>
            <div style={{ fontFamily: SANS, fontSize: 26, fontWeight: 800, lineHeight: 1.1, color: taste.scores[d] === top ? INK.gold : INK.ink }}>{taste.scores[d]}</div>
            <div style={{ marginTop: 2, fontFamily: SANS, fontSize: 13, color: INK.ink70 }}>{label}</div>
          </div>
        ))}
      </div>
      {taste.reason && (
        <p style={{ margin: "12px 0 0", fontFamily: SANS, fontSize: 14.5, color: INK.ink, lineHeight: 1.6, wordBreak: "keep-all" }}>
          <span style={{ color: INK.ink45, fontWeight: 700 }}>계산 근거 · {taste.reason.domain} </span>{taste.reason.text}
        </p>
      )}
      <p style={{ margin: "8px 0 0", fontFamily: SANS, fontSize: 13.5, color: INK.ink70, lineHeight: 1.6, wordBreak: "keep-all" }}>
        이 달에 뭘 하면 좋은지, 나머지 열한 달은 어떤지는 정밀 풀이에 같은 식으로 나와요.
      </p>
    </div>
  );
}

/** 가장 낮은 달 — 왜 낮은지는 무료로, 그 달 피할 것은 정밀 풀이에 */
function LowMonth({ low }: { low: Report2027Teaser["low"] }) {
  return (
    <div style={{ background: INK.panel, borderRadius: 14, padding: "16px 16px 14px" }}>
      <p style={{ margin: 0, fontFamily: SANS, fontSize: 13, fontWeight: 700, color: INK.ink45 }}>조심할 달 미리보기</p>
      <p style={{ margin: "4px 0 0", fontFamily: SERIF, fontSize: 19, fontWeight: 700, lineHeight: 1.45, wordBreak: "keep-all" }}>
        {low.month}월은 1년 중 점수가 가장 낮아요
      </p>
      {low.reason && (
        <p style={{ margin: "12px 0 0", fontFamily: SANS, fontSize: 14.5, color: INK.ink, lineHeight: 1.6, wordBreak: "keep-all" }}>
          <span style={{ color: INK.ink45, fontWeight: 700 }}>계산 근거 · 왜 낮은지 </span>{low.reason}
        </p>
      )}
      <p style={{ margin: "8px 0 0", fontFamily: SANS, fontSize: 13.5, color: INK.ink70, lineHeight: 1.6, wordBreak: "keep-all" }}>
        이 달에 미룰 일과 조심할 말, 분야마다 조심할 달은 정밀 풀이에 나와요.
      </p>
    </div>
  );
}

/** 분야별 한 해 평균 — 어느 분야가 센 해인지만. 달은 정밀 풀이 몫 */
function DomainYear({ rows }: { rows: Report2027Teaser["domainYear"] }) {
  const lead = rows[0];
  return (
    <div style={{ background: INK.panel, borderRadius: 14, padding: "16px 16px 14px" }}>
      <p style={{ margin: 0, fontFamily: SANS, fontSize: 13, fontWeight: 700, color: INK.ink45 }}>2027 분야별 평균</p>
      <p style={{ margin: "4px 0 0", fontFamily: SERIF, fontSize: 19, fontWeight: 700, lineHeight: 1.45, wordBreak: "keep-all" }}>
        올해 가장 센 건 {lead.label}이에요
      </p>
      <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 12 }}>
        {rows.map(r => (
          <div key={r.domain} style={{ display: "grid", gridTemplateColumns: "72px 1fr 36px", alignItems: "center", gap: 10, fontFamily: SANS }}>
            <span style={{ fontSize: 14, color: INK.ink70, fontWeight: 600 }}>{r.label}</span>
            <span aria-hidden style={{ height: 8, borderRadius: 4, background: "rgb(var(--sj-ink-rgb, 0 0 0) / 0.08)", position: "relative", overflow: "hidden" }}>
              <span style={{ position: "absolute", inset: 0, width: `${Math.max(4, Math.min(100, r.avg))}%`, borderRadius: 4, background: r === lead ? INK.gold : INK.ink45 }} />
            </span>
            <span style={{ fontSize: 15, fontWeight: 800, textAlign: "right", color: r === lead ? INK.gold : INK.ink }}>{r.avg}</span>
          </div>
        ))}
      </div>
      <p style={{ margin: "10px 0 0", fontFamily: SANS, fontSize: 13.5, color: INK.ink70, lineHeight: 1.6, wordBreak: "keep-all" }}>
        분야마다 가장 좋은 달과 그 달에 할 것은 정밀 풀이에 나와요. 50이 보통이에요.
      </p>
    </div>
  );
}

function Shell({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <main style={{ minHeight: "100dvh", background: INK.bg, color: INK.ink, fontFamily: SERIF, paddingTop: 56, paddingBottom: 56 }}>
      <div style={{ maxWidth: wide ? 1040 : 560, margin: "0 auto", padding: "0 16px" }}>{children}</div>
    </main>
  );
}
