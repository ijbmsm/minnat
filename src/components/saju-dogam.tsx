"use client";

/**
 * 운 도감 (/saju/dogam) — 오늘의 운 카드 뽑기, 60갑자 일진 카드 모으기, 연속 기록, 배지.
 * 전부 이 브라우저(localStorage)에만 저장한다. 로그인·결제 없이 된다.
 *
 * 기준 사주는 결과 화면에서 마지막으로 본 내 사주(rememberMyChart). 없으면 사주 보러 가는 버튼만 보인다.
 */
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import type { FourPillars } from "@/lib/saju/engine";
import { analyzeChart } from "@/lib/saju/chart";
import { STEMS, BRANCHES, STEM_DATA, BRANCH_DATA } from "@/lib/saju/constants";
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
import { INK } from "@/lib/saju-ink";
import { TONE_GRADE } from "@/lib/saju/writing-standard";
import {
  HANJI, HANJI_EL, HANJI_TYPE, HANJI_FRAME, SUMUK,
  HanjiPage, HanjiChapter, HanjiDivider, HanjiLead, HanjiRows, HanjiTable, hanjiCell, HanjiMeter, HanjiTag, HanjiNote, HanjiSeal,
  hanjiButton, hanjiFold, hanjiSheet, tintedAnimal, smallAnimal,
} from "@/components/saju-hanji";

