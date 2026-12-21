"use client";

/**
 * 영어·일본어 사주 — 입력 폼 + 기본 풀이. 계산은 전부 브라우저에서 (seolgi.json + 공통 엔진).
 * AI 를 부르지 않고 생일을 서버에 보내지 않는다. 이 기기에만 기억한다(saju:intl:v1).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { INK, mix } from "@/lib/saju-ink";
import { track } from "@/lib/analytics";
import { buildSeolgiIndex, type SeolgiIndex, type SeolgiRow } from "@/lib/saju/seolgi-loader";
import type { FourPillars } from "@/lib/saju/engine";
import { STEM_DATA, BRANCH_DATA } from "@/lib/saju/constants";
import type { Lang } from "@/lib/saju/intl/locale";
import { intlPath } from "@/lib/saju/intl/locale";
import { COPY } from "@/lib/saju/intl/copy";
import { STEM_INTL, BRANCH_INTL, ELEMENT_INTL, TEN_GOD_INTL, STRENGTH_INTL, PALACE_INTL, STEM_SLUG, EL_COLOR, shortName } from "@/lib/saju/intl/names";
import { DAY_MASTER_INTL } from "@/lib/saju/intl/day-master";
import { buildIntlReading, type IntlReading } from "@/lib/saju/intl/reading";
import {
  INTL_CITIES, INTL_REMEMBER_KEY, calcIntlSaju, defaultCityId, isRealDate, parseIntlBirth, type IntlBirth,
} from "@/lib/saju/intl/birth";
import { INTL_SANS, INTL_SERIF } from "./intl-shell";

let seolgiCache: SeolgiIndex | null = null;
export async function loadSeolgi(): Promise<SeolgiIndex> {
  if (seolgiCache) return seolgiCache;
  const res = await fetch("/seolgi.json");
  seolgiCache = buildSeolgiIndex((await res.json()) as SeolgiRow[]);
  return seolgiCache;
}

export function loadIntlBirth(): IntlBirth | null {
  try { return parseIntlBirth(window.localStorage.getItem(INTL_REMEMBER_KEY)); } catch { return null; }
}
function saveIntlBirth(b: IntlBirth) {
  try { window.localStorage.setItem(INTL_REMEMBER_KEY, JSON.stringify(b)); } catch { /* 사생활 모드 */ }
}

/** 그 사람 기기의 오늘 날짜 */
export function localToday(): { year: number; month: number; day: number } {
  const d = new Date();
  return { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() };
}

/* ── 공통 스타일 ── */

const field = {
  width: "100%", boxSizing: "border-box" as const, border: `1px solid ${INK.cardLine}`, borderRadius: 10,
  background: INK.bg, outline: "none", color: INK.ink, fontFamily: INTL_SANS, fontSize: 16, padding: "12px 12px", minHeight: 48,
};
const labelStyle = { display: "block", fontSize: 14, fontWeight: 600, color: INK.ink, margin: "0 0 6px" };
const noteStyle = { fontSize: 13, color: INK.ink45, lineHeight: 1.6, margin: "6px 0 0" };
const h2 = { fontFamily: INTL_SERIF, fontSize: 20, fontWeight: 600, margin: "0 0 10px" };
const body = { color: INK.ink70, fontSize: 15.5, lineHeight: 1.75, margin: "0 0 10px" };
const section = { marginTop: 32, paddingTop: 24, borderTop: `1px solid ${INK.hair}` };

function toggle(active: boolean) {
  return {
    flex: 1, minHeight: 46, borderRadius: 10, cursor: "pointer", fontFamily: INTL_SANS, fontSize: 15, fontWeight: 600,
    border: `1px solid ${active ? INK.gold : INK.cardLine}`, background: active ? mix(INK.gold, 0.12) : INK.bg,
    color: active ? INK.gold : INK.ink70,
  } as const;
}

/* ── 폼 ── */

interface FormState {
  year: string; month: string; day: string; time: string; unknownTime: boolean; sex: "" | "male" | "female"; cityId: string;
}

function toForm(b: IntlBirth): FormState {
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    year: String(b.year), month: String(b.month), day: String(b.day),
    time: b.hour === null ? "" : `${pad(b.hour)}:${pad(b.minute)}`, unknownTime: b.hour === null,
    sex: b.sex, cityId: b.cityId,
  };
}

