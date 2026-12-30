"use client";

/**
 * 세계 운세 (/saju/world) — 같은 생일을 다른 나라 방식으로, 그리고 다른 나라에서 태어났다면.
 * 계산은 전부 브라우저에서 끝난다 (seolgi.json + 사주 엔진 + world.ts). AI 를 부르지 않고 생일을 서버에 보내지 않는다.
 * 이 기기에 기억해 둔 생일(saju:birth:v1)이 있으면 폼을 채우고 바로 보여 준다.
 *
 * 한지 디자인 (2026-12-24, docs/saju-hanji-spec.md): 바깥 틀은 page.tsx 의 HanjiPage. 흰 카드·알약 칩·남색 비단 그림을 걷고
 * 편(붓 자국 + 붉은 한자 표식)으로 나눈다. 테두리 칸은 대표 방식 하나. 시간은 시진 표(SijinChart)로 고른다.
 * 강조색은 이 사람 일간 오행 색 하나(--sj-accent). 계산·분석 이벤트는 그대로다.
 */
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { sajuAccentVars } from "@/components/saju-ui";
import { track } from "@/lib/analytics";
import { canShareImageFile, shareImage } from "@/lib/share-image";
import { BirthDateInput } from "./saju-birth-input";
import { GoldButton } from "./saju-compat-ui";
import { HanjiCtx } from "./saju-hanji-panel";
import { SijinChart, sijinIndex } from "./saju-sijin";
import {
  HANJI, HANJI_BLOCK, HANJI_EL, HANJI_FRAME, HANJI_TYPE,
  HanjiChapter, HanjiDivider, HanjiLead, HanjiNote, HanjiPrice, HanjiTable,
  hanjiButton, hanjiCell, hanjiChoice, hanjiField, hanjiFieldLabel, hanjiFold, hanjiHanja, smallAnimal,
} from "./saju-hanji";
import { buildSeolgiIndex, type SeolgiIndex, type SeolgiRow } from "@/lib/saju/seolgi-loader";
import { computeFourPillars, fromKST, type FourPillars } from "@/lib/saju/engine";
import { lunarToSolar } from "@/lib/saju/lunar";
import { loadRemembered } from "@/lib/saju/remember";
import { calcErrorText, loadSeolgi, seolgiReady } from "@/lib/saju/seolgi-client";
import { isShown, loadView, markShown, saveView } from "@/lib/saju/viewing";
import { STEM_DATA, BRANCHES, type Branch } from "@/lib/saju/constants";
import { DAY_MASTER_PROFILE } from "@/lib/saju/interpret";
import {
  worldReading, zodiacByCountry, SIGNS, SIGN_LINE, signElement, RASHI, NAKSHATRA, NAKSHATRA_LINE,
  MAYA_SIGN, MAYA_SIGN_NATIVE, MAYA_LINE, LIFE_PATH_LINE, ANIMAL_LINE, type WorldReading, type ZodiacRow,
} from "@/lib/saju/world";
import { simulateWorldBirth, biggestTwist, WORLD_CITIES, type WorldMode, type WorldBirthResult, type WorldBirthRow, type PillarDiff } from "@/lib/saju/world-birth";
import { worldCode } from "@/lib/saju/world-card";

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