/** KST 오늘 'YYYY-MM-DD' (도감 기록 키) */
function todayIso(): string {
  const { year, month, day } = kstDate();
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

const T = HANJI;
const Y = HANJI_TYPE;
const TONE_WORD: Record<FlowTone, string> = TONE_GRADE;
const TONE_LINE: Record<FlowTone, string> = {
  대길: '오늘은 미뤄 둔 일을 밀어붙이기 좋은 날이에요.',
  길:   '작게 시도해 보기 좋은 날이에요.',
  평:   '평소 리듬대로 보내기 좋은 날이에요.',
  주의: '큰 결정은 하루 미뤄도 괜찮은 날이에요.',
};
const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
/** 금테 — 황금 카드의 안쪽 선 (표지 금박선과 같은 색) */
const GOLD_LINE = "rgba(184,151,90,0.85)";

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

/** 간지 두 글자 — 오행 색. 한자를 그림처럼 쓰는 자리 */
function GzGlyph({ gz, size, vertical = false, faint = false }: { gz: number; size: number; vertical?: boolean; faint?: boolean }) {
  const s = STEMS[gz % 10], b = BRANCHES[gz % 12];
  return (
    <span style={{ fontFamily: T.serif, fontSize: size, fontWeight: 700, lineHeight: vertical ? 1.12 : 1, display: vertical ? 'inline-flex' : undefined, flexDirection: 'column' }}>
      <span style={{ color: faint ? T.ink4 : HANJI_EL[STEM_DATA[s].element].ink }}>{STEM_DATA[s].hanja}</span>
      <span style={{ color: faint ? T.ink4 : HANJI_EL[BRANCH_DATA[b].element].ink }}>{BRANCH_DATA[b].hanja}</span>
    </span>
  );
}

/** "불 기운 · 말의 날" */
function gzPlain(gz: number): string {
  const s = STEMS[gz % 10], b = BRANCHES[gz % 12];
  return `${HANJI_EL[STEM_DATA[s].element].plain} 기운 · ${BRANCH_DATA[b].animal}의 날`;
}

function hourLabel(range: string): string {
  const [a, b] = range.split('~').map(Number);
  const f = (h: number) => (h === 0 || h === 24 ? '밤 12시' : h < 12 ? `오전 ${h}시` : h === 12 ? '낮 12시' : `오후 ${h - 12}시`);
  return `${f(a)}~${f(b)}`;
}

/** 'YYYY-MM-DD' → "12월 24일" (withYear 면 "2026년 12월 24일") */
function dateLabel(iso: string, withYear = false): string {
  const [y, mm, dd] = iso.split('-').map(Number);
  return `${withYear ? `${y}년 ` : ''}${mm}월 ${dd}일`;
}

// ── 오늘의 카드 ──

const CARD_W = 300, CARD_H = 440;
const CARD_SHADOW = "0 14px 34px rgba(31,27,23,0.16)";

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
  const face: React.CSSProperties = { gridArea: '1 / 1', backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden', boxSizing: 'border-box', borderRadius: 3 };
  return (
    <div style={{ width: '100%', maxWidth: CARD_W, margin: '0 auto', perspective: 1200 }}>
      {/* 두 면을 같은 칸에 겹친다 — 앞면 글이 길어지면 카드가 같이 길어진다 */}
      <motion.div
        initial={false}
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={reduce ? { duration: 0 } : { duration: 0.8, ease: [0.2, 0.7, 0.2, 1] }}
        style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', transformStyle: 'preserve-3d' }}>
        {/* saju-ui: 그림 — 카드 뒷면 (게임 카드). 먹색 표지에 금박 가는 선 */}
        <button type="button" onClick={onFlip} disabled={flipped} aria-label="오늘의 운 카드 뒤집기"
          style={{ ...face, minHeight: CARD_H, width: '100%', cursor: flipped ? 'default' : 'pointer',
            background: T.night, color: T.onNight, border: `1px solid ${T.night}`,
            boxShadow: `inset 0 0 0 7px ${T.night}, inset 0 0 0 8px rgba(184,151,90,0.5), inset 0 0 0 11px ${T.night}, inset 0 0 0 12px rgba(184,151,90,0.28), ${CARD_SHADOW}`,
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 }}>
          <span style={{ fontFamily: T.serif, fontSize: 13.5, letterSpacing: '0.2em', color: T.gold }}>日辰</span>
          <span style={{ fontFamily: T.brush, fontSize: 92, lineHeight: 1, color: T.onNight }}>命</span>
          <span style={{ fontFamily: T.serif, fontSize: 16, fontWeight: 600, color: T.onNight, marginTop: 6 }}>눌러서 오늘 카드 뒤집기</span>
          <span style={{ fontFamily: T.sans, fontSize: 13.5, color: T.onNight2 }}>{today.month}월 {today.day}일 · 하루 한 장</span>
        </button>
        {/* saju-ui: 그림 — 카드 앞면 (게임 카드). 밝은 한지에 그날 띠 동물 수묵 그림, 황금 카드는 금테 */}
        <div aria-live="polite"
          style={{ ...face, transform: 'rotateY(180deg)', background: T.paperLight, color: T.ink, border: `1px solid ${T.ruleStrong}`,
            boxShadow: `inset 0 0 0 5px ${T.paperLight}, inset 0 0 0 ${golden ? 7 : 6}px ${golden ? GOLD_LINE : T.rule}, ${CARD_SHADOW}`,
            padding: '20px 20px 18px', display: 'flex', flexDirection: 'column', visibility: flipped ? 'visible' : 'hidden' }}>
          <div style={{ ...Y.tail, display: 'flex', justifyContent: 'space-between', fontVariantNumeric: 'tabular-nums' }}>
            <span>{today.month}월 {today.day}일 ({WEEK[today.weekday]})</span>
            <span>60장 가운데 {gz + 1}번</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', alignItems: 'center', gap: 6, marginTop: 6 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={tintedAnimal(point.stem, point.branch)} alt={`${BRANCH_DATA[point.branch].animal} 수묵 그림`} width={560} height={560}
              style={{ display: 'block', width: '100%', height: 'auto', aspectRatio: '1 / 1' }} />
            <GzGlyph gz={gz} size={44} vertical />
          </div>
          <div style={{ ...Y.sub, color: T.ink2, textAlign: 'center' }}>{gzName(gz)}일 · {gzPlain(gz)}</div>
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10, marginTop: 10 }}>
            <span style={{ fontFamily: T.serif, fontSize: 40, fontWeight: 700, lineHeight: 1, color: T.ink, fontVariantNumeric: 'tabular-nums' }}>{point.scores.total}</span>
            <span style={{ ...Y.strong, fontWeight: 700 }}>{TONE_WORD[tone]}</span>
            {golden && <HanjiTag>황금 카드</HanjiTag>}
          </div>
          <p style={{ ...Y.desc, color: T.ink, margin: '10px 0 0', textAlign: 'center' }}>{TONE_LINE[tone]}</p>
          {reason && <p style={{ ...Y.sub, margin: '4px 0 0', textAlign: 'center' }}>{reason}</p>}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', marginTop: 14, borderTop: `1px solid ${T.rule}`, borderBottom: `1px solid ${T.rule}` }}>
            {(['love', 'money', 'career'] as const).map((d, i) => (
              <div key={d} style={{ ...hanjiCell({ first: i === 0 }), padding: '7px 4px 6px' }}>
                <div style={Y.tail}>{FLOW_DOMAIN_LABEL[d]}</div>
                <div style={{ fontFamily: T.serif, fontSize: 18, fontWeight: 700, color: T.ink, fontVariantNumeric: 'tabular-nums' }}>{point.scores[d]}</div>
              </div>
            ))}
          </div>
          <div style={{ ...Y.tail, color: T.ink2, lineHeight: 1.75, marginTop: 10 }}>
            {lucky && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span aria-hidden style={{ width: 10, height: 10, flex: 'none', background: lucky.colorHex, border: `1px solid ${T.rule}` }} />
                행운 {lucky.color} · 숫자 {lucky.numbers.join(', ')} · {lucky.direction}
              </div>
            )}
            {bestHour && <div>오늘 가장 좋은 시간은 {bestHour}</div>}
            {streak > 1 && <div>{streak}일째 이어서 뽑고 있어요</div>}
          </div>
        </div>
      </motion.div>
    </div>
  );
}