export function IntlBirthForm({ lang, initial, onDone }: { lang: Lang; initial: IntlBirth | null; onDone: (b: IntlBirth) => void }) {
  const c = COPY[lang].form;
  const [f, setF] = useState<FormState>(() =>
    initial ? toForm(initial) : { year: "", month: "", day: "", time: "", unknownTime: false, sex: "", cityId: defaultCityId(lang) });
  const [err, setErr] = useState<string | null>(null);

  // 기기 시간대와 같은 도시를 기본으로 (서버 렌더와 어긋나지 않게 마운트 후에)
  useEffect(() => {
    if (initial) return;
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      setF((s) => ({ ...s, cityId: defaultCityId(lang, tz) }));
    } catch { /* ignore */ }
  }, [initial, lang]);

  const cities = useMemo(
    // 일본어는 일본 도시를 먼저 (출생지 대부분이 일본)
    () => [...INTL_CITIES].sort((a, b) =>
      (lang === "ja" ? Number(b.tz === "Asia/Tokyo") - Number(a.tz === "Asia/Tokyo") : 0) || a.name[lang].localeCompare(b.name[lang], lang)),
    [lang],
  );

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const y = Number(f.year), m = Number(f.month), d = Number(f.day);
    if (!Number.isInteger(y) || y < 1900 || y > 2100 || !isRealDate(y, m, d)) return setErr(c.errDate);
    let hour: number | null = null, minute = 0;
    if (!f.unknownTime) {
      const mt = /^(\d{1,2}):(\d{2})$/.exec(f.time);
      if (!mt || Number(mt[1]) > 23 || Number(mt[2]) > 59) return setErr(c.errTime);
      hour = Number(mt[1]); minute = Number(mt[2]);
    }
    if (!f.sex) return setErr(c.errSex);
    setErr(null);
    onDone({ year: y, month: m, day: d, hour, minute, sex: f.sex, cityId: f.cityId });
  }

  const num = (k: "year" | "month" | "day", label: string, max: number, width: string) => (
    <label style={{ flex: width }}>
      <span style={{ display: "block", fontSize: 12.5, color: INK.ink45, marginBottom: 4 }}>{label}</span>
      <input inputMode="numeric" autoComplete={k === "year" ? "bday-year" : k === "month" ? "bday-month" : "bday-day"}
        value={f[k]} maxLength={max}
        onChange={(e) => setF({ ...f, [k]: e.target.value.replace(/\D/g, "").slice(0, max) })}
        style={field} />
    </label>
  );

  return (
    <form onSubmit={submit} aria-labelledby="intl-form-title" style={{ marginTop: 8 }}>
      <h2 id="intl-form-title" style={h2}>{c.title}</h2>
      <fieldset style={{ border: "none", margin: 0, padding: 0 }}>
        <legend style={labelStyle}>{c.date}</legend>
        <div style={{ display: "flex", gap: 8 }}>
          {num("year", c.year, 4, "1.4")}
          {num("month", c.month, 2, "1")}
          {num("day", c.day, 2, "1")}
        </div>
      </fieldset>

      <div style={{ marginTop: 18 }}>
        <label htmlFor="intl-time" style={labelStyle}>{c.time}</label>
        <input id="intl-time" type="time" value={f.time} disabled={f.unknownTime}
          onChange={(e) => setF({ ...f, time: e.target.value })}
          style={{ ...field, opacity: f.unknownTime ? 0.5 : 1 }} />
        <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8, fontSize: 14, color: INK.ink70, minHeight: 32 }}>
          <input type="checkbox" checked={f.unknownTime} onChange={(e) => setF({ ...f, unknownTime: e.target.checked })} />
          {c.unknownTime}
        </label>
      </div>

      <div style={{ marginTop: 18 }}>
        <label htmlFor="intl-city" style={labelStyle}>{c.city}</label>
        <select id="intl-city" value={f.cityId} onChange={(e) => setF({ ...f, cityId: e.target.value })} style={field}>
          {cities.map((ct) => <option key={ct.id} value={ct.id}>{ct.name[lang]}</option>)}
        </select>
        <p style={noteStyle}>{c.cityNote}</p>
      </div>

      <fieldset style={{ border: "none", margin: "18px 0 0", padding: 0 }}>
        <legend style={labelStyle}>{c.sex}</legend>
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" aria-pressed={f.sex === "male"} onClick={() => setF({ ...f, sex: "male" })} style={toggle(f.sex === "male")}>{c.male}</button>
          <button type="button" aria-pressed={f.sex === "female"} onClick={() => setF({ ...f, sex: "female" })} style={toggle(f.sex === "female")}>{c.female}</button>
        </div>
        <p style={noteStyle}>{c.sexNote}</p>
      </fieldset>

      <button type="submit" style={{ width: "100%", minHeight: 52, marginTop: 22, borderRadius: 12, border: "none", cursor: "pointer",
        background: INK.gold, color: INK.onGold, fontFamily: INTL_SANS, fontSize: 16, fontWeight: 700 }}>
        {c.submit}
      </button>
      {err && <p role="alert" style={{ margin: "10px 0 0", fontSize: 14, color: "var(--sj-el-fire)" }}>{err}</p>}
      <p style={noteStyle}>{c.privacy}</p>
    </form>
  );
}

