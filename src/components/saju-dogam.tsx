"use client";

/**
 * 운 도감 (/saju/dogam) — 오늘의 운 카드 뽑기, 60갑자 일진 카드 모으기, 연속 기록, 배지.
 * 전부 이 브라우저(localStorage)에만 저장한다. 로그인·결제 없이 된다.
 *
 * 기준 사주는 결과 화면에서 마지막으로 본 내 사주(rememberMyChart). 없으면 사주 보러 가는 버튼만 보인다.
 */
import { useContext, useEffect, useMemo, useState } from "react";
import { HanjiCtx } from "@/components/saju-hanji-panel";
import Link from "next/link";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import type { FourPillars } from "@/lib/saju/engine";
import { analyzeChart } from "@/lib/saju/chart";
import { STEMS, BRANCHES, STEM_DATA, BRANCH_DATA, type Element } from "@/lib/saju/constants";
import {
  flowInputFromChart, dayFlow, hourFlow, gzIndex, FLOW_DOMAIN_LABEL, plainText,
  type FlowTone, type FlowPoint,
} from "@/lib/saju/flow";
import {
  parseDogam, addDraw, streakOf, collectionOf, badgesOf, daysToMyDay, gzName, shiftDate,
  type DogamState, type Badge,
} from "@/lib/saju/dogam";
import { luckyFor } from "@/lib/saju/lucky";
import { josa } from "@/lib/saju/compat-plain";
import { kstDate } from "@/lib/saju/time";

/** KST 오늘 'YYYY-MM-DD' (도감 기록 키) */
function todayIso(): string {
  const { year, month, day } = kstDate();
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}
import { INK, mix } from "@/lib/saju-ink";
import { TONE_GRADE } from "@/lib/saju/writing-standard";

const SERIF = 'var(--font-noto-serif-kr), "Apple SD Gothic Neo", serif';
const MONO  = 'var(--font-ibm-plex-mono), "Courier New", monospace';
const SANS  = 'var(--font-sans), "Apple SD Gothic Neo", sans-serif';
const OH: Record<Element, string> = { 목: "var(--sj-el-wood)", 화: "var(--sj-el-fire)", 토: "var(--sj-el-earth)", 금: "var(--sj-el-metal)", 수: "var(--sj-el-water)" };
const TONE_COLOR: Record<FlowTone, string> = { 대길: 'var(--sj-gold)', 길: 'var(--sj-el-wood)', 평: 'var(--sj-ink45)', 주의: 'var(--sj-el-fire)' };
const TONE_WORD: Record<FlowTone, string> = TONE_GRADE;
const TONE_LINE: Record<FlowTone, string> = {
  대길: '오늘은 미뤄 둔 일을 밀어붙여도 되는 날이에요.',
  길:   '작게 시도해 보기 좋은 날이에요.',
  평:   '평소 리듬대로 가면 되는 날이에요.',
  주의: '큰 결정은 하루 미뤄도 괜찮은 날이에요.',
};
const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

// ── 저장 ──
const ME_KEY = 'saju:me:v1';
const DOGAM_KEY = 'saju:dogam:v1';

export interface SavedMe { fp: FourPillars; sex: 'male' | 'female'; label: string; applyHapHwa?: boolean }

/** 결과 화면이 부른다 — 도감과 오늘의 카드가 기준으로 삼을 사주 */
export function rememberMyChart(me: SavedMe) {
  try { localStorage.setItem(ME_KEY, JSON.stringify(me)); } catch { /* 저장 못 해도 화면은 그대로 */ }
}

function loadMe(): SavedMe | null {
  try {
    const raw = localStorage.getItem(ME_KEY);
    if (!raw) return null;
    const o = JSON.parse(raw) as SavedMe;
    if (!o?.fp?.day?.stem || !Array.isArray(o.fp.daeun) || (o.sex !== 'male' && o.sex !== 'female')) return null;
    return o;
  } catch { return null; }
}

function loadDogam(): DogamState {
  try { return parseDogam(localStorage.getItem(DOGAM_KEY)); } catch { return parseDogam(null); }
}
function saveDogam(s: DogamState) {
  try { localStorage.setItem(DOGAM_KEY, JSON.stringify(s)); } catch { /* ignore */ }
}

