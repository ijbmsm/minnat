"use client";

import { useMemo, useState } from "react";
import type { FourPillars } from "@/lib/saju/engine";
import { analyzeChart } from "@/lib/saju/chart";
import { flowInputFromChart, sexFromDaeun } from "@/lib/saju/flow";
import { lifeStock, STOCK_VERDICT, type StockPoint } from "@/lib/saju/stock";
import { kstYear } from "@/lib/saju/time";
import { INK, mix } from "@/lib/saju-ink";
import { CaptureMark } from "./saju-capture-mark";

const SERIF = 'var(--font-noto-serif-kr), "Apple SD Gothic Neo", serif';
const SANS = 'var(--font-sans), "Apple SD Gothic Neo", sans-serif';
// 국내 주식 앱처럼 오르면 빨강, 내리면 파랑
const UP = "var(--sj-el-fire)";
const DOWN = "var(--sj-el-water)";

type Range = "10y" | "life";

/**
 * 인생 주가 — 해마다의 운 점수를 주식 차트처럼. 규칙 엔진만 (LLM 없음).
 * 지난 해는 실선, 올해 이후는 점선(예상)으로 그린다.
 */
export function StockCard({ fp, sex: sexIn, applyHapHwa = false, m, bare = false }: {
  fp: FourPillars;
  sex: "male" | "female" | null;
  applyHapHwa?: boolean;
  m: boolean;
  /** 대표 카드 오른쪽 칸에 들어갈 때 — 테두리·바탕 없이 작게 (2026-12-22) */
  bare?: boolean;
}) {
  const thisYear = kstYear();
  const sex = sexIn ?? sexFromDaeun(fp) ?? "male";
  const birthYear = fp.trace.birthYear ?? fp.trace.sajuYear;
  const s = useMemo(
    () => lifeStock(flowInputFromChart(analyzeChart(fp, { applyHapHwa }), sex), birthYear, thisYear),
    [fp, sex, applyHapHwa, birthYear, thisYear],
  );
  const [range, setRange] = useState<Range>("10y");
  const shown = range === "10y"
    ? s.points.filter(p => p.year >= s.now.year - 3 && p.year <= s.now.year + 7)
    : s.points;

  const v = STOCK_VERDICT[s.verdict];
  const dir = s.change > 0 ? UP : s.change < 0 ? DOWN : INK.ink70;
  const arrow = s.change > 0 ? "▲" : s.change < 0 ? "▼" : "";
  const pct = `${s.changePct > 0 ? "+" : ""}${s.changePct.toFixed(1)}%`;

  return (
    <div style={bare ? { minWidth: 0 } : { padding: m ? "18px 20px 14px" : "22px 30px 16px", borderRadius: 14,
      background: "var(--sj-bg-raise)", border: `1px solid ${INK.cardLine}` }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <div style={{ fontFamily: SANS, fontSize: 13, fontWeight: 700, color: INK.gold }}>인생 주가</div>
        <div style={{ fontFamily: SANS, fontSize: 12, color: INK.ink45 }}>{s.now.year}년 · {s.now.age}세</div>
      </div>

      <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginTop: 8 }}>
        <span style={{ fontFamily: SERIF, fontSize: bare ? 30 : m ? 34 : 40, fontWeight: 700, color: INK.ink, lineHeight: 1 }}>
          {s.now.score}<span style={{ fontSize: bare ? 16 : m ? 18 : 20, marginLeft: 2 }}>점</span>
        </span>
        <span style={{ fontFamily: SANS, fontSize: 14, fontWeight: 700, color: dir }}>
          {arrow}{Math.abs(s.change)} ({pct})
        </span>
        <span style={{ fontFamily: SANS, fontSize: 12, color: INK.ink45 }}>작년 대비</span>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
        <span style={{ fontFamily: SANS, fontSize: 12.5, fontWeight: 700, color: INK.onGold, background: INK.gold,
          padding: "3px 9px", borderRadius: 999 }}>{v.label}</span>
        <span style={{ fontFamily: SANS, fontSize: 14, color: INK.ink70, wordBreak: "keep-all" }}>{v.line}</span>
      </div>

      <div role="group" aria-label="기간" style={{ display: "flex", gap: 4, marginTop: 14 }}>
        {(["10y", "life"] as Range[]).map(r => (
          <button key={r} type="button" onClick={() => setRange(r)} aria-pressed={range === r}
            style={{ fontFamily: SANS, fontSize: 12, fontWeight: 600, padding: "4px 10px", borderRadius: 6, cursor: "pointer",
              border: "none", background: range === r ? mix("var(--sj-ink)", 0.1) : "transparent",
              color: range === r ? INK.ink : INK.ink45 }}>
            {r === "10y" ? "10년" : "평생"}
          </button>
        ))}
      </div>

      <StockChart points={shown} now={s.now} peak={s.nextPeak} m={m || bare} />

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 10 }}>
        <Stat label="다음 고점" value={`${s.nextPeak.year}년 · ${s.nextPeak.score}점`} />
        <Stat label="인생 최고점" value={`${s.high.age}세 · ${s.high.score}점`} />
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12 }}>
        <span style={{ fontFamily: SANS, fontSize: 11, color: INK.ink45 }}>해마다 운 점수를 주가처럼 그렸어요. 재미로 보세요.</span>
        <CaptureMark />
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ padding: "8px 10px", borderRadius: 8, background: mix("var(--sj-ink)", 0.04) }}>
      <div style={{ fontFamily: SANS, fontSize: 11.5, color: INK.ink45 }}>{label}</div>
      <div style={{ fontFamily: SANS, fontSize: 14, fontWeight: 700, color: INK.ink, marginTop: 2 }}>{value}</div>
    </div>
  );
}

