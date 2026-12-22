"use client";

/**
 * 사주 단품 잠금 + 결제 화면 (2026-12-22).
 *
 * 결제 모드가 off(운영 기본)면 아무것도 바꾸지 않는다 — GatedSections 는 섹션을 그대로 그린다.
 * fake 모드면 앞부분만 보여 주고 나머지를 잠근 뒤, 결제 버튼을 누르면 아직 결제를 받지 않는다고
 * 솔직히 말하고 무료로 연다. 단계마다 site_events 에 기록해 어디서 멈추는지 본다.
 * 모드·가격·잠금 구간은 lib/saju/paywall 에 있다.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { track } from "@/lib/analytics";
import { INK, mix } from "@/lib/saju-ink";
import {
  PRODUCTS, lockPlan, objParticle, priceOf, variantFor, won,
  type GatedReading, type PriceVariant, type ProductId, type SectionLike,
} from "@/lib/saju/paywall/catalog";
import { abEnabled, clientMode, clientVariantOverride, type PaywallMode } from "@/lib/saju/paywall/mode";
import { adapterFor, newOrderId } from "@/lib/saju/paywall/adapter";

const SERIF = 'var(--font-noto-serif-kr), "Apple SD Gothic Neo", serif';
const SANS  = 'var(--font-sans), "Apple SD Gothic Neo", sans-serif';

/** 결제 화면·약관에 쓰는 사업자 정보 — 사업자등록 뒤 환경변수로 채운다. 비어 있으면 "준비 중" */
export function businessInfo(): { label: string; value: string }[] {
  // NEXT_PUBLIC_ 값은 이렇게 하나씩 적어야 빌드 때 브라우저 번들에 들어간다
  const v = (x: string | undefined) => (x ?? "").trim() || "준비 중";
  return [
    { label: "상호", value: v(process.env.NEXT_PUBLIC_BIZ_NAME) },
    { label: "대표자", value: v(process.env.NEXT_PUBLIC_BIZ_OWNER) },
    { label: "사업자등록번호", value: v(process.env.NEXT_PUBLIC_BIZ_REG_NO) },
    { label: "통신판매업 신고", value: v(process.env.NEXT_PUBLIC_BIZ_MAILORDER_NO) },
    { label: "주소", value: v(process.env.NEXT_PUBLIC_BIZ_ADDRESS) },
    { label: "문의", value: v(process.env.NEXT_PUBLIC_BIZ_CONTACT) },
  ];
}

// ── 모드·변형 ──

export interface PaywallState {
  mode: PaywallMode;
  on: boolean;
  forced: boolean;
  variant: PriceVariant;
}

/** 처음 그릴 때는 off 로 두고(서버와 같은 화면) 브라우저에서 모드를 읽는다 */
export function usePaywall(): PaywallState {
  const [st, setSt] = useState<PaywallState>({ mode: "off", on: false, forced: false, variant: "base" });
  useEffect(() => {
    let store: Storage | null = null;
    try { store = window.sessionStorage; } catch { /* 사생활 모드 */ }
    const { mode, forced } = clientMode(window.location.search, store);
    let vid: string | null = null;
    try { vid = window.localStorage.getItem("mn_vid"); } catch { /* ignore */ }
    const forcedVariant = clientVariantOverride(window.location.search);
    const variant = forcedVariant ?? variantFor(vid, abEnabled());
    setSt({ mode, on: mode !== "off", forced: forced || !!forcedVariant, variant });
  }, []);
  return st;
}

/**
 * 2027 정밀 풀이만 따로 여는 문 (2026-12-22, 사용자 결정 "켜").
 * 사이트 전체 결제 모드(NEXT_PUBLIC_SAJU_PAYWALL)가 off 여도 이 상품만 fake 로 보여 준다 —
 * 결제 버튼을 누르면 "아직 돈은 받지 않아요" 라고 말하고 샘플로 보낸다. 다른 사주 풀이에는 잠금이 생기지 않는다.
 * 끄려면 NEXT_PUBLIC_REPORT2027_DOOR=off. 주소에 ?paywall=off 를 붙인 탭에서는 꺼진다.
 * 누른 수는 site_events 의 saju_lock_view / saju_unlock_click / saju_checkout_* (product=report2027, mode=fake) 로 센다.
 */
export function useReport2027Paywall(): PaywallState {
  const pw = usePaywall();
  const doorOn = (process.env.NEXT_PUBLIC_REPORT2027_DOOR ?? "").trim() !== "off";
  if (doorOn && pw.mode === "off" && !pw.forced) return { ...pw, mode: "fake", on: true };
  return pw;
}

