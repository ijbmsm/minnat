"use client";

/**
 * 사주 단품 잠금 + 결제 화면 (2026-12-22, 2026-12-24 실결제 연결).
 *
 * 무엇이 잠겼는지는 서버가 정한다 — 사지 않은 풀이는 잠긴 편의 본문이 아예 내려오지 않고 locked 표시만 온다
 * (lib/saju/paywall/entitle.ts). 이 화면은 그 표시대로 잠긴 줄을 그리고, 결제 창을 열고, 결제가 확인되면 풀이를 다시 받는다.
 * 결제는 페이앱: 주문(api/pay/payapp/order) → 이 탭에서 결제창 → 돌아오면(?order=) 결제 확인(api/pay/payapp/status)을 기다린다.
 * 단계마다 site_events 에 기록해 어디서 멈추는지 본다. 가격·잠금 구간은 lib/saju/paywall/catalog.ts.
 */
import { aimPayApp, closePayWindow, openPayWindowEarly } from "@/lib/saju/paywall/payapp-window";
import { BIZ_CONTACT_DEFAULT } from "@/lib/saju/paywall/contact";
import { useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { track } from "@/lib/analytics";
import {
  HANJI, HANJI_BOX, HANJI_NUMERAL, HANJI_PAPER, HANJI_TYPE, HANJI_VARS, SUMUK,
  HanjiNote, HanjiPrice, HanjiRows, HanjiTag, hanjiButton, hanjiChoice, hanjiFieldLabel, hanjiSheet,
} from "@/components/saju-hanji";
import { HanjiCtx } from "@/components/saju-hanji-panel";
import {
  PRODUCTS, PRODUCT_FOR, lockedPlan, objParticle, priceOf, won,
  type GatedReading, type ProductId, type SectionLike,
} from "@/lib/saju/paywall/catalog";
import { newOrderId, type PayRequest, type PayResult } from "@/lib/saju/paywall/adapter";
import { PAYAPP_SCRIPT } from "@/lib/saju/paywall/payapp";

/** 결제 창·잠긴 편은 어느 화면에서 뜨든 한지 종이다 (docs/saju-hanji-spec.md §3 hanjiSheet). 값은 HANJI 하나 */
const WIDE_BUTTON: React.CSSProperties = { width: "100%", whiteSpace: "normal", wordBreak: "keep-all" };

/**
 * 문의 메일 — 사업자등록 전에도 돈을 받는 화면에는 연락할 곳이 있어야 한다 (2026-12-24 사용자 결정: help@drinkplace.kr).
 * 운영자 이름은 아직 내지 않는다. 개인 메일은 쓰지 않는다 (검색하면 개인 계정이 줄줄이 나온다).
 * ⚠ 이 주소로 오는 메일은 ImprovMX 가 운영자 메일함으로 넘긴다 (2026-12-24 사용자 결정, 코드 없음 — 가비아 DNS 의 MX 레코드). 설정 전에 머지하면 문의가 사라진다.
 */
export { BIZ_CONTACT_DEFAULT };

/** 결제 화면·약관에 쓰는 사업자 정보 — 사업자등록 뒤 환경변수로 채운다. 비어 있으면 "준비 중" */
export function businessInfo(): { label: string; value: string }[] {
  // NEXT_PUBLIC_ 값은 이렇게 하나씩 적어야 빌드 때 브라우저 번들에 들어간다
  const v = (x: string | undefined) => (x ?? "").trim();
  // 값이 없는 줄은 내지 않는다 — 여섯 줄이 전부 "준비 중"으로 나가던 것을 걷었다 (2026-12-24)
  return [
    { label: "상호", value: v(process.env.NEXT_PUBLIC_BIZ_NAME) },
    { label: "대표자", value: v(process.env.NEXT_PUBLIC_BIZ_OWNER) },
    { label: "사업자등록번호", value: v(process.env.NEXT_PUBLIC_BIZ_REG_NO) },
    { label: "통신판매업 신고", value: v(process.env.NEXT_PUBLIC_BIZ_MAILORDER_NO) },
    { label: "주소", value: v(process.env.NEXT_PUBLIC_BIZ_ADDRESS) },
    { label: "문의", value: v(process.env.NEXT_PUBLIC_BIZ_CONTACT) || BIZ_CONTACT_DEFAULT },
  ].filter(r => r.value);
}

/** 사업자등록번호가 들어오기 전까지는 등록 전이라고 한 줄로 알린다 */
export function businessRegistered(): boolean {
  return !!(process.env.NEXT_PUBLIC_BIZ_REG_NO ?? "").trim();
}

// ── 결제 상태 ──
// 스위치는 없다 — 무엇을 잠그고 파는지는 catalog.ts 가 정한다 (2026-12-24).
// 이 타입은 화면들이 주고받던 자리를 지키려고 남겼다.

export interface PaywallState { on: boolean }
const PAYWALL: PaywallState = { on: true };

export function usePaywall(): PaywallState { return PAYWALL; }

// ── 페이앱 결제창 ──

/** 주문에 넣는 '나'의 생일 — 한 번 사면 이 생일로 계속 열린다 */
export interface PayPerson {
  year: number; month: number; day: number; hour: number | null; minute: number;
  sex: "male" | "female"; longitudeE: number; dayBoundaryRule?: "midnight" | "zi_hour";
}

type PayAppLite = { setDefault(k: string, v: string): void; setParam(k: string, v: string): void; setTarget(t: string): void; call(): void };

async function loadPayApp(): Promise<PayAppLite | null> {
  const w = window as unknown as { PayApp?: PayAppLite };
  if (w.PayApp) return w.PayApp;
  await new Promise<void>((ok, no) => {
    const el = document.createElement("script");
    el.src = PAYAPP_SCRIPT; el.async = true; el.onload = () => ok(); el.onerror = () => no(new Error("sdk"));
    document.head.appendChild(el);
  });
  return w.PayApp ?? null;
}

const ORDER_RE = /^sj_(full|duo|compat)_[a-z0-9]+_[0-9a-f]{12}$/;
const PAID_WAIT_MS = 4000;
const PAID_WAIT_TRIES = 150; // 4초 x 150 = 10분 — 문자 링크로 폰에서 결제하는 동안 기다린다

/** 주소에서 ?order= 만 뗀다 (새로고침해도 다시 기다리지 않게) */
function dropOrderParam() {
  try {
    const u = new URL(window.location.href);
    u.searchParams.delete("order");
    window.history.replaceState(window.history.state, "", u.pathname + (u.search || "") + u.hash);
  } catch { /* ignore */ }
}

/**
 * 종합·묶음 결제 — 주문을 만들고 이 탭에서 페이앱 결제창을 연다. 결제창으로 넘어가면 이 화면은 떠난다.
 * 돌아오면(redirecturl = 보던 화면 + ?order=) GatedSections 가 결제 확인을 기다렸다가 풀이를 다시 받는다.
 */
async function payForReading(req: PayRequest, person: PayPerson, onLeave?: () => void): Promise<PayResult> {
  // PC 는 작은 새 창 — 누른 이 순간에 먼저 열어 둔다 (lib/saju/paywall/payapp-window.ts)
  const win = openPayWindowEarly();
  const stop = (r: PayResult): PayResult => { closePayWindow(win); return r; };
  let vid: string | null = null;
  try { vid = window.localStorage.getItem("mn_vid"); } catch { /* ignore */ }
  const u = new URL(window.location.href);
  u.searchParams.delete("order");
  const res = await fetch("/api/pay/payapp/order", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ product: req.product, person, visitorId: vid ?? undefined, back: u.pathname + u.search }),
  });
  if (res.status === 503) return stop({ kind: "failed", reason: "not_configured" });
  if (res.status === 401) return stop({ kind: "failed", reason: "login" });
  if (!res.ok) return stop({ kind: "failed", reason: "order" });
  const made = await res.json() as { already?: boolean; orderId?: string; params?: Record<string, string> };
  // 이미 이 생일로 산 상품 — 결제창을 열지 않고 바로 풀이를 다시 받는다 (서버가 나머지를 이어 쓴다)
  if (made.already) return stop({ kind: "paid", paymentId: "already" });
  const params = made.params;
  if (!params) return stop({ kind: "failed", reason: "order" });
  const sdk = await loadPayApp().catch(() => null);
  if (!sdk) return stop({ kind: "failed", reason: "sdk_load" });
  onLeave?.();
  sdk.setDefault("userid", params.userid);
  sdk.setDefault("shopname", params.shopname);
  for (const k of ["goodname", "price", "var1", "feedbackurl", "returnurl", "redirect", "redirecturl", "smsuse", "checkretry"]) if (params[k]) sdk.setParam(k, params[k]);
  aimPayApp(sdk, win);
  sdk.call();
  return { kind: "cancelled" }; // 결제창이 떠 있는 동안 시트는 다시 누를 수 있게 둔다
}

