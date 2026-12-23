"use client";
/**
 * 2027 정밀 풀이 — 계산으로만 나오는 상세 화면 조각 (원국 상세표, 내 힘의 세기, 대운 표, 열두 달 표, 날마다 달력).
 *
 * 2026-12-23 사용자가 대기업 무료 운세 화면과 비교: "무료도 이 정도로 빽빽하고 보기 좋게 주는데 우리는 대충 준다".
 * 디자인 규칙은 정밀 풀이와 같다 — 강조색은 금색 하나, 왼쪽 색 테두리 카드 없음, 흰 칸 + 얇은 선.
 * 점수 배지는 금색 진하기(아주 좋음·좋음)와 회색 진하기(보통·조심)로만 나눈다.
 */
import { useState } from "react";
import { INK, mix } from "@/lib/saju-ink";
import type { Element, Stem } from "@/lib/saju/constants";
import { getSipshin } from "@/lib/saju/sipshin";
import {
  STAGE_PLAIN, TEN_GOD_GROUP_PLAIN,
  type CalendarDay, type CalendarMonth, type DaeunRow, type PillarDetail, type Report2027Detail,
} from "@/lib/saju/report2027-detail";

const SERIF = 'var(--font-noto-serif-kr), "Apple SD Gothic Neo", serif';
const SANS = 'var(--font-sans), "Apple SD Gothic Neo", sans-serif';

const card: React.CSSProperties = { background: INK.card, border: `1px solid ${INK.cardLine}`, borderRadius: 18, padding: "20px 20px" };
const OH: Record<Element, string> = { 목: "나무", 화: "불", 토: "흙", 금: "쇠", 수: "물" };
const PALACE_LABEL: Record<PillarDetail["palace"], string> = { 시: "시주", 일: "일주 · 나", 월: "월주", 년: "년주" };
const PALACE_ROLE: Record<PillarDetail["palace"], string> = { 시: "말년·자녀", 일: "나·배우자", 월: "부모·일터", 년: "조상·어린 시절" };
const WEEK = ["일", "월", "화", "수", "목", "금", "토"];

// ── 점수 배지 ──

export type Band = "best" | "good" | "mid" | "low";
export function bandOf(score: number): Band {
  if (score >= 62) return "best";
  if (score >= 52) return "good";
  if (score >= 42) return "mid";
  return "low";
}
const BAND_WORD: Record<Band, string> = { best: "아주 좋음", good: "좋음", mid: "보통", low: "조심" };
function bandStyle(b: Band): React.CSSProperties {
  switch (b) {
    case "best": return { background: INK.gold, color: INK.onGold };
    case "good": return { background: mix(INK.gold, 0.16), color: INK.gold };
    case "mid":  return { background: INK.panel, color: INK.ink70 };
    case "low":  return { background: INK.ink45, color: INK.bgRaise };
  }
}

export function ScoreBadge({ score, size = "md" }: { score: number; size?: "sm" | "md" }) {
  const sm = size === "sm";
  return (
    <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", minWidth: sm ? 26 : 34, height: sm ? 20 : 24,
      padding: "0 6px", borderRadius: 999, fontFamily: SANS, fontSize: sm ? 11.5 : 13, fontWeight: 800, ...bandStyle(bandOf(score)) }}>{score}</span>
  );
}

export function BandLegend() {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 10, fontFamily: SANS, fontSize: 12.5, color: INK.ink70 }}>
      {(["best", "good", "mid", "low"] as Band[]).map(b => (
        <span key={b} style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
          <span aria-hidden style={{ width: 12, height: 12, borderRadius: 6, ...bandStyle(b) }} />{BAND_WORD[b]}
        </span>
      ))}
      <span style={{ color: INK.ink45 }}>· 50이 보통</span>
    </div>
  );
}

function Kicker({ children }: { children: React.ReactNode }) {
  return <p style={{ margin: "0 0 10px", fontFamily: SANS, fontSize: 13, fontWeight: 800, color: INK.ink70 }}>{children}</p>;
}

// ── 원국 상세표 ──

