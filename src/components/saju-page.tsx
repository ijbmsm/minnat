"use client";

import { LOVE_STATUSES, LOVE_STATUS_LABEL, loveLabel, loveStatusFromKey, type LoveStatus } from '@/lib/saju/features/love-status';
import { useState, useEffect, useCallback, createContext, useContext, useMemo, Fragment, useRef } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { buildSeolgiIndex, type SeolgiIndex, type SeolgiRow } from "@/lib/saju/seolgi-loader";
import { computeFourPillars, fromKST, type FourPillars, type Pillar } from "@/lib/saju/engine";
import { STEM_DATA, BRANCH_DATA, ELEMENT_COLOR } from "@/lib/saju/constants";
import { getSipshin, getBranchSipshin } from "@/lib/saju/sipshin";
import { DAY_MASTER_PROFILE, ELEMENT_COMMENT } from "@/lib/saju/interpret";
import type { Element, Stem, Branch, Sipshin } from "@/lib/saju/constants";
import type { ReadingSection, ReadingResponse } from "@/app/api/saju/reading/route";
import { lunarToSolar } from "@/lib/saju/lunar";
import { findRoots, JIJANGGAN, type AdvancedAnalysis } from "@/lib/saju/advanced";
import { analyzeChart, sinsalOf, seyunPillar } from "@/lib/saju/chart";
import { analyzeCompat, dayBranchRelation, RELATION_LABEL, type CompatAnalysis, type CompatRelation } from "@/lib/saju/compat";
import type { InviteCreateResponse } from "@/app/api/saju/compat/invite/route";
import { InviteShareActions } from "./saju-invite-share";
import { BirthDateInput } from "./saju-birth-input";
import { birthDigitsError, partsToDigits, type BirthParts } from "@/lib/saju/birth-date";
import { CompatPersonInput, CompatPlainPanel, CompatPair, GoldButton, COMPAT_PERSON_DEFAULTS, compatFormError, type CompatPersonForm, compatHourMinute } from "./saju-compat-ui";
import { EL_VAR } from "./saju-visual";
import { chartTraits } from "@/lib/saju/chart-traits";
import type { RoastGroup } from "@/lib/saju/roast";
import { FlowTab, ImportantDayCard } from "./saju-flow";
import { rememberMyChart, TodayLuckCard } from "./saju-dogam";
import { loadRemembered, rememberBirth, forgetBirth, rememberedLabel, type RememberedBirth } from "@/lib/saju/remember";
import { yearFlow as flowYears, flowInputFromChart, flowPeaks, dayPillarOf, dayFlow } from "@/lib/saju/flow";
import { DAY_TITLE, DAY_RELATION_REASON, roundShares } from "@/lib/saju/verdict";
import { NATAL_FEATURES, type ResultTab } from "@/lib/saju/features";
import { kstYear, kstDate } from "@/lib/saju/time";
import { SECTION_TITLES } from "@/lib/saju/sections";
import type { SajuHistoryItem } from "@/app/api/saju/history/route";
import type { SavedReading } from "@/app/api/saju/readings/[id]/route";
import { track } from "@/lib/analytics";
import { splitParagraphs } from "@/lib/paragraphs";
import { closingTodos, splitReadingBody } from "@/lib/saju/reading-body";
import { isOldVoice } from "@/lib/saju/voice";
import { findTerms, segment } from "@/lib/glossary";
import { unsungByDayStem, UNSUNG_PLAIN } from "@/lib/saju/unsung";
import { josa } from "@/lib/saju/compat-plain";
import { sajuTerm, sajuTermMatcher } from "@/lib/saju/plain-terms";
import { GatedSections, LegacyNote, LimitOffer } from "./saju-paywall";
import { canPrefill } from "@/lib/saju/prefill";
import { FREE_LABELS, PRODUCTS, PRODUCT_FOR, isGated, priceTag, readingPrice, won } from "@/lib/saju/paywall/catalog";
import { INK } from "@/lib/saju-ink";
import { HanjiCtx, HanjiPanel } from "@/components/saju-hanji-panel";
import { SIJIN, sijinIndex, SijinChart } from "@/components/saju-sijin";
import {
  HANJI, HANJI_PAPER, HANJI_NUMERAL, SUMUK, HANJI_BOX, HANJI_FRAME, HanjiPrice, tintedAnimal, buildHanjiData, hanjiButton, hanjiVisual, hanjiSpot,
  HANJI_VARS, HANJI_TAB_CSS, HANJI_TYPE, HANJI_TITLE_SIZE, HANJI_EL,
  HanjiLead, HanjiRows, HanjiTable, hanjiCell, HanjiMeter, HanjiTag, hanjiFold, HanjiNote, hanjiField, hanjiFieldLabel, hanjiChoice, hanjiSheet,
  HanjiDivider, HanjiCover, HanjiSection, HanjiChapter, HanjiPillars, HanjiIljuAnimal, HanjiStock, HanjiRoast, HanjiRemedy, HanjiAction, HanjiTodos, HanjiWaiting,
  type HanjiData,
} from "@/components/saju-hanji";
import { kakaoEnabled, shareToKakao } from "@/lib/kakao";
import { SITE_URL } from "@/lib/seo";
import { iljuCardPath, iljuStoryPath, parseIlju } from "@/lib/saju/ilju";
import { canShareImageFile, shareImage } from "@/lib/share-image";
import { ReadingShareSheet } from "./saju-reading-share";
import { sectionsVersion } from "@/lib/saju/reading-share";
import type { RichData } from "./saju-rich";
import { yearFlow, SIPSHIN_PLAIN as SIPSHIN_PLAIN_TAB, SINSAL_PLAIN, uniqueSinsal, relationSinsal } from "@/lib/saju/plain-flow";
import type { LuckyCard } from "@/lib/saju/lucky";
import { GROUP_ME_KEY } from "@/lib/saju/group";
import { wrappedCode, wrappedOf, wrappedPagePath, WRAPPED_MINE_KEY } from "@/lib/saju/wrapped";

// CSS 변수로 폰트 참조 (layout.tsx에서 next/font/google로 로드)
const SERIF = 'var(--font-noto-serif-kr), "Apple SD Gothic Neo", serif';
const SANS  = 'var(--font-sans), "Apple SD Gothic Neo", sans-serif';

// ── 천간/지지 데이터 ──
const CHEONGAN_DATA: Record<string, { han: string; oh: string; yy: string; img: string }> = {
  갑: { han: '甲', oh: '목', yy: '양', img: '큰 나무·기둥' },
  을: { han: '乙', oh: '목', yy: '음', img: '풀·덩굴' },
  병: { han: '丙', oh: '화', yy: '양', img: '태양' },
  정: { han: '丁', oh: '화', yy: '음', img: '등불·촛불' },
  무: { han: '戊', oh: '토', yy: '양', img: '큰 산·제방' },
  기: { han: '己', oh: '토', yy: '음', img: '논밭·평지' },
  경: { han: '庚', oh: '금', yy: '양', img: '원석·도끼' },
  신: { han: '辛', oh: '금', yy: '음', img: '보석·칼' },
  임: { han: '壬', oh: '수', yy: '양', img: '큰 강·바다' },
  계: { han: '癸', oh: '수', yy: '음', img: '이슬·빗물' },
};

const JIJI_DATA: Record<string, { han: string; oh: string; animal: string }> = {
  자: { han: '子', oh: '수', animal: '쥐' }, 축: { han: '丑', oh: '토', animal: '소' },
  인: { han: '寅', oh: '목', animal: '호랑이' }, 묘: { han: '卯', oh: '목', animal: '토끼' },
  진: { han: '辰', oh: '토', animal: '용' }, 사: { han: '巳', oh: '화', animal: '뱀' },
  오: { han: '午', oh: '화', animal: '말' }, 미: { han: '未', oh: '토', animal: '양' },
  신: { han: '申', oh: '금', animal: '원숭이' }, 유: { han: '酉', oh: '금', animal: '닭' },
  술: { han: '戌', oh: '토', animal: '개' }, 해: { han: '亥', oh: '수', animal: '돼지' },
};

// ── 용어 사전 ──
// 2026-12-23 기준(docs/saju-style.md §2): 사전은 lib/saju/plain-terms 하나. 여기선 그 뜻을 그대로 꺼내 쓰고,
// 원국·만세력 칸을 눌렀을 때만 보이는 "더 알아보기" 블록만 따로 둔다. 예전 GLOSS·SIPSIN_GLOSS 의 "~함" 말투는 걷어 냈다.
const GLOSS_KEYS: Record<string, { term: string; sub: string }> = {
  격국: { term: '격국', sub: '格局' },
  용신: { term: '용신', sub: '用神' },
  '용신 / 기신': { term: '용신', sub: '用神 / 忌神' },
  기신: { term: '기신', sub: '忌神' },
  신강약: { term: '신강약', sub: '身强弱' },
  지장간: { term: '지장간', sub: '支藏干' },
  통근: { term: '통근', sub: '通根' },
  운성: { term: '운성', sub: '十二運星 · 일간 기준' },
  사령신: { term: '사령신', sub: '司令神' },
  오행: { term: '오행', sub: '五行' },
  세운: { term: '대운', sub: '歲運' },
  대운: { term: '대운', sub: '大運' },
  천간: { term: '천간', sub: '天干' },
  합충: { term: '합충', sub: '合沖' },
  공망: { term: '공망', sub: '空亡' },
  지지: { term: '지지', sub: '地支' },
};
const GLOSS_BODY_OVERRIDE: Record<string, string> = {
  '용신 / 기신': '용신은 사주의 균형을 잡아 주는 기운이에요. 기신은 반대로 그 균형을 더 흔드는 쪽이에요. 용신이 들어오는 때는 일이 잘 풀리고, 기신이 센 때는 무리하지 않는 게 좋아요.',
  세운: '해마다 바뀌는 흐름이에요. 그해의 글자가 내 사주와 어떻게 만나는지로 한 해 분위기를 읽어요.',
};
const GLOSS: Record<string, { sub: string; body: string }> = Object.fromEntries(
  Object.entries(GLOSS_KEYS).map(([k, v]) => [k, { sub: v.sub, body: GLOSS_BODY_OVERRIDE[k] ?? sajuTerm(v.term)?.short ?? '' }]),
);

// 클릭 시 추가 블록 (격국·용신기신·신강약)
const GLOSS_EXTRA: Record<string, Array<{ label: string; text: string }>> = {
  격국: [
    { label: '어떻게 정하나', text: '태어난 달의 아랫글자(월지)가 나(일간)에게 어떤 관계(십신)인지를 보고 정해요.' },
    { label: '어떤 종류가 있나', text: '기본은 여덟 가지예요(식신격·상관격·편재격·정재격·편관격·정관격·편인격·정인격). 여기에 내 힘이 아주 센 건록격·양인격이 더해져요.' },
  ],
  '용신 / 기신': [
    { label: '어떻게 찾나', text: '내 힘이 센 사주(신강)는 힘을 덜어 주는 쪽이, 약한 사주(신약)는 힘을 보태 주는 쪽이 용신이 돼요.' },
    { label: '오행별로 보면', text: '나무가 용신이면 배우고 넓히는 일, 불이면 말하고 드러내는 일, 흙이면 자리 잡고 중재하는 일, 쇠면 정리하고 끊는 일, 물이면 생각하고 공부하는 일이 도움이 돼요.' },
  ],
  신강약: [
    { label: '신강 (身强)', text: '나를 돕는 기운이 많은 상태예요. 밀어붙이는 힘이 좋은 대신 혼자 정해 버리기 쉬워요.' },
    { label: '신약 (身弱)', text: '나를 돕는 기운이 적은 상태예요. 주변 영향을 많이 받아서 곁에 기댈 사람·환경이 중요해요.' },
    { label: '중화 (中和)', text: '힘이 한쪽으로 쏠리지 않은 상태예요. 상황에 맞춰 유연하게 움직이기 쉬워요.' },
  ],
};

/** 십신·일간 뜻 — plain-terms 와 같은 문장 */
const SIPSIN_GLOSS: Record<string, string> = Object.fromEntries(
  ['비견', '겁재', '식신', '상관', '편재', '정재', '편관', '정관', '편인', '정인', '일간'].map(k => [k, sajuTerm(k)?.short ?? '']),
);

/** 기둥 자리 뜻 — plain-terms 의 연주·월주·일주·시주 */
const ROLE_GLOSS: Record<string, string> = {
  년주: sajuTerm('연주')?.short ?? '',
  월주: sajuTerm('월주')?.short ?? '',
  일주: sajuTerm('일주')?.short ?? '',
  시주: sajuTerm('시주')?.short ?? '',
};

// ── DetailPayload 타입 ──
interface DetailPayload {
  head: string;
  han: string | null;
  oh: string | null;
  chips: string[];
  blocks: Array<{ label: string; text: string }>;
}

// ── Context ──
export const SajuUICtx = createContext<{ m: boolean; openDetail: (p: DetailPayload) => void }>({
  m: false, openDetail: () => {},
});

// ── 반응형 훅 ──
function useIsMobile(bp = 768) {
  const [m, setM] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(`(max-width:${bp - 1}px)`);
    const h = () => setM(mq.matches); h();
    mq.addEventListener('change', h);
    return () => mq.removeEventListener('change', h);
  }, [bp]);
  return m;
}

// ── Term ──
function Term({ termKey, children, onOpen }: {
  termKey: string;
  children: React.ReactNode;
  onOpen: (p: DetailPayload) => void;
}) {
  function buildTermPayload(key: string): DetailPayload {
    const g = GLOSS[key];
    const extra = GLOSS_EXTRA[key] ?? [];
    if (g) {
      return { head: key, han: g.sub || null, oh: null, chips: g.sub ? [g.sub] : [], blocks: [{ label: '개념', text: g.body }, ...extra] };
    }
    const ss = SIPSIN_GLOSS[key];
    if (ss) {
      return { head: key, han: null, oh: null, chips: [], blocks: [{ label: key, text: ss }] };
    }
    return { head: key, han: null, oh: null, chips: [], blocks: [{ label: key, text: '' }] };
  }
  return (
    <span
      onClick={e => { e.stopPropagation(); onOpen(buildTermPayload(termKey)); }}
      style={{ cursor: 'pointer', borderBottom: `1px dotted ${INK.ink28}` }}
    >
      {children}
    </span>
  );
}

// ── 풀이 글 속 어려운 말 — 밑줄 치고, 누르면 쉬운 뜻 (UX 기준 원칙 3) ──
function plainTermPayload(term: string): DetailPayload {
  // 전문가용 풀이(GLOSS)는 일부러 붙이지 않는다 — 여기선 쉬운 말 한두 문장만
  const t = sajuTerm(term);
  return { head: term, han: t?.han ?? null, oh: null, chips: [], blocks: [{ label: '쉽게 말하면', text: t?.short ?? '' }] };
}

/** text 안의 명리 용어를 누를 수 있는 밑줄로. used 는 한 섹션에서 처음 나온 곳만 밑줄 치려고 넘긴다. */
function PlainTermText({ text, used }: { text: string; used: Set<string> }) {
  const { openDetail } = useContext(SajuUICtx);
  const segs = segment(text, sajuTermMatcher(), used);
  return (
    <>
      {segs.map((sg, i) => sg.term
        ? (
          <button key={i} type="button" aria-haspopup="dialog" aria-label={`${sg.text} 뜻 보기`}
            onClick={e => { e.stopPropagation(); openDetail(plainTermPayload(sg.term!)); }}
            style={{
              display: 'inline', font: 'inherit', color: 'inherit', background: 'none', border: 'none',
              padding: 0, margin: 0, cursor: 'pointer', lineHeight: 'inherit', letterSpacing: 'inherit',
              textDecorationLine: 'underline', textDecorationStyle: 'dotted', textDecorationThickness: 1.5,
              textUnderlineOffset: 4, textDecorationColor: 'color-mix(in srgb, currentColor 60%, transparent)',
            }}>
            {sg.text}
          </button>
        )
        : <Fragment key={i}>{sg.text}</Fragment>)}
    </>
  );
}

function PlainTermHint({ texts }: { texts: string[] }) {
  const m = sajuTermMatcher();
  if (!texts.some(t => findTerms(t, m).length > 0)) return null;
  return <HanjiNote>점선 밑줄이 있는 말은 눌러 보면 쉬운 뜻이 나와요.</HanjiNote>;
}

/**
 * 아래에서 올라오는 한지 종이 — 뜻 풀이 창·공유 창·친구 궁합 창이 같이 쓰는 틀 (docs/saju-hanji-spec.md §3 hanjiSheet).
 * 결과 화면 바깥(SajuPage)에서도 뜨므로 안쪽에 한지 색 변수와 HanjiCtx 를 다시 건다.
 */
function HanjiSheetFrame({ label, title, onClose, maxWidth = 480, children }: {
  label: string; title?: React.ReactNode; onClose: () => void; maxWidth?: number; children: React.ReactNode;
}) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}
      style={{ position: 'fixed', inset: 0, zIndex: 200, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', background: 'rgba(20,17,14,0.6)' }}>
      <motion.div role="dialog" aria-modal="true" aria-label={label}
        initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} transition={{ duration: 0.22 }}
        onClick={e => e.stopPropagation()}
        style={{ ...hanjiSheet(), width: '100%', maxWidth, boxSizing: 'border-box', maxHeight: '90dvh', overflowY: 'auto', padding: '6px 22px 30px' }}>
        <HanjiCtx.Provider value={true}>
          <div data-theme="light" style={HANJI_VARS}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 52 }}>
              {title ? <p style={{ ...HANJI_TYPE.head, margin: 0 }}>{title}</p> : <span />}
              <button type="button" onClick={onClose} style={{ ...hanjiFold(), flex: 'none', padding: '0 0 0 12px' }}>닫기</button>
            </div>
            {children}
          </div>
        </HanjiCtx.Provider>
      </motion.div>
    </motion.div>
  );
}

// ── DetailSheet — 글자·용어를 눌렀을 때 뜻 풀이 ──
function DetailSheet({ data, onClose }: { data: DetailPayload | null; onClose: () => void }) {
  return (
    <AnimatePresence>
      {data && (
        <HanjiSheetFrame label={`${data.head} 뜻 풀이`} onClose={onClose} maxWidth={HANJI.pageMax}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 14, flexWrap: 'wrap' }}>
            {/* 여덟 글자는 오행 색, 용어는 먹색. 글자 하나·둘은 그림처럼 크게 */}
            <span style={{ fontFamily: HANJI.serif, fontSize: data.head.length > 2 ? 30 : 60, fontWeight: 700, lineHeight: 1.1, wordBreak: 'keep-all',
              color: data.oh && data.oh in HANJI_EL ? HANJI_EL[data.oh as Element].ink : HANJI.ink }}>{data.head}</span>
            {data.han && <span style={{ fontFamily: HANJI.serif, fontSize: 26, lineHeight: 1.1, color: HANJI.ink3 }}>{data.han}</span>}
          </div>
          {data.chips.length > 0 && <p style={{ ...HANJI_TYPE.desc, margin: '12px 0 0' }}>{data.chips.join(' · ')}</p>}
          <div style={{ marginTop: 6 }}>
            {data.blocks.filter(b => b.text).map((b, i) => (
              <div key={i} style={{ marginTop: 20 }}>
                <p style={{ ...HANJI_TYPE.sub, margin: 0, fontWeight: 700, color: HANJI.ink2 }}>{b.label}</p>
                <p style={{ ...HANJI_TYPE.body, margin: '6px 0 0' }}>{b.text}</p>
              </div>
            ))}
          </div>
        </HanjiSheetFrame>
      )}
    </AnimatePresence>
  );
}

// ── 출생지 데이터 ──
const DOMESTIC_CITIES: { label: string; lon: number }[] = [
  { label: '서울',     lon: 127.0 }, { label: '부산',   lon: 129.1 },
  { label: '인천',     lon: 126.7 }, { label: '대구',   lon: 128.6 },
  { label: '대전',     lon: 127.4 }, { label: '광주',   lon: 126.9 },
  { label: '울산',     lon: 129.3 }, { label: '수원',   lon: 127.0 },
  { label: '창원',     lon: 128.7 }, { label: '고양',   lon: 126.8 },
  { label: '성남',     lon: 127.1 }, { label: '청주',   lon: 127.5 },
  { label: '전주',     lon: 127.1 }, { label: '안산',   lon: 126.8 },
  { label: '안양',     lon: 126.9 }, { label: '천안',   lon: 127.2 },
  { label: '포항',     lon: 129.4 }, { label: '원주',   lon: 127.9 },
  { label: '춘천',     lon: 127.7 }, { label: '강릉',   lon: 128.9 },
  { label: '목포',     lon: 126.4 }, { label: '여수',   lon: 127.7 },
  { label: '순천',     lon: 127.5 }, { label: '경주',   lon: 129.2 },
  { label: '제주',     lon: 126.5 }, { label: '서귀포', lon: 126.6 },
  { label: '구미',     lon: 128.3 }, { label: '진주',   lon: 128.1 },
  { label: '거제',     lon: 128.6 }, { label: '통영',   lon: 128.4 },
  { label: '속초',     lon: 128.6 }, { label: '의정부', lon: 127.0 },
];

const OVERSEAS_CITIES: { label: string; lon: number }[] = [
  { label: '도쿄',       lon: 139.7 }, { label: '오사카',   lon: 135.5 },
  { label: '베이징',     lon: 116.4 }, { label: '상하이',   lon: 121.5 },
  { label: '홍콩',       lon: 114.2 }, { label: '싱가포르', lon: 103.8 },
  { label: '방콕',       lon: 100.5 }, { label: '하노이',   lon: 105.8 },
  { label: '시드니',     lon: 151.2 }, { label: '멜버른',   lon: 144.9 },
  { label: 'LA',         lon: -118.2 }, { label: 'NY',      lon: -74.0 },
  { label: '시카고',     lon: -87.6 }, { label: '시애틀',  lon: -122.3 },
  { label: '밴쿠버',     lon: -123.1 }, { label: '토론토',  lon: -79.4 },
  { label: '런던',       lon: -0.1  }, { label: '파리',    lon: 2.3   },
  { label: '프랑크푸르트', lon: 8.7  }, { label: '두바이',  lon: 55.3  },
];

// ── seolgi.json 로더 ──
let seolgiCache: SeolgiIndex | null = null;
async function loadSeolgi(): Promise<SeolgiIndex> {
  if (seolgiCache) return seolgiCache;
  const res = await fetch("/seolgi.json");
  const rows: SeolgiRow[] = await res.json();
  seolgiCache = buildSeolgiIndex(rows);
  return seolgiCache;
}

// ── 타입 ──
interface BirthParams {
  year: number; month: number; day: number;
  hour: number | null; minute: number;
  sex: 'male' | 'female';
  longitudeE: number;
  dayBoundaryRule: 'midnight' | 'zi_hour';
  applyHapHwa: boolean;
  name?: string;
  concern?: string;
  /** 연애운의 지금 상황 (features/love-status.ts) */
  loveStatus?: LoveStatus;
}

interface SajuUIResult {
  pillars:   FourPillars;
  dayMaster: {
    stem: Stem; hanja: string; element: Element; image: string;
    profile: typeof DAY_MASTER_PROFILE[keyof typeof DAY_MASTER_PROFILE];
  };
  elements: { el: Element; count: number; color: string; comment: string | null }[];
  sipshinMap: Record<string, string | null>;
  /** null = 공개 공유 뷰 (출생정보 없이 chart 스냅샷만으로 렌더) */
  birth: BirthParams | null;
  advanced: AdvancedAnalysis;
}

// ── buildUIResult ──
function buildUIResult(fp: FourPillars, birth: BirthParams | null): SajuUIResult {
  const dm = fp.day.stem;
  const dmData = STEM_DATA[dm];

  // 공통 엔진 — 서버 팩트시트와 같은 함수로 원국을 분석한다 (오행 개수·절입일·격국/용신)
  const chart = analyzeChart(fp, { applyHapHwa: birth?.applyHapHwa ?? false });
  const elemCount = chart.elements;
  const total = chart.elementTotal;

  const elements = (['목','화','토','금','수'] as Element[]).map(el => {
    const count = elemCount[el];
    const ratio = count / total;
    let comment: string | null = null;
    if (ratio >= 0.5)  comment = ELEMENT_COMMENT[el].excess;
    else if (count===0) comment = ELEMENT_COMMENT[el].lack;
    return { el, count, color: ELEMENT_COLOR[el], comment };
  });

  const sipshinMap: Record<string, string | null> = {
    yearStem:    getSipshin(dm, fp.year.stem),
    yearBranch:  getBranchSipshin(dm, fp.year.branch),
    monthStem:   getSipshin(dm, fp.month.stem),
    monthBranch: getBranchSipshin(dm, fp.month.branch),
    dayStem:     '본인',
    dayBranch:   getBranchSipshin(dm, fp.day.branch),
    hourStem:    fp.hour ? getSipshin(dm, fp.hour.stem)      : null,
    hourBranch:  fp.hour ? getBranchSipshin(dm, fp.hour.branch) : null,
  };

  const advanced = chart.advanced;

  return {
    pillars: fp,
    dayMaster: { stem: dm, hanja: dmData.hanja, element: dmData.element, image: dmData.image, profile: DAY_MASTER_PROFILE[dm] },
    elements,
    sipshinMap,
    birth,
    advanced,
  };
}

// 12운성은 lib/saju/unsung (일간 기준) 하나로 센다.

// ── 공망 ──
function getGongmang(dayGz: number): Branch[] {
  const g = Math.floor(dayGz / 10);
  const pairs: Branch[][] = [['술','해'],['신','유'],['오','미'],['진','사'],['인','묘'],['자','축']];
  return pairs[g % 6];
}

// 신살·세운 간지는 공통 엔진(chart.ts)의 sinsalOf·seyunPillar 를 쓴다 — AI 풀이가 보는 목록과 같다.

// ── POS_LABEL ──
const POS_LABEL = { jeongi: '정기', junggi: '중기', yeogi: '여기' } as const;

// ── 타입 탭 ──
type ReadingType = 'full' | 'today' | 'love' | 'career';

