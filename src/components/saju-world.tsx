"use client";

/**
 * 세계 운세 (/saju/world) — 같은 생일을 다른 나라 방식으로, 그리고 다른 나라에서 태어났다면.
 * 계산은 전부 브라우저에서 끝난다 (seolgi.json + 사주 엔진 + world.ts). AI 를 부르지 않고 생일을 서버에 보내지 않는다.
 * 이 기기에 기억해 둔 생일(saju:birth:v1)이 있으면 폼을 채우고 바로 보여 준다.
 */
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { INK } from "@/lib/saju-ink";
import { track } from "@/lib/analytics";
import { canShareImageFile, shareImage } from "@/lib/share-image";
import { BirthDateInput } from "./saju-birth-input";
import { GoldButton, SANS, SERIF } from "./saju-compat-ui";
import { EL_VAR, AnimalIcon } from "./saju-visual";
import { buildSeolgiIndex, type SeolgiIndex, type SeolgiRow } from "@/lib/saju/seolgi-loader";
import { computeFourPillars, fromKST, type FourPillars } from "@/lib/saju/engine";
import { lunarToSolar } from "@/lib/saju/lunar";
import { loadRemembered } from "@/lib/saju/remember";
import { STEM_DATA, BRANCHES, type Branch } from "@/lib/saju/constants";
import { DAY_MASTER_PROFILE } from "@/lib/saju/interpret";
import {
  worldReading, zodiacByCountry, SIGNS, SIGN_LINE, signElement, RASHI, NAKSHATRA, NAKSHATRA_LINE,
  MAYA_SIGN, MAYA_SIGN_NATIVE, MAYA_LINE, LIFE_PATH_LINE, ANIMAL_LINE, type WorldReading, type ZodiacRow,
} from "@/lib/saju/world";
import { simulateWorldBirth, biggestTwist, WORLD_CITIES, type WorldMode, type WorldBirthResult, type WorldBirthRow, type PillarDiff } from "@/lib/saju/world-birth";
import { worldCode } from "@/lib/saju/world-card";

let seolgiCache: SeolgiIndex | null = null;
async function loadSeolgi(): Promise<SeolgiIndex> {
  if (seolgiCache) return seolgiCache;
  const res = await fetch("/seolgi.json");
  seolgiCache = buildSeolgiIndex((await res.json()) as SeolgiRow[]);
  return seolgiCache;
}

interface Form {
  year: string; month: string; day: string;
  calType: "solar" | "lunar"; isLeapMonth: boolean;
  time: string; unknownHour: boolean;
  sex: "" | "male" | "female";
}
const EMPTY: Form = { year: "", month: "", day: "", calType: "solar", isLeapMonth: false, time: "", unknownHour: false, sex: "" };

interface Birth {
  year: number; month: number; day: number; hour: number | null; minute: number;
  sex: "male" | "female"; longitudeE: number; dayBoundaryRule: "midnight" | "zi_hour";
}

interface Result {
  birth: Birth;
  fp: FourPillars;
  world: WorldReading;
  zodiac: ZodiacRow[];
}

const field = {
  width: "100%", boxSizing: "border-box" as const, border: `1px solid ${INK.cardLine}`, borderRadius: 10,
  background: INK.bg, outline: "none", color: INK.ink, fontFamily: SANS, fontSize: 17, padding: "13px 12px",
};
const card = { border: `1px solid ${INK.cardLine}`, borderRadius: 14, background: INK.card, padding: "18px 16px" };
const label = { display: "block", fontFamily: SANS, fontSize: 14, fontWeight: 700, color: INK.ink, margin: "0 0 8px" };

function toggle(active: boolean) {
  return {
    flex: 1, minHeight: 44, borderRadius: 10, cursor: "pointer", fontFamily: SANS, fontSize: 15, fontWeight: 700,
    border: `1px solid ${active ? INK.gold : INK.cardLine}`, background: active ? "rgb(var(--sj-gold-rgb) / 0.12)" : INK.bg,
    color: active ? INK.gold : INK.ink70,
  } as const;
}

const pad2 = (n: number) => String(n).padStart(2, "0");

/** 설날(양력) — korean-lunar-calendar 범위 밖이면 null */
function seollal(year: number): { month: number; day: number } | null {
  try { const s = lunarToSolar(year, 1, 1, false); return { month: s.month, day: s.day }; } catch { return null; }
}

function compute(index: SeolgiIndex, b: Birth): Result {
  const birthIn = fromKST(b.year, b.month, b.day, b.hour, b.minute, b.longitudeE, b.dayBoundaryRule);
  const fp = computeFourPillars(index, birthIn, b.sex);
  const world = worldReading({
    birthUTC: birthIn.birthUTC,
    civil: { year: b.year, month: b.month, day: b.day },
    timeKnown: b.hour !== null, lat: 37.57, lon: b.longitudeE,
  });
  const zodiac = zodiacByCountry({ year: b.year, month: b.month, day: b.day }, fp.trace.sajuYear, seollal(b.year));
  return { birth: b, fp, world, zodiac };
}

