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
import { EL_VAR } from "./saju-visual";
import { buildSeolgiIndex, type SeolgiIndex, type SeolgiRow } from "@/lib/saju/seolgi-loader";
import { computeFourPillars, fromKST, type FourPillars, type Pillar } from "@/lib/saju/engine";
import { lunarToSolar } from "@/lib/saju/lunar";
import { loadRemembered } from "@/lib/saju/remember";
import { STEM_DATA, BRANCH_DATA } from "@/lib/saju/constants";
import {
  worldReading, zodiacByCountry, SIGNS, SIGN_LINE, signElement, RASHI, NAKSHATRA, NAKSHATRA_LINE,
  MAYA_SIGN, MAYA_SIGN_NATIVE, MAYA_LINE, LIFE_PATH_LINE, type WorldReading, type ZodiacRow,
} from "@/lib/saju/world";
import { simulateWorldBirth, biggestTwist, WORLD_CITIES, type WorldMode, type WorldBirthResult, type PillarDiff } from "@/lib/saju/world-birth";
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
  const [fromMemory, setFromMemory] = useState(false);

  // 이 기기에 기억해 둔 생일이 있으면 바로 보여 준다
  useEffect(() => {
    const r = loadRemembered();
    if (!r) return;
    setF({
      year: String(r.year), month: String(r.month), day: String(r.day), calType: "solar", isLeapMonth: false,
      time: r.hour === null ? "" : `${pad2(r.hour)}:${pad2(r.minute)}`, unknownHour: r.hour === null, sex: r.sex,
    });
    setFromMemory(true);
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
      setFromMemory(false);
      track("saju_world_view", { hour_known: hour !== null, prefill: false });
      requestAnimationFrame(() => document.getElementById("world-result")?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch {
      setErr("이 날짜는 계산할 수 없어요. 1900년부터 2100년 사이로 넣어 주세요.");
    } finally { setBusy(false); }
  }

  return (
    <div>
      {!(res && fromMemory) && (
        <div style={card}>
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
      )}

      {res && fromMemory && (
        <p style={{ margin: "0 0 4px", fontFamily: SANS, fontSize: 14, color: INK.ink70 }}>
          {res.birth.year}년 {res.birth.month}월 {res.birth.day}일생 기준 ·{" "}
          <button type="button" onClick={() => { setFromMemory(false); setRes(null); }}
            style={{ background: "none", border: "none", padding: 0, cursor: "pointer", color: INK.gold, fontFamily: SANS, fontSize: 14 }}>
            다른 생일로 보기
          </button>
        </p>
      )}

      {res && <WorldResult res={res} />}
    </div>
  );
}

/* ── 결과 ── */

function Row({ label: l, value, sub, color, children }: { label: string; value: React.ReactNode; sub?: React.ReactNode; color?: string; children?: React.ReactNode }) {
  return (
    <div style={{ padding: "16px 2px", borderBottom: `1px solid ${INK.hair}` }}>
      <div style={{ fontFamily: SANS, fontSize: 13, color: INK.ink45, fontWeight: 600 }}>{l}</div>
      {value != null && <div style={{ fontFamily: SERIF, fontSize: 24, fontWeight: 600, color: color ?? INK.ink, margin: "4px 0 2px", lineHeight: 1.3 }}>{value}</div>}
      {sub && <div style={{ fontFamily: SANS, fontSize: 14, color: INK.ink70, lineHeight: 1.6, wordBreak: "keep-all" }}>{sub}</div>}
      {children}
    </div>
  );
}

const COUNTRY_KO: Record<ZodiacRow["country"], string> = { kr: "한국 사주", cn: "중국", jp: "일본", vn: "베트남" };

function WorldResult({ res }: { res: Result }) {
  const { fp, world, zodiac, birth } = res;
  const dayEl = STEM_DATA[fp.day.stem].element;
  const krAnimal = zodiac[0].animal;
  const sunSign = world.western.sun.sign;
  const vedicShift = world.vedic.sun.sign !== sunSign;

  return (
    <section id="world-result" aria-labelledby="world-result-h" style={{ marginTop: 24, scrollMarginTop: 72 }}>
      <h2 id="world-result-h" style={{ fontFamily: SERIF, fontSize: 22, fontWeight: 600, margin: "0 0 4px" }}>같은 생일, 다른 나라 방식</h2>
      <p style={{ margin: "0 0 6px", fontFamily: SANS, fontSize: 14, color: INK.ink70, lineHeight: 1.6 }}>
        같은 날 태어났어도 나라마다 보는 하늘과 달력이 달라요.
      </p>

      <Row label="한국 사주 · 일주" color={EL_VAR[dayEl]}
        value={<Link href={`/saju/ilju/${encodeURIComponent(fp.day.stem + fp.day.branch)}`} style={{ color: "inherit", textDecoration: "none" }}>
          {fp.day.stem}{fp.day.branch}일주 <span style={{ fontSize: 16, color: INK.ink45 }}>{STEM_DATA[fp.day.stem].hanja}{BRANCH_DATA[fp.day.branch].hanja}</span>
        </Link>}
        sub={`${krAnimal}띠 · 입춘 기준`} />

      <Row label="띠 · 나라마다 해가 바뀌는 날이 달라요" value={null}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 4, marginTop: 4 }}>
          {zodiac.map(z => {
            const diff = z.animal !== krAnimal;
            return (
              <div key={z.country} style={{ textAlign: "center", padding: "6px 2px" }}>
                <div style={{ fontFamily: SANS, fontSize: 12.5, color: INK.ink45 }}>{COUNTRY_KO[z.country]}</div>
                <div style={{ fontFamily: SERIF, fontSize: 20, fontWeight: 600, color: diff ? INK.gold : INK.ink, marginTop: 2 }}>{z.animal}</div>
                <div style={{ fontFamily: SANS, fontSize: 11.5, color: INK.ink45, marginTop: 2, wordBreak: "keep-all" }}>{z.rule}</div>
              </div>
            );
          })}
        </div>
      </Row>

      <Row label="서양 점성술" value={<>태양 {SIGNS[sunSign]}</>}
        sub={<>
          {SIGN_LINE[sunSign]} · {signElement(sunSign)}의 별자리
          {world.western.sun.nearCusp && <> · 별자리가 바뀌는 날 바로 옆이라 시각에 따라 갈려요</>}
        </>}>
        <div style={{ display: "flex", gap: 18, marginTop: 8, fontFamily: SANS, fontSize: 14, color: INK.ink70 }}>
          {world.western.moon && <span>달 <b style={{ color: INK.ink }}>{SIGNS[world.western.moon.sign]}</b>{world.moonApprox ? " (대략)" : ""}</span>}
          {world.western.rising
            ? <span>상승궁 <b style={{ color: INK.ink }}>{SIGNS[world.western.rising.sign]}</b></span>
            : <span>상승궁은 태어난 시각이 있어야 나와요</span>}
        </div>
      </Row>

      <Row label="인도 베딕 점성술" value={<>{RASHI[world.vedic.sun.sign]} <span style={{ fontSize: 17, color: INK.ink70 }}>({SIGNS[world.vedic.sun.sign]})</span></>}
        color={vedicShift ? INK.gold : undefined}
        sub={vedicShift
          ? "인도는 실제 별자리 위치로 봐서 서양보다 24°쯤 뒤로 밀려요. 그래서 한 칸 앞 자리가 나왔어요."
          : "인도는 실제 별자리 위치로 봐서 서양보다 24°쯤 밀리는데, 너는 같은 자리에 남았어요."}>
        {world.vedic.nakshatra !== null && (
          <div style={{ marginTop: 8, fontFamily: SANS, fontSize: 14, color: INK.ink70, lineHeight: 1.6 }}>
            달이 머문 별자리(낙샤트라) <b style={{ color: INK.ink }}>{NAKSHATRA[world.vedic.nakshatra]}</b> · {NAKSHATRA_LINE[world.vedic.nakshatra]}
            {world.vedic.nakshatraNear && " (경계 근처라 시각에 따라 바뀔 수 있어요)"}
          </div>
        )}
      </Row>

      <Row label="마야 달력 · 260일 촐킨" value={<>{MAYA_SIGN[world.maya.sign]} · {world.maya.number} <span style={{ fontSize: 16, color: INK.ink45 }}>{MAYA_SIGN_NATIVE[world.maya.sign]}</span></>}
        sub={`${MAYA_LINE[world.maya.sign]} · 숫자 ${world.maya.number}은 13일 주기의 ${world.maya.number}번째 날`} />

      <Row label="수비학 · 생명수" value={<>{world.lifePath}</>}
        sub={`${LIFE_PATH_LINE[world.lifePath]} · 생년월일 숫자를 한 자리가 될 때까지 더해요${world.lifePath > 9 ? " (11·22·33은 그대로 둬요)" : ""}`} />

      {birth.hour === null
        ? <p style={{ marginTop: 24, fontFamily: SANS, fontSize: 14, color: INK.ink70, lineHeight: 1.7 }}>
            태어난 시각을 넣으면 &lsquo;다른 나라에서 태어났다면&rsquo;도 볼 수 있어요. 나라마다 시계와 해의 위치가 달라서 사주 글자가 바뀌어요.
          </p>
        : <WorldBirth res={res} />}
    </section>
  );
}