// ── AI 해석 컴포넌트 ──
function ReadingTab({ birth, initialType = 'full', cachedSections, cachedOldVoice = false, onReadingId, onShare, onShareReading, onSections, hanji, actionsSlot, onNeedLogin }: {
  /** 서버가 로그인을 요구했을 때 (로그인 없는 오늘의 사주를 오늘 이미 한 번 봤다) — 화면이 로그인 안내로 바꾼다 */
  onNeedLogin?: (used: boolean) => void;
  /** 풀이 끝 버튼 줄(다 읽었어요)을 그릴 자리. 주면 그 자리에 그린다 — 풀이 아래에 계산 편이 이어지는 화면에서 맨 끝으로 보내려고. 안 주면 풀이 바로 아래 */
  actionsSlot?: HTMLElement | null;
  birth: BirthParams | null;
  initialType?: ReadingType;
  cachedSections?: ReadingSection[] | null;
  /** 저장된 풀이가 예전 말투(용어 많은 버전)로 쓰였는지 */
  cachedOldVoice?: boolean;
  onReadingId?: (id: string) => void;
  onShare?: () => void;
  /** 저장된 풀이가 있을 때 — 풀이 자체(링크·카드·PDF) 공유 시트를 연다 */
  onShareReading?: () => void;
  /** 풀이가 바뀔 때마다 — 표지가 총평 제목을 보여 준다 */
  onSections?: (sections: ReadingSection[]) => void;
  /** 한지 계산값 — 편마다 붙는 그림(오행 원·책력·대운 두루마리)과 처방 칸이 여기서 나온다 */
  hanji: HanjiData;
}) {
  const [reading, setReading] = useState<ReadingResponse | null>(
    cachedSections ? { cacheKey: '', cached: true, sections: cachedSections, tier: 'free', cautions: [] } : null
  );
  useEffect(() => { if (reading) onSections?.(reading.sections); }, [reading]); // eslint-disable-line react-hooks/exhaustive-deps
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [creditZero, setCreditZero] = useState<{ earn: { key: string; text: string }[] } | null>(null);
  // 하루 새 풀이 상한(429) — 오류가 아니라 안내다. 빨간 글씨·"다시 시도" 를 붙이지 않는다
  const [limitNote, setLimitNote] = useState<string | null>(null);
  const [slow, setSlow] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!loading) { setSlow(false); setElapsed(0); return; }
    // 종합 풀이는 2.4.0 부터 글이 길어 1분 남짓 걸린다
    const t = setTimeout(() => setSlow(true), initialType === 'full' ? 100_000 : 40_000);
    const iv = setInterval(() => setElapsed(e => e + 0.5), 500);
    return () => { clearTimeout(t); clearInterval(iv); };
  }, [loading, initialType]);
  // 실제 진행률은 모른다 — 보통 걸리는 시간(종합 ~70초, 나머지 ~35초)에 맞춰 90%까지 차오르다 멈춘다
  const progress = Math.min(92, Math.round((1 - Math.exp(-elapsed / (initialType === 'full' ? 32 : 16))) * 100));

  // 아까 시작한 풀이를 이어서 기다리는 중인지 (새로고침·재진입 뒤) — 로딩 문구만 다르다
  const [resumed, setResumed] = useState(false);

  // 유료 전환 전에 받아 둔 풀이를 두고 "새로 받기" 를 골랐는지 — 그 뒤의 요청(이어 기다리기 포함)에 계속 붙는다
  const freshRef = useRef(false);

  const payloadOf = (b: BirthParams) => ({
    ...(freshRef.current ? { fresh: true } : {}),
    year: b.year, month: b.month, day: b.day,
    hour: b.hour, minute: b.minute, sex: b.sex, longitudeE: b.longitudeE,
    dayBoundaryRule: b.dayBoundaryRule, applyHapHwa: b.applyHapHwa,
    name: b.name, concern: b.concern, tier: 'free', type: initialType,
    ...(initialType === 'love' && b.loveStatus ? { loveStatus: b.loveStatus } : {}),
  });

  const show = (data: ReadingResponse) => {
    setReading(data);
    track('saju_reading_view', { type: initialType, cached: data.cached });
    if (data.readingId) onReadingId?.(data.readingId);
  };

  /**
   * 서버가 저장할 때까지 몇 초마다 확인한다. 새로 쓰지도, 크레딧을 쓰지도 않는다.
   * before: 다시 풀이받기처럼 예전 글이 이미 있으면 그 첫 문단 — 바뀔 때까지 기다린다.
   * 서버가 "쓰는 중 아님" 을 두 번 연속 말하면(실패로 끝남) 그만 기다린다.
   */
  const waitSaved = async (payload: object, since: string, before?: string): Promise<{ data: ReadingResponse; tries: number } | null> => {
    let idle = 0;
    for (let i = 0; i < 40; i++) {
      await new Promise(r => setTimeout(r, 4000));
      try {
        const p = await fetch('/api/saju/reading', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...payload, peek: true, since }),
        });
        if (p.status === 200) {
          const data = await p.json() as ReadingResponse;
          if (before && data.sections[0]?.body === before) continue;
          return { data, tries: i + 1 };
        }
        if (p.status === 202) {
          const j = await p.json().catch(() => ({})) as { generating?: boolean };
          if (j.generating === false) { if (++idle >= 2) return null; } else idle = 0;
        }
      } catch { /* 연결이 아직 불안정 — 다음 확인으로 */ }
    }
    return null;
  };

  // quiet: 덜 쓰인 편(pending)을 기다리며 다시 받을 때 — 로딩 화면으로 바꾸지 않고 보던 글을 그대로 둔다
  const load = useCallback(async (refresh = false, quiet = false) => {
    if (!birth) { setErr('친구가 공유한 풀이예요. 내 사주를 보려면 아래에 생일을 넣어 주세요.'); return; }
    if (!quiet) { setLoading(true); setErr(null); setLimitNote(null); setResumed(false); }
    const payload = payloadOf(birth);
    const since = new Date().toISOString();
    const before = reading?.sections[0]?.body;
    try {
      let res: Response;
      try {
        res = await fetch('/api/saju/reading', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...payload, refresh }),
        });
      } catch (netErr) {
        // 휴대폰·앱 안 브라우저는 30초 넘게 기다리는 요청을 끊기도 한다 (화면엔 "Failed to fetch").
        // 서버는 끝까지 써서 저장하므로, 새로 쓰지 않고 저장된 결과를 기다려 이어서 보여 준다.
        const got = await waitSaved(payload, since, refresh ? before : undefined);
        if (!got) throw netErr;
        track('saju_reading_resume', { type: initialType, tries: got.tries });
        show(got.data);
        return;
      }
      if (res.status === 409) {
        // 같은 풀이를 이미 쓰고 있다 (새로고침·재진입 뒤 다시 누름) — 두 번 쓰지 않고 그 결과를 기다린다
        setResumed(true);
        const got = await waitSaved(payload, since, before);
        if (!got) throw new Error('풀이가 아직 끝나지 않았어요. 잠시 뒤 다시 시도를 눌러 주세요.');
        track('saju_reading_resume', { type: initialType, tries: got.tries, via: 'busy' });
        show(got.data);
        return;
      }
      if (!res.ok) {
        const j = await res.json().catch(() => ({})) as { error?: string; message?: string; reason?: string; earn?: { key: string; text: string }[] };
        if (res.status === 401 && onNeedLogin) { onNeedLogin(j.reason === 'anon_used'); return; }
        if (res.status === 402) {
          track('saju_credit_zero', { type: initialType });
          setCreditZero({ earn: j.earn ?? [] });
          return;
        }
        if (res.status === 429 && j.error === 'daily_limit') {
          setLimitNote(j.message ?? '오늘은 새 풀이를 많이 보셨어요. 내일 다시 열려요.');
          return;
        }
        throw new Error(j.message ?? j.error ?? `HTTP ${res.status}`);
      }
      show(await res.json() as ReadingResponse);
    } catch (e) {
      // 브라우저 원문 오류("Failed to fetch", "Load failed")는 사람 말로 바꾼다
      const msg = e instanceof Error ? e.message : '';
      setErr(e instanceof TypeError || /fetch|network|load failed/i.test(msg)
        ? '연결이 잠깐 끊겼어요. 다시 시도를 누르면 이어서 받아 올게요.'
        : (msg || '알 수 없는 오류'));
    } finally { setLoading(false); setResumed(false); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reading]);

  useEffect(() => {
    if (!birth) return;
    if (!cachedSections) { load(); return; }
    // 저장된 풀이로 들어왔는데 "다시 풀이받기" 를 쓰는 중일 수 있다 (쓰다가 새로고침).
    // 쓰는 중이면 로딩을 이어서 보여 주고 새 글이 저장되면 바꿔 넣는다.
    let cancelled = false;
    (async () => {
      const payload = payloadOf(birth);
      const since = new Date().toISOString();
      try {
        const p = await fetch('/api/saju/reading', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...payload, peek: true, since }),
        });
        if (p.status !== 202) return;
        const j = await p.json().catch(() => ({})) as { generating?: boolean };
        if (!j.generating || cancelled) return;
        setLoading(true); setResumed(true);
        const got = await waitSaved(payload, since, cachedSections[0]?.body);
        if (got && !cancelled) {
          track('saju_reading_resume', { type: initialType, tries: got.tries, via: 'reenter' });
          show(got.data);
        }
      } catch { /* 저장된 풀이를 그대로 보여 준다 */ }
      finally { if (!cancelled) { setLoading(false); setResumed(false); } }
    })();
    return () => { cancelled = true; };
  }, []); // eslint-disable-line

  const termTexts = (secs: ReadingSection[]) => secs.map(x => {
    const r = splitRemedy(x.body);
    const parts = splitReadingBody(r.text, { hasRemedy: !!r.remedy, shape: x.shape });
    return [...parts.lead, parts.action ?? ''].join('\n');
  });

  return (
    <div>
      {loading && (
        <HanjiWaiting title={resumed ? '아까 시작한 풀이를 마저 쓰고 있어요' : '풀이를 쓰고 있어요'}
          lines={['여덟 글자를 하나씩 읽고 있어요', '다섯 기운을 세고 있어요', `풀이 ${SECTION_TITLES[initialType].length}편을 적고 있어요`]}>
          <div role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}
            style={{ width: '100%', maxWidth: 260, height: 3, margin: '18px auto 0', background: HANJI.rule, overflow: 'hidden' }}>
            <div style={{ width: `${progress}%`, height: '100%', background: HANJI.ink, transition: 'width 0.5s linear' }} />
          </div>
          <HanjiNote style={{ marginTop: 12 }}>
            {slow ? '평소보다 오래 걸리고 있어요. 조금만 더 기다려 주세요.'
              : resumed ? '다시 누르지 않아도 돼요. 다 쓰면 여기에 바로 나와요.'
              : initialType === 'full' ? '자세히 쓰느라 1분 남짓 걸려요. 화면을 나갔다 와도 이어서 보여 드려요.'
              : '보통 30초쯤 걸려요. 화면을 나갔다 와도 이어서 보여 드려요.'}
          </HanjiNote>
        </HanjiWaiting>
      )}
      {creditZero && !loading && <CreditZeroPanel earn={creditZero.earn} />}
      {limitNote && !loading && isGated(initialType) && (
        // 파는 풀이의 미리보기 상한 — 살 길을 같이 둔다. 사면 상한과 상관없이 전부 쓴다
        <LimitOffer reading={initialType}
          person={birth ? { year: birth.year, month: birth.month, day: birth.day, hour: birth.hour, minute: birth.minute ?? 0, sex: birth.sex, longitudeE: birth.longitudeE, dayBoundaryRule: birth.dayBoundaryRule } : null}
          onPaid={() => { void load(); }} />
      )}
      {limitNote && !loading && !isGated(initialType) && (
        <p style={{ ...HANJI_TYPE.strong, margin: 0, padding: '24px 0', textAlign: 'center' }}>{limitNote}</p>
      )}
      {err && !loading && (
        <div style={{ textAlign: 'center', padding: '24px 0' }}>
          <p role="alert" style={{ ...HANJI_TYPE.desc, margin: '0 0 14px', color: HANJI.ink }}>{err}</p>
          <button type="button" onClick={() => load()} style={hanjiButton(false)}>다시 시도</button>
        </div>
      )}
      {reading && !loading && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          style={{ display: 'flex', flexDirection: 'column', gap: 12, width: '100%' }}>
          {cachedOldVoice && birth && reading.sections === cachedSections && (
            <div style={{ ...HANJI_BOX, display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'flex-start' }}>
              <p style={{ ...HANJI_TYPE.desc, margin: 0 }}>
                예전 말투로 쓴 풀이예요. 지금은 용어를 줄이고 더 쉽게 써 드려요.
              </p>
              <button type="button" onClick={() => { track('saju_voice_upgrade', { type: initialType }); load(); }} style={hanjiButton(false)}>
                새 말투로 다시 받기
              </button>
            </div>
          )}
          {reading.legacy && birth && (
            <LegacyNote onFresh={() => { track('saju_legacy_fresh', { type: initialType }); freshRef.current = true; void load(); }} />
          )}
          {reading.cautions.length > 0 && <HanjiNote>{reading.cautions.join(' · ')}</HanjiNote>}
          {initialType === 'today'
            ? <TodayCards sections={reading.sections} todayPillar={reading.todayPillar} streak={reading.credit?.streak} streakReward={reading.credit?.streakReward} />
            : <>
                {birth?.concern && <ConcernNote concern={birth.concern} />}
                <PlainTermHint texts={termTexts(reading.sections)} />
                {/* 서버가 잠가서 내려 준 편은 잠긴 줄로 그리고 결제 창을 붙인다. 결제가 확인되면 풀이를 다시 받는다.
                    공유 링크로 연 풀이(birth 없음)는 주인이 볼 수 있는 편만 내려온다 */}
                <GatedSections reading={initialType} enabled={!!birth}
                  // 기혼이면 연애운 두 편의 이름만 바꿔 그린다 (인연 → 배우자, 피할 유형 → 부딪히는 지점). 저장·잠금은 원래 이름으로 돈다
                  sections={initialType === 'love' && birth?.loveStatus === 'married' ? reading.sections.map(x => (x.label ? { ...x, label: loveLabel(x.label, 'married') } : x)) : reading.sections}
                  subject={birth ? [birth.year, birth.month, birth.day, birth.hour ?? 'x', birth.minute ?? 'x', birth.sex].join('-') : 'shared'}
                  person={birth ? { year: birth.year, month: birth.month, day: birth.day, hour: birth.hour, minute: birth.minute ?? 0, sex: birth.sex, longitudeE: birth.longitudeE, dayBoundaryRule: birth.dayBoundaryRule } : null}
                  onPaid={() => { void load(); }}
                  onPending={() => { void load(false, true); }}
                  renderOpen={(s: ReadingSection, i: number) => <HanjiSectionCard section={s} index={i} data={hanji} />} />
              </>}
          {birth && (() => {
            // 종합은 공유 버튼만 (2026-12-24 사용자 의견), 연애·직업은 편이 많으면 '처음으로' 를 붙인다
            const el = <ReadingActions showTop={initialType !== 'today' && initialType !== 'full' && reading.sections.length > 3}
              onShareReading={onShareReading} onShare={onShare} />;
            return actionsSlot === undefined ? el : actionsSlot ? createPortal(el, actionsSlot) : null;
          })()}
          {/* 공유받은 화면 — 이 풀이를 카드·PDF 로 간직 */}
          {!birth && onShareReading && (
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: 12 }}>
              <button type="button" onClick={onShareReading} style={hanjiButton(false)}>이 풀이 카드·PDF로 저장</button>
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
}

/**
 * 풀이 끝 버튼 줄 — 주 버튼 하나(공유·PDF). 긴 풀이에는 '처음으로' 를 보조 글자로 붙인다.
 * '다시 풀이받기' 는 뺐다 (2026-12-24 사용자 의견). 서버의 refresh 경로와 예전 말투 저장분의 "새 말투로 다시 받기" 는 남아 있다.
 */
