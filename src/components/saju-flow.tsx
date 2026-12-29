"use client";

/**
 * 결과 화면 "흐름" 탭 — 운 흐름 엔진(lib/saju/flow.ts) 점수를 그래프·달력으로 보여 준다.
 *
 *   ① 올해 점수 + 영역 고르기(총운·연애·재물·일)
 *   ② 앞으로 10년 막대 — AI 풀이가 말하는 "좋은 해"와 같은 별표
 *   ③ 인생 그래프 — 10년 칸(대운)마다 점수
 *   ④ 열두 달 — 올해/내년, 그해 가장 좋은 달 한 줄(남은 달 중 가장 좋은 달)
 *   ⑤ 이달 운세 달력 — 날마다 색, 좋은 날 별표
 *   (중요한 날 미리 보기는 2026-12-22 결과 화면 위쪽으로 옮겼다 — ImportantDayCard)
 *
 * 숫자는 전부 계산값이라 같은 사주면 언제 봐도 같다.
 */
import { sijinClock } from '@/lib/saju/time';
import { useContext, useEffect, useMemo, useState } from "react";
import { HanjiCtx, HanjiPanel } from "@/components/saju-hanji-panel";
import { HANJI, HANJI_TYPE, HanjiChapter, hanjiChoice } from "@/components/saju-hanji";
import { motion, useReducedMotion } from "framer-motion";
import type { FourPillars } from "@/lib/saju/engine";
import { analyzeChart } from "@/lib/saju/chart";
import {
  flowInputFromChart, yearFlow, monthFlow, dayFlow, lifeFlow, flowPeaks, sexFromDaeun,
  FLOW_DOMAINS, FLOW_DOMAIN_LABEL, plainText, type FlowDomain, type FlowPoint, type FlowTone,
} from "@/lib/saju/flow";
import { kstDate } from "@/lib/saju/time";
import { INK, mix } from "@/lib/saju-ink";
import { SAJU_CARD_FRAME } from "@/components/saju-ui";
import { DogamEntry, markFlowSeen } from "./saju-dogam";
import {
  dayByOccasion, parseIso, toIso, pickRange, dayDiff, addDays,
} from "@/lib/saju/important-day";
import { track } from "@/lib/analytics";
import { bestMonth } from "@/lib/saju/best-month";
import { toneFill, lowLabel } from "@/lib/saju/verdict";
import { QUIET_LINE, TONE_GRADE } from "@/lib/saju/writing-standard";

const SERIF = 'var(--font-noto-serif-kr), "Apple SD Gothic Neo", serif';
const MONO  = 'var(--font-ibm-plex-mono), "Courier New", monospace';
const SANS  = 'var(--font-sans), "Apple SD Gothic Neo", sans-serif';

// 2026-12-22: 좋고 나쁨을 초록·빨강·금색으로 나누던 것을 먹 농담 하나로 — 높이와 글자가 이미 말해 준다.
// 강조색(--sj-gold)은 "지금"·고른 칸에만 쓴다.
const TONE_COLOR: Record<FlowTone, string> = {
  대길: 'var(--sj-ink)',
  길:   'var(--sj-ink70)',
  평:   'var(--sj-ink45)',
  주의: 'var(--sj-ink28)',
};
const SUBJ: Record<FlowDomain, string> = { total: '총운이', love: '연애가', money: '재물이', career: '일이' };
const TONE_WORD: Record<FlowTone, string> = TONE_GRADE;

function Panel({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  const hanji = useContext(HanjiCtx);
  if (hanji) return <HanjiPanel style={style}>{children}</HanjiPanel>;
  return (
    <section style={{ border: `1px solid ${INK.cardLine}`, borderRadius: 2, background: INK.card, ...style }}>
      {children}
    </section>
  );
}

function Title({ children, sub, mark }: { children: string; sub?: string; mark?: string }) {
  const hj = useContext(HanjiCtx);
  if (hj) return (
    <div style={{ marginBottom: 16 }}>
      <HanjiChapter mark={mark ?? '運'} title={children} />
      {sub && <p style={{ ...HANJI_TYPE.sub, margin: '8px 0 0' }}>{sub}</p>}
    </div>
  );
  return (
    <div style={{ marginBottom: 14 }}>
      <h3 style={{ margin: 0, fontFamily: SERIF, fontSize: 18, fontWeight: 700, color: INK.ink }}>{children}</h3>
      {sub && <p style={{ margin: '4px 0 0', fontFamily: SANS, fontSize: 13.5, color: INK.ink45, lineHeight: 1.5 }}>{sub}</p>}
    </div>
  );
}

function ToneBadge({ tone }: { tone: FlowTone }) {
  return (
    <span style={{ fontFamily: SANS, fontSize: 12, fontWeight: 600, color: INK.ink70, whiteSpace: 'nowrap' }}>
      {TONE_WORD[tone]}
    </span>
  );
}

function Reasons({ p, domain }: { p: FlowPoint; domain: FlowDomain }) {
  const rs = p.reasons[domain];
  if (!rs.length) return <p style={{ margin: 0, fontFamily: SANS, fontSize: 14.5, color: INK.ink70 }}>{QUIET_LINE}</p>;
  return (
    <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 6 }}>
      {rs.map((r, i) => (
        <li key={i} style={{ display: 'flex', gap: 8, alignItems: 'baseline', fontFamily: SANS, fontSize: 14.5, color: INK.ink70, lineHeight: 1.55, wordBreak: 'keep-all' }}>
          <span aria-hidden style={{ color: INK.ink45, fontFamily: SANS, fontSize: 12 }}>
            {r.delta >= 0 ? '▲' : '▼'}
          </span>
          <span>{plainText(r.text)}</span>
        </li>
      ))}
    </ul>
  );
}