// ── 이 기기에서 연 상품 ──

const OWNED_KEY = "saju:owned:v1";

function readOwned(): string[] {
  try {
    const raw = window.localStorage.getItem(OWNED_KEY);
    const arr = raw ? JSON.parse(raw) as unknown : [];
    return Array.isArray(arr) ? arr.filter((x): x is string => typeof x === "string").slice(-200) : [];
  } catch { return []; }
}

/** subject = 누구의 풀이인지(생일 등). 같은 상품이라도 다른 사람 생일이면 다시 잠긴다. */
export function useOwned(subject: string): { owned: Set<ProductId>; add: (p: ProductId) => void } {
  const [list, setList] = useState<string[]>([]);
  useEffect(() => { setList(readOwned()); }, []);
  const owned = useMemo(() => {
    const s = new Set<ProductId>();
    for (const k of list) {
      const [p, subj] = k.split("|");
      if (subj === subject && p in PRODUCTS) s.add(p as ProductId);
    }
    return s;
  }, [list, subject]);
  const add = useCallback((p: ProductId) => {
    const next = [...readOwned().filter(k => k !== `${p}|${subject}`), `${p}|${subject}`];
    try { window.localStorage.setItem(OWNED_KEY, JSON.stringify(next.slice(-200))); } catch { /* ignore */ }
    setList(next);
  }, [subject]);
  return { owned, add };
}

// ── 기록 ──

type Primitive = string | number | boolean;

export function ev(pw: PaywallState, product: ProductId, extra: Record<string, Primitive> = {}): Record<string, Primitive> {
  return {
    product,
    price: priceOf(product, pw.variant),
    variant: pw.variant,
    mode: pw.mode,
    ...(pw.forced ? { forced: true } : {}),
    ...extra,
  };
}

// ── 잠긴 섹션 + 결제 화면 ──

interface GatedProps<S extends SectionLike & { title: string }> {
  reading: GatedReading;
  sections: S[];
  /** 누구의 풀이인지 — 생일 문자열 등. 기록에는 남기지 않는다 */
  subject: string;
  renderOpen: (s: S, i: number) => ReactNode;
  /** 잠긴 섹션 번호를 보여 줄지 (궁합 카드는 번호가 없다) */
  numbered?: boolean;
  /** false 면 결제 모드여도 잠그지 않는다 — 친구가 공유한 남의 풀이 등 */
  enabled?: boolean;
}

export function GatedSections<S extends SectionLike & { title: string }>({ reading, sections, subject, renderOpen, numbered = true, enabled = true }: GatedProps<S>) {
  const pw0 = usePaywall();
  const pw = enabled ? pw0 : { ...pw0, on: false };
  const { owned, add } = useOwned(subject);
  const plan = useMemo(() => pw.on ? lockPlan(reading, sections, owned) : sections.map(() => null), [pw.on, reading, sections, owned]);
  const lockedIdx = plan.map((p, i) => p ? i : -1).filter(i => i >= 0);
  const [checkout, setCheckout] = useState<ProductId | null>(null);

  // 이 풀이에서 내세울 상품들: 통째로 여는 것 먼저, 일부만 여는 것(신년운세) 다음
  const offers = useMemo(() => {
    const seen = new Set<ProductId>();
    for (const p of plan) if (p) for (const id of p) seen.add(id);
    return [...seen];
  }, [plan]);

  // 잠금을 본 기록은 내세운 상품마다 한 번 (신년운세처럼 일부만 여는 상품도 깔때기 맨 위가 있어야 한다)
  const seenRef = useRef<string | null>(null);
  useEffect(() => {
    if (!pw.on || lockedIdx.length === 0 || offers.length === 0 || seenRef.current === subject) return;
    seenRef.current = subject;
    for (const id of offers) track("saju_lock_view", ev(pw, id, { reading, locked: lockedIdx.length }));
  }, [pw, lockedIdx.length, offers, reading, subject]);

  if (!pw.on || lockedIdx.length === 0) return <>{sections.map((s, i) => <Fragment2 key={i}>{renderOpen(s, i)}</Fragment2>)}</>;

  const firstLocked = lockedIdx[0];
  const open = (id: ProductId, place: string) => {
    track("saju_unlock_click", ev(pw, id, { reading, place }));
    setCheckout(id);
  };

  return (
    <>
      {sections.map((s, i) => {
        if (!plan[i]) return <Fragment2 key={i}>{renderOpen(s, i)}</Fragment2>;
        return (
          <Fragment2 key={i}>
            {i === firstLocked && (
              <UnlockBox reading={reading} offers={offers} pw={pw}
                lockedLabels={lockedIdx.map(k => sections[k].label ?? "").filter(Boolean)}
                lockedCount={lockedIdx.length} onPick={id => open(id, "box")} />
            )}
            <LockedRow section={s} index={i} numbered={numbered}
              onClick={() => open(plan[i]![0], "row")} />
          </Fragment2>
        );
      })}
      {checkout && (
        <CheckoutSheet product={checkout} pw={pw} reading={reading}
          lockedTitles={lockedIdx.filter(i => plan[i]!.includes(checkout)).map(i => ({ label: sections[i].label ?? "", title: sections[i].title }))}
          onClose={() => setCheckout(null)}
          onUnlocked={() => { add(checkout); setCheckout(null); }} />
      )}
    </>
  );
}

