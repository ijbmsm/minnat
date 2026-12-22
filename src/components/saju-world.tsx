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
import { computeFourPillars, fromKST, type FourPillars, type Pillar } from "@/lib/saju/engine";
import { lunarToSolar } from "@/lib/saju/lunar";
import { loadRemembered } from "@/lib/saju/remember";
import { STEM_DATA, BRANCHES, type Branch } from "@/lib/saju/constants";
import { DAY_MASTER_PROFILE } from "@/lib/saju/interpret";
import {
  worldReading, zodiacByCountry, SIGNS, SIGN_LINE, signElement, RASHI, NAKSHATRA, NAKSHATRA_LINE,
  MAYA_SIGN, MAYA_SIGN_NATIVE, MAYA_LINE, LIFE_PATH_LINE, type WorldReading, type ZodiacRow,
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

/* ── 결과 ──
 * 2026-12-22 사용자: "뭐가 뭔지 하나도 모르고 도메인 지식을 늘어놓는 기분", "PC 에서 세로로 주르륵".
 * 그래서 방식마다 카드 한 장 — 결론을 큰 글씨로, 뜻을 쉬운 말 한 줄로, 용어 설명은 '이게 뭐야?' 안에 접는다.
 * 넓은 화면은 카드를 2~3열로 놓고, 도시 목록은 바뀌는 곳만 펼친다.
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

function SvgGlyph({ kind }: { kind: "west" | "india" | "maya" }) {
  const st = { fill: "none", stroke: GOLD_LINE, strokeWidth: 1.6, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  return (
    <svg viewBox="0 0 40 40" width={30} height={30}>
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

/** 방식 하나 = 카드 한 장 */
function SysCard({ glyph, label: l, big, bigColor, line, what, children }: {
  glyph: React.ReactNode; label: string; big: React.ReactNode; bigColor?: string; line: React.ReactNode;
  what: React.ReactNode; children?: React.ReactNode;
}) {
  return (
    <div style={{ ...card, padding: "16px 16px 12px", display: "flex", flexDirection: "column", minWidth: 0 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        {glyph}
        <div style={{ minWidth: 0 }}>
          <div style={{ fontFamily: SANS, fontSize: 13, color: INK.ink45, fontWeight: 600 }}>{l}</div>
          <div style={{ fontFamily: SERIF, fontSize: 22, fontWeight: 600, color: bigColor ?? INK.ink, lineHeight: 1.3, marginTop: 1 }}>{big}</div>
        </div>
      </div>
      <p style={{ margin: "10px 0 0", fontFamily: SANS, fontSize: 14.5, color: INK.ink, lineHeight: 1.6, wordBreak: "keep-all" }}>{line}</p>
      {children}
      <details style={{ marginTop: "auto", paddingTop: 10 }}>
        <summary style={{ cursor: "pointer", listStyle: "none", fontFamily: SANS, fontSize: 13, color: INK.gold, minHeight: 32, display: "flex", alignItems: "center" }}>
          이게 뭐야? ›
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

function WorldResult({ res }: { res: Result }) {
  const { fp, world, zodiac, birth } = res;
  const dayEl = STEM_DATA[fp.day.stem].element;
  const krAnimal = zodiac[0].animal;
  const sunSign = world.western.sun.sign;
  const vedicShift = world.vedic.sun.sign !== sunSign;
  const profile = DAY_MASTER_PROFILE[fp.day.stem];
  const otherAnimals = zodiac.slice(1).filter(z => z.animal !== krAnimal);

  return (
    <section id="world-result" aria-labelledby="world-result-h" style={{ marginTop: 28, scrollMarginTop: 72 }}>
      <h2 id="world-result-h" style={{ fontFamily: SERIF, fontSize: 22, fontWeight: 600, margin: "0 0 4px" }}>같은 생일, 나라마다 이렇게 봐요</h2>
      <p style={{ margin: "0 0 14px", fontFamily: SANS, fontSize: 14.5, color: INK.ink70, lineHeight: 1.6, wordBreak: "keep-all" }}>
        한국에선 <b style={{ color: INK.ink }}>{profile.keyword[0]}</b>의 {fp.day.stem}{fp.day.branch}일주, 서양에선 <b style={{ color: INK.ink }}>{SIGNS[sunSign]}</b>,
        인도에선 <b style={{ color: INK.ink }}>{SIGNS[world.vedic.sun.sign]}</b>, 마야 달력에선 <b style={{ color: INK.ink }}>{MAYA_SIGN[world.maya.sign]}</b>의 날에 태어났어요.
      </p>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(290px, 1fr))", gap: 12 }}>
        <SysCard
          glyph={<Glyph><GlyphText color={EL_VAR[dayEl]}>{STEM_DATA[fp.day.stem].hanja}</GlyphText></Glyph>}
          label="한국 사주"
          big={<Link href={`/saju/ilju/${encodeURIComponent(fp.day.stem + fp.day.branch)}`} style={{ color: "inherit", textDecoration: "none" }}>{fp.day.stem}{fp.day.branch}일주</Link>}
          bigColor={EL_VAR[dayEl]}
          line={profile.vibe}
          what={<>태어난 해·달·날·시를 글자 두 개씩, 모두 여덟 글자로 바꿔 봐요. 그중 <b>태어난 날의 두 글자(일주)</b>가 &lsquo;나&rsquo;를 나타내요. 띠는 입춘(2월 4일쯤)에 바뀌어요.</>}
        >
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
            {profile.keyword.map(k => (
              <span key={k} style={{ fontFamily: SANS, fontSize: 12.5, color: INK.ink70, border: `1px solid ${INK.hair}`, borderRadius: 999, padding: "3px 9px" }}>#{k}</span>
            ))}
          </div>
        </SysCard>

        <SysCard
          glyph={<Glyph><SvgGlyph kind="west" /></Glyph>}
          label="서양 별자리"
          big={SIGNS[sunSign]}
          line={<>{SIGN_LINE[sunSign]}. {signElement(sunSign)}의 별자리예요.{world.western.sun.nearCusp && " 별자리가 바뀌는 날 바로 옆이라 태어난 시각에 따라 갈려요."}</>}
          what={<>태어난 날 해가 하늘의 열두 칸 중 어디 있었는지로 봐요. 흔히 말하는 &lsquo;내 별자리&rsquo;가 이거예요.
            {world.western.moon && <> 달이 있던 칸은 <b>속마음</b>을 보는 별자리로, 너는 <b>{SIGNS[world.western.moon.sign]}</b>{world.moonApprox ? "(대략)" : ""}예요.</>}
            {world.western.rising
              ? <> 태어난 순간 동쪽 지평선에 걸린 칸(상승궁)은 <b>첫인상</b>을 보는데, 너는 <b>{SIGNS[world.western.rising.sign]}</b>예요.</>
              : <> 첫인상 별자리(상승궁)는 태어난 시각이 있어야 나와요.</>}
          </>}
        >
          {(world.western.moon || world.western.rising) && (
            <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginTop: 8, fontFamily: SANS, fontSize: 13.5, color: INK.ink70 }}>
              {world.western.moon && <span>속마음 <b style={{ color: INK.ink }}>{SIGNS[world.western.moon.sign]}</b></span>}
              {world.western.rising && <span>첫인상 <b style={{ color: INK.ink }}>{SIGNS[world.western.rising.sign]}</b></span>}
            </div>
          )}
        </SysCard>

        <SysCard
          glyph={<Glyph><SvgGlyph kind="india" /></Glyph>}
          label="인도 별자리"
          big={<>{SIGNS[world.vedic.sun.sign]}</>}
          bigColor={vedicShift ? INK.gold : undefined}
          line={vedicShift
            ? <>인도식으로 보면 서양보다 한 칸 앞, <b>{SIGNS[world.vedic.sun.sign]}</b>가 나와요.</>
            : <>인도식으로 봐도 서양과 같은 <b>{SIGNS[world.vedic.sun.sign]}</b>에 남았어요.</>}
          what={<>인도 점성술(베딕)은 실제 별이 보이는 자리를 기준으로 해서, 서양 별자리보다 날짜로 치면 24일쯤 밀려요. 인도 이름으로는 <b>{RASHI[world.vedic.sun.sign]}</b>예요.
            {world.vedic.nakshatra !== null && <> 인도는 달이 지나는 길을 27칸으로도 나누는데, 너는 <b>{NAKSHATRA[world.vedic.nakshatra]}</b> 칸이에요.{world.vedic.nakshatraNear && " 칸 경계 근처라 시각에 따라 바뀔 수 있어요."}</>}
          </>}
        >
          {world.vedic.nakshatra !== null && (
            <p style={{ margin: "6px 0 0", fontFamily: SANS, fontSize: 13.5, color: INK.ink70, lineHeight: 1.6, wordBreak: "keep-all" }}>
              달 기준으로는 &lsquo;{NAKSHATRA_LINE[world.vedic.nakshatra]}&rsquo; 사람
            </p>
          )}
        </SysCard>

        <SysCard
          glyph={<Glyph><SvgGlyph kind="maya" /></Glyph>}
          label="마야 달력"
          big={<>{MAYA_SIGN[world.maya.sign]}의 날 <span style={{ fontSize: 16, color: INK.ink45 }}>{world.maya.number}</span></>}
          line={MAYA_LINE[world.maya.sign]}
          what={<>마야 사람들은 260일이 한 바퀴인 달력을 썼어요. 스무 가지 날 이름과 1~13 숫자가 함께 돌아서, 태어난 날마다 이름이 붙어요. 원래 이름은 <b>{MAYA_SIGN_NATIVE[world.maya.sign]}</b>, 13일 주기 중 {world.maya.number}번째 날이에요.</>}
        />

        <SysCard
          glyph={<Glyph><GlyphText size={22}>{world.lifePath}</GlyphText></Glyph>}
          label="숫자로 본 나"
          big={<>{world.lifePath}번 사람</>}
          line={LIFE_PATH_LINE[world.lifePath]}
          what={<>서양의 수비학이에요. 생년월일 숫자({birth.year}{pad2(birth.month)}{pad2(birth.day)})를 한 자리가 될 때까지 계속 더해서 나온 수예요.{world.lifePath > 9 && " 11·22·33은 특별한 수라 더하지 않고 그대로 둬요."}</>}
        />

        <SysCard
          glyph={<Glyph><AnimalIcon branch={BRANCHES[zodiac[0].branch] as Branch} size={28} /></Glyph>}
          label="나라마다 띠"
          big={<>{krAnimal}띠</>}
          line={otherAnimals.length
            ? <>{otherAnimals.map(z => `${COUNTRY_KO[z.country]}에선 ${z.animal}띠`).join(", ")}예요.</>
            : <>중국·일본·베트남에서도 같은 {krAnimal}띠예요.</>}
          what={<>띠가 바뀌는 날이 나라마다 달라요. 한국 사주는 입춘, 중국·베트남은 설날, 일본은 1월 1일에 바뀌어요. 그래서 1~2월생은 나라마다 띠가 다를 수 있어요. 베트남은 토끼 대신 고양이, 소 대신 물소예요.</>}
        >
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 4, marginTop: 8 }}>
            {zodiac.map(z => (
              <div key={z.country} style={{ textAlign: "center" }}>
                <div style={{ fontFamily: SANS, fontSize: 12, color: INK.ink45 }}>{COUNTRY_KO[z.country]}</div>
                <div style={{ fontFamily: SERIF, fontSize: 16, fontWeight: 600, color: z.animal !== krAnimal ? INK.gold : INK.ink }}>{z.animal}</div>
              </div>
            ))}
          </div>
        </SysCard>
      </div>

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

// 시(時) — 두 시간씩. 자시는 23~1시
const HOUR_RANGE: Record<string, string> = {
  자: "밤 11시~새벽 1시", 축: "새벽 1~3시", 인: "새벽 3~5시", 묘: "아침 5~7시", 진: "아침 7~9시", 사: "오전 9~11시",
  오: "낮 11시~1시", 미: "오후 1~3시", 신: "오후 3~5시", 유: "저녁 5~7시", 술: "저녁 7~9시", 해: "밤 9~11시",
};

const anyDiff = (d: [boolean, boolean]) => d[0] || d[1];

/** 바뀐 도시 하나 — 무엇이 왜 바뀌었는지 쉬운 말로 */
function changeStory(home: FourPillars, r: WorldBirthRow): { what: string; why: string } {
  const d = r.changed;
  const parts: string[] = [];
  if (anyDiff(d.day)) {
    const v = DAY_MASTER_PROFILE[r.fp.day.stem];
    parts.push(`나를 나타내는 일주가 ${home.day.stem}${home.day.branch}에서 ${r.fp.day.stem}${r.fp.day.branch}로 바뀌어요. ${v.vibe}`);
  }
  if (anyDiff(d.hour) && home.hour && r.fp.hour) {
    const hb = home.hour.branch, nb = r.fp.hour.branch;
    parts.push(hb !== nb
      ? `태어난 시가 ${hb}시(${HOUR_RANGE[hb]})에서 ${nb}시(${HOUR_RANGE[nb]})로 바뀌어요. 시는 나이 들어서의 나와 자녀를 보는 자리예요.`
      : `태어난 시 글자가 ${home.hour.stem}${hb}에서 ${r.fp.hour.stem}${nb}로 바뀌어요. 시는 나이 들어서의 나와 자녀를 보는 자리예요.`);
  }
  if (anyDiff(d.month)) parts.push(`태어난 달 글자가 ${home.month.stem}${home.month.branch}에서 ${r.fp.month.stem}${r.fp.month.branch}로, 계절 기운이 달라져요.`);
  if (anyDiff(d.year)) parts.push(`띠 글자까지 ${home.year.branch}에서 ${r.fp.year.branch}로 바뀌어요.`);
  const why = r.solarTime
    ? `현지 시계는 ${pad2(r.local.hour)}:${pad2(r.local.minute)}인데, 그곳 해 위치로 다시 재면 ${pad2(r.solarTime.hour)}:${pad2(r.solarTime.minute)}이라서요.`
    : `현지 시계로 ${r.local.month}월 ${r.local.day}일 ${pad2(r.local.hour)}:${pad2(r.local.minute)}이라서요.`;
  return { what: parts.join(" "), why };
}

function CityChip({ name, count, active, onClick }: { name: string; count: number; active: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} style={{
      display: "inline-flex", alignItems: "center", gap: 6, minHeight: 40, padding: "0 12px", borderRadius: 999, cursor: "pointer",
      fontFamily: SANS, fontSize: 14, fontWeight: active ? 700 : 500,
      border: `1px solid ${active ? INK.gold : count ? "rgb(var(--sj-gold-rgb) / 0.35)" : INK.hair}`,
      background: active ? "rgb(var(--sj-gold-rgb) / 0.14)" : "transparent",
      color: active ? INK.gold : count ? INK.ink : INK.ink70,
    }}>
      {name}
      {count > 0 && <span style={{ fontSize: 12, fontWeight: 700, color: INK.gold }}>{count}</span>}
    </button>
  );
}

/** 고른 도시 한 곳 — "그곳에서 태어난 너" */
function CityStory({ home, r, mode, birth }: { home: WorldBirthResult["home"]; r: WorldBirthRow; mode: WorldMode; birth: Birth }) {
  const st = changeStory(home.fp, r);
  const risingSame = r.rising.sign === home.rising.sign;
  return (
    <div style={{ ...card, padding: "18px 18px 16px" }} aria-live="polite">
      <div style={{ fontFamily: SANS, fontSize: 13, color: INK.ink45, fontWeight: 600 }}>{r.city.country}</div>
      <div style={{ fontFamily: SERIF, fontSize: 22, fontWeight: 600, lineHeight: 1.3, marginTop: 2 }}>{r.city.name}에서 태어난 너</div>
      <p style={{ margin: "6px 0 0", fontFamily: SANS, fontSize: 13.5, color: INK.ink70, lineHeight: 1.6, wordBreak: "keep-all" }}>
        {mode === "clock"
          ? <>그곳 시계로 {birth.month}월 {birth.day}일 {pad2(r.local.hour)}:{pad2(r.local.minute)}</>
          : <>네가 태어난 그 순간, 그곳 시계는 {r.local.month}월 {r.local.day}일 {pad2(r.local.hour)}:{pad2(r.local.minute)}</>}
        {r.solarTime && <> · 해 기준으론 {pad2(r.solarTime.hour)}:{pad2(r.solarTime.minute)}</>}
        {r.city.note && <> · {r.city.note}</>}
      </p>

      <div style={{ marginTop: 14, paddingTop: 12, borderTop: `1px solid ${INK.hair}` }}>
        <div style={{ fontFamily: SANS, fontSize: 13, color: INK.ink45, fontWeight: 600 }}>사주</div>
        <p style={{ margin: "4px 0 0", fontFamily: SANS, fontSize: 15, color: INK.ink, lineHeight: 1.6, wordBreak: "keep-all" }}>
          {r.changed.count > 0
            ? <>{st.what}</>
            : <>여덟 글자가 한국과 똑같아요. 그곳 해 기준으로 재도 같은 시(時) 안에 들어가서요.</>}
        </p>
        <div style={{ marginTop: 8, display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
          <Pillars fp={r.fp} diff={r.changed} />
          <span style={{ fontFamily: SANS, fontSize: 12, color: INK.ink45 }}>시 · 일 · 월 · 년{r.changed.count > 0 && " · 금색이 바뀐 글자"}</span>
        </div>
      </div>

      <div style={{ marginTop: 14, paddingTop: 12, borderTop: `1px solid ${INK.hair}` }}>
        <div style={{ fontFamily: SANS, fontSize: 13, color: INK.ink45, fontWeight: 600 }}>첫인상 별자리</div>
        <p style={{ margin: "4px 0 0", fontFamily: SANS, fontSize: 15, color: INK.ink, lineHeight: 1.6, wordBreak: "keep-all" }}>
          <b style={{ color: risingSame ? INK.ink : INK.gold }}>{SIGNS[r.rising.sign]}</b> · {SIGN_LINE[r.rising.sign]}
          {!risingSame && <span style={{ color: INK.ink45 }}> (한국에선 {SIGNS[home.rising.sign]})</span>}
        </p>
        {r.sun.sign !== home.sun.sign && (
          <p style={{ margin: "4px 0 0", fontFamily: SANS, fontSize: 14, color: INK.ink70, lineHeight: 1.6 }}>
            날짜가 바뀌어서 내 별자리도 <b style={{ color: INK.gold }}>{SIGNS[r.sun.sign]}</b>가 돼요.
          </p>
        )}
      </div>
    </div>
  );
}

function WorldBirth({ res }: { res: Result }) {
  const [mode, setMode] = useState<WorldMode>("clock");
  const [index, setIndex] = useState<SeolgiIndex | null>(seolgiCache);
  const [shareState, setShareState] = useState<string | null>(null);
  const [selId, setSelId] = useState<string | null>(null);
  const wide = useWide();
  useEffect(() => { if (!index) loadSeolgi().then(setIndex).catch(() => {}); }, [index]);

  const b = res.birth;
  const sim: WorldBirthResult | null = useMemo(() => {
    if (!index || b.hour === null) return null;
    return simulateWorldBirth(index, { year: b.year, month: b.month, day: b.day, hour: b.hour, minute: b.minute, sex: b.sex, longitudeE: b.longitudeE, dayBoundaryRule: b.dayBoundaryRule }, mode);
  }, [index, b, mode]);

  if (!sim) return null;
  const changedRows = sim.rows.filter(r => r.changed.count > 0).sort((a, c) => c.changed.count - a.changed.count);
  const sameRows = sim.rows.filter(r => r.changed.count === 0);
  // 고른 도시 (모드가 바뀌면 같은 도시의 새 결과로). 처음엔 가장 많이 바뀌는 곳
  const sel = sim.rows.find(r => r.city.id === selId) ?? biggestTwist(sim.rows) ?? sim.rows[0] ?? null;

  function choose(r: WorldBirthRow) {
    setSelId(r.city.id);
    track("saju_world_city", { city: r.city.id, changed: r.changed.count });
  }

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
    <div style={{ marginTop: 40 }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: 12, marginBottom: 12 }}>
        <div style={{ minWidth: 0, flex: "1 1 320px" }}>
          <h2 style={{ fontFamily: SERIF, fontSize: 22, fontWeight: 600, margin: "0 0 4px" }}>다른 곳에서 태어났다면, 너는?</h2>
          <p style={{ margin: 0, fontFamily: SANS, fontSize: 14, color: INK.ink70, lineHeight: 1.6, wordBreak: "keep-all" }}>
            사주는 시계가 아니라 <b style={{ color: INK.ink }}>그곳의 해 위치</b>로 태어난 시각을 다시 재요. 그래서 나라가 바뀌면 사주 글자가 바뀌기도 해요.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flex: wide ? "0 0 360px" : "1 1 100%" }}>
          <button type="button" style={toggle(mode === "clock")} aria-pressed={mode === "clock"} onClick={() => pick("clock")}>그 나라 시계로 같은 시각</button>
          <button type="button" style={toggle(mode === "instant")} aria-pressed={mode === "instant"} onClick={() => pick("instant")}>같은 순간 다른 곳</button>
        </div>
      </div>

      <p style={{ margin: "0 0 14px", fontFamily: SERIF, fontSize: 19, fontWeight: 600, lineHeight: 1.45, wordBreak: "keep-all" }}>
        {changedRows.length === 0
          ? `${sim.rows.length}곳 어디서 태어나도 여덟 글자가 그대로예요.`
          : <>{sim.rows.length}곳 중 <span style={{ color: INK.gold }}>{changedRows.length}곳</span>에서 사주가 바뀌고, {sameRows.length}곳은 그대로예요.</>}
        <span style={{ display: "block", fontFamily: SANS, fontSize: 13.5, fontWeight: 400, color: INK.ink70, marginTop: 4 }}>
          {mode === "clock"
            ? `그 나라 시계로 ${b.month}월 ${b.day}일 ${pad2(b.hour!)}:${pad2(b.minute)}에 태어났다고 치고 계산했어요.`
            : "네가 태어난 바로 그 순간, 다른 도시에서 태어난 아이라고 치고 계산했어요."}
        </span>
      </p>

      {/* 도시 고르기 — 왼쪽에서 도시를 고르면 오른쪽에 '그곳에서 태어난 너' 한 장 (넓은 화면은 나란히) */}
      <div style={{ display: "grid", gridTemplateColumns: wide ? "minmax(0, 0.9fr) minmax(0, 1.1fr)" : "minmax(0, 1fr)", gap: wide ? 24 : 14, alignItems: "start" }}>
        <div>
          {changedRows.length > 0 && (
            <>
              <div style={{ fontFamily: SANS, fontSize: 13, color: INK.ink45, fontWeight: 600, marginBottom: 6 }}>사주가 바뀌는 곳</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 14 }}>
                {changedRows.map(r => (
                  <CityChip key={r.city.id} name={r.city.name} count={r.changed.count} active={sel?.city.id === r.city.id} onClick={() => choose(r)} />
                ))}
              </div>
            </>
          )}
          {sameRows.length > 0 && (
            <>
              <div style={{ fontFamily: SANS, fontSize: 13, color: INK.ink45, fontWeight: 600, marginBottom: 6 }}>그대로인 곳</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {sameRows.map(r => (
                  <CityChip key={r.city.id} name={r.city.name} count={0} active={sel?.city.id === r.city.id} onClick={() => choose(r)} />
                ))}
              </div>
            </>
          )}
        </div>
        {sel && <CityStory home={sim.home} r={sel} mode={mode} birth={b} />}
      </div>

      <details style={{ marginTop: 16 }}>
        <summary style={{ cursor: "pointer", fontFamily: SANS, fontSize: 14, color: INK.gold, minHeight: 40, display: "flex", alignItems: "center" }}>
          {sim.rows.length}곳 전부 여덟 글자로 보기
        </summary>
        <ul style={{ listStyle: "none", margin: "4px 0 0", padding: 0, borderTop: `1px solid ${INK.hair}`, display: "grid", gridTemplateColumns: wide ? "repeat(2, minmax(0, 1fr))" : "minmax(0, 1fr)", columnGap: 24 }}>
          <li style={{ padding: "10px 2px", borderBottom: `1px solid ${INK.hair}` }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
              <span style={{ fontFamily: SANS, fontSize: 15, fontWeight: 700 }}>한국 <span style={{ fontWeight: 400, fontSize: 13, color: INK.ink45 }}>지금 네 사주</span></span>
              <Pillars fp={sim.home.fp} diff={NO_DIFF} />
            </div>
            <div style={{ fontFamily: SANS, fontSize: 12.5, color: INK.ink45, marginTop: 2 }}>시 · 일 · 월 · 년 순 · 첫인상 별자리 {SIGNS[sim.home.rising.sign]}</div>
          </li>
          {sim.rows.map(r => (
            <li key={r.city.id} style={{ padding: "10px 2px", borderBottom: `1px solid ${INK.hair}` }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
                <span style={{ fontFamily: SANS, fontSize: 15, fontWeight: 700 }}>
                  {r.city.name} <span style={{ fontWeight: 400, fontSize: 13, color: INK.ink45 }}>{r.city.country}</span>
                </span>
                <Pillars fp={r.fp} diff={r.changed} />
              </div>
              <div style={{ fontFamily: SANS, fontSize: 12.5, color: INK.ink45, marginTop: 2, wordBreak: "keep-all" }}>
                현지 {pad2(r.local.hour)}:{pad2(r.local.minute)}
                {r.solarTime && <> · 해 기준 {pad2(r.solarTime.hour)}:{pad2(r.solarTime.minute)}</>}
                {" · "}첫인상 별자리 {SIGNS[r.rising.sign]}
                {mode === "clock" && r.sun.sign !== sim.home.sun.sign && <> · 별자리 {SIGNS[r.sun.sign]}</>}
              </div>
            </li>
          ))}
        </ul>
        <p style={{ margin: "10px 0 0", fontFamily: SANS, fontSize: 12.5, color: INK.ink45, lineHeight: 1.6, wordBreak: "keep-all" }}>
          금색 글자가 한국 사주와 달라진 글자예요. 나라별 표준시·서머타임은 그 해 기준으로 계산했고, 첫인상 별자리(상승궁)는 도시 위도·경도로 계산했어요.
        </p>
      </details>

      <details style={{ marginTop: 4 }}>
        <summary style={{ cursor: "pointer", fontFamily: SANS, fontSize: 14, color: INK.gold, minHeight: 40, display: "flex", alignItems: "center" }}>
          무엇이 실제 계산이고 무엇이 재미인가요?
        </summary>
        <p style={{ margin: "4px 0 0", fontFamily: SANS, fontSize: 13.5, color: INK.ink70, lineHeight: 1.7, wordBreak: "keep-all", maxWidth: 760 }}>
          별자리 위치, 해 기준 시각, 나라별 표준시·서머타임, 마야 달력 날짜는 천문 계산과 달력 규칙으로 정확히 계산해요.
          &lsquo;리더 안 하면 불안한 타입&rsquo; 같은 한 줄 풀이는 전통 해석을 재미로 줄인 말이라, 예언이나 진단이 아니에요.
        </p>
      </details>

      <div style={{ marginTop: 20, maxWidth: 360 }}>
        <GoldButton onClick={share}>{canShareImageFile() ? "스토리 카드로 공유" : "카드 사진으로 저장"}</GoldButton>
        {shareState && <p role="status" style={{ margin: "8px 0 0", fontFamily: SANS, fontSize: 13.5, color: INK.ink70 }}>{shareState}</p>}
      </div>
    </div>
  );
}
