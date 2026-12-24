"use client";
/**
 * 2027 새해 운세 — 계산으로만 나오는 상세 화면 조각 (원국 상세표, 내 힘의 세기, 대운 표, 열두 달 표, 날마다 달력).
 *
 * 2026-12-23 사용자가 대기업 무료 운세 화면과 비교: "무료도 이 정도로 빽빽하고 보기 좋게 주는데 우리는 대충 준다".
 * 디자인 규칙은 정밀 풀이와 같다 — 강조색은 금색 하나, 왼쪽 색 테두리 카드 없음, 흰 칸 + 얇은 선.
 * 점수 배지는 금색 진하기(아주 좋음·좋음)와 회색 진하기(보통·조심)로만 나눈다.
 */
import { toneOf, type FlowTone } from "@/lib/saju/flow";
import { roundShares } from "@/lib/saju/verdict";
import { useState } from "react";
import { INK, mix } from "@/lib/saju-ink";
import type { Element, Sipshin, Stem } from "@/lib/saju/constants";
import { getSipshin } from "@/lib/saju/sipshin";
import { SIPSHIN_PLAIN } from "@/lib/saju/plain-flow";
import { BRANCH_DATA, STEM_DATA } from "@/lib/saju/constants";
import { PillarColumns } from "./saju-visual";
import { SAJU_STAT, SajuKicker } from "./saju-ui";
import { HANJI, HANJI_BOX } from "./saju-hanji";
import {
  STAGE_PLAIN, TEN_GOD_GROUP_PLAIN,
  type CalendarDay, type CalendarMonth, type DaeunRow, type PillarDetail, type Report2027Detail,
} from "@/lib/saju/report2027-detail";

const SERIF = 'var(--font-noto-serif-kr), "Apple SD Gothic Neo", serif';
const SANS = 'var(--font-sans), "Apple SD Gothic Neo", sans-serif';

// 칸은 공용 디자인 세트(saju-ui.tsx) — 종합 풀이 칸과 같은 값
// 한지 화면 (docs/saju-hanji-spec.md §2): 칸 안 작은 상자는 테두리 없이 바탕만 다르게
const card = HANJI_BOX;
const OH: Record<Element, string> = { 목: "나무", 화: "불", 토: "흙", 금: "쇠", 수: "물" };
const PALACE_LABEL: Record<PillarDetail["palace"], string> = { 시: "시주", 일: "일주 · 나", 월: "월주", 년: "년주" };
const PALACE_ROLE: Record<PillarDetail["palace"], string> = { 시: "말년·자녀", 일: "나·배우자", 월: "부모·일터", 년: "조상·어린 시절" };
const WEEK = ["일", "월", "화", "수", "목", "금", "토"];

/** 신살 이름 → 두세 글자 쉬운 말 (표 칸용). 긴 풀이는 '타고난 바탕' 칸에 따로 있다 */
const SINSAL_SHORT: Record<string, string> = {
  도화살: "매력", 역마살: "이동", 화개살: "몰두", 천을귀인: "도와줄 사람", 양인살: "밀어붙임", 백호대살: "강한 기세",
  원진살: "작은 서운함", 귀문관살: "예민한 감각", 겁살: "뜻밖의 변화", 재살: "말조심", 천살: "뜻대로 안 됨", 지살: "자리 옮김",
  망신살: "드러남", 장성살: "앞장섬", 반안살: "안정", 육해살: "거리 조절", 공망: "비어 있는 자리", 괴강살: "센 고집",
  문창귀인: "글·공부 재주", 홍염살: "끌림",
};
/** 격국 → 한 줄 (모르는 이름이면 이름만) */
const GEOK_PLAIN: Record<string, string> = {
  정관격: "규칙과 자리를 지키는 틀", 편관격: "책임과 도전을 견디는 틀", 정재격: "차곡차곡 모으는 틀", 편재격: "넓게 움직여 버는 틀",
  식신격: "재주를 꾸준히 내는 틀", 상관격: "말과 아이디어로 바꾸는 틀", 정인격: "배우고 도움받는 틀", 편인격: "혼자 깊이 파는 틀",
  건록격: "내 힘으로 서는 틀", 양인격: "한번 정하면 밀고 가는 틀",
};
/** 날 표시 → 쉬운 말 */
const TAG_PLAIN: Record<string, string> = { 귀인: "도와줄 사람", 도화: "눈에 띄는 날", 역마: "이동", 공망: "헛걸음 주의", 충: "부딪힘", 합: "잘 맞음" };

