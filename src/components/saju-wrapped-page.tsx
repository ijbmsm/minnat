"use client";

/**
 * 2027 운세 카드 (무료) — 생일을 넣으면 카드 석 장이 나온다. 한지 디자인 (2026-12-24, docs/saju-hanji-spec.md).
 * 유료 상품 "2027 새해 운세"(/saju/2027/report)와 이름이 헷갈리지 않게 이 화면은 늘 "2027 운세 카드"라고 부른다.
 * 카드 그림 석 장은 서버가 굽는 그림(/api/saju/og)이라 예전 먹물 디자인 그대로다.
 */
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { track } from "@/lib/analytics";
import { BirthDateInput } from "./saju-birth-input";
import { GoldButton } from "./saju-compat-ui";
import { InviteShareActions } from "./saju-invite-share";
import { NewYearOffer } from "./saju-paywall";
import { HanjiCtx } from "./saju-hanji-panel";
import {
  HANJI, HANJI_TYPE, SUMUK, HanjiAction, HanjiChapter, HanjiDivider, HanjiLead, HanjiNote, HanjiPage, HanjiPrice, HanjiRows,
  hanjiChoice, hanjiField, hanjiFieldLabel,
} from "./saju-hanji";
import {
  parseWrappedCode, wrappedLines, wrappedOgPath, wrappedPagePath, WRAPPED_DOMAIN_LABEL, WRAPPED_DOMAIN_ORDER, WRAPPED_DOMAIN_TONE, WRAPPED_MINE_KEY,
} from "@/lib/saju/wrapped";
import type { WrappedResponse } from "@/app/api/saju/wrapped/route";
import { REMEMBER_KEY, parseRemembered, type RememberedBirth } from "@/lib/saju/remember";
import { SIJIN, SijinChart, sijinTime, sijinValueOf } from "./saju-sijin";

/** hour: 시진 표에서 고른 값 ("시:분" | "x" 모름 | "" 안 고름) */
interface Form { year: string; month: string; day: string; hour: string; sex: "male" | "female" | "" }
const EMPTY: Form = { year: "", month: "", day: "", hour: "", sex: "" };

const alert = { ...HANJI_TYPE.desc, margin: "10px 0 0", textAlign: "center", color: "var(--sj-el-fire)" } as const;