/** 지금 로그인한 계정이 운영자인가 — 화면을 여는 동안 한 번만 묻는다 */
let adminAsk: Promise<boolean> | null = null;
function askAdmin(): Promise<boolean> {
  adminAsk ??= fetch("/api/pay/admin-open", { cache: "no-store" })
    .then(r => r.ok ? r.json() as Promise<{ admin?: boolean }> : { admin: false })
    .then(d => !!d.admin).catch(() => false);
  return adminAsk;
}

/**
 * 결제하고 돌아온 화면(?order=)에서 결제 확인을 기다린다 — 잠금 상자(GatedSections)와 하루 상한 안내(LimitOffer)가 같이 쓴다.
 * active 가 false 면(이미 열려 있음) 주소의 주문 번호만 지운다.
 */
function usePaidReturn({ active, reading, pw, onPaid, setWaiting }: {
  active: boolean; reading: GatedReading; pw: PaywallState; onPaid: () => void; setWaiting: (v: boolean) => void;
}) {
  const onPaidRef = useRef(onPaid);
  onPaidRef.current = onPaid;
  useEffect(() => {
    const order = new URLSearchParams(window.location.search).get("order");
    if (!order || !ORDER_RE.test(order)) return;
    if (!active) { dropOrderParam(); return; } // 이미 열려 있다 (결제가 먼저 확인됨)
    let stop = false, tries = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setWaiting(true);
    const end = () => { dropOrderParam(); setWaiting(false); };
    const tick = async () => {
      if (stop) return;
      tries++;
      try {
        const res = await fetch(`/api/pay/payapp/status?order=${encodeURIComponent(order)}`, { cache: "no-store" });
        if (stop) return;
        if (res.ok) {
          const d = await res.json() as { status?: string; product?: ProductId };
          if (d.status === "paid") {
            if (d.product && d.product in PRODUCTS) track("saju_pay_success", ev(pw, d.product, { reading, via: "payapp" }));
            end(); onPaidRef.current(); return;
          }
          if (d.status && d.status !== "pending") { end(); return; } // 취소·실패·환불
        } else if (res.status !== 429 && res.status < 500) { end(); return; } // 내 주문이 아니거나 로그인이 풀림
      } catch { /* 다음 확인으로 */ }
      if (tries < PAID_WAIT_TRIES) timer = setTimeout(tick, PAID_WAIT_MS); else setWaiting(false);
    };
    void tick();
    return () => { stop = true; if (timer) clearTimeout(timer); };
  }, [active]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** 결제 앞뒤의 안내 — 문구는 에이전트 + agy 검토를 거친다 */
export const PAY_COPY = {
  failLogin: "로그인이 풀려서 결제 창을 열지 못했어요. 돈은 나가지 않았어요. 다시 로그인해 주세요.",
  loginAgain: "다시 로그인",
  failClosed: "지금은 결제 창을 열 수 없어요. 돈은 나가지 않았어요. 계속 안 되면 help@drinkplace.kr 로 알려 주세요.",
  failOpen: "결제 창을 열지 못했어요. 돈은 나가지 않았어요. 다시 눌러 주세요.",
  // 상한 안내는 기다리는 길(내일)을 먼저, 사는 길은 그 뒤에 — 순서가 반대면 "막아 놓고 돈 내라" 로 읽힌다 (검토 지적)
  limitTitle: "오늘 미리보기 세 편을 다 받았어요",
  limitDesc: "미리보기도 사주마다 새로 쓰는 글이라 하루에 세 편까지 받아요. 내일 다시 열려요.",
  limitOwned: "산 풀이는 이 횟수와 상관없이 전부 열려요.",
};
function payFailCopy(reason: string): string {
  return reason === "login" ? PAY_COPY.failLogin : reason === "not_configured" ? PAY_COPY.failClosed : PAY_COPY.failOpen;
}

/**
 * 하루 미리보기 상한에 걸린 화면 — 예전에는 "내일 다시 열려요" 한 줄뿐이라 사려는 사람이 살 방법이 없었다 (2026-12-27 플랜 5 W4).
 * 산 풀이는 상한과 상관없이 전부 쓴다 (서버: 산 풀이는 하루 상한에 세지 않는다).
 */
export function LimitOffer({ reading, person, onPaid, onLeave }: { reading: GatedReading; person: PayPerson | null; onPaid: () => void; onLeave?: () => void }) {
  const pw = usePaywall();
  const product = PRODUCT_FOR[reading];
  const [checkout, setCheckout] = useState(false);
  const [waiting, setWaiting] = useState(false);
  usePaidReturn({ active: true, reading, pw, onPaid, setWaiting });
  useEffect(() => { track("saju_lock_view", ev(pw, product, { reading, place: "limit" })); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div style={{ ...HANJI_BOX, padding: "26px 20px 22px", textAlign: "center", display: "flex", flexDirection: "column", gap: 10 }}>
      <ExitAsk product={product} reading={reading} place="limit" />
      <p style={{ ...HANJI_TYPE.title, margin: 0 }}>{PAY_COPY.limitTitle}</p>
      <p style={{ ...HANJI_TYPE.desc, margin: 0 }}>{PAY_COPY.limitDesc}</p>
      {waiting && (
        <p role="status" style={{ ...HANJI_TYPE.strong, margin: "8px 0 0", padding: "14px 12px", background: HANJI.paper }}>
          결제를 확인하는 중이에요. 폰으로 온 페이앱 문자에서 결제하면 이 화면에서 바로 열려요.
        </p>
      )}
      {person && (
        <button type="button" onClick={() => { track("saju_unlock_click", ev(pw, product, { reading, place: "limit" })); setCheckout(true); }}
          style={{ ...hanjiButton("pay"), ...WIDE_BUTTON, marginTop: 8 }}>
          {PRODUCTS[product].name} 열기 · {won(priceOf(product))}
        </button>
      )}
      <HanjiNote>{PAY_COPY.limitOwned}</HanjiNote>
      {checkout && person && (
        <CheckoutSheet product={product} pw={pw} reading={reading}
          lockedTitles={(PRODUCTS[product].parts ?? []).map(x => ({ label: x.name, title: x.desc }))}
          payWith={req => payForReading(req, person, onLeave)}
          onClose={() => setCheckout(false)}
          onUnlocked={() => { setCheckout(false); onPaid(); }} />
      )}
    </div>
  );
}

// ── 기록 ──

type Primitive = string | number | boolean;

export function ev(_pw: PaywallState, product: ProductId, extra: Record<string, Primitive> = {}): Record<string, Primitive> {
  return { product, price: priceOf(product), ...extra };
}

// ── 잠긴 섹션 + 결제 화면 ──

interface GatedProps<S extends SectionLike & { title: string }> {
  reading: GatedReading;
  sections: S[];
  /** 누구의 풀이인지 — 생일 문자열 등. 잠금을 본 기록을 사람마다 한 번만 남기는 데 쓴다 */
  subject: string;
  renderOpen: (s: S, i: number) => ReactNode;
  /** 잠긴 섹션 번호를 보여 줄지 (궁합 카드는 번호가 없다) */
  numbered?: boolean;
  /** false 면 잠금 줄을 그리지 않는다 — 친구가 공유한 남의 풀이 등 (서버가 열린 편만 내려 준다) */
  enabled?: boolean;
  /** 결제할 때 주문에 넣을 '나'의 생일. 없으면 결제를 열 수 없다고 알린다 */
  person?: PayPerson | null;
  /** 결제가 확인되면 — 풀이를 다시 받아 잠긴 편을 연다 */
  onPaid?: () => void;
  /** 결제창으로 떠나기 직전 — 돌아왔을 때 화면을 되살릴 값을 남긴다 */
  onLeave?: () => void;
  /** 열려 있지만 아직 안 쓰인 편(pending)이 있을 때 몇 초마다 — 풀이를 다시 받는다 (서버가 이어 쓰거나, 쓰는 중이면 기다리라고 답한다) */
  onPending?: () => void;
}

export function GatedSections<S extends SectionLike & { title: string }>({ reading, sections, subject, renderOpen, numbered = true, enabled = true, person, onPaid, onLeave, onPending }: GatedProps<S>) {
  const pw0 = usePaywall();
  const pw = enabled ? pw0 : { ...pw0, on: false };
  // 서버가 잠가서 내려 준 편만 잠긴 줄로 그린다 — 화면이 따로 판정하지 않는다
  const plan = useMemo(() => pw.on ? lockedPlan(reading, sections) : sections.map(() => null), [pw.on, reading, sections]);
  const lockedIdx = plan.map((p, i) => p ? i : -1).filter(i => i >= 0);
  const hasLocked = lockedIdx.length > 0;
  const [checkout, setCheckout] = useState<ProductId | null>(null);
  // 결제하고 돌아와 확인을 기다리는 중
  const [waiting, setWaiting] = useState(false);
  const onPaidRef = useRef(onPaid);
  onPaidRef.current = onPaid;
  // 운영자 계정 — 손님과 같은 잠금 화면에 결제 없이 여는 버튼을 하나 더 보인다 (권한은 서버가 로그인 쿠키로 다시 본다)
  const [admin, setAdmin] = useState(false);
  const [adminBusy, setAdminBusy] = useState(false);
  useEffect(() => {
    if (!hasLocked || !person) return;
    let alive = true;
    void askAdmin().then(a => { if (alive) setAdmin(a); });
    return () => { alive = false; };
  }, [hasLocked, person]);
  const openAsAdmin = async (product: ProductId) => {
    if (!person || adminBusy) return;
    setAdminBusy(true);
    try {
      const res = await fetch("/api/pay/admin-open", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ person, product }),
      });
      if (res.ok) onPaidRef.current?.();
    } finally { setAdminBusy(false); }
  };

  // 이 풀이를 여는 상품
  const offers = useMemo(() => {
    const seen = new Set<ProductId>();
    for (const p of plan) if (p) seen.add(p);
    return [...seen];
  }, [plan]);

  // 잠금을 본 기록은 내세운 상품마다 한 번
  const seenRef = useRef<string | null>(null);
  useEffect(() => {
    if (!pw.on || lockedIdx.length === 0 || offers.length === 0 || seenRef.current === subject) return;
    seenRef.current = subject;
    for (const id of offers) track("saju_lock_view", ev(pw, id, { reading, locked: lockedIdx.length }));
  }, [pw, lockedIdx.length, offers, reading, subject]);

  // 결제하고 돌아온 경우(?order=) — 통보가 서버에 닿을 때까지 몇 초마다 묻고, 확인되면 풀이를 다시 받는다
  usePaidReturn({ active: hasLocked, reading, pw, onPaid: () => onPaidRef.current?.(), setWaiting });

  // 산 풀이가 아직 덜 쓰였다 — 잠금 줄이 아니라 "쓰는 중" 으로 그리고, 몇 초마다 다시 받는다 (2026-12-27 플랜 5 W2)
  const pendingIdx = sections.map((s, i) => (s.pending ? i : -1)).filter(i => i >= 0);
  const hasPending = pendingIdx.length > 0;
  const onPendingRef = useRef(onPending);
  onPendingRef.current = onPending;
  const pendingTries = useRef(0);
  useEffect(() => {
    if (!hasPending) { pendingTries.current = 0; return; }
    if (pendingTries.current >= PENDING_TRIES) return;
    const t = setTimeout(() => { pendingTries.current++; onPendingRef.current?.(); }, PENDING_MS);
    return () => clearTimeout(t);
  }, [hasPending, sections]);
  const openOrPending = (s: S, i: number) => s.pending
    ? <PendingRow section={s} index={i} numbered={numbered} first={i === pendingIdx[0]} />
    : renderOpen(s, i);

  if (!pw.on || lockedIdx.length === 0) return <>{sections.map((s, i) => <Fragment2 key={i}>{openOrPending(s, i)}</Fragment2>)}</>;

  const firstLocked = lockedIdx[0];
  const open = (id: ProductId, place: string) => {
    track("saju_unlock_click", ev(pw, id, { reading, place }));
    setCheckout(id);
  };

  return (
    <>
      {sections.map((s, i) => {
        if (!plan[i]) return <Fragment2 key={i}>{openOrPending(s, i)}</Fragment2>;
        return (
          <Fragment2 key={i}>
            {i === firstLocked && (
              <UnlockBox reading={reading} offers={offers} pw={pw} waiting={waiting}
                lockedLabels={lockedIdx.map(k => sections[k].label ?? "").filter(Boolean)}
                lockedCount={lockedIdx.length} onPick={id => open(id, "box")}
                onAdminOpen={admin && person ? id => { void openAsAdmin(id); } : undefined} adminBusy={adminBusy} />
            )}
            <LockedRow section={s} index={i} numbered={numbered}
              onClick={() => open(plan[i]!, "row")} />
          </Fragment2>
        );
      })}
      {checkout && (
        <CheckoutSheet product={checkout} pw={pw} reading={reading}
          lockedTitles={lockedIdx.filter(i => plan[i] === checkout).map(i => ({ label: sections[i].label ?? "", title: sections[i].title }))}
          payWith={person ? req => payForReading(req, person, onLeave) : undefined}
          onClose={() => setCheckout(null)}
          onUnlocked={() => { setCheckout(null); onPaidRef.current?.(); }} />
      )}
    </>
  );
}