// 바뀐 글자·좋은 것 강조는 이 사람 일간 오행 색 하나. 붉은색(HANJI.seal)은 표식과 틀린 입력 알림에만
const ACCENT = "var(--sj-accent, var(--sj-gold))";
const label = hanjiFieldLabel();
const labelHint = { fontWeight: 400, color: HANJI.ink3 } as const;
const alertLine = { ...HANJI_TYPE.sub, margin: "8px 0 0", color: HANJI.seal } as const;
/** 접기 줄 — <details> 의 <summary> 에 얹는다 (기본 세모는 감춘다) */
const foldSummary = { ...hanjiFold(), listStyle: "none" } as const;
/** 글 속 강조 — 굵게만 */
const strong = { color: HANJI.ink, fontWeight: 700 } as const;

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
  const [form, setF] = useState<Form>(EMPTY);
  const f = form;
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [res, setRes] = useState<Result | null>(null);
  // 결과가 있으면 폼은 접는다. '생일 바꾸기'·'시각 넣기'·'친구 생일도 넣어 보기'로 다시 연다
  const [editing, setEditing] = useState(false);
  // 분까지 아는 사람만 여는 숫자 칸
  const [exact, setExact] = useState(false);

  // 이 기기에 기억해 둔 생일이 있으면 바로 보여 준다
  useEffect(() => {
    // 결과 주소(?r=1)로 돌아왔으면 보던 입력이 먼저다 (lib/saju/viewing.ts)
    if (isShown(new URLSearchParams(window.location.search))) {
      const v = loadView("world");
      if (v) { setF(v.form); void submit(v.form); return; }
      markShown("replace", false);
    }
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
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const y = parseInt(f.year, 10), m = parseInt(f.month, 10), d = parseInt(f.day, 10);
  const timeOk = f.unknownHour || /^\d{2}:\d{2}$/.test(f.time);
  const ready = !!y && !!m && !!d && f.sex !== "" && timeOk;
  const pickedSi = /^\d{2}:\d{2}$/.test(f.time) ? sijinIndex(f.time.slice(0, 2), f.time.slice(3, 5)) : null;

  /** back: 돌아와서 되살리는 입력 — 다시 세지 않는다 */
  async function submit(back?: Form) {
    const f = back ?? form;
    const y = parseInt(f.year, 10), m = parseInt(f.month, 10), d = parseInt(f.day, 10);
    if (!back) setTried(true);
    if ((!back && !ready) || busy || f.sex === "") return;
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
      saveView("world", { form: f });
      markShown("replace");
      if (!back) track("saju_world_view", { hour_known: hour !== null, prefill: false });
      requestAnimationFrame(() => document.getElementById("world-result")?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (e) {
      setErr(calcErrorText(e, "이 날짜는 계산할 수 없어요. 1900년부터 2100년 사이로 넣어 주세요."));
    } finally { setBusy(false); }
  }

  function openForm(focusTime?: boolean) {
    setEditing(true);
    if (focusTime) {
      setTried(false);
      setF(prev => ({ ...prev, unknownHour: false }));
    }
    // 폼이 그려진 다음에 그 자리로. 시각을 넣으러 왔으면 시진 표가 보이게
    requestAnimationFrame(() => {
      document.getElementById(focusTime ? "world-time-label" : "world-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function friend() {
    setF(EMPTY);
    setTried(false);
    setErr(null);
    setExact(false);
    openForm(false);
    track("saju_world_friend", {});
  }

  return (
    <HanjiCtx.Provider value={true}>
      {(!res || editing) && (
        <div id="world-form" style={{ scrollMarginTop: 96 }}>
          <h2 style={{ ...HANJI_TYPE.head, margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
            {res ? "생일 바꾸기" : "생일 넣기"} <HanjiPrice price={null} />
          </h2>
          <HanjiNote style={{ marginTop: 8 }}>계산은 이 기기 안에서 끝나요. 생년월일을 서버에 보내거나 저장하지 않아요.</HanjiNote>

          <div role="group" aria-label="달력" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 22 }}>
            <button type="button" style={hanjiChoice(f.calType === "solar")} aria-pressed={f.calType === "solar"} onClick={() => setF({ ...f, calType: "solar", isLeapMonth: false })}>양력</button>
            <button type="button" style={hanjiChoice(f.calType === "lunar")} aria-pressed={f.calType === "lunar"} onClick={() => setF({ ...f, calType: "lunar" })}>음력</button>
          </div>

          <label htmlFor="world-birth" style={{ ...label, marginTop: 22 }}>생년월일 8자리</label>
          <BirthDateInput id="world-birth" year={f.year} month={f.month} day={f.day} calType={f.calType} isLeapMonth={f.isLeapMonth}
            minYear={1900} forceShowError={tried} nextId="world-time" inputStyle={hanjiField()}
            onChange={p => setF(prev => ({ ...prev, ...p }))} />
          {f.calType === "lunar" && (
            <button type="button" aria-pressed={f.isLeapMonth} onClick={() => setF({ ...f, isLeapMonth: !f.isLeapMonth })}
              style={{ ...hanjiChoice(f.isLeapMonth), marginTop: 10 }}>윤달에 태어났어요</button>
          )}

          <p id="world-time-label" style={{ ...label, margin: "22px 0 8px", scrollMarginTop: 96 }}>
            태어난 시간 <span style={labelHint}>· 해당하는 때를 눌러 고르세요</span>
          </p>
          <SijinChart picked={pickedSi} unknown={f.unknownHour} labelledBy="world-time-label" unknownNote="시간 없이 보기"
            onPick={(h, mm) => setF(prev => ({ ...prev, unknownHour: false, time: `${pad2(parseInt(h, 10))}:${mm}` }))}
            onUnknown={() => setF(prev => ({ ...prev, unknownHour: true, time: "" }))} />
          <HanjiNote style={{ marginTop: 8 }}>시간이 있어야 다른 나라에서 여덟 글자가 바뀌는지 볼 수 있어요.</HanjiNote>
          <button type="button" aria-expanded={exact} onClick={() => setExact(o => !o)} style={hanjiFold()}>
            분까지 정확히 알아요 {exact ? "▴" : "▾"}
          </button>
          {exact && (
            <>
              <label htmlFor="world-time" style={label}>태어난 시각 <span style={labelHint}>· 첫인상 별자리는 분 단위로 갈려요</span></label>
              <input id="world-time" type="time" value={f.time}
                onChange={e => setF({ ...f, time: e.target.value, unknownHour: e.target.value ? false : f.unknownHour })} style={hanjiField()} />
            </>
          )}
          {tried && !timeOk && <p role="alert" style={alertLine}>태어난 때를 고르거나 &lsquo;모름&rsquo;을 눌러 주세요.</p>}

          <p style={{ ...label, margin: "22px 0 8px" }}>성별</p>
          <div role="radiogroup" aria-label="성별" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            {([["female", "여자"], ["male", "남자"]] as const).map(([v, text]) => (
              <button key={v} type="button" role="radio" aria-checked={f.sex === v} onClick={() => setF({ ...f, sex: v })}
                style={{ ...hanjiChoice(f.sex === v), minHeight: 52, fontFamily: HANJI.serif, fontSize: 16 }}>{text}</button>
            ))}
          </div>
          {tried && f.sex === "" && <p role="alert" style={alertLine}>성별을 골라 주세요.</p>}

          <div style={{ marginTop: 22 }}>
            <GoldButton onClick={() => { void submit(); }} disabled={busy}>{busy ? "계산하는 중이에요" : "나라마다 보기"}</GoldButton>
          </div>
          {err && <p role="alert" style={{ ...alertLine, margin: "10px 0 0" }}>{err}</p>}
          {res && (
            <button type="button" onClick={() => setEditing(false)} style={{ ...hanjiFold(), marginTop: 6, textDecoration: "underline", textUnderlineOffset: 3 }}>
              닫고 결과로 돌아가기
            </button>
          )}
          {res && <div style={{ marginTop: 34 }}><HanjiDivider /></div>}
        </div>
      )}

      {res && <WorldResult res={res} editing={editing} onEdit={openForm} onFriend={friend} />}
    </HanjiCtx.Provider>
  );
}

/* ── 결과 ──
 * 2026-12-22 1차: 방식마다 카드 한 장, 용어 설명은 '이게 뭐야?' 안에.
 * 2026-12-22 2차 (사용자 리뷰): "같은 것 → 다른 것 → 왜 다른지"가 보여야 한다.
 *   1) 맨 위에 실제 계산값으로만 쓴 요약 한 줄 + 생일 바꾸기
 *   2) 도시 비교를 위로 — 연·월·일·시 네 칸을 한국과 나란히, 바뀐 칸만 강조색, 왜 바뀌는지 한 줄은 접지 않는다
 *   3) 방식은 대표 1 + 보조 5, 방식마다 '어디서나 그대로 / 나라마다 바뀜'
 *   4) 끝은 친구 생일 → 공유 → 자주 묻는 질문
 * 2026-12-24 한지: 편 둘(태어난 곳을 바꾸면 / 같은 생일, 여섯 가지 방식). 대표 방식만 겹테두리 칸, 나머지는 여백으로 나눈다.
 * 문구 원칙: 시만 바뀌면 '말년·자녀 자리'까지만. 성격이 바뀐다는 말, 지어낸 통계, 근거 없는 '희귀' 같은 말은 쓰지 않는다.
 * 색: 강조는 일간 오행 색 하나, 오행 색은 사주 글자에만. 국기 이모지는 윈도우에서 깨져서 쓰지 않는다.
 */

/** 방식 표식 — 한자 한 글자를 그림 삼아 크게 (西·印·曆). 선으로 그은 아이콘 대신 */
function Mark({ children, color }: { children: React.ReactNode; color?: string }) {
  return (
    <span aria-hidden style={{ flexShrink: 0, width: 46, textAlign: "center", fontFamily: HANJI.serif, fontSize: 34, fontWeight: 700, lineHeight: 1, color: color ?? HANJI.ink }}>
      {children}
    </span>
  );
}

/** 방식 옆 표시 — 각 도시에서 같은 날 같은 시각에 태어난 경우 기준 */
interface Tag { changes: boolean | null; text: string }

function TagText({ tag }: { tag: Tag }) {
  return (
    <span style={{ ...HANJI_TYPE.tail, flexShrink: 0, whiteSpace: "nowrap", fontWeight: tag.changes ? 700 : 400, color: tag.changes ? ACCENT : HANJI.ink3 }}>{tag.text}</span>
  );
}

/** 방식 하나 = 한 덩어리. lead 면 이 화면에 하나뿐인 겹테두리 칸 */
function SysBlock({ glyph, label: l, big, bigColor, line, what, tag, lead, children }: {
  glyph: React.ReactNode; label: string; big: React.ReactNode; bigColor?: string; line: React.ReactNode;
  what: React.ReactNode; tag: Tag; lead?: boolean; children?: React.ReactNode;
}) {
  return (
    <div style={lead ? { ...HANJI_FRAME, padding: "24px 20px 14px" } : HANJI_BLOCK}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        {glyph}
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
            <span style={HANJI_TYPE.sub}>{l}</span>
            <TagText tag={tag} />
          </div>
          <div style={{ ...(lead ? HANJI_TYPE.title : HANJI_TYPE.value), color: bigColor ?? HANJI.ink, marginTop: 2 }}>{big}</div>
        </div>
      </div>
      <p style={{ ...(lead ? HANJI_TYPE.body : HANJI_TYPE.desc), margin: "12px 0 0" }}>{line}</p>
      {children}
      <details style={{ marginTop: 4 }}>
        <summary style={foldSummary}>이게 뭐예요? ▾</summary>
        <div style={{ ...HANJI_TYPE.sub, paddingBottom: 6 }}>{what}</div>
      </details>
    </div>
  );
}

const COUNTRY_KO: Record<ZodiacRow["country"], string> = { kr: "한국", cn: "중국", jp: "일본", vn: "베트남" };

type SysKey = "saju" | "west" | "india" | "maya" | "num" | "zodiac";

/**
 * 대표 방식 고르기 — 이 사람에게 차이가 가장 큰 방식 (규칙, AI 없음).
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

function WorldResult({ res, editing, onEdit, onFriend }: { res: Result; editing: boolean; onEdit: (focusTime?: boolean) => void; onFriend: () => void }) {
  const { fp, world, zodiac, birth } = res;
  const [mode, setMode] = useState<WorldMode>("instant");
  const [index, setIndex] = useState<SeolgiIndex | null>(seolgiReady);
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
  // 일본 멧돼지·베트남 물소·염소처럼 같은 동물을 다르게 부르는 건 번역 차이라 띠 칸 안 작은 메모로만.
  const meaningful = (z: ZodiacRow) => z.branch !== zodiac[0].branch || ANIMAL_LINE[z.animal] !== ANIMAL_LINE[krAnimal];
  const otherYear = zodiac.slice(1).filter(meaningful);
  const nameOnly = zodiac.slice(1).filter(z => !meaningful(z) && z.animal !== krAnimal);

  // '그대로 / 바뀜'은 지금 고른 계산 기준(sim)으로. 바뀌면 어느 도시에서 무엇으로 바뀌는지 한 줄로 보여 준다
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
    setShareState("카드를 만드는 중이에요");
    const r = await shareImage(`/api/saju/og?variant=world&w=${code}&fmt=tall`, `나라마다-다른-나.png`, "나라마다 다른 나");
    setShareState(r === "saved" ? "사진으로 저장했어요" : r === "failed" ? "카드를 못 만들었어요. 잠시 뒤 다시 눌러 주세요." : null);
    if (r === "shared" || r === "saved") track("saju_world_share", { via: r, mode });
  }

  // ── 1) 요약 한 줄 — 실제 계산값으로만. 명사로 끝나는 짧은 말
  const changedN = sim ? sim.rows.filter(r => r.changed.count > 0).length : 0;
  let headline: React.ReactNode;
  let sub: React.ReactNode = null;
  if (sim) {
    headline = changedN === 0
      ? <>{sim.rows.length}곳 어디서나 그대로인 여덟 글자</>
      : <>{sim.rows.length}곳 중 <span style={{ color: ACCENT }}>{changedN}곳</span>에서 바뀌는 사주</>;
    sub = mode === "clock"
      ? <>15개 도시에서 똑같이 {birth.month}월 {birth.day}일 {koTime(birth.hour!, birth.minute)}에 태어난 경우예요.</>
      : <>한국에서 태어난 바로 그 순간, 다른 도시에서 태어난 경우예요.</>;
  } else if (!hourKnown) {
    // 뜻이 실제로 갈리는 차이에서만 고르고, 그래서 그 나라에선 어떻게 보는지 한 줄을 붙인다
    if (otherYear.length) {
      const groups = new Map<string, string[]>();
      for (const z of otherYear) groups.set(z.animal, [...(groups.get(z.animal) ?? []), COUNTRY_KO[z.country]]);
      const others = [...groups.entries()];
      headline = <>한국에선 {krAnimal}띠, {others.map(([a, cs]) => `${cs.join("·")}에선 ${a}띠`).join(", ")}</>;
      sub = <>띠 풀이로는 한국에선 {ANIMAL_LINE[krAnimal]}, {others.map(([a, cs]) => `${cs.join("·")}에선 ${ANIMAL_LINE[a]}`).join(", ")}이에요. 띠가 바뀌는 날과 동물이 나라마다 달라서 그래요.</>;
    } else if (vedicShift) {
      headline = <>서양에선 {SIGNS[sunSign]}, 인도에선 <span style={{ color: ACCENT }}>{SIGNS[vedicSign]}</span></>;
      sub = <>서양에선 {SIGN_LINE[sunSign]}, 인도에선 {SIGN_LINE[vedicSign]}이에요. 인도는 실제 별 위치를 기준으로 해서 한 칸 밀려요.</>;
    } else {
      headline = <>서양·인도 모두 {SIGNS[sunSign]}, 띠는 어디서나 {krAnimal}띠</>;
      sub = <>어느 방식이든 풀이는 같아요. {SIGN_LINE[sunSign]}이에요.</>;
    }
  } else {
    headline = <>계산하는 중</>;
  }

  const birthLabel = `${birth.year}년 ${birth.month}월 ${birth.day}일 ${hourKnown ? `${pad2(birth.hour!)}:${pad2(birth.minute)}` : "· 시간 모름"} · ${birth.sex === "female" ? "여" : "남"}`;

  // ── 3) 방식들
  const cards: Record<SysKey, (isLead: boolean) => React.ReactNode> = {
    saju: (isLead) => (
      <SysBlock key="saju" lead={isLead} tag={sajuTag}
        glyph={<Mark color={HANJI_EL[dayEl].ink}>{STEM_DATA[fp.day.stem].hanja}</Mark>}
        label="한국 사주"
        big={<Link href={`/saju/ilju/${encodeURIComponent(fp.day.stem + fp.day.branch)}`} style={{ color: "inherit", textDecoration: "none" }}>{fp.day.stem}{fp.day.branch}일주</Link>}
        bigColor={HANJI_EL[dayEl].ink}
        line={profile.vibe}
        what={<>태어난 해·달·날·시를 글자 두 개씩, 모두 여덟 글자로 바꿔 적어요. 그중 <b style={strong}>태어난 날의 두 글자(일주)</b>가 &lsquo;나&rsquo;를 나타내요. 띠는 입춘(2월 4일쯤)에 바뀌어요.</>}
      >
        <p style={{ ...HANJI_TYPE.sub, margin: "6px 0 0" }}>{profile.keyword.join(" · ")}</p>
      </SysBlock>
    ),
    west: (isLead) => (
      <SysBlock key="west" lead={isLead} tag={westTag}
        glyph={<Mark>西</Mark>}
        label="서양 별자리"
        big={SIGNS[sunSign]}
        line={<>{signElement(sunSign)}의 별자리라, {SIGN_LINE[sunSign]}이에요.{world.western.sun.nearCusp && " 별자리가 바뀌는 날 바로 옆이라 태어난 시각에 따라 갈려요."}</>}
        what={<>태어난 날 해가 하늘의 열두 칸 중 어디 있었는지로 정해요. 흔히 말하는 &lsquo;내 별자리&rsquo;가 이거예요.
          {world.western.moon && <> 달이 있던 칸은 <b style={strong}>속마음</b>을 보는 별자리인데, <b style={strong}>{SIGNS[world.western.moon.sign]}</b>{world.moonApprox ? "(대략)" : ""}예요.</>}
          {world.western.rising
            ? <> 태어난 순간 동쪽 지평선에 걸린 칸(상승궁)은 <b style={strong}>첫인상</b>을 보는데, <b style={strong}>{SIGNS[world.western.rising.sign]}</b>예요.</>
            : <> 첫인상 별자리(상승궁)는 태어난 시각이 있어야 나와요.</>}
        </>}
      >
        {westDiff && (
          <p style={{ ...HANJI_TYPE.sub, margin: "6px 0 0" }}>
            별자리 경계 바로 옆이라, {westDiff.city.name}에서 태어났다면 <b style={{ color: ACCENT }}>{SIGNS[westDiff.sun.sign]}</b>예요.
          </p>
        )}
        {(world.western.moon || world.western.rising) && (
          <p style={{ ...HANJI_TYPE.sub, margin: "6px 0 0", display: "flex", gap: 14, flexWrap: "wrap" }}>
            {world.western.moon && <span>속마음 <b style={strong}>{SIGNS[world.western.moon.sign]}</b></span>}
            {world.western.rising && <span>첫인상 <b style={strong}>{SIGNS[world.western.rising.sign]}</b></span>}
          </p>
        )}
      </SysBlock>
    ),
    // 인도는 서양과 다른 근거(달이 머문 27칸, 낙샤트라)를 먼저. 해 별자리는 서양과 비교 한 줄로만 (2026-12-22 사용자: "인도는 왜 또 똑같냐")
    india: (isLead) => {
      const nak = world.vedic.nakshatra;
      return (
        <SysBlock key="india" lead={isLead} tag={indiaTag}
          glyph={<Mark>印</Mark>}
          label="인도 점성술 · 달이 머문 칸"
          big={nak !== null ? NAKSHATRA[nak] : SIGNS[vedicSign]}
          line={nak !== null
            ? <>{nakLine(NAKSHATRA_LINE[nak])}{world.vedic.nakshatraNear && " 칸 경계 근처라 태어난 시각에 따라 바뀔 수 있어요."}</>
            : <>인도식 해 별자리는 {SIGNS[vedicSign]}예요.</>}
          what={<>인도 점성술(베딕)은 해보다 <b style={strong}>달</b>을 중요하게 봐요. 달이 한 달 동안 지나는 길을 27칸으로 나누고, 태어날 때 달이 있던 칸으로 사람을 읽어요. 별자리도 실제 별 위치를 기준으로 해서 서양보다 날짜로 24일쯤 밀려요. 인도 이름으로 해 별자리는 <b style={strong}>{RASHI[vedicSign]}</b>예요.</>}
        >
          <p style={{ ...HANJI_TYPE.sub, margin: "6px 0 0" }}>
            {vedicShift
              ? <>해 별자리는 서양보다 한 칸 앞인 <b style={{ color: ACCENT }}>{SIGNS[vedicSign]}</b>예요.</>
              : <>해 별자리는 인도식으로 봐도 같은 {SIGNS[vedicSign]}예요.</>}
            {indiaDiff && <> 다만 별자리 경계 바로 옆이라, {indiaDiff.city.name}에서 태어났다면 인도식 해 별자리는 <b style={{ color: ACCENT }}>{SIGNS[indiaDiff.vedicSun.sign]}</b>예요.</>}
          </p>
        </SysBlock>
      );
    },
    maya: (isLead) => (
      <SysBlock key="maya" lead={isLead} tag={SAME}
        glyph={<Mark>曆</Mark>}
        label="마야 달력"
        big={<>{MAYA_SIGN[world.maya.sign]}의 날 <span style={{ ...HANJI_TYPE.strong, color: HANJI.ink3 }}>{world.maya.number}</span></>}
        line={MAYA_LINE[world.maya.sign]}
        what={<>마야 사람들은 260일이 한 바퀴인 달력을 썼어요. 스무 가지 날 이름과 1~13 숫자가 함께 돌아서, 태어난 날마다 이름이 붙어요. 원래 이름은 <b style={strong}>{MAYA_SIGN_NATIVE[world.maya.sign]}</b>, 13일 주기 중 {world.maya.number}번째 날이에요.</>}
      />
    ),
    num: (isLead) => (
      <SysBlock key="num" lead={isLead} tag={SAME}
        glyph={<Mark>{world.lifePath}</Mark>}
        label="숫자로 본 나"
        big={<>{world.lifePath}번 사람</>}
        line={LIFE_PATH_LINE[world.lifePath]}
        what={<>서양의 수비학이에요. 생년월일 숫자({birth.year}{pad2(birth.month)}{pad2(birth.day)})를 한 자리가 될 때까지 계속 더해서 나온 수예요.{world.lifePath > 9 && " 11·22·33은 특별한 수라 더하지 않고 그대로 둬요."}</>}
      />
    ),
    zodiac: (isLead) => (
      <SysBlock key="zodiac" lead={isLead} tag={zodiacTag}
        glyph={
          // eslint-disable-next-line @next/next/no-img-element
          <img src={smallAnimal(BRANCHES[zodiac[0].branch] as Branch)} alt="" aria-hidden width={46} height={46} style={{ flexShrink: 0, display: "block", objectFit: "contain", mixBlendMode: "multiply" }} />
        }
        label="나라마다 띠"
        big={<>{krAnimal}띠</>}
        line={otherYear.length
          ? <>{otherYear.map(z => `${COUNTRY_KO[z.country]}에선 ${z.animal}띠라 ${ANIMAL_LINE[z.animal]}`).join(", ")}이에요. 한국 {krAnimal}띠는 {ANIMAL_LINE[krAnimal]}이고요.</>
          : <>중국·일본·베트남에서도 같은 {krAnimal}띠라, 풀이도 똑같이 {ANIMAL_LINE[krAnimal]}이에요.</>}
        what={<>띠가 바뀌는 날이 나라마다 달라요. 한국 사주는 입춘, 중국·베트남은 설날, 일본은 1월 1일에 바뀌어요. 그래서 1~2월생은 나라마다 띠가 다를 수 있어요. 베트남은 토끼 대신 고양이, 소 대신 물소예요.</>}
      >
        <HanjiTable style={{ marginTop: 12 }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))" }}>
            {zodiac.map((z, i) => (
              <div key={z.country} style={{ ...hanjiCell({ first: i === 0 }), padding: "8px 2px" }}>
                <div style={HANJI_TYPE.tail}>{COUNTRY_KO[z.country]}</div>
                <div style={{ ...HANJI_TYPE.strong, lineHeight: 1.4, color: meaningful(z) && z.country !== "kr" ? ACCENT : HANJI.ink }}>{z.animal}</div>
              </div>
            ))}
          </div>
        </HanjiTable>
        {nameOnly.length > 0 && (
          <p style={{ ...HANJI_TYPE.sub, margin: "8px 0 0" }}>
            {nameOnly.map(z => `${COUNTRY_KO[z.country]}은 같은 해를 ${z.animal}`).join(", ")}라고 불러요. 이름만 다르고 뜻은 같아요.
          </p>
        )}
      </SysBlock>
    ),
  };
  const order: SysKey[] = ["saju", "west", "india", "zodiac", "maya", "num"];
  const rest = order.filter(k => k !== lead);
  // 둘째 편의 한 줄 결론 — 여섯 방식 중 몇 가지가 나라마다 갈리는지 (위 표시와 같은 값)
  const variesN = [sajuTag, westTag, indiaTag, zodiacTag].filter(t => t.changes === true).length;

  return (
    <section id="world-result" aria-labelledby="world-result-h" style={{ ...sajuAccentVars(fp.day.stem), scrollMarginTop: 96 }}>
      {/* 첫 편 — 요약 한 줄 + 한국 vs 가장 많이 바뀐 도시 (시각 모르면 띠·별자리) */}
      <Compare
        birthLabel={birthLabel} headline={headline} sub={sub} onEdit={onEdit}
        sim={sim} mode={mode} birth={birth}
        onMode={m => { setMode(m); track("saju_world_mode", { mode: m }); }}
        zodiac={zodiac} sunSign={sunSign} vedicSign={vedicSign} meaningful={meaningful}
      />

      {/* 둘째 편 — 방식: 대표 1 + 보조 5 */}
      <div style={{ marginTop: HANJI.sectionPad }}>
        <HanjiDivider />
        <HanjiChapter mark="六法" title="같은 생일, 여섯 가지 방식" />
        <HanjiLead sub={sim
          ? <>&lsquo;어디서나 그대로 / 나라마다 달라요&rsquo; 표시는 위에서 고른 기준({mode === "clock" ? "같은 날 같은 시각" : "같은 순간"})으로 15개 도시를 계산한 결과예요.</>
          : <>방식마다 보는 것이 달라요. 해, 달, 날짜 숫자, 해가 바뀌는 날을 저마다 따로 읽어요.</>}>
          {variesN > 0 ? <>여섯 방식 중 <span style={{ color: ACCENT }}>{variesN}가지</span>는 나라마다 다른 답</> : sim ? <>여섯 방식 모두 어디서나 같은 답</> : <>생일 하나로 나오는 여섯 가지 답</>}
        </HanjiLead>
        <div style={{ marginTop: 24 }}>{cards[lead](true)}</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(280px, 100%), 1fr))", columnGap: 40, rowGap: 30, marginTop: 34 }}>
          {rest.map(k => cards[k](false))}
        </div>

        <details style={{ marginTop: 22 }}>
          <summary style={foldSummary}>무엇이 실제 계산이고 무엇이 재미인가요? ▾</summary>
          <p style={{ ...HANJI_TYPE.sub, margin: 0 }}>
            별자리 위치, 해의 실제 위치, 나라별 표준시·서머타임, 마야 달력 날짜는 천문 계산과 달력 규칙으로 정확히 계산해요.
            &lsquo;리더 안 하면 불안한 타입&rsquo; 같은 한 줄 풀이는 전통 해석을 재미로 줄인 말이라, 예언이나 진단이 아니에요.
          </p>
        </details>

        {/* 마무리: 공유 → 친구 생일. 주 버튼은 한 화면에 하나라, 입력 폼이 열려 있으면 공유는 선 버튼으로 */}
        <div style={{ marginTop: 22, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(240px, 100%), 1fr))", gap: 10 }}>
          <button type="button" onClick={share} style={hanjiButton(!editing)}>{canShareImageFile() ? "스토리 카드로 공유" : "카드 사진으로 저장"}</button>
          <button type="button" onClick={onFriend} style={hanjiButton(false)}>친구 생일도 넣어 보기</button>
        </div>
        {shareState && <p role="status" style={{ ...HANJI_TYPE.sub, margin: "8px 0 0" }}>{shareState}</p>}
      </div>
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

/* ── 첫 편 — 한국과 다른 도시를 나란히 (비교 전용 괘선 표. 바뀐 글자만 강조색) ── */

/** 한국 줄 + 도시 줄, 연·월·일·시 네 칸. 한자를 크게, 아래에 한글 읽기. 도시를 바꾸면 바뀐 칸만 페이드 */
function CompareGrid({ home, r, mode }: { home: FourPillars; r: WorldBirthRow; mode: WorldMode }) {
  const row = (name: string, fp: FourPillars, diff: PillarDiff, isCity: boolean) => (
    <div role="row" style={{ display: "contents" }}>
      <div role="rowheader" style={{ ...hanjiCell({ first: true, top: true }), ...HANJI_TYPE.sub, display: "flex", alignItems: "center", textAlign: "left", padding: "10px 8px 10px 0", fontWeight: 700, whiteSpace: "nowrap", color: isCity ? HANJI.ink : HANJI.ink2 }}>{name}</div>
      {PILLAR_KEYS.map(k => {
        const p = fp[k];
        const ch = anyDiff(diff[k]);
        return (
          <div role="cell" key={isCity ? `${r.city.id}-${mode}-${k}-${ch ? "c" : "s"}` : k} className={isCity && ch ? "sj-fade" : undefined}
            aria-label={p ? `${PILLAR_KO[k]} ${p.stem}${p.branch}${ch ? ", 한국과 달라요" : ""}` : `${PILLAR_KO[k]} 없음`}
            style={{ ...hanjiCell({ top: true, self: ch }), padding: "12px 2px 10px" }}>
            <div aria-hidden style={{ fontFamily: HANJI.serif, fontSize: "clamp(22px, 6.8vw, 34px)", fontWeight: 700, lineHeight: 1.1, letterSpacing: "0.04em", color: ch ? ACCENT : p ? HANJI.ink : HANJI.ink4 }}>
              {p ? hanjiHanja(p.stem, p.branch) : "··"}
            </div>
            <div aria-hidden style={{ ...HANJI_TYPE.tail, marginTop: 5, fontWeight: ch ? 700 : 400, color: ch ? ACCENT : HANJI.ink3 }}>{p ? `${p.stem}${p.branch}` : "모름"}</div>
          </div>
        );
      })}
    </div>
  );
  return (
    <HanjiTable>
      <div role="table" aria-label={`한국과 ${r.city.name} 사주 비교`} style={{ display: "grid", gridTemplateColumns: "minmax(92px, auto) repeat(4, minmax(0, 1fr))" }}>
        <div role="row" style={{ display: "contents" }}>
          <div style={{ ...hanjiCell({ first: true }), padding: "6px 0" }} />
          {PILLAR_KEYS.map(k => (
            <div role="columnheader" key={k} style={{ ...hanjiCell(), ...HANJI_TYPE.tail, padding: "6px 0" }}>{PILLAR_KO[k]}</div>
          ))}
        </div>
        {row("한국", home, NO_DIFF, false)}
        {row(r.city.name, r.fp, r.changed, true)}
      </div>
    </HanjiTable>
  );
}

/** 시각을 모를 때 — 나라별 띠, 서양 vs 인도 별자리를 나란히. 칸마다 '그래서 이렇게 봐요' 한 줄 */
function NoTime({ zodiac, sunSign, vedicSign, meaningful }: { zodiac: ZodiacRow[]; sunSign: number; vedicSign: number; meaningful: (z: ZodiacRow) => boolean }) {
  const kr = zodiac[0];
  const tile = (key: string, top: string, big: string, line: string, accent: boolean, first: boolean) => (
    <div key={key} style={{ ...hanjiCell({ first, self: accent }), padding: "12px 6px" }}>
      <div style={HANJI_TYPE.tail}>{top}</div>
      <div style={{ ...HANJI_TYPE.value, marginTop: 4, wordBreak: "keep-all", color: accent ? ACCENT : HANJI.ink }}>{big}</div>
      <div style={{ ...HANJI_TYPE.tail, marginTop: 6, lineHeight: 1.5, wordBreak: "keep-all" }}>{line}</div>
    </div>
  );
  const head = { ...HANJI_TYPE.sub, margin: "0 0 8px", fontWeight: 600, color: HANJI.ink2 } as const;
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 26 }}>
      <div>
        <p style={head}>나라마다 띠</p>
        <HanjiTable>
          {zodiac.some(z => z.country !== "kr" && meaningful(z)) ? (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))" }}>
              {zodiac.map((z, i) => {
                const m = z.country !== "kr" && meaningful(z);
                // 이름만 다른 나라(일본 멧돼지 등)는 한국 이름으로 보여 준다 — 뜻이 같아서
                const name = m || z.country === "kr" ? z.animal : kr.animal;
                return tile(z.country, COUNTRY_KO[z.country], name, ANIMAL_LINE[name], m, i === 0);
              })}
            </div>
          ) : (
            // 네 나라가 다 같으면 같은 칸 네 개 대신 한 칸으로 (2026-12-22 점검: 똑같은 칸 반복은 정보가 없음)
            tile("all", "한국·중국·일본·베트남 모두", `${kr.animal}띠`, ANIMAL_LINE[kr.animal], false, true)
          )}
        </HanjiTable>
      </div>
      <div>
        <p style={head}>내 별자리</p>
        <HanjiTable>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
            {tile("west", "서양", SIGNS[sunSign], SIGN_LINE[sunSign], false, true)}
            {tile("india", "인도", SIGNS[vedicSign], vedicSign !== sunSign ? SIGN_LINE[vedicSign] : "인도식으로 봐도 같은 자리예요", vedicSign !== sunSign, false)}
          </div>
        </HanjiTable>
      </div>
    </div>
  );
}

