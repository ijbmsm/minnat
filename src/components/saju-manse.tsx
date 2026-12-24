"use client";
import { kstYear } from "@/lib/saju/time";

/**
 * 무료 만세력 — 생년월일시 → 원국 여덟 글자·십신·지장간·오행·대운·세운·신살.
 * 계산은 브라우저에서 끝난다 (seolgi.json + 엔진). AI 를 부르지 않고, 서버에 생일을 보내지도 저장하지도 않는다.
 * 화면은 한지 디자인 (2026-12-24, docs/saju-hanji-spec.md): 입력 → 명식(命式) → 오행(五行) → 대운(大運) → 세운(歲運).
 * 편마다 표식+이름 → 한 줄 결론 → 표 → 설명 순서. 표는 HanjiTable/hanjiCell 로 이 파일에서 그린다.
 */
import { useState } from "react";
import { useRouter } from "next/navigation";
import { track } from "@/lib/analytics";
import { BirthDateInput } from "./saju-birth-input";
import { GoldButton } from "./saju-compat-ui";
import { SajuAccent } from "./saju-ui";
import { HanjiCtx } from "./saju-hanji-panel";
import { SIJIN, SijinChart, sijinIndex } from "./saju-sijin";
import {
  HANJI, HANJI_EL, HANJI_TYPE,
  HanjiChapter, HanjiDivider, HanjiLead, HanjiMeter, HanjiNote, HanjiPrice, HanjiRows, HanjiTable, HanjiTag,
  hanjiButton, hanjiCell, hanjiChoice, hanjiField, hanjiFieldLabel, hanjiFold, tintedAnimal,
} from "./saju-hanji";
import { unsungByDayStem, UNSUNG_PLAIN } from "@/lib/saju/unsung";
import { buildSeolgiIndex, type SeolgiIndex, type SeolgiRow } from "@/lib/saju/seolgi-loader";
import { computeFourPillars, fromKST } from "@/lib/saju/engine";
import { analyzeChart, seyunFacts, type ChartFacts } from "@/lib/saju/chart";
import { lunarToSolar } from "@/lib/saju/lunar";
import { JIJANGGAN } from "@/lib/saju/advanced";
import { readingPrice } from "@/lib/saju/paywall/catalog";
import { STEM_DATA, BRANCH_DATA, type Branch, type Element, type Sipshin, type Stem } from "@/lib/saju/constants";

let seolgiCache: SeolgiIndex | null = null;
async function loadSeolgi(): Promise<SeolgiIndex> {
  if (seolgiCache) return seolgiCache;
  const res = await fetch("/seolgi.json");
  const rows = (await res.json()) as SeolgiRow[];
  seolgiCache = buildSeolgiIndex(rows);
  return seolgiCache;
}

interface Form {
  year: string; month: string; day: string;
  calType: "solar" | "lunar"; isLeapMonth: boolean;
  time: string; unknownHour: boolean;
  sex: "" | "male" | "female";
}
const EMPTY: Form = { year: "", month: "", day: "", calType: "solar", isLeapMonth: false, time: "", unknownHour: false, sex: "" };

interface Result {
  facts: ChartFacts;
  solar: { year: number; month: number; day: number };
  hour: number | null;
  minute: number;
  sex: "male" | "female";
  form: Form;
}

const ELEMENTS: Element[] = ["목", "화", "토", "금", "수"];
const POS_KO: Record<string, string> = { yeogi: "여기", junggi: "중기", jeongi: "정기" };
const OH_WORD: Record<Element, string> = { 목: "나무", 화: "불", 토: "흙", 금: "쇠", 수: "물" };

function hasBatchim(word: string): boolean {
  const c = word.charCodeAt(word.length - 1);
  return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0;
}
/**
 * 생년월일 칸 — hanjiField 와 같은 모양인데 아래 먹선을 그림자로 긋는다.
 * BirthDateInput 이 틀렸을 때 border 를 통째로 덮어써서, borderBottom 을 같이 주면 React 가 섞어 쓰지 말라고 경고한다.
 */