// ── 도감 격자 ──

const CELL_LINE = `1px 0 0 ${T.rule}, 0 1px 0 ${T.rule}`;

/** 예순 칸 — 낱칸 테두리 없이 이어진 괘선 표 한 장. 칸을 누르면 그 카드가 아래에서 올라온다 */
function DexGrid({ got, golden, todayGz, myGz, m, onPick }: {
  got: Set<number>; golden: Set<number>; todayGz: number; myGz: number | null; m: boolean; onPick: (gz: number) => void;
}) {
  const art = m ? 30 : 36;
  return (
    <HanjiTable style={{ display: 'grid', gridTemplateColumns: `repeat(${m ? 6 : 10}, minmax(0, 1fr))`, overflow: 'hidden' }}>
      {Array.from({ length: 60 }, (_, g) => {
        const has = got.has(g), gold = golden.has(g);
        return (
          <button key={g} type="button" onClick={() => onPick(g)}
            aria-label={`${gzName(g)} ${has ? (gold ? '황금 카드 모음' : '모음') : '아직 없음'}${g === todayGz ? ', 오늘' : ''}${g === myGz ? ', 내 일주' : ''}`}
            style={{ position: 'relative', minWidth: 0, padding: '14px 0 8px', border: 'none', borderRadius: 0, cursor: 'pointer',
              background: has ? T.paperLight : 'transparent',
              boxShadow: gold ? `inset 0 0 0 2px ${GOLD_LINE}, ${CELL_LINE}` : CELL_LINE,
              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
            {has
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={smallAnimal(BRANCHES[g % 12])} alt="" width={art} height={art} loading="lazy" style={{ display: 'block', width: art, height: art }} />
              : <span aria-hidden style={{ display: 'block', width: art, height: art }} />}
            <GzGlyph gz={g} size={16} faint={!has} />
            <span style={{ ...Y.tail, color: has ? T.ink2 : T.ink4 }}>{gzName(g)}</span>
            {g === todayGz && <span aria-hidden style={{ position: 'absolute', top: 2, left: 4, fontFamily: T.serif, fontSize: 12, lineHeight: 1.2, color: T.seal }}>今</span>}
            {g === myGz && <span aria-hidden style={{ position: 'absolute', top: 2, right: 4, fontFamily: T.serif, fontSize: 12, lineHeight: 1.2, color: T.seal }}>命</span>}
          </button>
        );
      })}
    </HanjiTable>
  );
}

/** 도감 칸을 눌렀을 때 — 그 카드 한 장 (아래에서 올라오는 한지 종이) */
function DexSheet({ gz, state, todayKey, todayGz, myGz, onClose }: {
  gz: number; state: DogamState; todayKey: string; todayGz: number; myGz: number | null; onClose: () => void;
}) {
  const reduce = useReducedMotion();
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  const stem = STEMS[gz % 10], branch = BRANCHES[gz % 12];
  const recs = Object.values(state.draws).filter(d => d.gz === gz).sort((a, b) => (a.date < b.date ? 1 : -1));
  const has = recs.length > 0;
  const gold = recs.some(d => d.tone === '대길');
  const wait = (((gz - todayGz) % 60) + 60) % 60;
  const drawnToday = !!state.draws[todayKey];
  // 오늘이 그 날이고 이미 뽑았으면 다음은 60일 뒤
  const nextIn = wait === 0 && drawnToday ? 60 : wait;
  const rows: { name: string; desc: React.ReactNode }[] = [];
  if (has) {
    rows.push({ name: '뽑은 날', desc: `${recs.slice(0, 3).map(d => dateLabel(d.date, true)).join(', ')}${recs.length > 3 ? ` 말고도 ${recs.length - 3}번 더 뽑았어요` : ''}` });
    rows.push({ name: '그날 점수', desc: `${recs[0].score}점 · ${TONE_WORD[recs[0].tone]}` });
  }
  rows.push({
    name: has ? '다음 날짜' : '나오는 날',
    desc: nextIn === 0
      ? '오늘이에요. 위에서 오늘 카드를 뒤집으면 도감에 들어와요.'
      : `${dateLabel(shiftDate(todayKey, nextIn))}이에요. ${nextIn}일 남았어요.`,
  });
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : 0.18 }}
      onClick={onClose}
      style={{ position: 'fixed', inset: 0, zIndex: 60, background: 'rgba(20,17,14,0.5)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <motion.div role="dialog" aria-modal="true" aria-label={`${gzName(gz)} 카드`} data-theme="light"
        initial={{ y: reduce ? 0 : 60 }} animate={{ y: 0 }} exit={{ y: reduce ? 0 : 60 }} transition={{ duration: reduce ? 0 : 0.26, ease: [0.2, 0.7, 0.2, 1] }}
        onClick={e => e.stopPropagation()}
        style={{ ...hanjiSheet(), width: '100%', maxWidth: T.pageMax, boxSizing: 'border-box', maxHeight: '88dvh', overflowY: 'auto', padding: '14px 22px 30px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ ...Y.tail, fontVariantNumeric: 'tabular-nums' }}>60장 가운데 {gz + 1}번</span>
          <button type="button" autoFocus onClick={onClose} style={{ ...hanjiFold(), color: T.ink2 }}>닫기</button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 150px) minmax(0, 1fr)', gap: 16, alignItems: 'center' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={tintedAnimal(stem, branch)} alt={`${BRANCH_DATA[branch].animal} 수묵 그림`} width={560} height={560}
            style={{ display: 'block', width: '100%', height: 'auto', aspectRatio: '1 / 1', opacity: has ? 1 : 0.22 }} />
          <div style={{ minWidth: 0 }}>
            <GzGlyph gz={gz} size={44} faint={!has} />
            <div style={{ ...Y.value, marginTop: 8 }}>{gzName(gz)}일</div>
            <div style={{ ...Y.desc, marginTop: 2 }}>{gzPlain(gz)}</div>
            {(gold || gz === todayGz || gz === myGz) && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                {gold && <HanjiTag>황금 카드</HanjiTag>}
                {gz === todayGz && <HanjiTag>오늘</HanjiTag>}
                {gz === myGz && <HanjiTag>내 일주</HanjiTag>}
              </div>
            )}
          </div>
        </div>
        <p style={{ ...Y.strong, margin: '14px 0 4px' }}>{has ? '도감에 모은 카드예요.' : '아직 모으지 못한 카드예요.'}</p>
        <HanjiRows items={rows} nameWidth={84} />
      </motion.div>
    </motion.div>
  );
}

// ── 연속 기록 ──

/** 지난 이레 — 뽑은 날에는 그날 띠 그림이 찍힌다 */
function WeekStrip({ state, todayKey }: { state: DogamState; todayKey: string }) {
  const days = Array.from({ length: 7 }, (_, i) => shiftDate(todayKey, i - 6));
  return (
    <HanjiTable style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' }}>
      {days.map((iso, i) => {
        const [y, mm, dd] = iso.split('-').map(Number);
        const rec = state.draws[iso];
        const isToday = iso === todayKey;
        return (
          <div key={iso} aria-label={`${mm}월 ${dd}일 ${rec ? '뽑음' : '안 뽑음'}`} style={{ ...hanjiCell({ first: i === 0, self: isToday }), padding: '9px 2px 8px' }}>
            <div style={{ ...Y.tail, color: isToday ? T.seal : T.ink3 }}>{isToday ? '오늘' : WEEK[new Date(Date.UTC(y, mm - 1, dd)).getUTCDay()]}</div>
            <div style={{ fontFamily: T.serif, fontSize: 16, fontWeight: 700, color: rec ? T.ink : T.ink4, fontVariantNumeric: 'tabular-nums' }}>{dd}</div>
            <div style={{ height: 28, marginTop: 4, display: 'grid', placeItems: 'center' }}>
              {rec
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={smallAnimal(BRANCHES[rec.gz % 12])} alt="" width={28} height={28} style={{ display: 'block', width: 28, height: 28 }} />
                : <span aria-hidden style={{ ...Y.tail, color: T.ink4 }}>·</span>}
            </div>
          </div>
        );
      })}
    </HanjiTable>
  );
}

// ── 배지 ──

/** 받은 배지는 인주 도장, 아직인 배지는 빈 도장 자리 */
function BadgeList({ badges, m }: { badges: Badge[]; m: boolean }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: m ? '1fr' : '1fr 1fr', columnGap: 28, rowGap: 18 }}>
      {badges.map(b => (
        <div key={b.id} style={{ display: 'grid', gridTemplateColumns: '40px minmax(0, 1fr)', gap: 14, alignItems: 'start' }}>
          {b.unlocked
            ? <HanjiSeal text={b.seal} size={40} />
            : <span aria-hidden style={{ width: 40, height: 40, boxSizing: 'border-box', display: 'grid', placeItems: 'center', borderRadius: 3,
                border: `1px solid ${T.rule}`, fontFamily: T.serif, fontSize: 16, color: T.ink4 }}>{b.seal}</span>}
          <div style={{ minWidth: 0 }}>
            <div style={{ ...Y.strong, fontWeight: 700, lineHeight: 1.4, color: b.unlocked ? T.ink : T.ink3 }}>
              {b.title}<span className="sr-only">{b.unlocked ? ' (받음)' : ' (아직)'}</span>
            </div>
            <p style={{ ...Y.sub, margin: '2px 0 0' }}>{b.desc}</p>
            {!b.unlocked && b.progress[1] > 1 && (
              <div style={{ marginTop: 6, maxWidth: 220 }}>
                <HanjiMeter value={(b.progress[0] / b.progress[1]) * 100} color={T.ink2} label={`${b.progress[0]} / ${b.progress[1]}`} />
              </div>
            )}
          </div>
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

/** 편 하나 — 붓 자국 + 붉은 한자 표식 + 한글 이름 */
function Part({ mark, title, first = false, children }: { mark: string; title: string; first?: boolean; children: React.ReactNode }) {
  return (
    <section style={{ paddingBottom: T.sectionPad, minWidth: 0 }}>
      {!first && <HanjiDivider />}
      <HanjiChapter mark={mark} title={title} />
      {children}
    </section>
  );
}

// ── 페이지 ──

const PAGE_TITLE = '나의 운 도감';
const PAGE_KICKER = '日辰圖鑑 · 하루 한 장';

export function SajuDogamPage() {
  const m = useIsMobile();
  const [ready, setReady] = useState(false);
  const [me, setMe] = useState<SavedMe | null>(null);
  const [state, setState] = useState<DogamState>(() => parseDogam(null));
  const [newBadges, setNewBadges] = useState<Badge[]>([]);
  const [picked, setPicked] = useState<number | null>(null);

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

  // 저장된 사주를 읽기 전(서버 HTML 포함)에도 제목은 그린다 — 전엔 빈 div 라 크롤러가 h1 을 못 봤다
  // (Bing 사이트 스캔 "H1 태그 누락", 2026-12-19). 다음 두 화면도 같은 h1 로 시작해 자리가 튀지 않는다
  if (!ready) {
    return (
      <HanjiPage title={PAGE_TITLE} kicker={PAGE_KICKER} sub="오늘의 운 카드를 뒤집어 60갑자 카드를 한 장씩 모아요.">
        <div aria-busy="true" />
      </HanjiPage>
    );
  }

  if (!me || !calc) {
    return (
      <HanjiPage title={PAGE_TITLE} kicker={PAGE_KICKER} sub="오늘의 운 카드를 뒤집어 60갑자 카드를 한 장씩 모아요.">
        <div style={{ ...HANJI_FRAME, textAlign: 'center' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`${SUMUK}/art-kind-today.webp`} alt="" width={900} height={675} style={{ display: 'block', width: '100%', maxWidth: 300, height: 'auto', margin: '0 auto' }} />
          <h2 style={{ ...Y.title, margin: '14px 0 0' }}>내 사주로 여는 오늘의 카드</h2>
          <p style={{ ...Y.body, margin: '12px 0 0' }}>
            카드 점수는 내 사주와 그날 기운을 맞대어 계산해요. 그래서 사주를 한 번 보면 오늘의 운 카드가 열려요.
            하루 한 장씩 뒤집어 날마다 바뀌는 60가지 글자 짝(60갑자) 카드를 모아 보세요.
          </p>
          <Link href="/saju/today" style={{ ...hanjiButton(true), display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginTop: 22, textDecoration: 'none' }}>
            내 사주 보고 카드 받기
          </Link>
        </div>
      </HanjiPage>
    );
  }

  const myDayIn = daysToMyDay(todayGz, calc.myGz);
  const nextGoldenIn = calc.nextGolden
    ? Math.round((Date.UTC(calc.nextGolden.year, calc.nextGolden.month! - 1, calc.nextGolden.day!) - Date.UTC(now.year, now.month - 1, now.day)) / 86_400_000)
    : null;
  const myName = gzName(calc.myGz);
  const sameAsMine = `글자 짝(일진)이 내가 태어난 날의 글자 짝(일주, ${myName})${josa(myName, '과', '와')} 같`;

  const streakLead = streak.drawnToday
    ? `${streak.current}일째 이어 뽑는 중`
    : streak.current > 0 ? `어제까지 ${streak.current}일, 오늘이 ${streak.current + 1}일째` : '오늘 뽑으면 첫날';
  const streakSub = streak.drawnToday
    ? `가장 길게 이은 기록은 ${streak.best}일이에요. 내일도 뒤집으면 ${streak.current + 1}일이 돼요.`
    : streak.current > 0
      ? `오늘 카드를 뒤집으면 연속 기록이 ${streak.current + 1}일이 돼요. 하루를 건너뛰면 1일부터 다시 세요.`
      : streak.best > 0 ? `가장 길게 이은 기록은 ${streak.best}일이에요. 오늘 카드를 뒤집으면 다시 1일부터 세요.` : '날마다 한 장씩 뒤집으면 연속 기록이 쌓여요.';

  const dayRows: { name: string; desc: React.ReactNode }[] = [{
    name: '나의 날',
    desc: myDayIn === 0
      ? `오늘이에요. 오늘의 ${sameAsMine}아요.`
      : `${dateLabel(shiftDate(todayKey, myDayIn))}이에요. ${myDayIn}일 남았어요. 그날의 ${sameAsMine}은 날이에요.`,
  }];
  if (nextGoldenIn !== null && calc.nextGolden) {
    dayRows.push({ name: '황금 카드', desc: `${calc.nextGolden.month}월 ${calc.nextGolden.day}일에 나와요. ${nextGoldenIn}일 뒤예요. ‘${TONE_WORD['대길']}’ 날에만 뽑히는 금테 카드예요.` });
  }

  return (
    <HanjiPage title={PAGE_TITLE} kicker={PAGE_KICKER}
      sub={<>기준 사주: {myName}일주{me.label ? ` · ${me.label}` : ''} · <Link href="/saju/full" style={{ color: T.onNight, textUnderlineOffset: 3 }}>바꾸기</Link></>}>

      {/* 오늘의 카드 */}
      <Part mark="日辰" title="오늘의 운 카드" first>
        <HanjiLead sub={flipped ? '점수는 내 사주와 오늘 기운이 맞는 정도예요. 내일 새 카드가 열려요.' : '카드를 누르면 오늘 점수와 행운 색이 나와요. 뒤집은 카드는 도감에 한 장 모여요.'}>
          {flipped ? `${gzName(todayGz)}일, ${TONE_WORD[calc.point.tone.total]} ${calc.point.scores.total}점` : `${now.month}월 ${now.day}일, 아직 덮여 있는 카드`}
        </HanjiLead>
        <div style={{ marginTop: 24 }}>
          <DailyCard today={{ month: now.month, day: now.day, weekday }} point={calc.point} flipped={flipped} onFlip={flip}
            lucky={calc.lucky} bestHour={calc.bestHour} streak={streak.current} />
        </div>
        {flipped && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, maxWidth: 340, margin: '22px auto 0' }}>
            <button type="button" onClick={share} style={{ ...hanjiButton(false), padding: '0 8px' }}>{copied ? '복사했어요' : '카드 자랑하기'}</button>
            <Link href="/saju/today" style={{ ...hanjiButton(true), padding: '0 8px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none' }}>오늘 풀이 읽기</Link>
          </div>
        )}
      </Part>

      {/* 연속 기록 */}
      <Part mark="連日" title="연속 기록">
        <HanjiLead sub={streakSub}>{streakLead}</HanjiLead>
        <div style={{ marginTop: 24 }}><WeekStrip state={state} todayKey={todayKey} /></div>
        <div style={{ marginTop: 16 }}><HanjiRows items={dayRows} nameWidth={84} /></div>
      </Part>

      {/* 도감 */}
      <Part mark="圖鑑" title="60갑자 일진 도감">
        <HanjiLead sub="날마다 그날의 글자 짝(간지) 카드가 한 장씩 모여요. 글자 짝은 60가지라 60일이 지나야 한 바퀴예요.">
          예순 장 가운데 {got.size}장{golden.size > 0 ? `, 황금 카드 ${golden.size}장` : ''}
        </HanjiLead>
        <div style={{ marginTop: 24 }}>
          <DexGrid got={got} golden={golden} todayGz={todayGz} myGz={calc.myGz} m={m} onPick={setPicked} />
        </div>
        <HanjiNote style={{ marginTop: 14 }}>
          <span style={{ fontFamily: T.serif, color: T.seal }}>今</span> 은 오늘 카드, <span style={{ fontFamily: T.serif, color: T.seal }}>命</span> 은 내가 태어난 날과 같은 카드예요.
          금테는 ‘{TONE_WORD['대길']}’ 날에 뽑은 황금 카드예요. 칸을 누르면 그 카드가 언제 나오는지 볼 수 있어요.
        </HanjiNote>
      </Part>

      {/* 배지 */}
      <Part mark="印章" title="배지">
        <HanjiLead sub="카드를 모으거나 이어 뽑으면 도장이 하나씩 찍혀요.">
          {badges.length}개 가운데 {unlockedCount}개 받음
        </HanjiLead>
        <div style={{ marginTop: 24 }}><BadgeList badges={badges} m={m} /></div>
      </Part>

      <HanjiNote>
        로그인 없이 쓰는 기능이라 카드와 기록은 이 기기의 브라우저에만 저장돼요. 점수는 내 사주와 그날 기운이 맞는 정도를 계산한 참고값이에요.
      </HanjiNote>

      {/* 도감 칸을 눌렀을 때 */}
      <AnimatePresence>
        {picked !== null && (
          <DexSheet key="dex" gz={picked} state={state} todayKey={todayKey} todayGz={todayGz} myGz={calc.myGz} onClose={() => setPicked(null)} />
        )}
      </AnimatePresence>

      {/* 새 배지 알림 */}
      <AnimatePresence>
        {newBadges.length > 0 && (
          <motion.div role="status" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }}
            onClick={() => setNewBadges([])}
            style={{ position: 'fixed', left: 0, right: 0, bottom: 24, zIndex: 50, display: 'flex', justifyContent: 'center', padding: '0 16px', pointerEvents: 'none' }}>
            <div style={{ pointerEvents: 'auto', cursor: 'pointer', background: T.ink, color: T.paperLight, borderRadius: 2, padding: '10px 18px 10px 12px',
              boxShadow: '0 10px 30px rgba(31,27,23,0.3)', fontFamily: T.serif, fontSize: 16, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 12, maxWidth: '100%' }}>
              <HanjiSeal text={newBadges[0].seal} size={34} />
              <span style={{ wordBreak: 'keep-all' }}>새 배지를 받았어요: {newBadges.map(b => b.title).join(', ')}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </HanjiPage>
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
    return <div aria-hidden style={{ width: '100%', maxWidth: CARD_W, margin: '0 auto', aspectRatio: `${CARD_W} / ${CARD_H}` }} />;
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <DailyCard today={{ month: now.month, day: now.day, weekday }} point={calc.point} flipped={flipped} onFlip={flip}
        lucky={calc.lucky} bestHour={calc.bestHour} streak={streak.current} />
      <Link href="/saju/dogam" style={{ alignSelf: 'center', fontFamily: T.sans, fontSize: 13.5, color: INK.ink45, textDecoration: 'none' }}>
        {got > 0 ? `연속 ${streak.current}일 · 도감 ${got}/60 · 도감 보기 ›` : '하루 한 장, 60갑자 카드를 모아요 · 도감 보기 ›'}
      </Link>
    </div>
  );
}

/** 결과 화면·흐름 탭에 놓는 작은 입구 — 왼쪽 작은 그림은 덮여 있는 오늘 카드 */
export function DogamEntry({ compact = false }: { compact?: boolean }) {
  const [state, setState] = useState<{ drawn: boolean; streak: number; got: number } | null>(null);
  useEffect(() => {
    const s = loadDogam();
    const k = todayIso();
    setState({ drawn: !!s.draws[k], streak: streakOf(s, k).current, got: collectionOf(s).got.size });
  }, []);
  return (
    <Link href="/saju/dogam" style={{ display: 'flex', alignItems: 'center', gap: 14, textDecoration: 'none', minHeight: compact ? 54 : 64,
      padding: compact ? '10px 14px' : '12px 18px', borderRadius: 2, boxSizing: 'border-box',
      border: `1px solid ${INK.cardLine}`, background: INK.bgRaise }}>
      {/* saju-ui: 그림 — 덮여 있는 카드 (게임 카드) */}
      <span aria-hidden style={{ width: 34, height: 48, flex: '0 0 auto', borderRadius: 2, display: 'grid', placeItems: 'center',
        background: T.night, boxShadow: `inset 0 0 0 2px ${T.night}, inset 0 0 0 3px rgba(184,151,90,0.5)`, fontFamily: T.brush, fontSize: 22, lineHeight: 1, color: T.onNight }}>命</span>
      <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
        <span style={{ fontFamily: T.serif, fontSize: 16, fontWeight: 600, color: INK.ink }}>
          {state?.drawn ? '오늘의 운 카드 다시 보기' : '오늘의 운 카드 뒤집기'}
        </span>
        <span style={{ fontFamily: T.sans, fontSize: 13.5, color: INK.ink45 }}>
          {state && state.got > 0 ? `연속 ${state.streak}일 · 도감 ${state.got}/60` : '하루 한 장, 60갑자 카드를 모아 보세요'}
        </span>
      </span>
      <span aria-hidden style={{ marginLeft: 'auto', color: INK.ink45, fontSize: 18 }}>›</span>
    </Link>
  );
}