export function ReadingActions({ showTop, onShareReading, onShare }: {
  showTop: boolean; onShareReading?: () => void; onShare?: () => void;
}) {
  const primary = onShareReading ? { label: '풀이 공유 · PDF 저장', on: onShareReading } : onShare ? { label: '카드 공유', on: onShare } : null;
  return (
    <HanjiSection style={{ paddingLeft: 0, paddingRight: 0, paddingBottom: 0 }}>
      <HanjiChapter mark="卷末" title="풀이를 다 읽었어요" />
      <p style={{ ...HANJI_TYPE.desc, margin: '12px 0 0' }}>사진이나 PDF로 저장해 두거나 친구에게 보낼 수 있어요.</p>
      {primary && (
        <button type="button" onClick={primary.on} style={{ ...hanjiButton(true), width: '100%', marginTop: 18 }}>{primary.label}</button>
      )}
      {showTop && (
        <div style={{ marginTop: 6 }}>
          <button type="button" onClick={() => document.getElementById('saju-sec-0')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            style={{ ...hanjiFold(), textDecoration: 'underline', textUnderlineOffset: 4 }}>처음으로</button>
        </div>
      )}
    </HanjiSection>
  );
}

// ── 풀이 본문 ──
// 사용자가 "지금 뭘 읽고 있는지" 를 모르는 게 가장 큰 불친절이었다.
// 번호 · 고정 라벨 · 후킹 제목을 분리해 스캔이 되게 하고, 위에 목차를 둔다.

/** "색: 검정 · 숫자: 1, 6 · 방향: 북쪽 · 오늘 할 것: …" 한 줄을 칩으로 떼어낸다. */
function splitRemedy(body: string): { text: string; remedy: string[] | null } {
  const lines = body.split('\n');
  const idx = lines.findIndex(l => /^\s*["']?색\s*:/.test(l));
  if (idx < 0) return { text: body, remedy: null };
  const remedy = lines[idx]
    .replace(/^\s*["']|["']\s*$/g, '')
    .split('·')
    .map(t => t.trim())
    .filter(Boolean);
  const text = lines.slice(0, idx).join('\n').trimEnd();
  return { text, remedy: remedy.length ? remedy : null };
}

/**
 * 풀이 한 편 — 새 디자인(한지). 번호 도장 · 제목 · 소품 · 그 편의 그림(계산값) · 본문 · 해볼 것 · 접힌 근거.
 * 처방은 따로 처방 칸(색·숫자·방향을 어떻게 쓰는지)으로 그린다.
 * data 가 없으면(점검 화면) 그림 없이 글만, 처방 칸의 색·숫자·방향은 lucky 로 받는다.
 */
function HanjiSectionCard({ section, index, data, lucky = null }: { section: ReadingSection; index: number; data: HanjiData | null; lucky?: LuckyCard | null }) {
  // 첫 편의 근거는 펼쳐 둔다. 펴지면 화살표가 위를 향한다 — 펴져도 ▾ 그대로라 열렸는지 알 수 없었다 (2026-12-24 사용자 비평 3차)
  const [whyOpen, setWhyOpen] = useState(index === 0);
  const { text, remedy: rawRemedy } = splitRemedy(section.body);
  const todo = rawRemedy?.find(t => /^오늘\s*할\s*것\s*[:：]/.test(t))?.replace(/^오늘\s*할\s*것\s*[:：]\s*/, '') ?? null;
  const { lead, why, action } = splitReadingBody(text, { hasRemedy: !!rawRemedy, shape: section.shape });
  const used = new Set<string>();
  const P: React.CSSProperties = { fontFamily: SANS, fontSize: 16.5, lineHeight: 1.85, color: HANJI.ink2, wordBreak: 'keep-all', overflowWrap: 'anywhere' };
  const paras = lead.map((para, k) => (
    <p key={k} style={{ ...P, margin: k === 0 ? 0 : '14px 0 0' }}><PlainTermText text={para} used={used} /></p>
  ));
  const whyFold = why.length > 0 && (
    // 근거는 반신반의하는 사람에게 가장 중요한 줄이다 — 첫 편은 펼쳐 두고, 접힌 줄도 본문색으로 보이게 (2026-12-24 사용자 비평: "작은 회색 글씨로 접혀 있다")
    <details style={{ marginTop: 14 }} open={whyOpen} onToggle={e => setWhyOpen((e.currentTarget as HTMLDetailsElement).open)}>
      <summary style={{ fontFamily: SANS, fontSize: 14.5, fontWeight: 600, color: HANJI.ink2, cursor: 'pointer', listStyle: 'none', minHeight: 40, display: 'flex', alignItems: 'center', textDecoration: 'underline', textUnderlineOffset: 4, textDecorationColor: HANJI.rule }}>왜 이렇게 봤는지&nbsp;<span aria-hidden>{whyOpen ? '▴' : '▾'}</span></summary>
      {why.map((w, k) => (
        <p key={k} style={{ margin: k === 0 ? '4px 0 0' : '8px 0 0', fontFamily: SANS, fontSize: 14.5, lineHeight: 1.75, color: HANJI.ink2, wordBreak: 'keep-all' }}>
          <PlainTermText text={w} used={used} />
        </p>
      ))}
    </details>
  );
  const mark = HANJI_NUMERAL[index] ?? String(index + 1);
  const sectionStyle: React.CSSProperties = { paddingLeft: 0, paddingRight: 0 };

  // 풀이 끝의 해볼 것 편 — 편마다 붙던 숙제를 여기 세 가지로 모았다 (2026-12-25 플랜 P2)
  if (section.shape === 'todos') {
    return (
      <HanjiSection id={`saju-sec-${index}`} style={sectionStyle}>
        <HanjiChapter mark={mark} title="해볼 것" />
        <h3 style={{ margin: '18px 0 0', fontFamily: SERIF, fontSize: HANJI_TITLE_SIZE, fontWeight: 700, lineHeight: 1.42, letterSpacing: '-0.01em', color: HANJI.ink, wordBreak: 'keep-all' }}>{section.title}</h3>
        <HanjiTodos items={closingTodos(section.body)} />
      </HanjiSection>
    );
  }

  if (section.label === '처방') {
    return (
      <HanjiSection id={`saju-sec-${index}`} style={sectionStyle}>
        <HanjiChapter mark={mark} title="처방" />
        <div style={{ marginTop: 22 }}>
          <HanjiRemedy title={section.title} lucky={data?.lucky ?? lucky} todo={todo ?? (action ? <PlainTermText text={action} used={used} /> : undefined)}>
            {paras}
            {todo && action && <HanjiAction><PlainTermText text={action} used={used} /></HanjiAction>}
            {whyFold}
          </HanjiRemedy>
        </div>
      </HanjiSection>
    );
  }

  const spot = data ? hanjiSpot(section.label, data) : null;
  const visual = data ? hanjiVisual(section.label, data) : null;
  return (
    <HanjiSection id={`saju-sec-${index}`} style={sectionStyle}>
      <div style={{ display: 'grid', gridTemplateColumns: spot ? 'minmax(0, 1fr) 112px' : '1fr', gap: 10, alignItems: 'center' }}>
        <div>
          <HanjiChapter mark={mark} title={section.label ?? ''} />
          <h3 style={{ margin: '18px 0 0', fontFamily: SERIF, fontSize: HANJI_TITLE_SIZE, fontWeight: 700, lineHeight: 1.42,
            letterSpacing: '-0.01em', color: HANJI.ink, wordBreak: 'keep-all' }}>{section.title}</h3>
        </div>
        {spot && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={spot} alt="" style={{ width: 124, maxWidth: 'none', aspectRatio: '1 / 1', marginRight: -12, justifySelf: 'end' }} />
        )}
      </div>
      {visual && <div style={{ marginTop: 24 }}>{visual}</div>}
      <div style={{ marginTop: visual ? 26 : 16 }}>{paras}</div>
      {action && <HanjiAction><PlainTermText text={action} used={used} /></HanjiAction>}
      {todo && <HanjiAction>{todo}</HanjiAction>}
      {whyFold}
    </HanjiSection>
  );
}

/**
 * 풀이 한 편 — 원국 계산값 없이 그릴 때(점검 화면). 모양은 HanjiSectionCard 와 같고, 처방 칸의 색·숫자·방향만 rich 에서 받는다.
 */
export function ReadingSectionCard({ section, index, rich = null }: { section: ReadingSection; index: number; rich?: RichData | null }) {
  return <HanjiSectionCard section={section} index={index} data={null} lucky={rich?.lucky ?? null} />;
}

/** 지금 읽고 있는 풀이 칸 — 화면 위 1/3 선을 지난 마지막 칸. 아직 첫 칸 위면 -1. */
function useActiveSection(count: number): number {
  const [active, setActive] = useState(-1);
  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      const line = window.innerHeight * 0.33;
      let cur = -1;
      for (let i = 0; i < count; i++) {
        const el = document.getElementById(`saju-sec-${i}`);
        if (el && el.getBoundingClientRect().top <= line) cur = i;
      }
      setActive(cur);
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(read); };
    read();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => { window.removeEventListener('scroll', on); window.removeEventListener('resize', on); if (raf) cancelAnimationFrame(raf); };
  }, [count]);
  return active;
}

/**
 * 목차 — 길어진 풀이를 훑고 원하는 데로 바로 갈 수 있게.
 * 지금 읽는 칸·읽은 칸·남은 칸이 보이게 (2026-12-22 "1부터 11까지 범례 주는 저 부분 디자인이 문제").
 */
export function ReadingToc({ sections, vertical = false }: { sections: ReadingSection[]; vertical?: boolean }) {
  const active = useActiveSection(sections.length);
  const chipRow = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (vertical || active < 0) return;
    const row = chipRow.current;
    const chip = row?.querySelector<HTMLElement>(`[data-toc="${active}"]`);
    if (row && chip) row.scrollTo({ left: chip.offsetLeft - 16, behavior: 'smooth' });
  }, [active, vertical]);
  if (sections.length < 4) return null;
  const go = (i: number) => document.getElementById(`saju-sec-${i}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const total = sections.length;
  const readN = Math.max(0, active + 1);
  const pct = Math.round((readN / total) * 100);
  const head = (
    <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
      <span style={HANJI_TYPE.strong}>풀이 {total}편</span>
      <span style={HANJI_TYPE.tail}>{active >= 0 ? `${readN} / ${total} 읽는 중` : '눌러서 바로 가기'}</span>
    </div>
  );
  // PC 왼쪽 칸 — 번호와 이름 한 줄씩, 지금 읽는 편은 제목까지
  if (vertical) return (
    <nav aria-label="풀이 목차" style={{ minWidth: 0 }}>
      {head}
      <HanjiMeter value={pct} />
      <ol style={{ listStyle: 'none', margin: '10px 0 0', padding: 0 }}>
        {sections.map((s, i) => {
          const isCur = i === active, isRead = i < active;
          return (
            <li key={i}>
              <button type="button" onClick={() => go(i)} aria-current={isCur ? 'location' : undefined}
                style={{ display: 'grid', gridTemplateColumns: '30px 1fr', gap: 6, alignItems: 'baseline', width: '100%', minHeight: 40, padding: '6px 0',
                  textAlign: 'left', cursor: 'pointer', border: 'none', background: 'transparent' }}>
                <span aria-hidden style={{ fontFamily: HANJI.serif, fontSize: 13.5, color: isCur ? HANJI.seal : HANJI.ink4 }}>{HANJI_NUMERAL[i] ?? i + 1}</span>
                <span style={{ minWidth: 0 }}>
                  <span style={{ ...HANJI_TYPE.desc, display: 'block', fontWeight: isCur ? 700 : 400, color: isCur ? HANJI.ink : isRead ? HANJI.ink3 : HANJI.ink2 }}>{s.label || s.title}</span>
                  {isCur && s.label && s.title && <span style={{ ...HANJI_TYPE.sub, display: 'block', marginTop: 2 }}>{s.title}</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
  // 폰 — 옆으로 미는 글자 줄. 읽는 편 아래에 붉은 줄(탭과 같은 표시). 읽는 동안 위에 붙어 따라온다
  return (
    <div style={{ position: 'sticky', top: 56, zIndex: 5, padding: '10px 0 8px', background: HANJI_PAPER }}>
      {head}
      <div ref={chipRow} style={{ display: 'flex', gap: 2, overflowX: 'auto', scrollbarWidth: 'none' }}>
        {sections.map((s, i) => {
          const isCur = i === active, isRead = i < active;
          return (
            <button key={i} data-toc={i} type="button" onClick={() => go(i)} aria-current={isCur ? 'location' : undefined}
              style={{ flex: '0 0 auto', cursor: 'pointer', whiteSpace: 'nowrap', minHeight: 44, padding: '0 10px', border: 'none', background: 'transparent',
                fontFamily: HANJI.serif, fontSize: 14.5, fontWeight: isCur ? 700 : 500, color: isCur ? HANJI.ink : isRead ? HANJI.ink4 : HANJI.ink3,
                boxShadow: isCur ? `inset 0 -3px 0 ${HANJI.seal}` : 'none' }}>
              {s.label || s.title}
            </button>
          );
        })}
      </div>
      <HanjiMeter value={pct} />
    </div>
  );
}

/** 입력한 고민을 되돌려준다 — "내가 쓴 걸 보고 풀었구나" 가 보여야 신뢰가 생긴다. */
function ConcernNote({ concern }: { concern: string }) {
  return (
    <div style={HANJI_BOX}>
      <p style={{ ...HANJI_TYPE.sub, margin: 0 }}>적어 주신 고민을 풀이에 반영했어요</p>
      <p style={{ ...HANJI_TYPE.strong, margin: '6px 0 0' }}>&ldquo;{concern}&rdquo;</p>
    </div>
  );
}

// ── 오늘의 사주 — 세 편(에너지·집중·주의). 한 장 카드 순서: 번호 도장 + 이름 → 제목 → 글 ──
function TodayCards({ sections, todayPillar, streak, streakReward }: {
  sections: ReadingSection[];
  todayPillar?: ReadingResponse['todayPillar'];
  streak?: number;
  streakReward?: boolean;
}) {
  const first = sections[0]?.body ?? '';
  const energyMatch = first.match(/에너지\s*([1-5])\s*\/\s*5/);
  const energy = energyMatch ? parseInt(energyMatch[1], 10) : null;
  const firstBody = energy !== null ? first.replace(/^\s*에너지\s*[1-5]\s*\/\s*5\.?\s*/, '') : first;
  return (
    <div>
      {streak !== undefined && streak > 0 && (
        <HanjiNote style={{ marginBottom: 22 }}>
          {streakReward ? '7일 연속으로 봤어요. 크레딧이 1개 늘었어요.' : `연속 ${streak}일째예요. 7일을 채우면 크레딧이 1개 늘어요.`}
        </HanjiNote>
      )}
      {sections.slice(0, 3).map((sec, i) => {
        const used = new Set<string>();
        return (
          <HanjiSection key={i} id={`saju-sec-${i}`} first={i === 0} style={{ paddingLeft: 0, paddingRight: 0, ...(i === 0 ? { paddingTop: 0 } : {}) }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <HanjiChapter mark={HANJI_NUMERAL[i]} title={sec.label ?? ['에너지', '집중', '주의'][i]} />
              {/* 글에서 읽은 값이라 그림으로 그리지 않고 글자로만 적는다 */}
              {i === 0 && energy !== null && <span style={HANJI_TYPE.tail}>오늘 에너지 {energy} / 5</span>}
            </div>
            <h3 style={{ ...HANJI_TYPE.title, margin: '18px 0 0' }}>{sec.title}</h3>
            <div style={{ marginTop: 16 }}>
              {splitParagraphs(i === 0 ? firstBody : sec.body).map((para, k) => (
                <p key={k} style={{ ...HANJI_TYPE.body, margin: k === 0 ? 0 : '14px 0 0' }}><PlainTermText text={para} used={used} /></p>
              ))}
            </div>
          </HanjiSection>
        );
      })}
      <PlainTermHint texts={sections.slice(0, 3).map(x => x.body)} />
      <TodayCompatLine todayPillar={todayPillar} />
    </div>
  );
}

// ── 오늘의 궁합 한 줄 (P3-4) — 저장된 궁합 상대가 있으면 일진×두 일지 관계 ──
// 일진×일지 관계는 궁합 엔진(compat.dayBranchRelation)과 같은 판정을 쓴다. 여기선 육합·육충만 표시한다.
function branchRel(today: string, mine: string): '합' | '충' | null {
  const t = dayBranchRelation(today as Branch, mine as Branch).type;
  return t === 'yukhap' ? '합' : t === 'chung' ? '충' : null;
}
function TodayCompatLine({ todayPillar }: { todayPillar?: ReadingResponse['todayPillar'] }) {
  const [partner, setPartner] = useState<{ name: string | null; branch: string; myBranch: string; readingId: string } | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const h = await fetch('/api/saju/history').then(r => r.ok ? r.json() : null) as { items?: SajuHistoryItem[] } | null;
        const compat = h?.items?.find(it => it.type === 'compat');
        if (!compat) { if (alive) setPartner(null); return; }
        const d = await fetch(`/api/saju/readings/${compat.id}`).then(r => r.ok ? r.json() : null) as SavedReading | null;
        if (!alive) return;
        if (!d?.partner?.chart || !d.chart) { setPartner(null); return; }
        setPartner({ name: d.partner.name, branch: d.partner.chart.day.branch, myBranch: d.chart.day.branch, readingId: d.id });
      } catch { if (alive) setPartner(null); }
    })();
    return () => { alive = false; };
  }, []);
  if (partner === undefined || !todayPillar) return null;
  if (partner === null) {
    return (
      <Link href="/saju/compat?mode=invite" style={{ ...hanjiFold(), textDecoration: 'none', marginTop: 8 }}>
        궁합 상대를 저장해 두면 오늘 두 사람 사이도 여기에 나와요 ›
      </Link>
    );
  }
  const me = branchRel(todayPillar.branch, partner.myBranch);
  const them = branchRel(todayPillar.branch, partner.branch);
  const who = partner.name ?? '상대';
  const text =
    me === '충' || them === '충'
      ? `오늘 날의 기운이 ${me === '충' ? '내' : who + '의'} 속마음 자리와 부딪혀요(충). 큰 결정이나 말다툼은 내일로 미루는 게 좋아요.`
    : me === '합' && them === '합'
      ? `오늘 날의 기운이 두 사람의 속마음 자리와 모두 잘 맞물려요(합). 같이 정할 일이 있으면 오늘이 좋아요.`
    : me === '합' || them === '합'
      ? `오늘은 ${me === '합' ? '내' : who} 쪽과 날의 기운이 잘 맞물려요(합). ${me === '합' ? '내가' : who + josa(who, '이', '가')} 먼저 말을 꺼내 보는 게 좋아요.`
      : `오늘 날의 기운은 두 사람 모두와 걸리는 것이 없어요.`;
  return (
    <Link href={`/saju/compat/${partner.readingId}`} style={{ ...HANJI_BOX, textDecoration: 'none', display: 'block', marginTop: 14 }}>
      <span style={{ ...HANJI_TYPE.strong, display: 'block' }}>
        <span aria-hidden style={{ color: HANJI.seal, marginRight: 8 }}>合</span>{who}{josa(who, '과', '와')} 오늘
      </span>
      <span style={{ ...HANJI_TYPE.desc, display: 'block', marginTop: 4 }}>{text}</span>
    </Link>
  );
}

// ── 타이밍 타임라인 (P3-3) — 緣: 배우자성 대운·세운, 財: 재성·관성·식상 대운 ──
function TimingTimeline({ result, type }: { result: SajuUIResult; type: 'love' | 'career' }) {
  const fp = result.pillars;
  const dm = fp.day.stem;
  const sex = result.birth?.sex ?? 'male';
  const currentYear = kstYear(); // AI 풀이(세운)와 같은 KST 연도
  // 나이 = 그해 만 나이(연도 - 달력 출생 연도). 대운 구간·현재 대운은 엔진의 startYear 로만 정한다 (서버와 같은 기준).
  const birthYear = fp.trace.birthYear ?? result.birth?.year ?? fp.trace.sajuYear;

  const spouse: readonly string[] = sex === 'female' ? ['정관', '편관'] : ['정재', '편재'];
  const label = (ss: string | null, bs: string | null): string | null => {
    const has = (arr: readonly string[]) => (ss !== null && arr.includes(ss)) || (bs !== null && arr.includes(bs));
    if (type === 'love') return has(spouse) ? '인연' : null;
    if (has(['정재', '편재'])) return '돈';
    if (has(['정관', '편관'])) return '승진·이직';
    if (has(['식신', '상관'])) return '표현·창업';
    return null;
  };

  // 대운은 10년 구간이다. 시작 연도만 찍으면 "2019 = 지금" 처럼 읽히므로 구간으로 표시한다.
  // 지난 칸은 하나만, 앞으로는 30년까지만 보인다. 표시(인연·돈…)는 지금부터 20년 안 칸에만 —
  // AI 풀이(focus.nearDaeun)와 같은 범위다. "60대에 인연" 같은 먼 표시는 연애 고민에 엉뚱하게 읽힌다.
  const all = fp.daeun.map(d => {
    const past = currentYear >= d.startYear + 10;
    const near = !past && d.startYear <= currentYear + 20;
    return {
      startYear: d.startYear, endYear: d.startYear + 9, startAge: d.startYear - birthYear, gz: `${d.pillar.stem}${d.pillar.branch}`,
      tag: near ? label(getSipshin(dm, d.pillar.stem), getBranchSipshin(dm, d.pillar.branch)) : null,
      current: currentYear >= d.startYear && currentYear < d.startYear + 10,
      past,
    };
  });
  const flowIn = flowInputFromChart(analyzeChart(fp, { applyHapHwa: result.birth?.applyHapHwa ?? false }), sex);
  // 표시는 점수가 가장 높은 10년 칸 둘에만 — 예전엔 글자만 보고 붙여서 거의 모든 칸에 "승진·이직"·"인연" 이 달렸다.
  // 늘 붙어 있으면 시기가 아니다 (2026-12-24 사용자 비평). 점수는 아래 그래프와 같은 계산(yearFlow)의 10년 평균
  {
    const dom = type === 'love' ? 'love' : 'career';
    const scored = all.filter(x => x.tag).map(x => ({ x, avg: flowYears(flowIn, x.startYear, 10).reduce((n, p) => n + p.scores[dom], 0) / 10 }))
      .sort((a, b) => b.avg - a.avg || a.x.startYear - b.x.startYear);
    const keep = new Set(scored.slice(0, 2).map(v => v.x.startYear));
    for (const x of all) if (!keep.has(x.startYear)) x.tag = null;
  }
  const firstLive = all.findIndex(x => !x.past);
  const marks = all.filter((x, i) => (firstLive < 0 || i >= firstLive - 1) && x.startYear <= currentYear + 30);
  const nowMark = marks.find(x => x.current);
  // "좋은 해"는 운 흐름 엔진(flowPeaks)에서 — AI 풀이가 받는 [정해진 시기]와 같은 연도다.
  // 예전엔 세운 십신만 보고 따로 골라서 풀이 본문과 이 줄의 연도가 어긋날 수 있었다.
  const peaks = flowPeaks(flowIn, currentYear, kstDate().month);
  const hitYears = type === 'love'
    ? peaks.best.love.map(y => ({ y, tag: '인연' as string | null }))
    : [...peaks.best.career.map(y => ({ y, tag: '일' as string | null })), ...peaks.best.money.map(y => ({ y, tag: '돈' as string | null }))]
        .sort((a, b) => a.y - b.y);
  if (!marks.some(x => x.tag) && hitYears.length === 0) return null;
  const years = [...new Set(hitYears.map(y => y.y))].sort((a, b) => a - b);

  // 계산 편 순서: 표식 + 이름 → 한 줄 결론 → 표 → 설명
  return (
    <HanjiSection>
      <HanjiChapter mark="時期" title={type === 'love' ? '인연이 들어오는 시기' : '돈·자리가 움직이는 시기'} />
      <HanjiLead>{years.length === 0 ? '표시가 붙은 10년 칸' : type === 'love' ? '연애 흐름이 좋은 해' : '눈여겨볼 해'}</HanjiLead>
      {years.length > 0 && (
        <p style={{ ...HANJI_TYPE.value, margin: '8px 0 0', display: 'flex', flexWrap: 'wrap', gap: '2px 16px', fontVariantNumeric: 'tabular-nums' }}>
          {years.map(y => <span key={y} style={{ whiteSpace: 'nowrap' }}>{y}년</span>)}
        </p>
      )}
      <div style={{ margin: `22px -${HANJI.gutter}px 0`, padding: `0 ${HANJI.gutter}px`, overflowX: 'auto', scrollbarWidth: 'none' }}>
        <HanjiTable style={{ display: 'inline-flex', minWidth: '100%' }}>
          {marks.map((x, i) => (
            <div key={x.startYear} title={`${x.gz} 대운`} style={{ ...hanjiCell({ first: i === 0, self: x.current }), flex: '1 0 84px', padding: '12px 4px 12px', opacity: x.past ? 0.5 : 1 }}>
              <div style={{ ...HANJI_TYPE.tail, fontVariantNumeric: 'tabular-nums' }}>{x.startYear}~{String(x.endYear).slice(2)}</div>
              <div style={{ ...HANJI_TYPE.strong, marginTop: 2, fontVariantNumeric: 'tabular-nums' }}>{x.startAge}~{x.startAge + 9}세</div>
              <div style={{ marginTop: 6, minHeight: 24, display: 'flex', gap: 5, justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap' }}>
                {x.current && <HanjiTag>지금</HanjiTag>}
                {x.tag && <span style={{ ...HANJI_TYPE.tail, fontWeight: 700, color: 'var(--sj-accent, var(--sj-gold))' }}>{x.tag}</span>}
              </div>
            </div>
          ))}
        </HanjiTable>
      </div>
      {nowMark && (
        <p style={{ ...HANJI_TYPE.desc, margin: '16px 0 0' }}>
          한 칸이 10년이에요. 지금 {currentYear}년은 {nowMark.startAge}~{nowMark.startAge + 9}세 칸({nowMark.startYear}~{nowMark.endYear}년)이에요.
          {' '}{nowMark.endYear < currentYear + 10 ? `${nowMark.endYear + 1}년부터 다음 10년 흐름으로 넘어가요.` : '이 칸이 한동안 이어져요.'}
        </p>
      )}
      {hitYears.length > 0 && (
        <p style={{ ...HANJI_TYPE.desc, margin: '8px 0 0' }}>
          {type === 'love'
            ? `앞으로 10년 가운데 연애 흐름이 가장 좋은 해는 ${hitYears.map(y => `${y.y}년`).join(', ')}이에요.`
            : `앞으로 10년 가운데 눈여겨볼 해는 ${years.map(y => `${y}년(${hitYears.filter(h => h.y === y).map(h => h.tag).join('·')})`).join(', ')}이에요.`}
          {' '}해마다 흐름은 바로 아래 그래프에 이어져요.
        </p>
      )}
    </HanjiSection>
  );
}

// ── 다음으로 볼 것 (P3-2) — 타입 간 딥링크 ──
const NEXT_LINKS: Record<ReadingType, { href: string; kind: 'love' | 'career' | 'full' | 'today' | 'compat'; ko: string; why: string }[]> = {
  full:   [{ href: '/saju/love', kind: 'love', ko: '연애운', why: '어떤 사람을 언제 만나는지 볼 수 있어요.' }, { href: '/saju/career', kind: 'career', ko: '직업·재물운', why: '맞는 일 세 가지와 움직일 때를 볼 수 있어요.' }],
  // 같이 산 풀이를 먼저 — 묶음을 사고도 나머지 둘을 못 찾았다 (연애운 밑에는 궁합·오늘만, 직업운 밑에는 안 산 종합부터 나왔다. 2026-12-24 사용자 비평)
  // 연애운은 바로 위에 궁합 입력 칸이 있어서 궁합을 또 권하지 않는다
  love:   [{ href: '/saju/career', kind: 'career', ko: '직업·재물운', why: '맞는 일 세 가지와 움직일 때를 볼 수 있어요.' }, { href: '/saju/full', kind: 'full', ko: '종합 사주', why: '성격부터 10년 흐름까지 전체 그림을 볼 수 있어요.' }],
  career: [{ href: '/saju/love', kind: 'love', ko: '연애운', why: '어떤 사람을 언제 만나는지 볼 수 있어요.' }, { href: '/saju/compat', kind: 'compat', ko: '궁합', why: '같이 일하는 사람이나 만나는 사람과의 사이를 볼 수 있어요.' }],
  today:  [{ href: '/saju/love', kind: 'love', ko: '연애운', why: '어떤 사람을 언제 만나는지 볼 수 있어요.' }, { href: '/saju/full', kind: 'full', ko: '종합 사주', why: '올해 흐름까지 한 번에 볼 수 있어요.' }],
};
const BUNDLE_LINKS = [
  { href: '/saju/love', kind: 'love', ko: '연애운' },
  { href: '/saju/career', kind: 'career', ko: '직업·재물운' },
] as const;
export function NextReadings({ type, opened = false }: { type: ReadingType;
  /** 지금 보는 풀이가 전부 열려 있는지 (샀거나 받아 둔 풀이) — 같은 묶음의 다른 풀이에 값을 또 붙이지 않는다 */
  opened?: boolean }) {
  // 연애·직업은 1,000원 묶음 하나다 (궁합은 2026-12-27 에 따로 뗐다). 풀이마다 "1,000원" 을 붙이면 따로 파는 것처럼 보이고(2,000원),
  // 묶음을 산 사람에게도 또 내라는 것처럼 보였다 (2026-12-24 사용자 비평)
  const tagOf = (kind: string): { price: number | null; label?: string } => {
    const tag = priceTag(kind);
    const sameBundle = !!tag.label && isGated(type) && PRODUCT_FOR[type] === 'duo';
    // 같은 묶음 안의 다른 풀이에는 값을 또 적지 않는다 — 지금 보는 풀이와 한 번에 열리는 것이다
    return sameBundle ? { price: opened ? null : tag.price, label: opened ? '묶음에 포함 · 열려 있어요' : '지금 보는 풀이와 같은 묶음' } : tag;
  };
  // 묶음 밖의 풀이를 보고 있고, 권할 것이 묶음에 든 풀이면 묶음 하나로 권한다
  const first = NEXT_LINKS[type][0];
  const bundleFirst = !!first && isGated(first.kind) && PRODUCT_FOR[first.kind] === 'duo' && !(isGated(type) && PRODUCT_FOR[type] === 'duo');
  return (
    // 권하는 것은 하나만, 칸을 새로 열지 않고 "풀이를 다 읽었어요" 아래에 잇는다 — 끝에 권하는 칸이 넷(다음 풀이 둘·나누고 더 보기·오늘의 운 카드·다른 풀이)이라
    // "다 읽은 사람을 놔주지 않는다" 는 지적 (2026-12-24 사용자 비평 3차, 플랜 P4). 나머지 풀이는 맨 아래 글자 링크 한 줄에 있다
    <div style={{ marginTop: 34 }}>
      <p style={{ ...HANJI_TYPE.sub, margin: 0 }}>다음으로 볼 풀이</p>
      <div style={{ marginTop: 4 }}>
        {/* 묶음 밖(종합·오늘)에서 권할 때는 풀이 하나가 아니라 묶음 하나로 보인다 — "연애운 1,000원" 처럼 풀이를 따로 파는 것으로 읽히지 않게 (2026-12-25 사용자) */}
        {bundleFirst && (
          <div style={{ padding: '10px 0 6px' }}>
            <p style={{ ...HANJI_TYPE.strong, margin: 0 }}>{PRODUCTS.duo.name} <HanjiPrice price={PRODUCTS.duo.price} style={{ marginLeft: 4 }} /></p>
            <p style={{ ...HANJI_TYPE.desc, margin: '4px 0 0' }}>한 번 사면 둘 다 열려요. 보고 싶은 것부터 골라 보세요.</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12, marginTop: 12 }}>
              {BUNDLE_LINKS.map(b => (
                <Link key={b.href} href={b.href} style={{ textDecoration: 'none', display: 'block', minWidth: 0 }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`${SUMUK}/art-kind-${b.kind}.webp`} alt="" width={900} height={675} style={{ display: 'block', width: '100%', height: 'auto' }} />
                  <span style={{ ...HANJI_TYPE.strong, display: 'block', marginTop: 6 }}>{b.ko}</span>
                </Link>
              ))}
            </div>
          </div>
        )}
        {!bundleFirst && NEXT_LINKS[type].slice(0, 1).map(l => (
          <Link key={l.href} href={l.href} style={{ textDecoration: 'none', display: 'grid', gridTemplateColumns: '64px 1fr auto', gap: 12, alignItems: 'center', minHeight: 76, padding: '6px 0' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${SUMUK}/art-kind-${l.kind}.webp`} alt="" width={64} height={64} style={{ display: 'block', width: 64, height: 64, objectFit: 'contain' }} />
            <span style={{ minWidth: 0 }}>
              <span style={{ ...HANJI_TYPE.strong, display: 'block' }}>{l.ko} <HanjiPrice {...tagOf(l.kind)} style={{ marginLeft: 4 }} /></span>
              <span style={{ ...HANJI_TYPE.desc, display: 'block', marginTop: 2 }}>{l.why}</span>
            </span>
            <span aria-hidden style={{ ...HANJI_TYPE.strong, color: HANJI.ink3 }}>›</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

/**
 * 끝의 나누기 줄 — 버튼 묶음 대신 글자 링크 한 줄 (플랜 P4). 공유 버튼이 위에 없을 때만 큰 버튼 하나를 같이 낸다.
 * 예전 "나누고 더 보기" 칸: 버튼 셋 + 오늘의 운 카드 상자가 한 화면을 차지했다.
 */
function EndLinks({ actions, showPrimary, dogam }: {
  actions: { label: string; action: () => void; primary?: boolean }[]; showPrimary: boolean; dogam: boolean;
}) {
  const primary = showPrimary ? actions.find(a => a.primary) : undefined;
  const rest = actions.filter(a => !a.primary);
  const link: React.CSSProperties = { ...hanjiFold(), display: 'inline', minHeight: 0, padding: 0, textDecoration: 'underline', textUnderlineOffset: 4, textDecorationColor: HANJI.rule, color: HANJI.ink2 };
  return (
    <div style={{ marginTop: 34, padding: `0 ${HANJI.gutter}px` }}>
      {primary && <button type="button" onClick={primary.action} style={{ ...hanjiButton(true), width: '100%', marginBottom: 18 }}>{primary.label}</button>}
      <p style={{ ...HANJI_TYPE.sub, margin: 0 }}>같이 보기</p>
      <p style={{ ...HANJI_TYPE.desc, margin: '8px 0 0', lineHeight: 2.3 }}>
        {rest.map((a, i) => (
          <Fragment key={a.label}>
            {i > 0 && <span aria-hidden style={{ margin: '0 10px', color: HANJI.ink4 }}>·</span>}
            <button type="button" onClick={a.action} style={link}>{a.label}</button>
          </Fragment>
        ))}
        {dogam && (
          <>
            <span aria-hidden style={{ margin: '0 10px', color: HANJI.ink4 }}>·</span>
            <Link href="/saju/dogam" style={link}>오늘의 운 카드</Link>
          </>
        )}
      </p>
    </div>
  );
}

// ── 크레딧 소진 (402) — 자정 충전을 설명하고 길을 두 개 준다 ──
// 서버가 크레딧이 있으면 자동으로 쓰므로, 이 화면이 뜬다 = 잔액 0 이다.
function CreditZeroPanel({ earn }: { earn: { key: string; text: string }[] }) {
  const router = useRouter();
  const tomorrow = (() => {
    const kst = new Date(Date.now() + 9 * 3600 * 1000);
    const left = 24 - kst.getUTCHours();
    return left <= 1 ? '곧' : `약 ${left}시간 뒤`;
  })();
  return (
    <div>
      <HanjiChapter mark="案內" title="크레딧을 다 썼어요" />
      <p style={{ ...HANJI_TYPE.body, margin: '14px 0 0' }}>
        풀이 한 편에 크레딧이 1개 들어요. 크레딧은 {tomorrow}(자정)에 1개 채워져요. 이미 읽은 풀이는 몇 번을 다시 봐도 크레딧이 들지 않아요.
      </p>
      {earn.length > 0 && (
        <>
          <p style={{ ...HANJI_TYPE.strong, margin: '22px 0 0' }}>기다리지 않고 모으는 방법</p>
          <HanjiRows nameWidth={34} items={earn.map(e => ({ key: e.key, name: '+1', desc: e.text }))} />
        </>
      )}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 18 }}>
        <button type="button" onClick={() => router.push('/saju/compat?mode=invite')} style={{ ...hanjiButton(true), flex: '1 1 160px' }}>궁합 초대 만들기</button>
        <button type="button" onClick={() => router.push('/saju')} style={{ ...hanjiButton(false), flex: '1 1 160px' }}>읽은 풀이 다시 보기</button>
      </div>
    </div>
  );
}

// ── 비로그인 안내 — 무엇이 열리는지와 왜 로그인을 받는지 먼저 말하고 버튼 하나 ──
function PreviewGate({ type, onLogin, used = false }: { type: ReadingType; onLogin: () => void;
  /** 로그인 없이 보는 오늘 몫을 이미 썼다 (오늘의 사주) */
  used?: boolean }) {
  useEffect(() => { track('saju_preview_view', { type, ...(used ? { used: 1 } : {}) }); }, [type, used]);
  const titles = SECTION_TITLES[type];
  // 로그인으로 열리는 편 수 — 파는 풀이는 앞부분만 열린다. "N편이 준비됐어요" 는 아직 안 쓴 글을 다 됐다고 말했고, 열리는 건 일부뿐이었다 (2026-12-27 플랜 5 W4, 검토 지적)
  const free = isGated(type) ? FREE_LABELS[type].length : titles.length;
  const rest = titles.length - free;
  const NUM = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];
  const first = free === 1 ? '첫 편' : `앞의 ${NUM[free] ?? free} 편`;
  const title = used ? '같은 인터넷 연결에서 오늘 이미 한 번 열렸어요'
    : rest > 0 ? `내 사주 풀이, ${first}부터 열려요` : `내 사주 풀이 ${titles.length}편이 준비됐어요`;
  return (
    <div style={{ ...HANJI_FRAME, textAlign: 'center' }}>
      <p style={{ ...HANJI_TYPE.title, margin: 0 }}>{title}</p>
      <p style={{ ...HANJI_TYPE.desc, margin: '10px 0 0' }}>{titles.join(' · ')}</p>
      <button type="button" onClick={onLogin} style={{ ...hanjiButton(true), width: '100%', marginTop: 20 }}>카카오로 로그인하고 풀이 보기</button>
      <HanjiNote style={{ marginTop: 12 }}>
        {rest > 0 && <>로그인하면 {first}이 열려요. 나머지 {NUM[rest] ?? rest} 편은 {won(readingPrice(type) ?? 1000)}에 열려요. </>}
        풀이를 마이페이지에 저장해 두려고 로그인을 받아요. 입력한 생년월일은 그대로 이어져요. 위의 여덟 글자는 로그인 없이 볼 수 있어요.
      </HanjiNote>
    </div>
  );
}

// ── 공유 카드 모달 ──
interface ShareParams {
  stem: string; branch: string; hanja: string; element: string;
  image: string; name: string; keywords: string; core: string;
  /** 여덟 글자 전체에서 가장 센 묶음 — 일주 카드 한 줄을 이 사람 것으로 (chart-traits) */
  group?: RoastGroup | null;
}

/**
 * 공유 링크 = "너와 나" 랜딩. 받은 사람이 생일만 넣으면 나랑 케미가 바로 나온다 (규칙 엔진, LLM 없음).
 * 열린 친구 초대를 한 번 만들어 이 탭에서 다시 쓴다 — 모달을 열 때마다 새로 만들면 하루 한도를 금방 쓴다.
 */
const SHARE_INVITE_KEY = 'saju:share-invite';
async function shareInvitePath(birth: BirthParams): Promise<string | null> {
  const sig = [birth.year, birth.month, birth.day, birth.hour ?? 'x', birth.sex, birth.name ?? ''].join('-');
  try {
    const raw = sessionStorage.getItem(SHARE_INVITE_KEY);
    if (raw) {
      const c = JSON.parse(raw) as { sig: string; path: string; expiresAt: string };
      if (c.sig === sig && new Date(c.expiresAt).getTime() > Date.now() + 3600_000) return c.path;
    }
  } catch { /* ignore */ }
  try {
    const res = await fetch('/api/saju/compat/invite', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ relation: 'friend', person: {
        year: birth.year, month: birth.month, day: birth.day, hour: birth.hour, minute: birth.minute,
        sex: birth.sex, longitudeE: birth.longitudeE, dayBoundaryRule: birth.dayBoundaryRule, name: birth.name || undefined,
      } }),
    });
    if (!res.ok) return null;
    const data = await res.json() as InviteCreateResponse;
    try { sessionStorage.setItem(SHARE_INVITE_KEY, JSON.stringify({ sig, path: data.path, expiresAt: data.expiresAt })); } catch { /* ignore */ }
    track('saju_invite_create', { relation: 'friend', place: 'share_card', open: data.open });
    return data.path;
  } catch { return null; }
}