export function SajuWorld() {
  const [f, setF] = useState<Form>(EMPTY);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [res, setRes] = useState<Result | null>(null);
  // 결과가 있으면 폼은 접는다. '생일 바꾸기'·'시각 넣기'·'친구 생일도 넣어 보기'로 다시 연다
  const [editing, setEditing] = useState(false);

  // 이 기기에 기억해 둔 생일이 있으면 바로 보여 준다
  useEffect(() => {
    const r = loadRemembered();
    if (!r) return;
    setF({
      year: String(r.year), month: String(r.month), day: String(r.day), calType: "solar", isLeapMonth: false,
      time: r.hour === null ? "" : `${pad2(r.hour)}:${pad2(r.minute)}`, unknownHour: r.hour === null, sex: r.sex,
    });
    loadSeolgi().then(index => {
      const out = compute(index, { year: r.year, month: r.month, day: r.day, hour: r.hour, minute: r.minute, sex: r.sex, longitudeE: r.longitudeE, dayBoundaryRule: r.dayBoundaryRule });
      setRes(out);
      track("saju_world_view", { hour_known: r.hour !== null, prefill: true });
    }).catch(() => { /* 폼으로 다시 */ });
  }, []);

  const y = parseInt(f.year, 10), m = parseInt(f.month, 10), d = parseInt(f.day, 10);
  const timeOk = f.unknownHour || /^\d{2}:\d{2}$/.test(f.time);
  const ready = !!y && !!m && !!d && f.sex !== "" && timeOk;

  async function submit() {
    setTried(true);
    if (!ready || busy || f.sex === "") return;
    setBusy(true); setErr(null);
    try {
      let solar = { year: y, month: m, day: d };
      if (f.calType === "lunar") {
        try { solar = lunarToSolar(y, m, d, f.isLeapMonth); }
        catch { setErr("음력 날짜를 양력으로 바꾸지 못했어요. 날짜와 윤달 여부를 확인해 주세요."); return; }
      }
      const hour = f.unknownHour ? null : parseInt(f.time.slice(0, 2), 10);
      const minute = f.unknownHour ? 0 : parseInt(f.time.slice(3, 5), 10);
      const index = await loadSeolgi();
      setRes(compute(index, { ...solar, hour, minute, sex: f.sex, longitudeE: 127.0, dayBoundaryRule: "midnight" }));
      setEditing(false);
      track("saju_world_view", { hour_known: hour !== null, prefill: false });
      requestAnimationFrame(() => document.getElementById("world-result")?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch {
      setErr("이 날짜는 계산할 수 없어요. 1900년부터 2100년 사이로 넣어 주세요.");
    } finally { setBusy(false); }
  }

  function openForm(focusTime?: boolean) {
    setEditing(true);
    requestAnimationFrame(() => {
      document.getElementById("world-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
      if (focusTime) {
        setTried(false);
        setF(prev => ({ ...prev, unknownHour: false }));
        setTimeout(() => document.getElementById("world-time")?.focus(), 250);
      }
    });
  }

  function friend() {
    setF(EMPTY);
    setTried(false);
    setErr(null);
    openForm(false);
    track("saju_world_friend", {});
  }

  return (
    <div>
      {(!res || editing) && (
        <div id="world-form" style={{ scrollMarginTop: 72, marginBottom: res ? 28 : 0 }}>
        <div style={{ ...card, maxWidth: 560 }}>
          <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
            <button type="button" style={toggle(f.calType === "solar")} aria-pressed={f.calType === "solar"} onClick={() => setF({ ...f, calType: "solar", isLeapMonth: false })}>양력</button>
            <button type="button" style={toggle(f.calType === "lunar")} aria-pressed={f.calType === "lunar"} onClick={() => setF({ ...f, calType: "lunar" })}>음력</button>
          </div>
          <label htmlFor="world-birth" style={label}>생년월일 8자리</label>
          <BirthDateInput id="world-birth" year={f.year} month={f.month} day={f.day} calType={f.calType} isLeapMonth={f.isLeapMonth}
            minYear={1900} forceShowError={tried} nextId="world-time" inputStyle={field}
            onChange={p => setF(prev => ({ ...prev, ...p }))} />
          {f.calType === "lunar" && (
            <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10, fontFamily: SANS, fontSize: 14, color: INK.ink70 }}>
              <input type="checkbox" checked={f.isLeapMonth} onChange={e => setF({ ...f, isLeapMonth: e.target.checked })} /> 윤달
            </label>
          )}
          <label htmlFor="world-time" style={{ ...label, marginTop: 16 }}>태어난 시각</label>
          <input id="world-time" type="time" value={f.time} disabled={f.unknownHour}
            onChange={e => setF({ ...f, time: e.target.value })} style={{ ...field, opacity: f.unknownHour ? 0.5 : 1 }} />
          <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10, fontFamily: SANS, fontSize: 14, color: INK.ink70 }}>
            <input type="checkbox" checked={f.unknownHour} onChange={e => setF({ ...f, unknownHour: e.target.checked, time: e.target.checked ? "" : f.time })} />
            시간을 몰라요
          </label>
          {tried && !timeOk && (
            <p style={{ margin: "8px 0 0", fontFamily: SANS, fontSize: 13, color: "var(--sj-el-fire)" }}>시각을 넣거나 &lsquo;시간을 몰라요&rsquo;를 골라 주세요.</p>
          )}
          <div style={{ ...label, marginTop: 16 }}>성별</div>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" style={toggle(f.sex === "female")} aria-pressed={f.sex === "female"} onClick={() => setF({ ...f, sex: "female" })}>여</button>
            <button type="button" style={toggle(f.sex === "male")} aria-pressed={f.sex === "male"} onClick={() => setF({ ...f, sex: "male" })}>남</button>
          </div>
          {tried && f.sex === "" && (
            <p style={{ margin: "8px 0 0", fontFamily: SANS, fontSize: 13, color: "var(--sj-el-fire)" }}>성별을 골라 주세요.</p>
          )}
          <div style={{ marginTop: 18 }}>
            <GoldButton onClick={submit} disabled={busy}>{busy ? "계산하는 중…" : "나라마다 보기"}</GoldButton>
          </div>
          {err && <p role="alert" style={{ margin: "10px 0 0", fontFamily: SANS, fontSize: 14, color: "var(--sj-el-fire)" }}>{err}</p>}
          <p style={{ margin: "12px 0 0", fontFamily: SANS, fontSize: 12.5, color: INK.ink45, lineHeight: 1.6, wordBreak: "keep-all" }}>
            계산은 이 기기 안에서 끝나요. 생년월일을 서버에 보내거나 저장하지 않아요.
          </p>
        </div>
          {res && (
            <button type="button" onClick={() => setEditing(false)}
              style={{ marginTop: 10, background: "none", border: "none", padding: 0, cursor: "pointer", color: INK.ink70, fontFamily: SANS, fontSize: 14 }}>
              닫고 결과로 돌아가기
            </button>
          )}
        </div>
      )}

      {res && <WorldResult res={res} onEdit={openForm} onFriend={friend} />}
    </div>
  );
}

/* ── 결과 ──
 * 2026-12-22 1차: 방식마다 카드 한 장, 용어 설명은 '이게 뭐야?' 안에.
 * 2026-12-22 2차 (사용자 리뷰): "같은 것 → 다른 것 → 왜 다른지"가 보여야 한다.
 *   1) 맨 위에 실제 계산값으로만 쓴 요약 한 줄 + 생일 바꾸기
 *   2) 도시 비교를 위로 — 연·월·일·시 네 칸을 한국과 나란히, 바뀐 칸만 금색, 왜 바뀌는지 한 줄은 접지 않는다
 *   3) 방식 카드는 대표 1장 + 보조 5장, 카드마다 '어디서나 그대로 / 나라마다 바뀜'
 *   4) 끝은 친구 생일 → 공유 → 자주 묻는 질문
 * 문구 원칙: 시만 바뀌면 '말년·자녀 자리'까지만. 성격이 바뀐다는 말, 지어낸 통계, 근거 없는 '희귀' 같은 말은 쓰지 않는다.
 * 색: 포인트는 금색 하나, 오행 색은 사주 글자에만. 국기 이모지는 윈도우에서 깨져서 쓰지 않는다.
 */

// 작은 그림 — 사주 홈 도구 그림과 같은 남색 비단 + 금선
const NAVY = "#121522";
const GOLD_LINE = "#d8b46a";
const CREAM = "#f3ead6";

function Glyph({ children, size = 44 }: { children: React.ReactNode; size?: number }) {
  return (
    <span aria-hidden style={{
      width: size, height: size, flexShrink: 0, borderRadius: 10, display: "inline-flex", alignItems: "center", justifyContent: "center",
      background: `radial-gradient(120% 90% at 50% 0%, #1c2236 0%, ${NAVY} 70%)`, border: "1px solid rgba(216, 180, 106, 0.42)",
    }}>
      {children}
    </span>
  );
}

function SvgGlyph({ kind, size = 30 }: { kind: "west" | "india" | "maya"; size?: number }) {
  const st = { fill: "none", stroke: GOLD_LINE, strokeWidth: 1.6, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  return (
    <svg viewBox="0 0 40 40" width={size} height={size}>
      {kind === "west" && (<>
        <circle cx={20} cy={20} r={6.5} fill={GOLD_LINE} />
        {Array.from({ length: 8 }, (_, i) => {
          const a = (i * Math.PI) / 4, x1 = 20 + 10 * Math.cos(a), y1 = 20 + 10 * Math.sin(a), x2 = 20 + 15 * Math.cos(a), y2 = 20 + 15 * Math.sin(a);
          return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} {...st} />;
        })}
      </>)}
      {kind === "india" && (<>
        <path d="M24 8 A12 12 0 1 0 31 28 A9.5 9.5 0 1 1 24 8 Z" fill={GOLD_LINE} />
        <path d="M28 10 L29.2 13.6 L33 14 L30 16.3 L31 20 L28 17.8 L25 20 L26 16.3 L23 14 L26.8 13.6 Z" fill={CREAM} />
      </>)}
      {kind === "maya" && (<>
        <path d="M6 33 H34 M9 33 V28 H31 V33 M12 28 V23 H28 V28 M15 23 V18 H25 V23 M18 18 V13 H22 V18" {...st} />
        <path d="M20 13 V8" {...st} />
      </>)}
    </svg>
  );
}

function GlyphText({ children, size = 20, color = GOLD_LINE }: { children: React.ReactNode; size?: number; color?: string }) {
  return <span style={{ fontFamily: SERIF, fontSize: size, fontWeight: 600, color, lineHeight: 1 }}>{children}</span>;
}

/** 카드 오른쪽 위 표시 — 각 도시에서 같은 날 같은 시각에 태어난 경우 기준 */
interface Tag { changes: boolean | null; text: string }

function TagPill({ tag }: { tag: Tag }) {
  return (
    <span style={{
      flexShrink: 0, fontFamily: SANS, fontSize: 12, fontWeight: 600, whiteSpace: "nowrap", borderRadius: 999, padding: "3px 9px",
      color: tag.changes ? INK.gold : INK.ink45,
      border: `1px solid ${tag.changes ? "rgb(var(--sj-gold-rgb) / 0.45)" : INK.hair}`,
    }}>{tag.text}</span>
  );
}