/** 막대 하나 — 높이는 점수, 색은 등급 */
function Bar({ p, domain, on, star, label, sub, height, onClick, delay, bare = false }: {
  p: FlowPoint; domain: FlowDomain; on: boolean; star?: boolean; label: string; sub?: string;
  /** 숫자를 적지 않는다 — 달 막대. 높이와 아래 등급이 말한다 (61 보통 · 62 좋음을 숫자로 따지게 하지 않는다) */
  bare?: boolean;
  height: number; onClick: () => void; delay: number;
}) {
  const reduce = useReducedMotion();
  const v = p.scores[domain];
  const color = TONE_COLOR[p.tone[domain]];
  const hj = useContext(HanjiCtx);
  return (
    <button type="button" onClick={onClick} aria-pressed={on}
      aria-label={bare ? `${label} ${FLOW_DOMAIN_LABEL[domain]} ${TONE_WORD[p.tone[domain]]}` : `${label} ${FLOW_DOMAIN_LABEL[domain]} ${v}점 ${TONE_WORD[p.tone[domain]]}`}
      style={{ flex: '1 1 0', minWidth: 0, border: 'none', background: on ? INK.panel : 'transparent',
        borderRadius: hj ? 0 : 2, padding: '6px 0 4px', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
      <span style={{ fontFamily: SANS, fontSize: 12, color: on ? INK.ink : INK.ink45, height: 14 }}>{bare ? (star ? '★' : '') : star ? `★${v}` : v}</span>
      <div style={{ height, width: '100%', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
        <motion.div
          initial={reduce ? false : { height: 0 }}
          animate={{ height: `${Math.max(6, v)}%` }}
          transition={{ duration: 0.5, delay, ease: 'easeOut' }}
          style={{ width: '62%', maxWidth: 26, borderRadius: hj ? 0 : '4px 4px 2px 2px', background: color,
            opacity: on ? 1 : 0.78, boxShadow: 'none' }} />
      </div>
      <span style={{ fontFamily: SANS, fontSize: 12, color: on ? INK.gold : INK.ink70, whiteSpace: 'nowrap' }}>{label}</span>
      {sub && <span style={{ fontFamily: SANS, fontSize: 12, color: INK.ink45, whiteSpace: 'nowrap' }}>{sub}</span>}
    </button>
  );
}

function LifeGraph({ points, domain, birthYear, thisYear, m }: {
  points: FlowPoint[]; domain: FlowDomain; birthYear: number; thisYear: number; m: boolean;
}) {
  const reduce = useReducedMotion();
  const W = 600, H = m ? 175 : 155, padX = 24, top = 18, bottom = 22;
  const n = points.length;
  if (n < 2) return null;
  const x = (i: number) => padX + (i * (W - padX * 2)) / (n - 1);
  const y = (v: number) => top + ((100 - v) / 100) * (H - top - bottom);
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.scores[domain]).toFixed(1)}`).join(' ');
  const area = `${path} L${x(n - 1)},${H - bottom} L${x(0)},${H - bottom} Z`;
  const cur = points.findIndex(p => thisYear >= p.year && thisYear < p.year + 10);
  const best = points.reduce((b, p, i) => (p.scores[domain] > points[b].scores[domain] ? i : b), 0);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img"
      aria-label={`10년 단위 ${FLOW_DOMAIN_LABEL[domain]} 흐름이에요. 가장 높은 때는 만 ${points[best].year - birthYear}세부터예요`}>
      <line x1={padX} x2={W - padX} y1={y(50)} y2={y(50)} stroke="var(--sj-hair)" strokeDasharray="3 4" />
      <motion.path d={area} fill={mix(INK.accent, 0.1)}
        initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6 }} />
      <motion.path d={path} fill="none" stroke={INK.accent} strokeWidth={2} strokeLinejoin="round"
        initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.1, ease: 'easeInOut' }} />
      {points.map((p, i) => {
        const age = p.year - birthYear;
        const isCur = i === cur;
        return (
          <g key={p.key}>
            <circle cx={x(i)} cy={y(p.scores[domain])} r={isCur ? 6 : i === best ? 5 : 3.5}
              fill={isCur ? 'var(--sj-gold)' : TONE_COLOR[p.tone[domain]]}
              stroke={isCur ? 'var(--sj-card)' : 'none'} strokeWidth={2} />
            <text x={x(i)} y={H - bottom + 16} textAnchor="middle" fontSize={m ? 13 : 11}
              fill={isCur ? 'var(--sj-gold)' : i === best ? TONE_COLOR[p.tone[domain]] : 'var(--sj-ink45)'} fontFamily={MONO}>{age}</text>
            {isCur && (
              <text x={x(i)} y={y(p.scores[domain]) - 11} textAnchor="middle" fontSize={m ? 14 : 12} fontWeight={600}
                fill="var(--sj-gold)" fontFamily={SANS}>지금</text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

function MonthCalendar({ days, domain, today, sel, onSel, m, full = false }: {
  /** 달력 혼자 한 줄을 다 쓴다 — PC 에서 칸을 정사각형으로 두면 한 칸이 90px 넘게 커진다 */
  full?: boolean;
  days: FlowPoint[]; domain: FlowDomain; today: number | null; sel: number; onSel: (d: number) => void; m: boolean;
}) {
  const hj = useContext(HanjiCtx);
  const first = days[0];
  const lead = new Date(Date.UTC(first.year, (first.month ?? 1) - 1, 1)).getUTCDay();
  const top3 = new Set([...days].sort((a, b) => b.scores[domain] - a.scores[domain] || (a.day ?? 0) - (b.day ?? 0)).slice(0, 3).map(d => d.day));
  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: m ? 3 : 5 }}>
        {WEEK.map((w, i) => (
          <div key={w} style={{ textAlign: 'center', fontFamily: SANS, fontSize: 12, color: i === 0 ? 'var(--sj-el-fire)' : INK.ink45, paddingBottom: 2 }}>{w}</div>
        ))}
        {Array.from({ length: lead }, (_, i) => <div key={`e${i}`} />)}
        {days.map(p => {
          const tone = p.tone[domain];
          const isToday = p.day === today;
          const on = p.day === sel;
          const star = top3.has(p.day);
          return (
            <button key={p.key} type="button" onClick={() => onSel(p.day!)} aria-pressed={on}
              aria-label={`${p.month}월 ${p.day}일 ${TONE_WORD[tone]}${star ? ', 이달 가장 높은 날' : ''}${isToday ? ', 오늘' : ''}`}
              style={{ ...(full && !m ? { height: 58 } : { aspectRatio: '1 / 1' }), minHeight: 40, border: on ? `2px solid ${INK.gold}` : isToday ? `1px solid ${INK.ink70}` : toneFill(tone, INK.ink).border,
                borderRadius: hj ? 2 : 2, cursor: 'pointer', padding: 0, position: 'relative',
                // 칸과 아래 범례가 같은 함수로 칠한다 — 따로 칠해서 "좋음" 칸이 범례의 "조심" 만큼 연했다 (2026-12-24 사용자 비평)
                background: toneFill(tone, INK.ink).background,
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1 }}>
              <span style={{ fontFamily: SANS, fontSize: m ? 13.5 : 13.5, color: INK.ink, fontWeight: isToday ? 700 : 500 }}>{p.day}</span>
              <span style={{ fontFamily: SERIF, fontSize: 12, color: INK.ink45, lineHeight: 1 }}>{p.stem}{p.branch}</span>
              {star && <span aria-hidden style={{ position: 'absolute', top: 2, right: 4, fontSize: 12, color: INK.gold }}>★</span>}
            </button>
          );
        })}
      </div>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 10, fontFamily: SANS, fontSize: 12, color: INK.ink45 }}>
        {(['대길', '길', '평', '주의'] as FlowTone[]).map(t => (
          <span key={t} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <span style={{ width: 12, height: 12, boxSizing: 'border-box', borderRadius: hj ? 0 : 3, ...toneFill(t, INK.ink) }} />{TONE_WORD[t]}
          </span>
        ))}
        <span>★ 이달 가장 높은 세 날</span>
      </div>
    </div>
  );
}

function dateLabel(p: { month?: number; day?: number; year: number }): string {
  const w = new Date(Date.UTC(p.year, (p.month ?? 1) - 1, p.day ?? 1)).getUTCDay();
  return `${p.month}월 ${p.day}일(${WEEK[w]})`;
}

/**
 * 중요한 날 미리 보기 — 계산만, AI 호출 없음.
 * 날짜 하나를 고르면 네 가지 일(발표·데이트·계약·큰일)을 한 번에 견준다 (2026-12-22 사용자 의견).
 * 예전엔 일을 하나씩 골라 봐야 했고, 그날 오행 이유·좋은 시간이 일마다 똑같이 되풀이됐다.
 * 이제 공통은 위에 한 번, 일마다 다른 점수·이유·요령만 칸마다 둔다. 결과 화면 위쪽(대표 카드 아래)에 놓는다.
 */
export function ImportantDayCard({ fp, sex: sexIn, applyHapHwa = false, m }: {
  fp: FourPillars;
  sex: 'male' | 'female' | null;
  applyHapHwa?: boolean;
  m: boolean;
}) {
  const hj = useContext(HanjiCtx);
  const sex = sexIn ?? sexFromDaeun(fp) ?? 'male';
  const inp = useMemo(() => flowInputFromChart(analyzeChart(fp, { applyHapHwa }), sex), [fp, sex, applyHapHwa]);
  const now = kstDate();
  const range = pickRange(now);
  const weekLater = toIso(addDays(now, 7));
  const [iso, setIso] = useState(weekLater);
  const r = useMemo(() => {
    const w = parseIso(iso);
    return w && iso >= range.min && iso <= range.max
      ? dayByOccasion(inp, w, { year: now.year, month: now.month, day: now.day }) : null;
  }, [inp, iso, range.min, range.max, now.year, now.month, now.day]);

  const pick = (nextIso: string, via: string) => {
    setIso(nextIso);
    const d = parseIso(nextIso);
    track('saju_day_pick', { occasion: via, ahead: d ? dayDiff(now, d) : -1 });
  };
  const quick = [
    { label: '내일', iso: toIso(addDays(now, 1)) },
    { label: '이번 주말', iso: toIso(addDays(now, ((6 - new Date(Date.UTC(now.year, now.month - 1, now.day)).getUTCDay()) + 7) % 7 || 7)) },
    { label: '일주일 뒤', iso: weekLater },
  ];

  return (
    <section aria-labelledby="important-day-title"
      style={hj ? { paddingBottom: 8 } : { padding: m ? '20px 18px' : '26px 30px', ...SAJU_CARD_FRAME }}>
      <div style={{ display: 'flex', flexDirection: m ? 'column' : 'row', justifyContent: 'space-between', gap: m ? 12 : 20, alignItems: m ? 'stretch' : 'flex-end' }}>
        <div>
          {hj ? <HanjiChapter mark="擇日" title="중요한 날 미리 보기" />
            : <p style={{ margin: 0, fontFamily: SANS, fontSize: 13.5, fontWeight: 700, color: INK.accent }}>중요한 날 미리 보기</p>}
          <h3 id="important-day-title" style={hj ? { ...HANJI_TYPE.title, margin: '18px 0 0' } : { margin: '4px 0 0', fontFamily: SERIF, fontSize: m ? 22 : 22, fontWeight: 700, color: INK.ink, lineHeight: 1.4, wordBreak: 'keep-all' }}>
            큰일 있는 날, 내 흐름과 얼마나 맞는 날인지
          </h3>
          {/* 2026-12-22 외부 검토: "참고값" 설명이 맨 끝에 있으면 이미 믿고 본 뒤라 늦다 — 제목 바로 아래로 */}
          <p style={{ margin: '6px 0 0', fontFamily: SANS, fontSize: 12, color: INK.ink45, lineHeight: 1.5, wordBreak: 'keep-all' }}>
            그날과 내 사주가 맞는 정도를 계산한 참고값이에요. 날짜를 정해 주는 점수는 아니에요.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          {quick.map(q => (
            <button key={q.label} type="button" aria-pressed={iso === q.iso} onClick={() => pick(q.iso, 'quick')}
              style={hj ? hanjiChoice(iso === q.iso) : { minHeight: 38, padding: '0 12px', borderRadius: 999, cursor: 'pointer', fontFamily: SANS, fontSize: 13.5,
                fontWeight: iso === q.iso ? 700 : 500, border: `1px solid ${iso === q.iso ? INK.ink45 : INK.cardLine}`,
                background: iso === q.iso ? INK.panel : 'transparent', color: iso === q.iso ? INK.ink : INK.ink70 }}>
              {q.label}
            </button>
          ))}
          <input type="date" value={iso} min={range.min} max={range.max} aria-label="날짜 고르기"
            onChange={e => pick(e.target.value, 'date')}
            style={{ minHeight: hj ? 44 : 38, padding: '0 10px', borderRadius: hj ? 2 : 2, border: `1px solid ${INK.cardLine}`, background: hj ? HANJI.paperLight : 'transparent',
              color: INK.ink, fontFamily: SANS, fontSize: 14.5, colorScheme: 'light dark' }} />
        </div>
      </div>

      {!r ? (
        <p style={{ margin: '14px 0 0', fontFamily: SANS, fontSize: 14.5, color: INK.ink45 }}>오늘부터 1년 안의 날짜를 골라 주세요.</p>
      ) : (
        <DayResult r={r} m={m} onPick={pick} />
      )}
    </section>
  );
}

/**
 * 중요한 날 결과 — 2026-12-22 사용자 의견 "되게 좋은 섹션인데 심미적으로 너무 안 좋고 안 읽힌다".
 * 예전: 네 칸 모두 "보통" 이라 견줄 수가 없고, ▲▼ 줄·(상관)(겁재) 괄호·"더 좋은 날" 이 칸마다 되풀이돼 핵심이 묻혔다.
 * 이제: 위에 그날 한 줄 요약과 시간 → 네 가지 일을 막대 한 줄씩 (같은 자로 견주게) → 더 나은 날은 한 곳에 모은다.
 * 점수 이유는 접어 둔다. 색 테두리 카드 없이 막대 길이와 글자 굵기로만 가른다.
 */
function DayResult({ r, m, onPick }: {
  r: ReturnType<typeof dayByOccasion>;
  m: boolean;
  onPick: (iso: string, via: string) => void;
}) {
  const hj = useContext(HanjiCtx);
  const best = r.items.find(x => x.occasion === r.best)!;
  const scores = r.items.map(x => x.score);
  const spread = Math.max(...scores) - Math.min(...scores);
  const headline = spread < 6
    ? `네 가지가 다 비슷한 날이에요. 그중엔 ${best.label} 쪽이 조금 나아요.`
    : `${best.label} 쪽이 가장 잘 맞는 날이에요.`;
  const shared = r.shared[0] ? plainText(r.shared[0].text) : null;

  // 더 나은 날 — 같은 날짜끼리 묶는다
  const betterByDay = new Map<string, { p: FlowPoint; items: { label: string; score: number; occasion: string }[] }>();
  for (const it of r.items) {
    if (!it.better) continue;
    const key = toIso({ year: it.better.year, month: it.better.month!, day: it.better.day! });
    const g = betterByDay.get(key) ?? { p: it.better, items: [] };
    g.items.push({ label: it.label, score: it.better.scores[it.domain], occasion: it.occasion });
    betterByDay.set(key, g);
  }
  const betterDays = [...betterByDay.entries()].sort(([a], [b]) => (a < b ? -1 : 1));

  return (
    <>
      {/* 1. 그날 한 줄 */}
      <div style={{ marginTop: 18, paddingTop: 16, borderTop: `1px solid ${INK.hair}` }}>
        <p style={{ margin: 0, fontFamily: SANS, fontSize: 13.5, color: INK.ink45 }}>
          {r.point.year}년 {dateLabel(r.point)} · {r.point.stem}{r.point.branch}일
        </p>
        <p style={{ margin: '6px 0 0', fontFamily: SERIF, fontSize: m ? 18 : 22, fontWeight: 700, color: INK.ink, lineHeight: 1.45, wordBreak: 'keep-all' }}>
          {headline}
        </p>
        {(shared || r.sharedHour) && (
          <p style={{ margin: '8px 0 0', fontFamily: SANS, fontSize: 14.5, color: INK.ink70, lineHeight: 1.6, wordBreak: 'keep-all' }}>
            {shared && <>그날은 {shared}. </>}
            {r.sharedHour && <>시간을 고를 수 있다면 <b style={{ color: INK.ink, fontWeight: 700 }}>{sijinClock(r.sharedHour)}</b> 사이가 가장 나아요.</>}
          </p>
        )}
      </div>

      {/* 2. 네 가지 일 — 같은 자(0~100)의 막대 */}
      <ul style={{ listStyle: 'none', margin: '16px 0 0', padding: 0 }}>
        {r.items.map(it => {
          const top = it.occasion === r.best;
          return (
            <li key={it.occasion} style={{ padding: '12px 0', borderTop: `1px solid ${INK.hair}` }}>
              <div style={{ display: 'grid', gridTemplateColumns: m ? '7.4em minmax(0, 1fr) auto' : '10em minmax(0, 1fr) auto',
                alignItems: 'center', columnGap: m ? 10 : 16, rowGap: 6, fontSize: 14.5 }}>
                <span style={{ fontFamily: SANS, fontSize: m ? 13.5 : 14.5, fontWeight: top ? 700 : 500, color: top ? INK.ink : INK.ink70, wordBreak: 'keep-all', lineHeight: 1.3 }}>
                  {it.label}
                </span>
                <span aria-hidden style={{ position: 'relative', height: hj ? 4 : 6, borderRadius: hj ? 0 : 3, background: mix('var(--sj-ink)', 0.07), overflow: 'hidden' }}>
                  <span style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: `${it.score}%`, borderRadius: hj ? 0 : 3,
                    background: top ? INK.accent : INK.ink28 }} />
                </span>
                <span style={{ display: 'flex', alignItems: 'baseline', gap: 4, minWidth: m ? 58 : 70, justifyContent: 'flex-end' }}>
                  <b style={{ fontFamily: SANS, fontSize: m ? 18 : 18, color: top ? INK.accent : INK.ink, lineHeight: 1 }}>{it.score}</b>
                  <span style={{ fontFamily: SANS, fontSize: 12, color: INK.ink45, whiteSpace: 'nowrap' }}>{TONE_WORD[it.tone]}</span>
                </span>
                <p style={{ gridColumn: m ? '1 / -1' : '2 / -1', margin: 0, fontFamily: SANS, fontSize: 13.5, color: INK.ink70, lineHeight: 1.55, wordBreak: 'keep-all' }}>
                  {it.tip}
                  {!r.sharedHour && it.bestHour && <span style={{ color: INK.ink45 }}> {sijinClock(it.bestHour.hourRange)} 사이가 가장 나아요.</span>}
                </p>
              </div>
            </li>
          );
        })}
      </ul>

      {/* 3. 더 나은 날 — 한 곳에 */}
      {betterDays.length > 0 && (
        <div style={{ marginTop: 4, paddingTop: 14, borderTop: `1px solid ${INK.hair}` }}>
          <p style={{ margin: 0, fontFamily: SANS, fontSize: 13.5, fontWeight: 700, color: INK.ink70 }}>앞뒤 사흘 안에 더 나은 날</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
            {betterDays.map(([key, g]) => (
              <button key={key} type="button" onClick={() => onPick(key, `better_${g.items[0].occasion}`)}
                style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '2px 10px', textAlign: 'left', cursor: 'pointer',
                  border: 'none', background: 'transparent', padding: '6px 0', fontFamily: SANS }}>
                <span style={{ fontSize: 14.5, fontWeight: 700, color: INK.ink, textDecoration: 'underline', textUnderlineOffset: 3 }}>{dateLabel(g.p)}</span>
                <span style={{ fontSize: 13.5, color: INK.ink70 }}>{g.items.map(x => `${x.label} ${x.score}점`).join(' · ')}</span>
              </button>
            ))}
          </div>
          <p style={{ margin: '4px 0 0', fontFamily: SANS, fontSize: 12, color: INK.ink45 }}>날짜를 누르면 그날로 바꿔 봐요.</p>
        </div>
      )}

      {/* 4. 점수 이유 — 궁금한 사람만 */}
      <details style={{ marginTop: 14 }}>
        <summary style={{ cursor: 'pointer', fontFamily: SANS, fontSize: 13.5, color: INK.ink45 }}>점수가 이렇게 나온 이유</summary>
        <ul style={{ listStyle: 'none', margin: '8px 0 0', padding: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
          {r.items.map(it => {
            const why = [...r.shared, ...it.own].map(x => plainText(x.text));
            return (
              <li key={it.occasion} style={{ fontFamily: SANS, fontSize: 13.5, color: INK.ink70, lineHeight: 1.55, wordBreak: 'keep-all' }}>
                <b style={{ color: INK.ink, fontWeight: 600 }}>{it.label}</b> · {why.length ? why.join(', ') : QUIET_LINE.replace(/\.$/, '')}
              </li>
            );
          })}
        </ul>
      </details>
    </>
  );
}

/** 1024px 이상 — 카드를 두 칸으로 놓을 만큼 넓은지 */
function useWide(bp = 1024) {
  const [w, setW] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(`(min-width:${bp}px)`);
    const h = () => setW(mq.matches); h();
    mq.addEventListener('change', h);
    return () => mq.removeEventListener('change', h);
  }, [bp]);
  return w;
}

export type FlowPart = 'dogam' | 'year' | 'decade' | 'life' | 'months' | 'days';

export function FlowTab({ fp, sex: sexIn, applyHapHwa = false, m, initialDomain = 'total', parts }: {
  fp: FourPillars;
  sex: 'male' | 'female' | null;
  applyHapHwa?: boolean;
  m: boolean;
  /** 처음 골라 둘 분야 — 연애운 화면이면 연애, 직업·재물운이면 일. 총운이 눌려 있으면 다른 화면으로 넘어온 것처럼 보인다 (2026-12-24 사용자 비평) */
  initialDomain?: FlowDomain;
  /**
   * 보여 줄 칸. 안 주면 전부 (종합 풀이의 흐름 탭).
   * 오늘·연애·직업 화면은 풀이 아래에 이어 붙는데, 여섯 칸이 통째로 똑같이 붙어 글 1화면에 전체 10화면이 됐다 —
   * 그 풀이에 맞는 칸만 고른다 (2026-12-24 사용자 비평). 'year' 칸(올해 + 분야 고르기)을 빼면 분야는 initialDomain 으로 고정된다.
   */
  parts?: readonly FlowPart[];
}) {
  const has = (x: FlowPart) => !parts || parts.includes(x);
  const hj = useContext(HanjiCtx);
  const now = kstDate();
  const sex = sexIn ?? sexFromDaeun(fp) ?? 'male';
  const inp = useMemo(() => flowInputFromChart(analyzeChart(fp, { applyHapHwa }), sex), [fp, sex, applyHapHwa]);
  const birthYear = fp.trace.birthYear ?? fp.trace.sajuYear;

  const [domain, setDomain] = useState<FlowDomain>(initialDomain);
  useEffect(() => { markFlowSeen(); }, []);
  const years = useMemo(() => yearFlow(inp, now.year, 10), [inp, now.year]);
  const peaks = useMemo(() => flowPeaks(inp, now.year, now.month), [inp, now.year, now.month]);
  const life = useMemo(() => lifeFlow(inp), [inp]);
  // 11·12월이면 열두 달은 내년부터 보여 준다 (올해는 몇 주 안 남았다)
  const [monthYear, setMonthYear] = useState(now.month >= 11 ? now.year + 1 : now.year);
  const months = useMemo(() => monthFlow(inp, monthYear), [inp, monthYear]);
  const best = useMemo(
    () => bestMonth(months, domain, monthYear === now.year ? now.month : undefined),
    [months, domain, monthYear, now.year, now.month],
  );
  const days = useMemo(() => dayFlow(inp, now.year, now.month), [inp, now.year, now.month]);

  const [selYear, setSelYear] = useState(now.year);
  const [selMonth, setSelMonth] = useState(monthYear === now.year ? now.month : 1);
  const [selDay, setSelDay] = useState(now.day);

  const thisYear = years[0];
  const wide = useWide();
  const selY = years.find(p => p.year === selYear) ?? thisYear;
  const selM = months[selMonth - 1] ?? months[0];
  const selD = days[selDay - 1] ?? days[0];
  const lifeStart = Math.max(0, life.findIndex(p => now.year < p.year + 10) - 1);
  const lifeShown = life.slice(lifeStart, lifeStart + 8);
  const bestSet = new Set(peaks.best[domain]);
  const worstPoint = peaks.years.find(p => p.year === peaks.worst[domain]) ?? null;
  const v = thisYear.scores[domain];

  const pad = m ? '18px 16px' : '22px 26px';
  // 두 칸으로 나누는 것은 짝이 둘 다 있을 때만 — 하나만 쓰는 화면(오늘의 달력, 연애·직업의 10년·열두 달)에서는
  // 오른쪽 칸이 빈 채로 남아 그림이 왼쪽 반에만 붙어 있었다 (2026-12-29 사용자: "배치가 서로 안 맞는다")
  const pairGrid = (both: boolean): React.CSSProperties => (wide && both
    ? { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 16, alignItems: 'start' } : { display: 'contents' });
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: m ? 12 : 16 }}>
      {sexIn && has('dogam') && <DogamEntry compact />}

      {/* ① 올해 + 영역 고르기 */}
      {has('year') && <Panel style={{ padding: pad }}>
        <div role="group" aria-label="어떤 운을 볼까요" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 18 }}>
          {FLOW_DOMAINS.map(d => {
            const on = d === domain;
            return (
              <button key={d} type="button" onClick={() => setDomain(d)} aria-pressed={on}
                style={hj ? hanjiChoice(on) : { minHeight: 38, padding: '0 16px', borderRadius: 999, cursor: 'pointer', fontFamily: SANS, fontSize: 14.5,
                  fontWeight: on ? 700 : 500, border: `1px solid ${on ? INK.ink45 : INK.cardLine}`,
                  background: on ? INK.panel : 'transparent', color: on ? INK.ink : INK.ink70 }}>
                {FLOW_DOMAIN_LABEL[d]}
              </button>
            );
          })}
        </div>
        <div style={{ display: 'flex', gap: m ? 16 : 26, alignItems: m ? 'flex-start' : 'center', flexDirection: m ? 'column' : 'row' }}>
          <div style={{ flex: '0 0 auto' }}>
            <div style={{ fontFamily: SANS, fontSize: 13.5, color: INK.ink45 }}>{now.year}년 {FLOW_DOMAIN_LABEL[domain]}</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 2 }}>
              <span style={{ fontFamily: SERIF, fontSize: 52, fontWeight: 700, color: TONE_COLOR[thisYear.tone[domain]], lineHeight: 1 }}>{v}</span>
              <span style={{ fontFamily: SANS, fontSize: 14.5, color: INK.ink45 }}>/ 100</span>
              <ToneBadge tone={thisYear.tone[domain]} />
            </div>
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <Reasons p={thisYear} domain={domain} />
            <p style={{ margin: '10px 0 0', fontFamily: SANS, fontSize: 14.5, color: INK.ink70, lineHeight: 1.6, wordBreak: 'keep-all' }}>
              {peaks.from}년부터 10년 가운데 {SUBJ[domain]} 가장 높은 해는 <b style={{ color: INK.ink }}>{peaks.best[domain].map(y => `${y}년`).join(', ')}</b>
              {worstPoint ? <>, {lowLabel('year', worstPoint.tone[domain])}는 <b style={{ color: INK.ink }}>{worstPoint.year}년</b></> : null}이에요.
            </p>
          </div>
        </div>
      </Panel>}

      {/* PC 넓은 화면 — 10년·인생 그래프, 열두 달·달력을 두 칸씩 나란히 (세로로만 길던 것) */}
      <div style={pairGrid(has('decade') && has('life') && lifeShown.length >= 2)}>
      {/* ② 앞으로 10년 */}
      {has('decade') && <Panel style={{ padding: pad }}>
        <Title mark="十年" sub="막대를 누르면 그해 이유가 보여요. ★는 점수가 가장 높은 두 해예요.">{`앞으로 10년 · ${FLOW_DOMAIN_LABEL[domain]}`}</Title>
        <div style={{ display: 'flex', gap: m ? 1 : 4 }}>
          {years.map((p, i) => (
            <Bar key={p.key} p={p} domain={domain} on={p.year === selY.year} star={bestSet.has(p.year)}
              label={m ? `'${String(p.year).slice(2)}` : String(p.year)} height={m ? 110 : 130}
              onClick={() => setSelYear(p.year)} delay={i * 0.04} />
          ))}
        </div>
        <div style={{ marginTop: 14, paddingTop: 14, borderTop: `1px solid ${INK.hair}` }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <b style={{ fontFamily: SERIF, fontSize: 16, color: INK.ink }}>{selY.year}년</b>
            <span style={{ fontFamily: SERIF, fontSize: 14.5, color: INK.ink45 }}>{selY.stem}{selY.branch}년</span>
            <span style={{ fontFamily: SANS, fontSize: 14.5, color: INK.ink }}>{selY.scores[domain]}점</span>
            <ToneBadge tone={selY.tone[domain]} />
          </div>
          <Reasons p={selY} domain={domain} />
        </div>
      </Panel>}

      {/* ③ 인생 그래프 */}
      {has('life') && lifeShown.length >= 2 && (
        <Panel style={{ padding: pad }}>
          <Title mark="一生" sub="10년마다 바뀌는 큰 흐름(대운)이에요. 점은 그 10년이 시작하는 나이예요.">인생 그래프</Title>
          <LifeGraph points={lifeShown} domain={domain} birthYear={birthYear} thisYear={now.year} m={m} />
          <p style={{ margin: '4px 0 0', fontFamily: SANS, fontSize: 12, color: INK.ink45, lineHeight: 1.5 }}>아래 숫자는 만 나이, 점선은 보통(50점)이에요.</p>
        </Panel>
      )}
      </div>

      <div style={pairGrid(has('months') && has('days'))}>
      {/* ④ 열두 달 */}
      {has('months') && <Panel style={{ padding: pad }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
          <Title mark="月運" sub="달마다 바뀌는 기운이에요. 그해 흐름이 바탕에 깔려 있어요.">{`${monthYear}년 열두 달 · ${FLOW_DOMAIN_LABEL[domain]}`}</Title>
          <div style={{ display: 'flex', gap: 4, flex: '0 0 auto' }}>
            {[now.year, now.year + 1].map(y => (
              <button key={y} type="button" aria-pressed={monthYear === y}
                onClick={() => { setMonthYear(y); setSelMonth(y === now.year ? now.month : 1); }}
                style={hj ? { ...hanjiChoice(monthYear === y), minHeight: 36, padding: '0 12px', fontSize: 13.5 } : { minHeight: 34, padding: '0 12px', borderRadius: 2, cursor: 'pointer', fontFamily: SANS, fontSize: 13.5,
                  border: `1px solid ${monthYear === y ? INK.ink45 : INK.cardLine}`, background: monthYear === y ? INK.panel : 'transparent',
                  color: monthYear === y ? INK.ink : INK.ink70 }}>
                {/* "올해·내년" 은 연말·연초에 헷갈린다 — 연도 숫자로 (2026-12-24 사용자 비평) */}
                {y}년
              </button>
            ))}
          </div>
        </div>
        {best && (
          <p style={{ margin: '0 0 10px', fontFamily: SANS, fontSize: 14.5, color: INK.ink70, lineHeight: 1.6, wordBreak: 'keep-all' }}>
            {monthYear}년 {SUBJ[domain]} 가장 높은 달은{' '}
            <MonthLink p={best.best} domain={domain} onPick={(mo) => { setSelMonth(mo); track('saju_best_month_tap', { domain, ahead: false }); }} />
            {best.bestAhead ? (
              <>, 남은 달 중에선{' '}
                <MonthLink p={best.bestAhead} domain={domain} onPick={(mo) => { setSelMonth(mo); track('saju_best_month_tap', { domain, ahead: true }); }} />
              </>
            ) : null}
            이에요.
          </p>
        )}
        <div style={{ display: 'flex', gap: m ? 0 : 3 }}>
          {months.map((p, i) => (
            <Bar key={p.key} p={p} domain={domain} on={p.month === selM.month} label={`${p.month}`} bare
              height={m ? 90 : 110} onClick={() => setSelMonth(p.month!)} delay={i * 0.03} />
          ))}
        </div>
        <div style={{ marginTop: 12, paddingTop: 12, borderTop: `1px solid ${INK.hair}` }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <b style={{ fontFamily: SERIF, fontSize: 16, color: INK.ink }}>{selM.year}년 {selM.month}월</b>
            <ToneBadge tone={selM.tone[domain]} />
          </div>
          <Reasons p={selM} domain={domain} />
        </div>
      </Panel>}

      {/* ⑤ 이달 운세 달력 */}
      {has('days') && <Panel style={{ padding: pad }}>
        <Title mark="日辰" sub="날마다 그날 기운(일진)과 내 사주가 맞는 정도예요. 날짜를 누르면 이유가 보여요.">{`${now.year}년 ${now.month}월 달력 · ${FLOW_DOMAIN_LABEL[domain]}`}</Title>
        <MonthCalendar days={days} domain={domain} today={now.day} sel={selD.day!} onSel={setSelDay} m={m} full={!has('months')} />
        <div style={{ marginTop: 12, paddingTop: 12, borderTop: `1px solid ${INK.hair}` }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <b style={{ fontFamily: SERIF, fontSize: 16, color: INK.ink }}>{selD.month}월 {selD.day}일{selD.day === now.day ? ' (오늘)' : ''}</b>
            <span style={{ fontFamily: SERIF, fontSize: 14.5, color: INK.ink45 }}>{selD.stem}{selD.branch}일</span>
            <ToneBadge tone={selD.tone[domain]} />
          </div>
          <Reasons p={selD} domain={domain} />
        </div>
      </Panel>}
      </div>


      <p style={{ margin: hj ? '2px 0 0' : '2px 4px 0', fontFamily: SANS, fontSize: 12, color: INK.ink45, lineHeight: 1.6, wordBreak: 'keep-all' }}>
        점수는 타고난 사주와 그해·그달·그날 기운이 얼마나 맞는지 계산한 참고값이에요. 같은 사주면 언제 봐도 같은 숫자가 나와요.
        풀이에서 말하는 좋은 해도 이 계산에서 나와요.
      </p>
    </div>
  );
}

/** 가장 좋은 달 한 줄의 "N월(점수)" — 누르면 아래 설명이 그 달로 바뀐다 */
function MonthLink({ p, domain, onPick }: { p: FlowPoint; domain: FlowDomain; onPick: (month: number) => void }) {
  return (
    <button
      type="button"
      onClick={() => onPick(p.month!)}
      style={{ padding: 0, border: 0, background: 'none', cursor: 'pointer', fontFamily: SANS, fontSize: 14.5,
        color: INK.gold, fontWeight: 700, textDecoration: 'underline', textDecorationStyle: 'dotted', textUnderlineOffset: 3 }}
    >
      {p.month}월
    </button>
  );
}
