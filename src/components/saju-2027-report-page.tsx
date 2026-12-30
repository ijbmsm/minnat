"use client";

/**
 * /saju/2027/report — 2027 새해 운세 입구.
 *
 * 과업 4단계 (UX 체크리스트): ① 생일·시간 넣기 → ② 내 2027 핵심(점수·열두 달 막대·좋은 달) 무료로 보기
 *   → ③ 결제하면 뭘 더 받는지 (잠긴 편 제목 + 샘플 전체) → ④ 결제.
 * 무료 맛보기는 계산값만 써서 AI 비용이 0 이다. 글은 결제가 확인된 주문에만 만든다.
 * 결제는 페이앱 실결제다 (상품표 paywall/catalog.ts).
 * 화면은 한지 디자인 (2026-12-24, docs/saju-hanji-spec.md): 먹색 머리 → 입력 → 내 2027(계산 편들) → 새해 운세 칸(겹테두리, 결제).
 */
import { aimPayApp, closePayWindow, openPayWindowEarly } from "@/lib/saju/paywall/payapp-window";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { track } from "@/lib/analytics";
import { BirthDateInput } from "./saju-birth-input";
import { GoldButton } from "./saju-compat-ui";
import { CheckoutSheet, ExitAsk, WHY_NOT, WHY_NOT_COPY, alreadyAsked, ev, markAsked, usePaywall } from "./saju-paywall";
import { Report2027Book, Report2027Frame, Report2027Together } from "./saju-2027-report";
import { HanjiRidge } from "./saju-hanji";
import { SajuAccent } from "./saju-ui";
import { HanjiCtx, HanjiPanel } from "./saju-hanji-panel";
import { SIJIN, SijinChart, sijinTime, sijinValueOf } from "./saju-sijin";
import {
  HANJI, HANJI_TYPE, SUMUK,
  HanjiChapter, HanjiLead, HanjiMeter, HanjiNote, HanjiRows, HanjiTag, HanjiWaiting, hanjiButton, hanjiCell, hanjiChoice, hanjiField, hanjiFieldLabel,
} from "./saju-hanji";
import type { Stem } from "@/lib/saju/constants";
import { priceOf, won } from "@/lib/saju/paywall/catalog";
import { PAYAPP_SCRIPT } from "@/lib/saju/paywall/payapp";
import type { PayResult } from "@/lib/saju/paywall/adapter";
import { REMEMBER_KEY, parseRemembered, rememberBirth } from "@/lib/saju/remember";
import type { Report2027Chart, Report2027Data, Report2027Teaser } from "@/lib/saju/report2027";
import { SITUATIONS, SITUATION_LABEL, type Report2027Text, type Situation } from "@/lib/saju/report2027-prompt";
import { graphCardCode, graphCardPath } from "@/lib/saju/report2027-card";
import { fetchBlob, isInAppBrowser, shareBlob, tryShareBlob } from "@/lib/share-image";
import { LOVE_STATUSES, LOVE_STATUS_LABEL, isLoveStatus, type LoveStatus } from "@/lib/saju/features/love-status";

// 좋은 달·센 분야 강조는 이 사람 일간 오행 색 하나 (SajuAccent 가 정한다). 붉은색은 표식·꼬리표·결제에만
const ACCENT = "var(--sj-accent, var(--sj-gold))";

interface Person { year: number; month: number; day: number; hour: number | null; minute: number; sex: "male" | "female"; longitudeE: number; dayBoundaryRule: "midnight" | "zi_hour" }
const PENDING_KEY = "saju:report2027:pending";
const PAID_WAIT_MS = 4000;
const PAID_WAIT_TRIES = 150; // 4초 x 150 = 10분
const PENDING_SIT_KEY = "saju:report2027:situation";
const PENDING_LOVE_KEY = "saju:report2027:love";
/** 무료 결과를 보다가 로그인하러 갔다는 표식 — 로그인하지 않고 뒤로 와도 보던 결과를 다시 연다 (한 번 쓰고 지운다) */
const LEFT_KEY = "saju:report2027:left";
const DOMAIN_ROWS = [["career", "일"], ["money", "돈"], ["love", "연애"]] as const;

/**
 * 내 2027 그래프 카드 저장 (2026-12-28) — 무료 결과에서 결제 말고 할 수 있는 일 하나.
 * 광고로 온 사람 넷이 결과를 보고 그냥 나갔다. 카드에는 화면의 "내 2027" 칸에 보이는 것(총점·해의 한 줄·상위 %·높은 달과 낮은 달·열두 달 능선)이 있고 생일은 없다 (lib/saju/report2027-card).
 * 휴대폰은 누른 직후에만 공유 창을 열어 줘서 그림을 미리 받아 둔다. 앱 안 브라우저(인스타·카톡)는 내려받기가 막혀 있어
 * 공유 창을 먼저 해 보고, 안 열리면 그림을 화면에 펴고 길게 눌러 저장하게 한다 — 광고로 온 사람은 전부 이 길이다.
 */