function Fragment2({ children }: { children: ReactNode }) { return <>{children}</>; }

function UnlockBox({ reading, offers, pw, lockedCount, lockedLabels, onPick }: {
  reading: GatedReading; offers: ProductId[]; pw: PaywallState; lockedCount: number; lockedLabels: string[]; onPick: (id: ProductId) => void;
}) {
  const main = offers[0];
  const rest = offers.slice(1);
  return (
    <div style={{ padding: "22px 18px", borderRadius: 12, background: "var(--sj-bg-raise)",
      border: `1px solid ${mix(INK.gold, 0x55)}`, textAlign: "center", display: "flex", flexDirection: "column", gap: 10 }}>
      <p style={{ margin: 0, fontFamily: SANS, fontSize: 13, fontWeight: 700, color: INK.gold }}>
        여기까지가 무료 미리보기예요
      </p>
      <p style={{ margin: 0, fontFamily: SERIF, fontSize: 19, fontWeight: 700, color: INK.ink, lineHeight: 1.45, wordBreak: "keep-all" }}>
        내 사주로 쓴 나머지 {lockedCount}편이 아래에 있어요
      </p>
      <p style={{ margin: 0, fontFamily: SANS, fontSize: 14, color: INK.ink70, lineHeight: 1.6, wordBreak: "keep-all" }}>
        {/* 일부를 이미 열었으면 남은 것만 — 상품 설명(gets)을 그대로 쓰면 편 수가 어긋난다 */}
        {lockedLabels.length > 0 ? lockedLabels.join("·") : PRODUCTS[main].gets}
      </p>
      <button type="button" onClick={() => onPick(main)}
        style={{ marginTop: 4, width: "100%", minHeight: 52, borderRadius: 10, border: "none", cursor: "pointer",
          background: INK.gold, color: INK.onGold, fontFamily: SANS, fontSize: 16.5, fontWeight: 700 }}>
        {PRODUCTS[main].name} 열기 · {won(priceOf(main, pw.variant))}
      </button>
      {rest.map(id => (
        <button key={id} type="button" onClick={() => onPick(id)}
          style={{ width: "100%", minHeight: 46, borderRadius: 10, border: `1px solid ${INK.cardLine}`, cursor: "pointer",
            background: "transparent", color: INK.ink, fontFamily: SANS, fontSize: 15 }}>
          {PRODUCTS[id].name}만 열기 · {won(priceOf(id, pw.variant))}
        </button>
      ))}
      <p style={{ margin: 0, fontFamily: SANS, fontSize: 12.5, color: INK.ink45, lineHeight: 1.6 }}>
        {reading === "compat" ? "이 두 사람 궁합" : "이 생일"}로 한 번 열면 계속 다시 볼 수 있어요
      </p>
    </div>
  );
}

