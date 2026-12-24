"use client";

/**
 * 사주 단품 잠금 + 결제 화면 (2026-12-22).
 *
 * 결제 모드가 off(운영 기본)면 아무것도 바꾸지 않는다 — GatedSections 는 섹션을 그대로 그린다.
 * fake 모드면 앞부분만 보여 주고 나머지를 잠근 뒤, 결제 버튼을 누르면 아직 결제를 받지 않는다고
 * 솔직히 말하고 무료로 연다. 단계마다 site_events 에 기록해 어디서 멈추는지 본다.
 * 모드·가격·잠금 구간은 lib/saju/paywall 에 있다.
 */
import { useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { track } from "@/lib/analytics";
import {
  HANJI, HANJI_BOX, HANJI_NUMERAL, HANJI_PAPER, HANJI_TYPE, HANJI_VARS, SUMUK,
  HanjiNote, HanjiPrice, HanjiRows, HanjiTag, hanjiButton, hanjiChoice, hanjiFieldLabel, hanjiSheet,
} from "@/components/saju-hanji";
import { HanjiCtx } from "@/components/saju-hanji-panel";
import {
  PRODUCTS, lockPlan, objParticle, priceOf, won,
  type GatedReading, type ProductId, type SectionLike,
} from "@/lib/saju/paywall/catalog";
import { newOrderId, type PayRequest, type PayResult } from "@/lib/saju/paywall/adapter";

/** 결제 창·잠긴 편은 어느 화면에서 뜨든 한지 종이다 (docs/saju-hanji-spec.md §3 hanjiSheet). 값은 HANJI 하나 */
const WIDE_BUTTON: React.CSSProperties = { width: "100%", whiteSpace: "normal", wordBreak: "keep-all" };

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
    { label: "문의", value: v(process.env.NEXT_PUBLIC_BIZ_CONTACT) },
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

export function ev(_pw: PaywallState, product: ProductId, extra: Record<string, Primitive> = {}): Record<string, Primitive> {
  return { product, price: priceOf(product), ...extra };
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

  // 이 풀이를 여는 상품
  const offers = useMemo(() => {
    const seen = new Set<ProductId>();
    for (const p of plan) if (p) seen.add(p);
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
              onClick={() => open(plan[i]!, "row")} />
          </Fragment2>
        );
      })}
      {checkout && (
        <CheckoutSheet product={checkout} pw={pw} reading={reading}
          lockedTitles={lockedIdx.filter(i => plan[i] === checkout).map(i => ({ label: sections[i].label ?? "", title: sections[i].title }))}
          onClose={() => setCheckout(null)}
          onUnlocked={() => { add(checkout); setCheckout(null); }} />
      )}
    </>
  );
}

function Fragment2({ children }: { children: ReactNode }) { return <>{children}</>; }