const BIRTH_FIELD: React.CSSProperties = (() => {
  const { borderBottom: _line, ...rest } = hanjiField();
  void _line;
  return { ...rest, boxShadow: `0 1px 0 ${HANJI.ruleStrong}` };
})();
const pad2 = (n: string | number) => String(n).padStart(2, "0");
const alertStyle: React.CSSProperties = { ...HANJI_TYPE.desc, margin: "10px 0 0", color: HANJI.seal };

export function SajuManse() {
  const router = useRouter();
  const [f, setF] = useState<Form>(EMPTY);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [res, setRes] = useState<Result | null>(null);
  const [exactOpen, setExactOpen] = useState(false);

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
      const fp = computeFourPillars(index, fromKST(solar.year, solar.month, solar.day, hour, minute, 127.0, "midnight"), f.sex);
      setRes({ facts: analyzeChart(fp), solar, hour, minute, sex: f.sex, form: f });
      track("saju_manse_view", { hour_known: hour !== null, lunar: f.calType === "lunar" });
      requestAnimationFrame(() => document.getElementById("manse-result")?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch {
      setErr("이 날짜는 계산할 수 없어요. 1900년부터 2100년 사이로 넣어 주세요.");
    } finally { setBusy(false); }
  }

  /** AI 풀이로 넘어갈 때 같은 생일을 다시 치지 않게 사주 폼에 채워 둔다 */
  function goReading() {
    if (!res) return;
    const form = res.form;
    const sajuForm = {
      name: "", concern: "",
      year: form.year, month: form.month, day: form.day,
      hour: form.unknownHour ? "" : String(parseInt(form.time.slice(0, 2), 10)),
      minute: form.unknownHour ? "" : String(parseInt(form.time.slice(3, 5), 10)),
      unknownHour: form.unknownHour, sex: form.sex,
      calType: form.calType, isLeapMonth: form.isLeapMonth,
      city: "서울", customLon: "", dayBoundaryRule: "midnight", applyHapHwa: false,
    };
    try { sessionStorage.setItem("saju:form", JSON.stringify(sajuForm)); } catch { /* ignore */ }
    track("saju_manse_to_reading", {});
    router.push("/saju/full");
  }

  const picked = f.unknownHour || !/^\d{2}:\d{2}$/.test(f.time) ? null : sijinIndex(String(parseInt(f.time.slice(0, 2), 10)), String(parseInt(f.time.slice(3, 5), 10)));
  const exact = picked !== null && `${pad2(SIJIN[picked].h)}:${pad2(SIJIN[picked].m)}` !== f.time;
  const showExact = exactOpen || exact;

  return (
    <HanjiCtx.Provider value={true}>
    <SajuAccent stem={res ? res.facts.fp.day.stem : null}>
    <div className={res ? "lg:grid lg:grid-cols-[400px_minmax(0,1fr)] lg:items-start lg:gap-14" : "mx-auto max-w-[560px]"}>
      <div className={res ? "lg:sticky lg:top-20" : undefined}>
        <h2 style={{ ...HANJI_TYPE.head, margin: 0 }}>태어난 날과 시간</h2>
        <HanjiNote style={{ margin: "6px 0 18px" }}>여덟 글자는 태어난 해·달·날·시에서 나와요. 아는 만큼만 넣어 주세요.</HanjiNote>

        <div role="radiogroup" aria-label="양력·음력" style={{ display: "grid", gridTemplateColumns: f.calType === "lunar" ? "1fr 1fr 1fr" : "1fr 1fr", gap: 8, marginBottom: 18 }}>
          <button type="button" role="radio" aria-checked={f.calType === "solar"} style={hanjiChoice(f.calType === "solar")} onClick={() => setF({ ...f, calType: "solar", isLeapMonth: false })}>양력</button>
          <button type="button" role="radio" aria-checked={f.calType === "lunar"} style={hanjiChoice(f.calType === "lunar")} onClick={() => setF({ ...f, calType: "lunar" })}>음력</button>
          {f.calType === "lunar" && (
            <button type="button" aria-pressed={f.isLeapMonth} style={hanjiChoice(f.isLeapMonth)} onClick={() => setF({ ...f, isLeapMonth: !f.isLeapMonth })}>윤달</button>
          )}
        </div>
        <label htmlFor="manse-birth" style={hanjiFieldLabel()}>생년월일</label>
        <BirthDateInput id="manse-birth" year={f.year} month={f.month} day={f.day} calType={f.calType} isLeapMonth={f.isLeapMonth}
          minYear={1900} forceShowError={tried} inputStyle={BIRTH_FIELD}
          onChange={p => setF(prev => ({ ...prev, ...p }))} />

        <p id="manse-time-label" style={{ ...hanjiFieldLabel(), margin: "22px 0 8px" }}>
          태어난 시간 <span style={{ fontWeight: 400, color: HANJI.ink3 }}>· 해당하는 때를 눌러 고르세요</span>
        </p>
        <SijinChart picked={picked} unknown={f.unknownHour} labelledBy="manse-time-label" unknownNote="세 기둥으로 보기"
          onPick={(h, m) => setF(prev => ({ ...prev, time: `${pad2(h)}:${pad2(m)}`, unknownHour: false }))}
          onUnknown={() => setF(prev => ({ ...prev, time: "", unknownHour: true }))} />
        <HanjiNote style={{ marginTop: 10 }}>
          {f.unknownHour
            ? "시간이 없으면 시주를 비우고 해·달·날 세 기둥으로 계산해요."
            : picked === null
              ? "두 시간 단위로만 알아도 시주가 정해져요. 모르면 맨 끝 '모름' 칸을 눌러 주세요."
              : exact
                ? `${f.time}, ${SIJIN[picked].name}(${SIJIN[picked].hanja}時)로 계산해요.`
                : `${SIJIN[picked].name}(${SIJIN[picked].hanja}時), 시계로 ${SIJIN[picked].range} 사이예요.`}
        </HanjiNote>
        <button type="button" onClick={() => setExactOpen(o => !o)} aria-expanded={showExact} style={hanjiFold()}>
          {showExact ? "정확한 시각 넣기 ▴" : "정확한 시각을 알아요 · 숫자로 넣기 ▾"}
        </button>
        {showExact && (
          <div>
            <label htmlFor="manse-time" style={hanjiFieldLabel()}>태어난 시각 (시:분)</label>
            <input id="manse-time" type="time" value={f.time}
              onChange={e => setF({ ...f, time: e.target.value, unknownHour: e.target.value ? false : f.unknownHour })}
              style={hanjiField()} />
          </div>
        )}
        {tried && !timeOk && (
          <p role="alert" style={alertStyle}>태어난 시간을 골라 주세요. 모르면 &lsquo;모름&rsquo; 칸을 눌러 주세요.</p>
        )}

        <p style={{ ...hanjiFieldLabel(), margin: "22px 0 8px" }}>
          성별 <span style={{ fontWeight: 400, color: HANJI.ink3 }}>· 10년 흐름의 방향에 써요</span>
        </p>
        <div role="radiogroup" aria-label="성별" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          {([["female", "여자"], ["male", "남자"]] as const).map(([v, text]) => (
            <button key={v} type="button" role="radio" aria-checked={f.sex === v} onClick={() => setF({ ...f, sex: v })}
              style={{ ...hanjiChoice(f.sex === v), minHeight: 52, fontFamily: HANJI.serif, fontSize: 16 }}>{text}</button>
          ))}
        </div>
        {tried && f.sex === "" && (
          <p role="alert" style={alertStyle}>성별을 골라 주세요. 10년마다 바뀌는 흐름(대운)이 앞으로 갈지 뒤로 갈지가 성별로 갈려요.</p>
        )}

        <div style={{ marginTop: 22 }}>
          <GoldButton onClick={submit} disabled={busy}>{busy ? "계산하는 중이에요" : "만세력 보기 · 무료"}</GoldButton>
        </div>
        {err && <p role="alert" style={alertStyle}>{err}</p>}
        <HanjiNote style={{ marginTop: 10, textAlign: "center" }}>
          계산은 이 기기 안에서 끝나요. 생년월일을 서버에 보내거나 저장하지 않아요.
        </HanjiNote>
      </div>

      {res && <ManseResult res={res} onReading={goReading} />}
    </div>
    </SajuAccent>
    </HanjiCtx.Provider>
  );
}