/* ── 다른 나라에서 태어났다면 ── */

function PillarText({ p, diff }: { p: Pillar | null; diff: [boolean, boolean] }) {
  if (!p) return <span style={{ color: INK.ink28 }}>··</span>;
  return (
    <span>
      <span style={{ color: diff[0] ? INK.gold : INK.ink70, fontWeight: diff[0] ? 700 : 400 }}>{p.stem}</span>
      <span style={{ color: diff[1] ? INK.gold : INK.ink70, fontWeight: diff[1] ? 700 : 400 }}>{p.branch}</span>
    </span>
  );
}

const NO_DIFF: PillarDiff = { year: [false, false], month: [false, false], day: [false, false], hour: [false, false], count: 0 };

/** 시·일·월·년 (만세력 순서) */
function Pillars({ fp, diff }: { fp: FourPillars; diff: PillarDiff }) {
  return (
    <span style={{ fontFamily: SERIF, fontSize: 18, letterSpacing: 1, display: "inline-flex", gap: 8 }}>
      <PillarText p={fp.hour} diff={diff.hour} />
      <PillarText p={fp.day} diff={diff.day} />
      <PillarText p={fp.month} diff={diff.month} />
      <PillarText p={fp.year} diff={diff.year} />
    </span>
  );
}

function Dots({ n }: { n: number }) {
  return (
    <span aria-label={`8글자 중 ${n}글자 바뀜`} style={{ display: "inline-flex", gap: 3 }}>
      {Array.from({ length: 8 }, (_, i) => (
        <span key={i} style={{ width: 6, height: 6, borderRadius: 3, background: i < n ? INK.gold : INK.hair }} />
      ))}
    </span>
  );
}