/* ── 풀이 ── */

function PillarTable({ lang, r }: { lang: Lang; r: IntlReading }) {
  const c = COPY[lang].result;
  return (
    <div>
      <div role="table" aria-label={c.title} style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", borderTop: `1px solid ${INK.hair}`, borderBottom: `1px solid ${INK.hair}` }}>
        {r.rows.map((row) => {
          const isMe = row.palace === "일";
          const p = row.pillar;
          return (
            <div role="cell" key={row.palace} style={{ textAlign: "center", padding: "12px 2px", background: isMe ? mix(INK.gold, 0.08) : "transparent" }}>
              <div style={{ fontSize: 12.5, color: INK.ink45 }}>{PALACE_INTL[row.palace].name[lang]}</div>
              {p ? (
                <>
                  <div style={{ fontSize: 11.5, color: INK.ink45, marginTop: 6, minHeight: 16 }}>
                    {row.tenGodStem ? TEN_GOD_INTL[row.tenGodStem].name[lang] : (lang === "ja" ? "日干（自分）" : "You")}
                  </div>
                  <div style={{ fontFamily: INTL_SERIF, fontSize: 30, fontWeight: 600, lineHeight: 1.2, color: EL_COLOR[STEM_DATA[p.stem].element] }}>
                    {STEM_DATA[p.stem].hanja}
                  </div>
                  <div style={{ fontSize: 12, color: INK.ink70 }}>{shortName(STEM_INTL[p.stem].name[lang], lang)}</div>
                  <div style={{ fontFamily: INTL_SERIF, fontSize: 30, fontWeight: 600, lineHeight: 1.2, marginTop: 6, color: EL_COLOR[BRANCH_DATA[p.branch].element] }}>
                    {BRANCH_DATA[p.branch].hanja}
                  </div>
                  <div style={{ fontSize: 12, color: INK.ink70 }}>
                    {shortName(BRANCH_INTL[p.branch].name[lang], lang)}{lang === "en" ? ` · ${ELEMENT_INTL[BRANCH_DATA[p.branch].element].name.en}` : ""}
                  </div>
                  <div style={{ fontSize: 11.5, color: INK.ink45, marginTop: 4 }}>
                    {row.tenGodBranch ? TEN_GOD_INTL[row.tenGodBranch].name[lang] : ""}
                  </div>
                </>
              ) : (
                <div style={{ fontFamily: INTL_SERIF, fontSize: 30, color: INK.ink28, marginTop: 24 }}>?</div>
              )}
            </div>
          );
        })}
      </div>
      <p style={{ ...noteStyle, marginTop: 8 }}>{c.pillarsNote}</p>
      {!r.timeKnown && <p style={noteStyle}>{c.timeUnknown}</p>}
    </div>
  );
}