function BirthForm({ button, onDone }: { button: string; onDone: (code: string) => void }) {
  const [f, setF] = useState<Form>(EMPTY);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const y = parseInt(f.year, 10), m = parseInt(f.month, 10), d = parseInt(f.day, 10);
  const ready = !!y && !!m && !!d && f.sex !== "" && f.hour !== "";
  // 2026-12-24 엔진 일치 검사: 이 카드만 태어난 시간을 안 받아서 같은 사람이 새해 운세와 다른 점수를 봤다 (3,000명 중 39%).
  // 이제 시간을 받고, 기억해 둔 생일 그대로면 실제 시·분·지역·자시 규칙으로 계산한다. 손대면 지운다
  const exact = useRef<RememberedBirth | null>(null);
  useEffect(() => {
    try {
      const r = parseRemembered(window.localStorage.getItem(REMEMBER_KEY));
      if (r) {
        setF({ year: String(r.year), month: String(r.month), day: String(r.day), hour: r.hour === null ? "x" : sijinValueOf(r.hour, r.minute ?? 0), sex: r.sex });
        exact.current = r;
      }
    } catch { /* ignore */ }
  }, []);
  const pickedSi = f.hour === "" || f.hour === "x" ? null : SIJIN.findIndex(z => `${z.h}:${z.m}` === f.hour);

  async function submit() {
    setTried(true);
    if (!ready || busy) return;
    setBusy(true); setErr(null);
    try {
      const e = exact.current;
      const t = sijinTime(f.hour);
      const person = e
        ? { year: y, month: m, day: d, hour: e.hour, minute: e.hour === null ? 0 : (e.minute ?? 0), sex: f.sex, longitudeE: e.longitudeE, dayBoundaryRule: e.dayBoundaryRule }
        : { year: y, month: m, day: d, hour: t.hour, minute: t.minute, sex: f.sex, longitudeE: 127.0, dayBoundaryRule: "midnight" };
      const res = await fetch("/api/saju/wrapped", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ person }) });
      const data = await res.json() as WrappedResponse & { error?: string };
      if (!res.ok || !data.code) { setErr(data.error ?? "다시 해 주세요."); return; }
      track("saju_wrapped_make", { via: "form" });
      onDone(data.code);
    } catch { setErr("인터넷 연결이 잠깐 끊겼어요. 다시 눌러 주세요."); }
    finally { setBusy(false); }
  }

  return (
    <div style={{ maxWidth: 520 }}>
      <label htmlFor="w-birth" style={hanjiFieldLabel()}>생년월일</label>
      <BirthDateInput id="w-birth" year={f.year} month={f.month} day={f.day} minYear={1900} forceShowError={tried}
        inputStyle={hanjiField()} onChange={p => { exact.current = null; setF(prev => ({ ...prev, ...p })); }} />
      <p id="w-time-label" style={{ ...hanjiFieldLabel(), margin: "22px 0 8px" }}>
        태어난 시간 <span style={{ fontWeight: 400, color: HANJI.ink3 }}>· 해당하는 때를 눌러 고르세요</span>
      </p>
      <SijinChart picked={pickedSi !== null && pickedSi >= 0 ? pickedSi : null} unknown={f.hour === "x"} labelledBy="w-time-label"
        onPick={(h, mi) => { exact.current = null; setF(prev => ({ ...prev, hour: `${h}:${mi}` })); }} onUnknown={() => { exact.current = null; setF(prev => ({ ...prev, hour: "x" })); }} />
      <HanjiNote style={{ marginTop: 8 }}>시간을 넣으면 2027 새해 운세와 같은 점수가 나와요. 모르면 '모름' 칸을 눌러 주세요.</HanjiNote>
      <p style={{ ...hanjiFieldLabel(), margin: "22px 0 8px" }}>
        성별 <span style={{ fontWeight: 400, color: HANJI.ink3 }}>· 10년 운이 흐르는 방향을 정할 때 써요</span>
      </p>
      <div role="radiogroup" aria-label="성별" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        {([["female", "여자"], ["male", "남자"]] as const).map(([v, text]) => (
          <button key={v} type="button" role="radio" aria-checked={f.sex === v} onClick={() => setF({ ...f, sex: v })}
            style={{ ...hanjiChoice(f.sex === v), minHeight: 52, fontFamily: HANJI.serif, fontSize: 16 }}>{text}</button>
        ))}
      </div>
      <div style={{ marginTop: 22 }}>
        <GoldButton disabled={busy} onClick={submit}>{busy ? "계산하는 중이에요" : button}</GoldButton>
      </div>
      {tried && (f.hour === "" || f.sex === "") && <p role="alert" style={alert}>{f.hour === "" ? "태어난 시간을 골라 주세요. 모르면 '모름' 칸을 눌러 주세요." : "성별을 골라 주세요."}</p>}
      {err && <p role="alert" style={alert}>{err}</p>}
      <HanjiNote style={{ marginTop: 10, textAlign: "center" }}>로그인 없이 볼 수 있어요. 생일은 계산에만 쓰고 저장하지 않아요.</HanjiNote>
    </div>
  );
}

/** 편 하나 — 위에 붓 자국 */
function Part({ children }: { children: React.ReactNode }) {
  return <section style={{ marginTop: HANJI.sectionPad, minWidth: 0 }}><HanjiDivider />{children}</section>;
}

const KICKER = "丁未年 · 붉은 양의 해";