/** 명식 표 머리말 뜻 — 용어는 그대로 두고, 쉬운 뜻을 한 줄씩 붙인다 (docs/saju-style.md 2장) */
const TABLE_LEGEND: [string, string][] = [
  ["네 기둥", "시주·일주·월주·년주는 태어난 시·날·달·해를 두 글자씩 적은 기둥이에요. 그중 일주가 나를 나타내요."],
  ["천간", "기둥의 윗글자예요. 겉으로 드러나는 기운이에요."],
  ["지지", "기둥의 아랫글자예요. 띠 동물이 이 글자에서 나와요."],
  ["십신", "나와의 관계로 본 글자 성격이에요. 윗줄은 윗글자, 아랫줄은 아랫글자 기준이에요."],
  ["지장간", "아랫글자 속에 숨은 기운이에요. 여기·중기·정기 순으로 뒤로 갈수록 힘이 세요."],
  ["12운성", "그 자리에서 내 힘(일간)이 얼마나 센지를 사람의 일생에 빗댄 열두 단계예요. 일간 기준으로 세요."],
];
const CHART_GLOSS = {
  body: "나를 돕는 글자가 많으면 신강, 적으면 신약, 비슷하면 중화예요.",
  geok: "태어난 달 글자를 중심으로 본 사주의 큰 틀이에요.",
  yong: "용신은 사주의 균형을 잡아 주는 기운이에요. 기신은 반대로 그 균형을 흔드는 쪽이에요.",
  sinsal: "글자 조합에 붙는 전통 별명이에요.",
};