/** 기둥마다 십신·지장간·12운성·신살. 위 기둥 타일과 같은 시·일·월·년 순서 */
export function PillarTable({ pillars }: { pillars: PillarDetail[] }) {
  const th: React.CSSProperties = { padding: "10px 8px", fontFamily: SANS, fontSize: 12.5, fontWeight: 700, color: INK.ink45, textAlign: "left", whiteSpace: "nowrap", verticalAlign: "top" };
  const td: React.CSSProperties = { padding: "10px 6px", fontFamily: SANS, fontSize: 13.5, color: INK.ink, textAlign: "center", verticalAlign: "top", borderLeft: `1px solid ${INK.hair}` };
  const self = (p: PillarDetail) => (p.palace === "일" ? { background: mix(INK.gold, 0.06) } : {});
  const row = (label: string, cell: (p: PillarDetail) => React.ReactNode) => (
    <tr style={{ borderTop: `1px solid ${INK.hair}` }}>
      <th scope="row" style={th}>{label}</th>
      {pillars.map(p => <td key={p.palace} style={{ ...td, ...self(p) }}>{cell(p)}</td>)}
    </tr>
  );
  return (
    <div style={{ ...card, padding: 0, overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 420, tableLayout: "fixed" }}>
        <colgroup><col style={{ width: 84 }} />{pillars.map(p => <col key={p.palace} />)}</colgroup>
        <thead>
          <tr>
            <th style={th} />
            {pillars.map(p => (
              <th key={p.palace} scope="col" style={{ ...td, borderTop: "none", padding: "12px 6px", ...self(p) }}>
                <span style={{ display: "block", fontFamily: SANS, fontSize: 12.5, fontWeight: 800, color: p.palace === "일" ? INK.gold : INK.ink70 }}>{PALACE_LABEL[p.palace]}</span>
                <span style={{ display: "block", fontFamily: SERIF, fontSize: 22, fontWeight: 700, marginTop: 4 }}>{p.stem}{p.branch}</span>
                <span style={{ display: "block", fontFamily: SANS, fontSize: 11.5, color: INK.ink45, marginTop: 2 }}>{PALACE_ROLE[p.palace]}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {row("천간 십신", p => p.sipshinStem ?? <b style={{ color: INK.gold }}>나</b>)}
          {row("지지 십신", p => p.sipshinBranch)}
          {row("지장간", p => (
            <span style={{ display: "flex", flexDirection: "column", gap: 3 }}>
              {p.hidden.map((h, i) => <span key={i}><b style={{ fontFamily: SERIF }}>{h.stem}</b> <span style={{ color: INK.ink45, fontSize: 12 }}>{h.sipshin}</span></span>)}
            </span>
          ))}
          {row("12운성", p => (
            <span><b>{p.stage}</b><span style={{ display: "block", fontSize: 11.5, color: INK.ink45, marginTop: 2, wordBreak: "keep-all" }}>{STAGE_PLAIN[p.stage]}</span></span>
          ))}
          {row("신살", p => p.sinsal.length
            ? <span style={{ display: "flex", flexDirection: "column", gap: 2, fontSize: 12.5, color: INK.ink70 }}>{p.sinsal.map(n => <span key={n}>{n}</span>)}</span>
            : <span style={{ color: INK.ink28 }}>없음</span>)}
        </tbody>
      </table>
      <p style={{ margin: 0, padding: "10px 14px 12px", borderTop: `1px solid ${INK.hair}`, fontFamily: SANS, fontSize: 12, color: INK.ink45, lineHeight: 1.6, wordBreak: "keep-all" }}>
        십신은 나(일간)와 각 글자의 관계, 지장간은 지지 속에 숨은 글자, 12운성은 내 기운이 그 자리에서 얼마나 힘을 쓰는지예요.
      </p>
    </div>
  );
}

// ── 내 힘의 세기 ──

export function BodyPanel({ detail, elements }: { detail: Report2027Detail; elements: { el: Element; count: number }[] }) {
  const b = detail.body;
  const max = Math.max(...detail.tenGods.map(t => t.count), 1);
  const total = elements.reduce((n, e) => n + e.count, 0) || 1;
  return (
    <div className="r27-body">
      <div style={card}>
        <Kicker>내 힘의 세기</Kicker>
        <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
          <span style={{ fontFamily: SERIF, fontSize: 30, fontWeight: 700, color: INK.gold }}>{b.label}</span>
          <span style={{ fontFamily: SANS, fontSize: 14, color: INK.ink70 }}>나를 돕는 기운 {b.selfPct}%</span>
        </div>
        <div aria-hidden style={{ position: "relative", height: 10, borderRadius: 5, background: INK.panel, marginTop: 10 }}>
          <span style={{ position: "absolute", inset: 0, width: `${Math.min(100, Math.max(3, b.selfPct))}%`, borderRadius: 5, background: INK.gold }} />
          <span style={{ position: "absolute", left: "50%", top: -3, bottom: -3, width: 1.5, background: INK.ink45 }} />
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 4, fontFamily: SANS, fontSize: 11.5, color: INK.ink45 }}>
          <span>약함</span><span>가운데</span><span>셈</span>
        </div>
        <p style={{ margin: "12px 0 0", fontFamily: SANS, fontSize: 14.5, lineHeight: 1.65, color: INK.ink, wordBreak: "keep-all" }}>{b.plain}.</p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8, marginTop: 14 }}>
          {[
            { l: "필요한 기운", v: b.yongsin ? `${OH[b.yongsin]}(${b.yongsin})` : "고르게" },
            { l: "많으면 버거운 기운", v: b.gisin ? `${OH[b.gisin]}(${b.gisin})` : "없음" },
            { l: "격국", v: b.geok },
          ].map(x => (
            <div key={x.l} style={{ background: INK.panel, borderRadius: 12, padding: "10px 10px", minWidth: 0 }}>
              <p style={{ margin: 0, fontFamily: SANS, fontSize: 11.5, color: INK.ink45, wordBreak: "keep-all" }}>{x.l}</p>
              <p style={{ margin: "4px 0 0", fontFamily: SANS, fontSize: 15, fontWeight: 800, color: INK.ink, wordBreak: "keep-all" }}>{x.v}</p>
            </div>
          ))}
        </div>
      </div>

      <div style={card}>
        <Kicker>다섯 기운 · 다섯 갈래</Kicker>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: 6, textAlign: "center" }}>
          {elements.map(e => (
            <div key={e.el} style={{ background: e.count === 0 ? "transparent" : INK.panel, border: e.count === 0 ? `1px dashed ${INK.cardLine}` : "none", borderRadius: 12, padding: "10px 4px" }}>
              <p style={{ margin: 0, fontFamily: SANS, fontSize: 12, color: INK.ink45 }}>{OH[e.el]}</p>
              <p style={{ margin: "2px 0 0", fontFamily: SERIF, fontSize: 24, fontWeight: 700, color: e.count === 0 ? INK.ink28 : INK.ink }}>{e.count}</p>
              <p style={{ margin: 0, fontFamily: SANS, fontSize: 11, color: INK.ink45 }}>{Math.round((e.count / total) * 100)}%</p>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 7, marginTop: 14 }}>
          {detail.tenGods.map(t => (
            <div key={t.group} style={{ display: "grid", gridTemplateColumns: "92px 1fr 18px", gap: 8, alignItems: "center", fontFamily: SANS }}>
              <span style={{ fontSize: 13, color: INK.ink70 }}><b style={{ color: INK.ink }}>{t.group}</b> {TEN_GOD_GROUP_PLAIN[t.group]}</span>
              <span aria-hidden style={{ height: 8, borderRadius: 4, background: INK.panel, position: "relative", overflow: "hidden" }}>
                <span style={{ position: "absolute", inset: 0, width: `${(t.count / max) * 100}%`, borderRadius: 4, background: t.count === max ? INK.gold : INK.ink28 }} />
              </span>
              <span style={{ fontSize: 13, fontWeight: 800, textAlign: "right", color: t.count === 0 ? INK.ink28 : INK.ink }}>{t.count}</span>
            </div>
          ))}
        </div>
      </div>

      <div style={card}>
        <Kicker>타고난 바탕</Kicker>
        <p style={{ margin: 0, fontFamily: SERIF, fontSize: 17, fontWeight: 700, lineHeight: 1.55, color: INK.ink, wordBreak: "keep-all" }}>{b.trait}</p>
        <p style={{ margin: "8px 0 0", fontFamily: SANS, fontSize: 14, lineHeight: 1.65, color: INK.ink70, wordBreak: "keep-all" }}>{b.caution}</p>
        {detail.sinsal.length > 0 && (
          <div style={{ marginTop: 14, paddingTop: 12, borderTop: `1px solid ${INK.hair}`, display: "flex", flexDirection: "column", gap: 8 }}>
            {detail.sinsal.slice(0, 6).map(s => (
              <p key={s.name} style={{ margin: 0, fontFamily: SANS, fontSize: 13.5, lineHeight: 1.55, color: INK.ink70, wordBreak: "keep-all" }}>
                <b style={{ color: INK.ink }}>{s.name}</b> {s.line}
              </p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── 대운 표 ──

export function DaeunTable({ rows }: { rows: DaeunRow[] }) {
  return (
    <div style={{ ...card, padding: "16px 0 14px" }}>
      <div style={{ display: "flex", gap: 0, overflowX: "auto", padding: "0 12px", scrollbarWidth: "thin" }}>
        {rows.map(r => (
          <div key={r.startYear} style={{ flex: "0 0 92px", textAlign: "center", padding: "10px 4px", borderRadius: 12,
            background: r.now ? mix(INK.gold, 0.1) : "transparent", border: r.now ? `1px solid ${mix(INK.gold, 0.4)}` : "1px solid transparent" }}>
            <p style={{ margin: 0, fontFamily: SANS, fontSize: 12.5, fontWeight: 800, color: r.now ? INK.gold : INK.ink70 }}>{r.startAge}세~</p>
            <p style={{ margin: "1px 0 0", fontFamily: SANS, fontSize: 11, color: INK.ink45 }}>{r.startYear}~{r.startYear + 9}</p>
            <p style={{ margin: "8px 0 0", fontFamily: SERIF, fontSize: 24, fontWeight: 700, lineHeight: 1.15, color: INK.ink }}>{r.stem}<br />{r.branch}</p>
            <p style={{ margin: "6px 0 0", fontFamily: SANS, fontSize: 11.5, color: INK.ink70 }}>{r.sipshinStem}</p>
            <p style={{ margin: 0, fontFamily: SANS, fontSize: 11.5, color: INK.ink45 }}>{r.sipshinBranch} · {r.stage}</p>
            <div style={{ marginTop: 6 }}><ScoreBadge score={r.score} size="sm" /></div>
            <p style={{ margin: "6px 0 0", fontFamily: SANS, fontSize: 11.5, lineHeight: 1.4, color: INK.ink70, wordBreak: "keep-all", minHeight: 32 }}>{r.phrase}</p>
            {r.now && <p style={{ margin: "4px 0 0", fontFamily: SANS, fontSize: 11.5, fontWeight: 800, color: INK.gold }}>2027 여기</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── 열두 달 표 ──

export interface MonthRow { month: number; total: number; career: number; money: number; love: number; title: string }

export function MonthTable({ rows, calendar, dayStem, best, worst }: { rows: MonthRow[]; calendar: CalendarMonth[]; dayStem: Stem; best: number[]; worst: number }) {
  const th: React.CSSProperties = { padding: "10px 6px", fontFamily: SANS, fontSize: 12, fontWeight: 700, color: INK.ink45, textAlign: "center", whiteSpace: "nowrap" };
  const td: React.CSSProperties = { padding: "10px 6px", fontFamily: SANS, fontSize: 13.5, color: INK.ink, textAlign: "center", verticalAlign: "middle" };
  return (
    <div style={{ ...card, padding: 0, overflowX: "auto" }}>
      <div style={{ padding: "14px 16px 10px" }}><BandLegend /></div>
      <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 560 }}>
        <thead>
          <tr style={{ borderTop: `1px solid ${INK.hair}` }}>
            <th style={th}>달</th><th style={th}>그달 기운</th><th style={th}>전체</th><th style={th}>일</th><th style={th}>돈</th><th style={th}>연애</th>
            <th style={{ ...th, textAlign: "left" }}>한 줄</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(r => {
            const cm = calendar[r.month - 1];
            const good = best.includes(r.month), bad = worst === r.month;
            return (
              <tr key={r.month} style={{ borderTop: `1px solid ${INK.hair}`, background: good ? mix(INK.gold, 0.05) : undefined }}>
                <td style={{ ...td, fontWeight: 800, color: good ? INK.gold : INK.ink, whiteSpace: "nowrap" }}>{r.month}월{bad && <span style={{ display: "block", fontSize: 11, fontWeight: 700, color: INK.ink45 }}>쉬어 갈 달</span>}</td>
                <td style={{ ...td, whiteSpace: "nowrap" }}>
                  <span style={{ fontFamily: SERIF, fontSize: 16, fontWeight: 700 }}>{cm.stem}{cm.branch}</span>
                  <span style={{ display: "block", fontSize: 11.5, color: INK.ink45 }}>{getSipshin(dayStem, cm.stem)}</span>
                </td>
                <td style={td}><ScoreBadge score={r.total} /></td>
                <td style={td}><ScoreBadge score={r.career} size="sm" /></td>
                <td style={td}><ScoreBadge score={r.money} size="sm" /></td>
                <td style={td}><ScoreBadge score={r.love} size="sm" /></td>
                <td style={{ ...td, textAlign: "left", fontSize: 14, lineHeight: 1.5, wordBreak: "keep-all", minWidth: 160 }}>{r.title}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ── 날마다 달력 ──

const LEAD_WORD = { career: "일", money: "돈", love: "연애" } as const;

function DayCell({ d, on, onPick }: { d: CalendarDay; on: boolean; onPick: () => void }) {
  const b = bandOf(d.score);
  return (
    <button type="button" onClick={onPick} aria-label={`${d.day}일 ${d.stem}${d.branch} ${d.score}점`}
      style={{ all: "unset", cursor: "pointer", boxSizing: "border-box", minWidth: 0, borderRadius: 10, padding: "6px 2px 7px", textAlign: "center",
        border: `1px solid ${on ? INK.gold : d.mark === "good" ? mix(INK.gold, 0.45) : INK.hair}`,
        background: d.mark === "good" ? mix(INK.gold, 0.08) : INK.card, outline: on ? `2px solid ${mix(INK.gold, 0.35)}` : "none" }}>
      <span style={{ display: "block", fontFamily: SANS, fontSize: 12.5, fontWeight: 800, color: d.weekday === 0 ? INK.gold : INK.ink }}>{d.day}</span>
      <span className="r27-cal-gz" style={{ display: "block", fontFamily: SERIF, fontSize: 12, color: INK.ink45, marginTop: 1 }}>{d.stem}{d.branch}</span>
      <span style={{ display: "inline-block", marginTop: 3, minWidth: 22, padding: "1px 4px", borderRadius: 999, fontFamily: SANS, fontSize: 10.5, fontWeight: 800, ...bandStyle(b) }}>{d.score}</span>
    </button>
  );
}

export function Calendar2027({ calendar }: { calendar: CalendarMonth[] }) {
  const [m, setM] = useState(1);
  const [pick, setPick] = useState<number | null>(null);
  const cm = calendar[m - 1];
  const lead = cm.days[0].weekday;
  const goods = cm.days.filter(d => d.mark === "good").map(d => d.day);
  const bads = cm.days.filter(d => d.mark === "bad").map(d => d.day);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div role="tablist" aria-label="달 고르기" style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 6 }} className="r27-cal-tabs">
        {calendar.map(c => (
          <button key={c.month} role="tab" aria-selected={c.month === m} type="button" onClick={() => { setM(c.month); setPick(null); }}
            style={{ all: "unset", cursor: "pointer", textAlign: "center", padding: "8px 0", borderRadius: 10, fontFamily: SANS, fontSize: 14, fontWeight: 800,
              background: c.month === m ? INK.gold : INK.card, color: c.month === m ? INK.onGold : INK.ink70, border: `1px solid ${c.month === m ? INK.gold : INK.cardLine}` }}>{c.month}월</button>
        ))}
      </div>

      <div className="r27-cal">
        <div style={card}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 6 }}>
            <p style={{ margin: 0, fontFamily: SERIF, fontSize: 19, fontWeight: 700 }}>2027년 {m}월 <span style={{ fontFamily: SANS, fontSize: 13, fontWeight: 600, color: INK.ink45 }}>{cm.stem}{cm.branch}월</span></p>
            <p style={{ margin: 0, fontFamily: SANS, fontSize: 13, color: INK.ink70 }}>
              <b style={{ color: INK.gold }}>좋은 날 {goods.join("·")}일</b> · 조심할 날 {bads.join("·")}일
            </p>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 4, marginTop: 12 }}>
            {WEEK.map((w, i) => <span key={w} style={{ textAlign: "center", fontFamily: SANS, fontSize: 12, fontWeight: 700, color: i === 0 ? INK.gold : INK.ink45, padding: "2px 0" }}>{w}</span>)}
            {Array.from({ length: lead }, (_, i) => <span key={`e${i}`} />)}
            {cm.days.map(d => <DayCell key={d.day} d={d} on={pick === d.day} onPick={() => {
              const next = pick === d.day ? null : d.day;
              setPick(next);
              if (next !== null) {
                // 오른쪽(폰은 아래) 목록에서 그날 줄을 목록 칸 안에서만 보이게 맞춘다 (페이지는 그대로)
                const li = document.getElementById(`r27-d-${next}`), box = li?.parentElement;
                if (li && box) box.scrollTo({ top: li.offsetTop - box.offsetTop - 8, behavior: "smooth" });
              }
            }} />)}
          </div>
          <div style={{ marginTop: 12 }}><BandLegend /></div>
        </div>

        <div style={{ ...card, padding: "6px 0" }}>
          <ol style={{ margin: 0, padding: 0, listStyle: "none", maxHeight: 640, overflowY: "auto", position: "relative" }}>
            {cm.days.map(d => {
              const on = pick === d.day;
              return (
                <li key={d.day} id={`r27-d-${d.day}`} style={{ display: "grid", gridTemplateColumns: "64px 1fr auto", gap: 10, alignItems: "start", padding: "10px 14px",
                  borderTop: d.day === 1 ? "none" : `1px solid ${INK.hair}`, background: on ? mix(INK.gold, 0.08) : d.mark === "good" ? mix(INK.gold, 0.04) : undefined }}>
                  <div style={{ fontFamily: SANS }}>
                    <p style={{ margin: 0, fontSize: 14, fontWeight: 800, color: d.weekday === 0 ? INK.gold : INK.ink }}>{d.day}일 <span style={{ fontWeight: 500, color: INK.ink45 }}>{WEEK[d.weekday]}</span></p>
                    <p style={{ margin: "1px 0 0", fontFamily: SERIF, fontSize: 13, color: INK.ink70 }}>{d.stem}{d.branch} <span style={{ fontFamily: SANS, fontSize: 11, color: INK.ink45 }}>{d.sipshin}</span></p>
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <p style={{ margin: 0, fontFamily: SANS, fontSize: 14, lineHeight: 1.55, color: d.mark === "bad" ? INK.ink70 : INK.ink, wordBreak: "keep-all" }}>
                      {d.mark === "good" && <b style={{ color: INK.gold }}>좋은 날 · </b>}
                      {d.mark === "bad" && <b style={{ color: INK.ink }}>조심할 날 · </b>}
                      {d.line}
                    </p>
                    <p style={{ margin: "3px 0 0", fontFamily: SANS, fontSize: 12, color: INK.ink45 }}>
                      {LEAD_WORD[d.lead]} {d.leadScore}점이 가장 높아요{d.tags.length > 0 && <> · {d.tags.join(" · ")}</>}
                    </p>
                  </div>
                  <ScoreBadge score={d.score} />
                </li>
              );
            })}
          </ol>
        </div>
      </div>
      <p style={{ margin: 0, fontFamily: SANS, fontSize: 12, color: INK.ink45, lineHeight: 1.6, wordBreak: "keep-all" }}>
        날 점수는 그날 일진(그날의 두 글자)을 내 사주에 맞춰 계산했어요. 귀인은 도와주는 사람, 충은 부딪힘, 합은 잘 맞음, 공망은 비어 있는 자리, 역마는 이동, 도화는 매력이에요.
      </p>
    </div>
  );
}