/** 흐름 탭을 열었을 때 — "흐름 탐험가" 배지 */
export function markFlowSeen() {
  const s = loadDogam();
  if (s.flags.flowSeen) return;
  saveDogam({ ...s, flags: { ...s.flags, flowSeen: true } });
}

// ── 작은 조각 ──

function Panel({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return <section style={{ border: `1px solid ${INK.cardLine}`, borderRadius: 12, background: INK.card, ...style }}>{children}</section>;
}

function H2({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, marginBottom: 14 }}>
      <h2 style={{ margin: 0, fontFamily: SERIF, fontSize: 18, fontWeight: 700, color: INK.ink }}>{children}</h2>
      {right}
    </div>
  );
}

function GzGlyph({ gz, size }: { gz: number; size: number }) {
  const s = STEMS[gz % 10], b = BRANCHES[gz % 12];
  return (
    <span style={{ fontFamily: SERIF, fontSize: size, fontWeight: 600, lineHeight: 1 }}>
      <span style={{ color: OH[STEM_DATA[s].element] }}>{STEM_DATA[s].hanja}</span>
      <span style={{ color: OH[BRANCH_DATA[b].element] }}>{BRANCH_DATA[b].hanja}</span>
    </span>
  );
}

function hourLabel(range: string): string {
  const [a, b] = range.split('~').map(Number);
  const f = (h: number) => (h === 0 || h === 24 ? '밤 12시' : h < 12 ? `오전 ${h}시` : h === 12 ? '낮 12시' : `오후 ${h - 12}시`);
  return `${f(a)}~${f(b)}`;
}

// ── 오늘의 카드 ──

function Sparkles() {
  const reduce = useReducedMotion();
  if (reduce) return null;
  return (
    <div aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      {Array.from({ length: 14 }, (_, i) => {
        const ang = (i / 14) * Math.PI * 2;
        return (
          <motion.span key={i}
            initial={{ opacity: 0, x: 0, y: 0, scale: 0.4 }}
            animate={{ opacity: [0, 1, 0], x: Math.cos(ang) * 150, y: Math.sin(ang) * 190, scale: [0.4, 1, 0.6] }}
            transition={{ duration: 1.3, delay: 0.35 + (i % 4) * 0.05, ease: 'easeOut' }}
            style={{ position: 'absolute', left: '50%', top: '50%', width: 8, height: 8, marginLeft: -4, marginTop: -4,
              borderRadius: 2, rotate: 45, background: 'var(--sj-gold)' }} />
        );
      })}
    </div>
  );
}