/** 방식 하나 = 카드 한 장. lead 면 크게 */
function SysCard({ glyph, label: l, big, bigColor, line, what, tag, lead, wide, children }: {
  glyph: React.ReactNode; label: string; big: React.ReactNode; bigColor?: string; line: React.ReactNode;
  what: React.ReactNode; tag: Tag; lead?: boolean; wide: boolean; children?: React.ReactNode;
}) {
  const bigSize = lead ? (wide ? 32 : 26) : (wide ? 21 : 20);
  return (
    <div style={{ ...card, padding: lead ? (wide ? "22px 24px 14px" : "18px 16px 12px") : "16px 16px 10px", display: "flex", flexDirection: "column", minWidth: 0 }}>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
        {glyph}
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontFamily: SANS, fontSize: 13, color: INK.ink45, fontWeight: 600 }}>{l}</div>
          <div style={{ fontFamily: SERIF, fontSize: bigSize, fontWeight: 600, color: bigColor ?? INK.ink, lineHeight: 1.3, marginTop: 1 }}>{big}</div>
        </div>
        <TagPill tag={tag} />
      </div>
      <p style={{ margin: "10px 0 0", fontFamily: SANS, fontSize: lead ? 15.5 : 14, color: INK.ink, lineHeight: 1.6, wordBreak: "keep-all" }}>{line}</p>
      {children}
      <details style={{ marginTop: "auto", paddingTop: 8 }}>
        <summary style={{ cursor: "pointer", listStyle: "none", fontFamily: SANS, fontSize: 13, color: INK.gold, minHeight: 32, display: "flex", alignItems: "center" }}>
          이게 뭐예요? ›
        </summary>
        <div style={{ fontFamily: SANS, fontSize: 13.5, color: INK.ink70, lineHeight: 1.7, wordBreak: "keep-all", paddingBottom: 4 }}>{what}</div>
      </details>
    </div>
  );
}

const COUNTRY_KO: Record<ZodiacRow["country"], string> = { kr: "한국", cn: "중국", jp: "일본", vn: "베트남" };

function useWide() {
  const [w, setW] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width:760px)");
    const h = () => setW(mq.matches);
    h();
    mq.addEventListener("change", h);
    return () => mq.removeEventListener("change", h);
  }, []);
  return w;
}

const linkBtn = {
  background: "none", border: `1px solid ${INK.cardLine}`, borderRadius: 999, padding: "0 14px", minHeight: 40, cursor: "pointer",
  color: INK.ink, fontFamily: SANS, fontSize: 14, fontWeight: 600, whiteSpace: "nowrap" as const,
};

type SysKey = "saju" | "west" | "india" | "maya" | "num" | "zodiac";

/**
 * 대표 카드 고르기 — 이 사람에게 차이가 가장 큰 방식 (규칙, AI 없음).
 *   1) 나라마다 띠(해)가 갈리면 띠 (1~2월생). 이름만 다른 건(멧돼지·고양이) 치지 않는다
 *   2) 서양과 인도 별자리가 다르면 인도 별자리
 *   3) 별자리 경계라 나라·시각에 따라 갈리면 서양 별자리
 *   4) 아니면 한국 사주(일주)
 */
function pickLead(otherYear: number, vedicShift: boolean, westTag: Tag): SysKey {
  if (otherYear > 0) return "zodiac";
  if (vedicShift) return "india";
  if (westTag.changes !== false) return "west";
  return "saju";
}

const SAME: Tag = { changes: false, text: "어디서나 그대로" };
const VARIES: Tag = { changes: true, text: "나라마다 달라요" };