export function SajuWrappedPage({ code, children }: {
  code: string | null;
  /** 첫 화면에서 폼 아래에 이어 붙일 것 (2027 새해 운세 입구, 띠별 운세) — 같은 한지 기둥 안에 그린다 */
  children?: React.ReactNode;
}) {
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
    position: "absolute" as const, top: "42%", left: side === "left" ? -6 : undefined, right: side === "right" ? -6 : undefined, transform: "translateY(-50%)", width: 44, height: 44, borderRadius: 2,
    border: `1px solid ${HANJI.ink}`, background: HANJI.paperLight, color: HANJI.ink, fontFamily: HANJI.serif, fontSize: 22, lineHeight: 1, cursor: off ? "default" : "pointer",
    opacity: off ? 0.35 : 1, display: "flex", alignItems: "center", justifyContent: "center", paddingBottom: 3,
  });

  function open(c: string) {
    try { localStorage.setItem(WRAPPED_MINE_KEY, c); } catch { /* ignore */ }
    setMine(c);
    router.push(wrappedPagePath(c));
  }

  if (!w || !code) {
    return (
      <HanjiCtx.Provider value={true}>
        <HanjiPage title="2027 운세 카드" kicker={KICKER} sub="생일을 넣으면 2027년 키워드와 좋은 달, 일·돈·연애가 카드 석 장으로 나와요.">
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            {/* 2027 은 붉은 양의 해 — 불 색으로 물들인 양 */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${SUMUK}/tint/fire-sheep.webp`} alt="" width={560} height={560} style={{ display: "block", flex: "none", width: 104, height: 104 }} />
            <div style={{ minWidth: 0 }}>
              <h2 style={{ ...HANJI_TYPE.head, margin: 0, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>생일 넣기<HanjiPrice price={null} /></h2>
              <HanjiNote style={{ marginTop: 6 }}>태어난 날로 계산해서 태어난 시간은 몰라도 괜찮아요.</HanjiNote>
            </div>
          </div>
          <div style={{ marginTop: 22 }}>
            <BirthForm button="내 2027 운세 카드 보기" onDone={open} />
          </div>

          <Part>
            <HanjiChapter mark="三張" title="카드 석 장에 담기는 것" />
            <div style={{ marginTop: 14 }}>
              <HanjiRows nameWidth={64} items={[
                { name: "첫째 장", desc: "2027년 키워드 하나와 한 해 총운 점수가 나와요." },
                { name: "둘째 장", desc: "좋은 달 둘과 조심할 달 하나가 나와요." },
                { name: "셋째 장", desc: "일·돈·연애가 어떤 해인지, 어느 달이 가장 좋은지 나와요." },
              ]} />
            </div>
          </Part>

          {children}
        </HanjiPage>
      </HanjiCtx.Provider>
    );
  }

  const isMine = mine === code;
  const l = wrappedLines(w);
  const shareText = `내 2027 키워드는 '${l.keyword}'래. 너도 생일 넣어 봐`;

  return (
    <HanjiCtx.Provider value={true}>
      <HanjiPage title={isMine ? "내 2027 운세 카드" : "친구의 2027 운세 카드"} kicker={KICKER} sub={isMine
        ? (finePointer ? "양옆 버튼이나 키보드 화살표로 넘겨 보세요. 카드 아래 '저장'을 누르면 그림으로 받을 수 있어요." : "옆으로 넘겨 보세요. 카드를 길게 누르면 저장할 수 있어요.")
        : "친구가 보낸 카드예요. 생일만 넣으면 내 카드도 바로 나와요."}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
          <HanjiChapter mark="丁未" title={isMine ? "내 2027" : "친구의 2027"} />
          <HanjiPrice price={null} />
        </div>
        <HanjiLead sub={`${l.phrase}예요. 한 해 전체로는 ${l.toneWord}예요.`}>2027년 키워드, {l.keyword}</HanjiLead>

        <div style={{ position: "relative", marginTop: 24 }}>
          <div ref={scroller} role="region" aria-roledescription="carousel" aria-label="2027 운세 카드 석 장" tabIndex={0}
            onKeyDown={e => {
              if (e.key === "ArrowRight") { e.preventDefault(); go(active + 1); }
              else if (e.key === "ArrowLeft") { e.preventDefault(); go(active - 1); }
            }}
            onScroll={onScroll}
            onPointerDown={dragStart} onPointerMove={dragMove} onPointerUp={dragEnd} onPointerCancel={dragEnd}
            style={{ display: "flex", gap: 10, overflowX: "auto", scrollSnapType: dragging ? "none" : "x mandatory", scrollbarWidth: "none", margin: "0 -22px", padding: "0 22px 6px", outline: "none", cursor: finePointer ? (dragging ? "grabbing" : "grab") : undefined, userSelect: dragging ? "none" : undefined }}>
            {([1, 2, 3] as const).map(n => (
              <div key={n} data-card={n} style={{ flex: "0 0 min(82%, 360px)", scrollSnapAlign: "center", display: "flex", flexDirection: "column", alignItems: "stretch" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={wrappedOgPath(code, n, "story")} alt={n === 1 ? `2027 키워드 ${l.keyword}` : n === 2 ? `2027 좋은 달 ${l.bestLine}` : "2027 일·돈·연애"}
                  width={1080} height={1350} loading={n === 1 ? "eager" : "lazy"} draggable={false}
                  style={{ width: "100%", height: "auto", aspectRatio: "1080 / 1350", borderRadius: 2, background: HANJI.night, boxShadow: "0 10px 24px rgba(31,27,23,0.16)", pointerEvents: dragging ? "none" : undefined }} />
                {isMine && (
                  <a href={wrappedOgPath(code, n, "story")} download={`2027-${n}.png`} onClick={() => track("saju_wrapped_save", { n })}
                    style={{ ...HANJI_TYPE.sub, marginTop: 10, textAlign: "center", color: HANJI.ink2, textDecoration: "underline", textUnderlineOffset: 3 }}>
                    {n}번 카드 저장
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
        <div style={{ display: "flex", justifyContent: "center", gap: 2, marginTop: 6 }}>
          {[0, 1, 2].map(i => (
            <button key={i} type="button" aria-label={`${i + 1}번 카드`} aria-current={active === i} onClick={() => go(i)}
              style={{ width: 32, height: 28, border: "none", padding: 0, cursor: "pointer", background: "transparent", display: "grid", placeItems: "center" }}>
              <span aria-hidden style={{ display: "block", width: 24, height: active === i ? 3 : 1, background: active === i ? HANJI.ink : HANJI.ink4 }} />
            </button>
          ))}
        </div>

        {/* 카드에 그림으로만 있던 값을 글로도 적는다 — 전부 같은 계산값 (wrappedLines) */}
        <div style={{ marginTop: 20 }}>
          <HanjiRows nameWidth={76} items={[
            { name: "좋은 달", desc: l.bestLine },
            { name: "조심할 달", desc: l.worstLine },
            ...WRAPPED_DOMAIN_ORDER.map(d => ({
              name: WRAPPED_DOMAIN_LABEL[d],
              desc: `${WRAPPED_DOMAIN_TONE[w.domains[d].tone]} · 가장 좋은 달 ${w.domains[d].month}월`,
            })),
          ]} />
        </div>
        <HanjiAction>{l.monthsNote}</HanjiAction>

        {/* 결제 모드가 켜졌을 때만 보인다 — 카드 바로 아래가 "더 알고 싶다" 가 생기는 자리 (2026-12-22, 이전엔 첫 화면 폼 아래에만 있었다) */}
        {isMine && <div style={{ marginTop: 36 }}><NewYearOffer /></div>}

        {isMine ? (
          <Part>
            <HanjiChapter mark="共有" title="친구에게 보내기" />
            <HanjiNote style={{ margin: "10px 0 16px" }}>받은 친구는 내 카드를 보고, 생일을 넣어 자기 카드도 만들 수 있어요.</HanjiNote>
            <div style={{ maxWidth: 520 }}>
              <InviteShareActions path={wrappedPagePath(code)} hookLine={shareText} text={shareText} title="내 2027" place="wrapped" event="saju_wrapped_share" />
            </div>
            <HanjiNote style={{ marginTop: 16 }}>사주 계산으로 뽑은 재미용 카드예요.</HanjiNote>
          </Part>
        ) : (
          <Part>
            <h2 style={{ ...HANJI_TYPE.head, margin: 0, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>내 2027 운세 카드도 보기<HanjiPrice price={null} /></h2>
            <HanjiNote style={{ margin: "6px 0 20px" }}>태어난 날로 계산해서 태어난 시간은 몰라도 괜찮아요.</HanjiNote>
            <BirthForm button="내 카드 보기" onDone={open} />
          </Part>
        )}
      </HanjiPage>
    </HanjiCtx.Provider>
  );
}