function Fragment2({ children }: { children: ReactNode }) { return <>{children}</>; }

/**
 * 유료 전환 전에 받아 둔 풀이를 그대로 보여 줄 때의 안내와 "새 풀이 받아 보기" — 풀이 화면과 궁합 화면이 같이 쓴다 (2026-12-27).
 * 문구는 에이전트 + agy 검토를 거쳤다: 왜 예전 글이 뜨는지 먼저, 버튼을 누르면 뒷부분이 잠긴다는 것과 예전 글이 남는 곳을 미리 알린다.
 */
export function LegacyNote({ onFresh }: { onFresh: () => void }) {
  return (
    <div style={{ ...HANJI_BOX, display: "flex", flexDirection: "column", gap: 12, alignItems: "flex-start" }}>
      <p style={{ ...HANJI_TYPE.desc, margin: 0 }}>예전에 받아 둔 풀이라, 그때 쓴 글 그대로 보여 드려요.</p>
      <button type="button" onClick={onFresh} style={hanjiButton(false)}>새 풀이 받아 보기</button>
      <HanjiNote>새로 받으면 앞부분만 먼저 열리고 나머지는 결제 뒤에 열려요. 지금 이 글은 마이페이지에 남아 있어요.</HanjiNote>
    </div>
  );
}