function WorldResult({ res, onEdit, onFriend }: { res: Result; onEdit: (focusTime?: boolean) => void; onFriend: () => void }) {
  const { fp, world, zodiac, birth } = res;
  const wide = useWide();
  const [mode, setMode] = useState<WorldMode>("instant");
  const [index, setIndex] = useState<SeolgiIndex | null>(seolgiCache);
  const [shareState, setShareState] = useState<string | null>(null);
  useEffect(() => { if (!index) loadSeolgi().then(setIndex).catch(() => {}); }, [index]);

  const hourKnown = birth.hour !== null;
  const input = useMemo(() => birth.hour === null ? null : ({
    year: birth.year, month: birth.month, day: birth.day, hour: birth.hour, minute: birth.minute,
    sex: birth.sex, longitudeE: birth.longitudeE, dayBoundaryRule: birth.dayBoundaryRule,
  }), [birth]);
  // 기본은 '같은 순간'(날짜가 갈려 일주까지 바뀌는 도시가 생김). '같은 날 같은 시각'은 토글로
  const clockSim = useMemo(() => (index && input ? simulateWorldBirth(index, input, "clock") : null), [index, input]);
  const sim = useMemo(() => (mode === "clock" ? clockSim : index && input ? simulateWorldBirth(index, input, "instant") : null), [mode, clockSim, index, input]);

  const dayEl = STEM_DATA[fp.day.stem].element;
  const krAnimal = zodiac[0].animal;
  const sunSign = world.western.sun.sign;
  const vedicSign = world.vedic.sun.sign;
  const vedicShift = vedicSign !== sunSign;
  const profile = DAY_MASTER_PROFILE[fp.day.stem];
  // 뜻이 갈리는 차이만 차이로 친다: 해가 달라 띠가 다른 경우, 베트남처럼 아예 다른 동물(고양이)로 보는 경우.
  // 일본 멧돼지·베트남 물소·염소처럼 같은 동물을 다르게 부르는 건 번역 차이라 띠 카드 안 작은 메모로만.
  const meaningful = (z: ZodiacRow) => z.branch !== zodiac[0].branch || ANIMAL_LINE[z.animal] !== ANIMAL_LINE[krAnimal];
  const otherYear = zodiac.slice(1).filter(meaningful);
  const nameOnly = zodiac.slice(1).filter(z => !meaningful(z) && z.animal !== krAnimal);

  // 카드의 '그대로 / 바뀜'은 지금 고른 계산 기준(sim)으로. 바뀌면 어느 도시에서 무엇으로 바뀌는지 카드에 한 줄로 보여 준다
  const sajuTag: Tag = !sim ? { changes: null, text: "시각을 넣으면 비교해요" } : sim.rows.some(r => r.changed.count > 0) ? VARIES : SAME;
  const westDiff = sim?.rows.find(r => r.sun.sign !== sunSign) ?? null;
  const indiaDiff = sim?.rows.find(r => r.vedicSun.sign !== vedicSign) ?? null;
  const westTag: Tag = sim
    ? (westDiff ? VARIES : SAME)
    : (world.western.sun.nearCusp ? { changes: null, text: "경계라 시각에 따라 갈려요" } : SAME);
  const indiaTag: Tag = sim
    ? (indiaDiff ? VARIES : SAME)
    : (world.vedic.sun.nearCusp ? { changes: null, text: "경계라 시각에 따라 갈려요" } : SAME);
  const zodiacTag: Tag = otherYear.length ? VARIES : SAME;
  const lead = pickLead(otherYear.length, vedicShift, westTag);

  async function share() {
    const w = res.world;
    const z = res.zodiac;
    const tw = sim ? biggestTwist(sim.rows) : null;
    const code = worldCode({
      stem: res.fp.day.stem, branch: res.fp.day.branch,
      sun: w.western.sun.sign, vedicSun: w.vedic.sun.sign,
      nakshatra: w.vedic.nakshatraNear ? null : w.vedic.nakshatra,
      mayaNumber: w.maya.number, mayaSign: w.maya.sign, lifePath: w.lifePath,
      kr: z[0].branch, cn: z[1].branch, jp: z[2].branch,
      twist: tw ? { city: WORLD_CITIES.indexOf(tw.city), stem: tw.fp.day.stem, branch: tw.fp.day.branch, count: tw.changed.count } : null,
      mode,
    });
    setShareState("카드 만드는 중…");
    const r = await shareImage(`/api/saju/og?variant=world&w=${code}&fmt=tall`, `나라마다-다른-나.png`, "나라마다 다른 나");
    setShareState(r === "saved" ? "사진으로 저장했어요" : r === "failed" ? "카드를 못 만들었어요. 잠시 뒤 다시 눌러 주세요." : null);
    if (r === "shared" || r === "saved") track("saju_world_share", { via: r, mode });
  }

  // ── 1) 요약 한 줄 — 실제 계산값으로만
  const changedN = sim ? sim.rows.filter(r => r.changed.count > 0).length : 0;
  let headline: React.ReactNode;
  let sub: React.ReactNode = null;
  if (sim) {
    headline = changedN === 0
      ? <>{sim.rows.length}곳 어디서 태어나도 여덟 글자 그대로예요</>
      : <>{sim.rows.length}곳 중 <span style={{ color: GOLD_LINE }}>{changedN}곳</span>에서 사주가 바뀌어요</>;
    sub = mode === "clock"
      ? <>15개 도시에서 똑같이 {birth.month}월 {birth.day}일 {koTime(birth.hour!, birth.minute)}에 태어난 경우예요.</>
      : <>한국에서 태어난 바로 그 순간, 다른 도시에서 태어난 경우예요.</>;
  } else if (!hourKnown) {
    // 뜻이 실제로 갈리는 차이에서만 고르고, 그래서 그 나라에선 어떻게 보는지 한 줄을 붙인다
    if (otherYear.length) {
      const groups = new Map<string, string[]>();
      for (const z of otherYear) groups.set(z.animal, [...(groups.get(z.animal) ?? []), COUNTRY_KO[z.country]]);
      const others = [...groups.entries()];
      headline = <>한국에선 {krAnimal}띠, {others.map(([a, cs]) => `${cs.join("·")}에선 ${a}띠`).join(", ")}예요</>;
      sub = <>띠 풀이로는 한국에선 {ANIMAL_LINE[krAnimal]}, {others.map(([a, cs]) => `${cs.join("·")}에선 ${ANIMAL_LINE[a]}`).join(", ")}이에요. 띠가 바뀌는 날과 동물이 나라마다 달라서 그래요.</>;
    } else if (vedicShift) {
      headline = <>서양에선 {SIGNS[sunSign]}, 인도에선 <span style={{ color: GOLD_LINE }}>{SIGNS[vedicSign]}</span>예요</>;
      sub = <>서양에선 {SIGN_LINE[sunSign]}, 인도에선 {SIGN_LINE[vedicSign]}이에요. 인도는 실제 별 위치를 기준으로 해서 한 칸 밀려요.</>;
    } else {
      headline = <>서양·인도 별자리 모두 {SIGNS[sunSign]}, 띠도 나라마다 같은 {krAnimal}띠예요</>;
      sub = <>어느 방식이든 풀이는 같아요. {SIGN_LINE[sunSign]}이에요.</>;
    }
  } else {
    headline = <>계산하는 중…</>;
  }

  const birthLabel = `${birth.year}년 ${birth.month}월 ${birth.day}일 ${hourKnown ? `${pad2(birth.hour!)}:${pad2(birth.minute)}` : "· 시간 모름"} · ${birth.sex === "female" ? "여" : "남"}`;

  // ── 3) 카드들
  const cards: Record<SysKey, (isLead: boolean) => React.ReactNode> = {
    saju: (isLead) => (
      <SysCard key="saju" lead={isLead} wide={wide} tag={sajuTag}
        glyph={<Glyph size={isLead ? 52 : 44}><GlyphText size={isLead ? 24 : 20} color={EL_VAR[dayEl]}>{STEM_DATA[fp.day.stem].hanja}</GlyphText></Glyph>}
        label="한국 사주"
        big={<Link href={`/saju/ilju/${encodeURIComponent(fp.day.stem + fp.day.branch)}`} style={{ color: "inherit", textDecoration: "none" }}>{fp.day.stem}{fp.day.branch}일주</Link>}
        bigColor={EL_VAR[dayEl]}
        line={profile.vibe}
        what={<>태어난 해·달·날·시를 글자 두 개씩, 모두 여덟 글자로 바꿔 적어요. 그중 <b>태어난 날의 두 글자(일주)</b>가 &lsquo;나&rsquo;를 나타내요. 띠는 입춘(2월 4일쯤)에 바뀌어요.</>}
      >
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
          {profile.keyword.map(k => (
            <span key={k} style={{ fontFamily: SANS, fontSize: 12.5, color: INK.ink70, border: `1px solid ${INK.hair}`, borderRadius: 999, padding: "3px 9px" }}>#{k}</span>
          ))}
        </div>
      </SysCard>
    ),
    west: (isLead) => (
      <SysCard key="west" lead={isLead} wide={wide} tag={westTag}
        glyph={<Glyph size={isLead ? 52 : 44}><SvgGlyph kind="west" size={isLead ? 34 : 30} /></Glyph>}
        label="서양 별자리"
        big={SIGNS[sunSign]}
        line={<>{signElement(sunSign)}의 별자리라, {SIGN_LINE[sunSign]}이에요.{world.western.sun.nearCusp && " 별자리가 바뀌는 날 바로 옆이라 태어난 시각에 따라 갈려요."}</>}
        what={<>태어난 날 해가 하늘의 열두 칸 중 어디 있었는지로 정해요. 흔히 말하는 &lsquo;내 별자리&rsquo;가 이거예요.
          {world.western.moon && <> 달이 있던 칸은 <b>속마음</b>을 보는 별자리인데, <b>{SIGNS[world.western.moon.sign]}</b>{world.moonApprox ? "(대략)" : ""}예요.</>}
          {world.western.rising
            ? <> 태어난 순간 동쪽 지평선에 걸린 칸(상승궁)은 <b>첫인상</b>을 보는데, <b>{SIGNS[world.western.rising.sign]}</b>예요.</>
            : <> 첫인상 별자리(상승궁)는 태어난 시각이 있어야 나와요.</>}
        </>}
      >
        {westDiff && (
          <p style={{ margin: "6px 0 0", fontFamily: SANS, fontSize: 13.5, color: INK.ink70, lineHeight: 1.6, wordBreak: "keep-all" }}>
            별자리 경계 바로 옆이라, {westDiff.city.name}에서 태어났다면 <b style={{ color: INK.gold }}>{SIGNS[westDiff.sun.sign]}</b>예요.
          </p>
        )}
        {(world.western.moon || world.western.rising) && (
          <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginTop: 8, fontFamily: SANS, fontSize: 13.5, color: INK.ink70 }}>
            {world.western.moon && <span>속마음 <b style={{ color: INK.ink }}>{SIGNS[world.western.moon.sign]}</b></span>}
            {world.western.rising && <span>첫인상 <b style={{ color: INK.ink }}>{SIGNS[world.western.rising.sign]}</b></span>}
          </div>
        )}
      </SysCard>
    ),
    // 인도 카드는 서양과 다른 근거(달이 머문 27칸, 낙샤트라)를 먼저. 해 별자리는 서양과 비교 한 줄로만 (2026-12-22 사용자: "인도는 왜 또 똑같냐")
    india: (isLead) => {
      const nak = world.vedic.nakshatra;
      return (
        <SysCard key="india" lead={isLead} wide={wide} tag={indiaTag}
          glyph={<Glyph size={isLead ? 52 : 44}><SvgGlyph kind="india" size={isLead ? 34 : 30} /></Glyph>}
          label="인도 점성술 · 달이 머문 칸"
          big={nak !== null ? NAKSHATRA[nak] : SIGNS[vedicSign]}
          line={nak !== null
            ? <>{nakLine(NAKSHATRA_LINE[nak])}{world.vedic.nakshatraNear && " 칸 경계 근처라 태어난 시각에 따라 바뀔 수 있어요."}</>
            : <>인도식 해 별자리는 {SIGNS[vedicSign]}예요.</>}
          what={<>인도 점성술(베딕)은 해보다 <b>달</b>을 중요하게 봐요. 달이 한 달 동안 지나는 길을 27칸으로 나누고, 태어날 때 달이 있던 칸으로 사람을 읽어요. 별자리도 실제 별 위치를 기준으로 해서 서양보다 날짜로 24일쯤 밀려요. 인도 이름으로 해 별자리는 <b>{RASHI[vedicSign]}</b>예요.</>}
        >
          <p style={{ margin: "6px 0 0", fontFamily: SANS, fontSize: 13.5, color: INK.ink70, lineHeight: 1.6, wordBreak: "keep-all" }}>
            {vedicShift
              ? <>해 별자리는 서양보다 한 칸 앞인 <b style={{ color: INK.gold }}>{SIGNS[vedicSign]}</b>예요.</>
              : <>해 별자리는 인도식으로 봐도 같은 {SIGNS[vedicSign]}예요.</>}
            {indiaDiff && <> 다만 별자리 경계 바로 옆이라, {indiaDiff.city.name}에서 태어났다면 인도식 해 별자리는 <b style={{ color: INK.gold }}>{SIGNS[indiaDiff.vedicSun.sign]}</b>예요.</>}
          </p>
        </SysCard>
      );
    },
    maya: (isLead) => (
      <SysCard key="maya" lead={isLead} wide={wide} tag={SAME}
        glyph={<Glyph size={isLead ? 52 : 44}><SvgGlyph kind="maya" size={isLead ? 34 : 30} /></Glyph>}
        label="마야 달력"
        big={<>{MAYA_SIGN[world.maya.sign]}의 날 <span style={{ fontSize: "0.75em", color: INK.ink45 }}>{world.maya.number}</span></>}
        line={MAYA_LINE[world.maya.sign]}
        what={<>마야 사람들은 260일이 한 바퀴인 달력을 썼어요. 스무 가지 날 이름과 1~13 숫자가 함께 돌아서, 태어난 날마다 이름이 붙어요. 원래 이름은 <b>{MAYA_SIGN_NATIVE[world.maya.sign]}</b>, 13일 주기 중 {world.maya.number}번째 날이에요.</>}
      />
    ),
    num: (isLead) => (
      <SysCard key="num" lead={isLead} wide={wide} tag={SAME}
        glyph={<Glyph size={isLead ? 52 : 44}><GlyphText size={isLead ? 24 : 22}>{world.lifePath}</GlyphText></Glyph>}
        label="숫자로 본 나"
        big={<>{world.lifePath}번 사람</>}
        line={LIFE_PATH_LINE[world.lifePath]}
        what={<>서양의 수비학이에요. 생년월일 숫자({birth.year}{pad2(birth.month)}{pad2(birth.day)})를 한 자리가 될 때까지 계속 더해서 나온 수예요.{world.lifePath > 9 && " 11·22·33은 특별한 수라 더하지 않고 그대로 둬요."}</>}
      />
    ),
    zodiac: (isLead) => (
      <SysCard key="zodiac" lead={isLead} wide={wide} tag={zodiacTag}
        glyph={<Glyph size={isLead ? 52 : 44}><AnimalIcon branch={BRANCHES[zodiac[0].branch] as Branch} size={isLead ? 32 : 28} /></Glyph>}
        label="나라마다 띠"
        big={<>{krAnimal}띠</>}
        line={otherYear.length
          ? <>{otherYear.map(z => `${COUNTRY_KO[z.country]}에선 ${z.animal}띠라 ${ANIMAL_LINE[z.animal]}`).join(", ")}이에요. 한국 {krAnimal}띠는 {ANIMAL_LINE[krAnimal]}이고요.</>
          : <>중국·일본·베트남에서도 같은 {krAnimal}띠라, 풀이도 똑같이 {ANIMAL_LINE[krAnimal]}이에요.</>}
        what={<>띠가 바뀌는 날이 나라마다 달라요. 한국 사주는 입춘, 중국·베트남은 설날, 일본은 1월 1일에 바뀌어요. 그래서 1~2월생은 나라마다 띠가 다를 수 있어요. 베트남은 토끼 대신 고양이, 소 대신 물소예요.</>}
      >
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 4, marginTop: 8 }}>
          {zodiac.map(z => (
            <div key={z.country} style={{ textAlign: "center" }}>
              <div style={{ fontFamily: SANS, fontSize: 12, color: INK.ink45 }}>{COUNTRY_KO[z.country]}</div>
              <div style={{ fontFamily: SERIF, fontSize: 16, fontWeight: 600, color: meaningful(z) && z.country !== "kr" ? INK.gold : INK.ink }}>{z.animal}</div>
            </div>
          ))}
        </div>
        {nameOnly.length > 0 && (
          <p style={{ margin: "8px 0 0", fontFamily: SANS, fontSize: 12.5, color: INK.ink45, lineHeight: 1.6, wordBreak: "keep-all" }}>
            {nameOnly.map(z => `${COUNTRY_KO[z.country]}은 같은 해를 ${z.animal}`).join(", ")}라고 불러요. 이름만 다르고 뜻은 같아요.
          </p>
        )}
      </SysCard>
    ),
  };
  const order: SysKey[] = ["saju", "west", "india", "zodiac", "maya", "num"];
  const rest = order.filter(k => k !== lead);

  return (
    <section id="world-result" aria-labelledby="world-result-h" style={{ marginTop: 8, scrollMarginTop: 72 }}>
      {/* 첫 화면 한 장면 — 요약 한 줄 + 한국 vs 가장 많이 바뀐 도시 (시각 모르면 띠·별자리) */}
      <Hero
        wide={wide} birthLabel={birthLabel} headline={headline} sub={sub} onEdit={onEdit}
        sim={sim} mode={mode} birth={birth}
        onMode={m => { setMode(m); track("saju_world_mode", { mode: m }); }}
        zodiac={zodiac} sunSign={sunSign} vedicSign={vedicSign} meaningful={meaningful}
      />

      {sim && <FullTable sim={sim} wide={wide} />}

      {/* 방식 카드: 대표 1 + 보조 5 */}
      <h2 style={{ fontFamily: SERIF, fontSize: wide ? 24 : 20, fontWeight: 600, margin: wide ? `48px 0 ${sim ? 4 : 14}px` : `36px 0 ${sim ? 4 : 14}px` }}>같은 생일, 방식마다 이렇게 나와요</h2>
      {sim && <p style={{ margin: "0 0 14px", fontFamily: SANS, fontSize: 14, color: INK.ink45, lineHeight: 1.6, wordBreak: "keep-all" }}>
        &lsquo;어디서나 그대로 / 나라마다 달라요&rsquo; 표시는 위에서 고른 기준({mode === "clock" ? "같은 날 같은 시각" : "같은 순간"})으로 15개 도시를 계산한 결과예요.
      </p>}
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 12 }}>
        {cards[lead](true)}
        <div style={{ display: "grid", gridTemplateColumns: wide ? "repeat(auto-fill, minmax(280px, 1fr))" : "minmax(0, 1fr)", gap: 12 }}>
          {rest.map(k => cards[k](false))}
        </div>
      </div>

      <details style={{ marginTop: 20 }}>
        <summary style={{ cursor: "pointer", fontFamily: SANS, fontSize: 14, color: INK.gold, minHeight: 40, display: "flex", alignItems: "center" }}>
          무엇이 실제 계산이고 무엇이 재미인가요?
        </summary>
        <p style={{ margin: "4px 0 0", fontFamily: SANS, fontSize: 13.5, color: INK.ink70, lineHeight: 1.7, wordBreak: "keep-all", maxWidth: 760 }}>
          별자리 위치, 해의 실제 위치, 나라별 표준시·서머타임, 마야 달력 날짜는 천문 계산과 달력 규칙으로 정확히 계산해요.
          &lsquo;리더 안 하면 불안한 타입&rsquo; 같은 한 줄 풀이는 전통 해석을 재미로 줄인 말이라, 예언이나 진단이 아니에요.
        </p>
      </details>

      {/* 마무리: 친구 생일 → 공유 */}
      <div style={{ marginTop: 20, display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
        <button type="button" onClick={onFriend} style={{ ...linkBtn, minHeight: 52, borderRadius: 12, padding: "0 18px", fontSize: 15 }}>친구 생일도 넣어 보기</button>
        <div style={{ flex: wide ? "0 0 300px" : "1 1 100%" }}>
          <GoldButton onClick={share}>{canShareImageFile() ? "스토리 카드로 공유" : "카드 사진으로 저장"}</GoldButton>
        </div>
      </div>
      {shareState && <p role="status" style={{ margin: "8px 0 0", fontFamily: SANS, fontSize: 13.5, color: INK.ink70 }}>{shareState}</p>}
    </section>
  );
}