function LockedRow({ section, index, numbered, onClick }: {
  section: SectionLike & { title: string }; index: number; numbered: boolean; onClick: () => void;
}) {
  return (
    <button type="button" id={`saju-sec-${index}`} onClick={onClick}
      style={{ width: "100%", textAlign: "left", cursor: "pointer", padding: "16px 18px", borderRadius: 12,
        border: `1px solid ${INK.cardLine}`, background: INK.card, display: "flex", flexDirection: "column", gap: 8 }}>
      <span style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "baseline" }}>
        <span style={{ fontFamily: SANS, fontSize: 12.5, fontWeight: 600, color: INK.ink45 }}>
          {numbered ? `${String(index + 1).padStart(2, "0")} ` : ""}{section.label ?? ""}
        </span>
        <span style={{ fontFamily: SANS, fontSize: 12.5, color: INK.ink45 }}>잠김</span>
      </span>
      <span style={{ fontFamily: SERIF, fontSize: 16.5, fontWeight: 600, color: INK.ink, lineHeight: 1.5, wordBreak: "keep-all" }}>
        {section.title}
      </span>
      {/* 본문은 그리지 않고 자리만 보여 준다. 글은 아직 브라우저에 와 있다 — 실결제 전에 서버에서 빼야 한다 */}
      <span aria-hidden style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 2 }}>
        {[100, 100, 64].map((w, k) => (
          <span key={k} style={{ display: "block", height: 10, borderRadius: 3, width: `${w}%`, background: mix(INK.ink, 0x1c) }} />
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

function alreadyAsked(product: ProductId): boolean {
  try { return (window.localStorage.getItem(ASKED_KEY) ?? "").split(",").includes(product); } catch { return true; }
}
function markAsked(product: ProductId) {
  try {
    const cur = (window.localStorage.getItem(ASKED_KEY) ?? "").split(",").filter(Boolean);
    if (!cur.includes(product)) window.localStorage.setItem(ASKED_KEY, [...cur, product].join(","));
  } catch { /* ignore */ }
}

type Stage = "checkout" | "paying" | "fake_done" | "failed" | "ask";

export function CheckoutSheet({ product, pw, reading, lockedTitles, onClose, onUnlocked, payWith, fakeDone, subjectNote }: {
  product: ProductId; pw: PaywallState; reading: GatedReading | "page";
  lockedTitles: { label: string; title: string }[];
  onClose: () => void; onUnlocked: () => void;
  /** 상품마다 다른 결제 경로 (예: 2027 정밀 풀이 → 페이앱). 없으면 모드에 맞는 기본 어댑터 */
  payWith?: (req: { product: ProductId; name: string; amount: number; orderId: string }) => Promise<import("@/lib/saju/paywall/adapter").PayResult>;
  /** fake door 뒤 문구 — 생성에 AI 가 드는 상품은 무료로 열지 않고 샘플을 보여 준다 */
  fakeDone?: { title: string; body: string; button: string };
  /** "이 생일로 계속 다시 볼 수 있어요" 자리 */
  subjectNote?: string;
}) {
  const p = PRODUCTS[product];
  const price = priceOf(product, pw.variant);
  const [stage, setStage] = useState<Stage>("checkout");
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
    // 무료로 열어 준다고 말한 뒤에는 어떻게 닫아도 연다
    if (stage === "fake_done") { onUnlocked(); return; }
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
    const adapter = payWith ? { id: "custom", pay: payWith } : adapterFor(pw.mode);
    try {
      const res = await adapter.pay({ product, name: p.name, amount: price, orderId: newOrderId(product) });
      if (res.kind === "fake") { setStage("fake_done"); return; }
      if (res.kind === "paid") { track("saju_pay_success", ev(pw, product, { reading, via: adapter.id })); onUnlocked(); return; }
      if (res.kind === "cancelled") { track("saju_pay_fail", ev(pw, product, { reading, reason: "cancelled" })); setStage("checkout"); clicked.current = false; return; }
      track("saju_pay_fail", ev(pw, product, { reading, reason: res.reason }));
      clicked.current = false;
      setStage("failed");
    } catch {
      track("saju_pay_fail", ev(pw, product, { reading, reason: "error" }));
      clicked.current = false;
      setStage("failed");
    }
  };

  const answer = (key: string) => {
    track("saju_exit_reason", ev(pw, product, { reading, reason: key }));
    markAsked(product);
    onClose();
  };

  return (
    <div role="dialog" aria-modal="true" aria-label={`${p.name} 결제`}
      onClick={e => { if (e.target === e.currentTarget) close(); }}
      style={{ position: "fixed", inset: 0, zIndex: 80, background: mix("#000", 0x88),
        display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <div style={{ width: "100%", maxWidth: 480, maxHeight: "92dvh", overflowY: "auto", background: INK.bg,
        borderRadius: "18px 18px 0 0", padding: "20px 20px calc(20px + env(safe-area-inset-bottom))",
        display: "flex", flexDirection: "column", gap: 16, color: INK.ink }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontFamily: SANS, fontSize: 13, fontWeight: 600, color: INK.ink45 }}>
            {stage === "ask" ? "하나만 물어볼게요" : "결제"}
          </span>
          <button type="button" onClick={close} aria-label="닫기"
            style={{ minWidth: 44, minHeight: 44, border: "none", background: "transparent", color: INK.ink70, fontSize: 22, cursor: "pointer" }}>
            ×
          </button>
        </div>

        {stage === "ask" ? (
          <>
            <p style={{ margin: 0, fontFamily: SERIF, fontSize: 19, fontWeight: 700, lineHeight: 1.45, wordBreak: "keep-all" }}>
              {p.name}{objParticle(p.name)} 안 여신 이유가 뭐예요?
            </p>
            <p style={{ margin: 0, fontFamily: SANS, fontSize: 14, color: INK.ink70, lineHeight: 1.6 }}>
              한 번 누르면 끝나요. 다음 가격과 미리보기를 정하는 데만 써요.
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              {EXIT_REASONS.map(r => (
                <button key={r.key} type="button" onClick={() => answer(r.key)}
                  style={{ minHeight: 52, borderRadius: 10, border: `1px solid ${INK.cardLine}`, background: INK.card,
                    color: INK.ink, fontFamily: SANS, fontSize: 15, cursor: "pointer", padding: "0 10px", wordBreak: "keep-all" }}>
                  {r.text}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => { markAsked(product); onClose(); }}
              style={{ minHeight: 44, border: "none", background: "transparent", color: INK.ink45, fontFamily: SANS, fontSize: 14, cursor: "pointer" }}>
              그냥 닫기
            </button>
          </>
        ) : stage === "fake_done" ? (
          <>
            <p style={{ margin: 0, fontFamily: SERIF, fontSize: 19, fontWeight: 700, lineHeight: 1.45, wordBreak: "keep-all" }}>
              {fakeDone?.title ?? "아직 결제는 받지 않고 있어요"}
            </p>
            <p style={{ margin: 0, fontFamily: SANS, fontSize: 15, color: INK.ink70, lineHeight: 1.65, wordBreak: "keep-all" }}>
              {fakeDone?.body ?? "눌러 주셔서 고마워요. 결제를 준비하는 중이라 돈은 나가지 않았어요. 이번 풀이는 무료로 열어 드릴게요."}
            </p>
            <button type="button" onClick={onUnlocked}
              style={{ width: "100%", minHeight: 52, borderRadius: 10, border: "none", cursor: "pointer",
                background: INK.gold, color: INK.onGold, fontFamily: SANS, fontSize: 16.5, fontWeight: 700 }}>
              {fakeDone?.button ?? "무료로 풀이 보기"}
            </button>
          </>
        ) : (
          <>
            <div>
              <p style={{ margin: 0, fontFamily: SERIF, fontSize: 20, fontWeight: 700, lineHeight: 1.4 }}>{p.name}</p>
              <p style={{ margin: "6px 0 0", fontFamily: SANS, fontSize: 30, fontWeight: 700, color: INK.gold, letterSpacing: -0.5 }}>
                {won(price)}
              </p>
              <p style={{ margin: "4px 0 0", fontFamily: SANS, fontSize: 13.5, color: INK.ink70 }}>
                한 번만 결제해요. 정기 결제가 아니에요.
              </p>
            </div>

            <div style={{ borderTop: `1px solid ${INK.hair}`, paddingTop: 14 }}>
              <p style={{ margin: "0 0 8px", fontFamily: SANS, fontSize: 13, fontWeight: 700, color: INK.ink45 }}>받는 것</p>
              <p style={{ margin: "0 0 10px", fontFamily: SANS, fontSize: 15, lineHeight: 1.6, wordBreak: "keep-all" }}>{p.gets}</p>
              {lockedTitles.length > 0 && (
                <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 6 }}>
                  {lockedTitles.map((t, i) => (
                    <li key={i} style={{ display: "flex", gap: 10, fontFamily: SANS, fontSize: 14, lineHeight: 1.5 }}>
                      <span style={{ flex: "0 0 68px", color: INK.ink45 }}>{t.label}</span>
                      <span style={{ flex: 1, color: INK.ink70, wordBreak: "keep-all" }}>{t.title}</span>
                    </li>
                  ))}
                </ul>
              )}
              <p style={{ margin: "10px 0 0", fontFamily: SANS, fontSize: 13.5, color: INK.ink70, lineHeight: 1.6 }}>
                {subjectNote ?? `${reading === "compat" ? "이 두 사람 궁합" : "이 생일"}로 계속 다시 볼 수 있어요.`}
              </p>
            </div>

            {stage === "failed" && (
              <p role="alert" style={{ margin: 0, fontFamily: SANS, fontSize: 14, color: "#c0453a", lineHeight: 1.6 }}>
                결제가 끝나지 않았어요. 돈이 나갔다면 자동으로 취소돼요. 다시 시도해 주세요.
              </p>
            )}

            <button type="button" onClick={pay} disabled={stage === "paying"}
              style={{ width: "100%", minHeight: 54, borderRadius: 10, border: "none", cursor: stage === "paying" ? "default" : "pointer",
                background: INK.gold, color: INK.onGold, fontFamily: SANS, fontSize: 17, fontWeight: 700, opacity: stage === "paying" ? 0.6 : 1 }}>
              {stage === "paying" ? "잠시만요" : `${won(price)} 결제하기`}
            </button>

            <div style={{ display: "flex", flexDirection: "column", gap: 6, fontFamily: SANS, fontSize: 12.5, color: INK.ink45, lineHeight: 1.6, wordBreak: "keep-all" }}>
              <p style={{ margin: 0 }}>
                풀이를 연 뒤에는 디지털 콘텐츠라 단순 변심 환불이 어려워요. 결제했는데 풀이가 안 나오거나 잘못 나오면 전액 돌려드려요.
              </p>
              <p style={{ margin: 0 }}>
                사주 풀이는 나를 돌아보는 참고용 해석이에요. 앞일을 정해서 말해 주지 않고, 건강·법률·투자 결정을 대신하지 않아요.
              </p>
              <p style={{ margin: 0 }}>
                만 19세 미만은 보호자 동의 없이 결제하면 취소될 수 있어요.
              </p>
              <p style={{ margin: 0 }}>
                결제하면 <Link href="/saju/terms" style={{ color: INK.ink70 }}>이용약관·환불 규정</Link>과{" "}
                <Link href="/saju/terms#privacy" style={{ color: INK.ink70 }}>개인정보 처리방침</Link>에 동의하는 것으로 봐요. 카드 정보는 결제대행사가 처리하고 저희는 저장하지 않아요.
              </p>
            </div>

            <BusinessFooter />
          </>
        )}
      </div>
    </div>
  );
}

export function BusinessFooter() {
  return (
    <dl style={{ margin: 0, paddingTop: 12, borderTop: `1px solid ${INK.hair}`, display: "grid", gridTemplateColumns: "auto 1fr",
      columnGap: 12, rowGap: 2, fontFamily: SANS, fontSize: 11.5, color: INK.ink45, lineHeight: 1.6 }}>
      {businessInfo().map(r => (
        <div key={r.label} style={{ display: "contents" }}>
          <dt>{r.label}</dt>
          <dd style={{ margin: 0 }}>{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** 2027 페이지 — 결제 모드일 때만, 종합 풀이의 올해·내년(신년운세)으로 보내는 한 줄 */
export function NewYearOffer() {
  const pw = useReport2027Paywall();
  const logged = useRef(false);
  useEffect(() => {
    if (!pw.on || logged.current) return;
    logged.current = true;
    track("saju_lock_view", ev(pw, "report2027", { reading: "page", place: "2027" }));
  }, [pw]);
  if (!pw.on) return null;
  return (
    <div style={{ background: INK.bg, padding: "0 16px 24px", display: "flex", justifyContent: "center" }}>
      <Link href="/saju/2027/report"
        onClick={() => track("saju_unlock_click", ev(pw, "report2027", { reading: "page", place: "2027" }))}
        style={{ width: "100%", maxWidth: 520, textDecoration: "none", color: INK.ink, padding: "18px 18px", borderRadius: 12,
          border: `1px solid ${INK.cardLine}`, background: INK.card, display: "flex", flexDirection: "column", gap: 6 }}>
        <span style={{ fontFamily: SANS, fontSize: 13, fontWeight: 700, color: INK.gold }}>더 자세한 2027</span>
        <span style={{ fontFamily: SERIF, fontSize: 17, fontWeight: 700, lineHeight: 1.45, wordBreak: "keep-all" }}>
          열두 달마다 일·돈·연애와 그 달에 할 일, 2027 정밀 풀이 {won(priceOf("report2027", pw.variant))}
        </span>
        <span style={{ fontFamily: SANS, fontSize: 13.5, color: INK.ink70 }}>내 열두 달 그래프는 무료로 먼저 볼 수 있어요 ›</span>
      </Link>
    </div>
  );
}
