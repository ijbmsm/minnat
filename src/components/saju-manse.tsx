"use client";

/**
 * 무료 만세력 — 생년월일시 → 원국 여덟 글자·십신·지장간·오행·대운·세운·신살.
 * 계산은 브라우저에서 끝난다 (seolgi.json + 엔진). AI 를 부르지 않고, 서버에 생일을 보내지도 저장하지도 않는다.
 */
import { useState } from "react";
import { useRouter } from "next/navigation";
import { INK } from "@/lib/saju-ink";
import { track } from "@/lib/analytics";
import { BirthDateInput } from "./saju-birth-input";
import { GoldButton, SANS, SERIF } from "./saju-compat-ui";
import { EL_VAR } from "./saju-visual";
import { buildSeolgiIndex, type SeolgiIndex, type SeolgiRow } from "@/lib/saju/seolgi-loader";
import { computeFourPillars, fromKST } from "@/lib/saju/engine";
import { analyzeChart, seyunFacts, type ChartFacts } from "@/lib/saju/chart";
import { lunarToSolar } from "@/lib/saju/lunar";
import { JIJANGGAN } from "@/lib/saju/advanced";
import { STEM_DATA, BRANCH_DATA, type Element } from "@/lib/saju/constants";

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

export function SajuManse() {
  const router = useRouter();
  const [f, setF] = useState<Form>(EMPTY);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [res, setRes] = useState<Result | null>(null);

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

  return (
    <div>
      <div style={card}>
        <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
          <button type="button" style={toggle(f.calType === "solar")} aria-pressed={f.calType === "solar"} onClick={() => setF({ ...f, calType: "solar", isLeapMonth: false })}>양력</button>
          <button type="button" style={toggle(f.calType === "lunar")} aria-pressed={f.calType === "lunar"} onClick={() => setF({ ...f, calType: "lunar" })}>음력</button>
        </div>
        <label htmlFor="manse-birth" style={label}>생년월일 8자리</label>
        <BirthDateInput id="manse-birth" year={f.year} month={f.month} day={f.day} calType={f.calType} isLeapMonth={f.isLeapMonth}
          minYear={1900} forceShowError={tried} nextId="manse-time" inputStyle={field}
          onChange={p => setF(prev => ({ ...prev, ...p }))} />
        {f.calType === "lunar" && (
          <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10, fontFamily: SANS, fontSize: 14, color: INK.ink70 }}>
            <input type="checkbox" checked={f.isLeapMonth} onChange={e => setF({ ...f, isLeapMonth: e.target.checked })} /> 윤달
          </label>
        )}

        <label htmlFor="manse-time" style={{ ...label, marginTop: 16 }}>태어난 시각</label>
        <input id="manse-time" type="time" value={f.time} disabled={f.unknownHour}
          onChange={e => setF({ ...f, time: e.target.value })}
          style={{ ...field, opacity: f.unknownHour ? 0.5 : 1 }} />
        <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10, fontFamily: SANS, fontSize: 14, color: INK.ink70 }}>
          <input type="checkbox" checked={f.unknownHour} onChange={e => setF({ ...f, unknownHour: e.target.checked, time: e.target.checked ? "" : f.time })} />
          시간을 몰라요 (시주 없이 세 기둥으로)
        </label>
        {tried && !timeOk && (
          <p style={{ margin: "8px 0 0", fontFamily: SANS, fontSize: 13, color: "var(--sj-el-fire)" }}>시각을 넣거나 &lsquo;시간을 몰라요&rsquo;를 골라 주세요.</p>
        )}

        <div style={{ ...label, marginTop: 16 }}>성별 <span style={{ fontWeight: 400, color: INK.ink45 }}>(대운 방향에 써요)</span></div>
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" style={toggle(f.sex === "female")} aria-pressed={f.sex === "female"} onClick={() => setF({ ...f, sex: "female" })}>여</button>
          <button type="button" style={toggle(f.sex === "male")} aria-pressed={f.sex === "male"} onClick={() => setF({ ...f, sex: "male" })}>남</button>
        </div>
        {tried && f.sex === "" && (
          <p style={{ margin: "8px 0 0", fontFamily: SANS, fontSize: 13, color: "var(--sj-el-fire)" }}>성별을 골라 주세요. 대운이 흐르는 방향이 성별로 갈려요.</p>
        )}

        <div style={{ marginTop: 18 }}>
          <GoldButton onClick={submit} disabled={busy}>{busy ? "계산하는 중…" : "만세력 보기"}</GoldButton>
        </div>
        {err && <p role="alert" style={{ margin: "10px 0 0", fontFamily: SANS, fontSize: 14, color: "var(--sj-el-fire)" }}>{err}</p>}
        <p style={{ margin: "12px 0 0", fontFamily: SANS, fontSize: 12.5, color: INK.ink45, lineHeight: 1.6, wordBreak: "keep-all" }}>
          계산은 이 기기 안에서 끝나요. 생년월일을 서버에 보내거나 저장하지 않아요.
        </p>
      </div>

      {res && <ManseResult res={res} onReading={goReading} />}
    </div>
  );
}