function GraphCardSave({ teaser }: { teaser: Report2027Teaser }) {
  const code = graphCardCode(teaser);
  const path = code ? graphCardPath(code) : null;
  const blob = useRef<Blob | null>(null);
  const shown = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => {
    blob.current = null; setOpen(false); setNote(null);
    if (!path) return;
    let live = true;
    fetchBlob(path).then(b => { if (live) blob.current = b; });
    return () => { live = false; };
  }, [path]);
  if (!path) return null;

  async function save() {
    if (!path || busy) return;
    setNote(null);
    if (isInAppBrowser()) {
      // 이미 펴져 있으면 그림으로 데려간다 (다시 눌러도 아무 일도 없던 것 — 검토 지적)
      if (open) { shown.current?.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
      // 먼저 공유 창을 해 본다 — 열리는 기기에서는 한 번 눌러 저장·스토리까지 간다 (2026-12-28 사용자: 길게 누르기는 불편하다).
      // 미리 받아 둔 그림이 있을 때만: 누른 뒤에 받으면 공유 창이 거절된다. 안 열리면 그림을 펴서 길게 눌러 저장하게 한다
      if (blob.current) {
        const r = await tryShareBlob(blob.current, "2027-graph.png", "내 2027 열두 달 그래프", "image/png");
        if (r !== "unsupported") { track("saju_graph_card_save", { result: r, via: "inapp" }); return; }
      }
      setOpen(true); track("saju_graph_card_save", { result: "shown" }); return;
    }
    setBusy(true);
    const b = blob.current ?? await fetchBlob(path);
    setBusy(false);
    if (!b) { setNote("카드를 만들지 못했어요. 잠시 뒤에 다시 눌러 주세요."); track("saju_graph_card_save", { result: "failed" }); return; }
    blob.current = b;
    const r = await shareBlob(b, "2027-graph.png", "내 2027 열두 달 그래프", "image/png");
    track("saju_graph_card_save", { result: r });
    if (r === "saved") setNote("그래프 카드를 저장했어요.");
  }

  return (
    <div style={{ marginTop: 18 }}>
      <button type="button" onClick={save} disabled={busy} style={{ ...hanjiButton(false), width: "100%" }}>{busy ? "카드를 만드는 중이에요" : "그래프 카드 저장"}</button>
      {note && <p role="status" style={{ ...HANJI_TYPE.sub, margin: "10px 0 0", textAlign: "center" }}>{note}</p>}
      <HanjiNote style={{ marginTop: 10, textAlign: "center" }}>위에 보이는 총점과 그래프가 그림 한 장에 담겨요. 생일은 들어가지 않아요.</HanjiNote>
      {open && (
        <div ref={shown} style={{ marginTop: 14, scrollMarginTop: 72 }}>
          <HanjiNote style={{ marginBottom: 10, textAlign: "center" }}>이 앱 안에서는 파일을 바로 저장할 수 없어요. 아래 그림을 길게 눌러 저장해 주세요.</HanjiNote>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={path} alt={`내 2027 그래프 카드. ${teaser.score}점, ${teaser.phrase}`} width={1080} height={1350}
            style={{ display: "block", width: "100%", height: "auto", border: `1px solid ${HANJI.rule}` }} />
          <p style={{ margin: "10px 0 0", textAlign: "center" }}>
            <a href={path} target="_blank" rel="noopener" onClick={() => track("saju_graph_card_save", { result: "opened" })}
              style={{ ...HANJI_TYPE.sub, textDecoration: "underline", textUnderlineOffset: 3 }}>그림만 따로 열기</a>
          </p>
        </div>
      )}
    </div>
  );
}

/**
 * 안 여는 이유 한 번 (2026-12-29) — 광고로 온 32명이 무료 결과를 보고 결제 버튼을 0번 눌렀다. 이유를 추측하지 않고 묻는다.
 * 결제 칸 바로 밑, 테두리 없는 작은 칸. 하나 누르면 기록하고 사라진다. 답하지 않아도 되고, 이 기기에서 한 번만 묻는다
 * (결제 창·나갈 때의 시트 ExitAsk 와 표식을 같이 쓴다 — saju-paywall alreadyAsked). 기록은 saju_exit_reason, place: "report_free".
 */
function WhyNot({ onAnswer }: { onAnswer: (key: string) => void }) {
  // 처음 그릴 때는 숨긴다 — localStorage 는 브라우저에서만 읽을 수 있다
  const [state, setState] = useState<"hidden" | "ask" | "thanks">("hidden");
  useEffect(() => { if (!alreadyAsked("report2027")) setState("ask"); }, []);
  if (state === "hidden") return null;
  if (state === "thanks") return <p role="status" style={{ ...HANJI_TYPE.sub, margin: "26px 0 0", textAlign: "center" }}>{WHY_NOT_COPY.thanks}</p>;
  return (
    <div style={{ marginTop: 26 }}>
      <p style={{ ...HANJI_TYPE.head, margin: 0, textAlign: "center" }}>{WHY_NOT_COPY.title}</p>
      <HanjiNote style={{ marginTop: 6, textAlign: "center" }}>{WHY_NOT_COPY.desc}</HanjiNote>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 12 }}>
        {WHY_NOT.map(r => (
          <button key={r.key} type="button" onClick={() => { onAnswer(r.key); markAsked("report2027"); setState("thanks"); }}
            style={{ ...hanjiChoice(false), minHeight: 48, whiteSpace: "normal", wordBreak: "keep-all" }}>{r.text}</button>
        ))}
      </div>
    </div>
  );
}

/**
 * 결제하지 않는 사람에게 남기는 길 하나 — 매일 무료인 오늘의 사주 (2026-12-29 사용자: 다 내려보고 결제 말고 하루 한 번 무료를 눌러 로그인하고 해 보게).
 * 결제 칸·이유 질문 아래 맨 끝. 로그인하고 오면 방금 넣은 생일로 바로 열린다. 테두리 칸은 이 화면에 결제 칸 하나라 여기는 겹괘선만.
 */