/** 도시 고르는 버튼 — 네모 칸을 격자로. 고른 칸만 먹색 면 */
function CityChoices({ rows, selId, onPick, labelledBy }: { rows: WorldBirthRow[]; selId: string; onPick: (r: WorldBirthRow) => void; labelledBy: string }) {
  return (
    <div role="group" aria-labelledby={labelledBy} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(104px, 30%), 1fr))", gap: 4 }}>
      {rows.map(r => (
        <button key={r.city.id} type="button" aria-pressed={selId === r.city.id} onClick={() => onPick(r)}
          style={{ ...hanjiChoice(selId === r.city.id), padding: "0 4px", fontSize: 13.5 }}>{r.city.name}</button>
      ))}
    </div>
  );
}

function Compare({ birthLabel, headline, sub, onEdit, sim, mode, birth, onMode, zodiac, sunSign, vedicSign, meaningful }: {
  birthLabel: string; headline: React.ReactNode; sub: React.ReactNode; onEdit: (focusTime?: boolean) => void;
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

  const noTime = !sim && birth.hour === null;

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap", marginBottom: 14 }}>
        <span style={{ ...HANJI_TYPE.sub, fontVariantNumeric: "tabular-nums" }}>{birthLabel}</span>
        <button type="button" onClick={() => onEdit(false)} style={{ ...hanjiFold(), color: HANJI.ink2, textDecoration: "underline", textUnderlineOffset: 3 }}>생일 바꾸기</button>
      </div>
      <HanjiChapter mark={noTime ? "萬國" : "異鄕"} title={noTime ? "나라마다 다른 띠와 별자리" : "태어난 곳을 바꾸면"} />
      <h2 id="world-result-h" style={{ ...HANJI_TYPE.title, margin: "18px 0 0" }}>{headline}</h2>
      {sub && <p style={{ ...HANJI_TYPE.desc, margin: "10px 0 0" }}>{sub}</p>}

      {sim && sel && (
        <div>
          <p id="world-mode-label" style={{ ...label, margin: "24px 0 8px" }}>계산 기준 <span style={labelHint}>· 눌러 고르세요</span></p>
          <div role="group" aria-labelledby="world-mode-label" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4 }}>
            <button type="button" style={hanjiChoice(mode === "instant")} aria-pressed={mode === "instant"} onClick={() => onMode("instant")}>같은 순간</button>
            <button type="button" style={hanjiChoice(mode === "clock")} aria-pressed={mode === "clock"} onClick={() => onMode("clock")}>같은 날 같은 시각</button>
          </div>

          <h3 style={{ ...HANJI_TYPE.value, margin: "30px 0 12px", wordBreak: "keep-all" }}>
            {sel.city.name}에서 태어났다면 <span style={{ ...HANJI_TYPE.tail, fontWeight: 400, marginLeft: 4 }}>{sel.city.country}</span>
          </h3>
          <CompareGrid home={sim.home.fp} r={sel} mode={mode} />
          <p style={{ ...HANJI_TYPE.body, margin: "22px 0 0" }}>
            {whyLine(sel, mode, birth)}
            {sel.city.note && <span style={{ color: HANJI.ink3 }}> ({sel.city.note})</span>}
          </p>
          {meaning && <p style={{ ...HANJI_TYPE.desc, margin: "10px 0 0" }}>{meaning}</p>}
          <p style={{ ...HANJI_TYPE.sub, margin: "10px 0 0" }}>
            첫인상 별자리 <b style={{ color: sel.rising.sign === sim.home.rising.sign ? HANJI.ink2 : ACCENT }}>{SIGNS[sel.rising.sign]}</b>
            {sel.rising.sign !== sim.home.rising.sign && <> (한국에선 {SIGNS[sim.home.rising.sign]})</>}
            {sel.sun.sign !== sim.home.sun.sign && <> · 날짜가 바뀌어 내 별자리도 <b style={{ color: ACCENT }}>{SIGNS[sel.sun.sign]}</b></>}
          </p>

          <p id="world-city-label" style={{ ...label, margin: "30px 0 8px" }}>
            {changedRows.length ? "사주가 바뀌는 도시" : "도시"} <span style={labelHint}>· 눌러 고르세요</span>
          </p>
          {changedRows.length > 0 && <CityChoices rows={changedRows} selId={sel.city.id} onPick={choose} labelledBy="world-city-label" />}
          {sameRows.length > 0 && (
            <details open={changedRows.length === 0 ? true : undefined} style={{ marginTop: changedRows.length ? 4 : 0 }}>
              <summary style={foldSummary}>그대로인 {sameRows.length}곳 보기 ▾</summary>
              <CityChoices rows={sameRows} selId={sel.city.id} onPick={choose} labelledBy="world-city-label" />
            </details>
          )}
          <FullTable sim={sim} />
        </div>
      )}

      {noTime && (
        <div style={{ marginTop: 24 }}>
          <NoTime zodiac={zodiac} sunSign={sunSign} vedicSign={vedicSign} meaningful={meaningful} />
          <p style={{ ...HANJI_TYPE.desc, margin: "26px 0 12px" }}>
            사주 여덟 글자가 다른 나라에서 바뀌는지는 태어난 시각이 있어야 볼 수 있어요.
          </p>
          <button type="button" onClick={() => onEdit(true)} style={{ ...hanjiButton(false), width: "100%" }}>시각 넣기</button>
        </div>
      )}
    </div>
  );
}