function ElementBars({ lang, r }: { lang: Lang; r: IntlReading }) {
  const max = Math.max(1, ...r.elements.map((e) => e.count));
  return (
    <ul style={{ listStyle: "none", margin: "4px 0 0", padding: 0 }}>
      {r.elements.map(({ el, count }) => (
        <li key={el} style={{ display: "grid", gridTemplateColumns: "84px 1fr 24px", alignItems: "center", gap: 10, minHeight: 32 }}>
          <span style={{ fontSize: 14, color: EL_COLOR[el], fontWeight: 600 }}>{ELEMENT_INTL[el].hanja} {ELEMENT_INTL[el].name[lang].replace(/（.*）/, "")}</span>
          <span aria-hidden style={{ height: 10, borderRadius: 5, background: INK.hair, overflow: "hidden" }}>
            <span style={{ display: "block", height: "100%", width: `${(count / max) * 100}%`, background: EL_COLOR[el], borderRadius: 5 }} />
          </span>
          <span style={{ fontSize: 14, color: INK.ink, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{count}</span>
        </li>
      ))}
    </ul>
  );
}

const pillarLabel = (stem: keyof typeof STEM_DATA, branch: keyof typeof BRANCH_DATA, lang: Lang) =>
  `${STEM_DATA[stem].hanja}${BRANCH_DATA[branch].hanja} (${STEM_INTL[stem].name[lang]} · ${BRANCH_INTL[branch].animal[lang]})`;

export function IntlReadingView({ lang, fp, onEdit }: { lang: Lang; fp: FourPillars; onEdit?: () => void }) {
  const c = COPY[lang].result;
  const r = useMemo(() => buildIntlReading(fp, new Date().getFullYear()), [fp]);
  const dm = DAY_MASTER_INTL[r.dayMaster][lang];
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = `https://drinkplace.kr${intlPath(lang)}`;
    const text = c.shareText(STEM_INTL[r.dayMaster].name[lang]);
    track("saju_intl_share", { lang });
    try {
      if (navigator.share) { await navigator.share({ text, url }); return; }
      await navigator.clipboard.writeText(`${text} ${url}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* 취소 */ }
  }

  return (
    <article aria-labelledby="intl-result-title" style={{ marginTop: 8 }}>
      <h2 id="intl-result-title" style={h2}>{c.title}</h2>
      <PillarTable lang={lang} r={r} />

      <section style={section} aria-labelledby="intl-dm">
        <p style={{ fontSize: 13, color: INK.ink45, margin: "0 0 4px" }}>{c.dayMaster}</p>
        <h3 id="intl-dm" style={{ fontFamily: INTL_SERIF, fontSize: 24, fontWeight: 600, margin: "0 0 6px", color: EL_COLOR[STEM_DATA[r.dayMaster].element] }}>
          {STEM_DATA[r.dayMaster].hanja} {dm.title}
        </h3>
        <p style={{ ...body, color: INK.ink, fontWeight: 500 }}>{dm.oneLine}</p>
        <p style={body}>{dm.nature}</p>
        <p style={body}>{dm.kdrama}</p>
        <Link href={intlPath(lang, `day-master/${STEM_SLUG[r.dayMaster]}`)} style={{ color: INK.gold, fontSize: 15 }}>{c.dayMasterLink} →</Link>
      </section>

      <section style={section} aria-labelledby="intl-el">
        <h3 id="intl-el" style={{ ...h2, fontSize: 18 }}>{c.elements}</h3>
        <p style={{ ...noteStyle, margin: "0 0 8px" }}>{c.elementsNote}</p>
        <ElementBars lang={lang} r={r} />
        <p style={{ ...body, marginTop: 14 }}>
          <strong style={{ color: INK.ink }}>{c.strongest}:</strong>{" "}
          {r.strongest.map((e) => `${ELEMENT_INTL[e].name[lang]} — ${ELEMENT_INTL[e].gist[lang]}`).join(" / ")}.
          {" "}{r.strongest.length === 1 && r.strongest[0] ? ELEMENT_INTL[r.strongest[0]].excess[lang] : ""}
        </p>
        {r.missing.length > 0 ? (
          r.missing.map((e) => (
            <p key={e} style={body}>
              <strong style={{ color: INK.ink }}>{c.missing}: {ELEMENT_INTL[e].name[lang]}.</strong> {ELEMENT_INTL[e].lack[lang]}
            </p>
          ))
        ) : (
          <p style={body}>{c.noneMissing}</p>
        )}
      </section>

      <section style={section} aria-labelledby="intl-strength">
        <h3 id="intl-strength" style={{ ...h2, fontSize: 18 }}>{c.strength}: {STRENGTH_INTL[r.strength].name[lang]}</h3>
        <p style={body}>{STRENGTH_INTL[r.strength].text[lang]}</p>
        <p style={{ ...body, marginTop: 14 }}>
          <strong style={{ color: INK.ink }}>{c.helpful}:</strong>{" "}
          {r.helpful
            ? <><span style={{ color: EL_COLOR[r.helpful], fontWeight: 600 }}>{ELEMENT_INTL[r.helpful].hanja} {ELEMENT_INTL[r.helpful].name[lang]}</span> — {ELEMENT_INTL[r.helpful].gist[lang]}.</>
            : c.helpfulNone}
        </p>
        {r.helpful && <p style={body}><strong style={{ color: INK.ink }}>{c.lucky}:</strong> {ELEMENT_INTL[r.helpful].lucky[lang]}</p>}
      </section>

      <section style={section} aria-labelledby="intl-luck">
        <h3 id="intl-luck" style={{ ...h2, fontSize: 18 }}>{c.decade}</h3>
        {r.daeunNow ? (
          <>
            <p style={{ ...body, color: INK.ink }}>
              {pillarLabel(r.daeunNow.stem, r.daeunNow.branch, lang)} · {c.ageFrom(r.daeunNow.startAge, r.daeunNow.startYear)}
            </p>
            <p style={body}><strong style={{ color: INK.ink }}>{TEN_GOD_INTL[r.daeunNow.tenGod].name[lang]}</strong> ({TEN_GOD_INTL[r.daeunNow.tenGod].gist[lang]}). {TEN_GOD_INTL[r.daeunNow.tenGod].theme[lang]}</p>
          </>
        ) : <p style={body}>{c.decadeNone}</p>}
        {[{ label: c.year, y: r.thisYear }, { label: c.nextYear, y: r.nextYear }].map(({ label, y }) => (
          <div key={y.year} style={{ marginTop: 18 }}>
            <h4 style={{ fontSize: 16, fontWeight: 600, margin: "0 0 4px" }}>{label} · {y.year} {pillarLabel(y.stem, y.branch, lang)}</h4>
            <p style={body}><strong style={{ color: INK.ink }}>{TEN_GOD_INTL[y.tenGod].name[lang]}</strong> — {TEN_GOD_INTL[y.tenGod].theme[lang]}</p>
          </div>
        ))}
      </section>

      <div style={{ ...section, display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
        <button type="button" onClick={share} style={{ minHeight: 46, padding: "0 20px", borderRadius: 12, border: `1px solid ${INK.gold}`, background: "transparent", color: INK.gold, fontFamily: INTL_SANS, fontSize: 15, fontWeight: 600, cursor: "pointer" }}>
          {copied ? c.copied : c.share}
        </button>
        <Link href={intlPath(lang, "today")} style={{ color: INK.gold, fontSize: 15 }}>{c.todayLink} →</Link>
        {onEdit && (
          <button type="button" onClick={onEdit} style={{ marginLeft: "auto", minHeight: 44, background: "none", border: "none", color: INK.ink45, fontSize: 14, cursor: "pointer", textDecoration: "underline" }}>
            {COPY[lang].form.edit}
          </button>
        )}
      </div>
    </article>
  );
}

/* ── 입구 페이지 앱 ── */

export function IntlSajuApp({ lang }: { lang: Lang }) {
  const [birth, setBirth] = useState<IntlBirth | null>(null);
  const [fp, setFp] = useState<FourPillars | null>(null);
  const [editing, setEditing] = useState(true);
  const [loading, setLoading] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);

  async function run(b: IntlBirth, source: "form" | "remembered") {
    setLoading(true);
    try {
      const index = await loadSeolgi();
      setFp(calcIntlSaju(index, b));
      setBirth(b);
      setEditing(false);
      saveIntlBirth(b);
      track("saju_intl_reading", { lang, source, time_known: b.hour !== null });
      if (source === "form") requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const saved = loadIntlBirth();
    if (saved) void run(saved, "remembered");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div ref={resultRef} style={{ scrollMarginTop: 16 }}>
      {loading && <p aria-live="polite" style={noteStyle}>{COPY[lang].form.loading}</p>}
      {fp && !editing ? (
        <IntlReadingView lang={lang} fp={fp} onEdit={() => setEditing(true)} />
      ) : (
        <IntlBirthForm lang={lang} initial={birth} onDone={(b) => void run(b, "form")} />
      )}
    </div>
  );
}