function TodayDoor({ loggedIn, onGo }: { loggedIn: boolean; onGo: () => void }) {
  return (
    <section aria-label="오늘의 사주" style={{ marginTop: 40, padding: "20px 0 22px", borderTop: `3px double ${HANJI.ruleStrong}`, borderBottom: `3px double ${HANJI.ruleStrong}` }}>
      <div style={{ display: "grid", gridTemplateColumns: "96px minmax(0, 1fr)", alignItems: "center", gap: 16 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`${SUMUK}/art-kind-today.webp`} alt="" width={900} height={675} loading="lazy" style={{ display: "block", width: 96, height: "auto" }} />
        <div style={{ minWidth: 0 }}>
          <p style={{ ...HANJI_TYPE.head, margin: 0, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>오늘의 사주 <HanjiTag>매일 무료</HanjiTag></p>
          <p style={{ ...HANJI_TYPE.desc, margin: "6px 0 0" }}>내 사주로 본 오늘 점수와 운 카드가 날마다 새로 나와요.</p>
        </div>
      </div>
      <button type="button" onClick={onGo} style={{ ...hanjiButton(false), width: "100%", marginTop: 16 }}>오늘의 사주 보기</button>
      {!loggedIn && <HanjiNote style={{ marginTop: 10, textAlign: "center" }}>카카오로 로그인하면 방금 넣은 생일로 바로 열려요.</HanjiNote>}
    </section>
  );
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

/** 결제 앞뒤에 보이는 안내 — 문구는 에이전트 + agy 검토를 거친다 */
const COPY = {
  loginFirst: "결제한 풀이는 다시 열 수 있게 계정에 남겨 둬요. 그래서 버튼을 누르면 카카오 로그인이 먼저 나와요.",
  // 버튼 글자는 폰 폭에서 한 줄에 들어가야 한다 — "로그인하고 2027 새해 운세 보기 · 1,000원" 은 값이 잘려 보였다 (2026-12-28)
  payButton: (price: string) => `새해 운세 보기 · ${price}`,
  // 취소·실패로 확정된 주문에만 쓴다 — 통보를 기다리는 주문(pending)에 쓰면 돈이 나갔는데 안 나갔다고 말하게 된다
  notPaid: "결제가 끝나지 않아서 돈은 나가지 않았어요. 다시 하려면 아래 결제 버튼을 눌러 주세요.",
  refunded: "환불된 주문이에요. 다시 보려면 아래 결제 버튼을 눌러 주세요.",
  otherDevice: "주문한 화면에서는 결제가 확인되면 저절로 열려요. 이 기기에서 보려면 주문할 때 쓴 계정으로 로그인하고 같은 생일을 넣어 주세요.",
};

export function Saju2027ReportPage({ loggedIn = false }: { loggedIn?: boolean }) {
  const pw = usePaywall();
  const router = useRouter();
  const [f, setF] = useState({ year: "", month: "", day: "", hour: "" as string, sex: "" as "" | "male" | "female" });
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [person, setPerson] = useState<Person | null>(null);
  const [teaser, setTeaser] = useState<Report2027Teaser | null>(null);
  // 결제 칸이 화면에 들어왔는지 (2026-12-29) — 광고로 온 32명이 무료 결과를 보고 결제 버튼을 0번 눌렀다.
  // 맨 아래 결제 칸을 못 봐서인지, 보고도 안 누른 건지 가르려고 남긴다. 무료 결과 한 번에 한 번만.
  const payBox = useRef<HTMLDivElement | null>(null);
  const [dayStem, setDayStem] = useState<Stem | null>(null);
  const [sheet, setSheet] = useState(false);
  const [paid, setPaid] = useState<{ data: Report2027Data; text: Report2027Text; chart?: Report2027Chart } | null>(null);
  const [waiting, setWaiting] = useState<string | null>(null);
  const [situation, setSituation] = useState<Situation | null>(null);
  // 지금 연애 상황 — 기혼인 사람의 달 글에 "끌리는 사람이 나타나요" 가 나가던 것 (2026-12-24 사용자 비평 3차). 연애운에서 골라 둔 값이 있으면 그대로 채운다
  const [love, setLove] = useState<LoveStatus | null>(null);
  // 운영자 계정으로 로그인해 있으면 서버가 알려 준다 — 결제 없이 여는 버튼을 하나 더 보인다
  const [admin, setAdmin] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = payBox.current;
    if (!teaser || !el || typeof IntersectionObserver === "undefined") return;
    // 칸의 3분의 1이 보이면 본 것으로 친다 — 칸이 화면보다 길어서 전부 들어오는 일은 없다
    const io = new IntersectionObserver(es => {
      if (!es.some(e => e.isIntersecting)) return;
      io.disconnect();
      track("saju_paybox_view", ev(pw, "report2027", { reading: "page", place: "report" }));
    }, { threshold: 0.33 });
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teaser]);
  // 기억해 둔 생일로 채운 그대로면 칸 가운데 시각 대신 실제 시·분·지역·자시 규칙으로 계산한다 — 종합 풀이와 같은 원국이 나오게 (2026-12-24 엔진 일치 검사).
  // 생일이나 시간을 손대면 지운다
  const exact = useRef<Pick<Person, "hour" | "minute" | "longitudeE" | "dayBoundaryRule"> | null>(null);

  // 이 기기에 기억한 생일로 채운다 (사주 다른 화면에서 넣었던 것)
  useEffect(() => {
    try {
      const r = parseRemembered(window.localStorage.getItem(REMEMBER_KEY));
      if (r) {
        setF({ year: String(r.year), month: String(r.month), day: String(r.day), hour: r.hour === null ? "x" : sijinValueOf(r.hour, r.minute ?? 0), sex: r.sex });
        exact.current = r;
        if (r.love) setLove(r.love);
      }
    } catch { /* ignore */ }
  }, []);

  /** 결제한 주문이 확인될 때까지 기다렸다 연다. 문자 링크로 폰에서 결제하는 동안 기다리니 넉넉히 10분 본다 */
  function waitForPaid(p: Person, order: string, sit: Situation | null, lv: LoveStatus | null) {
    setPerson(p);
    setErr(null);
    setWaiting("결제를 확인하는 중이에요.");
    let tries = 0, stop = false;
    const tick = async () => {
      if (stop) return;
      tries++;
      // 결제가 확인되면 같은 요청 안에서 AI가 풀이를 써서 30초~1분 걸린다. 결제 전(402)은 바로 돌아오니
      // 요청이 몇 초 넘게 걸리면 쓰는 중이라고 바꿔 보여 준다 (12-23 첫 결제: 쓰는 동안 '문자에서 결제해 주세요'가 떠서 헷갈림)
      const slow = setTimeout(() => setWaiting("결제가 확인됐어요. 내 계산값으로 새해 운세를 쓰는 중이에요. 1분쯤 걸려요."), 2500);
      try {
        const res = await fetch("/api/saju/2027-report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ person: p, orderId: order, situation: sit, love: lv }) });
        clearTimeout(slow);
        const d = await res.json().catch(() => ({})) as { data?: Report2027Data; text?: Report2027Text; chart?: Report2027Chart; error?: string; status?: string };
        // 취소·실패한 주문은 기다리지 않는다 — 예전에는 "문자에서 결제해 주세요" 가 10분 떠 있고 입력 칸이 사라졌다
        if (res.status === 402 && d.status && d.status !== "pending") { setWaiting(null); setErr(d.status === "refunded" ? COPY.refunded : COPY.notPaid); return; }
        // 다른 기기(로그인 안 한 폰)에서 결제하고 넘어온 경우
        if (res.status === 401) { setWaiting(null); setErr(COPY.otherDevice); return; }
        if (res.status === 402 && tries < PAID_WAIT_TRIES) {
          setWaiting("폰으로 온 페이앱 문자에서 결제해 주세요. 결제가 끝나면 이 화면에서 바로 열려요.");
          setTimeout(tick, PAID_WAIT_MS);
          return;
        }
        if (res.ok && d.data && d.text) { setPaid({ data: d.data, text: d.text, chart: d.chart }); setWaiting(null); track("saju_pay_success", ev(pw, "report2027", { reading: "page", via: "payapp" })); return; }
        setWaiting(null);
        setErr(res.status === 402
          ? "아직 결제가 확인되지 않았어요. 결제했다면 이 화면을 새로고침해 주세요. 돈이 나갔는데 열리지 않으면 전액 돌려드려요."
          : d.error ?? "결제 확인이 늦어지고 있어요. 이 화면을 새로고침해 주세요. 돈이 나갔는데 열리지 않으면 전액 돌려드려요.");
      } catch {
        clearTimeout(slow);
        if (tries < PAID_WAIT_TRIES) { setTimeout(tick, PAID_WAIT_MS); return; }
        setWaiting(null);
        setErr("인터넷 연결이 잠깐 끊겼어요. 이 화면을 새로고침해 주세요.");
      }
    };
    tick();
    return () => { stop = true; };
  }

  // 결제를 시작했거나 결제하고 돌아온 경우 (?order=) — 이 기기에 남긴 생일로 기다렸다 연다
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const order = q.get("order");
    // 로그인하고 돌아왔거나(?back=1) 로그인 화면에서 그냥 뒤로 온 경우 — 가기 전에 넣어 둔 생일로 다시 연다 (이미 산 계정이면 풀이가 바로 열린다).
    // 뒤로 온 사람에게 빈 입력 칸을 보이면 보던 그래프를 잃고 생일부터 다시 넣어야 한다 (2026-12-30, 광고 손님 일곱 중 넷이 뒤로 왔다)
    let left = false;
    try { left = window.sessionStorage.getItem(LEFT_KEY) === "1"; window.sessionStorage.removeItem(LEFT_KEY); } catch { /* ignore */ }
    if (!order && (left || q.get("back") === "1")) {
      let back: Person | null = null;
      try { back = JSON.parse(window.sessionStorage.getItem(PENDING_KEY) ?? "null") as Person | null; } catch { /* ignore */ }
      try {
        const v = window.sessionStorage.getItem(PENDING_SIT_KEY); if ((SITUATIONS as readonly string[]).includes(v ?? "")) setSituation(v as Situation);
        const l = window.sessionStorage.getItem(PENDING_LOVE_KEY); if (isLoveStatus(l)) setLove(l);
        window.history.replaceState(window.history.state, "", window.location.pathname);
      } catch { /* ignore */ }
      if (back) {
        // 입력 칸도 그 생일로 채운다 — 비어 있으면 다시 누를 때 처음부터 넣어야 한다
        setF({ year: String(back.year), month: String(back.month), day: String(back.day), hour: back.hour === null ? "x" : sijinValueOf(back.hour, back.minute), sex: back.sex });
        exact.current = back;
        void runPreview(back);
      }
      return;
    }
    if (!order) return;
    let p: Person | null = null;
    try { p = JSON.parse(window.sessionStorage.getItem(PENDING_KEY) ?? "null") as Person | null; } catch { /* ignore */ }
    // 문자 링크로 다른 기기(폰)에서 결제하고 넘어오면 생일이 없다 → 다시 넣으면 preview() 가 이어서 연다
    if (!p) { setErr("결제한 생일을 다시 넣어 주시면 새해 운세를 열어 드려요."); return; }
    let sit: Situation | null = null;
    try { const v = window.sessionStorage.getItem(PENDING_SIT_KEY); sit = (SITUATIONS as readonly string[]).includes(v ?? "") ? v as Situation : null; } catch { /* ignore */ }
    let lv: LoveStatus | null = null;
    try { const v = window.sessionStorage.getItem(PENDING_LOVE_KEY); lv = isLoveStatus(v) ? v : null; } catch { /* ignore */ }
    return waitForPaid(p, order, sit, lv);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /** 생일 칸에 처음 손댄 순간 — 들어왔다가 입력도 안 하고 나간 사람과 가르려고 (주간 숫자의 들어온 길별 흐름) */
  const startedRef = useRef(false);
  function started() {
    if (startedRef.current) return;
    startedRef.current = true;
    track("saju_form_start", { type: "report2027" });
  }

  async function preview() {
    setTried(true);
    const y = parseInt(f.year, 10), m = parseInt(f.month, 10), d = parseInt(f.day, 10);
    // 눌렀는데 빠진 칸이 있어 못 넘어간 것도 센다 — 어느 칸에서 막히는지 본다
    track("saju_form_submit", { type: "report2027", ok: !!(y && m && d && f.sex), missing: !(y && m && d) ? "birth" : !f.sex ? "sex" : "none", hour: f.hour !== "" && f.hour !== "x" });
    if (!y || !m || !d || !f.sex) return; // 시간은 안 골라도 된다 — "모름" 과 같이 계산한다 (2026-12-28, 광고로 온 사람이 열네 칸에서 막혔다)
    const e = exact.current;
    const t = sijinTime(f.hour);
    const p: Person = e
      ? { year: y, month: m, day: d, hour: e.hour, minute: e.hour === null ? 0 : (e.minute ?? 0), sex: f.sex, longitudeE: e.longitudeE, dayBoundaryRule: e.dayBoundaryRule }
      : { year: y, month: m, day: d, hour: t.hour, minute: t.minute, sex: f.sex, longitudeE: 127.0, dayBoundaryRule: "midnight" };
    await runPreview(p);
  }

  /** 그 생일의 맛보기를 받는다. 로그인한 계정이 이 생일로 이미 샀으면 서버가 풀이를 바로 돌려준다 (주문 번호 없이도) */
  async function runPreview(p: Person) {
    setBusy(true); setErr(null);
    // 산 풀이가 아직 안 쓰였으면 같은 요청 안에서 쓴다 (30초~1분) — 몇 초 넘게 걸리면 쓰는 중이라고 알린다
    const slow = setTimeout(() => setWaiting("내 계산값으로 새해 운세를 쓰는 중이에요. 1분쯤 걸려요."), 2500);
    try {
      const res = await fetch("/api/saju/2027-report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ person: p, situation, love }) });
      const data = await res.json() as { teaser?: Report2027Teaser; dayStem?: Stem; error?: string; admin?: boolean; data?: Report2027Data; text?: Report2027Text; chart?: Report2027Chart };
      if (res.ok && data.data && data.text) { setPerson(p); setPaid({ data: data.data, text: data.text, chart: data.chart }); return; }
      if (!res.ok || !data.teaser) { setErr(data.error ?? "다시 해 주세요."); return; }
      setPerson(p); setTeaser(data.teaser); setDayStem(data.dayStem ?? null); setAdmin(!!data.admin);
      const order = new URLSearchParams(window.location.search).get("order");
      if (order) { waitForPaid(p, order, situation, love); return; }
      track("saju_lock_view", ev(pw, "report2027", { reading: "page", place: "report", hour: p.hour !== null }));
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    } catch { setErr("인터넷 연결이 잠깐 끊겼어요. 다시 눌러 주세요."); }
    finally { clearTimeout(slow); setWaiting(w => (w && w.startsWith("내 계산값으로") ? null : w)); setBusy(false); }
  }

  /** 로그인하러 가기 전에 보던 생일·상황을 남긴다 — 로그인하고 오든 그냥 뒤로 오든 위의 효과가 그 결과를 다시 연다 */
  function keepForReturn() {
    try {
      if (person) window.sessionStorage.setItem(PENDING_KEY, JSON.stringify(person));
      if (situation) window.sessionStorage.setItem(PENDING_SIT_KEY, situation); else window.sessionStorage.removeItem(PENDING_SIT_KEY);
      if (love) window.sessionStorage.setItem(PENDING_LOVE_KEY, love); else window.sessionStorage.removeItem(PENDING_LOVE_KEY);
      if (person) window.sessionStorage.setItem(LEFT_KEY, "1");
    } catch { /* ignore */ }
  }

  /** 오늘의 사주로 — 생일을 넘겨 다시 치지 않게 한다. 로그인 안 했으면 로그인하고 바로 그 화면으로 온다 */
  function goToday() {
    if (!person) return;
    track("saju_today_from_report", { logged_in: loggedIn });
    const { year, month, day, hour, minute, sex, longitudeE, dayBoundaryRule } = person;
    const birth = { year, month, day, hour, minute, sex, longitudeE, dayBoundaryRule, applyHapHwa: false };
    try { window.sessionStorage.setItem("saju:pending-compute", JSON.stringify(birth)); } catch { /* ignore */ }
    // 로그인하러 다녀오는 사이 세션 저장이 사라지는 앱 안 브라우저가 있어, 이 기기에도 기억해 둔다 (다른 사주 입력 화면과 같다)
    rememberBirth({ ...birth, love: love ?? undefined });
    keepForReturn();
    router.push(loggedIn ? "/saju/today" : `/auth/login?next=${encodeURIComponent("/saju/today")}`);
  }

  /** 결제는 로그인한 계정에 붙는다 — 넣어 둔 생일·상황을 남기고 로그인하러 간다. 돌아오면(?back=1) 그 생일로 다시 연다 */
  function goLogin() {
    track("saju_login_prompt", { type: "report2027" });
    keepForReturn();
    router.push(`/auth/login?next=${encodeURIComponent("/saju/2027/report?back=1")}`);
  }

  /** 운영자 계정 — 결제 없이 연다. 권한은 서버가 로그인 쿠키로 다시 본다 */
  async function openAsAdmin() {
    if (!person) return;
    setErr(null);
    setWaiting("내 계산값으로 새해 운세를 쓰는 중이에요. 1분쯤 걸려요.");
    try {
      const res = await fetch("/api/saju/2027-report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ person, admin: true, situation, love }) });
      const data = await res.json() as { data?: Report2027Data; text?: Report2027Text; chart?: Report2027Chart; error?: string };
      if (res.ok && data.data && data.text) setPaid({ data: data.data, text: data.text, chart: data.chart });
      else setErr(data.error ?? "다시 눌러 주세요.");
    } catch { setErr("인터넷 연결이 잠깐 끊겼어요. 다시 눌러 주세요."); }
    finally { setWaiting(null); }
  }

  /** 페이앱 결제 — 계정 값이 있을 때만. 결제창이 열리면 페이지가 페이앱으로 넘어가서 돌아올 때 위의 효과가 이어 받는다 */
  async function payWithPayApp(): Promise<PayResult> {
    if (!person) return { kind: "failed", reason: "no_person" };
    // PC 는 작은 새 창 — 누른 이 순간에 먼저 열어 둔다 (lib/saju/paywall/payapp-window.ts)
    const win = openPayWindowEarly();
    const stop = (r: PayResult): PayResult => { closePayWindow(win); return r; };
    let vid: string | null = null;
    try { vid = window.localStorage.getItem("mn_vid"); } catch { /* ignore */ }
    const res = await fetch("/api/pay/payapp/order", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ person, visitorId: vid ?? undefined }) });
    if (res.status === 503) return stop({ kind: "failed", reason: "not_configured" });
    // 로그인이 풀렸으면 로그인으로 보낸다 (주문은 계정에 붙는다)
    if (res.status === 401) { closePayWindow(win); goLogin(); return { kind: "cancelled" }; }
    if (!res.ok) return stop({ kind: "failed", reason: "order" });
    const made = await res.json() as { already?: boolean; orderId: string; params: Record<string, string> };
    // 이 계정이 이 생일로 이미 샀다 — 결제창을 열지 않고 그 주문으로 연다
    if (made.already) { closePayWindow(win); setSheet(false); waitForPaid(person, made.orderId, situation, love); return { kind: "cancelled" }; }
    const { params } = made;
    try {
      window.sessionStorage.setItem(PENDING_KEY, JSON.stringify(person));
      if (situation) window.sessionStorage.setItem(PENDING_SIT_KEY, situation); else window.sessionStorage.removeItem(PENDING_SIT_KEY);
      if (love) window.sessionStorage.setItem(PENDING_LOVE_KEY, love); else window.sessionStorage.removeItem(PENDING_LOVE_KEY);
    } catch { /* ignore */ }
    const sdk = await loadPayApp().catch(() => null);
    if (!sdk) return stop({ kind: "failed", reason: "sdk_load" });
    sdk.setDefault("userid", params.userid);
    sdk.setDefault("shopname", params.shopname);
    for (const k of ["goodname", "price", "var1", "feedbackurl", "returnurl", "redirect", "redirecturl", "smsuse", "checkretry"]) if (params[k]) sdk.setParam(k, params[k]);
    // 폰은 이 탭에서, PC 는 먼저 열어 둔 작은 창에서 결제창을 연다. 어느 쪽이든 문자를 보낸 뒤엔 이 화면이 redirecturl(?order=)로 돌아와 위의 효과가 결제를 기다린다.
    aimPayApp(sdk, win);
    sdk.call();
    return { kind: "cancelled" }; // 결제창이 떠 있는 동안 시트는 다시 누를 수 있게 둔다
  }

  if (paid) {
    // 결제한 풀이는 종합 풀이와 같은 책 모양(표지 + 720 기둥)으로 — 입구의 넓은 틀을 같이 쓰지 않는다 (2026-12-25)
    return <HanjiCtx.Provider value={true}><Report2027Book data={paid.data} text={paid.text} chart={paid.chart}
      tail={<Report2027Together onPick={to => track("saju_report_together_click", { to })} />} /></HanjiCtx.Provider>;
  }

  const price = priceOf("report2027");
  const pickedSi = f.hour === "" || f.hour === "x" ? null : SIJIN.findIndex(z => `${z.h}:${z.m}` === f.hour);
  const alert: React.CSSProperties = { ...HANJI_TYPE.desc, margin: "10px 0 0", textAlign: "center", color: HANJI.seal };

  return (
    <Shell wide>
      <SajuAccent stem={dayStem}>
      <div className={teaser ? "lg:grid lg:grid-cols-[400px_minmax(0,1fr)] lg:items-start lg:gap-14" : "mx-auto max-w-[560px]"}>
      <div className={teaser ? "lg:sticky lg:top-20" : undefined}>

      {waiting && waiting.includes("쓰는 중") ? (
        // 쓰는 동안(30초~1분)은 종합과 같은 먹 가는 그림 — 글자만 있는 칸은 멈춘 것처럼 보였다 (2026-12-28 사용자, 첫 실결제)
        <div role="status">
          <HanjiWaiting title={waiting.startsWith("결제가 확인됐어요") ? "결제가 확인됐어요" : "새해 운세를 쓰고 있어요"}
            lines={["내 계산값을 하나씩 읽고 있어요", "열두 달의 일·돈·연애 점수를 보고 있어요", "달마다 할 것을 적고 있어요"]}>
            <HanjiNote style={{ marginTop: 14 }}>1분쯤 걸려요. 이 화면을 닫지 말고 기다려 주세요. 닫았다면 같은 주소를 다시 열면 이어서 열려요.</HanjiNote>
          </HanjiWaiting>
        </div>
      ) : waiting ? (
        <div role="status" style={{ background: HANJI.paperLight, padding: "26px 22px", textAlign: "center" }}>
          <p style={{ ...HANJI_TYPE.head, margin: 0, lineHeight: 1.5, wordBreak: "keep-all" }}>{waiting}</p>
          <HanjiNote style={{ marginTop: 10 }}>이 화면을 닫지 말고 기다려 주세요. 닫았다면 같은 주소를 다시 열면 이어서 열려요.</HanjiNote>
        </div>
      ) : (
      <div>
        {!teaser && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`${SUMUK}/art-sunrise.webp`} alt="" width={480} height={480} style={{ display: "block", width: 132, height: "auto", margin: "0 auto 4px" }} />
        )}
        <label htmlFor="r-birth" style={hanjiFieldLabel()}>생년월일</label>
        <BirthDateInput id="r-birth" year={f.year} month={f.month} day={f.day} minYear={1900} forceShowError={tried}
          inputStyle={hanjiField()} onChange={p => { started(); exact.current = null; setF(prev => ({ ...prev, ...p })); }} />
        <p id="r-time-label" style={{ ...hanjiFieldLabel(), margin: "22px 0 8px" }}>
          태어난 시간 <span style={{ fontWeight: 400, color: HANJI.ink3 }}>· 몰라도 그래프는 나와요</span>
        </p>
        <SijinChart picked={pickedSi !== null && pickedSi >= 0 ? pickedSi : null} unknown={f.hour === "x"} labelledBy="r-time-label" unknownNote="시간 없이 보기"
          onPick={(h, m) => { exact.current = null; setF(prev => ({ ...prev, hour: `${h}:${m}` })); }} onUnknown={() => { exact.current = null; setF(prev => ({ ...prev, hour: "x" })); }} />
        <HanjiNote style={{ marginTop: 8 }}>태어난 시간까지 넣으면 달마다 점수가 더 정확해져요. 시간을 안다면 태어난 때를 눌러 주세요.</HanjiNote>
        <p style={{ ...hanjiFieldLabel(), margin: "22px 0 8px" }}>성별</p>
        <div role="radiogroup" aria-label="성별" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          {([["female", "여자"], ["male", "남자"]] as const).map(([v, text]) => (
            <button key={v} type="button" role="radio" aria-checked={f.sex === v} onClick={() => setF({ ...f, sex: v })}
              style={{ ...hanjiChoice(f.sex === v), minHeight: 52, fontFamily: HANJI.serif, fontSize: 16 }}>{text}</button>
          ))}
        </div>
        <div style={{ marginTop: 22 }}>
          <GoldButton disabled={busy} onClick={preview}>{busy ? "계산하는 중이에요" : "내 열두 달 보기 · 무료"}</GoldButton>
        </div>
        {tried && f.sex === "" && <p role="alert" style={alert}>성별을 골라 주세요.</p>}
        {err && <p role="alert" style={alert}>{err}</p>}
        <HanjiNote style={{ marginTop: 10, textAlign: "center" }}>로그인 없이 볼 수 있어요. 생일은 계산에만 써요.</HanjiNote>
      </div>
      )}
      </div>

      {teaser && (
        <div ref={resultRef} className="hj-tab lg:!mt-0" style={{ marginTop: HANJI.sectionPad, scrollMarginTop: 72 }}>
          <HanjiPanel>
            <HanjiChapter mark="總運" title="내 2027" />
            <HanjiLead sub={<>
              {teaser.topPercent !== null
                ? <>같은 계산 1만 건 중 <b style={{ color: HANJI.ink }}>상위 {teaser.topPercent}%</b>예요.</>
                : teaser.score >= 50 ? <>같은 계산 1만 건 중 가운데쯤이에요.</> : <>평균보다 낮은 해예요. 벌이기보다 지키는 쪽이 맞아요.</>}
              {" "}가장 높은 달은 <b style={{ color: ACCENT }}>{teaser.best.join("월·")}월</b>, 가장 낮은 달은 <b style={{ color: HANJI.ink }}>{teaser.worst}월</b>이에요.
            </>}>
              {teaser.score}점, {teaser.phrase}
            </HanjiLead>
            <div style={{ marginTop: 22 }}>
              {/* 종합의 인생 주가와 같은 산 능선 — 막대 그래프(황토색·붉은색 면)를 걷었다 (2026-12-25) */}
              <div style={{ margin: `0 -${HANJI.gutter}px` }}>
                <HanjiRidge nowYear={null} peakText="가장 높은 달" ariaLabel={`2027 열두 달 점수. ${teaser.totals.map((v, i) => `${i + 1}월 ${v}점`).join(", ")}`}
                  peakYear={teaser.totals.indexOf(Math.max(...teaser.totals)) + 1}
                  points={teaser.totals.map((v, i) => ({ year: i + 1, score: v }))} label={p => (p.year === 1 ? "1월" : String(p.year))} />
              </div>
              <HanjiNote style={{ marginTop: 8 }}>산이 높을수록 운이 좋은 달이에요.</HanjiNote>
            </div>
            {!teaser.hourKnown && (
              <HanjiNote style={{ marginTop: 14 }}>태어난 시간 없이 계산했어요. 시간을 알면 다시 넣어 보세요. 열 명 중 네 명쯤은 가장 높은 달이 바뀌어요.</HanjiNote>
            )}
            <GraphCardSave teaser={teaser} />
          </HanjiPanel>

          <Taste taste={teaser.taste} />
          <LowMonth low={teaser.low} />
          <DomainYear rows={teaser.domainYear} />

          {/* 새해 운세 — 이 화면에서 하나뿐인 테두리 칸 */}
          <div ref={payBox} style={{ marginTop: HANJI.sectionPad, background: HANJI.paperLight, border: `1px solid ${HANJI.ruleStrong}`, padding: "28px 22px 24px",
            boxShadow: `0 0 0 4px ${HANJI.paperLight}, 0 0 0 5px ${HANJI.rule}, 0 14px 34px rgba(31,27,23,0.12)` }}>
            <ExitAsk product="report2027" reading="page" place="report" />
            <p style={{ ...HANJI_TYPE.title, margin: 0 }}>새해 운세에서 더 보는 것</p>
            <div style={{ marginTop: 12 }}>
              <HanjiRows nameWidth={76} items={teaser.lockedTitles.map(t => ({ key: t.label, name: t.label, desc: t.title }))} />
            </div>
            <HanjiNote style={{ marginTop: 10 }}>글은 결제한 뒤 내 계산값으로 AI가 새로 써요. 계산값과 어긋나는 문장은 자동으로 지워요.</HanjiNote>
            <p style={{ ...hanjiFieldLabel(), margin: "20px 0 8px" }}>
              지금 상황 <span style={{ fontWeight: 400, color: HANJI.ink3 }}>· 고르면 달마다 할 것을 여기에 맞춰 써요</span>
            </p>
            <div role="radiogroup" aria-label="지금 상황" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              {SITUATIONS.map(v => {
                const on = situation === v;
                return (
                  <button key={v} type="button" role="radio" aria-checked={on} onClick={() => setSituation(on ? null : v)} style={hanjiChoice(on)}>{SITUATION_LABEL[v]}</button>
                );
              })}
            </div>
            <p style={{ ...hanjiFieldLabel(), margin: "18px 0 8px" }}>
              지금 연애 상황 <span style={{ fontWeight: 400, color: HANJI.ink3 }}>· 고르면 연애 글이 이 상황에 맞춰 나와요</span>
            </p>
            <div role="radiogroup" aria-label="지금 연애 상황" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              {LOVE_STATUSES.map(v => {
                const on = love === v;
                return (
                  <button key={v} type="button" role="radio" aria-checked={on} onClick={() => setLove(on ? null : v)} style={hanjiChoice(on)}>{LOVE_STATUS_LABEL[v]}</button>
                );
              })}
            </div>
            <div style={{ marginTop: 18 }}>
              <GoldButton pay onClick={() => {
                track("saju_unlock_click", ev(pw, "report2027", { reading: "page", place: "report", situation: situation ?? "none" }));
                if (loggedIn) setSheet(true); else goLogin();
              }}>
                {COPY.payButton(won(price))}
              </GoldButton>
              {!loggedIn && <HanjiNote style={{ marginTop: 10, textAlign: "center" }}>{COPY.loginFirst}</HanjiNote>}
              {admin && (
                <button type="button" onClick={openAsAdmin} style={{ ...hanjiButton(false), width: "100%", marginTop: 10 }}>운영자 계정으로 열기</button>
              )}
            </div>
            <p style={{ margin: "12px 0 0", textAlign: "center" }}>
              <Link href="/saju/2027/report/sample" onClick={() => track("saju_report_sample_click", ev(pw, "report2027", { place: "report" }))}
                style={{ ...HANJI_TYPE.sub, textDecoration: "underline", textUnderlineOffset: 3 }}>
                어떤 문장이 나오는지 다른 사람 샘플로 보기
              </Link>
            </p>
          </div>
          <WhyNot onAnswer={key => track("saju_exit_reason", ev(pw, "report2027", { reading: "page", place: "report_free", reason: key }))} />
          <TodayDoor loggedIn={loggedIn} onGo={goToday} />
        </div>
      )}

      </div>
      </SajuAccent>

      {sheet && teaser && (
        <CheckoutSheet product="report2027" pw={pw} reading="page" lockedTitles={teaser.lockedTitles}
          subjectNote={null}
          payWith={() => payWithPayApp()}
          onClose={() => setSheet(false)}
          onUnlocked={() => setSheet(false)} />
      )}
    </Shell>
  );
}