/** 덜 쓰인 풀이를 다시 묻는 간격과 횟수 — 6초 × 25 = 2분 30초 (이어 쓰기는 보통 1분 안에 끝난다) */
const PENDING_MS = 6000;
const PENDING_TRIES = 25;
/** 문구는 에이전트 + agy 검토를 거친다 */
export const PENDING_NOTE = "나머지 편을 쓰고 있어요. 1분쯤 지나면 여기에 바로 나와요.";

/** 열려 있지만 아직 안 쓰인 편 — 제목은 보이고 본문 자리에 "쓰는 중". 결제 버튼은 없다 */
function PendingRow({ section, index, numbered, first }: { section: SectionLike & { title: string }; index: number; numbered: boolean; first: boolean }) {
  return (
    <>
      {first && <p role="status" style={{ ...HANJI_TYPE.strong, margin: "0 0 14px", padding: "14px 12px", background: HANJI.paper, textAlign: "center" }}>{PENDING_NOTE}</p>}
      <div style={{ padding: "14px 0", borderBottom: `1px solid ${HANJI.rule}`, opacity: 0.72 }}>
        <p style={{ ...HANJI_TYPE.sub, margin: 0 }}>{numbered ? `${index + 1}. ` : ""}{section.label ?? ""}</p>
        <p style={{ ...HANJI_TYPE.strong, margin: "4px 0 0" }}>{section.title}</p>
      </div>
    </>
  );
}

/** 무료 구간이 끝나는 자리 — 테두리 없이 밝은 종이 한 장. 붉은색은 돈 내는 버튼에만 */
function UnlockBox({ reading, offers, lockedCount, lockedLabels, onPick, waiting = false, onAdminOpen, adminBusy = false }: {
  reading: GatedReading; offers: ProductId[]; pw: PaywallState; lockedCount: number; lockedLabels: string[]; onPick: (id: ProductId) => void;
  /** 운영자 계정일 때만 — 결제 없이 연다 */
  onAdminOpen?: (id: ProductId) => void;
  adminBusy?: boolean;
  /** 결제하고 돌아와 확인을 기다리는 중 */
  waiting?: boolean;
}) {
  const main = offers[0];
  const rest = offers.slice(1);
  return (
    <div style={{ ...HANJI_BOX, padding: "26px 20px 22px", marginBottom: 14, textAlign: "center", display: "flex", flexDirection: "column", gap: 10 }}>
      <ExitAsk product={main} reading={reading} place="lock" />
      <p style={{ ...HANJI_TYPE.sub, margin: 0 }}>여기까지가 무료 미리보기예요</p>
      <p style={{ ...HANJI_TYPE.title, margin: 0 }}>
        내 사주로 쓴 나머지 {lockedCount}편이 아래에 있어요
      </p>
      <p style={{ ...HANJI_TYPE.desc, margin: 0 }}>
        {/* 일부를 이미 열었으면 남은 것만 — 상품 설명(gets)을 그대로 쓰면 편 수가 어긋난다 */}
        {lockedLabels.length > 0 ? lockedLabels.join(" · ") : PRODUCTS[main].gets}
      </p>
      {waiting && (
        <p role="status" style={{ ...HANJI_TYPE.strong, margin: "8px 0 0", padding: "14px 12px", background: HANJI.paper }}>
          결제를 확인하는 중이에요. 폰으로 온 페이앱 문자에서 결제하면 이 화면에서 바로 열려요.
        </p>
      )}
      <button type="button" onClick={() => onPick(main)} style={{ ...hanjiButton("pay"), ...WIDE_BUTTON, marginTop: 8 }}>
        {PRODUCTS[main].name} 열기 · {won(priceOf(main))}
      </button>
      {rest.map(id => (
        <button key={id} type="button" onClick={() => onPick(id)} style={{ ...hanjiButton(false), ...WIDE_BUTTON }}>
          {PRODUCTS[id].name}만 열기 · {won(priceOf(id))}
        </button>
      ))}
      {onAdminOpen && main !== "report2027" && (
        <button type="button" disabled={adminBusy} onClick={() => onAdminOpen(main)} style={{ ...hanjiButton(false), ...WIDE_BUTTON }}>
          {adminBusy ? "여는 중이에요" : "운영자 계정으로 열기"}
        </button>
      )}
      <HanjiNote>
        {reading === "compat" ? "내 생일로 한 번 열면 누구와의 궁합이든 계속 볼 수 있어요." : "이 생일로 한 번 열면 계속 다시 볼 수 있어요."}
      </HanjiNote>
    </div>
  );
}