function WorldBirth({ res }: { res: Result }) {
  const [mode, setMode] = useState<WorldMode>("clock");
  const [index, setIndex] = useState<SeolgiIndex | null>(seolgiCache);
  const [shareState, setShareState] = useState<string | null>(null);
  useEffect(() => { if (!index) loadSeolgi().then(setIndex).catch(() => {}); }, [index]);

  const b = res.birth;
  const sim: WorldBirthResult | null = useMemo(() => {
    if (!index || b.hour === null) return null;
    return simulateWorldBirth(index, { year: b.year, month: b.month, day: b.day, hour: b.hour, minute: b.minute, sex: b.sex, longitudeE: b.longitudeE, dayBoundaryRule: b.dayBoundaryRule }, mode);
  }, [index, b, mode]);

  if (!sim) return null;
  const twist = biggestTwist(sim.rows);
  const unchanged = sim.rows.filter(r => r.changed.count === 0).length;

  function pick(m: WorldMode) {
    setMode(m);
    track("saju_world_mode", { mode: m });
  }

  async function share() {
    if (!sim) return;
    const w = res.world;
    const z = res.zodiac;
    const tw = biggestTwist(sim.rows);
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

  return (
    <div style={{ marginTop: 32 }}>
      <h2 style={{ fontFamily: SERIF, fontSize: 22, fontWeight: 600, margin: "0 0 4px" }}>다른 나라에서 태어났다면</h2>
      <p style={{ margin: "0 0 12px", fontFamily: SANS, fontSize: 14, color: INK.ink70, lineHeight: 1.6, wordBreak: "keep-all" }}>
        사주는 태어난 곳의 해 위치로 시각을 다시 재요. 그래서 나라가 바뀌면 시주나 일주가 바뀌기도 해요.
      </p>
      <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
        <button type="button" style={toggle(mode === "clock")} aria-pressed={mode === "clock"} onClick={() => pick("clock")}>현지 시계로 같은 시각</button>
        <button type="button" style={toggle(mode === "instant")} aria-pressed={mode === "instant"} onClick={() => pick("instant")}>같은 순간 다른 곳</button>
      </div>
      <p style={{ margin: "0 0 10px", fontFamily: SANS, fontSize: 13.5, color: INK.ink70, lineHeight: 1.6, wordBreak: "keep-all" }}>
        {mode === "clock"
          ? `그 나라 시계로 ${b.month}월 ${b.day}일 ${pad2(b.hour!)}:${pad2(b.minute)}에 태어났다면.`
          : "네가 태어난 바로 그 순간, 다른 도시에서 태어난 아이라면."}
        {twist
          ? <> 가장 많이 바뀌는 곳은 <b style={{ color: INK.gold }}>{twist.city.name}</b>, 8글자 중 {twist.changed.count}글자예요.</>
          : " 어느 도시에서도 여덟 글자가 그대로예요."}
        {unchanged > 0 && twist && ` ${sim.rows.length}곳 중 ${unchanged}곳은 그대로예요.`}
      </p>

      <ul style={{ listStyle: "none", margin: 0, padding: 0, borderTop: `1px solid ${INK.hair}` }}>
        <li style={{ padding: "12px 2px", borderBottom: `1px solid ${INK.hair}` }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
            <span style={{ fontFamily: SANS, fontSize: 15, fontWeight: 700 }}>한국 <span style={{ fontWeight: 400, fontSize: 13, color: INK.ink45 }}>지금 네 사주</span></span>
            <Pillars fp={sim.home.fp} diff={NO_DIFF} />
          </div>
          <div style={{ fontFamily: SANS, fontSize: 12.5, color: INK.ink45, marginTop: 2 }}>시 · 일 · 월 · 년 순 · 상승궁 {SIGNS[sim.home.rising.sign]}</div>
        </li>
        {sim.rows.map(r => (
          <li key={r.city.id} style={{ padding: "12px 2px", borderBottom: `1px solid ${INK.hair}` }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
              <span style={{ fontFamily: SANS, fontSize: 15, fontWeight: 700 }}>
                {r.city.name} <span style={{ fontWeight: 400, fontSize: 13, color: INK.ink45 }}>{r.city.country}</span>
              </span>
              <Pillars fp={r.fp} diff={r.changed} />
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginTop: 4, fontFamily: SANS, fontSize: 12.5, color: INK.ink45 }}>
              <span style={{ wordBreak: "keep-all" }}>
                현지 {r.local.month}.{r.local.day} {pad2(r.local.hour)}:{pad2(r.local.minute)}
                {r.solarTime && <> · 해 기준 {pad2(r.solarTime.hour)}:{pad2(r.solarTime.minute)}</>}
                {" · "}상승궁 {SIGNS[r.rising.sign]}
                {mode === "clock" && r.sun.sign !== sim.home.sun.sign && <> · 별자리 {SIGNS[r.sun.sign]}</>}
                {r.city.note && <> · {r.city.note}</>}
              </span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                <span style={{ color: r.changed.count ? INK.gold : INK.ink45, fontWeight: 700 }}>{r.changed.count}</span>
                <Dots n={r.changed.count} />
              </span>
            </div>
          </li>
        ))}
      </ul>
      <p style={{ margin: "10px 0 0", fontFamily: SANS, fontSize: 12.5, color: INK.ink45, lineHeight: 1.6, wordBreak: "keep-all" }}>
        금색 글자가 한국 원국과 달라진 글자예요. 나라별 표준시·서머타임은 그 해 기준으로 계산했어요. 상승궁은 도시 위도·경도로 계산했고, 한국은 서울 위도 기준이에요.
      </p>

      <div style={{ marginTop: 20 }}>
        <GoldButton onClick={share}>{canShareImageFile() ? "스토리 카드로 공유" : "카드 사진으로 저장"}</GoldButton>
        {shareState && <p role="status" style={{ margin: "8px 0 0", fontFamily: SANS, fontSize: 13.5, color: INK.ink70 }}>{shareState}</p>}
      </div>
    </div>
  );
}