function ShareModal({ params, shareLink: savedLink, birth, onClose }: { params: ShareParams; shareLink?: string; birth?: BirthParams; onClose: () => void }) {
  const [downloading, setDownloading] = useState(false);
  const [copied, setCopied] = useState<'link'|'card'|null>(null);
  const [vsPath, setVsPath] = useState<string | null>(null);
  const vsReady = useRef<Promise<string | null> | null>(null);
  useEffect(() => {
    if (!birth) return;
    let gone = false;
    vsReady.current = shareInvitePath(birth);
    void vsReady.current.then(p => { if (!gone) setVsPath(p); });
    return () => { gone = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // 받은 사람이 바로 "너와 나" 를 보게 — 초대를 못 만들면(한도·오류) 예전처럼 공개 일주 카드·저장된 풀이로.
  const fallbackLink = savedLink ?? `/saju/ilju/${params.stem}${params.branch}`;
  const linkOf = (vs: string | null, from: string) => { const l = vs ?? fallbackLink; return `${l}${l.includes('?') ? '&' : '?'}from=${from}`; };
  /** 초대 링크를 만드는 중이면 끝날 때까지 기다린다 (보통 1초 안) */
  const withFrom = async (from: string) => linkOf(vsPath ?? (vsReady.current ? await vsReady.current : null), from);

  // 미리보기·저장은 세로 "내 일주 카드"(1080×1350). 카톡·링크 미리보기는 같은 디자인의 가로판(iljuOgPath).
  const pillar = parseIlju(`${params.stem}${params.branch}`);
  const ogUrl = pillar
    ? iljuCardPath(pillar.stem, pillar.branch, params.group)
    : `/api/saju/og?${new URLSearchParams(
        Object.fromEntries(Object.entries(params).filter(([, v]) => v))
      ).toString()}`;

  // 휴대폰은 9:16 스토리 카드를 공유 창으로 바로 넘긴다(인스타·카톡 스토리가 목록에 뜬다). PC 는 4:5 카드를 저장.
  const [canFile, setCanFile] = useState(false);
  const hasPillar = !!pillar;
  useEffect(() => { setCanFile(hasPillar && canShareImageFile()); }, [hasPillar]);

  async function download() {
    setDownloading(true);
    try {
      const name = `${params.stem}${params.branch}일주`;
      const r = canFile && pillar
        ? await shareImage(iljuStoryPath(pillar.stem, pillar.branch, params.group), `${name}-스토리.png`, `${name} 카드`)
        : await shareImage(ogUrl, `${name}-카드.png`, `${name} 카드`);
      if (r === 'shared' || r === 'saved') track('saju_share_image', { pillar: `${params.stem}${params.branch}`, via: r, fmt: canFile ? 'tall' : 'story' });
    } finally { setDownloading(false); }
  }

  async function copyLink() {
    track('saju_share_link', { pillar: `${params.stem}${params.branch}`, saved: !!savedLink, vs: !!vsPath });
    try {
      const url = `${window.location.origin}${await withFrom('link')}`;
      if (navigator.share) {
        await navigator.share({ title: '내 사주 결과', url });
      } else {
        await navigator.clipboard.writeText(url);
        setCopied('link');
        setTimeout(() => setCopied(null), 2000);
      }
    } catch { /* cancelled */ }
  }

  return (
    <HanjiSheetFrame label="공유하기" title="내 일주 카드 공유하기" onClose={onClose}>
      {/* 받는 사람이 보게 될 카드 */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={ogUrl} alt="내 일주 카드"
        style={{ display: 'block', margin: '6px auto 16px', maxWidth: '100%', border: `1px solid ${HANJI.rule}`,
          height: 'min(420px, 46dvh)', aspectRatio: pillar ? '1080 / 1350' : '1 / 1', objectFit: 'cover' }} />

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {/* 카카오톡 — NEXT_PUBLIC_KAKAO_JS_KEY 가 있을 때만 (src/lib/kakao.ts). 노란색은 카카오 버튼 규격 */}
        {kakaoEnabled && (
          <button type="button" onClick={async () => {
            track('saju_share_kakao', { pillar: `${params.stem}${params.branch}`, saved: !!savedLink, vs: !!vsPath });
            if (!(await shareToKakao(`${SITE_URL}${await withFrom('kakao')}`))) await copyLink();
          }}
            style={{ ...hanjiButton(false), background: '#FEE500', borderColor: '#FEE500', color: '#191919' }}>
            카카오톡으로 보내기
          </button>
        )}
        {/* 링크 공유 — 로그인 없이 볼 수 있는 공개 URL */}
        <button type="button" onClick={copyLink} style={hanjiButton(!kakaoEnabled)}>
          {copied === 'link' ? '링크를 복사했어요' : '링크 보내기'}
        </button>
        <button type="button" onClick={download} disabled={downloading} style={{ ...hanjiButton(false), opacity: downloading ? 0.6 : 1 }}>
          {downloading ? '카드를 만들고 있어요' : canFile ? '스토리에 카드 올리기' : '카드 이미지로 저장'}
        </button>
      </div>
      <HanjiNote style={{ marginTop: 12, textAlign: 'center' }}>
        {vsPath ? '받은 사람이 생일만 넣으면 나와의 궁합이 바로 나와요. 내 생년월일은 보이지 않아요.' : savedLink ? '받은 사람은 로그인 없이 내 풀이를 볼 수 있어요.' : '생년월일은 빼고 일주 카드만 보내져요.'}
      </HanjiNote>
    </HanjiSheetFrame>
  );
}

// ── 친구 궁합 링크 — 결과에 이미 내 생년월일이 있으니 관계만 고르면 링크가 나온다 ──
function FriendInviteSheet({ birth, onClose }: { birth: BirthParams; onClose: () => void }) {
  const [relation, setRelation] = useState<CompatRelation>('friend');
  const [inv, setInv] = useState<InviteCreateResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function make(rel: CompatRelation) {
    setRelation(rel); setBusy(true); setErr(null); setInv(null);
    try {
      const res = await fetch('/api/saju/compat/invite', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ relation: rel, person: {
          year: birth.year, month: birth.month, day: birth.day, hour: birth.hour, minute: birth.minute,
          sex: birth.sex, longitudeE: birth.longitudeE, dayBoundaryRule: birth.dayBoundaryRule, name: birth.name || undefined,
        } }),
      });
      const data = await res.json() as InviteCreateResponse & { error?: string };
      if (!res.ok) { setErr(data.error ?? '링크를 만들지 못했어요'); return; }
      track('saju_invite_create', { relation: rel, place: 'result', open: data.open });
      setInv(data);
    } catch { setErr('네트워크 오류'); }
    finally { setBusy(false); }
  }
  // 열자마자 '친구'로 바로 만들어 둔다 — 보통은 고를 것 없이 보내기만 하면 된다
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void make('friend'); }, []);

  return (
    <HanjiSheetFrame label="친구랑 궁합 보기" title="친구랑 궁합 보기" onClose={onClose}>
      <p style={{ ...HANJI_TYPE.desc, margin: '2px 0 16px' }}>
        링크를 받은 사람이 자기 생년월일만 넣으면 둘의 궁합 점수가 바로 열려요. 내 생년월일은 보이지 않아요.
      </p>
      <p style={{ ...hanjiFieldLabel(), marginBottom: 8 }}>어떤 사이인지 <span style={{ fontWeight: 400, color: HANJI.ink3 }}>눌러 고르세요</span></p>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 20 }}>
        {(Object.keys(RELATION_LABEL) as CompatRelation[]).map(r => (
          <button key={r} type="button" onClick={() => { if (r !== relation) void make(r); }} disabled={busy} aria-pressed={r === relation}
            style={{ ...hanjiChoice(r === relation), flex: '1 1 auto' }}>
            {RELATION_LABEL[r]}
          </button>
        ))}
      </div>
      {inv ? (
        <>
          <p style={{ ...HANJI_TYPE.strong, margin: '0 0 14px' }}>
            <span style={{ marginRight: 8, color: HANJI.ink3 }}>{inv.hook.dayPillarHanja}</span>{inv.hook.line}
          </p>
          <InviteShareActions path={inv.path} hookLine={inv.hook.line} place="result" />
        </>
      ) : (
        <p role={err ? 'alert' : undefined} style={{ ...HANJI_TYPE.desc, margin: 0, padding: '14px 0', textAlign: 'center', color: err ? HANJI.ink : HANJI.ink3 }}>
          {err ?? '링크를 만들고 있어요'}
        </p>
      )}
    </HanjiSheetFrame>
  );
}

// ─── RESULT VIEW ────────────────────────────────────────────────

// ── buildCoreDesc: 일주 기반 개인화 한 줄 합성 ──
// 일간·일지·일지십신 → deterministic (단정)
// 신강약·격국 → 추정 항목이므로 hedge 톤 유지
function buildCoreDesc(
  dm: Stem,
  dayBranch: Branch,
  dayBranchSipshin: string | null,
  bodyStrength: 'strong' | 'weak' | 'neutral',
  geokGuk: { name: string; confidence: 'deterministic' | 'heuristic' },
): string {
  const sip = dayBranchSipshin ?? '';

  // 2026-12-23 기준(docs/saju-style.md): 해요체, 쉬운 뜻 먼저 → 용어는 괄호로 한 번.
  // 일지 절 — 계산값이라 단정해도 된다.
  const SIPSHIN_JI: Partial<Record<string, string>> = {
    비견: '나와 같은 기운(비견)을 깔고 있어서 독립심과 자존심이 강해요',
    겁재: '나와 겨루는 기운(겁재)을 깔고 있어서 승부욕과 추진력이 있어요',
    식신: '자연스럽게 만들어 내는 기운(식신)을 깔고 있어서 표현과 재주가 살아나요',
    상관: '날카롭게 표현하는 기운(상관)을 깔고 있어서 틀에 매이지 않는 기질이 보여요',
    편재: '크게 굴리는 돈의 기운(편재)을 깔고 있어서 활동 범위가 넓고 돈 감각이 있어요',
    정재: '차곡차곡 모으는 돈의 기운(정재)을 깔고 있어서 성실하고 안정을 중요하게 여겨요',
    편관: '나를 세게 누르는 기운(편관)을 깔고 있어서 긴장 속에서 버티는 힘이 강해요',
    정관: '규칙과 책임의 기운(정관)을 깔고 있어서 반듯하고 명예를 중요하게 여겨요',
    편인: '남다른 생각의 기운(편인)을 깔고 있어서 직감과 독창성이 강해요',
    정인: '나를 받쳐 주는 기운(정인)을 깔고 있어서 배우고 보살피는 성향이 강해요',
  };
  const iljiClause = SIPSHIN_JI[sip] ?? `속마음 자리에 ${sip} 기운을 깔고 있어요`;

  // 신강약 절 — 임계값으로 정한 추정이라 "편" 으로 연다
  const BODY_CLAUSE: Record<string, string> = {
    strong:  '내 힘은 센 편(신강)이에요',
    weak:    '내 힘은 약한 편(신약)이에요',
    neutral: '내 힘은 한쪽으로 기울지 않은 편(중화)이에요',
  };
  const bodyClause = BODY_CLAUSE[bodyStrength] ?? '';

  const GEOK_CHAR: Partial<Record<string, string>> = {
    건록격: '자기 힘으로 서는 것', 양인격: '강한 의지와 도전', 정인격: '배움과 확신', 편인격: '직감과 독창성',
    식신격: '표현과 창의', 상관격: '틀을 깨는 재주', 정재격: '성실함과 안정', 편재격: '넓은 활동',
    정관격: '규칙과 명예', 편관격: '강한 추진',
  };
  const geokChar = GEOK_CHAR[geokGuk.name];
  const geokClause = `사주의 큰 틀(격국)은 ${geokGuk.name}${geokGuk.confidence === 'heuristic' ? '에 가까워요' : '이에요'}${geokChar ? `. ${geokChar}${josa(geokChar, '이', '가')} 중심이에요` : ''}`;

  return `${dm}${dayBranch} 일주예요. ${iljiClause}. ${bodyClause} ${geokClause}.`;
}

// 여덟 글자를 눌렀을 때 보여 줄 뜻 — 명식 표(HanjiPillars)의 글자를 누르면 뜻 풀이 창에 이 내용이 뜬다
function buildGanPayload(label: string, pillar: Pillar, sipGan: string | null): DetailPayload {
  const cg = CHEONGAN_DATA[pillar.stem] ?? {};
  const oh = STEM_DATA[pillar.stem].element;
  return {
    head: pillar.stem,
    han: cg.han ?? null,
    oh,
    chips: [`${oh} · ${cg.yy === '양' ? '양(陽)' : '음(陰)'}`, cg.img ?? STEM_DATA[pillar.stem].image],
    blocks: [
      { label: `십신 · ${sipGan ?? ''}`, text: SIPSIN_GLOSS[sipGan ?? ''] ?? '' },
      { label: `${label} · 천간`, text: ROLE_GLOSS[label] ?? '' },
    ],
  };
}

function buildJiPayload(label: string, pillar: Pillar, sipJi: string | null): DetailPayload {
  const jj = JIJI_DATA[pillar.branch] ?? {};
  const oh = BRANCH_DATA[pillar.branch].element;
  const jijangItems = (JIJANGGAN[pillar.branch as Branch] ?? []);
  return {
    head: pillar.branch,
    han: jj.han ?? null,
    oh,
    chips: [`${oh} · 지지`, `${jj.animal ?? BRANCH_DATA[pillar.branch].animal}띠`],
    blocks: [
      { label: `십신 · ${sipJi ?? ''}`, text: SIPSIN_GLOSS[sipJi ?? ''] ?? '' },
      { label: `${label} · 지지`, text: ROLE_GLOSS[label] ?? '' },
      { label: '지장간', text: '이 지지 속에 숨은 천간: ' + jijangItems.map(j => `${j.stem}(${POS_LABEL[j.pos]})`).join(' · ') },
    ],
  };
}