/** 잠긴 편 한 줄 — 편 번호(붉은 한자) + 칸 이름 + 제목. 본문 자리는 옅은 먹 줄로만 보여 준다 */
function LockedRow({ section, index, numbered, onClick }: {
  section: SectionLike & { title: string }; index: number; numbered: boolean; onClick: () => void;
}) {
  return (
    <button type="button" id={`saju-sec-${index}`} onClick={onClick}
      style={{ width: "100%", textAlign: "left", cursor: "pointer", padding: "14px 0", border: "none", background: "transparent",
        display: "flex", flexDirection: "column", gap: 6, color: HANJI.ink, scrollMarginTop: 96 }}>
      <span style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center" }}>
        <span style={{ display: "flex", alignItems: "baseline", gap: 10, minWidth: 0 }}>
          {numbered && <span aria-hidden style={{ fontFamily: HANJI.serif, fontSize: 16, color: HANJI.seal }}>{HANJI_NUMERAL[index] ?? index + 1}</span>}
          <span style={HANJI_TYPE.head}>{section.label ?? ""}</span>
        </span>
        <span style={HANJI_TYPE.tail}>잠김</span>
      </span>
      <span style={{ ...HANJI_TYPE.strong, color: HANJI.ink2 }}>{section.title}</span>
      {/* 본문 자리만 보여 준다. 글은 서버가 내려 주지 않았다 */}
      <span aria-hidden style={{ display: "flex", flexDirection: "column", gap: 9, marginTop: 6 }}>
        {[100, 100, 64].map((w, k) => (
          <span key={k} style={{ display: "block", height: 4, width: `${w}%`, background: "rgba(31,27,23,0.10)" }} />
        ))}
      </span>
    </button>
  );
}

// ── 결제 화면 ──


const EXIT_REASONS = [
  { key: "price", text: "비싸서" },
  { key: "trust", text: "믿음이 안 가서" },
  { key: "enough", text: "미리보기로 충분해서" },
  { key: "later", text: "나중에 볼래요" },
] as const;

const ASKED_KEY = "saju:exit-asked:v1";

/** 이 기기에서 이 상품을 안 여는 이유를 이미 물었는지 (결제 창과 새해 운세 무료 결과가 같이 쓴다) */
export function alreadyAsked(product: ProductId): boolean {
  try { return (window.localStorage.getItem(ASKED_KEY) ?? "").split(",").includes(product); } catch { return true; }
}
export function markAsked(product: ProductId) {
  try {
    const cur = (window.localStorage.getItem(ASKED_KEY) ?? "").split(",").filter(Boolean);
    if (!cur.includes(product)) window.localStorage.setItem(ASKED_KEY, [...cur, product].join(","));
  } catch { /* ignore */ }
}

type Stage = "checkout" | "paying" | "failed" | "ask";

/* ── 나가려 할 때 한 번 묻기 (2026-12-29) ── */

/** 안 보는 이유 선택지 — 나갈 때의 시트와 새해 운세 결제 칸 밑 질문이 같이 쓴다 */
export const WHY_NOT = [
  { key: "price", text: "비싸서" },
  { key: "trust", text: "믿음이 안 가서" },
  { key: "enough", text: "무료 결과로 충분해서" },
  { key: "login", text: "로그인이 번거로워서" },
  { key: "unclear", text: "뭐가 더 나오는지 몰라서" },
  { key: "later", text: "나중에 볼래요" },
] as const;
export const WHY_NOT_COPY = {
  title: "유료 풀이를 지금 안 본다면, 이유가 뭐예요?",
  desc: "다음 가격과 무료로 보여 줄 범위를 정하는 데만 써요. 하나만 눌러 주세요.",
  thanks: "알려 주셔서 고마워요.",
} as const;

/** 한 화면에 가격 칸이 여럿이어도 가로채는 것은 하나만 */
let exitAskOwner: symbol | null = null;

/** 가로채지 않는 이동 — 결제·로그인으로 가는 길, 샘플 보기, 결제 화면으로 넘어가는 링크 */
function passThrough(a: HTMLAnchorElement, e: MouseEvent): boolean {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return true;
  if (a.target && a.target !== "_self") return true;
  if (a.hasAttribute("download") || a.dataset.noExitAsk !== undefined) return true;
  let u: URL;
  try { u = new URL(a.href, window.location.href); } catch { return true; }
  if (u.origin !== window.location.origin || u.pathname === window.location.pathname) return true;
  return /^\/(auth|saju\/2027\/report)(\/|$)/.test(u.pathname) || /^\/(terms|privacy)/.test(u.pathname);
}

/**
 * 가격 칸 안에 넣는 표식 하나. 이 표식이 화면에 들어온 적이 있는 사람이 뒤로 가기나 사이트 안의 다른 페이지로 가려 하면
 * 그 자리에서 시트를 띄워 안 보는 이유를 한 번 묻고, 답하면 가려던 곳으로 보낸다 (2026-12-29 사용자: "좀 더 눈에 띄게, 가격 있는 곳까지 보고 뒤로 가거나 다른 페이지 갔을 때").
 *  - 뒤로 가기: 가격을 본 순간 방문 기록에 한 칸을 끼워 두고, 그 칸이 빠질 때 시트를 띄운다. 한 번 더 누르면 그대로 나간다.
 *  - 탭·앱을 닫는 것은 브라우저가 화면을 띄우게 해 주지 않아 잡지 못한다.
 *  - 이 기기에서 상품당 한 번 (결제 창의 질문·결제 칸 밑 질문과 표식을 같이 쓴다).
 */