function StockChart({ points, now, peak, m }: { points: StockPoint[]; now: StockPoint; peak: StockPoint; m: boolean }) {
  const W = 320, H = m ? 120 : 140, PX = 6, PT = 10, PB = 18;
  if (points.length < 2) return null;
  const lo = Math.min(...points.map(p => p.score)) - 4;
  const hi = Math.max(...points.map(p => p.score)) + 4;
  const x = (i: number) => PX + (i * (W - PX * 2)) / (points.length - 1);
  const y = (sc: number) => PT + ((hi - sc) * (H - PT - PB)) / (hi - lo);
  const nowIdx = points.findIndex(p => p.year === now.year);
  const path = (from: number, to: number) =>
    points.slice(from, to + 1).map((p, k) => `${k ? "L" : "M"}${x(from + k).toFixed(1)},${y(p.score).toFixed(1)}`).join(" ");
  const past = nowIdx >= 0 ? path(0, nowIdx) : path(0, points.length - 1);
  const future = nowIdx >= 0 && nowIdx < points.length - 1 ? path(nowIdx, points.length - 1) : "";
  const area = nowIdx > 0 ? `${past} L${x(nowIdx).toFixed(1)},${H - PB} L${x(0).toFixed(1)},${H - PB} Z` : "";
  const peakIdx = points.findIndex(p => p.year === peak.year);
  const ticks = points.length > 20
    ? points.map((p, i) => ({ p, i })).filter(({ p }) => p.age % 10 === 0)
    : points.map((p, i) => ({ p, i })).filter((_, i) => i % 2 === 0);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img"
      aria-label={`올해 ${now.score}점, 다음 고점 ${peak.year}년 ${peak.score}점`}
      style={{ display: "block", marginTop: 6, overflow: "visible" }}>
      {area && <path d={area} fill={mix("var(--sj-gold)", 0.1)} />}
      <path d={past} fill="none" stroke={INK.gold} strokeWidth={2} strokeLinejoin="round" />
      {future && <path d={future} fill="none" stroke={INK.ink45} strokeWidth={1.6} strokeDasharray="4 4" strokeLinejoin="round" />}
      {peakIdx >= 0 && (
        <g>
          <circle cx={x(peakIdx)} cy={y(peak.score)} r={3} fill={UP} />
          <text x={x(peakIdx)} y={y(peak.score) - 6} textAnchor="middle" fontSize={10} fontFamily={SANS} fill={UP}>고점</text>
        </g>
      )}
      {nowIdx >= 0 && (
        <g>
          <line x1={x(nowIdx)} x2={x(nowIdx)} y1={PT} y2={H - PB} stroke={INK.ink28} strokeDasharray="2 3" />
          <circle cx={x(nowIdx)} cy={y(now.score)} r={4.5} fill={INK.gold} stroke="var(--sj-bg-raise)" strokeWidth={2} />
        </g>
      )}
      {ticks.map(({ p, i }) => (
        <text key={p.year} x={x(i)} y={H - 4} fontSize={10} fontFamily={SANS}
          textAnchor={x(i) > W - 24 ? "end" : x(i) < 24 ? "start" : "middle"}
          fill={p.year === now.year ? INK.ink : INK.ink45}>
          {points.length > 20 ? `${p.age}세` : `'${String(p.year).slice(2)}`}
        </text>
      ))}
    </svg>
  );
}