/** 간지 한 글자 — 한자는 오행 색으로 크게(그림 구실), 곁에 한글 읽기 */
function Glyph({ hanja, ko, el, sub, size = 34 }: { hanja: string; ko: string; el: Element; sub?: string; size?: number }) {
  return (
    <div>
      <span style={{ display: "block", fontFamily: HANJI.serif, fontSize: size, fontWeight: 700, lineHeight: 1.15, color: HANJI_EL[el].ink }}>{hanja}</span>
      <span style={{ ...HANJI_TYPE.tail, display: "block", color: HANJI.ink2 }}>{ko} <span style={{ color: HANJI.ink3 }}>{sub ?? HANJI_EL[el].plain}</span></span>
    </div>
  );
}

/** 편 하나 — 위에 붓 자국(첫 편은 없이), 표식 + 이름 */
function Part({ mark, title, first = false, children }: { mark: string; title: string; first?: boolean; children: React.ReactNode }) {
  const id = `manse-${mark}`;
  return (
    <section aria-labelledby={id} style={{ marginTop: first ? 0 : 44, minWidth: 0 }}>
      {!first && <HanjiDivider />}
      <HanjiChapter mark={mark} title={title} id={id} />
      {children}
    </section>
  );
}

/** 대운·세운 줄 — 이어진 괘선 표 한 장. 폭에 맞춰 줄이 바뀐다 (옆으로 미는 줄 대신) */
function LuckGrid({ label, items }: {
  label: string;
  items: { key: number; top: string; stem: Stem; branch: Branch; sipshinStem: Sipshin; sipshinBranch: Sipshin; bottom?: string; now: boolean; nowText: string }[];
}) {
  return (
    <HanjiTable style={{ marginTop: 24, overflow: "hidden" }}>
      {/* 폰은 다섯 칸씩 두 줄, 넓은 화면은 한 줄 (칸 수는 --n) */}
      <div role="list" aria-label={label} className="grid grid-cols-5 lg:[grid-template-columns:repeat(var(--n),minmax(0,1fr))]"
        style={{ ["--n" as string]: Math.min(items.length, 10), marginRight: -1, marginBottom: -1 }}>
        {items.map(x => (
          <div key={x.key} role="listitem" aria-current={x.now || undefined}
            style={{ textAlign: "center", padding: "10px 2px 12px", minWidth: 0, boxShadow: `inset -1px -1px 0 ${HANJI.rule}`, background: x.now ? HANJI.paperLight : undefined }}>
            <div style={{ ...HANJI_TYPE.tail, color: x.now ? HANJI.ink : HANJI.ink3, fontWeight: x.now ? 700 : 400, fontVariantNumeric: "tabular-nums" }}>{x.top}</div>
            <div style={{ fontFamily: HANJI.serif, fontSize: 26, fontWeight: 700, lineHeight: 1.2, margin: "6px 0 4px" }}>
              <span style={{ display: "block", color: HANJI_EL[STEM_DATA[x.stem].element].ink }}>{STEM_DATA[x.stem].hanja}</span>
              <span style={{ display: "block", color: HANJI_EL[BRANCH_DATA[x.branch].element].ink }}>{BRANCH_DATA[x.branch].hanja}</span>
            </div>
            <div style={{ ...HANJI_TYPE.tail, color: HANJI.ink2 }}>{x.stem}{x.branch}</div>
            <div style={{ ...HANJI_TYPE.tail, lineHeight: 1.5, marginTop: 4 }}>{x.sipshinStem}<br />{x.sipshinBranch}</div>
            {x.bottom && <div style={{ ...HANJI_TYPE.tail, marginTop: 4, fontVariantNumeric: "tabular-nums" }}>{x.bottom}</div>}
            <div style={{ minHeight: 22, marginTop: 4 }}>{x.now && <HanjiTag>{x.nowText}</HanjiTag>}</div>
          </div>
        ))}
      </div>
    </HanjiTable>
  );
}