export function ExitAsk({ product, reading, place }: { product: ProductId; reading: string; place?: string }) {
  const pw = usePaywall();
  const router = useRouter();
  const mark = useRef<HTMLSpanElement | null>(null);
  const me = useRef(Symbol("exit-ask"));
  const go = useRef<(() => void) | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const el = mark.current;
    if (!pw.on || !el || typeof IntersectionObserver === "undefined" || alreadyAsked(product)) return;
    const id = me.current;
    let armed = false;
    const show = (leave: () => void) => { go.current = leave; markAsked(product); setOpen(true); track("saju_exit_ask_view", ev(pw, product, { reading, place: place ?? "page" })); };
    const onPop = () => {
      if (exitAskOwner !== id) return;
      // 다른 곳(결제 칸 밑·결제 창)에서 이미 답했으면 끼워 둔 칸만 지나쳐 그대로 나간다
      if (alreadyAsked(product)) { release(); window.history.back(); return; }
      release();
      show(() => window.history.back());
    };
    const onClick = (e: MouseEvent) => {
      if (exitAskOwner !== id || alreadyAsked(product)) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || passThrough(a, e)) return;
      e.preventDefault(); e.stopPropagation();
      const href = a.href;
      release();
      show(() => router.push(new URL(href).pathname + new URL(href).search + new URL(href).hash));
    };
    function release() {
      window.removeEventListener("popstate", onPop);
      document.removeEventListener("click", onClick, true);
      if (exitAskOwner === id) exitAskOwner = null;
    }
    const io = new IntersectionObserver(es => {
      if (armed || !es.some(e => e.isIntersecting) || exitAskOwner) return;
      armed = true; io.disconnect();
      exitAskOwner = id;
      // 로그인 화면에서 뒤로 온 자리가 이미 끼워 둔 칸이면 또 끼우지 않는다 — 나가려면 뒤로를 한 번 더 눌러야 했다
      try { if (!window.history.state?.sajuExitAsk) window.history.pushState({ ...(window.history.state ?? {}), sajuExitAsk: 1 }, ""); } catch { /* ignore */ }
      window.addEventListener("popstate", onPop);
      document.addEventListener("click", onClick, true);
    });
    io.observe(el);
    return () => { io.disconnect(); release(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pw.on, product]);

  const leave = () => { const f = go.current; go.current = null; setOpen(false); f?.(); };
  return (
    <>
      <span ref={mark} aria-hidden style={{ display: "block", height: 1 }} />
      {open && (
        <div role="dialog" aria-modal="true" aria-label="안 보는 이유" data-theme="light"
          style={{ ...HANJI_VARS, position: "fixed", inset: 0, zIndex: 80, background: "rgba(20,17,14,0.55)", display: "flex", alignItems: "flex-end", justifyContent: "center", textAlign: "left" }}>
          <div style={{ ...hanjiSheet(), width: "100%", maxWidth: 480, maxHeight: "92dvh", overflowY: "auto", boxSizing: "border-box",
            padding: "10px 22px calc(24px + env(safe-area-inset-bottom))", display: "flex", flexDirection: "column", gap: 16 }}>
            <span style={{ fontFamily: HANJI.serif, fontSize: 16, color: HANJI.seal, letterSpacing: "0.15em", minHeight: 44, display: "flex", alignItems: "center" }}>하나만 물어볼게요</span>
            <p style={{ ...HANJI_TYPE.title, margin: 0 }}>{WHY_NOT_COPY.title}</p>
            <p style={{ ...HANJI_TYPE.desc, margin: 0 }}>{WHY_NOT_COPY.desc}</p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              {WHY_NOT.map(r => (
                <button key={r.key} type="button"
                  onClick={() => { track("saju_exit_reason", ev(pw, product, { reading, place: "exit_sheet", reason: r.key })); leave(); }}
                  style={{ ...hanjiChoice(false), minHeight: 52, whiteSpace: "normal", wordBreak: "keep-all", color: HANJI.ink }}>{r.text}</button>
              ))}
            </div>
            <button type="button" onClick={leave}
              style={{ ...HANJI_TYPE.sub, minHeight: 44, border: "none", background: "transparent", cursor: "pointer", textDecoration: "underline", textUnderlineOffset: 3 }}>답하지 않고 넘어가기</button>
          </div>
        </div>
      )}
    </>
  );
}