/** 내 최고의 달 맛보기 — 계산값만 (AI 없음). 분야별 점수 셋과 그 달 가장 큰 이유 한 줄 */
function Taste({ taste }: { taste: Report2027Teaser["taste"] }) {
  const top = Math.max(...DOMAIN_ROWS.map(([d]) => taste.scores[d]));
  return (
    <HanjiPanel>
      <HanjiChapter mark="吉月" title="가장 높은 달 맛보기" />
      <HanjiLead>{taste.month}월, 한 해 중 점수가 가장 높은 달</HanjiLead>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", marginTop: 18, borderTop: `3px double ${HANJI.ruleStrong}`, borderBottom: `3px double ${HANJI.ruleStrong}` }}>
        {DOMAIN_ROWS.map(([d, label], i) => (
          <div key={d} style={{ ...hanjiCell({ first: i === 0, self: taste.scores[d] === top }), padding: "12px 0" }}>
            <div style={{ fontFamily: HANJI.serif, fontSize: 30, fontWeight: 700, lineHeight: 1.1, color: taste.scores[d] === top ? ACCENT : HANJI.ink }}>{taste.scores[d]}</div>
            <div style={{ ...HANJI_TYPE.tail, marginTop: 2, color: HANJI.ink2 }}>{label}</div>
          </div>
        ))}
      </div>
      {taste.reason && (
        <p style={{ ...HANJI_TYPE.body, margin: "16px 0 0" }}>{taste.reason.text}</p>
      )}
      <HanjiNote style={{ marginTop: 8 }}>이 달에 뭘 하면 좋은지와 나머지 열한 달은 새해 운세에 같은 식으로 나와요.</HanjiNote>
    </HanjiPanel>
  );
}