/** 십신 이름 아래 작은 쉬운 말 */
// ── 점수 배지 ──

export type Band = "best" | "good" | "mid" | "low";
/**
 * 등급 잣대는 엔진 하나(flow.toneOf: 78 아주 좋음 · 62 좋음 · 42 보통)를 그대로 쓴다.
 * 2026-12-24 까지 이 화면만 62·52·42 로 따로 잘라서, 같은 59점이 직업운에서는 "보통", 여기서는 "좋음" 색이었고
 * 62점이 "아주 좋음" 색인데 오늘의 사주 75점은 "좋음" 이었다 (사용자 비평 두 번 모두 짚음).
 */
const TONE_BAND: Record<FlowTone, Band> = { 대길: "best", 길: "good", 평: "mid", 주의: "low" };
export function bandOf(score: number): Band {
  return TONE_BAND[toneOf(score)];
}
const BAND_WORD: Record<Band, string> = { best: "아주 좋음", good: "좋음", mid: "보통", low: "조심" };
/**
 * 등급을 색 면이 아니라 글자의 무게로 — 붉은 면·회색 면 배지가 한지 화면에서 예전 디자인처럼 보였다 (2026-12-25 사용자: "종합사주처럼 바꿔줘").
 * 아주 좋음은 인주색 굵게, 좋음은 먹색 굵게, 보통은 본문색, 조심은 옅게 + 점선 밑줄. 붉은색은 가장 높은 등급 하나에만 쓴다.
 */
function bandStyle(b: Band): React.CSSProperties {
  switch (b) {
    case "best": return { color: HANJI.seal, fontWeight: 800 };
    case "good": return { color: HANJI.ink, fontWeight: 800 };
    case "mid":  return { color: HANJI.ink2, fontWeight: 500 };
    case "low":  return { color: HANJI.ink3, fontWeight: 500, textDecoration: "underline dotted", textUnderlineOffset: 4 };
  }
}

export function ScoreBadge({ score, size = "md" }: { score: number; size?: "sm" | "md" }) {
  const sm = size === "sm";
  return (
    <span style={{ display: "inline-block", minWidth: sm ? 22 : 28, textAlign: "center", fontFamily: SERIF, fontSize: sm ? 14.5 : 18, lineHeight: 1.2,
      fontVariantNumeric: "tabular-nums", ...bandStyle(bandOf(score)) }}>{score}</span>
  );
}

export function BandLegend() {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 10, fontFamily: SANS, fontSize: 12, color: INK.ink70 }}>
      {(["best", "good", "mid", "low"] as Band[]).map(b => (
        <span key={b} style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
          <span aria-hidden style={{ fontFamily: SERIF, fontSize: 14.5, ...bandStyle(b) }}>00</span>{BAND_WORD[b]}
        </span>
      ))}
      <span style={{ color: INK.ink45 }}>· 50이 보통</span>
    </div>
  );
}

function Kicker({ children }: { children: React.ReactNode }) {
  return <SajuKicker muted style={{ marginBottom: 10 }}>{children}</SajuKicker>;
}

// ── 원국 상세표 ──