export function CheckoutSheet({ product, pw, reading, lockedTitles, onClose, onUnlocked, payWith, subjectNote }: {
  product: ProductId; pw: PaywallState; reading: GatedReading | "page";
  lockedTitles: { label: string; title: string }[];
  onClose: () => void; onUnlocked: () => void;
  /** 실제 결제 — 상품 화면이 페이앱으로 넘긴다. 없으면 결제를 열 수 없다고 알린다 */
  payWith?: (req: PayRequest) => Promise<PayResult>;
  /** "이 생일로 계속 다시 볼 수 있어요" 자리 */
  subjectNote?: string | null;
}) {
  const p = PRODUCTS[product];
  const price = priceOf(product);
  const [stage, setStage] = useState<Stage>("checkout");
  const [failReason, setFailReason] = useState<string>("order");
  const clicked = useRef(false);
  const exitLogged = useRef(false);
  const opened = useRef(Date.now());

  useEffect(() => { track("saju_checkout_view", ev(pw, product, { reading })); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const hideLogged = useRef(false);
  const logExit = useCallback((via: "close" | "hide") => {
    if (clicked.current) return;
    // 탭을 잠깐 내렸다 돌아와 결제할 수도 있어서, 내림(hide)은 닫기와 따로 한 번씩만 센다
    const flag = via === "hide" ? hideLogged : exitLogged;
    if (flag.current) return;
    flag.current = true;
    track("saju_checkout_exit", ev(pw, product, { reading, via, secs: Math.round((Date.now() - opened.current) / 1000) }));
  }, [pw, product, reading]);

  // 결제 화면을 띄운 채 탭을 닫거나 앱을 내리는 것도 "나감" 일 수 있다
  useEffect(() => {
    const onHide = () => { if (document.visibilityState === "hidden") logExit("hide"); };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [logExit]);

  const close = () => {
    if (stage === "ask") { markAsked(product); onClose(); return; }
    if ((stage === "checkout" || stage === "failed") && !clicked.current) {
      logExit("close");
      if (!alreadyAsked(product)) { setStage("ask"); return; }
    }
    onClose();
  };

  const pay = async () => {
    if (clicked.current) return;
    clicked.current = true;
    track("saju_pay_click", ev(pw, product, { reading }));
    setStage("paying");
    try {
      const res: PayResult = payWith
        ? await payWith({ product, name: p.name, amount: price, orderId: newOrderId(product) })
        : { kind: "failed", reason: "not_configured" };
      if (res.kind === "paid") {
        // already = 전에 결제해 둔 것을 다시 여는 경우 — 새 결제로 세지 않는다
        if (res.paymentId !== "already") track("saju_pay_success", ev(pw, product, { reading, via: "payapp" }));
        onUnlocked(); return;
      }
      if (res.kind === "cancelled") { track("saju_pay_fail", ev(pw, product, { reading, reason: "cancelled" })); setStage("checkout"); clicked.current = false; return; }
      track("saju_pay_fail", ev(pw, product, { reading, reason: res.reason }));
      clicked.current = false;
      setFailReason(res.reason);
      setStage("failed");
    } catch {
      track("saju_pay_fail", ev(pw, product, { reading, reason: "error" }));
      clicked.current = false;
      setFailReason("order");
      setStage("failed");
    }
  };

  const answer = (key: string) => {
    track("saju_exit_reason", ev(pw, product, { reading, reason: key }));
    markAsked(product);
    onClose();
  };

  const legal: React.CSSProperties = { ...HANJI_TYPE.tail, margin: 0, lineHeight: 1.65, wordBreak: "keep-all" };
  const legalLink: React.CSSProperties = { color: HANJI.ink2, textUnderlineOffset: 3 };

  return (
    <div role="dialog" aria-modal="true" aria-label={`${p.name} 결제`} data-theme="light"
      onClick={e => { if (e.target === e.currentTarget) close(); }}
      style={{ ...HANJI_VARS, position: "fixed", inset: 0, zIndex: 80, background: "rgba(20,17,14,0.55)",
        display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      {/* 종이는 넘기는 칸과 붙박이 바닥 둘로 — 결제 버튼은 창을 열자마자 보여야 한다 (2026-12-24 사용자 비평: 내려야 버튼이 나온다) */}
      <div style={{ ...hanjiSheet(), width: "100%", maxWidth: 480, maxHeight: "92dvh", boxSizing: "border-box", display: "flex", flexDirection: "column" }}>
      <div style={{ flex: "1 1 auto", minHeight: 0, overflowY: "auto", boxSizing: "border-box",
        padding: `10px 22px ${stage === "ask" ? "calc(24px + env(safe-area-inset-bottom))" : "18px"}`, display: "flex", flexDirection: "column", gap: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontFamily: HANJI.serif, fontSize: 16, color: HANJI.seal, letterSpacing: "0.15em" }}>
            {stage === "ask" ? "하나만 물어볼게요" : "결제"}
          </span>
          <button type="button" onClick={close}
            style={{ ...HANJI_TYPE.sub, minWidth: 44, minHeight: 44, padding: 0, border: "none", background: "transparent", cursor: "pointer", textAlign: "right" }}>
            닫기
          </button>
        </div>

        {stage === "ask" ? (
          <>
            <p style={{ ...HANJI_TYPE.title, margin: 0 }}>
              {p.name}{objParticle(p.name)} 안 여신 이유가 뭐예요?
            </p>
            <p style={{ ...HANJI_TYPE.desc, margin: 0 }}>
              다음 가격과 미리보기를 정하는 데만 써요. 하나만 눌러 주세요.
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              {EXIT_REASONS.map(r => (
                <button key={r.key} type="button" onClick={() => answer(r.key)}
                  style={{ ...hanjiChoice(false), minHeight: 52, whiteSpace: "normal", wordBreak: "keep-all", color: HANJI.ink }}>
                  {r.text}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => { markAsked(product); onClose(); }}
              style={{ ...HANJI_TYPE.sub, minHeight: 44, border: "none", background: "transparent", cursor: "pointer", textDecoration: "underline", textUnderlineOffset: 3 }}>
              그냥 닫기
            </button>
          </>
        ) : (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", alignItems: "end", gap: 12 }}>
              <div>
                <p style={{ ...HANJI_TYPE.title, margin: 0 }}>{p.name}</p>
                <p style={{ margin: "8px 0 0", fontFamily: HANJI.serif, fontSize: 30, fontWeight: 700, lineHeight: 1.15, color: HANJI.ink, fontVariantNumeric: "tabular-nums" }}>
                  {won(price)}
                </p>
              </div>
              {product === "report2027" && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`${SUMUK}/art-sunrise.webp`} alt="" width={480} height={480} style={{ display: "block", width: 104, height: "auto" }} />
              )}
            </div>

            <div style={{ ...HANJI_BOX, padding: "16px 16px 14px" }}>
              {/* 칸 이름은 "받는 것" 이 아니라 무엇이 열리는지로 — 사용자: "받는 것 이런 말투로 하니까 이상해" (2026-12-24) */}
              <p style={{ ...hanjiFieldLabel(), margin: "0 0 6px" }}>{p.parts ? "열리는 풀이" : "담긴 내용"}</p>
              {/* 편 수와 편 이름을 적는다. 편 표가 없는 상품(새해 운세)만 한 줄 설명과 잠긴 제목을 쓴다 */}
              {p.parts ? (
                <HanjiRows nameWidth={104} items={p.parts.map(t => ({ key: t.name, name: t.name, desc: t.desc }))} />
              ) : (
                <>
                  <p style={{ ...HANJI_TYPE.desc, margin: 0 }}>{p.gets}</p>
                  {lockedTitles.length > 0 && (
                    <div style={{ marginTop: 8 }}>
                      <HanjiRows items={lockedTitles.map((t, i) => ({ key: `${t.label}-${i}`, name: t.label, desc: t.title }))} />
                    </div>
                  )}
                </>
              )}
              {/* "AI가 써요" 와 "다른 기기에서도 다시 열려요" 두 줄은 뺐다 (2026-12-28 사용자). subjectNote 가 null 이면 이 줄도 없다 */}
              {subjectNote !== null && (
                <HanjiNote style={{ marginTop: 8 }}>
                  {subjectNote ?? (reading === "compat" ? "내 생일로 한 번 사면 누구와의 궁합이든 계속 볼 수 있어요." : "이 생일로 계속 다시 볼 수 있어요.")}
                </HanjiNote>
              )}
              {/* 12월에 "올해" 편을 판다 — 해가 바뀌면 돈을 또 내는지부터 궁금해한다 (2026-12-24 사용자 비평) */}
              {p.yearNote && <HanjiNote style={{ marginTop: 4 }}>{p.yearNote}</HanjiNote>}
            </div>

            {/* 이 문구가 뜨는 경우는 전부 결제창이 열리기 전이다 — 돈은 나가지 않았다. 예전 문구 "돈이 나갔다면 자동으로 취소돼요" 는 없는 기능을 약속했다 (2026-12-27 플랜 5 W4) */}
            {stage === "failed" && (
              <div role="alert" style={{ display: "flex", flexDirection: "column", gap: 10, alignItems: "flex-start" }}>
                <p style={{ ...HANJI_TYPE.desc, margin: 0, color: HANJI.seal }}>{payFailCopy(failReason)}</p>
                {failReason === "login" && (
                  <button type="button" style={hanjiButton(false)}
                    onClick={() => { window.location.href = `/auth/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`; }}>
                    {PAY_COPY.loginAgain}
                  </button>
                )}
              </div>
            )}

            {/* 누가 어떻게 받는지 — 모르는 곳의 문자 결제 링크는 스미싱처럼 보인다 (2026-12-24 사용자 비평 두 편) */}
            <div>
              <p style={{ ...hanjiFieldLabel(), margin: "0 0 4px" }}>결제 방법</p>
              <div style={{ ...HANJI_TYPE.sub, lineHeight: 1.7 }}>
                <p style={{ margin: 0 }}>신용·체크카드와 간편결제로 낼 수 있어요.</p>
                <p style={{ margin: "2px 0 0" }}>결제대행사 <b style={{ color: HANJI.ink }}>페이앱(PayApp)</b> 결제창이 열리고, 쓸 수 있는 수단은 그 창에서 고를 수 있어요.</p>
                {/* 폰에서는 필요 없는 안내 — 넓은 화면에서만 */}
                <p className="max-lg:hidden" style={{ margin: "2px 0 0" }}>PC에서는 휴대폰 번호를 넣으면 페이앱이 보낸 문자로 결제 링크가 와요.</p>
              </div>
            </div>

            {/* 환불은 한곳에 — 버튼 위 "전액 돌려드려요" 와 아래 "환불 어려움" 이 갈라져 있었다 (2026-12-24 사용자 비평). 기준은 약관(saju/terms)과 같다 */}
            <div>
              <p style={{ ...hanjiFieldLabel(), margin: "0 0 4px" }}>환불</p>
              <div style={{ ...HANJI_TYPE.sub, lineHeight: 1.7 }}>
                <p style={{ margin: 0 }}>풀이가 안 나오거나 다른 생일로 나오는 것처럼 잘못 나왔으면, 연 뒤에도 전액 돌려드려요.</p>
                <p style={{ margin: "2px 0 0" }}>풀이를 열기 전이면 7일 안에 전액 돌려드려요.</p>
                <p style={{ margin: "2px 0 0" }}>그 밖에는 풀이를 연 뒤 환불이 어려워요. 받자마자 다 읽을 수 있는 디지털 콘텐츠라서 그래요.</p>
                <p style={{ margin: "2px 0 0" }}>환불과 문의는 <b style={{ color: HANJI.ink }}>{businessInfo().find(r => r.label === "문의")?.value}</b> 로 보내 주세요.</p>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <p style={legal}>
                사주 풀이는 나를 돌아보는 참고용 해석이에요. 앞일을 정해서 말해 주지 않고, 건강·법률·투자 결정을 대신하지 않아요.
              </p>
              <p style={legal}>
                만 19세 미만은 보호자 동의 없이 결제하면 취소될 수 있어요.
              </p>
              <p style={legal}>
                결제하면 <Link href="/saju/terms" style={legalLink}>이용약관·환불 규정</Link>과{" "}
                <Link href="/saju/terms#privacy" style={legalLink}>개인정보 처리방침</Link>에 동의하게 돼요. 카드 정보는 결제대행사가 처리하고 저희는 저장하지 않아요.
              </p>
            </div>

            <BusinessFooter />
          </>
        )}
      </div>
      {stage !== "ask" && (
        <div style={{ flex: "none", boxSizing: "border-box", borderTop: `1px solid ${HANJI.rule}`,
          padding: "12px 22px calc(14px + env(safe-area-inset-bottom))", display: "flex", flexDirection: "column", gap: 8 }}>
          <button type="button" onClick={pay} disabled={stage === "paying"}
            style={{ ...hanjiButton("pay"), ...WIDE_BUTTON, minHeight: 56, cursor: stage === "paying" ? "default" : "pointer", opacity: stage === "paying" ? 0.6 : 1 }}>
            {stage === "paying" ? "잠시만 기다려 주세요" : `${won(price)} 결제하기`}
          </button>
          <p style={{ ...HANJI_TYPE.tail, margin: 0, textAlign: "center" }}>한 번만 결제해요. 정기 결제가 아니에요.</p>
        </div>
      )}
      </div>
    </div>
  );
}

/** 사업자 정보 — 이름–값 줄. 결제 창 맨 아래와 약관 화면이 같이 쓴다 */
export function BusinessFooter() {
  const rows = businessInfo();
  return (
    <div style={{ ...HANJI_TYPE.tail, lineHeight: 1.65 }}>
      {/* "사업자등록을 준비하고 있어요" 한 줄은 뺐다 — 두 비평자가 결제 직전에 여기서 멈췄다 (2026-12-24 사용자: "고쳐").
          등록 전에는 문의 메일만 낸다. 등록하면 환경변수로 상호·번호가 채워진다 */}
      {rows.length > 0 && (
        <dl style={{ margin: 0, display: "grid", gridTemplateColumns: "auto minmax(0, 1fr)", columnGap: 14, rowGap: 3 }}>
          {rows.map(r => (
            <div key={r.label} style={{ display: "contents" }}>
              <dt style={{ color: HANJI.ink2 }}>{r.label}</dt>
              <dd style={{ margin: 0, wordBreak: "keep-all" }}>{r.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

/** 2027 페이지 — 2027 새해 운세로 보내는 한 줄 */
export function NewYearOffer() {
  const pw = usePaywall();
  const hanji = useContext(HanjiCtx);
  const logged = useRef(false);
  useEffect(() => {
    if (!pw.on || logged.current) return;
    logged.current = true;
    track("saju_lock_view", ev(pw, "report2027", { reading: "page", place: "2027" }));
  }, [pw]);
  if (!pw.on) return null;
  const price = priceOf("report2027");
  return (
    // 한지 화면 안이면 그 종이 위에 그대로, 아직 옮기지 않은 화면 사이에 끼면 한지 띠 한 장을 스스로 깐다
    <div data-theme="light" style={hanji ? undefined : { ...HANJI_VARS, background: HANJI_PAPER, padding: "20px 16px 24px", display: "flex", justifyContent: "center" }}>
      <Link href="/saju/2027/report"
        onClick={() => track("saju_unlock_click", ev(pw, "report2027", { reading: "page", place: "2027" }))}
        style={{ width: "100%", maxWidth: hanji ? undefined : 520, boxSizing: "border-box", textDecoration: "none", color: HANJI.ink, padding: "8px 4px",
          borderTop: `3px double ${HANJI.ruleStrong}`, borderBottom: `3px double ${HANJI.ruleStrong}`,
          display: "grid", gridTemplateColumns: "auto minmax(0, 1fr)", alignItems: "center", gap: 14 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`${SUMUK}/art-sunrise.webp`} alt="" width={480} height={480} loading="lazy" style={{ display: "block", width: 84, height: "auto" }} />
        <span style={{ minWidth: 0 }}>
          <span style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <HanjiTag>{PRODUCTS.report2027.name}</HanjiTag>
            <HanjiPrice price={price} />
          </span>
          <span style={{ ...HANJI_TYPE.strong, display: "block", fontWeight: 700, marginTop: 6 }}>
            열두 달마다 일·돈·연애와 그 달에 할 일을 풀어 드려요
          </span>
          <span style={{ ...HANJI_TYPE.sub, display: "block", marginTop: 2 }}>내 열두 달 그래프는 무료로 먼저 볼 수 있어요</span>
        </span>
      </Link>
    </div>
  );
}