/** 가장 낮은 달 — 왜 낮은지는 무료로, 그 달 피할 것은 새해 운세에 */
function LowMonth({ low }: { low: Report2027Teaser["low"] }) {
  return (
    <HanjiPanel>
      <HanjiChapter mark="愼月" title="가장 낮은 달 미리 보기" />
      <HanjiLead>{low.month}월, 한 해 중 점수가 가장 낮은 달</HanjiLead>
      {low.reason && <p style={{ ...HANJI_TYPE.body, margin: "14px 0 0" }}>{low.reason}</p>}
      <HanjiNote style={{ marginTop: 8 }}>이 달에 미룰 일과 조심할 말, 분야마다 조심할 달은 새해 운세에 나와요.</HanjiNote>
    </HanjiPanel>
  );
}

/** 분야별 한 해 평균 — 어느 분야가 센 해인지만. 달은 새해 운세 몫 */
function DomainYear({ rows }: { rows: Report2027Teaser["domainYear"] }) {
  const lead = rows[0];
  return (
    <HanjiPanel>
      <HanjiChapter mark="分野" title="분야별 한 해 평균" />
      <HanjiLead>2027년 가장 센 분야는 {lead.label}</HanjiLead>
      <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 18 }}>
        {rows.map(r => (
          <div key={r.domain} style={{ display: "grid", gridTemplateColumns: "56px minmax(0, 1fr)", alignItems: "center", gap: 10 }}>
            <span style={{ ...HANJI_TYPE.strong, fontWeight: 700 }}>{r.label}</span>
            <HanjiMeter value={r.avg} color={r === lead ? ACCENT : HANJI.ink3} label={r.avg} />
          </div>
        ))}
      </div>
      <HanjiNote style={{ marginTop: 12 }}>분야마다 가장 높은 달과 그 달에 할 것은 새해 운세에 나와요.</HanjiNote>
    </HanjiPanel>
  );
}

/** 바깥 틀 — Report2027Frame(서버 화면도 쓰는 틀)에 한지 화면 표시(HanjiCtx)만 얹는다. 결제한 풀이 본문도 이 안에 들어간다 */
function Shell({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <HanjiCtx.Provider value={true}>
      <Report2027Frame wide={wide} sub="생일과 태어난 시간으로 열두 달의 일·돈·연애 점수를 계산해요. 열두 달 그래프는 무료예요.">{children}</Report2027Frame>
    </HanjiCtx.Provider>
  );
}