/** 무료 구간이 끝나는 자리 — 테두리 없이 밝은 종이 한 장. 붉은색은 돈 내는 버튼에만 */
function UnlockBox({ reading, offers, lockedCount, lockedLabels, onPick }: {
  reading: GatedReading; offers: ProductId[]; pw: PaywallState; lockedCount: number; lockedLabels: string[]; onPick: (id: ProductId) => void;
}) {
  const main = offers[0];
  const rest = offers.slice(1);
  return (
    <div style={{ ...HANJI_BOX, padding: "26px 20px 22px", marginBottom: 14, textAlign: "center", display: "flex", flexDirection: "column", gap: 10 }}>
      <p style={{ ...HANJI_TYPE.sub, margin: 0 }}>여기까지가 무료 미리보기예요</p>
      <p style={{ ...HANJI_TYPE.title, margin: 0 }}>
        내 사주로 쓴 나머지 {lockedCount}편이 아래에 있어요
      </p>
      <p style={{ ...HANJI_TYPE.desc, margin: 0 }}>
        {/* 일부를 이미 열었으면 남은 것만 — 상품 설명(gets)을 그대로 쓰면 편 수가 어긋난다 */}
        {lockedLabels.length > 0 ? lockedLabels.join(" · ") : PRODUCTS[main].gets}
      </p>
      <button type="button" onClick={() => onPick(main)} style={{ ...hanjiButton("pay"), ...WIDE_BUTTON, marginTop: 8 }}>
        {PRODUCTS[main].name} 열기 · {won(priceOf(main))}
      </button>
      {rest.map(id => (
        <button key={id} type="button" onClick={() => onPick(id)} style={{ ...hanjiButton(false), ...WIDE_BUTTON }}>
          {PRODUCTS[id].name}만 열기 · {won(priceOf(id))}
        </button>
      ))}
      <HanjiNote>
        {reading === "compat" ? "이 두 사람 궁합으로" : "이 생일로"} 한 번 열면 계속 다시 볼 수 있어요.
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
      {/* 본문은 그리지 않고 자리만 보여 준다. 글은 아직 브라우저에 와 있다 — 실결제 전에 서버에서 빼야 한다 */}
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

function alreadyAsked(product: ProductId): boolean {
  try { return (window.localStorage.getItem(ASKED_KEY) ?? "").split(",").includes(product); } catch { return true; }
}
function markAsked(product: ProductId) {
  try {
    const cur = (window.localStorage.getItem(ASKED_KEY) ?? "").split(",").filter(Boolean);
    if (!cur.includes(product)) window.localStorage.setItem(ASKED_KEY, [...cur, product].join(","));
  } catch { /* ignore */ }
}

type Stage = "checkout" | "paying" | "failed" | "ask";

export function CheckoutSheet({ product, pw, reading, lockedTitles, onClose, onUnlocked, payWith, subjectNote }: {
  product: ProductId; pw: PaywallState; reading: GatedReading | "page";
  lockedTitles: { label: string; title: string }[];
  onClose: () => void; onUnlocked: () => void;
  /** 실제 결제 — 상품 화면이 페이앱으로 넘긴다. 없으면 결제를 열 수 없다고 알린다 */
  payWith?: (req: PayRequest) => Promise<PayResult>;
  /** "이 생일로 계속 다시 볼 수 있어요" 자리 */
  subjectNote?: string;
}) {
  const p = PRODUCTS[product];
  const price = priceOf(product);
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
      if (res.kind === "paid") { track("saju_pay_success", ev(pw, product, { reading, via: "payapp" })); onUnlocked(); return; }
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

  const legal: React.CSSProperties = { ...HANJI_TYPE.tail, margin: 0, lineHeight: 1.65, wordBreak: "keep-all" };
  const legalLink: React.CSSProperties = { color: HANJI.ink2, textUnderlineOffset: 3 };

  return (
    <div role="dialog" aria-modal="true" aria-label={`${p.name} 결제`} data-theme="light"
      onClick={e => { if (e.target === e.currentTarget) close(); }}
      style={{ ...HANJI_VARS, position: "fixed", inset: 0, zIndex: 80, background: "rgba(20,17,14,0.55)",
        display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <div style={{ ...hanjiSheet(), width: "100%", maxWidth: 480, maxHeight: "92dvh", overflowY: "auto", boxSizing: "border-box",
        padding: "10px 22px calc(24px + env(safe-area-inset-bottom))", display: "flex", flexDirection: "column", gap: 18 }}>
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
                <HanjiNote style={{ marginTop: 6 }}>한 번만 결제해요. 정기 결제가 아니에요.</HanjiNote>
              </div>
              {product === "report2027" && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`${SUMUK}/art-sunrise.webp`} alt="" width={480} height={480} style={{ display: "block", width: 104, height: "auto" }} />
              )}
            </div>

            <div style={{ ...HANJI_BOX, padding: "16px 16px 14px" }}>
              <p style={{ ...hanjiFieldLabel(), margin: "0 0 6px" }}>받는 것</p>
              <p style={{ ...HANJI_TYPE.desc, margin: 0 }}>{p.gets}</p>
              {lockedTitles.length > 0 && (
                <div style={{ marginTop: 8 }}>
                  <HanjiRows items={lockedTitles.map((t, i) => ({ key: `${t.label}-${i}`, name: t.label, desc: t.title }))} />
                </div>
              )}
              <HanjiNote style={{ marginTop: 8 }}>
                {subjectNote ?? `${reading === "compat" ? "이 두 사람 궁합으로" : "이 생일로"} 계속 다시 볼 수 있어요.`}
              </HanjiNote>
            </div>

            {stage === "failed" && (
              <p role="alert" style={{ ...HANJI_TYPE.desc, margin: 0, color: HANJI.seal }}>
                결제가 끝나지 않았어요. 돈이 나갔다면 자동으로 취소돼요. 다시 시도해 주세요.
              </p>
            )}

            <button type="button" onClick={pay} disabled={stage === "paying"}
              style={{ ...hanjiButton("pay"), ...WIDE_BUTTON, minHeight: 56, cursor: stage === "paying" ? "default" : "pointer", opacity: stage === "paying" ? 0.6 : 1 }}>
              {stage === "paying" ? "잠시만 기다려 주세요" : `${won(price)} 결제하기`}
            </button>

            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <p style={legal}>
                풀이를 연 뒤에는 디지털 콘텐츠라 단순 변심 환불이 어려워요. 결제했는데 풀이가 안 나오거나 잘못 나오면 전액 돌려드려요.
              </p>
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
    </div>
  );
}

/** 사업자 정보 — 이름–값 줄. 결제 창 맨 아래와 약관 화면이 같이 쓴다 */
export function BusinessFooter() {
  const rows = businessInfo();
  return (
    <div style={{ ...HANJI_TYPE.tail, lineHeight: 1.65 }}>
      {!businessRegistered() && <p style={{ margin: rows.length ? "0 0 3px" : 0, color: HANJI.ink2 }}>사업자등록을 준비하고 있어요.</p>}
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