/* ── 다른 곳에서 태어났다면 — 한국과 나란히 ── */

const NO_DIFF: PillarDiff = { year: [false, false], month: [false, false], day: [false, false], hour: [false, false], count: 0 };
const PILLAR_KEYS = ["year", "month", "day", "hour"] as const;
const PILLAR_KO: Record<(typeof PILLAR_KEYS)[number], string> = { year: "연", month: "월", day: "일", hour: "시" };

// 시(時) — 두 시간씩. 자시는 23~1시
const HOUR_RANGE: Record<string, string> = {
  자: "밤 11시~새벽 1시", 축: "새벽 1~3시", 인: "새벽 3~5시", 묘: "아침 5~7시", 진: "아침 7~9시", 사: "오전 9~11시",
  오: "낮 11시~1시", 미: "오후 1~3시", 신: "오후 3~5시", 유: "저녁 5~7시", 술: "저녁 7~9시", 해: "밤 9~11시",
};

const anyDiff = (d: [boolean, boolean]) => d[0] || d[1];

/** 받침에 맞춰 '로/으로' (ㄹ 받침은 '로') */
function ro(word: string): string {
  const core = word.replace(/[\s'"‘’“”.)]+$/, "");
  const c = core.charCodeAt(core.length - 1) - 0xac00;
  if (c < 0 || c > 11171) return `${word}로`;
  const jong = c % 28;
  return jong === 0 || jong === 8 ? `${word}로` : `${word}으로`;
}

/** 받침에 맞춰 '이/가' */
function ga(word: string): string {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  return c >= 0 && c <= 11171 && c % 28 !== 0 ? `${word}이` : `${word}가`;
}

/** 받침에 맞춰 '이라/라' */
function ira(word: string): string {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  return c >= 0 && c <= 11171 && c % 28 !== 0 ? `${word}이라` : `${word}라`;
}

/** 18:30 → "저녁 6시 30분" */
function koTime(h: number, m: number): string {
  const mm = m ? ` ${m}분` : "";
  if (h === 0) return m ? `0시${mm}` : "자정";
  if (h <= 5) return `새벽 ${h}시${mm}`;
  if (h < 12) return `오전 ${h}시${mm}`;
  if (h === 12) return `낮 12시${mm}`;
  if (h < 18) return `오후 ${h - 12}시${mm}`;
  if (h < 21) return `저녁 ${h - 12}시${mm}`;
  return `밤 ${h - 12}시${mm}`;
}

/** 해가 있는 자리 — 10분 단위로 둥글려 '쯤' */
/** '똬리 튼 뱀 · 속을 꿰뚫어 봄' → "달이 머문 칸의 상징은 ‘똬리 튼 뱀’, 뜻은 ‘속을 꿰뚫어 봄’이에요." */
function nakLine(line: string): string {
  const [sym, mean] = line.split(" · ");
  if (!mean) return `달이 머문 칸의 뜻은 ‘${sym}’${hasBatchim(sym) ? "이에요" : "예요"}.`;
  return `달이 머문 칸의 상징은 ‘${sym}’, 뜻은 ‘${mean}’${hasBatchim(mean) ? "이에요" : "예요"}.`;
}

function hasBatchim(w: string): boolean {
  const c = w.charCodeAt(w.length - 1);
  return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0;
}
function eunNeun(w: string): string { return w + (hasBatchim(w) ? "은" : "는"); }
function ijiman(w: string): string { return hasBatchim(w) ? "이지만" : "지만"; }

function koSun(h: number, m: number): string {
  let mm = Math.round(m / 10) * 10, hh = h;
  if (mm === 60) { mm = 0; hh = (hh + 1) % 24; }
  return `${koTime(hh, mm)}쯤`;
}

/** 바뀐 자리 이름 — "태어난 날과 시가" */
function changedParts(r: WorldBirthRow): string | null {
  const names: string[] = [];
  if (anyDiff(r.changed.day)) names.push("날");
  if (anyDiff(r.changed.month)) names.push("달");
  if (anyDiff(r.changed.hour)) names.push("시");
  const born = names.length
    ? `태어난 ${names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")}${/[날달]$/.test(names[names.length - 2]) ? "과" : "와"} ${names[names.length - 1]}`}`
    : "";
  if (anyDiff(r.changed.year)) return born ? `${born}, 띠 글자가` : "띠 글자가";
  return born ? ga(born) : null;
}

/** 왜 바뀌나 — 접지 않는 한 줄. '시계로', '해 기준' 같은 말은 쓰지 않는다 (2026-12-22 사용자) */
function whyLine(r: WorldBirthRow, mode: WorldMode, birth: Birth): string {
  const parts = changedParts(r);
  const result = parts ? `${parts} 바뀌어요.` : "여덟 글자가 한국과 같아요.";
  if (mode === "clock") {
    const sun = r.solarTime ? `해는 ${koSun(r.solarTime.hour, r.solarTime.minute)} 자리에 있어서, ` : "";
    return `${r.city.name}에서 ${koTime(r.local.hour, r.local.minute)}에 태어나도 ${sun}${result}`;
  }
  const sameDay = r.local.month === birth.month && r.local.day === birth.day;
  const before = r.local.month < birth.month || (r.local.month === birth.month && r.local.day < birth.day);
  const wrap = birth.month === 1 && r.local.month === 12; // 1월 1일생의 전날은 12월
  const dayWord = sameDay ? "" : (before !== wrap) || wrap ? "아직 전날 " : "벌써 다음 날 ";
  // 그곳 날짜는 같은데 글자가 바뀌면 이유는 해 위치 — "레이캬비크는 자정이지만 해는 아직 전날 밤 10시 30분쯤 자리라"
  if (sameDay && parts && r.solarTime) {
    const a = r.local.hour * 60 + r.local.minute, b = r.solarTime.hour * 60 + r.solarTime.minute;
    const sunDay = b - a > 720 ? "아직 전날 " : a - b > 720 ? "벌써 다음 날 " : "";
    const t = koTime(r.local.hour, r.local.minute);
    return `한국에서 태어난 그 순간, ${eunNeun(r.city.name)} ${t}${ijiman(t)} 해는 ${sunDay}${koSun(r.solarTime.hour, r.solarTime.minute)} 자리라, ${result}`;
  }
  return `한국에서 태어난 그 순간, ${ga(r.city.name).slice(0, -1)}${/[가-힣]$/.test(r.city.name) && (r.city.name.charCodeAt(r.city.name.length - 1) - 0xac00) % 28 !== 0 ? "은" : "는"} ${dayWord}${ira(koTime(r.local.hour, r.local.minute))} ${result}`;
}

/** 무엇이 바뀌었나 — 자리 뜻까지만. 성격이 바뀐다는 말은 하지 않는다 */
function meaningLine(home: FourPillars, r: WorldBirthRow): string | null {
  const d = r.changed;
  const out: string[] = [];
  if (anyDiff(d.day)) {
    const kw = DAY_MASTER_PROFILE[r.fp.day.stem].keyword.slice(0, 2).join("·");
    out.push(`나를 나타내는 일주(태어난 날의 두 글자)가 ${home.day.stem}${home.day.branch}에서 ${ro(r.fp.day.stem + r.fp.day.branch)} 바뀌어요. 그곳에서 태어났다면 ${kw}${/[가-힣]$/.test(kw) && (kw.charCodeAt(kw.length - 1) - 0xac00) % 28 !== 0 ? "이" : "가"} 두드러지는 사람이에요.`);
  }
  if (anyDiff(d.hour) && home.hour && r.fp.hour) {
    const hb = home.hour.branch, nb = r.fp.hour.branch;
    out.push(hb !== nb
      ? `태어난 시가 ${hb}시(${HOUR_RANGE[hb]})에서 ${nb}시(${HOUR_RANGE[nb]})로 옮겨 가서, 말년·자녀 자리가 바뀌어요.`
      : `태어난 시의 두 글자(시주)가 ${home.hour.stem}${hb}에서 ${ro(r.fp.hour.stem + nb)} 바뀌어서, 말년·자녀 자리가 바뀌어요.`);
  }
  if (anyDiff(d.month)) out.push(`계절을 보는 달 글자도 ${home.month.stem}${home.month.branch}에서 ${ro(r.fp.month.stem + r.fp.month.branch)} 바뀌어요.`);
  if (anyDiff(d.year)) out.push(`띠 글자도 ${home.year.branch}에서 ${ro(r.fp.year.branch)} 바뀌어요.`);
  return out.length ? out.join(" ") : null;
}

/* ── 첫 화면 한 장면 (남색 비단 + 금선, 사주 홈 그림과 같은 결) ── */

const CREAM70 = "rgba(243, 234, 214, 0.72)";
const CREAM45 = "rgba(243, 234, 214, 0.48)";
const CREAM_HAIR = "rgba(243, 234, 214, 0.16)";
const GOLD_SOFT = "rgba(216, 180, 106, 0.16)";
const GOLD_EDGE = "rgba(216, 180, 106, 0.7)";

const heroBtn = {
  background: "transparent", border: `1px solid ${CREAM_HAIR}`, borderRadius: 999, padding: "0 14px", minHeight: 40, cursor: "pointer",
  color: CREAM, fontFamily: SANS, fontSize: 14, fontWeight: 600, whiteSpace: "nowrap" as const,
};

function HeroChip({ name, active, onClick }: { name: string; active: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} style={{
      minHeight: 40, padding: "0 14px", borderRadius: 999, cursor: "pointer", fontFamily: SANS, fontSize: 14.5, fontWeight: active ? 700 : 500,
      border: `1px solid ${active ? GOLD_LINE : CREAM_HAIR}`, background: active ? GOLD_SOFT : "transparent", color: active ? GOLD_LINE : CREAM,
    }}>{name}</button>
  );
}

/** 한국 줄 + 도시 줄, 연·월·일·시 네 칸을 크게. 바뀐 칸만 금색, 도시를 바꾸면 바뀐 칸만 페이드 */
function HeroGrid({ home, r, mode, wide }: { home: FourPillars; r: WorldBirthRow; mode: WorldMode; wide: boolean }) {
  const cellH = wide ? 84 : 60;
  const font = wide ? 42 : 27;
  const row = (name: string, fp: FourPillars, diff: PillarDiff, isCity: boolean) => (
    <>
      <div style={{ fontFamily: SANS, fontSize: wide ? 16 : 13.5, fontWeight: 700, color: isCity ? CREAM : CREAM70, display: "flex", alignItems: "center", minWidth: 0, wordBreak: "keep-all", lineHeight: 1.3 }}>{name}</div>
      {PILLAR_KEYS.map(k => {
        const p = fp[k];
        const ch = anyDiff(diff[k]);
        return (
          <div key={isCity ? `${r.city.id}-${mode}-${k}-${ch ? "c" : "s"}` : k} className={isCity && ch ? "sj-fade" : undefined} style={{
            height: cellH, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center",
            border: `1px solid ${ch ? GOLD_EDGE : CREAM_HAIR}`, background: ch ? GOLD_SOFT : "rgba(243, 234, 214, 0.03)",
            fontFamily: SERIF, fontSize: font, fontWeight: 600, letterSpacing: wide ? 4 : 2,
            color: ch ? GOLD_LINE : p ? CREAM : CREAM45,
          }}>
            {p ? `${p.stem}${p.branch}` : "··"}
          </div>
        );
      })}
    </>
  );
  return (
    <div role="table" aria-label={`한국과 ${r.city.name} 사주 비교`} style={{ display: "grid", gridTemplateColumns: `${wide ? 128 : 66}px repeat(4, minmax(0, 1fr))`, gap: wide ? 10 : 6 }}>
      <div />
      {PILLAR_KEYS.map(k => (
        <div key={k} style={{ fontFamily: SANS, fontSize: 13, color: CREAM45, textAlign: "center", letterSpacing: 1 }}>{PILLAR_KO[k]}</div>
      ))}
      {row("한국", home, NO_DIFF, false)}
      {row(r.city.name, r.fp, r.changed, true)}
    </div>
  );
}

/** 시각을 모를 때 — 나라별 띠, 서양 vs 인도 별자리를 크게 나란히. 칸마다 '그래서 이렇게 봐요' 한 줄 */
function HeroNoTime({ zodiac, sunSign, vedicSign, wide, meaningful }: { zodiac: ZodiacRow[]; sunSign: number; vedicSign: number; wide: boolean; meaningful: (z: ZodiacRow) => boolean }) {
  const kr = zodiac[0];
  const tile = (key: string, top: string, big: string, line: string, gold: boolean) => (
    <div key={key} style={{ borderRadius: 12, padding: wide ? "14px 12px" : "10px 8px", textAlign: "center", border: `1px solid ${gold ? GOLD_EDGE : CREAM_HAIR}`, background: gold ? GOLD_SOFT : "rgba(243, 234, 214, 0.03)" }}>
      <div style={{ fontFamily: SANS, fontSize: 13, color: CREAM45 }}>{top}</div>
      <div style={{ fontFamily: SERIF, fontSize: wide ? 32 : 22, fontWeight: 600, color: gold ? GOLD_LINE : CREAM, marginTop: 4, lineHeight: 1.2, wordBreak: "keep-all" }}>{big}</div>
      <div style={{ fontFamily: SANS, fontSize: wide ? 13 : 12, color: CREAM70, marginTop: 6, lineHeight: 1.45, wordBreak: "keep-all" }}>{line}</div>
    </div>
  );
  return (
    <div style={{ display: "grid", gridTemplateColumns: wide ? "minmax(0, 1.4fr) minmax(0, 1fr)" : "minmax(0, 1fr)", gap: wide ? 28 : 18 }}>
      <div>
        <div style={{ fontFamily: SANS, fontSize: 13.5, color: CREAM70, marginBottom: 8 }}>나라마다 띠</div>
        {zodiac.some(z => z.country !== "kr" && meaningful(z)) ? (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 8 }}>
            {zodiac.map(z => {
              const m = z.country !== "kr" && meaningful(z);
              // 이름만 다른 나라(일본 멧돼지 등)는 한국 이름으로 보여 준다 — 뜻이 같아서
              const name = m || z.country === "kr" ? z.animal : kr.animal;
              return tile(z.country, COUNTRY_KO[z.country], name, ANIMAL_LINE[name], m);
            })}
          </div>
        ) : (
          // 네 나라가 다 같으면 같은 칸 네 개 대신 한 칸으로 (2026-12-22 점검: 똑같은 칸 반복은 정보가 없음)
          tile("all", "한국·중국·일본·베트남 모두", `${kr.animal}띠`, ANIMAL_LINE[kr.animal], false)
        )}
      </div>
      <div>
        <div style={{ fontFamily: SANS, fontSize: 13.5, color: CREAM70, marginBottom: 8 }}>내 별자리</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8 }}>
          {tile("west", "서양", SIGNS[sunSign], SIGN_LINE[sunSign], false)}
          {tile("india", "인도", SIGNS[vedicSign], vedicSign !== sunSign ? SIGN_LINE[vedicSign] : "인도식으로 봐도 같은 자리예요", vedicSign !== sunSign)}
        </div>
      </div>
    </div>
  );
}

function Hero({ wide, birthLabel, headline, sub, onEdit, sim, mode, birth, onMode, zodiac, sunSign, vedicSign, meaningful }: {
  wide: boolean; birthLabel: string; headline: React.ReactNode; sub: React.ReactNode; onEdit: (focusTime?: boolean) => void;
  sim: WorldBirthResult | null; mode: WorldMode; birth: Birth; onMode: (m: WorldMode) => void;
  zodiac: ZodiacRow[]; sunSign: number; vedicSign: number; meaningful: (z: ZodiacRow) => boolean;
}) {
  const [selId, setSelId] = useState<string | null>(null);
  const changedRows = sim ? sim.rows.filter(r => r.changed.count > 0).sort((a, c) => c.changed.count - a.changed.count) : [];
  const sameRows = sim ? sim.rows.filter(r => r.changed.count === 0) : [];
  const sel = sim ? (sim.rows.find(r => r.city.id === selId) ?? biggestTwist(sim.rows) ?? sim.rows[0] ?? null) : null;
  const meaning = sim && sel ? meaningLine(sim.home.fp, sel) : null;

  function choose(r: WorldBirthRow) {
    setSelId(r.city.id);
    track("saju_world_city", { city: r.city.id, changed: r.changed.count });
  }

  const seg = (active: boolean) => ({
    minHeight: 36, padding: "0 12px", borderRadius: 999, cursor: "pointer", fontFamily: SANS, fontSize: 13.5, fontWeight: active ? 700 : 500,
    border: "none", background: active ? "rgba(243, 234, 214, 0.14)" : "transparent", color: active ? CREAM : CREAM45,
  } as const);

  return (
    <div style={{
      borderRadius: wide ? 22 : 18, padding: wide ? "36px 40px 30px" : "22px 16px 20px", color: CREAM,
      background: `radial-gradient(120% 70% at 50% 0%, #1d2440 0%, ${NAVY} 72%)`, border: "1px solid rgba(216, 180, 106, 0.38)",
      boxShadow: "0 18px 40px -24px rgba(18, 21, 34, 0.55)",
    }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <span style={{ fontFamily: SANS, fontSize: 13.5, color: CREAM45 }}>{birthLabel}</span>
        <button type="button" onClick={() => onEdit(false)} style={heroBtn}>생일 바꾸기</button>
      </div>
      <h2 id="world-result-h" style={{ fontFamily: SERIF, fontSize: wide ? 40 : 28, fontWeight: 600, lineHeight: 1.25, margin: wide ? "14px 0 0" : "10px 0 0", wordBreak: "keep-all", color: CREAM }}>{headline}</h2>
      {sub && <p style={{ margin: "10px 0 0", fontFamily: SANS, fontSize: wide ? 16 : 15, color: CREAM70, lineHeight: 1.6, wordBreak: "keep-all" }}>{sub}</p>}

      {sim && sel && (
        <div style={{ marginTop: wide ? 30 : 22 }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
            <span style={{ fontFamily: SERIF, fontSize: wide ? 22 : 19, fontWeight: 600 }}>{sel.city.name}에서 태어났다면</span>
            <span style={{ fontFamily: SANS, fontSize: 13.5, color: CREAM45 }}>{sel.city.country}</span>
          </div>
          <HeroGrid home={sim.home.fp} r={sel} mode={mode} wide={wide} />
          <p style={{ margin: "16px 0 0", fontFamily: SANS, fontSize: wide ? 16 : 15, color: CREAM, lineHeight: 1.65, wordBreak: "keep-all" }}>
            {whyLine(sel, mode, birth)}
            {sel.city.note && <span style={{ color: CREAM45 }}> ({sel.city.note})</span>}
          </p>
          {meaning && <p style={{ margin: "6px 0 0", fontFamily: SANS, fontSize: 15, color: CREAM70, lineHeight: 1.65, wordBreak: "keep-all" }}>{meaning}</p>}
          <p style={{ margin: "6px 0 0", fontFamily: SANS, fontSize: 14, color: CREAM45, lineHeight: 1.6 }}>
            첫인상 별자리 <b style={{ color: sel.rising.sign === sim.home.rising.sign ? CREAM70 : GOLD_LINE }}>{SIGNS[sel.rising.sign]}</b>
            {sel.rising.sign !== sim.home.rising.sign && <> (한국에선 {SIGNS[sim.home.rising.sign]})</>}
            {sel.sun.sign !== sim.home.sun.sign && <> · 날짜가 바뀌어 내 별자리도 <b style={{ color: GOLD_LINE }}>{SIGNS[sel.sun.sign]}</b></>}
          </p>

          <div style={{ marginTop: wide ? 24 : 18, paddingTop: wide ? 18 : 14, borderTop: `1px solid ${CREAM_HAIR}` }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
              <span style={{ fontFamily: SANS, fontSize: 13.5, color: CREAM70 }}>{changedRows.length ? "다른 도시도 눌러 보세요" : "도시를 눌러 보세요"}</span>
              <div role="group" aria-label="계산 기준" style={{ display: "inline-flex", gap: 2, padding: 3, borderRadius: 999, border: `1px solid ${CREAM_HAIR}` }}>
                <button type="button" style={seg(mode === "instant")} aria-pressed={mode === "instant"} onClick={() => onMode("instant")}>같은 순간</button>
                <button type="button" style={seg(mode === "clock")} aria-pressed={mode === "clock"} onClick={() => onMode("clock")}>같은 날 같은 시각</button>
              </div>
            </div>
            {changedRows.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {changedRows.map(r => <HeroChip key={r.city.id} name={r.city.name} active={sel.city.id === r.city.id} onClick={() => choose(r)} />)}
              </div>
            )}
            {sameRows.length > 0 && (
              <details style={{ marginTop: 8 }}>
                <summary style={{ cursor: "pointer", fontFamily: SANS, fontSize: 13.5, color: CREAM45, minHeight: 36, display: "flex", alignItems: "center" }}>
                  그대로인 {sameRows.length}곳 보기 ›
                </summary>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, paddingTop: 4 }}>
                  {sameRows.map(r => <HeroChip key={r.city.id} name={r.city.name} active={sel.city.id === r.city.id} onClick={() => choose(r)} />)}
                </div>
              </details>
            )}
          </div>
        </div>
      )}

      {!sim && birth.hour === null && (
        <div style={{ marginTop: wide ? 30 : 22 }}>
          <HeroNoTime zodiac={zodiac} sunSign={sunSign} vedicSign={vedicSign} wide={wide} meaningful={meaningful} />
          <div style={{ marginTop: wide ? 24 : 18, paddingTop: wide ? 18 : 14, borderTop: `1px solid ${CREAM_HAIR}`, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
            <span style={{ fontFamily: SANS, fontSize: 15, color: CREAM70, lineHeight: 1.6, wordBreak: "keep-all", flex: "1 1 260px" }}>
              시각을 넣으면 다른 나라에서 태어났을 때 사주 여덟 글자가 바뀌는지도 볼 수 있어요.
            </span>
            <button type="button" onClick={() => onEdit(true)} style={{ ...heroBtn, borderColor: GOLD_EDGE, color: GOLD_LINE }}>시각 넣기</button>
          </div>
        </div>
      )}
    </div>
  );
}

/** 15곳 전부 — 히어로 아래 밝은 바탕에 접어 둔다 */
function FullTable({ sim, wide }: { sim: WorldBirthResult; wide: boolean }) {
  return (
    <details style={{ marginTop: 14 }}>
      <summary style={{ cursor: "pointer", fontFamily: SANS, fontSize: 14, color: INK.gold, minHeight: 40, display: "flex", alignItems: "center" }}>
        {sim.rows.length}곳 전부 여덟 글자로 보기
      </summary>
      <ul style={{ listStyle: "none", margin: "4px 0 0", padding: 0, borderTop: `1px solid ${INK.hair}`, display: "grid", gridTemplateColumns: wide ? "repeat(2, minmax(0, 1fr))" : "minmax(0, 1fr)", columnGap: 24 }}>
        {[{ id: "home", name: "한국", country: "지금 내 사주", fp: sim.home.fp, diff: NO_DIFF, extra: `첫인상 별자리 ${SIGNS[sim.home.rising.sign]}` },
          ...sim.rows.map(r => ({
            id: r.city.id, name: r.city.name, country: r.city.country, fp: r.fp, diff: r.changed,
            extra: `현지 ${koTime(r.local.hour, r.local.minute)}${r.solarTime ? `, 해는 ${koSun(r.solarTime.hour, r.solarTime.minute)} 자리` : ""} · 첫인상 별자리 ${SIGNS[r.rising.sign]}`,
          }))].map(x => (
          <li key={x.id} style={{ padding: "10px 2px", borderBottom: `1px solid ${INK.hair}` }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
              <span style={{ fontFamily: SANS, fontSize: 15, fontWeight: 700 }}>{x.name} <span style={{ fontWeight: 400, fontSize: 13, color: INK.ink45 }}>{x.country}</span></span>
              <span style={{ fontFamily: SERIF, fontSize: 17, letterSpacing: 1, display: "inline-flex", gap: 8 }}>
                {PILLAR_KEYS.map(k => {
                  const p = x.fp[k];
                  const ch = anyDiff(x.diff[k]);
                  return <span key={k} style={{ color: ch ? INK.gold : p ? INK.ink70 : INK.ink28, fontWeight: ch ? 700 : 400 }}>{p ? `${p.stem}${p.branch}` : "··"}</span>;
                })}
              </span>
            </div>
            <div style={{ fontFamily: SANS, fontSize: 12.5, color: INK.ink45, marginTop: 2, wordBreak: "keep-all" }}>{x.extra}</div>
          </li>
        ))}
      </ul>
      <p style={{ margin: "10px 0 0", fontFamily: SANS, fontSize: 12.5, color: INK.ink45, lineHeight: 1.6, wordBreak: "keep-all" }}>
        연 · 월 · 일 · 시 순서예요. 금색이 한국 사주와 달라진 글자예요. 나라마다 그해의 표준시와 서머타임을 반영했고, 첫인상 별자리(상승궁)는 도시 위도·경도로 계산했어요.
      </p>
    </details>
  );
}