/** 15곳 전부 — 접어 둔다 */
function FullTable({ sim }: { sim: WorldBirthResult }) {
  return (
    <details style={{ marginTop: 4 }}>
      <summary style={foldSummary}>{sim.rows.length}곳 전부 여덟 글자로 보기 ▾</summary>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, borderTop: `3px double ${HANJI.ruleStrong}`, borderBottom: `3px double ${HANJI.ruleStrong}`, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(300px, 100%), 1fr))", columnGap: 32 }}>
        {[{ id: "home", name: "한국", country: "지금 내 사주", fp: sim.home.fp, diff: NO_DIFF, extra: `첫인상 별자리 ${SIGNS[sim.home.rising.sign]}` },
          ...sim.rows.map(r => ({
            id: r.city.id, name: r.city.name, country: r.city.country, fp: r.fp, diff: r.changed,
            extra: `현지 ${koTime(r.local.hour, r.local.minute)}${r.solarTime ? `, 해는 ${koSun(r.solarTime.hour, r.solarTime.minute)} 자리` : ""} · 첫인상 별자리 ${SIGNS[r.rising.sign]}`,
          }))].map(x => (
          <li key={x.id} style={{ padding: "10px 0", boxShadow: `inset 0 -1px 0 ${HANJI.rule}` }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
              <span style={{ ...HANJI_TYPE.strong, fontWeight: 700, lineHeight: 1.4 }}>{x.name} <span style={{ ...HANJI_TYPE.tail, fontWeight: 400 }}>{x.country}</span></span>
              <span style={{ fontFamily: HANJI.serif, fontSize: 16, letterSpacing: "0.04em", display: "inline-flex", gap: 8 }}>
                {PILLAR_KEYS.map(k => {
                  const p = x.fp[k];
                  const ch = anyDiff(x.diff[k]);
                  return <span key={k} style={{ color: ch ? ACCENT : p ? HANJI.ink2 : HANJI.ink4, fontWeight: ch ? 700 : 400 }}>{p ? `${p.stem}${p.branch}` : "··"}</span>;
                })}
              </span>
            </div>
            <div style={{ ...HANJI_TYPE.tail, marginTop: 2, lineHeight: 1.5, wordBreak: "keep-all" }}>{x.extra}</div>
          </li>
        ))}
      </ul>
      <p style={{ ...HANJI_TYPE.sub, margin: "10px 0 0" }}>
        연 · 월 · 일 · 시 순서예요. 색이 들어간 굵은 글자가 한국 사주와 달라진 글자예요. 나라마다 그해의 표준시와 서머타임을 반영했고, 첫인상 별자리(상승궁)는 도시 위도·경도로 계산했어요.
      </p>
    </details>
  );
}