function DailyCard({ today, point, flipped, onFlip, lucky, bestHour, streak }: {
  today: { month: number; day: number; weekday: number };
  point: FlowPoint;
  flipped: boolean;
  onFlip: () => void;
  lucky: ReturnType<typeof luckyFor>;
  bestHour: string | null;
  streak: number;
}) {
  const reduce = useReducedMotion();
  const tone = point.tone.total;
  const gz = gzIndex(point.stem, point.branch);
  const golden = tone === '대길';
  const reason = point.reasons.total[0] ? plainText(point.reasons.total[0].text) : undefined;
  const W = 300, H = 440;
  return (
    <div style={{ position: 'relative', width: '100%', maxWidth: W, margin: '0 auto', aspectRatio: `${W} / ${H}`, perspective: 1200 }}>
      {flipped && golden && <Sparkles />}
      <motion.div
        initial={false}
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={reduce ? { duration: 0 } : { duration: 0.8, ease: [0.2, 0.7, 0.2, 1] }}
        style={{ position: 'absolute', inset: 0, transformStyle: 'preserve-3d' }}>
        {/* 뒷면 */}
        <button type="button" onClick={onFlip} disabled={flipped} aria-label="오늘의 운 카드 뒤집기"
          style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden',
            // saju-ui: 그림 — 카드 뒷면 무늬 (게임 카드 그림)
            borderRadius: 18, border: `1px solid ${mix(INK.gold, 0.6)}`, cursor: flipped ? 'default' : 'pointer',
            background: `radial-gradient(circle at 50% 38%, ${mix(INK.gold, 0.22)}, transparent 62%), repeating-linear-gradient(45deg, ${mix(INK.gold, 0.07)} 0 10px, transparent 10px 20px), ${INK.bgRaise}`,
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 18, padding: 0 }}>
          <motion.span
            animate={reduce ? undefined : { scale: [1, 1.06, 1] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
            style={{ fontFamily: SERIF, fontSize: 76, color: INK.gold, lineHeight: 1 }}>命</motion.span>
          <span style={{ fontFamily: SANS, fontSize: 16, fontWeight: 600, color: INK.ink }}>눌러서 오늘 카드 뒤집기</span>
          <span style={{ fontFamily: SANS, fontSize: 13, color: INK.ink45 }}>{today.month}월 {today.day}일 · 하루 한 장</span>
        </button>
        {/* 앞면 */}
        <div aria-live="polite"
          style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden', transform: 'rotateY(180deg)',
            // saju-ui: 그림 — 카드 앞면 (황금 카드 빛)
            borderRadius: 18, border: golden ? `2px solid ${INK.gold}` : `1px solid ${INK.cardLine}`,
            boxShadow: golden ? `0 0 34px ${mix(INK.gold, 0.45)}` : `0 10px 30px ${mix('#000', 0.12)}`,
            background: golden ? `linear-gradient(160deg, ${mix(INK.gold, 0.2)}, ${INK.card} 45%)` : INK.card,
            padding: '20px 20px 18px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column' }}>
          {flipped && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: SANS, fontSize: 13, color: INK.ink45 }}>
                <span>{today.month}월 {today.day}일 ({WEEK[today.weekday]})</span>
                <span style={{ fontFamily: MONO }}>No.{String(gz + 1).padStart(2, '0')}</span>
              </div>
              <div style={{ textAlign: 'center', marginTop: 14 }}>
                <GzGlyph gz={gz} size={68} />
                <div style={{ fontFamily: SANS, fontSize: 14, color: INK.ink70, marginTop: 8 }}>
                  {gzName(gz)}일 · {BRANCH_DATA[point.branch].animal}의 날
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'baseline', gap: 8, marginTop: 14 }}>
                <span style={{ fontFamily: SERIF, fontSize: 34, fontWeight: 700, color: TONE_COLOR[tone] }}>{point.scores.total}</span>
                <span style={{ fontFamily: SANS, fontSize: 14, fontWeight: 700, color: TONE_COLOR[tone] }}>{golden ? '황금 카드 · ' : ''}{TONE_WORD[tone]}</span>
              </div>
              <p style={{ margin: '8px 0 0', textAlign: 'center', fontFamily: SANS, fontSize: 14, color: INK.ink, lineHeight: 1.5, wordBreak: 'keep-all' }}>
                {TONE_LINE[tone]}
              </p>
              {reason && <p style={{ margin: '4px 0 0', textAlign: 'center', fontFamily: SANS, fontSize: 12.5, color: INK.ink45, lineHeight: 1.5, wordBreak: 'keep-all' }}>{reason}</p>}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginTop: 'auto', paddingTop: 12 }}>
                {(['love', 'money', 'career'] as const).map(d => (
                  <div key={d} style={{ textAlign: 'center', padding: '6px 0', borderRadius: 8, background: mix(TONE_COLOR[point.tone[d]], 0.12) }}>
                    <div style={{ fontFamily: SANS, fontSize: 11.5, color: INK.ink45 }}>{FLOW_DOMAIN_LABEL[d]}</div>
                    <div style={{ fontFamily: MONO, fontSize: 15, color: INK.ink }}>{point.scores[d]}</div>
                  </div>
                ))}
              </div>
              <div style={{ marginTop: 10, fontFamily: SANS, fontSize: 12.5, color: INK.ink70, lineHeight: 1.7 }}>
                {lucky && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ width: 11, height: 11, borderRadius: 3, background: lucky.colorHex, border: `1px solid ${INK.cardLine}` }} />
                    행운 {lucky.color} · 숫자 {lucky.numbers.join(', ')} · {lucky.direction}
                  </div>
                )}
                {bestHour && <div>오늘 가장 좋은 시간: <b style={{ color: INK.ink }}>{bestHour}</b></div>}
                {streak > 1 && <div style={{ color: INK.gold }}>{streak}일째 이어서 뽑고 있어요</div>}
              </div>
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
}

// ── 도감 격자 ──