function ElText({ el, children, size }: { el: Element; children: React.ReactNode; size?: number }) {
  return <span style={{ color: EL_VAR[el], fontSize: size }}>{children}</span>;
}

function ManseResult({ res, onReading }: { res: Result; onReading: () => void }) {
  const { facts, solar, hour, minute, sex } = res;
  const { fp, pillars, advanced, elements, elementTotal, sinsal, daeun } = facts;
  // 화면은 시·일·월·년 순 (오른쪽에서 왼쪽으로 읽는 만세력 관례)
  const cols = [...pillars].reverse();
  const thisYear = new Date().getFullYear();
  const age = thisYear - (fp.trace.birthYear ?? solar.year);
  const currentDaeun = [...daeun].reverse().find(dd => dd.startYear <= thisYear) ?? null;
  const seyun = seyunFacts(fp.day.stem, Array.from({ length: 10 }, (_, i) => thisYear + i));
  const body = advanced.bodyStrength === "strong" ? "신강" : advanced.bodyStrength === "weak" ? "신약" : "중화";
  const maxEl = Math.max(...ELEMENTS.map(e => elements[e]), 1);
  const th = { fontFamily: SANS, fontSize: 12, color: INK.ink45, fontWeight: 600, padding: "8px 4px", textAlign: "left" as const };
  const td = { textAlign: "center" as const, padding: "8px 4px", borderLeft: `1px solid ${INK.hair}` };

  return (
    <section id="manse-result" aria-labelledby="manse-result-h" style={{ marginTop: 24, scrollMarginTop: 72 }}>
      <h2 id="manse-result-h" style={{ fontFamily: SERIF, fontSize: 20, fontWeight: 600, margin: "0 0 4px" }}>
        {fp.day.stem}{fp.day.branch}일주 · {STEM_DATA[fp.day.stem].hanja}{BRANCH_DATA[fp.day.branch].hanja}
      </h2>
      <p style={{ margin: "0 0 14px", fontFamily: SANS, fontSize: 13.5, color: INK.ink70, lineHeight: 1.6 }}>
        양력 {solar.year}.{solar.month}.{solar.day} {hour === null ? "· 시간 모름" : `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`} · {sex === "male" ? "남" : "여"} · 월주 기준 절기 {fp.trace.monthTermName}
        {fp.trace.tzAdjust ? ` · ${fp.trace.tzAdjust} 보정` : ""}
      </p>
      {fp.trace.boundaryCaution && (
        <p style={{ margin: "0 0 14px", fontFamily: SANS, fontSize: 13, color: INK.gold, lineHeight: 1.6 }}>
          절기나 날짜가 바뀌는 시각 가까이에 태어나서, 몇 분 차이로 기둥이 달라질 수 있어요.
        </p>
      )}

      {/* 원국표 */}
      <div style={{ ...card, padding: "6px 10px" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed" }}>
          <caption className="sr-only">사주 원국 — 시주, 일주, 월주, 년주</caption>
          <thead>
            <tr>
              <th style={{ ...th, width: 56 }} />
              {cols.map(p => <th key={p.palace} scope="col" style={{ ...th, textAlign: "center" }}>{p.palace}주</th>)}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row" style={th}>십신</th>
              {cols.map(p => <td key={p.palace} style={{ ...td, fontFamily: SANS, fontSize: 12.5, color: INK.ink70 }}>{p.sipshinStem ?? "일간(나)"}</td>)}
            </tr>
            <tr>
              <th scope="row" style={th}>천간</th>
              {cols.map(p => (
                <td key={p.palace} style={{ ...td, fontFamily: SERIF, fontSize: 30, fontWeight: 600, lineHeight: 1.1, background: p.palace === "일" ? "rgb(var(--sj-gold-rgb) / 0.05)" : undefined }}>
                  <ElText el={p.stemElement}>{STEM_DATA[p.stem].hanja}</ElText>
                  <div style={{ fontFamily: SANS, fontSize: 12, fontWeight: 500, color: INK.ink70 }}>{p.stem} · {p.stemElement}</div>
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row" style={th}>지지</th>
              {cols.map(p => (
                <td key={p.palace} style={{ ...td, fontFamily: SERIF, fontSize: 30, fontWeight: 600, lineHeight: 1.1, background: p.palace === "일" ? "rgb(var(--sj-gold-rgb) / 0.05)" : undefined }}>
                  <ElText el={p.branchElement}>{BRANCH_DATA[p.branch].hanja}</ElText>
                  <div style={{ fontFamily: SANS, fontSize: 12, fontWeight: 500, color: INK.ink70 }}>{p.branch} · {BRANCH_DATA[p.branch].animal}</div>
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row" style={th}>십신</th>
              {cols.map(p => <td key={p.palace} style={{ ...td, fontFamily: SANS, fontSize: 12.5, color: INK.ink70 }}>{p.sipshinBranch}</td>)}
            </tr>
            <tr>
              <th scope="row" style={th}>지장간</th>
              {cols.map(p => (
                <td key={p.palace} style={{ ...td, fontFamily: SANS, fontSize: 12, color: INK.ink70, lineHeight: 1.5 }}>
                  {(JIJANGGAN[p.branch] ?? []).map(j => <div key={j.pos + j.stem}>{j.stem}<span style={{ color: INK.ink45 }}> {POS_KO[j.pos] ?? ""}</span></div>)}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      {/* 오행 · 신강신약 · 격국 · 용신 */}
      <div style={{ ...card, marginTop: 12 }}>
        <h3 style={{ fontFamily: SANS, fontSize: 15, fontWeight: 700, margin: "0 0 10px" }}>오행 개수 <span style={{ fontWeight: 400, color: INK.ink45, fontSize: 13 }}>글자 {elementTotal}개 기준</span></h3>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 8, alignItems: "end" }}>
          {ELEMENTS.map(e => (
            <div key={e} style={{ textAlign: "center", fontFamily: SANS }}>
              <div style={{ height: 56, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
                <div aria-hidden style={{ width: 22, height: `${Math.max(4, (elements[e] / maxEl) * 56)}px`, borderRadius: 4, background: EL_VAR[e], opacity: elements[e] ? 0.85 : 0.2 }} />
              </div>
              <div style={{ marginTop: 6, fontSize: 18, fontWeight: 700, color: EL_VAR[e] }}>{elements[e]}</div>
              <div style={{ fontSize: 12.5, color: INK.ink70 }}>{e}</div>
            </div>
          ))}
        </div>
        <dl style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "6px 12px", margin: "16px 0 0", fontFamily: SANS, fontSize: 14 }}>
          <dt style={{ color: INK.ink45 }}>신강·신약</dt><dd style={{ margin: 0 }}>{body}</dd>
          <dt style={{ color: INK.ink45 }}>격국</dt><dd style={{ margin: 0 }}>{advanced.geokGuk.name}</dd>
          <dt style={{ color: INK.ink45 }}>용신</dt><dd style={{ margin: 0 }}>{advanced.yongSin.yongsin ? <ElText el={advanced.yongSin.yongsin}>{advanced.yongSin.yongsin}</ElText> : "중화"}{advanced.yongSin.gisin ? <> · 기신 <ElText el={advanced.yongSin.gisin}>{advanced.yongSin.gisin}</ElText></> : null}</dd>
          {sinsal.length > 0 && (<><dt style={{ color: INK.ink45 }}>신살</dt><dd style={{ margin: 0 }}>{Array.from(new Set(sinsal.map(s => s.name))).join(" · ")}</dd></>)}
        </dl>
      </div>

      {/* 대운 */}
      {daeun.length > 0 && (
        <div style={{ ...card, marginTop: 12 }}>
          <h3 style={{ fontFamily: SANS, fontSize: 15, fontWeight: 700, margin: "0 0 10px" }}>대운 <span style={{ fontWeight: 400, color: INK.ink45, fontSize: 13 }}>숫자는 대운수 · 올해 만 {age}세</span></h3>
          <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 4, scrollbarWidth: "thin" }}>
            {daeun.map(dd => {
              const now = currentDaeun?.startYear === dd.startYear;
              return (
                <div key={dd.startYear} style={{ flex: "0 0 64px", textAlign: "center", borderRadius: 10, padding: "8px 2px",
                  border: `1px solid ${now ? INK.gold : INK.hair}`, background: now ? "rgb(var(--sj-gold-rgb) / 0.08)" : "transparent" }}>
                  <div style={{ fontFamily: SANS, fontSize: 12, color: now ? INK.gold : INK.ink45, fontWeight: now ? 700 : 500 }}>{dd.daeunSu}</div>
                  <div style={{ fontFamily: SERIF, fontSize: 20, fontWeight: 600, lineHeight: 1.2, margin: "4px 0" }}>
                    <ElText el={STEM_DATA[dd.stem].element}>{STEM_DATA[dd.stem].hanja}</ElText><br />
                    <ElText el={BRANCH_DATA[dd.branch].element}>{BRANCH_DATA[dd.branch].hanja}</ElText>
                  </div>
                  <div style={{ fontFamily: SANS, fontSize: 11, color: INK.ink70, lineHeight: 1.4 }}>{dd.sipshinStem}<br />{dd.sipshinBranch}</div>
                  <div style={{ fontFamily: SANS, fontSize: 10.5, color: INK.ink45, marginTop: 4 }}>{dd.startYear}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 세운 */}
      <div style={{ ...card, marginTop: 12 }}>
        <h3 style={{ fontFamily: SANS, fontSize: 15, fontWeight: 700, margin: "0 0 10px" }}>세운 <span style={{ fontWeight: 400, color: INK.ink45, fontSize: 13 }}>올해부터 10년</span></h3>
        <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 4, scrollbarWidth: "thin" }}>
          {seyun.map(s => (
            <div key={s.year} style={{ flex: "0 0 64px", textAlign: "center", borderRadius: 10, padding: "8px 2px",
              border: `1px solid ${s.year === thisYear ? INK.gold : INK.hair}`, background: s.year === thisYear ? "rgb(var(--sj-gold-rgb) / 0.08)" : "transparent" }}>
              <div style={{ fontFamily: SANS, fontSize: 12, color: s.year === thisYear ? INK.gold : INK.ink45, fontWeight: s.year === thisYear ? 700 : 500 }}>{s.year}</div>
              <div style={{ fontFamily: SERIF, fontSize: 20, fontWeight: 600, lineHeight: 1.2, margin: "4px 0" }}>
                <ElText el={s.stemElement}>{STEM_DATA[s.stem].hanja}</ElText><br />
                <ElText el={s.branchElement}>{BRANCH_DATA[s.branch].hanja}</ElText>
              </div>
              <div style={{ fontFamily: SANS, fontSize: 11, color: INK.ink70, lineHeight: 1.4 }}>{s.sipshinStem}<br />{s.sipshinBranch}</div>
            </div>
          ))}
        </div>
      </div>

      <div style={{ marginTop: 18 }}>
        <GoldButton onClick={onReading}>이 사주로 AI 종합 풀이 보기</GoldButton>
        <p style={{ margin: "10px 0 0", textAlign: "center", fontFamily: SANS, fontSize: 12.5, color: INK.ink45, wordBreak: "keep-all" }}>
          만세력은 계산표예요. 성격·올해 흐름 같은 해석은 종합 풀이에서 볼 수 있어요.
        </p>
      </div>
    </section>
  );
}