/** 기둥마다 십신·지장간·12운성·신살. 위 기둥 타일과 같은 시·일·월·년 순서 */
export function PillarTable({ pillars }: { pillars: PillarDetail[] }) {
  // 원국 표는 사이트 공용 PillarColumns (docs/saju-style.md §3) — 무료 사주 결과의 원국 표와 같은 모양
  const order: PillarDetail["palace"][] = ["시", "일", "월", "년"];
  const cols = order.map(k => pillars.find(p => p.palace === k)).filter((p): p is PillarDetail => !!p);
  const cell = (plain: string, name: string) => (
    <span style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 1 }}>
      <b style={{ fontWeight: 700, color: INK.ink, wordBreak: "keep-all" }}>{plain}</b>
      <span style={{ fontSize: 12, color: INK.ink45 }}>{name}</span>
    </span>
  );
  return (
    <div style={{ ...card, padding: "6px 10px" }}>
      <PillarColumns
        ariaLabel="사주 원국 — 시주, 일주, 월주, 년주"
        gutter={64}
        cols={cols.map(p => ({
          key: p.palace, label: PALACE_LABEL[p.palace], stem: p.stem, branch: p.branch, isSelf: p.palace === "일",
          top: p.sipshinStem ?? "나 자신", stemSub: `${p.stem} · ${STEM_DATA[p.stem].element}`,
          branchSub: `${p.branch} · ${BRANCH_DATA[p.branch].animal}`, bottom: p.sipshinBranch,
        }))}
        extraRows={[
          { label: "자리 뜻", cells: cols.map(p => <span key={p.palace} style={{ wordBreak: "keep-all" }}>{PALACE_ROLE[p.palace]}</span>) },
          { label: "윗글자 역할", cells: cols.map(p => p.sipshinStem ? cell(SIPSHIN_PLAIN[p.sipshinStem].split("·")[0], p.sipshinStem) : <b key={p.palace} style={{ color: HANJI.seal }}>나 자신</b>) },
          { label: "아랫글자 역할", cells: cols.map(p => cell(SIPSHIN_PLAIN[p.sipshinBranch].split("·")[0], p.sipshinBranch)) },
          { label: "속 글자", cells: cols.map(p => (
            <span key={p.palace} style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              {p.hidden.map((h, i) => <span key={i} style={{ wordBreak: "keep-all" }}><b style={{ fontFamily: SERIF }}>{h.stem}</b> <span style={{ color: INK.ink45, fontSize: 12 }}>{h.sipshin}</span></span>)}
            </span>
          )) },
          { label: "이 자리 내 힘", cells: cols.map(p => cell(STAGE_PLAIN[p.stage], p.stage)) },
          { label: "붙은 기질", cells: cols.map(p => p.sinsal.length
            ? <span key={p.palace} style={{ display: "flex", flexDirection: "column", gap: 3 }}>{p.sinsal.map(n => <span key={n}>{cell(SINSAL_SHORT[n] ?? n, n)}</span>)}</span>
            : <span key={p.palace} style={{ color: INK.ink28 }}>없음</span>) },
        ]}
      />
      <p style={{ margin: 0, padding: "10px 4px 8px", fontFamily: SANS, fontSize: 12, color: INK.ink45, lineHeight: 1.6, wordBreak: "keep-all" }}>
        굵은 글씨가 쉬운 말이고, 작은 회색 글씨는 사주에서 쓰는 이름이에요. 기둥마다 윗글자·아랫글자가 나에게 어떤 역할인지, 그 자리에서 내 힘이 얼마나 쓰이는지를 정리했어요.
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
          <span style={{ fontFamily: SERIF, fontSize: 26, fontWeight: 700, color: HANJI.seal }}>{b.label === "신강" ? "내 힘이 센 편" : b.label === "신약" ? "내 힘이 약한 편" : "균형 잡힌 편"}</span>
          <span style={{ fontFamily: SANS, fontSize: 12, color: INK.ink45 }}>{b.label}</span>
        </div>
        <div aria-hidden style={{ position: "relative", height: 10, borderRadius: 2, background: INK.panel, marginTop: 10 }}>
          <span style={{ position: "absolute", inset: 0, width: `${Math.min(100, Math.max(3, b.selfPct))}%`, borderRadius: 2, background: HANJI.seal }} />
          <span style={{ position: "absolute", left: "50%", top: -3, bottom: -3, width: 1.5, background: INK.ink45 }} />
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 4, fontFamily: SANS, fontSize: 12, color: INK.ink45 }}>
          <span>약함</span><span>가운데</span><span>셈</span>
        </div>
        <p style={{ margin: "12px 0 0", fontFamily: SANS, fontSize: 14.5, lineHeight: 1.65, color: INK.ink, wordBreak: "keep-all" }}>
          힘의 크기로 보면 나를 돕는 쪽이 {b.selfPct}%예요. 글자 수가 아니라 자리와 태어난 계절의 무게까지 넣은 값이에요. {b.plain}.
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8, marginTop: 14 }}>
          {[
            { l: "채우면 좋은 기운", v: b.yongsin ? `${OH[b.yongsin]} 기운` : "고르게", sub: b.yongsin ? "용신" : undefined },
            { l: "많으면 버거운 기운", v: b.gisin ? `${OH[b.gisin]} 기운` : "없음", sub: b.gisin ? "기신" : undefined },
            { l: "타고난 틀", v: GEOK_PLAIN[b.geok] ?? b.geok, sub: GEOK_PLAIN[b.geok] ? b.geok : undefined },
          ].map(x => (
            <div key={x.l} style={{ ...SAJU_STAT, borderRadius: 0, padding: "10px 10px" }}>
              <p style={{ margin: 0, fontFamily: SANS, fontSize: 12, color: INK.ink45, wordBreak: "keep-all" }}>{x.l}</p>
              <p style={{ margin: "4px 0 0", fontFamily: SANS, fontSize: 14.5, fontWeight: 800, lineHeight: 1.4, color: INK.ink, wordBreak: "keep-all" }}>{x.v}</p>
              {x.sub && <p style={{ margin: "2px 0 0", fontFamily: SANS, fontSize: 12, color: INK.ink45 }}>{x.sub}</p>}
            </div>
          ))}
        </div>
      </div>

      <div style={card}>
        <Kicker>다섯 기운과 내가 잘 쓰는 힘</Kicker>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: 6, textAlign: "center" }}>
          {elements.map((e, ei) => (
            <div key={e.el} style={{ background: e.count === 0 ? "transparent" : INK.panel, border: e.count === 0 ? `1px dashed ${INK.cardLine}` : "none", borderRadius: 2, padding: "10px 4px" }}>
              <p style={{ margin: 0, fontFamily: SANS, fontSize: 12, color: INK.ink45 }}>{OH[e.el]}</p>
              <p style={{ margin: "2px 0 0", fontFamily: SERIF, fontSize: 22, fontWeight: 700, color: e.count === 0 ? INK.ink28 : INK.ink }}>{e.count}</p>
              <p style={{ margin: 0, fontFamily: SANS, fontSize: 12, color: INK.ink45 }}>{roundShares(elements.map(x => x.count))[ei]}%</p>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 7, marginTop: 14 }}>
          {detail.tenGods.map(t => (
            <div key={t.group} style={{ display: "grid", gridTemplateColumns: "108px 1fr 18px", gap: 8, alignItems: "center", fontFamily: SANS }}>
              <span style={{ fontSize: 13.5, color: INK.ink70 }}><b style={{ color: INK.ink }}>{TEN_GOD_GROUP_PLAIN[t.group]}</b> <span style={{ fontSize: 12, color: INK.ink45 }}>{t.group}</span></span>
              <span aria-hidden style={{ height: 8, borderRadius: 2, background: INK.panel, position: "relative", overflow: "hidden" }}>
                <span style={{ position: "absolute", inset: 0, width: `${(t.count / max) * 100}%`, borderRadius: 2, background: t.count === max ? HANJI.seal : INK.ink28 }} />
              </span>
              <span style={{ fontSize: 13.5, fontWeight: 800, textAlign: "right", color: t.count === 0 ? INK.ink28 : INK.ink }}>{t.count}</span>
            </div>
          ))}
        </div>
        <p style={{ margin: "10px 0 0", fontFamily: SANS, fontSize: 12, color: INK.ink45, lineHeight: 1.6, wordBreak: "keep-all" }}>
          막대가 긴 쪽이 내가 자연스럽게 잘 쓰는 힘이에요.
        </p>
      </div>

      <div style={card}>
        <Kicker>타고난 바탕</Kicker>
        <p style={{ margin: 0, fontFamily: SERIF, fontSize: 18, fontWeight: 700, lineHeight: 1.55, color: INK.ink, wordBreak: "keep-all" }}>{b.trait}</p>
        <p style={{ margin: "8px 0 0", fontFamily: SANS, fontSize: 14.5, lineHeight: 1.65, color: INK.ink70, wordBreak: "keep-all" }}>{b.caution}</p>
        {detail.sinsal.length > 0 && (
          <div style={{ marginTop: 14, paddingTop: 12, borderTop: `1px solid ${INK.hair}`, display: "flex", flexDirection: "column", gap: 8 }}>
            {detail.sinsal.slice(0, 6).map(s => (
              <p key={s.name} style={{ margin: 0, fontFamily: SANS, fontSize: 13.5, lineHeight: 1.55, color: INK.ink70, wordBreak: "keep-all" }}>
                <b style={{ color: INK.ink }}>{SINSAL_SHORT[s.name] ?? s.name}</b> <span style={{ fontSize: 12, color: INK.ink45 }}>{s.name}</span> {s.line}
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
          <div key={r.startYear} style={{ flex: "0 0 92px", textAlign: "center", padding: "10px 4px", borderRadius: 2,
            background: r.now ? mix(HANJI.seal, 0.1) : "transparent", border: r.now ? `1px solid ${mix(HANJI.seal, 0.4)}` : "1px solid transparent" }}>
            <p style={{ margin: 0, fontFamily: SANS, fontSize: 12, fontWeight: 800, color: r.now ? HANJI.seal : INK.ink70 }}>{r.startAge}세~</p>
            <p style={{ margin: "1px 0 0", fontFamily: SANS, fontSize: 12, color: INK.ink45 }}>{r.startYear}~{r.startYear + 9}</p>
            <p style={{ margin: "8px 0 0", fontFamily: SERIF, fontSize: 22, fontWeight: 700, lineHeight: 1.15, color: INK.ink }}>{r.stem}<br />{r.branch}</p>
            <p style={{ margin: "6px 0 0", fontFamily: SANS, fontSize: 12, color: INK.ink45 }}>{r.sipshinStem}</p>
            <div style={{ marginTop: 6 }}><ScoreBadge score={r.score} size="sm" /></div>
            <p style={{ margin: "6px 0 0", fontFamily: SANS, fontSize: 12, lineHeight: 1.4, color: INK.ink70, wordBreak: "keep-all", minHeight: 32 }}>{r.phrase}</p>
            {r.now && <p style={{ margin: "4px 0 0", fontFamily: SANS, fontSize: 12, fontWeight: 800, color: HANJI.seal }}>2027 여기</p>}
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
      <div style={{ padding: "0 0 10px" }}><BandLegend /></div>
      {/* 폰 폭에서는 '한 줄' 칸을 접는다 — 옆으로 밀어야 보여서 연애 칸이 잘린 채로 읽혔다 (2026-12-24 사용자 비평). 한 줄은 바로 아래 열두 달 계획표에 있다 */}
      {/* 종합의 명식 표와 같은 괘선 — 위아래 겹선, 줄 사이 가는 선. 줄에 색 면을 깔지 않는다 */}
      <table style={{ width: "100%", borderCollapse: "collapse", borderTop: `3px double ${HANJI.ruleStrong}`, borderBottom: `3px double ${HANJI.ruleStrong}` }}>
        <thead>
          <tr>
            <th style={th}>달</th><th style={th}>그달 기운</th><th style={th}>전체</th><th style={th}>일</th><th style={th}>돈</th><th style={th}>연애</th>
            <th className="max-[560px]:hidden" style={{ ...th, textAlign: "left" }}>한 줄</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(r => {
            const cm = calendar[r.month - 1];
            const caution = toneOf(r.total) === "주의";
            const good = best.includes(r.month), bad = caution || worst === r.month;
            return (
              <tr key={r.month} style={{ borderTop: `1px solid ${HANJI.rule}` }}>
                <td style={{ ...td, fontFamily: SERIF, fontSize: 16, fontWeight: 700, color: good ? HANJI.seal : HANJI.ink, whiteSpace: "nowrap" }}>{r.month}월{bad && <span style={{ display: "block", fontSize: 12, fontWeight: 700, color: INK.ink45 }}>{caution ? "조심할 달" : "가장 낮은 달"}</span>}</td>
                <td style={{ ...td, whiteSpace: "nowrap" }}>
                  <span style={{ fontFamily: SERIF, fontSize: 16, fontWeight: 700 }}>{cm.stem}{cm.branch}</span>
                  <span style={{ display: "block", fontSize: 12, color: INK.ink45, whiteSpace: "normal", wordBreak: "keep-all" }}>{SIPSHIN_PLAIN[getSipshin(dayStem, cm.stem)]}</span>
                </td>
                <td style={td}><ScoreBadge score={r.total} /></td>
                <td style={td}><ScoreBadge score={r.career} size="sm" /></td>
                <td style={td}><ScoreBadge score={r.money} size="sm" /></td>
                <td style={td}><ScoreBadge score={r.love} size="sm" /></td>
                <td className="max-[560px]:hidden" style={{ ...td, textAlign: "left", fontSize: 14.5, lineHeight: 1.5, wordBreak: "keep-all", minWidth: 160 }}>{r.title}</td>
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
      style={{ all: "unset", cursor: "pointer", boxSizing: "border-box", minWidth: 0, borderRadius: 2, padding: "6px 2px 7px", textAlign: "center",
        border: `1px solid ${on ? HANJI.seal : d.mark === "good" ? mix(HANJI.seal, 0.45) : INK.hair}`,
        background: d.mark === "good" ? mix(HANJI.seal, 0.08) : INK.card, outline: on ? `2px solid ${mix(HANJI.seal, 0.35)}` : "none" }}>
      <span style={{ display: "block", fontFamily: SANS, fontSize: 12, fontWeight: 800, color: d.weekday === 0 ? HANJI.seal : INK.ink }}>{d.day}</span>
      <span className="r27-cal-gz" style={{ display: "block", fontFamily: SERIF, fontSize: 12, color: INK.ink45, marginTop: 1 }}>{d.stem}{d.branch}</span>
      <span style={{ display: "inline-block", marginTop: 3, minWidth: 22, padding: "1px 4px", borderRadius: 2, fontFamily: SANS, fontSize: 12, fontWeight: 800, ...bandStyle(b) }}>{d.score}</span>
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
            style={{ all: "unset", cursor: "pointer", textAlign: "center", padding: "8px 0", borderRadius: 2, fontFamily: SANS, fontSize: 14.5, fontWeight: 800,
              background: c.month === m ? HANJI.seal : INK.card, color: c.month === m ? INK.onGold : INK.ink70, border: `1px solid ${c.month === m ? HANJI.seal : INK.cardLine}` }}>{c.month}월</button>
        ))}
      </div>

      <div className="r27-cal">
        <div style={card}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 6 }}>
            <p style={{ margin: 0, fontFamily: SERIF, fontSize: 18, fontWeight: 700 }}>2027년 {m}월 <span style={{ fontFamily: SANS, fontSize: 13.5, fontWeight: 600, color: INK.ink45 }}>{cm.stem}{cm.branch}월</span></p>
            <p style={{ margin: 0, fontFamily: SANS, fontSize: 13.5, color: INK.ink70 }}>
              <b style={{ color: HANJI.seal }}>좋은 날 {goods.join("·")}일</b> · 조심할 날 {bads.join("·")}일
            </p>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 4, marginTop: 12 }}>
            {WEEK.map((w, i) => <span key={w} style={{ textAlign: "center", fontFamily: SANS, fontSize: 12, fontWeight: 700, color: i === 0 ? HANJI.seal : INK.ink45, padding: "2px 0" }}>{w}</span>)}
            {Array.from({ length: lead }, (_, i) => <span key={`e${i}`} />)}
            {cm.days.map(d => <DayCell key={d.day} d={d} on={pick === d.day} onPick={() => {
              const next = pick === d.day ? null : d.day;
              setPick(next);
              if (next !== null) {
                // 오른쪽(폰은 아래) 목록에서 그날 줄을 목록 칸 안에서만 보이게 맞춘다 (페이지는 그대로)
                const li = document.getElementById(`r27-d-${next}`), box = li?.parentElement;
                if (li && box) box.scrollTo({ top: li.offsetTop - 8, behavior: "smooth" });
              }
            }} />)}
          </div>
          <div style={{ marginTop: 12 }}><BandLegend /></div>
        </div>

        <div style={{ ...card, padding: "6px 0" }}>
          {/* 365일을 다 펼치지 않는다 — 같은 문장이 줄줄이 이어져 "기계 문장 나열" 로 읽혔다 (2026-12-24 사용자 비평).
              그달에 골라낸 날(좋은 날 셋·조심할 날 둘)과 달력에서 누른 날만 보여 준다. 나머지 날은 달력의 점수와 색이 말한다 */}
          <p style={{ margin: 0, padding: "10px 14px 8px", fontFamily: SANS, fontSize: 13.5, color: INK.ink45, wordBreak: "keep-all" }}>
            이달에 챙길 날만 골랐어요. 다른 날은 달력에서 누르면 한 줄이 나와요.
          </p>
          <ol style={{ margin: 0, padding: 0, listStyle: "none", position: "relative" }}>
            {cm.days.filter(d => d.mark !== null || d.day === pick).map(d => {
              const on = pick === d.day;
              return (
                <li key={d.day} id={`r27-d-${d.day}`} style={{ display: "grid", gridTemplateColumns: "64px 1fr auto", gap: 10, alignItems: "start", padding: "10px 14px",
                  borderTop: `1px solid ${INK.hair}`, background: on ? mix(HANJI.seal, 0.08) : d.mark === "good" ? mix(HANJI.seal, 0.04) : undefined }}>
                  <div style={{ fontFamily: SANS }}>
                    <p style={{ margin: 0, fontSize: 14.5, fontWeight: 800, color: d.weekday === 0 ? HANJI.seal : INK.ink }}>{d.day}일 <span style={{ fontWeight: 500, color: INK.ink45 }}>{WEEK[d.weekday]}</span></p>
                    <p style={{ margin: "1px 0 0", fontFamily: SERIF, fontSize: 13.5, color: INK.ink45 }}>{d.stem}{d.branch}일</p>
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <p style={{ margin: 0, fontFamily: SANS, fontSize: 14.5, lineHeight: 1.55, color: d.mark === "bad" ? INK.ink70 : INK.ink, wordBreak: "keep-all" }}>
                      {d.mark === "good" && <b style={{ color: HANJI.seal }}>좋은 날 · </b>}
                      {d.mark === "bad" && <b style={{ color: INK.ink }}>조심할 날 · </b>}
                      {d.line}
                    </p>
                    <p style={{ margin: "3px 0 0", fontFamily: SANS, fontSize: 12, color: INK.ink45 }}>
                      {LEAD_WORD[d.lead]} 쪽이 가장 좋아요({d.leadScore}점){d.tags.length > 0 && <> · {d.tags.map(t => TAG_PLAIN[t] ?? t).join(" · ")}</>}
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
        날 점수는 그날의 두 글자를 내 사주에 맞춰 계산했어요. "부딪힘"은 내 자리와 맞부딪히는 날, "잘 맞음"은 손발이 맞는 날, "헛걸음 주의"는 애쓴 만큼 남지 않기 쉬운 날이에요.
      </p>
    </div>
  );
}