function DexGrid({ got, golden, todayGz, myGz, m }: { got: Set<number>; golden: Set<number>; todayGz: number; myGz: number | null; m: boolean }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${m ? 6 : 10}, 1fr)`, gap: m ? 5 : 6 }}>
      {Array.from({ length: 60 }, (_, g) => {
        const has = got.has(g), gold = golden.has(g);
        return (
          <div key={g} title={`${gzName(g)}${has ? '' : ' (아직)'}`}
            aria-label={`${gzName(g)} ${has ? (gold ? '황금 카드 모음' : '모음') : '아직 없음'}${g === myGz ? ', 내 일주' : ''}`}
            style={{ aspectRatio: '3 / 4', borderRadius: 7, position: 'relative',
              border: gold ? `1.5px solid ${INK.gold}` : g === todayGz ? `1.5px dashed ${INK.ink45}` : `1px solid ${INK.cardLine}`,
              background: has ? (gold ? mix(INK.gold, 0.16) : INK.bgRaise) : 'transparent',
              boxShadow: gold ? `0 0 10px ${mix(INK.gold, 0.4)}` : 'none',
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3 }}>
            {has ? <GzGlyph gz={g} size={m ? 17 : 19} /> : <span style={{ fontFamily: SERIF, fontSize: 16, color: INK.ink28 }}>?</span>}
            <span style={{ fontFamily: SANS, fontSize: 10, color: has ? INK.ink70 : INK.ink28 }}>{gzName(g)}</span>
            {g === myGz && <span aria-hidden style={{ position: 'absolute', top: 2, right: 3, fontFamily: SERIF, fontSize: 10, color: INK.gold }}>命</span>}
          </div>
        );
      })}
    </div>
  );
}

function BadgeGrid({ badges, m }: { badges: Badge[]; m: boolean }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: m ? '1fr 1fr' : 'repeat(4, 1fr)', gap: 8 }}>
      {badges.map(b => (
        <div key={b.id} style={{ padding: '12px 12px 10px', borderRadius: 10, border: `1px solid ${b.unlocked ? mix(INK.gold, 0.55) : INK.cardLine}`,
          background: b.unlocked ? mix(INK.gold, 0.08) : 'transparent', opacity: b.unlocked ? 1 : 0.85 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span aria-hidden style={{ width: 34, height: 34, flex: '0 0 auto', borderRadius: '50%', display: 'grid', placeItems: 'center',
              fontFamily: SERIF, fontSize: 17, color: b.unlocked ? INK.onGold : INK.ink28,
              background: b.unlocked ? INK.gold : 'transparent', border: b.unlocked ? 'none' : `1px dashed ${INK.ink28}` }}>{b.seal}</span>
            <span style={{ fontFamily: SANS, fontSize: 14, fontWeight: 700, color: b.unlocked ? INK.ink : INK.ink70 }}>{b.title}</span>
          </div>
          <p style={{ margin: '8px 0 0', fontFamily: SANS, fontSize: 12.5, color: INK.ink45, lineHeight: 1.5, wordBreak: 'keep-all' }}>{b.desc}</p>
          {!b.unlocked && b.progress[1] > 1 && (
            <div style={{ marginTop: 8 }}>
              <div style={{ height: 4, borderRadius: 2, background: INK.hair, overflow: 'hidden' }}>
                <div style={{ width: `${(b.progress[0] / b.progress[1]) * 100}%`, height: '100%', background: INK.gold }} />
              </div>
              <div style={{ fontFamily: MONO, fontSize: 11, color: INK.ink45, marginTop: 3 }}>{b.progress[0]} / {b.progress[1]}</div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function useIsMobile(bp = 640) {
  const [m, setM] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(`(max-width:${bp - 1}px)`);
    const h = () => setM(mq.matches); h();
    mq.addEventListener('change', h);
    return () => mq.removeEventListener('change', h);
  }, [bp]);
  return m;
}

// ── 페이지 ──

export function SajuDogamPage() {
  const m = useIsMobile();
  const [ready, setReady] = useState(false);
  const [me, setMe] = useState<SavedMe | null>(null);
  const [state, setState] = useState<DogamState>(() => parseDogam(null));
  const [newBadges, setNewBadges] = useState<Badge[]>([]);

  useEffect(() => { setMe(loadMe()); setState(loadDogam()); setReady(true); }, []);

  const now = kstDate();
  const todayKey = todayIso();
  const weekday = new Date(Date.UTC(now.year, now.month - 1, now.day)).getUTCDay();

  const calc = useMemo(() => {
    if (!me) return null;
    const chart = analyzeChart(me.fp, { applyHapHwa: me.applyHapHwa ?? false });
    const inp = flowInputFromChart(chart, me.sex);
    const thisMonth = dayFlow(inp, now.year, now.month);
    const nextY = now.month === 12 ? now.year + 1 : now.year, nextM = now.month === 12 ? 1 : now.month + 1;
    const ahead = [...thisMonth.slice(now.day), ...dayFlow(inp, nextY, nextM)];
    const nextGolden = ahead.find(p => p.tone.total === '대길') ?? null;
    const hours = hourFlow(inp, now.year, now.month, now.day);
    const bh = [...hours].sort((a, b) => b.scores.total - a.scores.total)[0];
    return {
      point: thisMonth[now.day - 1],
      myGz: gzIndex(me.fp.day.stem, me.fp.day.branch),
      lucky: luckyFor(chart.advanced.yongSin.yongsin, chart.advanced.strengths.scores),
      bestHour: bh ? `${hourLabel(bh.hourRange)} (${bh.branch}시)` : null,
      nextGolden,
    };
  }, [me, now.year, now.month, now.day]);

  const todayGz = calc ? gzIndex(calc.point.stem, calc.point.branch) : -1;
  const flipped = !!state.draws[todayKey];
  const streak = streakOf(state, todayKey);
  const { got, golden } = collectionOf(state);
  const badges = badgesOf(state, todayKey, calc?.myGz ?? null);
  const unlockedCount = badges.filter(b => b.unlocked).length;

  const flip = () => {
    if (!calc || flipped) return;
    const before = new Set(badgesOf(state, todayKey, calc.myGz).filter(b => b.unlocked).map(b => b.id));
    const next = addDraw(state, { date: todayKey, gz: todayGz, score: calc.point.scores.total, tone: calc.point.tone.total });
    setState(next);
    saveDogam(next);
    const fresh = badgesOf(next, todayKey, calc.myGz).filter(b => b.unlocked && !before.has(b.id));
    if (fresh.length) setTimeout(() => setNewBadges(fresh), 900);
  };

  const shareText = calc && flipped
    ? `오늘 내 운 카드: ${gzName(todayGz)}일 · ${TONE_WORD[calc.point.tone.total]} ${calc.point.scores.total}점 (60갑자 도감 ${got.size}/60)`
    : '';
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = 'https://drinkplace.kr/saju/dogam';
    try {
      if (navigator.share) { await navigator.share({ text: shareText, url }); return; }
      await navigator.clipboard.writeText(`${shareText} ${url}`);
      setCopied(true); setTimeout(() => setCopied(false), 1800);
    } catch { /* 사용자가 닫음 */ }
  };

  const wrap: React.CSSProperties = { maxWidth: 880, margin: '0 auto', padding: m ? '20px 14px 60px' : '36px 24px 80px', display: 'flex', flexDirection: 'column', gap: m ? 14 : 18 };

  // 저장된 사주를 읽기 전(서버 HTML 포함)에도 제목은 그린다 — 전엔 빈 div 라 크롤러가 h1 을 못 봤다
  // (Bing 사이트 스캔 "H1 태그 누락", 2026-12-19). 다음 두 화면도 같은 h1 로 시작해 자리가 튀지 않는다
  if (!ready) {
    return (
      <div style={wrap} aria-busy="true">
        <h1 style={{ margin: 0, fontFamily: SERIF, fontSize: m ? 26 : 32, color: INK.ink }}>나의 운 도감</h1>
      </div>
    );
  }

  if (!me || !calc) {
    return (
      <div style={wrap}>
        <h1 style={{ margin: 0, fontFamily: SERIF, fontSize: m ? 26 : 32, color: INK.ink }}>나의 운 도감</h1>
        <Panel style={{ padding: m ? 22 : 30, textAlign: 'center' }}>
          <div style={{ fontFamily: SERIF, fontSize: 56, color: INK.gold }}>命</div>
          <p style={{ fontFamily: SANS, fontSize: 16, color: INK.ink, lineHeight: 1.7, margin: '10px 0 0', wordBreak: 'keep-all' }}>
            내 사주를 한 번 보면 오늘의 운 카드가 열려요. 하루 한 장 뒤집어 날마다 바뀌는 60가지 글자 짝(60갑자) 카드를 모아 보세요.
          </p>
          <Link href="/saju/today" style={{ display: 'inline-flex', alignItems: 'center', minHeight: 48, marginTop: 18, padding: '0 24px', borderRadius: 10,
            background: INK.gold, color: INK.onGold, fontFamily: SANS, fontSize: 16, fontWeight: 700, textDecoration: 'none' }}>
            내 사주 보고 카드 받기
          </Link>
        </Panel>
      </div>
    );
  }

  const myDayIn = daysToMyDay(todayGz, calc.myGz);
  const nextGoldenIn = calc.nextGolden
    ? Math.round((Date.UTC(calc.nextGolden.year, calc.nextGolden.month! - 1, calc.nextGolden.day!) - Date.UTC(now.year, now.month - 1, now.day)) / 86_400_000)
    : null;

  return (
    <div style={wrap}>
      <div>
        <h1 style={{ margin: 0, fontFamily: SERIF, fontSize: m ? 26 : 32, color: INK.ink }}>나의 운 도감</h1>
        <p style={{ margin: '6px 0 0', fontFamily: SANS, fontSize: 14, color: INK.ink45, lineHeight: 1.6 }}>
          기준 사주: {gzName(calc.myGz)}일주{me.label ? ` · ${me.label}` : ''} · <Link href="/saju/full" style={{ color: INK.ink70 }}>바꾸기</Link>
        </p>
      </div>

      {/* 오늘의 카드 + 기록 */}
      <div style={{ display: 'grid', gridTemplateColumns: m ? '1fr' : '320px 1fr', gap: m ? 14 : 18, alignItems: 'start' }}>
        <div>
          <DailyCard today={{ month: now.month, day: now.day, weekday }} point={calc.point} flipped={flipped} onFlip={flip}
            lucky={calc.lucky} bestHour={calc.bestHour} streak={streak.current} />
          {flipped && (
            <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 12 }}>
              <button type="button" onClick={share}
                style={{ minHeight: 42, padding: '0 18px', borderRadius: 999, border: `1px solid ${INK.cardLine}`, background: 'transparent',
                  color: INK.ink, fontFamily: SANS, fontSize: 14, cursor: 'pointer' }}>{copied ? '복사했어요' : '카드 자랑하기'}</button>
              <Link href="/saju/today" style={{ minHeight: 42, display: 'inline-flex', alignItems: 'center', padding: '0 18px', borderRadius: 999,
                background: INK.gold, color: INK.onGold, fontFamily: SANS, fontSize: 14, fontWeight: 700, textDecoration: 'none' }}>오늘 풀이 읽기</Link>
            </div>
          )}
          {flipped && <p style={{ textAlign: 'center', margin: '10px 0 0', fontFamily: SANS, fontSize: 13, color: INK.ink45 }}>내일 새 카드가 열려요.</p>}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: m ? 12 : 14 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            {[
              { k: '연속', v: `${streak.current}일`, sub: `최고 ${streak.best}일` },
              { k: '도감', v: `${got.size}/60`, sub: `황금 ${golden.size}장` },
              { k: '배지', v: `${unlockedCount}/${badges.length}`, sub: '모으는 중' },
            ].map(x => (
              <Panel key={x.k} style={{ padding: '14px 10px', textAlign: 'center' }}>
                <div style={{ fontFamily: SANS, fontSize: 12.5, color: INK.ink45 }}>{x.k}</div>
                <div style={{ fontFamily: SERIF, fontSize: m ? 22 : 26, fontWeight: 700, color: INK.ink, marginTop: 2 }}>{x.v}</div>
                <div style={{ fontFamily: SANS, fontSize: 11.5, color: INK.ink45, marginTop: 2 }}>{x.sub}</div>
              </Panel>
            ))}
          </div>
          {!streak.drawnToday && streak.current > 0 && (
            <Panel style={{ padding: '12px 16px', borderColor: mix(INK.gold, 0.5) }}>
              <span style={{ fontFamily: SANS, fontSize: 14, color: INK.ink }}>오늘 카드를 뒤집으면 연속 기록이 <b style={{ color: INK.gold }}>{streak.current + 1}일</b>이 돼요.</span>
            </Panel>
          )}
          <Panel style={{ padding: m ? '16px' : '18px 20px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <span aria-hidden style={{ fontFamily: SERIF, fontSize: 24, color: INK.gold, width: 34, textAlign: 'center' }}>命</span>
                <div style={{ fontFamily: SANS, fontSize: 14.5, color: INK.ink, lineHeight: 1.55, wordBreak: 'keep-all' }}>
                  {myDayIn === 0
                    ? <>오늘이 <b style={{ color: INK.gold }}>나의 날</b>이에요. 오늘의 글자 짝(일진)이 내가 태어난 날의 글자 짝(일주, {gzName(calc.myGz)})과 같아요.</>
                    : <>다음 <b>나의 날</b>까지 <b style={{ color: INK.gold }}>{myDayIn}일</b> 남았어요 ({(() => { const [, mm, dd] = shiftDate(todayKey, myDayIn).split('-').map(Number); return `${mm}월 ${dd}일`; })()}). 그날의 글자 짝(일진)이 내가 태어난 날의 글자 짝(일주, {gzName(calc.myGz)}){josa(gzName(calc.myGz), '과', '와')} 같은 날이에요.</>}
                </div>
              </div>
              {nextGoldenIn !== null && calc.nextGolden && (
                <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                  <span aria-hidden style={{ fontFamily: SERIF, fontSize: 24, color: INK.gold, width: 34, textAlign: 'center' }}>金</span>
                  <div style={{ fontFamily: SANS, fontSize: 14.5, color: INK.ink, lineHeight: 1.55 }}>
                    다음 <b>황금 카드</b>는 {calc.nextGolden.month}월 {calc.nextGolden.day}일에 나와요 <b style={{ color: INK.gold }}>({nextGoldenIn}일 뒤)</b>
                  </div>
                </div>
              )}
            </div>
          </Panel>
        </div>
      </div>

      {/* 도감 */}
      <Panel style={{ padding: m ? '18px 14px' : '22px 24px' }}>
        <H2 right={<span style={{ fontFamily: MONO, fontSize: 14, color: INK.gold }}>{got.size} / 60</span>}>60갑자 일진 도감</H2>
        <p style={{ margin: '-6px 0 14px', fontFamily: SANS, fontSize: 13, color: INK.ink45, lineHeight: 1.6, wordBreak: 'keep-all' }}>
          날마다 그날의 글자 짝(간지) 카드가 한 장씩 모여요. 글자 짝은 60가지라 60일이 지나야 한 바퀴예요. 금테는 &lsquo;아주 좋음&rsquo; 날에 뽑은 황금 카드이고, 命 표시는 내가 태어난 날과 같은 카드예요.
        </p>
        <DexGrid got={got} golden={golden} todayGz={todayGz} myGz={calc.myGz} m={m} />
      </Panel>

      {/* 배지 */}
      <Panel style={{ padding: m ? '18px 14px' : '22px 24px' }}>
        <H2 right={<span style={{ fontFamily: MONO, fontSize: 14, color: INK.gold }}>{unlockedCount} / {badges.length}</span>}>배지</H2>
        <BadgeGrid badges={badges} m={m} />
      </Panel>

      <p style={{ margin: 0, fontFamily: SANS, fontSize: 12.5, color: INK.ink45, lineHeight: 1.6, wordBreak: 'keep-all' }}>
        카드와 기록은 이 기기의 브라우저에만 저장돼요. 점수는 내 사주와 그날 기운이 맞는 정도를 계산한 참고값이에요.
      </p>

      {/* 새 배지 알림 */}
      <AnimatePresence>
        {newBadges.length > 0 && (
          <motion.div role="status" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }}
            onClick={() => setNewBadges([])}
            style={{ position: 'fixed', left: '50%', bottom: 24, transform: 'translateX(-50%)', zIndex: 50, cursor: 'pointer',
              background: INK.gold, color: INK.onGold, borderRadius: 14, padding: '12px 18px', boxShadow: `0 10px 30px ${mix('#000', 0.25)}`,
              fontFamily: SANS, fontSize: 15, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 10, maxWidth: '90vw' }}>
            <span aria-hidden style={{ fontFamily: SERIF, fontSize: 20 }}>{newBadges[0].seal}</span>
            새 배지: {newBadges.map(b => b.title).join(', ')}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * 오늘의 사주 첫 화면 — 가벼운 오늘의 운 카드를 먼저 보여 주고, 자세한 풀이는 그다음에 고른다
 * (2026-12-22 사용자 의견 "가볍고 엔터테인먼트적인 거 먼저, 그다음에 깊은 거"). 규칙 계산이라 API 비용이 없다.
 * 도감 화면과 같은 카드·같은 기록(뒤집으면 도감에 한 장 쌓인다)을 쓴다.
 */
export function TodayLuckCard({ me, onFlip }: { me: SavedMe; onFlip?: () => void }) {
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<DogamState>(() => parseDogam(null));
  useEffect(() => { setState(loadDogam()); setReady(true); }, []);
  const now = kstDate();
  const todayKey = todayIso();
  const weekday = new Date(Date.UTC(now.year, now.month - 1, now.day)).getUTCDay();
  const calc = useMemo(() => {
    const chart = analyzeChart(me.fp, { applyHapHwa: me.applyHapHwa ?? false });
    const inp = flowInputFromChart(chart, me.sex);
    const point = dayFlow(inp, now.year, now.month)[now.day - 1];
    const hours = hourFlow(inp, now.year, now.month, now.day);
    const bh = [...hours].sort((a, b) => b.scores.total - a.scores.total)[0];
    return {
      point,
      lucky: luckyFor(chart.advanced.yongSin.yongsin, chart.advanced.strengths.scores),
      bestHour: bh ? `${hourLabel(bh.hourRange)} (${bh.branch}시)` : null,
    };
  }, [me.fp, me.sex, me.applyHapHwa, now.year, now.month, now.day]);
  const flipped = !!state.draws[todayKey];
  const streak = streakOf(state, todayKey);
  const got = collectionOf(state).got.size;
  const flip = () => {
    if (flipped) return;
    const gz = gzIndex(calc.point.stem, calc.point.branch);
    const next = addDraw(state, { date: todayKey, gz, score: calc.point.scores.total, tone: calc.point.tone.total });
    setState(next);
    saveDogam(next);
    onFlip?.();
  };
  if (!ready) {
    return <div aria-hidden style={{ width: '100%', maxWidth: 300, margin: '0 auto', aspectRatio: '300 / 440' }} />;
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <DailyCard today={{ month: now.month, day: now.day, weekday }} point={calc.point} flipped={flipped} onFlip={flip}
        lucky={calc.lucky} bestHour={calc.bestHour} streak={streak.current} />
      <Link href="/saju/dogam" style={{ alignSelf: 'center', fontFamily: SANS, fontSize: 13, color: INK.ink45, textDecoration: 'none' }}>
        {got > 0 ? `연속 ${streak.current}일 · 도감 ${got}/60 · 도감 보기 ›` : '하루 한 장, 60갑자 카드를 모아요 · 도감 보기 ›'}
      </Link>
    </div>
  );
}

/** 결과 화면·흐름 탭에 놓는 작은 입구 */
export function DogamEntry({ compact = false }: { compact?: boolean }) {
  const hj = useContext(HanjiCtx);
  const [state, setState] = useState<{ drawn: boolean; streak: number; got: number } | null>(null);
  useEffect(() => {
    const s = loadDogam();
    const k = todayIso();
    setState({ drawn: !!s.draws[k], streak: streakOf(s, k).current, got: collectionOf(s).got.size });
  }, []);
  return (
    <Link href="/saju/dogam" style={{ display: 'flex', alignItems: 'center', gap: 12, textDecoration: 'none', minHeight: compact ? 54 : 64,
      padding: compact ? '10px 14px' : '12px 18px', borderRadius: hj ? 2 : 12, boxSizing: 'border-box',
      border: `1px solid ${hj ? INK.cardLine : mix(INK.gold, 0.5)}`, background: INK.bgRaise }}>
      <span aria-hidden style={{ width: 38, height: 50, flex: '0 0 auto', borderRadius: hj ? 2 : 6, display: 'grid', placeItems: 'center',
        background: INK.bgRaise, border: `1px solid ${mix(INK.gold, 0.6)}`, fontFamily: SERIF, fontSize: 20, color: INK.gold }}>命</span>
      <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
        <span style={{ fontFamily: SANS, fontSize: 15, fontWeight: 700, color: INK.ink }}>
          {state?.drawn ? '오늘의 운 카드 다시 보기' : '오늘의 운 카드 뒤집기'}
        </span>
        <span style={{ fontFamily: SANS, fontSize: 12.5, color: INK.ink45 }}>
          {state && state.got > 0 ? `연속 ${state.streak}일 · 도감 ${state.got}/60` : '하루 한 장, 60갑자 카드를 모아 보세요'}
        </span>
      </span>
      <span aria-hidden style={{ marginLeft: 'auto', color: INK.gold, fontSize: 18 }}>›</span>
    </Link>
  );
}