function ManseResult({ res, onReading }: { res: Result; onReading: () => void }) {
  const [legendOpen, setLegendOpen] = useState(false);
  const { facts, solar, hour, minute, sex } = res;
  const { fp, pillars, advanced, elements, elementTotal, sinsal, daeun } = facts;
  // 화면은 시·일·월·년 순 (오른쪽에서 왼쪽으로 읽는 만세력 관례). 시간을 모르면 시주 칸은 비워 둔다
  const cols = (["시", "일", "월", "년"] as const).map(palace => ({ palace, p: pillars.find(x => x.palace === palace) ?? null }));
  const PALACE_HANJA = { 시: "時", 일: "日", 월: "月", 년: "年" } as const;
  const thisYear = kstYear(); // 다른 사주 화면과 같은 KST 기준 (브라우저 시간대에 따라 해가 달라지지 않게)
  const age = thisYear - (fp.trace.birthYear ?? solar.year);
  const currentDaeun = [...daeun].reverse().find(dd => dd.startYear <= thisYear) ?? null;
  const seyun = seyunFacts(fp.day.stem, Array.from({ length: 10 }, (_, i) => thisYear + i));
  const body = advanced.bodyStrength === "strong" ? "신강" : advanced.bodyStrength === "weak" ? "신약" : "중화";
  const dm = STEM_DATA[fp.day.stem];
  const animal = BRANCH_DATA[fp.day.branch].animal;
  const maxCount = Math.max(...ELEMENTS.map(e => elements[e]));
  const tops = ELEMENTS.filter(e => elements[e] === maxCount);
  const zeros = ELEMENTS.filter(e => elements[e] === 0);
  const sinsalNames = Array.from(new Set(sinsal.map(s => s.name)));
  const fullPrice = readingPrice("full");

  const rowLabel: React.CSSProperties = { ...HANJI_TYPE.tail, display: "grid", placeItems: "center", padding: "8px 2px", minWidth: 0 };
  const GRID = "44px repeat(4, minmax(0, 1fr))";
  /** 표의 한 줄 — 왼쪽에 줄 이름, 그 옆에 시·일·월·년 네 칸 */
  const row = (name: string, cell: (c: (typeof cols)[number]) => React.ReactNode, opts: { top?: boolean; pad?: string } = {}) => (
    <div role="row" style={{ display: "grid", gridTemplateColumns: GRID }}>
      <div role="rowheader" style={{ ...rowLabel, borderTop: opts.top ? `1px solid ${HANJI.rule}` : "none" }}>{name}</div>
      {cols.map(c => (
        <div role="cell" key={c.palace} style={{ ...hanjiCell({ self: c.palace === "일", top: opts.top }), padding: opts.pad ?? "8px 2px" }}>{c.p ? cell(c) : null}</div>
      ))}
    </div>
  );
  const small: React.CSSProperties = { ...HANJI_TYPE.tail, color: HANJI.ink2, lineHeight: 1.5 };
  const strong = (t: React.ReactNode) => <span style={{ ...HANJI_TYPE.strong, display: "block", fontWeight: 700 }}>{t}</span>;

  return (
    <div id="manse-result" className="max-lg:mt-14" style={{ scrollMarginTop: 72, minWidth: 0 }}>
      <div className="lg:hidden"><HanjiDivider /></div>

      {/* 명식 */}
      <Part mark="命式" title="내 여덟 글자" first>
        <HanjiLead sub={<>
          양력 {solar.year}.{solar.month}.{solar.day} {hour === null ? "· 시간 모름" : `${pad2(hour)}:${pad2(minute)}`} · {sex === "male" ? "남자" : "여자"} · 월주 기준 절기 {fp.trace.monthTermName}
          {fp.trace.tzAdjust ? ` · ${fp.trace.tzAdjust} 보정` : ""}
        </>}>
          {dm.image}{hasBatchim(dm.image) ? "을" : "를"} 닮은 {fp.day.stem}{fp.day.branch}일주
        </HanjiLead>
        {fp.trace.boundaryCaution && (
          <HanjiNote style={{ marginTop: 10, color: HANJI.ink2 }}>
            절기나 날짜가 바뀌는 시각 가까이에 태어나서, 몇 분 차이로 기둥이 달라질 수 있어요.
          </HanjiNote>
        )}

        <HanjiTable style={{ marginTop: 24 }}>
          <div role="table" aria-label="사주 원국 — 시주, 일주, 월주, 년주">
            <div role="row" style={{ display: "grid", gridTemplateColumns: GRID }}>
              <div role="columnheader" />
              {cols.map(c => {
                const self = c.palace === "일";
                return (
                  <div role="columnheader" key={c.palace} style={{ ...hanjiCell({ self }), position: "relative", padding: "12px 2px 4px", fontFamily: HANJI.serif, fontSize: 13.5, color: self ? HANJI.seal : HANJI.ink3 }}>
                    {PALACE_HANJA[c.palace]}<span style={{ ...HANJI_TYPE.tail, marginLeft: 4, color: "inherit" }}>{c.palace}주{self ? " · 나" : ""}</span>
                    {self && <span aria-hidden style={{ position: "absolute", top: -3, left: "50%", width: 26, marginLeft: -13, height: 3, background: HANJI.seal }} />}
                  </div>
                );
              })}
            </div>
            {row("십신", c => <span style={small}>{c.p!.sipshinStem ?? "일간(나)"}</span>, { pad: "4px 2px 2px" })}
            {row("천간", c => <Glyph hanja={STEM_DATA[c.p!.stem].hanja} ko={c.p!.stem} el={c.p!.stemElement} />, { pad: "6px 2px" })}
            <div role="row" style={{ display: "grid", gridTemplateColumns: GRID }}>
              <div role="rowheader" style={rowLabel}>지지</div>
              {cols.map(c => (
                <div role="cell" key={c.palace} style={{ ...hanjiCell({ self: c.palace === "일" }), padding: "6px 2px" }}>
                  {c.p
                    ? <Glyph hanja={BRANCH_DATA[c.p.branch].hanja} ko={c.p.branch} el={c.p.branchElement} sub={BRANCH_DATA[c.p.branch].animal} />
                    : <span style={{ ...HANJI_TYPE.tail, color: HANJI.ink4 }}>시간 모름</span>}
                </div>
              ))}
            </div>
            {row("십신", c => <span style={small}>{c.p!.sipshinBranch}</span>, { pad: "2px 2px 12px" })}
            {row("지장간", c => (JIJANGGAN[c.p!.branch] ?? []).map(j => (
              <div key={j.pos + j.stem} style={small}>{j.stem} <span style={{ color: HANJI.ink3 }}>{POS_KO[j.pos] ?? ""}</span></div>
            )), { top: true })}
            {row("12운성", c => {
              // 12운성 — 사이트 전체가 일간 기준(lib/saju/unsung)
              const u = unsungByDayStem(fp.day.stem, c.p!.branch);
              return <><div style={{ ...small, fontWeight: 700, color: HANJI.ink }}>{u}</div><div style={{ ...HANJI_TYPE.tail, lineHeight: 1.4, wordBreak: "keep-all" }}>{UNSUNG_PLAIN[u]}</div></>;
            }, { top: true })}
          </div>
        </HanjiTable>

        <div style={{ display: "grid", gridTemplateColumns: "auto minmax(0, 1fr)", gap: 14, alignItems: "center", marginTop: 18 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={tintedAnimal(fp.day.stem, fp.day.branch)} alt="" width={84} height={84} />
          <p style={{ ...HANJI_TYPE.desc, margin: 0 }}>
            {strong(<>나를 나타내는 글자는 <span style={{ color: HANJI_EL[dm.element].ink }}>{fp.day.stem}{fp.day.branch}</span></>)}
            일주의 윗글자 {fp.day.stem}({dm.hanja}){hasBatchim(fp.day.stem) ? "은" : "는"} {OH_WORD[dm.element]} 기운이고, 아랫글자 {fp.day.branch}({BRANCH_DATA[fp.day.branch].hanja}){hasBatchim(fp.day.branch) ? "은" : "는"} 동물로 {animal}{hasBatchim(animal) ? "이에요" : "예요"}.
            {hour === null && <span style={{ color: HANJI.ink3 }}> 태어난 시간 없이 계산해서 시주는 비어 있어요.</span>}
          </p>
        </div>

        <button type="button" onClick={() => setLegendOpen(o => !o)} aria-expanded={legendOpen} style={{ ...hanjiFold(), marginTop: 8 }}>
          표에 나온 말 뜻 보기 {legendOpen ? "▴" : "▾"}
        </button>
        {legendOpen && <HanjiRows nameWidth={72} items={TABLE_LEGEND.map(([name, desc]) => ({ key: name, name, desc }))} />}
      </Part>

      {/* 오행 · 신강신약 · 격국 · 용신 */}
      <Part mark="五行" title="다섯 기운">
        <HanjiLead sub={`나무(목)·불(화)·흙(토)·쇠(금)·물(수) 다섯 기운이 글자 ${elementTotal}개에 몇 개씩 있는지 센 거예요.`}>
          {tops.map(e => OH_WORD[e]).join("·")} 기운이 가장 많은 사주
        </HanjiLead>
        <div role="list" aria-label="오행 개수" style={{ marginTop: 24, display: "grid", gap: 12 }}>
          {ELEMENTS.map(e => (
            <div role="listitem" key={e} style={{ display: "grid", gridTemplateColumns: "76px minmax(0, 1fr)", gap: 10, alignItems: "center" }}>
              <span style={{ ...HANJI_TYPE.strong, fontWeight: 700 }}>
                <span aria-hidden style={{ color: HANJI_EL[e].ink, marginRight: 6 }}>{HANJI_EL[e].hanja}</span>{OH_WORD[e]}<span style={{ ...HANJI_TYPE.tail, marginLeft: 4, fontWeight: 400 }}>{e}</span>
              </span>
              <HanjiMeter value={elementTotal > 0 ? (elements[e] / elementTotal) * 100 : 0} color={HANJI_EL[e].ink} label={`${elements[e]}개`} />
            </div>
          ))}
        </div>
        {zeros.length > 0 && (
          <p style={{ ...HANJI_TYPE.desc, margin: "14px 0 0" }}>
            {zeros.map(e => OH_WORD[e]).join("·")} 기운은 여덟 글자 겉에는 하나도 없어요.
          </p>
        )}
        <div style={{ marginTop: 18 }}>
          <HanjiRows nameWidth={84} items={[
            { key: "body", name: "신강·신약", desc: <>{strong(body)}{CHART_GLOSS.body}</> },
            { key: "geok", name: "격국", desc: <>{strong(advanced.geokGuk.name)}{CHART_GLOSS.geok}</> },
            { key: "yong", name: "용신·기신", desc: <>
              {strong(<>
                {advanced.yongSin.yongsin
                  ? <>용신 <span style={{ color: HANJI_EL[advanced.yongSin.yongsin].ink }}>{OH_WORD[advanced.yongSin.yongsin]}({advanced.yongSin.yongsin})</span></>
                  : "중화"}
                {advanced.yongSin.gisin ? <> · 기신 <span style={{ color: HANJI_EL[advanced.yongSin.gisin].ink }}>{OH_WORD[advanced.yongSin.gisin]}({advanced.yongSin.gisin})</span></> : null}
              </>)}
              {CHART_GLOSS.yong}
            </> },
            ...(sinsalNames.length > 0 ? [{ key: "sinsal", name: "신살", desc: <>{strong(sinsalNames.join(" · "))}{CHART_GLOSS.sinsal}</> }] : []),
          ]} />
        </div>
      </Part>

      {/* 대운 */}
      {daeun.length > 0 && (
        <Part mark="大運" title="10년마다 바뀌는 흐름">
          <HanjiLead sub="10년마다 바뀌는 큰 흐름(대운)이에요. 맨 위 숫자(대운수)는 그 흐름이 시작되는 나이이고, 글자 아래 두 줄은 그 글자가 나에게 어떤 관계(십신)인지예요.">
            {currentDaeun
              ? <>올해 만 {age}세, {currentDaeun.stem}{currentDaeun.branch} 대운</>
              : <>{daeun[0].daeunSu}세에 시작하는 첫 대운</>}
          </HanjiLead>
          <LuckGrid label="대운" items={daeun.map(dd => ({
            key: dd.startYear, top: `${dd.daeunSu}세`, stem: dd.stem, branch: dd.branch, sipshinStem: dd.sipshinStem, sipshinBranch: dd.sipshinBranch,
            bottom: `${dd.startYear}`, now: currentDaeun?.startYear === dd.startYear, nowText: "지금",
          }))} />
        </Part>
      )}

      {/* 세운 */}
      <Part mark="歲運" title="해마다 바뀌는 기운">
        <HanjiLead sub="해마다 바뀌는 그해의 기운(세운)을 올해부터 10년 치 적었어요. 글자 아래 두 줄은 그해 글자가 나에게 어떤 관계인지예요.">
          {thisYear}년은 {seyun[0].stem}{seyun[0].branch}년, {seyun[0].sipshinStem}의 해
        </HanjiLead>
        <LuckGrid label="세운" items={seyun.map(s => ({
          key: s.year, top: `${s.year}`, stem: s.stem, branch: s.branch, sipshinStem: s.sipshinStem, sipshinBranch: s.sipshinBranch,
          now: s.year === thisYear, nowText: "올해",
        }))} />
      </Part>

      <div style={{ marginTop: 44 }}>
        <HanjiDivider />
        <p style={{ ...HANJI_TYPE.strong, margin: "0 0 6px", fontWeight: 700 }}>
          글자의 뜻까지 읽고 싶다면 <HanjiPrice price={fullPrice} style={{ marginLeft: 6 }} />
        </p>
        <p style={{ ...HANJI_TYPE.desc, margin: "0 0 16px" }}>
          만세력은 계산표예요. 성격이나 올해 흐름 같은 해석은 같은 생일로 종합 풀이에서 이어 볼 수 있어요.
        </p>
        <button type="button" onClick={onReading} style={{ ...hanjiButton(false), width: "100%" }}>이 사주로 AI 종합 풀이 보기</button>
      </div>
    </div>
  );
}