// ── ManseTab ──
function ManseTab({ result }: { result: SajuUIResult }) {
  const { openDetail } = useContext(SajuUICtx);
  const { pillars: fp, advanced, sipshinMap } = result;
  const { strengths, bodyStrength, hapChung, geokGuk, yongSin } = advanced;
  const dmEl = STEM_DATA[fp.day.stem].element;
  const selfRatio = Math.round((strengths.ratios[dmEl] ?? 0) * 100);
  const bodyLabel = bodyStrength === 'strong' ? '신강' : bodyStrength === 'weak' ? '신약' : '중화';

  // 시·일·월·년 순으로 표시 (년→월→일→시를 뒤집기)
  const pillarsAll = [
    { label: '년주', stem: fp.year.stem,   branch: fp.year.branch,   sipGan: sipshinMap.yearStem,   sipJi: sipshinMap.yearBranch,  isSelf: false },
    { label: '월주', stem: fp.month.stem,  branch: fp.month.branch,  sipGan: sipshinMap.monthStem,  sipJi: sipshinMap.monthBranch, isSelf: false },
    { label: '일주', stem: fp.day.stem,    branch: fp.day.branch,    sipGan: '일간',                 sipJi: sipshinMap.dayBranch,   isSelf: true  },
    ...(fp.hour ? [{ label: '시주', stem: fp.hour.stem, branch: fp.hour.branch, sipGan: sipshinMap.hourStem, sipJi: sipshinMap.hourBranch, isSelf: false }] : []),
  ].reverse(); // 위 원국 카드와 같은 순서(시·일·월·년)로 — 순서가 다르면 같은 글자를 다른 표로 착각한다
  const allBranches = pillarsAll.map(p => p.branch) as Branch[];
  const gongmang = getGongmang(fp.day.gz);
  const sinsal   = sinsalOf(fp);

  // 2026-12-23 기준 §2: "갑기합→토(불화)" 같은 규칙 문자열 대신 사람 말 + 이름
  const hapParts: string[] = [];
  hapChung.stemCombines.forEach(sc => hapParts.push(`${sc.a}·${sc.b} 끌어당김(합)${sc.formed ? `, ${sc.transformed} 기운으로 바뀜` : ''}`));
  hapChung.branchHaps.forEach(bh => hapParts.push(`${bh.branches.join('·')} 뭉침(${bh.type}), ${bh.element} 기운`));
  hapChung.branchChungs.forEach(([a, b]) => hapParts.push(`${a}·${b} 부딪힘(충)`));

  const [showExpert, setShowExpert] = useState(true);
  const traits = chartTraits(fp.day.stem, strengths.ratios, bodyStrength, CHEONGAN_DATA[fp.day.stem]?.img);
  const sinsalItems = uniqueSinsal(sinsal).filter(x => SINSAL_PLAIN[x.name]);
  const bodyPlain = bodyStrength === 'strong' ? '센 편' : bodyStrength === 'weak' ? '약한 편' : '고른 편';

  const rowGrid: React.CSSProperties = { display: 'grid', gridTemplateColumns: '52px repeat(4, minmax(0, 1fr))' };

  function GutterTerm({ children }: { children: string }) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', borderTop: `1px solid ${HANJI.rule}`, ...HANJI_TYPE.tail, color: HANJI.ink2 }}>
        <Term termKey={children} onOpen={openDetail}>{children}</Term>
      </div>
    );
  }

  function buildGanPayload2(label: string, stem: Stem, sipGan: string | null): DetailPayload {
    const cg = CHEONGAN_DATA[stem] ?? {};
    const oh = STEM_DATA[stem].element;
    return {
      head: stem, han: cg.han ?? null, oh,
      chips: [`${oh} · ${cg.yy === '양' ? '양(陽)' : '음(陰)'}`, cg.img ?? STEM_DATA[stem].image],
      blocks: [
        { label: `십신 — ${sipGan ?? ''}`, text: SIPSIN_GLOSS[sipGan ?? ''] ?? '' },
        { label: `${label} · 천간`, text: ROLE_GLOSS[label] ?? '' },
      ],
    };
  }

  function buildJiPayload2(label: string, branch: Branch, sipJi: string | null): DetailPayload {
    const jj = JIJI_DATA[branch] ?? {};
    const oh = BRANCH_DATA[branch].element;
    const jijangItems = JIJANGGAN[branch] ?? [];
    return {
      head: branch, han: jj.han ?? null, oh,
      chips: [`${oh} · 지지`, `${jj.animal ?? BRANCH_DATA[branch].animal}띠`],
      blocks: [
        { label: `십신 — ${sipJi ?? ''}`, text: SIPSIN_GLOSS[sipJi ?? ''] ?? '' },
        { label: `${label} · 지지`, text: ROLE_GLOSS[label] ?? '' },
        { label: '지장간', text: '이 지지 속에 숨은 천간: ' + jijangItems.map(j => `${j.stem}(${POS_LABEL[j.pos]})`).join(' · ') },
      ],
    };
  }


  return (
    <>
      <HanjiPanel>
        <HanjiChapter mark="長短" title="강점과 주의" />
        <div style={{ marginTop: 14 }}>
          <HanjiRows nameWidth={48} items={[
            { key: 'a', name: '강점', desc: <span style={{ ...HANJI_TYPE.body, color: HANJI.ink }}>{traits.line}</span> },
            { key: 'b', name: '주의', desc: <span style={{ ...HANJI_TYPE.body, color: HANJI.ink }}>{traits.caution}</span> },
          ]} />
        </div>
      </HanjiPanel>

      {sinsalItems.length > 0 && (
        <HanjiPanel>
          <HanjiChapter mark="神殺" title={`타고난 표시 ${sinsalItems.length}가지`} />
          <HanjiNote style={{ marginTop: 10 }}>여덟 글자의 조합에서 나오는 성향 표시(신살)예요. 오른쪽 작은 글자는 그 표시가 걸린 자리예요.</HanjiNote>
          <div style={{ marginTop: 10 }}>
            <HanjiRows nameWidth={104} items={sinsalItems.map(x => ({
              key: x.name, name: x.name,
              tail: [...new Set(sinsal.filter(y => y.name === x.name).flatMap(y => y.branches))].join('·'),
              desc: SINSAL_PLAIN[x.name],
            }))} />
          </div>
        </HanjiPanel>
      )}

      <HanjiPanel>
        <HanjiChapter mark="格局" title="전문 정보" />
        <p style={{ ...HANJI_TYPE.desc, margin: '12px 0 0' }}>
          기운이 {bodyPlain}({bodyLabel})이고, 사주의 큰 틀은 {geokGuk.name}이에요. 이름을 누르면 뜻을 볼 수 있어요.
        </p>
        <button type="button" onClick={() => setShowExpert(v => !v)} aria-expanded={showExpert} style={hanjiFold()}>
          {showExpert ? '접기 ▴' : '격국 · 용신 · 지장간 · 운성 보기 ▾'}
        </button>
        {showExpert && (
          <>
            <HanjiRows nameWidth={92} items={[
              { key: '격국', name: <Term termKey="격국" onOpen={openDetail}>격국</Term>,
                desc: <><b style={{ color: HANJI.ink }}>{geokGuk.name}</b> · {geokGuk.confidence === 'deterministic' ? '사주의 큰 틀이에요' : '사주의 큰 틀로 짐작한 거예요'}</> },
              { key: '용신', name: <Term termKey="용신 / 기신" onOpen={openDetail}>용신 · 기신</Term>,
                desc: yongSin.yongsin
                  ? <><b style={{ color: HANJI.ink }}>{yongSin.yongsin}{yongSin.present ? '' : '(사주에 없음)'} / {yongSin.gisin}</b> · 균형을 잡는 쪽과 흔드는 쪽이에요</>
                  : <><b style={{ color: HANJI.ink }}>{yongSin.label}</b> · 하나로 정하기 어려운 사주예요</> },
              { key: '신강약', name: <Term termKey="신강약" onOpen={openDetail}>신강약</Term>,
                desc: <><b style={{ color: HANJI.ink }}>{bodyLabel}</b> · 나와 같은 기운이 {selfRatio}%예요</> },
            ]} />

            <HanjiTable style={{ marginTop: 16 }}>
              <div style={rowGrid}>
                <div />
                {pillarsAll.map(p => (
                  <div key={p.label} style={{ ...hanjiCell({ self: p.isSelf }), padding: '10px 0' }}>
                    <span style={{ ...HANJI_TYPE.tail, color: p.isSelf ? HANJI.seal : HANJI.ink3 }}>{p.label}</span>
                    <span style={{ display: 'block', fontFamily: HANJI.serif, fontSize: 16, fontWeight: 700, color: HANJI.ink }}>{p.stem}{p.branch}</span>
                  </div>
                ))}
              </div>
              <div style={rowGrid}>
                <GutterTerm>운성</GutterTerm>
                {pillarsAll.map(p => {
                  // 일간 기준(봉법) — 사이트 전체가 같은 방식으로 센다 (lib/saju/unsung)
                  const u = unsungByDayStem(fp.day.stem, p.branch as Branch);
                  return (
                    <div key={p.label} style={hanjiCell({ self: p.isSelf, top: true })}>
                      <span style={{ fontFamily: HANJI.sans, fontSize: 14.5, color: HANJI.ink }}>{u}</span>
                      <span style={{ ...HANJI_TYPE.tail, display: 'block', marginTop: 2, wordBreak: 'keep-all' }}>{UNSUNG_PLAIN[u]}</span>
                    </div>
                  );
                })}
              </div>
              <div style={rowGrid}>
                <GutterTerm>지장간</GutterTerm>
                {pillarsAll.map(p => {
                  const jj = JIJANGGAN[p.branch as Branch] ?? [];
                  return (
                    <div key={p.label} style={hanjiCell({ self: p.isSelf, top: true })}>
                      {jj.map((hs, k) => (
                        <div key={k} style={{ display: 'flex', alignItems: 'baseline', gap: 5, justifyContent: 'center', padding: '2px 0' }}>
                          <span style={{ fontFamily: HANJI.serif, fontSize: 16, fontWeight: 600, color: HANJI.ink }}>{hs.stem}</span>
                          <span style={HANJI_TYPE.tail}>{POS_LABEL[hs.pos][0]}</span>
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
              <div style={rowGrid}>
                <GutterTerm>통근</GutterTerm>
                {pillarsAll.map(p => {
                  const roots = findRoots(p.stem as Stem, allBranches);
                  return (
                    <div key={p.label} style={hanjiCell({ self: p.isSelf, top: true })}>
                      <span style={{ fontFamily: HANJI.sans, fontSize: 14.5, color: roots.length ? HANJI.ink : HANJI.ink4 }}>{roots.length ? roots.map(r => r.branch).join(' ') : '없음'}</span>
                    </div>
                  );
                })}
              </div>
            </HanjiTable>
            <HanjiNote style={{ marginTop: 8 }}>운성은 일간 기준으로 셌어요. 지장간의 여·중·정은 가지 속에 든 기운의 순서예요.</HanjiNote>

            <div style={{ marginTop: 14 }}>
              <HanjiRows nameWidth={64} items={[
                { key: '사령신', name: <Term termKey="사령신" onOpen={openDetail}>사령신</Term>,
                  desc: `${strengths.salyeong.stem}(${strengths.salyeong.element}) ${POS_LABEL[strengths.salyeong.pos]} · 태어난 달을 이끄는 기운이에요` },
                ...(hapParts.length > 0 ? [{ key: '합충', name: <Term termKey="합충" onOpen={openDetail}>합충</Term>, desc: hapParts.join(' / ') }] : []),
                { key: '공망', name: <Term termKey="공망" onOpen={openDetail}>공망</Term>, desc: `${gongmang.join(' · ')} · 비어 있는 자리예요` },
              ]} />
            </div>
          </>
        )}
      </HanjiPanel>
    </>
  );
}

// ── OhaengTab ──
const OH_MEAN: Record<string, string> = {
  목: '배우고 자라고 넓히는 기운이에요. 나무처럼 위로 뻗으려 해요.',
  화: '드러내고 표현하는 기운이에요. 등불처럼 주변을 밝혀요.',
  토: '버티고 중재하는 기운이에요. 흩어진 걸 모아 현실로 만들어요.',
  금: '정하고 정리하는 기운이에요. 쇠처럼 끊을 건 끊고 다듬어요.',
  수: '생각하고 맞춰 가는 기운이에요. 물처럼 낮은 곳으로 흘러요.',
};

function OhaengTab({ result }: { result: SajuUIResult }) {
  const { openDetail } = useContext(SajuUICtx);
  const { elements } = result;
  const total = elements.reduce((s, e) => s + e.count, 0);
  const OH_ORDER: Element[] = ['목','화','토','금','수'];

  // 가장 많은 오행과 용신 찾기
  const topEl = elements.reduce((a, b) => a.count > b.count ? a : b);
  // 합이 100 이 되게 한 번에 반올림한다 — 따로 반올림하면 38+25+25+13=101 이 나왔다 (verdict.roundShares)
  const shares = roundShares(OH_ORDER.map(oh => elements.find(el => el.el === oh)?.count ?? 0));
  const shareOf = (oh: string) => shares[OH_ORDER.indexOf(oh as Element)] ?? 0;
  const { yongSin } = result.advanced;

  return (
    <HanjiPanel>
      <HanjiChapter mark="五行" title="다섯 기운의 균형" />
      <HanjiLead sub={<>
        <b style={{ color: HANJI.ink }}>{HANJI_EL[topEl.el as Element].plain}({topEl.el})</b> 기운이 {shareOf(topEl.el)}%로 가장 많아요.{' '}
        {yongSin.yongsin
          ? <>균형을 잡아 주는 기운(<Term termKey="용신" onOpen={openDetail}>용신</Term>)은 <b style={{ color: HANJI.ink }}>{HANJI_EL[yongSin.yongsin as Element]?.plain ?? yongSin.yongsin}({yongSin.yongsin})</b>{josa(yongSin.yongsin, '이에요', '예요')}. 이 기운을 쓰는 일을 일부러 늘리면 흐름이 풀리기 쉬워요.</>
          : /종격/.test(yongSin.label)
            ? '한 기운이 압도적으로 많아서(종격), 그 흐름을 따라가는 쪽이 맞는 사주예요.'
            : '다섯 가지가 한쪽으로 크게 기울지 않아서(중화), 균형을 잡아 줄 기운(용신)을 딱 하나로 고르기 어려운 사주예요.'}
      </>}>
        {HANJI_EL[topEl.el as Element].plain} 기운이 가장 많은 사주
      </HanjiLead>
      <div style={{ marginTop: 22 }}>
        {OH_ORDER.map(oh => {
          const e = elements.find(el => el.el === oh);
          const pct = shareOf(oh);
          return (
            <div key={oh} style={{ display: 'grid', gridTemplateColumns: '52px minmax(0, 1fr)', gap: 14, alignItems: 'start', padding: '13px 0' }}>
              <div style={{ textAlign: 'center' }}>
                {/* 다섯 기운 그림 — HanjiFiveElements 와 같은 그림 (없는 기운은 옅게) */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`${SUMUK}/el-${HANJI_EL[oh].file}.webp`} alt="" width={52} height={52} style={{ display: 'block', width: 52, height: 52, objectFit: 'contain', margin: '0 auto', opacity: (e?.count ?? 0) > 0 ? 1 : 0.26, filter: (e?.count ?? 0) > 0 ? undefined : 'grayscale(1)' }} />
                <div style={{ ...HANJI_TYPE.tail, marginTop: 4 }}><span style={{ color: HANJI_EL[oh].ink, fontFamily: HANJI.serif, fontWeight: 700 }}>{HANJI_EL[oh].hanja}</span> {HANJI_EL[oh].plain}</div>
              </div>
              <div style={{ minWidth: 0, paddingTop: 6 }}>
                <HanjiMeter value={pct} color={HANJI_EL[oh].ink} label={`${pct}%`} />
                <p style={{ ...HANJI_TYPE.desc, margin: '8px 0 0' }}>{OH_MEAN[oh]}</p>
                {e?.comment && <p style={{ ...HANJI_TYPE.sub, margin: '4px 0 0' }}>{e.comment}</p>}
              </div>
            </div>
          );
        })}
      </div>
    </HanjiPanel>
  );
}

// ── DaeunTab ──
function DaeunTab({ result }: { result: SajuUIResult }) {
  const { openDetail } = useContext(SajuUICtx);
  const { pillars: fp } = result;
  const dm = fp.day.stem;
  const currentYear = kstYear(); // AI 풀이(세운)와 같은 KST 연도
  const birthYear = fp.trace.birthYear ?? result.birth?.year ?? fp.trace.sajuYear;
  const ageAt = (y: number) => y - birthYear; // 그해 만 나이

  const daeunList = fp.daeun;
  const currentIdx = daeunList.findIndex(d => currentYear >= d.startYear && currentYear < d.startYear + 10);
  const currentDaeun = currentIdx >= 0 ? daeunList[currentIdx] : null;

  return (
    <HanjiPanel>
      <HanjiChapter mark="大運" title="10년마다 바뀌는 흐름" />
      {currentDaeun ? (() => {
        const ss = getSipshin(dm, currentDaeun.pillar.stem);
        const ageInDaeun = currentYear - currentDaeun.startYear;
        return (
          <>
            <HanjiLead sub={<>
              {currentDaeun.startYear}년부터 {currentDaeun.startYear + 9}년까지, 만 {ageAt(currentDaeun.startYear)}세에서 {ageAt(currentDaeun.startYear) + 9}세 사이예요.{' '}
              나를 기준으로 보면 &lsquo;{SIPSHIN_PLAIN_TAB[ss] ?? ss}&rsquo; 기운({ss})이 10년 동안 바탕에 깔려요.
            </>}>
              지금은 {currentDaeun.pillar.stem}{currentDaeun.pillar.branch} 대운 {ageInDaeun + 1}년째
            </HanjiLead>
            <div style={{ marginTop: 14 }}>
              <HanjiMeter value={((ageInDaeun + 0.5) / 10) * 100} color={HANJI.seal} label={`10년 중 ${ageInDaeun + 1}년째`} />
            </div>
          </>
        );
      })() : (
        <HanjiLead sub={daeunList.length > 0 ? `첫 대운은 ${daeunList[0].startYear}년, 만 ${ageAt(daeunList[0].startYear)}세에 시작해요.` : undefined}>아직 첫 대운 전</HanjiLead>
      )}
      <HanjiNote style={{ marginTop: 18 }}>
        <Term termKey="대운" onOpen={openDetail}>대운</Term>은 10년 단위로 바뀌는 큰 흐름이에요. 줄을 누르면 그 10년의 글자 뜻을 볼 수 있어요.
      </HanjiNote>

      <HanjiTable style={{ marginTop: 10 }}>
        {daeunList.map((d, i) => {
          const se = STEM_DATA[d.pillar.stem];
          const be = BRANCH_DATA[d.pillar.branch];
          const ss = getSipshin(dm, d.pillar.stem);
          const bs = getBranchSipshin(dm, d.pillar.branch);
          const isCurrent = i === currentIdx;
          const isPast = currentYear >= d.startYear + 10;
          const startYear = d.startYear;
          const a0 = ageAt(startYear);
          return (
            <button type="button" key={d.startAge}
              onClick={() => openDetail({
                head: `${d.pillar.stem}${d.pillar.branch}`, han: null, oh: se.element,
                chips: [`${startYear}~${startYear + 9}년`, `만 ${a0}~${a0 + 9}세`, isCurrent ? '현재 대운' : isPast ? '지난 대운' : '다가올 대운'],
                blocks: [
                  { label: `천간 ${d.pillar.stem} (${ss})`, text: CHEONGAN_DATA[d.pillar.stem]?.img ?? se.image },
                  { label: `지지 ${d.pillar.branch} (${bs})`, text: `${be.element} · ${be.animal}` },
                ],
              })}
              style={{ width: '100%', display: 'grid', gridTemplateColumns: '92px 64px minmax(0, 1fr) auto', gap: 10, alignItems: 'center', textAlign: 'left',
                minHeight: 58, padding: '8px 8px', border: 'none', borderTop: i ? `1px solid ${HANJI.rule}` : 'none', cursor: 'pointer',
                background: isCurrent ? HANJI.paperLight : 'transparent', opacity: isPast ? 0.5 : 1 }}>
              <span>
                <span style={{ ...HANJI_TYPE.tail, display: 'block', color: isCurrent ? HANJI.seal : HANJI.ink2, fontVariantNumeric: 'tabular-nums' }}>{startYear}~{startYear + 9}</span>
                <span style={{ ...HANJI_TYPE.tail, display: 'block' }}>만 {a0}~{a0 + 9}세</span>
              </span>
              <span style={{ fontFamily: HANJI.serif, fontSize: 22, fontWeight: 700, color: HANJI.ink, whiteSpace: 'nowrap' }}>{d.pillar.stem}{d.pillar.branch}</span>
              <span style={{ ...HANJI_TYPE.tail, color: HANJI.ink2 }}>{ss} · {bs}</span>
              {isCurrent ? <HanjiTag>지금</HanjiTag> : <span aria-hidden style={{ ...HANJI_TYPE.tail, color: HANJI.ink4 }}>›</span>}
            </button>
          );
        })}
      </HanjiTable>
    </HanjiPanel>
  );
}

// ── OlhaeTab ──
function OlhaeTab({ result }: { result: SajuUIResult }) {
  const dm = result.pillars.day.stem;
  const currentYear = kstYear(); // AI 풀이(세운)와 같은 KST 연도

  const { stem: curStem, branch: curBranch } = seyunPillar(currentYear);
  const { stem: nextStem, branch: nextBranch } = seyunPillar(currentYear + 1);


  const curSipGan  = getSipshin(dm, curStem);
  const nextSipGan = getSipshin(dm, nextStem);
  // 그해 천간이 나에게 무엇인지(십신)로 한 줄 — 모든 사람에게 같은 문장을 보여 주던 자리
  const curFlow  = yearFlow(dm, currentYear);
  const nextFlow = yearFlow(dm, currentYear + 1);

  return (
    <HanjiPanel>
      <HanjiChapter mark="歲運" title="올해와 내년" />
      <div style={{ marginTop: 20, display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', gap: 18, alignItems: 'center' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontFamily: HANJI.serif, fontSize: 60, fontWeight: 700, lineHeight: 1.05, color: HANJI.ink }}>{STEM_DATA[curStem].hanja}{BRANCH_DATA[curBranch].hanja}</div>
          <div style={{ ...HANJI_TYPE.tail, marginTop: 4, color: HANJI.ink2 }}>{currentYear}년 · {curStem}{curBranch}</div>
        </div>
        <div style={{ minWidth: 0 }}>
          <HanjiTag>올해</HanjiTag>
          <h3 style={{ ...HANJI_TYPE.title, margin: '8px 0 0' }}>{curFlow.phrase}</h3>
        </div>
      </div>
      <p style={{ ...HANJI_TYPE.body, margin: '18px 0 0' }}>
        올해는 <b style={{ color: HANJI.ink }}>{curStem}{curBranch}</b>년이에요.{' '}
        나를 기준으로 보면 &lsquo;{SIPSHIN_PLAIN_TAB[curSipGan] ?? curSipGan}&rsquo; 기운({curSipGan})이 들어와요.
      </p>

      <div style={{ marginTop: 30, padding: '16px 18px', background: HANJI.paperLight, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: 14, alignItems: 'center' }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ ...HANJI_TYPE.tail, color: HANJI.seal }}>내년 미리 보기 · {currentYear + 1}년</div>
          <div style={{ ...HANJI_TYPE.strong, fontWeight: 700, marginTop: 4 }}>{nextFlow.phrase}</div>
          <div style={{ ...HANJI_TYPE.sub, marginTop: 2 }}>&lsquo;{SIPSHIN_PLAIN_TAB[nextSipGan] ?? nextSipGan}&rsquo; 기운({nextSipGan})이 들어와요</div>
        </div>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontFamily: HANJI.serif, fontSize: 30, fontWeight: 700, lineHeight: 1.1, color: HANJI.ink }}>{STEM_DATA[nextStem].hanja}{BRANCH_DATA[nextBranch].hanja}</div>
          <div style={HANJI_TYPE.tail}>{nextStem}{nextBranch}</div>
        </div>
      </div>
    </HanjiPanel>
  );
}

// ── GunghapTab ──
// 궁합 페이지·서버와 같은 궁합 엔진(analyzeCompat)으로 점수를 낸다. 예전엔 일간 오행 하나만 비교하는
// 별도 표(getCompat)를 써서 같은 두 사람이 이 탭과 궁합 페이지에서 다른 결과를 받았다.
function GunghapTab({ result }: { result: SajuUIResult }) {
  const [form, setForm] = useState<CompatPersonForm>({ ...COMPAT_PERSON_DEFAULTS });
  const [relation, setRelation] = useState<CompatRelation>('lover');
  const [res, setRes] = useState<CompatAnalysis | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function check() {
    const bad = compatFormError(form, '상대');
    if (bad) { setErr(bad); return; }
    setErr(null);
    const y = parseInt(form.year, 10), mm = parseInt(form.month, 10), d = parseInt(form.day, 10);
    // 궁합 화면과 같은 시·분 (시진 표의 가운데 시각). 분을 버리면 같은 두 사람이 탭과 궁합 화면에서 다른 점수를 받는다
    const { hour, minute } = compatHourMinute(form);
    const sexB = form.sex as 'male' | 'female';
    const index = await loadSeolgi();
    const fp2 = computeFourPillars(index, fromKST(y, mm, d, hour, minute), sexB);
    const { analysis } = analyzeCompat(result.pillars, fp2, { relation, sexA: result.birth?.sex, sexB });
    setRes(analysis);
  }

  // 계산 편 순서: 표식 + 이름 → 한 줄 → 입력(또는 결과) → 다음 할 일
  return (
    <HanjiPanel>
      <HanjiChapter mark="宮合" title="두 사람 궁합" />
      <HanjiLead sub={res ? undefined : '상대의 생년월일을 넣으면 두 사람이 어떻게 맞는지 바로 보여 드려요.'}>
        {res ? `${RELATION_LABEL[relation]} 궁합 ${res.score}점, ${res.level}` : '누구와 맞춰 볼지 고르기'}
      </HanjiLead>
      {!res ? (
        <div style={{ marginTop: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {(Object.keys(RELATION_LABEL) as CompatRelation[]).map(r => (
              <button key={r} type="button" onClick={() => setRelation(r)} aria-pressed={relation === r} style={hanjiChoice(relation === r)}>
                {RELATION_LABEL[r]}
              </button>
            ))}
          </div>
          <CompatPersonInput idPrefix="gh" label="상대" form={form} onChange={setForm} showName={false} />
          {err && <p role="alert" style={{ ...HANJI_TYPE.desc, margin: 0, fontWeight: 700, color: HANJI.ink }}>{err}</p>}
          <GoldButton onClick={() => { void check(); }}>궁합 보기</GoldButton>
        </div>
      ) : (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} style={{ marginTop: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ ...HANJI_BOX, textAlign: 'center' }}>
            <div style={HANJI_TYPE.tail}>{RELATION_LABEL[relation]} 궁합</div>
            <div style={{ fontFamily: HANJI.serif, fontSize: 44, fontWeight: 700, lineHeight: 1.15, color: HANJI.ink, fontVariantNumeric: 'tabular-nums' }}>
              {res.score}<span style={{ fontSize: 18, fontWeight: 700 }}>점</span>
            </div>
            <div style={HANJI_TYPE.strong}>{res.level}</div>
            <CompatPair a={res.stems} b={res.dayBranches} nameA="나" nameB="상대" />
          </div>
          <CompatPlainPanel analysis={res} nameA="나" nameB="상대" />
          <Link href="/saju/compat" style={{ ...hanjiButton(false), display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none' }}>
            두 사람 궁합 풀이 글로 보기
          </Link>
          <button type="button" onClick={() => setRes(null)} style={{ ...hanjiFold(), justifyContent: 'center' }}>
            다른 사람으로 다시 보기
          </button>
        </motion.div>
      )}
    </HanjiPanel>
  );
}

// ── ResultView ──
type TabId = ResultTab;

const TABS: { id: TabId; ko: string; mark?: string }[] = [
  { id: 'ai',      ko: '풀이',   mark: '✦' },
  { id: 'flow',    ko: '흐름',   mark: '↗' },
  { id: 'manse',   ko: '만세력' },
  { id: 'ohaeng',  ko: '오행' },
  { id: 'daeun',   ko: '대운' },
  { id: 'olhae',   ko: '올해' },
  { id: 'gunghap', ko: '궁합' },
];

interface ResultViewProps {
  result: SajuUIResult;
  defaultType?: ReadingType;
  cachedSections?: ReadingSection[] | null;
  cachedOldVoice?: boolean;
  onReadingId?: (id: string) => void;
  currentReadingId?: string | null;
  onReset: () => void;
  onShare: () => void;
  /** 풀이 공유 시트 — 저장된 풀이 id 와 지금 풀이 글의 표식(카드 캐시용)을 넘긴다 */
  onShareReading?: (version: string) => void;
  /** 내 결과일 때만 — 친구 궁합 링크 시트 열기 */
  onInvite?: () => void;
  /** 저장된 원국 스냅샷이 현재 엔진 계산과 다를 때 true — 배너 표시 */
  engineChanged?: boolean;
  /** false 면 AI 탭에 PreviewGate (비로그인 미리보기) */
  loggedIn?: boolean;
  onLogin?: () => void;
}

/** 종합 풀이와 오늘·연애·직업 모두 한지 화면. 뼈대는 같고 표지 다음에 오는 계산 편이 다르다 */
function ResultView(props: ResultViewProps) {
  return (props.defaultType ?? 'full') === 'full' ? <FullResultView {...props} /> : <ClassicResultView {...props} />;
}

/**
 * 종합 풀이 결과 — 한지 디자인 (2026-12-23). 먹색 표지 → 명식 → 인생 주가 → 팩폭 → 탭(풀이·흐름·만세력…).
 * 사이트 테마와 상관없이 한지색이다: data-theme="light" 로 안에 든 옛 부품(탭 내용·버튼 줄)도 밝게 그린다.
 * "중요한 날" 은 흐름 탭 맨 위로 옮겼다 — 풀이를 읽기 전에 날짜 고르는 도구가 먼저 나오던 것.
 */
function FullResultView({ result, cachedSections, cachedOldVoice = false, onReadingId, currentReadingId, onReset, onShare, onShareReading, onInvite, engineChanged = false, loggedIn = true, onLogin }: ResultViewProps) {
  const m = useIsMobile();
  const visibleTabs = NATAL_FEATURES.full.ui.tabs;
  const [tab, setTab] = useState<TabId>('ai');
  const [detail, setDetail] = useState<DetailPayload | null>(null);
  useEffect(() => {
    const b = result.birth;
    if (!b) return;
    rememberMyChart({ fp: result.pillars, sex: b.sex, applyHapHwa: b.applyHapHwa, label: `${b.year}년 ${b.month}월 ${b.day}일생` });
  }, [result]);
  const { birth, pillars: fp, sipshinMap } = result;
  const totalTitle = (secs: ReadingSection[] | null | undefined) => secs?.find(x => x.label === '총평')?.title ?? null;
  const [heroTitle, setHeroTitle] = useState<string | null>(() => totalTitle(cachedSections));
  const [secsVersion, setSecsVersion] = useState<string | null>(() => cachedSections?.length ? sectionsVersion(cachedSections) : null);
  const onSections = useCallback((secs: ReadingSection[]) => { setHeroTitle(totalTitle(secs)); setSecsVersion(secs.length ? sectionsVersion(secs) : null); }, []);
  const shareReading = currentReadingId && secsVersion && onShareReading ? () => onShareReading(secsVersion) : undefined;
  const ctx = useMemo(() => ({ m, openDetail: setDetail }), [m]);
  const data = useMemo(() => buildHanjiData(fp, birth?.sex ?? null, birth?.applyHapHwa ?? false), [fp, birth]);
  const hourLabel = birth ? (birth.hour === null ? '시간 모름' : `${birth.hour}:${String(birth.minute).padStart(2, '0')}`) : '';
  const title = loggedIn || !birth ? heroTitle : null;
  const G = HANJI.gutter;

  const tapPillar = (palace: '시' | '일' | '월' | '년', part: 'stem' | 'branch') => {
    const key = { 시: 'hour', 일: 'day', 월: 'month', 년: 'year' }[palace] as 'hour' | 'day' | 'month' | 'year';
    const pillar = fp[key];
    if (!pillar) return;
    const label = `${palace}주`;
    setDetail(part === 'stem'
      ? buildGanPayload(label, pillar, palace === '일' ? '일간' : sipshinMap[`${key}Stem`])
      : buildJiPayload(label, pillar, sipshinMap[`${key}Branch`]));
  };

  const actions: { label: string; action: () => void; primary?: boolean }[] = birth ? [
    ...(shareReading
      ? [{ label: '풀이 공유 · PDF', action: shareReading, primary: true }, { label: '일주 카드', action: onShare }]
      : [{ label: '카드로 공유', action: onShare, primary: true }]),
    ...(onInvite ? [{ label: '친구와 궁합', action: onInvite }] : []),
    { label: '2027 운세 카드', action: () => {
      const code = wrappedCode(wrappedOf(
        flowInputFromChart(analyzeChart(fp, { applyHapHwa: birth.applyHapHwa ?? false }), birth.sex), fp.day.branch));
      try { localStorage.setItem(WRAPPED_MINE_KEY, code); } catch { /* ignore */ }
      track('saju_wrapped_make', { via: 'result' });
      window.location.href = wrappedPagePath(code);
    } },
    ...(onInvite ? [{ label: '단톡방 궁합', action: () => {
      try { sessionStorage.setItem(GROUP_ME_KEY, JSON.stringify({ year: birth.year, month: birth.month, day: birth.day, name: birth.name })); } catch { /* ignore */ }
      window.location.href = '/saju/group';
    } }] : []),
  ] : [];

  return (
    <SajuUICtx.Provider value={ctx}><HanjiCtx.Provider value={true}>
      <div data-theme="light" style={{ background: HANJI.paperDeep, color: HANJI.ink, minHeight: '100vh', paddingTop: m ? 56 : 64,
        ...HANJI_VARS, ['--sj-accent' as string]: EL_VAR[STEM_DATA[result.dayMaster.stem as Stem].element] } as React.CSSProperties}>
        <style>{HANJI_TAB_CSS + GUIDE_AS_COLUMN_CSS}</style>
        <div style={{ maxWidth: HANJI.pageMax, margin: '0 auto', background: HANJI_PAPER, boxShadow: '0 0 60px rgba(31,27,23,0.10)', minHeight: '100vh', paddingBottom: 56 }}>

          <HanjiCover data={data}
            headline={title}
            sub={title ? data.traits.line : null}
            meta={birth ? (
              <>
                <b style={{ fontWeight: 600, color: HANJI.onNight }}>{birth.name || '내 사주'}</b><br />
                {birth.year}. {birth.month}. {birth.day}. {hourLabel} · {birth.sex === 'male' ? '남' : '여'}<br />
                <button onClick={onReset} style={{ marginTop: 2, padding: '6px 0', minHeight: 32, background: 'transparent', border: 'none', cursor: 'pointer',
                  fontFamily: SANS, fontSize: 13.5, color: HANJI.onNight2, textDecoration: 'underline', textUnderlineOffset: 3 }}>다시 입력</button>
              </>
            ) : '공유받은 사주'}
            action={!birth ? (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button onClick={onReset} style={{ ...hanjiButton(true), flex: '1 1 auto', background: HANJI.onNight, color: HANJI.night, borderColor: HANJI.onNight }}>내 사주도 보기</button>
                <button onClick={onShare} style={{ ...hanjiButton(false), color: HANJI.onNight, borderColor: 'rgba(239,232,216,0.5)' }}>카드로 공유</button>
              </div>
            ) : null} />

          {/* 원국 자체에 영향을 준 계산 조건 */}
          {(fp.trace.tzAdjust || fp.trace.boundaryCaution || engineChanged) && (
            <div style={{ padding: `18px ${G}px 0`, display: 'flex', flexDirection: 'column', gap: 6, fontFamily: SANS, fontSize: 13.5, lineHeight: 1.65, color: HANJI.ink2, wordBreak: 'keep-all' }}>
              {fp.trace.tzAdjust && <p style={{ margin: 0 }}>ⓘ {fp.trace.tzAdjust}. 입력하신 시각을 당시 시계 기준으로 바꿔서 계산했어요.</p>}
              {fp.trace.boundaryCaution && <p style={{ margin: 0 }}>ⓘ 절기가 바뀌는 때에 태어나서 월주가 달라질 수 있어요.</p>}
              {engineChanged && <p style={{ margin: 0 }}>ⓘ 계산 규칙이 바뀌어서, 지금 보시는 원국은 풀이받으실 당시 기준이에요. 최신 계산으로 보려면 아래에서 다시 풀이받아 주세요.</p>}
            </div>
          )}

          {/* 건너뛰기 줄 — 연애·직업 화면에는 있는데 가장 긴 종합에는 없었다. 산 사람도 표지·여덟 글자·인생 흐름·팩폭을 지나야 풀이가 나왔다 (2026-12-24 사용자 비평 3차, 플랜 P4) */}
          <nav aria-label="이 화면에서 바로 가기" style={{ padding: `14px ${G}px 0`, display: 'flex', gap: 8 }}>
            {[['#saju-full-reading', '풀이'], ['#saju-full-stock', '인생 주가'], ['#saju-full-chart', '여덟 글자']].map(([href, label]) => (
              <a key={href} href={href} onClick={href === '#saju-full-reading' ? () => setTab('ai') : undefined}
                style={{ ...hanjiChoice(false), flex: '1 1 0', minHeight: 40, fontSize: 14.5, textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{label}</a>
            ))}
          </nav>

          <HanjiSection first id="saju-full-chart">
            <HanjiChapter mark="命式" title="타고난 여덟 글자" />
            <div style={{ marginTop: 22 }}><HanjiPillars data={data} onTap={tapPillar} /></div>
            <p style={{ margin: '8px 0 0', textAlign: 'right', fontFamily: SANS, fontSize: 12, color: HANJI.ink4 }}>글자를 누르면 뜻을 볼 수 있어요</p>
            <HanjiIljuAnimal data={data} />
          </HanjiSection>

          <HanjiSection bleed id="saju-full-stock"><HanjiStock data={data} /></HanjiSection>
          <HanjiSection><HanjiRoast data={data} /></HanjiSection>

          {/* 탭 — 글자만, 고른 탭 아래 붉은 줄 */}
          {/* 일곱 탭이 폰 폭에 다 들어오게 — 마지막 "궁합" 이 화면 끝에 반쯤 잘려 있었다 */}
          <div id="saju-full-reading" role="tablist" style={{ display: 'flex', padding: `0 ${G - 8}px`, borderBottom: `1px solid ${HANJI.rule}`, overflowX: 'auto', scrollbarWidth: 'none', scrollMarginTop: 72 }}>
            {visibleTabs.map(id => TABS.find(t => t.id === id)!).map(t => {
              const on = tab === t.id;
              return (
                <button key={t.id} role="tab" aria-selected={on} onClick={() => setTab(t.id)}
                  style={{ flex: '1 0 auto', minHeight: 48, padding: '0 6px', background: 'transparent', border: 'none', cursor: 'pointer', whiteSpace: 'nowrap',
                    fontFamily: SERIF, fontSize: 14.5, fontWeight: on ? 700 : 500, color: on ? HANJI.ink : HANJI.ink3,
                    boxShadow: on ? `inset 0 -3px 0 ${HANJI.seal}` : 'none' }}>
                  {t.ko}
                </button>
              );
            })}
          </div>

          {/* 풀이는 탭과 무관하게 늘 마운트 — 다른 탭을 보는 동안 뒤에서 미리 쓴다 */}
          <div style={{ display: tab === 'ai' ? 'block' : 'none', padding: `${HANJI.sectionPad}px ${G}px 0` }}>
            {!loggedIn && birth
              ? <PreviewGate type="full" onLogin={() => onLogin?.()} />
              : <ReadingTab birth={birth} initialType="full"
                  cachedSections={cachedSections} cachedOldVoice={cachedOldVoice} onReadingId={onReadingId} onShare={onShare} onShareReading={shareReading}
                  onSections={onSections} hanji={data} />}
            {loggedIn && birth && <NextReadings type="full" />}
          </div>
          {tab !== 'ai' && (
            <motion.div key={tab} className="hj-tab" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.15 }}
              style={{ padding: `36px ${G}px 0`, display: 'flex', flexDirection: 'column', gap: 0 }}>
              {tab === 'flow'    && <ImportantDayCard fp={fp} sex={birth?.sex ?? null} applyHapHwa={birth?.applyHapHwa ?? false} m={m} />}
              {tab === 'flow'    && <FlowTab fp={fp} sex={birth?.sex ?? null} applyHapHwa={birth?.applyHapHwa ?? false} m={m} />}
              {tab === 'manse'   && <ManseTab result={result} />}
              {tab === 'ohaeng'  && <OhaengTab result={result} />}
              {tab === 'daeun'   && <DaeunTab result={result} />}
              {tab === 'olhae'   && <OlhaeTab result={result} />}
              {tab === 'gunghap' && <GunghapTab result={result} />}
            </motion.div>
          )}

          {/* 공유·다른 화면으로 가는 버튼 — 여덟 글자 바로 아래에 있으면 읽는 흐름이 끊겨서 맨 끝에 둔다 (2026-12-24 사용자 의견).
              풀이 탭 끝에는 이미 '풀이 공유 · PDF 저장'이 있으니 여기서는 그 버튼을 다시 내지 않는다 */}
          {birth && <EndLinks actions={actions} showPrimary={!loggedIn} dogam />}
        </div>
      </div>
      <DetailSheet data={detail} onClose={() => setDetail(null)} />
    </HanjiCtx.Provider></SajuUICtx.Provider>
  );
}

/**
 * 결과 화면이 서 있는 동안 아래 안내 칸(SajuGuide — 입력 화면에 맞춘 1152 폭)을 결과와 같은 720 기둥으로 좁힌다.
 * 안내는 서버가 그려서 결과가 떴는지 모른다. 넓은 채로 두면 본문보다 양옆으로 튀어나왔다 (2026-12-29 사용자: "배치가 서로 안 맞는다")
 */
// 안쪽 여백은 Tailwind 의 !px-10(40)이 이겨서(레이어 안의 important 가 더 세다) 글을 그 차이만큼 바깥으로 당겨 본문 시작선에 맞춘다
const GUIDE_AS_COLUMN_CSS = `div.hj-paper-col{max-width:${HANJI.pageMax}px!important}@media(min-width:761px){div.hj-paper-col>*{margin-left:-${40 - HANJI.gutter}px!important;margin-right:-${40 - HANJI.gutter}px!important}}`;

/** 표지 왼쪽 위 작은 한자 — 무슨 풀이인지. 곁에 한글 이름(표지 부제)을 같이 둔다 */
const TOPIC_KICKER: Record<ReadingType, string> = { full: '綜合四柱', today: '今日四柱', love: '戀愛運', career: '職業財物' };

/**
 * 오늘의 사주 계산 편 — 오늘 일진과 내 일주의 관계, 그리고 오늘의 운 카드 한 장.
 * 표식 + 이름 → 한 줄 결론 → 두 간지 → 설명 → 카드 → 풀이 열기. 전부 엔진 계산값이다 (AI 글 아님).
 */
function TodayDaySection({ data, me, todayOpen, onOpen, onFlip }: {
  data: HanjiData;
  /** 출생정보가 있는 내 결과일 때만 — 운 카드와 풀이 열기 버튼을 보인다 */
  me: { sex: 'male' | 'female'; applyHapHwa: boolean } | null;
  todayOpen: boolean; onOpen: () => void; onFlip: () => void;
}) {
  const now = kstDate();
  const today = dayPillarOf(now.year, now.month, now.day);
  const mine = data.fp.day;
  const relType = dayBranchRelation(today.branch, mine.branch).type;
  const rel = DAY_RELATION_REASON[relType === 'yukhap' || relType === 'samhap' || relType === 'chung' ? relType : 'neutral'];
  // 큰 제목은 오늘 카드와 같은 점수 등급에서 — 합·충은 그 아래 이유 한 줄로만 (verdict.ts)
  const meSex = me?.sex ?? null, meHap = me?.applyHapHwa ?? false;
  const tone = useMemo(() => {
    if (!meSex) return null;
    try {
      const chart = analyzeChart(data.fp, { applyHapHwa: meHap });
      return dayFlow(flowInputFromChart(chart, meSex), now.year, now.month)[now.day - 1].tone.total;
    } catch { return null; }
  }, [data.fp, meSex, meHap, now.year, now.month, now.day]);
  const ss = getSipshin(mine.stem, today.stem);
  const pair = (p: { stem: Stem; branch: Branch }, top: string, bottom: string) => (
    <div style={{ textAlign: 'center', minWidth: 0 }}>
      <div style={HANJI_TYPE.tail}>{top}</div>
      <div style={{ marginTop: 4, fontFamily: HANJI.serif, fontSize: 52, fontWeight: 700, lineHeight: 1.1, color: HANJI.ink }}>{STEM_DATA[p.stem].hanja}{BRANCH_DATA[p.branch].hanja}</div>
      <div style={{ ...HANJI_TYPE.sub, marginTop: 4, color: HANJI.ink2 }}>{bottom}</div>
    </div>
  );
  return (
    <HanjiSection>
      <HanjiChapter mark="日辰" title="오늘 일진과 내 일주" />
      <HanjiLead>{tone ? DAY_TITLE[tone] : '오늘 날과 내가 태어난 날'}</HanjiLead>
      <div style={{ marginTop: 24, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)', alignItems: 'center', gap: 10 }}>
        {pair(today, `오늘 ${now.month}월 ${now.day}일`, `${today.stem}${today.branch}일`)}
        {rel.tag ? <HanjiTag>{rel.tag}</HanjiTag> : <span aria-hidden style={{ ...HANJI_TYPE.tail, color: HANJI.ink4 }}>·</span>}
        {pair(mine, '내가 태어난 날', `${mine.stem}${mine.branch}일주`)}
      </div>
      <p style={{ ...HANJI_TYPE.desc, margin: '20px 0 0' }}>{rel.line}</p>
      <p style={{ ...HANJI_TYPE.desc, margin: '8px 0 0' }}>
        오늘 날의 윗글자 {today.stem}{josa(today.stem, '은', '는')} 나에게 {SIPSHIN_PLAIN_TAB[ss]} 기운({ss})이에요.
      </p>
      {me && (
        <>
          <p style={{ ...HANJI_TYPE.strong, margin: '32px 0 0' }}>오늘의 운 카드 한 장</p>
          <p style={{ ...HANJI_TYPE.desc, margin: '4px 0 0' }}>
            오늘 점수와 행운 색이 담긴 카드예요. 하루에 한 장씩 새로 나와요. 더 궁금하면 에너지·집중·주의 세 편으로 자세히 풀어 드려요.
          </p>
          <div style={{ marginTop: 20 }}>
            <TodayLuckCard me={{ fp: data.fp, sex: me.sex, applyHapHwa: me.applyHapHwa, label: '' }} onFlip={onFlip} />
          </div>
          {!todayOpen && (
            <button type="button" onClick={onOpen} style={{ ...hanjiButton(true), width: '100%', marginTop: 20 }}>오늘의 사주 풀이 보기</button>
          )}
        </>
      )}
    </HanjiSection>
  );
}

/**
 * 연애운 계산 편 — 배우자 자리(일지)에 놓인 기운, 인연의 글자가 몇 개인지, 사람 사이에서 드러나는 신살.
 * 인연의 글자는 TimingTimeline 과 같은 기준(여자 관성 · 남자 재성)이고 성별을 모르는 공유 화면에서는 뺀다.
 */
function LoveSeatSection({ data, sex }: { data: HanjiData; sex: 'male' | 'female' | null }) {
  const { fp, chart } = data;
  const branch = fp.day.branch, bd = BRANCH_DATA[branch];
  const ss = getBranchSipshin(fp.day.stem, branch);
  const star = sex === 'female'
    ? { of: ['정관', '편관'] as Sipshin[], line: '여자 사주에서는 나를 다스리는 기운(관성)이 인연의 글자예요.' }
    : sex === 'male'
    ? { of: ['정재', '편재'] as Sipshin[], line: '남자 사주에서는 내가 다루는 기운(재성)이 인연의 글자예요.' }
    : null;
  const n = star ? star.of.reduce((a, k) => a + (chart.tenGodCounts[k] ?? 0), 0) : 0;
  const rows = [
    { key: 'seat', name: '속마음 자리', desc: SIPSIN_GLOSS[ss] ?? '' },
    ...(star ? [{ key: 'star', name: '인연의 글자', desc: `${star.line} ${n > 0
      ? `나를 뺀 ${chart.elementTotal - 1}글자 가운데 ${n}글자예요.`
      : '여덟 글자에는 드러나 있지 않아요. 이 글자가 들어오는 때는 아래 시기 표에 나와요.'}` }] : []),
    ...relationSinsal(chart.sinsal, 3).map(s => ({ key: s.name, name: s.name, desc: s.line })),
  ];
  return (
    <HanjiSection>
      <HanjiChapter mark="配偶" title="배우자 자리" />
      <HanjiLead>배우자 자리의 기운, {SIPSHIN_PLAIN_TAB[ss]}</HanjiLead>
      <div style={{ marginTop: 14, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.05fr)', alignItems: 'center', gap: 4 }}>
        <div>
          <span style={{ display: 'block', fontFamily: HANJI.serif, fontSize: 76, fontWeight: 700, lineHeight: 1.05, color: HANJI_EL[bd.element].ink }}>{bd.hanja}</span>
          <span style={{ ...HANJI_TYPE.sub, display: 'block', marginTop: 6, color: HANJI.ink2 }}>{branch} · {bd.animal} · {HANJI_EL[bd.element].plain}</span>
          <p style={{ ...HANJI_TYPE.desc, margin: '10px 0 0' }}>
            태어난 날의 아랫글자가 속마음과 배우자 자리예요. 여기에 {ss}{josa(ss, '이', '가')} 놓여 있어요.
          </p>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={tintedAnimal(fp.day.stem, branch)} alt={`${bd.animal} 수묵 그림`} style={{ width: '112%', maxWidth: 'none', marginRight: '-12%', aspectRatio: '1 / 1' }} />
      </div>
      <div style={{ marginTop: 14 }}><HanjiRows nameWidth={96} items={rows} /></div>
    </HanjiSection>
  );
}

/** 직업·재물운 계산 편 — 여덟 글자에서 재물(재성)·자리(관성)·표현(식상) 글자가 몇 개인지. 그림은 종합 풀이 "일과 돈" 편과 같다 */
const WORK_GROUPS: { term: string; plain: string; of: Sipshin[] }[] = [
  { term: '재성', plain: '재물', of: ['편재', '정재'] },
  { term: '관성', plain: '자리', of: ['편관', '정관'] },
  { term: '식상', plain: '표현', of: ['식신', '상관'] },
];
function CareerGroupSection({ data }: { data: HanjiData }) {
  const counts = data.chart.tenGodCounts;
  const rows = WORK_GROUPS.map(g => ({ ...g, n: g.of.reduce((a, k) => a + (counts[k] ?? 0), 0) }));
  const max = Math.max(...rows.map(r => r.n));
  const tops = rows.filter(r => r.n === max);
  const title = max === 0 ? '일과 돈의 글자가 드러나지 않은 사주'
    : tops.length === rows.length ? '재물·자리·표현이 고른 사주'
    // 셋(재물·자리·표현)끼리만 견준 말이다 — "표현 쪽이 두드러진 사주" 라고만 쓰면 글의 "배움이 가장 세다" 와 부딪혀 보였다 (2026-12-24 사용자 비평)
    : `재물·자리·표현 가운데 ${tops.map(r => r.plain).join('·')} 글자가 많은 사주`;
  return (
    <HanjiSection>
      <HanjiChapter mark="職財" title="일과 돈의 글자" />
      <HanjiLead sub="여덟 글자에서 돈·자리·표현에 해당하는 글자를 센 거예요. 붉은 원이 가장 많은 쪽이에요.">{title}</HanjiLead>
      <div style={{ marginTop: 24 }}>{hanjiVisual('일과 돈', data)}</div>
      <div style={{ marginTop: 18 }}>
        <HanjiRows nameWidth={80} items={rows.map(r => ({ key: r.term, name: r.plain, tail: r.term, desc: sajuTerm(r.term)?.short ?? '' }))} />
      </div>
    </HanjiSection>
  );
}

/**
 * 오늘·연애·직업 결과 — 종합 풀이(FullResultView)와 같은 뼈대의 한지 화면 (2026-12-24).
 * 먹색 표지 → 명식 → 그 풀이의 계산 편(오늘 일진 / 배우자 자리 / 일과 돈의 글자 + 시기 표) → 풀이 → 흐름 → 궁합 → 끝 버튼.
 * 탭 없이 아래로 이어진다 (2026-12-24). 인생 주가·팩폭은 종합 풀이에만 두고, "중요한 날" 은 흐름 맨 위에 둔다.
 */
function ClassicResultView({ result, defaultType = 'full', cachedSections, cachedOldVoice = false, onReadingId, currentReadingId, onReset, onShare, onShareReading, onInvite, engineChanged = false, loggedIn = true, onLogin }: ResultViewProps) {
  const m = useIsMobile();
  // 기능 스펙이 무엇을 보여 줄지 정한다 (오늘·직업: 풀이·흐름 / 연애: 풀이·흐름·궁합).
  // 탭으로 나누지 않고 아래로 이어서 보여 준다 (2026-12-24 사용자 의견: "탭으로 꼭 나눌 필요가 없어 보인다")
  const parts = NATAL_FEATURES[defaultType].ui.tabs;
  // 풀이 끝 버튼 줄(다 읽었어요)은 흐름·궁합까지 다 지난 맨 끝에 둔다
  const [tailSlot, setTailSlot] = useState<HTMLElement | null>(null);
  const [detail, setDetail] = useState<DetailPayload | null>(null);
  // 오늘의 사주 — 가벼운 오늘의 운 카드를 먼저, 자세한 풀이는 '오늘의 사주 풀이 보기'를 누르면 (2026-12-22 사용자 의견).
  // 풀이는 버튼을 눌러야만 쓴다. 예전에는 카드를 뒤집으면 뒤에서 미리 받았는데, 다 받는 순간 주소가 바뀌며 화면이 새로 떠서
  // "누르지도 않았는데 새로고침되더니 풀이가 됐다" 가 됐다 (2026-12-29 사용자). 출생정보가 없는 공유 화면은 바로 풀이.
  const todayFirst = defaultType === 'today' && !!result.birth;
  // 오늘 풀이를 이미 받아 둔 사람(저장된 풀이로 들어옴)은 버튼 없이 바로 본다 — 다시 쓰는 비용이 없다
  const [todayOpen, setTodayOpen] = useState(() => !!cachedSections?.length);
  const showReading = !todayFirst || todayOpen;
  const openToday = (via: 'card' | 'tab') => {
    setTodayOpen(true);
    track('saju_today_reading_open', { via });
    setTimeout(() => document.getElementById('saju-today-reading')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  };
  // 로그인 없는 오늘의 사주가 막혔다 — 'used': 오늘 몫을 이미 봄, 'closed': 지금은 로그인해야 열림
  const [needLogin, setNeedLogin] = useState<false | 'used' | 'closed'>(false);
  // 운 도감(/saju/dogam)이 기준으로 삼을 사주 — 출생정보가 있는 결과(공개 공유 화면 제외)만 이 기기에 남긴다
  useEffect(() => {
    const b = result.birth;
    if (!b) return;
    rememberMyChart({ fp: result.pillars, sex: b.sex, applyHapHwa: b.applyHapHwa, label: `${b.year}년 ${b.month}월 ${b.day}일생` });
  }, [result]);
  const { birth, pillars: fp, sipshinMap } = result;
  const [secsVersion, setSecsVersion] = useState<string | null>(() => cachedSections?.length ? sectionsVersion(cachedSections) : null);
  // 풀이가 전부 열려 있는지 — '다음으로 볼 풀이' 의 값 표시가 본다
  const [allOpen, setAllOpen] = useState(() => !!cachedSections?.length && !cachedSections.some(x => x.locked));
  const onSections = useCallback((secs: ReadingSection[]) => { setSecsVersion(secs.length ? sectionsVersion(secs) : null); setAllOpen(secs.length > 0 && !secs.some(x => x.locked)); }, []);
  // 풀이가 저장돼 있어야(id) 풀이 링크·카드·PDF 를 만들 수 있다. 아직이면 일주 카드 공유만
  const shareReading = currentReadingId && secsVersion && onShareReading ? () => onShareReading(secsVersion) : undefined;
  const ctx = useMemo(() => ({ m, openDetail: setDetail }), [m]);
  const data = useMemo(() => buildHanjiData(fp, birth?.sex ?? null, birth?.applyHapHwa ?? false), [fp, birth]);
  const hourLabel = birth ? (birth.hour === null ? '시간 모름' : `${birth.hour}:${String(birth.minute).padStart(2, '0')}`) : '';
  const meta = TYPE_META[defaultType];
  const G = HANJI.gutter;

  const tapPillar = (palace: '시' | '일' | '월' | '년', part: 'stem' | 'branch') => {
    const key = { 시: 'hour', 일: 'day', 월: 'month', 년: 'year' }[palace] as 'hour' | 'day' | 'month' | 'year';
    const pillar = fp[key];
    if (!pillar) return;
    const label = `${palace}주`;
    setDetail(part === 'stem'
      ? buildGanPayload(label, pillar, palace === '일' ? '일간' : sipshinMap[`${key}Stem`])
      : buildJiPayload(label, pillar, sipshinMap[`${key}Branch`]));
  };

  // 결과를 본 다음 할 일 — 공유 하나를 앞에, 나머지는 같은 줄
  const actions: { label: string; action: () => void; primary?: boolean }[] = birth ? [
    ...(shareReading
      ? [{ label: '풀이 공유 · PDF', action: shareReading, primary: true }, { label: '일주 카드', action: onShare }]
      : [{ label: '카드로 공유', action: onShare, primary: true }]),
    ...(onInvite ? [{ label: '친구와 궁합', action: onInvite }] : []),
    { label: '2027 운세 카드', action: () => {
      // 규칙 엔진만 — 이 결과 화면의 원국(태어난 시간 포함)으로 바로 만든다
      const code = wrappedCode(wrappedOf(
        flowInputFromChart(analyzeChart(fp, { applyHapHwa: birth.applyHapHwa ?? false }), birth.sex), fp.day.branch));
      try { localStorage.setItem(WRAPPED_MINE_KEY, code); } catch { /* ignore */ }
      track('saju_wrapped_make', { via: 'result' });
      window.location.href = wrappedPagePath(code);
    } },
    ...(onInvite ? [{ label: '단톡방 궁합', action: () => {
      try { sessionStorage.setItem(GROUP_ME_KEY, JSON.stringify({ year: birth.year, month: birth.month, day: birth.day, name: birth.name })); } catch { /* ignore */ }
      window.location.href = '/saju/group';
    } }] : []),
  ] : [];

  return (
    <SajuUICtx.Provider value={ctx}><HanjiCtx.Provider value={true}>
      <div data-theme="light" style={{ background: HANJI.paperDeep, color: HANJI.ink, minHeight: '100vh', paddingTop: m ? 56 : 64,
        ...HANJI_VARS, ['--sj-accent' as string]: EL_VAR[STEM_DATA[result.dayMaster.stem as Stem].element] } as React.CSSProperties}>
        <style>{HANJI_TAB_CSS + GUIDE_AS_COLUMN_CSS}</style>
        <div style={{ maxWidth: HANJI.pageMax, margin: '0 auto', background: HANJI_PAPER, boxShadow: '0 0 60px rgba(31,27,23,0.10)', minHeight: '100vh', paddingBottom: 56 }}>

          <HanjiCover data={data} kicker={TOPIC_KICKER[defaultType]}
            sub={`${meta.title} · ${meta.sub}`}
            meta={birth ? (
              <>
                <b style={{ fontWeight: 600, color: HANJI.onNight }}>{birth.name || '내 사주'}</b><br />
                {birth.year}. {birth.month}. {birth.day}. {hourLabel} · {birth.sex === 'male' ? '남' : '여'}<br />
                <button type="button" onClick={onReset} style={{ marginTop: 2, padding: '6px 0', minHeight: 32, background: 'transparent', border: 'none', cursor: 'pointer',
                  fontFamily: SANS, fontSize: 13.5, color: HANJI.onNight2, textDecoration: 'underline', textUnderlineOffset: 3 }}>다시 입력</button>
              </>
            ) : '공유받은 사주'}
            action={!birth ? (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" onClick={onReset} style={{ ...hanjiButton(true), flex: '1 1 auto', background: HANJI.onNight, color: HANJI.night, borderColor: HANJI.onNight }}>내 사주도 보기</button>
                <button type="button" onClick={onShare} style={{ ...hanjiButton(false), color: HANJI.onNight, borderColor: 'rgba(239,232,216,0.5)' }}>카드로 공유</button>
              </div>
            ) : null} />

          {/* 원국 자체에 영향을 준 계산 조건 — AI 풀이(cautions)를 못 보는 비로그인·미리보기에서도 보여야 한다 */}
          {(fp.trace.tzAdjust || fp.trace.boundaryCaution || engineChanged) && (
            <div style={{ padding: `18px ${G}px 0`, display: 'flex', flexDirection: 'column', gap: 6 }}>
              {fp.trace.tzAdjust && <HanjiNote style={{ color: HANJI.ink2 }}>{fp.trace.tzAdjust}. 입력하신 시각을 당시 시계 기준으로 바꿔서 계산했어요.</HanjiNote>}
              {fp.trace.boundaryCaution && <HanjiNote style={{ color: HANJI.ink2 }}>절기가 바뀌는 때에 태어나서 월주가 달라질 수 있어요.</HanjiNote>}
              {engineChanged && <HanjiNote style={{ color: HANJI.ink2 }}>계산 규칙이 바뀌어서, 지금 보시는 원국은 풀이받으실 당시 기준이에요. 최신 계산으로 보려면 아래에서 다시 풀이받아 주세요.</HanjiNote>}
            </div>
          )}

          {/* 건너뛰기 줄 — 산 사람도 표지와 여덟 글자를 지나야 풀이가 나왔다. 그래프는 풀이 앞으로 올리고, 어디로든 한 번에 가게 한다 (2026-12-24 사용자 비평) */}
          {defaultType !== 'today' && (
            <nav aria-label="이 화면에서 바로 가기" style={{ padding: `14px ${G}px 0`, display: 'flex', gap: 8 }}>
              {[['#saju-today-reading', '풀이'], ['#topic-decade', '앞으로 10년'], ['#topic-months', '열두 달']].map(([href, label]) => (
                <a key={href} href={href} style={{ ...hanjiChoice(false), flex: '1 1 0', minHeight: 40, fontSize: 14.5, textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{label}</a>
              ))}
            </nav>
          )}

          {/* 여덟 글자는 접어 둔다 — 오늘·연애·직업 화면마다 같은 표를 또 봤다. 종합 풀이에는 펼쳐진 채로 있다 */}
          <HanjiSection first style={{ paddingBottom: 28 }}>
            <details className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 [&::-webkit-details-marker]:hidden" style={{ minHeight: 48 }}>
                <span style={{ ...HANJI_TYPE.strong }}>타고난 여덟 글자 · {result.dayMaster.stem}{result.pillars.day.branch}일주</span>
                <span aria-hidden className="shrink-0 transition-transform group-open:rotate-45" style={{ ...HANJI_TYPE.head, color: HANJI.ink3, lineHeight: 1 }}>+</span>
              </summary>
              <div style={{ marginTop: 14 }}><HanjiPillars data={data} onTap={tapPillar} /></div>
              <p style={{ ...HANJI_TYPE.tail, margin: '8px 0 0', textAlign: 'right', color: HANJI.ink4 }}>글자를 누르면 뜻을 볼 수 있어요</p>
            </details>
          </HanjiSection>

          {defaultType === 'today' && (
            <TodayDaySection data={data} me={birth ? { sex: birth.sex, applyHapHwa: birth.applyHapHwa } : null}
              todayOpen={todayOpen} onOpen={() => openToday('card')}
              onFlip={() => { track('saju_today_card_flip', { via: 'today' }); }} />
          )}
          {defaultType === 'love' && <LoveSeatSection data={data} sex={birth?.sex ?? null} />}
          {defaultType === 'career' && <CareerGroupSection data={data} />}
          {(defaultType === 'love' || defaultType === 'career') && <TimingTimeline result={result} type={defaultType} />}
          {/* 앞으로 10년 그래프를 글 앞으로 — 가장 볼 만한 그림이 글 다섯 편 뒤에 있었다 */}
          {defaultType !== 'today' && parts.includes('flow') && (
            <div id="topic-decade" style={{ padding: `${HANJI.sectionPad}px ${G}px 0`, scrollMarginTop: 96 }}>
              <FlowTab fp={fp} sex={birth?.sex ?? null} applyHapHwa={birth?.applyHapHwa ?? false} m={m}
                initialDomain={defaultType === 'love' ? 'love' : 'career'} parts={['decade']} />
            </div>
          )}

          {/* 풀이 → 흐름 → 궁합 → 다 읽었어요 → 다음 풀이 → 나누고 더 보기. 탭 없이 아래로 이어진다 */}
          <div style={{ padding: `0 ${G}px` }}>
            {/* 연애·직업 풀이는 첫 편이 붓 자국을 스스로 긋는다. 오늘의 사주와 로그인 안내 칸은 없어서 여기서 긋는다 */}
            {(defaultType === 'today' || (!loggedIn && !!birth)) && <HanjiDivider />}
            {/* 오늘의 사주 — 풀이는 버튼을 눌러야 쓴다 (2026-12-22). 누르기 전에는 이 자리에 같은 버튼을 둔다 */}
            {!showReading && (
              <div>
                <p style={{ ...HANJI_TYPE.strong, margin: 0 }}>에너지·집중·주의 세 편으로 오늘을 자세히 풀어 드려요.</p>
                <button type="button" onClick={() => openToday('tab')} style={{ ...hanjiButton(false), width: '100%', marginTop: 16 }}>오늘의 사주 풀이 보기</button>
              </div>
            )}
            {showReading && (
              <div id="saju-today-reading" style={{ scrollMarginTop: 96 }}>
                {/* 오늘의 사주는 로그인 없이 하루 한 번 열린다. 오늘 몫을 이미 썼으면 서버가 401 을 주고, 그때 로그인 안내로 바꾼다 */}
                {!loggedIn && birth && (defaultType !== 'today' || needLogin)
                  ? <PreviewGate type={defaultType} onLogin={() => onLogin?.()} used={needLogin === 'used'} />
                  : <ReadingTab birth={birth} initialType={defaultType} onNeedLogin={used => setNeedLogin(used ? 'used' : 'closed')}
                      cachedSections={cachedSections} cachedOldVoice={cachedOldVoice} onReadingId={onReadingId} onShare={onShare} onShareReading={shareReading}
                      onSections={onSections} hanji={data} actionsSlot={tailSlot} />}
              </div>
            )}
          </div>

          {parts.includes('flow') && (
            <div id="topic-months" style={{ padding: `${HANJI.sectionPad}px ${G}px 0`, display: 'flex', flexDirection: 'column', gap: 0, scrollMarginTop: 96 }}>
              {/* 그 풀이에 맞는 칸만 — 오늘은 이달 달력, 연애·직업은 앞으로 10년과 열두 달 (그 분야로 고정).
                  중요한 날·인생 그래프·올해 총점은 종합 풀이의 흐름 탭에 있다 (2026-12-24 사용자 결정) */}
              <FlowTab fp={fp} sex={birth?.sex ?? null} applyHapHwa={birth?.applyHapHwa ?? false} m={m}
                initialDomain={defaultType === 'love' ? 'love' : defaultType === 'career' ? 'career' : 'total'}
                parts={defaultType === 'today' ? ['days'] : ['months']} />
            </div>
          )}
          {/* 연애운 끝에 궁합 입력 칸이 통째로(두 화면) 붙어 있었다 — 볼 생각이 없는 사람에게는 걸림돌이라 한 줄로 줄였다 (2026-12-24 사용자 비평 3차) */}
          {parts.includes('gunghap') && (
            <HanjiSection style={{ paddingBottom: 0, marginTop: HANJI.sectionPad }}>
              <HanjiChapter mark="宮合" title="마음 가는 사람이 있다면" />
              <p style={{ ...HANJI_TYPE.desc, margin: '10px 0 0' }}>그 사람의 생일을 넣으면 두 사람 사이를 점수와 글로 풀어 드려요. 점수는 로그인 없이 바로 나와요.</p>
              <Link href="/saju/compat" style={{ ...hanjiButton(false), width: '100%', marginTop: 16, textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box' }}>궁합 보러 가기</Link>
            </HanjiSection>
          )}

          <div style={{ padding: `0 ${G}px` }}>
            <div ref={setTailSlot} style={{ paddingTop: 36 }} />
            {loggedIn && birth && showReading && <NextReadings type={defaultType} opened={allOpen} />}
          </div>

          {/* 공유·다른 화면으로 가는 버튼 — 풀이 앞에 있으면 읽는 흐름이 끊겨서 맨 끝에 둔다 (2026-12-24 사용자 의견) */}
          {birth && <EndLinks actions={actions} showPrimary={!(loggedIn && showReading)} dogam={defaultType !== 'today'} />}
        </div>
      </div>
      <DetailSheet data={detail} onClose={() => setDetail(null)} />
    </HanjiCtx.Provider></SajuUICtx.Provider>
  );
}

// ── 타입 메타 (SEO / 라우팅용) ──
const TYPE_META: Record<ReadingType, { title: string; sub: string }> = {
  full:   NATAL_FEATURES.full.ui,
  today:  NATAL_FEATURES.today.ui,
  love:   NATAL_FEATURES.love.ui,
  career: NATAL_FEATURES.career.ui,
};

export type { ReadingType };

// ── 프로필 응답 (출생 필드만) ──
interface ProfileBirthLike {
  birth_year?: number | null; birth_month?: number | null; birth_day?: number | null;
  birth_hour?: number | null; birth_minute?: number | null;
  birth_sex?: 'male' | 'female' | null; birth_name?: string | null; birth_longitude?: number | null;
}

// ── 저장 리딩 응답 (own / public 공통 최소 형태) ──
interface SavedReadingLike {
  ai_sections?: ReadingSection[] | null;
  type?: string;
  chart?: FourPillars | null;
  engine_version?: string | null;
  birth_year?: number; birth_month?: number; birth_day?: number;
  birth_hour?: number | null; birth_minute?: number | null;
  birth_sex?: 'male' | 'female'; birth_longitude?: number | null;
  birth_name?: string | null; concern?: string | null; cache_key?: string | null;
}

// ── 입력하는 동안 원국 미리보기 — 빈 폼 대신 내 여덟 글자가 채워지는 걸 바로 본다 ──
// 성별은 기둥에 영향이 없다(대운 방향만 바뀐다). 그래서 성별 없이도 그린다.
function FormPillarPreview({ year, month, day, hour, minute, unknownHour, calType, isLeapMonth, longitudeE, dayBoundaryRule, compact }: {
  year: string; month: string; day: string; hour: string; minute: string; unknownHour: boolean;
  calType: 'solar' | 'lunar'; isLeapMonth: boolean; longitudeE: number; dayBoundaryRule: 'midnight' | 'zi_hour';
  compact: boolean;
}) {
  const [fp, setFp] = useState<FourPillars | null>(null);
  useEffect(() => {
    let y = parseInt(year), m = parseInt(month), d = parseInt(day);
    // 2월 30일처럼 없는 날짜는 미리보기도 비워 둔다 (Date 가 3월로 넘겨 엉뚱한 글자가 나온다)
    if (!y || !m || !d || year.length < 4 || birthDigitsError(partsToDigits({ year, month, day }), calType)) { setFp(null); return; }
    const h = unknownHour || hour === '' ? null : parseInt(hour);
    if (h !== null && (isNaN(h) || h < 0 || h > 23)) { setFp(null); return; }
    const min = h === null ? 0 : (parseInt(minute) || 0);
    let alive = true;
    const t = window.setTimeout(() => {
      try {
        if (calType === 'lunar') {
          const sd = lunarToSolar(y, m, d, isLeapMonth);
          y = sd.year; m = sd.month; d = sd.day;
        }
      } catch { if (alive) setFp(null); return; }
      loadSeolgi()
        .then(index => { if (alive) setFp(computeFourPillars(index, fromKST(y, m, d, h, min, longitudeE, dayBoundaryRule), 'male')); })
        .catch(() => { if (alive) setFp(null); });
    }, 180);
    return () => { alive = false; window.clearTimeout(t); };
  }, [year, month, day, hour, minute, unknownHour, calType, isLeapMonth, longitudeE, dayBoundaryRule]);

  const hourKnown = !!fp && !unknownHour && hour !== '';
  const dm = fp ? STEM_DATA[fp.day.stem] : null;
  // 결과 화면의 명식 표(HanjiPillars)와 같은 괘선 표 — 둥근 타일 대신 (2026-12-23 "완성도가 떨어진다")
  const cols: { name: string; hanja: string; p: { stem: Stem; branch: Branch } | null | undefined; self?: boolean; empty: string }[] = [
    { name: '시', hanja: '時', p: hourKnown ? fp!.hour : null, empty: fp ? (unknownHour ? '시간 모름' : '시간을 고르면 채워져요') : '' },
    { name: '일', hanja: '日', p: fp?.day, self: true, empty: '' },
    { name: '월', hanja: '月', p: fp?.month, empty: '' },
    { name: '년', hanja: '年', p: fp?.year, empty: '' },
  ];
  const glyph = (ch: string, ko: string, el: Element, delay: number) => (
    <div className="sj-tile-in" style={{ animationDelay: `${delay}s` }}>
      <span style={{ display: 'block', fontFamily: HANJI.serif, fontSize: compact ? 30 : 34, fontWeight: 700, lineHeight: 1.15, color: HANJI_EL[el].ink }}>{ch}</span>
      <span style={{ ...HANJI_TYPE.tail, display: 'block', color: HANJI.ink2 }}>{ko} <span style={{ color: HANJI.ink3 }}>{HANJI_EL[el].plain}</span></span>
    </div>
  );
  return (
    <div aria-live="polite" style={{ marginTop: compact ? 26 : 32 }}>
      <p style={{ ...hanjiFieldLabel(), margin: '0 0 8px' }}>
        내 여덟 글자{!fp && <span style={{ fontWeight: 400, color: HANJI.ink3 }}> · 생년월일을 넣으면 채워져요</span>}
      </p>
      <HanjiTable style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
        {cols.map((c, i) => (
          <div key={c.name} style={{ ...hanjiCell({ first: i === 0, self: c.self }), position: 'relative', padding: '12px 2px 14px', minHeight: compact ? 148 : 160, boxSizing: 'border-box' }}>
            <div style={{ fontFamily: HANJI.serif, fontSize: 13.5, color: c.self ? HANJI.seal : HANJI.ink3 }}>
              {c.hanja}<span style={{ ...HANJI_TYPE.tail, marginLeft: 4, color: 'inherit' }}>{c.name}주{c.self ? ' · 나' : ''}</span>
            </div>
            {c.p ? (
              <div style={{ marginTop: 10, display: 'grid', gap: 8 }}>
                {glyph(STEM_DATA[c.p.stem].hanja, c.p.stem, STEM_DATA[c.p.stem].element, 0.06 * (3 - i))}
                {glyph(BRANCH_DATA[c.p.branch].hanja, c.p.branch, BRANCH_DATA[c.p.branch].element, 0.06 * (3 - i) + 0.04)}
              </div>
            ) : (
              <div style={{ ...HANJI_TYPE.tail, color: HANJI.ink4, padding: '38px 6px 0', lineHeight: 1.5, wordBreak: 'keep-all' }}>{c.empty}</div>
            )}
            {c.self && <span aria-hidden style={{ position: 'absolute', top: -3, left: '50%', width: 26, marginLeft: -13, height: 3, background: HANJI.seal }} />}
          </div>
        ))}
      </HanjiTable>
      {dm && fp && (
        <div style={{ display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', gap: 14, alignItems: 'center', marginTop: 14 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="sj-tile-in" src={tintedAnimal(fp.day.stem, fp.day.branch)} alt="" width={compact ? 76 : 88} height={compact ? 76 : 88} style={{ animationDelay: '0.3s' }} />
          <p className="sj-tile-in" style={{ ...HANJI_TYPE.desc, margin: 0, animationDelay: '0.3s' }}>
            <span style={{ ...HANJI_TYPE.strong, display: 'block', fontWeight: 700 }}>
              나를 나타내는 글자는 <span style={{ color: HANJI_EL[dm.element].ink }}>{fp.day.stem}{fp.day.branch}</span>
            </span>
            {dm.image} 같은 {HANJI_EL[dm.element].plain} 기운에, 동물로는 {withIeyo(BRANCH_DATA[fp.day.branch].animal)}.
          </p>
        </div>
      )}
    </div>
  );
}

/** "토끼예요" / "용이에요" — 받침 따라 */
function withIeyo(word: string): string {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  const hasFinal = c >= 0 && c < 11172 && c % 28 !== 0;
  return word + (hasFinal ? '이에요' : '예요');
}

// 결과 복원용 — 출생정보는 URL 이 아니라 여기에 둔다 (개인정보를 쿼리스트링에 싣지 않는다)
const RESULT_KEY = 'saju:result-birth';

// ── 폼 기본값 ──
const FORM_DEFAULTS = {
  name: '', concern: '', loveStatus: '' as '' | LoveStatus,
  year: '', month: '', day: '', hour: '', minute: '',
  unknownHour: false,
  sex: '' as '' | 'male' | 'female', // 기본값 없음 — 잘못 눌린 채 넘어가면 대운 방향이 뒤집힌다
  calType: 'solar' as 'solar' | 'lunar',
  isLeapMonth: false,
  city: '서울',
  customLon: '',
  dayBoundaryRule: 'midnight' as 'midnight' | 'zi_hour',
  applyHapHwa: false,
};

/** 기억해 둔 생일을 폼 값으로 — 양력으로 저장돼 있다. 출생지는 서울이 아니면 경도를 직접 넣은 칸으로 */
function fillFromRemembered(f: typeof FORM_DEFAULTS, r: RememberedBirth): typeof FORM_DEFAULTS {
  const seoul = Math.abs(r.longitudeE - 127.0) <= 0.5;
  return {
    ...f,
    name: r.name ?? '',
    year: String(r.year), month: String(r.month), day: String(r.day),
    hour: r.hour != null ? String(r.hour) : '',
    minute: r.hour != null && r.minute ? String(r.minute) : '',
    unknownHour: r.hour == null,
    sex: r.sex,
    calType: 'solar', isLeapMonth: false,
    city: seoul ? '서울' : '__custom__',
    customLon: seoul ? '' : String(r.longitudeE),
    dayBoundaryRule: r.dayBoundaryRule,
    applyHapHwa: r.applyHapHwa,
    loveStatus: r.love ?? f.loveStatus,
  };
}

// ── 메인 페이지 ──
export function SajuPage({ fixedType, readingId: initialReadingId, publicApi = false, loggedIn = true }: { fixedType?: ReadingType; readingId?: string; publicApi?: boolean; loggedIn?: boolean }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  // 결과 화면임을 URL 로 표시한다. 생년월일·이름은 URL 에 넣지 않는다(개인정보) —
  // 값은 sessionStorage 에 두고 URL 에는 표식만 남겨 뒤로가기·새로고침에서 복원한다.
  const resultParam = searchParams.get('r');
  const [formStarted, setFormStarted] = useState(false);
  const [dateErrorShown, setDateErrorShown] = useState(false);
  const [cityOpen, setCityOpen] = useState(false);
  const [form, setForm] = useState(FORM_DEFAULTS);
  const [selectedType, setSelectedType] = useState<ReadingType>(fixedType ?? 'full');
  const [result, setResult] = useState<SajuUIResult | null>(null);
  const [cachedSections, setCachedSections] = useState<ReadingSection[] | null>(null);
  const [cachedOldVoice, setCachedOldVoice] = useState(false);
  const [currentReadingId, setCurrentReadingId] = useState<string | null>(initialReadingId ?? null);
  const [engineChanged, setEngineChanged] = useState(false);
  const [expandedInfo, setExpandedInfo] = useState<'zi_hour' | 'hapHwa' | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [error, setError]   = useState<string | null>(null);
  // readingId로 직접 진입 시 첫 렌더부터 loading=true — 폼 flash 방지
  const [loading, setLoading] = useState(!!initialReadingId);
  const [showShare, setShowShare] = useState(false);
  /** 풀이 공유 시트 — 열려 있으면 풀이 글 표식 */
  const [shareReadingV, setShareReadingV] = useState<string | null>(null);
  /** 불러온 저장 풀이의 종류 — 공유 화면은 fixedType 이 없어 selectedType 이 늘 'full' 이다 */
  const [savedType, setSavedType] = useState<string | null>(null);
  const [showInvite, setShowInvite] = useState(false);
  // 이 기기에 기억해 둔 생일 (로그인 안 한 사람용, src/lib/saju/remember.ts) — 있으면 폼 위에 '바로 보기'
  const [remembered, setRemembered] = useState<RememberedBirth | null>(null);
  // 폼 레이아웃용 반응형 — 얼리 리턴 이전에 선언해야 훅 규칙 위반 없음
  const formIsMobile = useIsMobile(880);
  const formIsSmall  = useIsMobile(560);

  // 공유 링크로 들어온 방문자 → 가입 시 추천 관계 기록용 쿠키 (30일). 보상은 첫 풀이 완료 시.
  useEffect(() => {
    if (!publicApi || !initialReadingId) return;
    try { document.cookie = `saju_ref=${initialReadingId}; max-age=2592000; path=/; samesite=lax`; } catch { /* ignore */ }
  }, [publicApi, initialReadingId]);

  // readingId로 진입 시 DB에서 결과 복원
  useEffect(() => {
    if (!initialReadingId) return;
    setLoading(true);
    const endpoint = publicApi
      ? `/api/saju/public/${initialReadingId}`
      : `/api/saju/readings/${initialReadingId}`;
    fetch(endpoint)
      .then(r => r.ok ? r.json() : null)
      .then(async (d: SavedReadingLike | null) => {
        if (!d) { setLoading(false); return; }
        if (d.ai_sections) { setCachedSections(d.ai_sections); setCachedOldVoice(isOldVoice(d.engine_version)); }
        if (d.type) setSavedType(d.type);

        // 공개 뷰: 출생정보 없이 chart 스냅샷만으로 렌더
        if (publicApi || !d.birth_year) {
          if (d.chart) setResult(buildUIResult(d.chart, null));
          return;
        }

        const index = await loadSeolgi();
        const lon = d.birth_longitude ?? 127.0;
        const birthParams: BirthParams = {
          year: d.birth_year, month: d.birth_month!, day: d.birth_day!,
          hour: d.birth_hour ?? null, minute: d.birth_minute ?? 0, sex: d.birth_sex ?? 'male',
          longitudeE: lon, dayBoundaryRule: 'midnight', applyHapHwa: false,
          name: d.birth_name ?? undefined, concern: d.concern ?? undefined,
          loveStatus: d.type === 'love' ? loveStatusFromKey(d.cache_key) : undefined,
        };
        const fpNow = computeFourPillars(index, fromKST(birthParams.year, birthParams.month, birthParams.day, birthParams.hour, birthParams.minute, lon, 'midnight'), birthParams.sex);
        // 저장된 스냅샷이 있으면 그것으로 렌더 — "내가 봤던 원국" 보존. 현재 엔진과 다르면 배너.
        const fp = d.chart ?? fpNow;
        if (d.chart) {
          const changed = ['year','month','day'].some(k => d.chart![k as 'year'|'month'|'day'].gz !== fpNow[k as 'year'|'month'|'day'].gz)
            || (d.chart.hour?.gz ?? null) !== (fpNow.hour?.gz ?? null);
          setEngineChanged(changed);
        }
        setResult(buildUIResult(fp, birthParams));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [initialReadingId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (initialReadingId) return; // readingId 있으면 폼 복원 불필요
    // 다른 화면에서 생일을 넘겨받았으면(로그인하고 돌아옴) 프로필·기억해 둔 생일로 여는 길은 쓰지 않는다 — 늦게 온 프로필이 넘겨받은 결과를 덮는다
    let handedOver = false;
    try { handedOver = !!sessionStorage.getItem('saju:pending-compute'); } catch { /* ignore */ }
    let pending: { year:number; month:number; day:number; hour:number|null; minute:number; sex:'male'|'female'; longitudeE:number; dayBoundaryRule:'midnight'|'zi_hour'; applyHapHwa:boolean; name?:string; concern?:string } | null = null;
    try {
      const saved = sessionStorage.getItem('saju:form');
      if (saved) {
        setForm(f => ({ ...f, ...JSON.parse(saved) }));
      } else if (!loggedIn) {
        // 로그인 안 한 사람: 이 기기에 기억해 둔 생일로 채운다. 오늘의 사주는 바로 연다 (로그인한 사람과 같게)
        const r = loadRemembered();
        if (r) {
          setRemembered(r);
          setForm(f => fillFromRemembered(f, r));
          track('saju_remembered_prefill', { type: fixedType ?? 'full', auto: fixedType === 'today' });
          if (fixedType === 'today' && !handedOver) void openRemembered(r);
        }
      } else {
        // 세션 폼 없으면 저장된 프로필로 pre-fill. 프로필에 생일이 없으면 이 기기에 기억해 둔 생일로
        fetch('/api/user/profile')
          .then(r => r.ok ? r.json() : null)
          .then(async (d: ProfileBirthLike | null) => {
            if (!(d?.birth_year && d.birth_month && d.birth_day)) {
              const r = loadRemembered();
              if (r) {
                setRemembered(r); setForm(f => (canPrefill(f) ? fillFromRemembered(f, r) : f));
                // 갓 가입해 프로필에 생일이 없는 사람도 이 기기의 생일로 바로 연다 (로그인 안 한 사람과 같게)
                if (fixedType === 'today' && !handedOver) void openRemembered(r);
              }
              return;
            }
            if (d?.birth_year && d.birth_month && d.birth_day) {
              // 오늘의 사주: 프로필이 있으면 바로 계산 (랜딩 → 결과 2탭, P3-1)
              if (fixedType === 'today' && loggedIn && !handedOver) {
                try {
                  const lon = d.birth_longitude ?? 127.0;
                  const bp: BirthParams = {
                    year: d.birth_year, month: d.birth_month, day: d.birth_day,
                    hour: d.birth_hour ?? null, minute: d.birth_minute ?? 0, sex: d.birth_sex ?? 'male',
                    longitudeE: lon, dayBoundaryRule: 'midnight', applyHapHwa: false,
                    name: d.birth_name ?? undefined,
                  };
                  setLoading(true);
                  const index = await loadSeolgi();
                  setResult(buildUIResult(computeFourPillars(index, fromKST(bp.year, bp.month, bp.day, bp.hour, bp.minute, lon, 'midnight'), bp.sex), bp));
                } catch { /* 폼으로 폴백 */ } finally { setLoading(false); }
              }
              // 프로필은 늦게 도착한다 — 그 사이에 치기 시작한 입력은 덮어쓰지 않는다 (lib/saju/prefill.ts)
              setForm(f => !canPrefill(f) ? f : ({
                ...f,
                year:        String(d.birth_year),
                month:       String(d.birth_month),
                day:         String(d.birth_day),
                hour:        d.birth_hour != null ? String(d.birth_hour) : '',
                unknownHour: d.birth_hour == null,
                sex:         d.birth_sex ?? '',
                name:        d.birth_name ?? '',
                city:        Math.abs((d.birth_longitude ?? 127.0) - 127.0) > 0.5 ? '__custom__' : '서울',
                customLon:   String(d.birth_longitude ?? 127.0),
              }));
            }
          }).catch(() => {});
      }
      const raw = sessionStorage.getItem('saju:pending-compute');
      if (raw) {
        sessionStorage.removeItem('saju:pending-compute');
        pending = JSON.parse(raw);
      }
    } catch { /* ignore */ }

    if (pending) {
      const p = pending;
      setError(null); setLoading(true);
      loadSeolgi().then(index => {
        const fp = computeFourPillars(index, fromKST(p.year, p.month, p.day, p.hour, p.minute ?? 0, p.longitudeE, p.dayBoundaryRule ?? 'midnight'), p.sex);
        setResult(buildUIResult(fp, { year:p.year, month:p.month, day:p.day, hour:p.hour, minute:p.minute??0, sex:p.sex, longitudeE:p.longitudeE, dayBoundaryRule:p.dayBoundaryRule??'midnight', applyHapHwa:p.applyHapHwa??false, name:p.name, concern:p.concern }));
      }).catch(err => {
        setError(`계산 오류: ${err instanceof Error ? err.message : '알 수 없는 오류'}`);
      }).finally(() => setLoading(false));
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // 결과가 그려지면 맨 위로 — 폼 하단에서 제출하면 결과 중간에 떨어져 원국을 못 보고 지나친다.
  useEffect(() => {
    if (!result) return;
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [result]);

  // URL 의 r 표식에 맞춰 결과/폼을 맞춘다. 뒤로가기로 r 이 사라지면 폼으로 돌아간다.
  useEffect(() => {
    if (initialReadingId || publicApi) return;
    if (!resultParam) { setResult(null); setCachedSections(null); return; }
    if (result) return;
    let birth: BirthParams | null = null;
    try {
      const raw = sessionStorage.getItem(RESULT_KEY);
      if (raw) birth = JSON.parse(raw) as BirthParams;
    } catch { /* ignore */ }
    if (!birth) { router.replace(`/saju/${fixedType ?? 'full'}`, { scroll: false }); return; }
    const b = birth;
    setLoading(true);
    loadSeolgi()
      .then(index => setResult(buildUIResult(
        computeFourPillars(index, fromKST(b.year, b.month, b.day, b.hour, b.minute, b.longitudeE, b.dayBoundaryRule), b.sex), b)))
      .catch(err => setError(`계산 오류: ${err instanceof Error ? err.message : '알 수 없는 오류'}`))
      .finally(() => setLoading(false));
  }, [resultParam]); // eslint-disable-line react-hooks/exhaustive-deps

  const markStarted = () => {
    if (!formStarted) { setFormStarted(true); track('saju_form_start', { type: selectedType }); }
  };
  const set = (k: string, v: string | boolean) => {
    markStarted();
    setForm(f => ({ ...f, [k]: v }));
  };
  const setBirth = (p: BirthParts) => {
    markStarted();
    setForm(f => ({ ...f, ...p }));
  };

  // 숫자 칸: 숫자만 받고, 다 채우면 다음 칸으로 넘어간다 (폰에서 칸마다 다시 누르지 않게)
  const NUM_NEXT: Record<string, { max: number; next: string; full: (v: string) => boolean }> = {
    hour:   { max: 2, next: 'sj-minute', full: v => v.length >= 2 || Number(v) >= 3 },
    minute: { max: 2, next: '',          full: () => false },
  };
  const setNum = (k: string, raw: string) => {
    const rule = NUM_NEXT[k];
    const v = raw.replace(/[^0-9]/g, '').slice(0, rule?.max ?? 4);
    set(k, v);
    if (rule?.next && v && rule.full(v) && v.length > String(form[k as keyof typeof form] ?? '').length) {
      const el = document.getElementById(rule.next) as HTMLInputElement | null;
      if (el && !el.disabled) el.focus();
    }
  };

  function getLongitude(): number {
    if (form.city === '__custom__') {
      const custom = parseFloat(form.customLon);
      return isNaN(custom) ? 127.0 : custom;
    }
    const all = [...DOMESTIC_CITIES, ...OVERSEAS_CITIES];
    return all.find(c => c.label === form.city)?.lon ?? 127.0;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null); setLoading(true);

    let y = parseInt(form.year), m = parseInt(form.month), d = parseInt(form.day);
    const h = form.unknownHour ? null : parseInt(form.hour);
    const min = form.unknownHour ? 0 : (parseInt(form.minute) || 0);

    const dateErr = birthDigitsError(partsToDigits(form), form.calType);
    if (dateErr || !y || !m || !d) {
      setDateErrorShown(true);
      setError(dateErr ?? '생년월일 8자리를 입력해 주세요. 예) 19950314'); setLoading(false);
      document.getElementById('sj-birth')?.focus();
      return;
    }
    if (!form.unknownHour && (isNaN(h!) || h! < 0 || h! > 23)) {
      setError('시간은 0~23 사이로 입력하거나 "모름"을 체크하세요.'); setLoading(false); return;
    }
    if (!form.unknownHour && (min < 0 || min > 59)) {
      setError('분은 0~59 사이로 입력해주세요.'); setLoading(false); return;
    }
    if (form.sex !== 'male' && form.sex !== 'female') {
      setError('성별을 골라 주세요. 10년 흐름(대운)이 흐르는 방향이 성별에 따라 달라져요.'); setLoading(false); return;
    }
    const sex: 'male' | 'female' = form.sex;

    if (form.calType === 'lunar') {
      try {
        const solar = lunarToSolar(y, m, d, form.isLeapMonth);
        y = solar.year; m = solar.month; d = solar.day;
      } catch {
        setError('음력 날짜를 바꾸지 못했어요. 날짜를 다시 확인해 주세요.'); setLoading(false); return;
      }
    }

    const longitudeE = getLongitude();
    try { sessionStorage.setItem('saju:form', JSON.stringify(form)); } catch { /* ignore */ }
    track('saju_form_submit', { type: selectedType, logged_in: loggedIn });

    // 출생 정보 프로필에 자동 저장 (fire-and-forget, 로그인 시에만 의미 있음)
    if (loggedIn) fetch('/api/user/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        birth_year: y, birth_month: m, birth_day: d,
        birth_hour: h, birth_minute: min,
        birth_sex: sex,
        birth_name: form.name.trim() || null,
        birth_longitude: longitudeE,
      }),
    }).catch(() => {});

    const birthParams: BirthParams = {
      year: y, month: m, day: d, hour: h, minute: min, sex,
      longitudeE, dayBoundaryRule: form.dayBoundaryRule, applyHapHwa: form.applyHapHwa,
      name: form.name.trim() || undefined, concern: form.concern.trim() || undefined,
      loveStatus: selectedType === 'love' && form.loveStatus ? form.loveStatus : undefined,
    };
    try { sessionStorage.setItem(RESULT_KEY, JSON.stringify(birthParams)); } catch { /* ignore */ }
    // 다음에 와도 다시 치지 않게 이 기기에 기억한다 (고민은 빼고). 로그인한 사람도 같이 — 로그아웃해도 남게
    // 연애 상황은 사람의 것이라 같이 기억한다 — 다른 풀이를 볼 때 지워지지 않게 앞서 고른 값을 이어 둔다
    rememberBirth({ ...birthParams, love: form.loveStatus || loadRemembered()?.love });

    try {
      const index = await loadSeolgi();
      const fp = computeFourPillars(index, fromKST(y, m, d, h, min, longitudeE, form.dayBoundaryRule), sex);
      setResult(buildUIResult(fp, birthParams));
      // 결과(원국)가 열렸다 = 무료로 끝까지 본 것. 공유·가입 전환의 분모.
      track('saju_result_view', { type: selectedType, logged_in: loggedIn, pillar: `${fp.day.stem}${fp.day.branch}` });
      // 히스토리에 결과 상태를 남긴다 — 다른 페이지 갔다 뒤로 오면 결과가 그대로 뜬다.
      if (fixedType) router.push(`/saju/${fixedType}?r=1`, { scroll: false });
    } catch (err) {
      setError(`계산 오류: ${err instanceof Error ? err.message : '알 수 없는 오류'}`);
    } finally { setLoading(false); }
  }

  // 기억해 둔 생일로 바로 결과를 연다 — 폼 제출과 같은 길 (세션 저장 → 계산 → ?r=1)
  async function openRemembered(r: RememberedBirth, via: 'auto' | 'button' = 'auto') {
    const bp: BirthParams = {
      year: r.year, month: r.month, day: r.day, hour: r.hour, minute: r.minute, sex: r.sex,
      longitudeE: r.longitudeE, dayBoundaryRule: r.dayBoundaryRule, applyHapHwa: r.applyHapHwa, name: r.name,
    };
    setError(null); setLoading(true);
    try { sessionStorage.setItem(RESULT_KEY, JSON.stringify(bp)); } catch { /* ignore */ }
    try {
      const index = await loadSeolgi();
      const fp = computeFourPillars(index, fromKST(bp.year, bp.month, bp.day, bp.hour, bp.minute, bp.longitudeE, bp.dayBoundaryRule), bp.sex);
      setResult(buildUIResult(fp, bp));
      track('saju_result_view', { type: selectedType, logged_in: loggedIn, pillar: `${fp.day.stem}${fp.day.branch}`, remembered: via });
      if (fixedType) router.push(`/saju/${fixedType}?r=1`, { scroll: false });
    } catch (err) {
      setError(`계산 오류: ${err instanceof Error ? err.message : '알 수 없는 오류'}`);
    } finally { setLoading(false); }
  }

  function forgetRemembered() {
    forgetBirth();
    setRemembered(null);
    setForm(FORM_DEFAULTS);
    try { sessionStorage.removeItem('saju:form'); } catch { /* ignore */ }
    track('saju_remember_forget', { type: selectedType });
  }

  // 비로그인 → 로그인 후 재입력 없이 이어가기: 출생정보를 pending-compute 에 넣고 로그인으로
  function handleLogin() {
    if (!result?.birth) return;
    track('saju_login_prompt', { type: selectedType });
    try { sessionStorage.setItem('saju:pending-compute', JSON.stringify(result.birth)); } catch { /* ignore */ }
    const next = fixedType ? `/saju/${fixedType}` : '/saju/full';
    router.push(`/auth/login?next=${encodeURIComponent(next)}`);
  }

  function handleReadingId(id: string) {
    setCurrentReadingId(id);
    // URL에 이미 ID가 있으면(직접 URL 진입) replace 불필요 — 재마운트로 폼 깜빡임 유발
    // 폼 제출 후(initialReadingId 없음)일 때만 URL에 ID 추가
    if (!publicApi && fixedType && !initialReadingId) {
      if (fixedType === 'today') {
        // 읽는 자리에서 글만 채운다 — router.replace 는 다른 라우트라 화면이 통째로 새로 뜨고 맨 위로 올라간다 (2026-12-29 사용자).
        // r=1 과 세션의 생일을 같이 남겨서, 다른 페이지에 갔다 뒤로 와도 결과가 그대로 선다. 새로고침하면 저장된 풀이 주소로 열린다.
        try { if (result?.birth) sessionStorage.setItem(RESULT_KEY, JSON.stringify(result.birth)); } catch { /* ignore */ }
        window.history.replaceState(null, '', `/saju/today/${id}?r=1`);
        return;
      }
      router.replace(`/saju/${fixedType}/${id}`);
    }
  }

  // readingId 복원 중 — 폼 대신 스피너
  if (!result && initialReadingId && loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center" style={{ background: HANJI.paperDeep }}>
        <p style={{ ...HANJI_TYPE.sub, margin: 0 }}>사주를 불러오는 중이에요…</p>
      </div>
    );
  }

  if (result) {
    const shareParams: ShareParams = {
      stem:     result.dayMaster.stem,
      branch:   result.pillars.day.branch,
      hanja:    result.dayMaster.hanja,
      element:  result.dayMaster.element,
      image:    result.dayMaster.image,
      name:     result.birth?.name ?? '',
      keywords: chartTraits(result.dayMaster.stem, result.advanced.strengths.ratios, result.advanced.bodyStrength).keywords.join(','),
      group:    chartTraits(result.dayMaster.stem, result.advanced.strengths.ratios, result.advanced.bodyStrength).group,
      core:     buildCoreDesc(
        result.dayMaster.stem,
        result.pillars.day.branch,
        result.sipshinMap.dayBranch,
        result.advanced.bodyStrength,
        result.advanced.geokGuk,
      ),
    };

    return (
      <>
        <ResultView
          result={result}
          defaultType={selectedType}
          cachedSections={cachedSections}
          cachedOldVoice={cachedOldVoice}
          onReadingId={handleReadingId}
          currentReadingId={currentReadingId}
          onReset={() => {
            if (publicApi) { router.push('/saju'); return; }
            setResult(null); setCachedSections(null); setEngineChanged(false);
            // 새로 볼 사주에 앞 풀이의 id 가 남으면 공유 시트가 앞 풀이를 연다
            setCurrentReadingId(null);
            try { sessionStorage.removeItem(RESULT_KEY); } catch { /* ignore */ }
            if (fixedType) router.replace(`/saju/${fixedType}`, { scroll: false });
          }}
          onShare={() => { track('saju_share_click', { type: selectedType }); setShowShare(true); }}
          onShareReading={(v) => { track('saju_share_click', { type: selectedType, to: 'reading', mine: !publicApi }); setShareReadingV(v); }}
          onInvite={() => { track('saju_share_click', { type: selectedType, to: 'invite' }); setShowInvite(true); }}
          engineChanged={engineChanged}
          loggedIn={publicApi ? true : loggedIn}
          onLogin={handleLogin}
        />
        <AnimatePresence>
          {showShare && (
            <ShareModal
              params={shareParams}
              shareLink={currentReadingId ? `/saju/view/${currentReadingId}` : undefined}
              birth={publicApi ? undefined : result.birth ?? undefined}
              onClose={() => setShowShare(false)}
            />
          )}
          {shareReadingV !== null && currentReadingId && (
            <ReadingShareSheet
              readingId={currentReadingId}
              type={savedType ?? selectedType}
              pillar={`${result.dayMaster.stem}${result.pillars.day.branch}`}
              version={shareReadingV}
              mine={!publicApi}
              hasConcern={!!result.birth?.concern}
              onClose={() => setShareReadingV(null)}
            />
          )}
          {showInvite && result.birth && (
            <FriendInviteSheet birth={result.birth} onClose={() => setShowInvite(false)} />
          )}
        </AnimatePresence>
      </>
    );
  }

  const isMobile = formIsMobile;
  const isSmall  = formIsSmall;

  // 한지 입력칸 (docs/saju-hanji-spec.md §3)
  const inputBase: React.CSSProperties = { ...hanjiField(), padding: '12px 14px' };
  const labelStyle: React.CSSProperties = { ...hanjiFieldLabel(), marginBottom: 8 };
  // 폰은 한지 기둥(720), PC 는 사이트 머리줄과 같은 폭(max-w-6xl = 1152, 좌우 16)
  const pageMax = isMobile ? HANJI.pageMax : 1152;
  const G = isMobile ? HANJI.gutter : 16;
  const padX = isMobile ? HANJI.gutter : 40;

  const fieldGap = isMobile ? 22 : 26;


  return (
    <HanjiCtx.Provider value={true}>
    <div data-theme="light" style={{ ...HANJI_VARS, background: HANJI.paperDeep, minHeight: '100dvh', color: HANJI.ink, fontFamily: SERIF, paddingTop: 56 }}>
      {/* 머리 — 결과 화면 표지와 같은 먹색. PC 에서는 화면 끝까지 깔고, 글은 사이트 머리줄과 같은 선에서 시작한다 (2026-12-23 "헤더랑 안 맞는다") */}
      <div style={{ background: HANJI.night, color: HANJI.onNight }}>
        <div style={{ maxWidth: pageMax, margin: '0 auto', boxSizing: 'border-box', padding: isMobile ? `26px ${G}px 30px` : `38px ${G}px 42px` }}>
          <Link href="/saju" style={{ ...HANJI_TYPE.tail, color: HANJI.onNight2, display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 32, textDecoration: 'none' }}>
            ← 사주팔자
          </Link>
          <h1 style={{ fontFamily: HANJI.brush, fontSize: isMobile ? 40 : 48, color: HANJI.onNight, margin: '10px 0 0', letterSpacing: 1, fontWeight: 400, lineHeight: 1.15 }}>
            {TYPE_META[selectedType]?.title ?? '사주팔자'}
          </h1>
          <p style={{ ...HANJI_TYPE.desc, color: HANJI.onNight2, margin: '10px 0 0' }}>
            {TYPE_META[selectedType]?.sub}
          </p>
        </div>
      </div>
      <div style={{ width: '100%', maxWidth: pageMax, margin: '0 auto', boxSizing: 'border-box', background: HANJI_PAPER,
        boxShadow: '0 0 60px rgba(31,27,23,0.10)', minHeight: '70dvh', paddingBottom: 56 }}>

        <div style={{ padding: `0 ${padX}px` }}>
        {/* 이 기기에 기억해 둔 생일 — 다시 치지 않고 바로 */}
        {remembered && (
          <div style={{
            display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12,
            background: HANJI.paperLight, padding: '16px 18px', marginTop: 24,
          }}>
            <div style={{ minWidth: 0 }}>
              <p style={{ ...HANJI_TYPE.tail, margin: 0, color: HANJI.seal }}>지난번에 넣은 생일</p>
              <p style={{ margin: '3px 0 0', fontFamily: SERIF, fontSize: 16, fontWeight: 600, color: INK.ink, wordBreak: 'keep-all' }}>
                {rememberedLabel(remembered)}
              </p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <button type="button" onClick={forgetRemembered}
                style={{ minHeight: 44, padding: '0 12px', border: 'none', background: 'transparent', color: INK.ink45,
                  fontFamily: SANS, fontSize: 13.5, cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 3 }}>
                이 기기에서 지우기
              </button>
              <button type="button" disabled={loading} onClick={() => { void openRemembered(remembered, 'button'); }}
                style={{ ...hanjiButton(false), minHeight: 44, padding: '0 16px', cursor: loading ? 'not-allowed' : 'pointer', opacity: loading ? 0.6 : 1 }}>
                이 생일로 바로 보기
              </button>
            </div>
          </div>
        )}

        {/* Form card */}
        <div style={{ paddingTop: HANJI.sectionPad }}>
          <form onSubmit={submit}>

            {/* Inner grid */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: isMobile ? '1fr' : 'minmax(0, 1fr) minmax(0, 1fr)',
              gap: isMobile ? 0 : 64, alignItems: 'start',
            }}>
              {/* LEFT col — 꼭 필요한 것 */}
              <div>
                <h2 style={{ ...HANJI_TYPE.head, margin: '0 0 22px' }}>생년월일 · 시간 · 성별</h2>

                {/* 생년월일 */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 11 }}>
                    <label htmlFor="sj-birth" style={{ ...labelStyle, marginBottom: 0 }}>생년월일</label>
                    {/* Cal toggle */}
                    <div style={{ display: 'inline-flex', gap: 4 }}>
                      {(['solar', 'lunar'] as const).map(t => (
                        <button key={t} type="button" onClick={() => set('calType', t)}
                          aria-pressed={form.calType === t}
                          style={{ ...hanjiChoice(form.calType === t), minHeight: 36, padding: '0 14px', fontSize: 13.5 }}
                        >
                          {t === 'solar' ? '양력' : '음력'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <BirthDateInput
                    id="sj-birth"
                    year={form.year} month={form.month} day={form.day}
                    calType={form.calType} isLeapMonth={form.isLeapMonth}
                    onChange={setBirth}
                    nextId={form.unknownHour ? undefined : 'sj-hour'}
                    inputStyle={inputBase}
                    forceShowError={dateErrorShown}
                  />
                  {form.calType === 'lunar' && (
                    <label style={{
                      marginTop: 10, display: 'flex', alignItems: 'center', gap: 8,
                      fontFamily: SERIF, fontSize: 13.5, color: INK.ink45, cursor: 'pointer',
                    }}>
                      <input
                        type="checkbox" checked={form.isLeapMonth}
                        onChange={e => set('isLeapMonth', e.target.checked)}
                        style={{ accentColor: INK.gold, width: 16, height: 16 }}
                      />
                      윤달
                    </label>
                  )}
                </div>

                {/* 태어난 시간 */}
                <div style={{ marginTop: fieldGap }}>
                  <p id="sj-time-label" style={{ ...labelStyle, margin: '0 0 8px' }}>태어난 시간 <span style={{ fontWeight: 400, color: HANJI.ink3 }}>· 해당하는 때를 눌러 고르세요</span></p>
                  {/* 2026-12-23 사용자: "시간대 클릭해서 쓰는 게 더 예쁘다, 한자로 쓰고 한글로도 표기" — 시진 고르기가 먼저, 숫자 입력은 접어 둔다.
                      시진 가운데 시각으로 채워 경도 보정(서울 약 -32분) 뒤에도 같은 시주가 나오게 한다 */}
                  <SijinPicker
                    hour={form.hour} minute={form.minute} unknown={form.unknownHour}
                    onPick={(h, mi) => { set('unknownHour', false); set('hour', h); set('minute', mi); track('saju_sijin_pick', { hour: h }); }}
                    onUnknown={() => set('unknownHour', true)}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                      {/* 시 */}
                      <div style={{ position: 'relative' }}>
                        <input
                          type="text" inputMode="numeric" pattern="[0-9]*"
                          id="sj-hour" aria-label="태어난 시"
                          placeholder="" value={form.hour}
                          onChange={e => { set('unknownHour', false); setNum('hour', e.target.value); }}
                          style={{
                            ...inputBase, width: 110, paddingRight: 36,
                          }}
                        />
                        <span style={{
                          position: 'absolute', right: 14, top: '50%',
                          transform: 'translateY(-50%)',
                          fontFamily: SANS, fontSize: 12, color: INK.ink45,
                          pointerEvents: 'none',
                        }}>시</span>
                      </div>
                      <span style={{ fontFamily: SANS, color: INK.ink28, fontSize: 16 }}>:</span>
                      {/* 분 */}
                      <div style={{ position: 'relative' }}>
                        <input
                          type="text" inputMode="numeric" pattern="[0-9]*"
                          id="sj-minute" aria-label="태어난 분"
                          placeholder="" value={form.minute}
                          onChange={e => { set('unknownHour', false); setNum('minute', e.target.value); }}
                          style={{
                            ...inputBase, width: 110, paddingRight: 36,
                          }}
                        />
                        <span style={{
                          position: 'absolute', right: 14, top: '50%',
                          transform: 'translateY(-50%)',
                          fontFamily: SANS, fontSize: 12, color: INK.ink45,
                          pointerEvents: 'none',
                        }}>분</span>
                      </div>
                    </div>
                    <p style={{ ...HANJI_TYPE.sub, margin: '8px 0 0' }}>24시간으로 적어 주세요. 오후 3시면 15시예요.</p>
                  </SijinPicker>
                </div>

                {/* 성별 */}
                <div style={{ marginTop: fieldGap }}>
                  <label style={labelStyle}>성별</label>
                  <div role="radiogroup" aria-label="성별" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    {(['male', 'female'] as const).map(s => (
                      <button
                        key={s} type="button" role="radio" aria-checked={form.sex === s} onClick={() => set('sex', s)}
                        style={{ ...hanjiChoice(form.sex === s), minHeight: 52, fontFamily: HANJI.serif, fontSize: 16 }}
                      >
                        {s === 'male' ? '남자' : '여자'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Vertical divider (desktop) / horizontal divider (mobile) */}
              {isMobile && <div style={{ paddingTop: HANJI.sectionPad }}><HanjiDivider /></div>}

              {/* RIGHT col — 있으면 더 정확한 것 */}
              <div>
                <h2 style={{ ...HANJI_TYPE.head, margin: '0 0 22px' }}>태어난 곳 · 이름</h2>

                {/* 태어난 곳 — 대부분 서울 근처라 접어 둔다. 칸을 한 번 누르면 바로 아래에 목록이 펼쳐지고, 한 번 더 눌러 고른다
                    (2026-12-23 "바꾸기 누르고 또 눌러야 해서 불편, 브라우저 기본 목록이 안 예쁘다") */}
                <div>
                  <p id="sj-city-label" style={{ ...labelStyle, margin: '0 0 8px' }}>
                    태어난 곳{' '}
                    <span style={{ fontWeight: 400, color: HANJI.ink3 }}>· 시간을 지역 경도에 맞춰 보정해요</span>
                  </p>
                  <button type="button" id="sj-city" aria-labelledby="sj-city-label sj-city" aria-expanded={cityOpen} onClick={() => setCityOpen(o => !o)}
                    style={{ ...inputBase, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, cursor: 'pointer', textAlign: 'left' }}>
                    <span>{form.city === '__custom__' ? '경도 직접 입력' : (form.city || '서울')}</span>
                    <span style={{ ...HANJI_TYPE.sub, color: HANJI.ink2 }}>{cityOpen ? '닫기 ▴' : '바꾸기 ▾'}</span>
                  </button>
                  {cityOpen && (
                    <div style={{ marginTop: 6, background: HANJI.paperLight, padding: '14px 14px 16px' }}>
                      {([['국내', DOMESTIC_CITIES], ['해외', OVERSEAS_CITIES]] as const).map(([group, list], gi) => (
                        <div key={group} style={{ marginTop: gi ? 16 : 0 }}>
                          <p style={{ ...HANJI_TYPE.tail, margin: '0 0 6px', color: HANJI.seal }}>{group}</p>
                          <div role="group" aria-label={`${group} 도시`} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(76px, 30%), 1fr))', gap: 4 }}>
                            {list.map(c => (
                              <button key={c.label} type="button" aria-pressed={form.city === c.label}
                                onClick={() => { set('city', c.label); setCityOpen(false); }}
                                style={{ ...hanjiChoice(form.city === c.label), minHeight: 40, padding: '0 4px', fontSize: 13.5 }}>
                                {c.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                      <button type="button" aria-pressed={form.city === '__custom__'}
                        onClick={() => { set('city', '__custom__'); setCityOpen(false); }}
                        style={{ ...hanjiFold(), marginTop: 10, color: HANJI.ink2, textDecoration: 'underline', textUnderlineOffset: 3 }}>
                        목록에 없어요 · 경도를 직접 넣기
                      </button>
                    </div>
                  )}
                  {form.city === '__custom__' && (
                    <>
                      <input
                        type="number" placeholder="예) 127.0" aria-label="경도"
                        value={form.customLon} onChange={e => set('customLon', e.target.value)}
                        step="0.1" min="-180" max="180"
                        style={{ ...inputBase, marginTop: 10 }}
                      />
                      <p style={{ ...HANJI_TYPE.sub, margin: '6px 0 0' }}>동경은 그대로, 서경은 앞에 -를 붙여요. 서울은 127.0, LA는 -118.2예요.</p>
                    </>
                  )}
                </div>
                {/* 이름 — 선택. 사주 계산에는 쓰이지 않고 결과 표지와 풀이 글에 이 이름으로 나온다. "이름의 소리" 편은 뺐다 (2026-12-24 사용자 의견) */}
                <div style={{ marginTop: fieldGap }}>
                  <label htmlFor="sj-name" style={labelStyle}>
                    이름 <span style={{ fontWeight: 400, color: HANJI.ink3 }}>· 선택 · 결과에 이 이름으로 나와요</span>
                  </label>
                  <input
                    id="sj-name" type="text" placeholder="예) 홍길동" maxLength={20} value={form.name} autoComplete="name"
                    onChange={e => set('name', e.target.value)}
                    style={inputBase}
                  />
                </div>

                <FormPillarPreview
                  year={form.year} month={form.month} day={form.day} hour={form.hour} minute={form.minute}
                  unknownHour={form.unknownHour} calType={form.calType} isLeapMonth={form.isLeapMonth}
                  longitudeE={getLongitude()} dayBoundaryRule={form.dayBoundaryRule} compact={isSmall}
                />

              </div>
            </div>

            {/* 고급 설정 — 처음 오는 사람은 몰라도 되니 접어 둔다 */}
            <div style={{
              marginTop: 22, background: showAdvanced ? HANJI.paperLight : 'transparent', padding: showAdvanced ? '4px 16px 16px' : '0',
            }}>
              <button type="button" onClick={() => setShowAdvanced(v => !v)} aria-expanded={showAdvanced}
                style={{ ...hanjiFold(), width: '100%' }}>
                고급 설정 · 몰라도 돼요 {showAdvanced ? '▴' : '▾'}
              </button>
              {showAdvanced && (<>

              {/* 야자시/조자시 */}
              <div style={{ opacity: form.unknownHour ? 0.3 : 1, pointerEvents: form.unknownHour ? 'none' : undefined }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <label style={{ position: 'relative', flexShrink: 0, cursor: 'pointer' }}>
                    <input type="checkbox"
                      checked={form.dayBoundaryRule === 'zi_hour'}
                      disabled={form.unknownHour}
                      onChange={e => set('dayBoundaryRule', e.target.checked ? 'zi_hour' : 'midnight')}
                      style={{ position: 'absolute', opacity: 0, width: 0, height: 0 }}
                    />
                    <div style={{
                      width: 36, height: 20, borderRadius: 2,
                      background: form.dayBoundaryRule === 'zi_hour' ? HANJI.ink : 'rgb(var(--sj-ink-rgb) / 0.18)',
                      transition: 'background 0.2s', position: 'relative',
                    }}>
                      <div style={{
                        position: 'absolute', top: 2, left: 2, width: 16, height: 16,
                        borderRadius: 1, background: HANJI.paperLight,
                        transition: 'transform 0.2s',
                        transform: form.dayBoundaryRule === 'zi_hour' ? 'translateX(16px)' : 'translateX(0)',
                      }} />
                    </div>
                  </label>
                  <span style={{ ...HANJI_TYPE.desc, flex: 1 }}>
                    자시(子時) 전체를 다음날 일주로
                  </span>
                  <button type="button"
                    onClick={() => setExpandedInfo(v => v === 'zi_hour' ? null : 'zi_hour')}
                    style={{
                      ...HANJI_TYPE.tail, color: HANJI.ink2, border: `1px solid ${HANJI.rule}`,
                      borderRadius: 2, width: 32, height: 32, display: 'flex',
                      alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                      background: 'transparent', cursor: 'pointer',
                    }}>
                    ?
                  </button>
                </div>
                {expandedInfo === 'zi_hour' && (
                  <div style={{ marginTop: 10, marginLeft: 48, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <p style={{ ...HANJI_TYPE.sub, margin: 0 }}>사주에서 하루가 언제 바뀌는지에 대한 두 가지 관법이 있어요.</p>
                    <p style={{ ...HANJI_TYPE.sub, margin: 0 }}><span style={{ color: INK.ink70 }}>기본 (지역시 자정 기준)</span> — 출생지 경도로 보정한 시각이 자정을 넘는 순간 날짜가 바뀌어요.</p>
                    <p style={{ ...HANJI_TYPE.sub, margin: 0 }}><span style={{ color: INK.ink70 }}>이 옵션 ON (자시설)</span> — 자시(보정한 시각 23:00~01:00) 전체를 다음 날로 계산해요.</p>
                    <p style={{ ...HANJI_TYPE.sub, margin: 0 }}>모르겠으면 그냥 꺼두세요. 자정 전후 출생이 아니면 결과가 같아요.</p>
                  </div>
                )}
              </div>

              {/* 합화 오행 변화 */}
              <div style={{ marginTop: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <label style={{ position: 'relative', flexShrink: 0, cursor: 'pointer' }}>
                    <input type="checkbox"
                      checked={form.applyHapHwa}
                      onChange={e => set('applyHapHwa', e.target.checked)}
                      style={{ position: 'absolute', opacity: 0, width: 0, height: 0 }}
                    />
                    <div style={{
                      width: 36, height: 20, borderRadius: 2,
                      background: form.applyHapHwa ? HANJI.ink : 'rgb(var(--sj-ink-rgb) / 0.18)',
                      transition: 'background 0.2s', position: 'relative',
                    }}>
                      <div style={{
                        position: 'absolute', top: 2, left: 2, width: 16, height: 16,
                        borderRadius: 1, background: HANJI.paperLight,
                        transition: 'transform 0.2s',
                        transform: form.applyHapHwa ? 'translateX(16px)' : 'translateX(0)',
                      }} />
                    </div>
                  </label>
                  <span style={{ ...HANJI_TYPE.desc, flex: 1 }}>
                    합(合)에 따른 오행 변화 반영
                  </span>
                  <button type="button"
                    onClick={() => setExpandedInfo(v => v === 'hapHwa' ? null : 'hapHwa')}
                    style={{
                      ...HANJI_TYPE.tail, color: HANJI.ink2, border: `1px solid ${HANJI.rule}`,
                      borderRadius: 2, width: 32, height: 32, display: 'flex',
                      alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                      background: 'transparent', cursor: 'pointer',
                    }}>
                    ?
                  </button>
                </div>
                {expandedInfo === 'hapHwa' && (
                  <div style={{ marginTop: 10, marginLeft: 48, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <p style={{ ...HANJI_TYPE.sub, margin: 0 }}>사주 여덟 글자가 서로 만나 오행이 바뀌는 현상을 강도 계산에 반영해요.</p>
                    <p style={{ ...HANJI_TYPE.sub, margin: 0 }}><span style={{ color: INK.ink70 }}>천간합화</span> — 갑(甲)·기(己)가 만나면 둘 다 흙(土)으로, 을(乙)·경(庚)은 쇠(金)로 바뀌는 식이에요.</p>
                    <p style={{ ...HANJI_TYPE.sub, margin: 0 }}><span style={{ color: INK.ink70 }}>지지합</span> — 子·丑(土), 寅·亥(木) 같은 짝이 나란히 있으면 합쳐진 오행의 힘이 강해져요.</p>
                    <p style={{ ...HANJI_TYPE.sub, margin: 0 }}>학파마다 적용 방식이 달라 정답은 없고, 비교해보고 더 잘 맞는 쪽을 쓰세요.</p>
                  </div>
                )}
              </div>
              </>)}
            </div>

            {/* 연애운만: 지금 상황 — 묻지 않으면 "언젠가 만날 인연" 얘기로만 흘러 지금 고민에 답이 없다 (2026-12-24 사용자 결정) */}
            {selectedType === 'love' && (
              <div style={{ paddingTop: HANJI.sectionPad }}>
                <HanjiDivider />
                <h2 style={{ ...HANJI_TYPE.head, margin: 0 }}>지금 연애 상황</h2>
                <HanjiNote style={{ margin: '6px 0 14px' }}>상황에 따라 풀이가 답하는 질문이 달라져요. 고르지 않아도 풀이는 나와요.</HanjiNote>
                <div role="radiogroup" aria-label="지금 연애 상황" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
                  {LOVE_STATUSES.map(s => (
                    <button key={s} type="button" role="radio" aria-checked={form.loveStatus === s}
                      onClick={() => set('loveStatus', form.loveStatus === s ? '' : s)}
                      style={{ ...hanjiChoice(form.loveStatus === s), minHeight: 48, padding: '0 4px', fontSize: 14.5 }}>
                      {LOVE_STATUS_LABEL[s]}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 고민/질문 */}
            <div style={{ paddingTop: HANJI.sectionPad }}>
              <HanjiDivider />
              <h2 style={{ ...HANJI_TYPE.head, margin: 0 }}>지금 가장 궁금한 것</h2>
              <HanjiNote style={{ margin: '6px 0 14px' }}>적어 주시면 풀이가 그 고민에 맞춰 나와요. 없으면 비워 두세요.</HanjiNote>
              <textarea
                placeholder={
                  selectedType === 'today' ? '오늘 중요한 일정이 있어 / 오늘 기분이 왜 이럴까?' :
                  selectedType === 'love'  ? '지금 만나는 사람이랑 잘 맞는지 궁금해 / 내가 왜 항상 이런 사람만 만날까?' :
                  '올해 이직해도 될까? / 내가 잘 할 수 있는 일이 뭔지 모르겠어'
                }
                value={form.concern}
                onChange={e => set('concern', e.target.value)}
                maxLength={200} rows={3}
                aria-label="지금 가장 궁금한 것"
                style={{ ...inputBase, resize: 'none', padding: '14px 14px', fontFamily: HANJI.sans, fontSize: 16, lineHeight: 1.6 }}
              />
              <p style={{ fontFamily: SANS, fontSize: 12, color: INK.ink28, textAlign: 'right', marginTop: 6 }}>
                {form.concern.length}/200
              </p>
            </div>


            {/* Error */}
            {error && (
              <p role="alert" style={{ fontFamily: SANS, fontSize: 13.5, color: '#c0453a', marginTop: 16 }}>
                {error}
              </p>
            )}

            {/* Submit */}
            <button
              type="submit" disabled={loading}
              style={{ ...hanjiButton(true), display: 'block', width: '100%', maxWidth: isMobile ? undefined : 420, margin: '22px auto 0', minHeight: 56, cursor: loading ? 'not-allowed' : 'pointer', opacity: loading ? 0.6 : 1 }}
            >
              {loading ? '읽는 중이에요' : (
                TYPE_META[selectedType]
                  ? `${TYPE_META[selectedType].title} 보기`
                  : '사주 보기'
              )}
            </button>
            <p style={{ fontFamily: SANS, fontSize: 12, lineHeight: 1.6, color: INK.ink45, textAlign: 'center', margin: '10px 0 0', wordBreak: 'keep-all' }}>
              다음에 바로 볼 수 있게 생일은 이 기기에만 기억해요. 고민 내용은 남기지 않아요.
            </p>
          </form>
        </div>
        </div>
      </div>
    </div>
    </HanjiCtx.Provider>
  );
}

/**
 * 태어난 시간 — 시진 열두 칸을 눌러 고른다 (한자 크게 + 한글 이름 + 시계 시각). 정확한 시각을 아는 사람은 아래에서 숫자로 넣는다.
 * children 은 시·분 숫자 입력칸.
 */
function SijinPicker({ hour, minute, unknown, onPick, onUnknown, children }: {
  hour: string; minute: string; unknown: boolean; onPick: (h: string, m: string) => void; onUnknown: () => void; children: React.ReactNode;
}) {
  const picked = unknown ? null : sijinIndex(hour, minute);
  const exact = picked !== null && !(SIJIN[picked].h === hour && SIJIN[picked].m === (minute === '' ? '0' : minute));
  const [open, setOpen] = useState(false);
  const showInputs = open || exact;
  return (
    <div>
      <SijinChart picked={picked} unknown={unknown} onPick={onPick} onUnknown={onUnknown} labelledBy="sj-time-label" />
      <p style={{ ...HANJI_TYPE.sub, margin: '10px 0 0' }}>
        {unknown
          ? '시간 없이도 풀이는 나와요. 시간이 들어가는 부분만 덜 구체적이에요.'
          : picked === null
            ? "두 시간 단위로만 알아도 충분해요. 모르면 맨 끝 '모름' 칸을 눌러 주세요."
            : exact
              ? `${hour}시 ${minute === '' ? '0' : minute}분, ${SIJIN[picked].name}(${SIJIN[picked].hanja}時)로 계산해요.`
              : `${SIJIN[picked].name}(${SIJIN[picked].hanja}時), 시계로 ${SIJIN[picked].range} 사이예요.`}
      </p>
      <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={showInputs} style={hanjiFold()}>
        {showInputs ? '정확한 시각 넣기 ▴' : '정확한 시각을 알아요 · 숫자로 넣기 ▾'}
      </button>
      {showInputs && <div>{children}</div>}
    </div>
  );
}
