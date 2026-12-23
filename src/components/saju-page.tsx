"use client";

import { useState, useEffect, useCallback, createContext, useContext, useMemo, Fragment, useRef } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { buildSeolgiIndex, type SeolgiIndex, type SeolgiRow } from "@/lib/saju/seolgi-loader";
import { computeFourPillars, fromKST, type FourPillars, type Pillar } from "@/lib/saju/engine";
import { STEM_DATA, BRANCH_DATA, ELEMENT_COLOR } from "@/lib/saju/constants";
import { getSipshin, getBranchSipshin } from "@/lib/saju/sipshin";
import { DAY_MASTER_PROFILE, ELEMENT_COMMENT, SIPSHIN_DESC } from "@/lib/saju/interpret";
import type { Element, Stem, Branch } from "@/lib/saju/constants";
import type { ReadingSection, ReadingResponse } from "@/app/api/saju/reading/route";
import { lunarToSolar } from "@/lib/saju/lunar";
import { findRoots, JIJANGGAN, type AdvancedAnalysis } from "@/lib/saju/advanced";
import { analyzeChart, sinsalOf, seyunPillar } from "@/lib/saju/chart";
import { analyzeCompat, dayBranchRelation, RELATION_LABEL, type CompatAnalysis, type CompatRelation } from "@/lib/saju/compat";
import type { InviteCreateResponse } from "@/app/api/saju/compat/invite/route";
import { InviteShareActions } from "./saju-invite-share";
import { BirthDateInput } from "./saju-birth-input";
import { birthDigitsError, partsToDigits, type BirthParts } from "@/lib/saju/birth-date";
import { CompatPersonInput, CompatPlainPanel, CompatPair, GoldButton, COMPAT_PERSON_DEFAULTS, compatFormError, type CompatPersonForm } from "./saju-compat-ui";
import { PillarTile, EL_VAR, AnimalBadge, AnimalIcon } from "./saju-visual";
import { chartTraits } from "@/lib/saju/chart-traits";
import type { RoastGroup } from "@/lib/saju/roast";
import { FlowTab, ImportantDayCard } from "./saju-flow";
import { rememberMyChart, DogamEntry, TodayLuckCard } from "./saju-dogam";
import { loadRemembered, rememberBirth, forgetBirth, rememberedLabel, type RememberedBirth } from "@/lib/saju/remember";
import { flowInputFromChart, flowPeaks } from "@/lib/saju/flow";
import { NATAL_FEATURES, type ResultTab } from "@/lib/saju/features";
import { kstYear, kstDate } from "@/lib/saju/time";
import { SECTION_TITLES, SECTION_SUBTITLES } from "@/lib/saju/sections";
import type { SajuHistoryItem } from "@/app/api/saju/history/route";
import type { SavedReading } from "@/app/api/saju/readings/[id]/route";
import { track } from "@/lib/analytics";
import { splitParagraphs } from "@/lib/paragraphs";
import { splitReadingBody } from "@/lib/saju/reading-body";
import { isOldVoice } from "@/lib/saju/voice";
import { WhyFold, ActionBox } from "./saju-why-fold";
import { findTerms, segment } from "@/lib/glossary";
import { unsungByDayStem, UNSUNG_PLAIN } from "@/lib/saju/unsung";
import { josa } from "@/lib/saju/compat-plain";
import { sajuTerm, sajuTermMatcher } from "@/lib/saju/plain-terms";
import { GatedSections, usePaywall } from "./saju-paywall";
import { FREE_LABELS } from "@/lib/saju/paywall/catalog";
import { INK, mix } from "@/lib/saju-ink";
import { SAJU_CARD_FRAME } from "@/components/saju-ui";
import {
  HANJI, HANJI_PAPER, HANJI_NUMERAL, buildHanjiData, hanjiButton, hanjiVisual, hanjiSpot,
  HanjiCover, HanjiSection, HanjiChapter, HanjiPillars, HanjiIljuAnimal, HanjiStock, HanjiRoast, HanjiRemedy, HanjiAction, HanjiWaiting,
  type HanjiData,
} from "@/components/saju-hanji";
import { roastLines } from "@/lib/saju/roast";
import { StockCard } from "./saju-stock-card";
import { CaptureMark } from "./saju-capture-mark";
import { kakaoEnabled, shareToKakao } from "@/lib/kakao";
import { SITE_URL } from "@/lib/seo";
import { iljuCardPath, iljuStoryPath, parseIlju } from "@/lib/saju/ilju";
import { canShareImageFile, shareImage } from "@/lib/share-image";
import { ReadingShareSheet } from "./saju-reading-share";
import { sectionsVersion } from "@/lib/saju/reading-share";
import { buildRichData, sectionExtras, LuckyRow, OhaengStackBar, SinsalCards, type RichData } from "./saju-rich";
import { yearFlow, SIPSHIN_PLAIN as SIPSHIN_PLAIN_TAB } from "@/lib/saju/plain-flow";
import type { LuckyCard } from "@/lib/saju/lucky";
import { GROUP_ME_KEY } from "@/lib/saju/group";
import { wrappedCode, wrappedOf, wrappedPagePath, WRAPPED_MINE_KEY } from "@/lib/saju/wrapped";

// ── 디자인 토큰 ──

const OH: Record<string, { color: string; soft: string }> = {
  목: { color: 'var(--sj-el-wood)', soft: 'color-mix(in srgb, var(--sj-el-wood) 16%, transparent)' },
  화: { color: 'var(--sj-el-fire)', soft: 'color-mix(in srgb, var(--sj-el-fire) 16%, transparent)'  },
  토: { color: 'var(--sj-el-earth)', soft: 'color-mix(in srgb, var(--sj-el-earth) 16%, transparent)'  },
  금: { color: 'var(--sj-el-metal)', soft: 'color-mix(in srgb, var(--sj-el-metal) 14%, transparent)' },
  수: { color: 'var(--sj-el-water)', soft: 'color-mix(in srgb, var(--sj-el-water) 16%, transparent)' },
};

// CSS 변수로 폰트 참조 (layout.tsx에서 next/font/google로 로드)
const SERIF = 'var(--font-noto-serif-kr), "Apple SD Gothic Neo", serif';
const MONO  = 'var(--font-ibm-plex-mono), "Courier New", monospace';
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

// ── KoLabel ──
function KoLabel({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <span style={{ fontFamily: SANS, fontSize: 12.5, fontWeight: 600, letterSpacing: 0.2, color: INK.ink45, ...style }}>
      {children}
    </span>
  );
}

// ── Panel ──
function Panel({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <div style={{ border: `1px solid ${INK.cardLine}`, borderRadius: 8, background: INK.card, ...style }}>
      {children}
    </div>
  );
}

// ── Hair 구분선 ──
function Hair({ style }: { style?: React.CSSProperties }) {
  return <div style={{ height: 1, background: INK.hair, ...style }} />;
}

// ── TapChar ──
// 원국 글자 — 오행 색을 한 톤 눌러서 쓴다.
function TapChar({ char, el, size, onTap }: { char: string; el: string; size: number; onTap: () => void }) {
  // 오행 색은 먹에 섞어 한 톤 눌러서 — 다섯 색이 같이 서도 원색처럼 튀지 않게 (2026-12-22)
  const c = OH[el]?.color;
  return (
    <span
      onClick={(e) => { e.stopPropagation(); onTap(); }}
      style={{ display: 'inline-block', cursor: 'pointer', fontSize: size, fontWeight: 500,
        fontFamily: SERIF, lineHeight: 1.15, color: c ? `color-mix(in srgb, ${c} 82%, var(--sj-ink))` : INK.ink, borderRadius: 4 }}
    >
      {char}
    </span>
  );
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
  return (
    <p style={{ margin: 0, fontFamily: SANS, fontSize: 13, lineHeight: 1.5, color: INK.ink45 }}>
      점선 밑줄이 있는 말은 눌러 보면 쉬운 뜻이 나와요.
    </p>
  );
}

// ── DetailSheet ──
function DetailSheet({ data, onClose }: { data: DetailPayload | null; onClose: () => void }) {
  const { m } = useContext(SajuUICtx);
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (data) requestAnimationFrame(() => setShow(true));
    else setShow(false);
  }, [data]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);

  if (!data) return null;

  // 2026-12-22: 글자 풀이 창도 먹 글자 하나로 — 오행 색·빛번짐 없이
  const accent = INK.ink;

  const panelBase: React.CSSProperties = {
    position: 'fixed', background: 'var(--sj-bg-raise)', zIndex: 200,
    border: `1px solid ${INK.cardLine}`,
    boxShadow: '0 -10px 60px rgba(0,0,0,.6), 0 10px 60px rgba(0,0,0,.6)',
    fontFamily: SERIF, color: INK.ink, boxSizing: 'border-box',
    transition: 'transform .26s cubic-bezier(.2,.7,.3,1)',
    overflowY: 'auto',
  };

  const panelStyle: React.CSSProperties = m
    ? { ...panelBase, left: 0, right: 0, bottom: 0, borderRadius: '16px 16px 0 0',
        padding: '14px 22px 30px', maxHeight: '86vh',
        transform: show ? 'translateY(0)' : 'translateY(101%)' }
    : { ...panelBase, top: 0, bottom: 0, right: 0, width: 440,
        padding: '34px 36px',
        transform: show ? 'translateX(0)' : 'translateX(101%)' };

  return (
    <div
      onClick={onClose}
      style={{ position: 'fixed', inset: 0, zIndex: 199,
        background: 'rgb(var(--sj-bg-rgb) / .62)', backdropFilter: 'blur(3px)',
        opacity: show ? 1 : 0, transition: 'opacity .26s' }}
    >
      <div onClick={e => e.stopPropagation()} style={panelStyle}>
        {m && <div style={{ width: 40, height: 4, borderRadius: 2, background: INK.ink28, margin: '0 auto 18px' }} />}
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: m ? 0 : -10 }}>
          <button onClick={onClose} aria-label="닫기"
            style={{ border: 'none', background: 'transparent', color: INK.ink45,
              fontSize: 21, lineHeight: 1, cursor: 'pointer', padding: 4, minWidth: 44, minHeight: 44 }}>×</button>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
          <span style={{ fontSize: data.head.length > 2 ? (m ? 44 : 52) : 72, lineHeight: data.head.length > 2 ? 1.1 : 0.9, wordBreak: 'keep-all', fontWeight: 500, color: accent,
            fontFamily: SERIF }}>{data.head}</span>
          {data.han && <span style={{ fontSize: 30, fontWeight: 300, fontFamily: SERIF, color: INK.ink70 }}>{data.han}</span>}
        </div>
        {data.chips.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, marginTop: 16 }}>
            {data.chips.map((ch, i) => (
              <span key={i} style={{ fontSize: 13, color: INK.ink70,
                border: `1px solid ${INK.cardLine}`, borderRadius: 20, padding: '5px 13px' }}>{ch}</span>
            ))}
          </div>
        )}
        <div style={{ marginTop: 26, display: 'flex', flexDirection: 'column', gap: 22 }}>
          {data.blocks.filter(b => b.text).map((b, i) => (
            <div key={i}>
              <KoLabel style={{ fontSize: 11, color: INK.ink45 }}>{b.label}</KoLabel>
              <p style={{ fontSize: 16, lineHeight: 1.75, color: INK.ink, margin: '8px 0 0' }}>{b.text}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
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

// 풀이 아래 보조 버튼 — 손가락으로 누르기 쉬운 높이(44px)
const ACTION_BTN: React.CSSProperties = {
  border: `1px solid ${INK.cardLine}`, background: 'transparent', color: INK.ink70,
  borderRadius: 8, minHeight: 44, padding: '0 18px', cursor: 'pointer',
  fontFamily: SERIF, fontSize: 14,
};

// ── AI 해석 컴포넌트 ──
function ReadingTab({ birth, initialType = 'full', cachedSections, cachedOldVoice = false, onReadingId, onShare, onShareReading, result = null, onSections, titleInHero = false, hanji = null }: {
  birth: BirthParams | null;
  initialType?: ReadingType;
  cachedSections?: ReadingSection[] | null;
  /** 저장된 풀이가 예전 말투(용어 많은 버전)로 쓰였는지 */
  cachedOldVoice?: boolean;
  onReadingId?: (id: string) => void;
  onShare?: () => void;
  /** 저장된 풀이가 있을 때 — 풀이 자체(링크·카드·PDF) 공유 시트를 연다 */
  onShareReading?: () => void;
  /** 원국 — 풀이 카드 옆에 근거 그림(오행 막대·올해 간지·신살·대운·행운 카드)을 붙이는 데 쓴다 */
  result?: SajuUIResult | null;
  /** 풀이가 바뀔 때마다 — 맨 위 대표 카드가 총평 제목을 보여 준다 */
  onSections?: (sections: ReadingSection[]) => void;
  /** 총평 제목을 위 대표 카드가 이미 보여 주는지 — 한눈에 보기에서 같은 제목을 또 크게 쓰지 않는다 */
  titleInHero?: boolean;
  /** 새 디자인(한지) 계산값 — 있으면 한지 화면으로 그린다 (지금은 종합 풀이만) */
  hanji?: HanjiData | null;
}) {
  const paywall = usePaywall();
  // PC 넓은 화면 — 요약(왼쪽, 따라 내려옴) + 본문(오른쪽, 읽기 좋은 폭) 두 칸. 태블릿·폰은 지금처럼 한 줄
  const wide = !useIsMobile(1024);
  const rich = useMemo<RichData | null>(
    () => result ? buildRichData(result.pillars, result.advanced, result.elements) : null,
    [result],
  );
  const [reading, setReading] = useState<ReadingResponse | null>(
    cachedSections ? { cacheKey: '', cached: true, sections: cachedSections, tier: 'free', cautions: [] } : null
  );
  useEffect(() => { if (reading) onSections?.(reading.sections); }, [reading]); // eslint-disable-line react-hooks/exhaustive-deps
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [creditZero, setCreditZero] = useState<{ earn: { key: string; text: string }[] } | null>(null);
  // 하루 새 풀이 상한(429) — 오류가 아니라 안내다. 빨간 글씨·"다시 시도" 를 붙이지 않는다
  const [limitNote, setLimitNote] = useState<string | null>(null);
  // "다시 풀이받기" 가 크레딧을 쓰는지 — 무료 모드·관리자면 쓰지 않는다.
  // 저장된 풀이로 들어오면 응답에 credit 이 없으므로 따로 묻는다. 모르면 아무것도 적지 않는다.
  const [refreshCosts, setRefreshCosts] = useState(false);
  useEffect(() => {
    if (!birth) return;
    fetch('/api/saju/credits')
      .then(r => r.ok ? r.json() : null)
      .then((d: { free?: boolean; admin?: boolean } | null) => { if (d) setRefreshCosts(!d.free && !d.admin); })
      .catch(() => {});
  }, [birth]);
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

  const payloadOf = (b: BirthParams) => ({
    year: b.year, month: b.month, day: b.day,
    hour: b.hour, minute: b.minute, sex: b.sex, longitudeE: b.longitudeE,
    dayBoundaryRule: b.dayBoundaryRule, applyHapHwa: b.applyHapHwa,
    name: b.name, concern: b.concern, tier: 'free', type: initialType,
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

  const load = useCallback(async (refresh = false) => {
    if (!birth) { setErr('친구가 공유한 풀이예요. 내 사주를 보려면 아래에 생일을 넣어 주세요.'); return; }
    setLoading(true); setErr(null); setLimitNote(null); setResumed(false);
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
        const j = await res.json().catch(() => ({})) as { error?: string; message?: string; earn?: { key: string; text: string }[] };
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

  return (
    <div>
      {loading && hanji && (
        <HanjiWaiting title={resumed ? '아까 시작한 풀이를 마저 쓰고 있어요' : '풀이를 쓰고 있어요'}
          lines={['여덟 글자를 하나씩 읽고 있어요', '다섯 기운을 세고 있어요', `풀이 ${SECTION_TITLES[initialType].length}편을 적고 있어요`]}>
          <div role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}
            style={{ width: '100%', maxWidth: 260, height: 3, margin: '18px auto 0', background: HANJI.rule, overflow: 'hidden' }}>
            <div style={{ width: `${progress}%`, height: '100%', background: HANJI.ink, transition: 'width 0.5s linear' }} />
          </div>
          <p style={{ margin: '12px 0 0', fontFamily: SANS, fontSize: 13, color: HANJI.ink3, lineHeight: 1.6, wordBreak: 'keep-all' }}>
            {slow ? '평소보다 오래 걸리고 있어요. 조금만 더 기다려 주세요.'
              : resumed ? '다시 누르지 않아도 돼요. 다 쓰면 여기에 바로 나와요.'
              : '자세히 쓰느라 1분 남짓 걸려요. 화면을 나갔다 와도 이어서 보여 드려요.'}
          </p>
        </HanjiWaiting>
      )}
      {loading && !hanji && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, padding: '48px 0 40px' }}>
          <span style={{ fontSize: 15, color: INK.ink70, fontFamily: SANS, fontWeight: 600 }}>
            {resumed
              ? '아까 시작한 풀이를 마저 쓰고 있어요'
              : `내 사주로 풀이 ${SECTION_TITLES[initialType].length}편을 쓰고 있어요`}
          </span>
          <div role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}
            style={{ width: '100%', maxWidth: 320, height: 6, borderRadius: 3, background: INK.hair, overflow: 'hidden' }}>
            <div style={{ width: `${progress}%`, height: '100%', background: INK.gold, borderRadius: 3, transition: 'width 0.5s linear' }} />
          </div>
          {/* 뭘 기다리는지 모르는 게 로딩을 길게 만든다 — 나올 목록을 미리 보여준다 */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center', maxWidth: 420 }}>
            {SECTION_TITLES[initialType].map((t, i) => (
              <span key={i} style={{ fontFamily: SANS, fontSize: 12, color: INK.ink45,
                border: `1px solid ${INK.hair}`, borderRadius: 20, padding: '4px 10px' }}>
                {t}
              </span>
            ))}
          </div>
          <span style={{ fontSize: 13, color: INK.ink45, fontFamily: SANS, textAlign: 'center', lineHeight: 1.6 }}>
            {slow
              ? '평소보다 오래 걸리고 있어요. 조금만 더 기다려 주세요.'
              : resumed
                ? '다시 누르지 않아도 돼요. 다 쓰면 여기에 바로 나와요.'
                : initialType === 'full'
                  ? '자세히 쓰느라 1분 남짓 걸려요. 화면을 나갔다 와도 이어서 보여 드려요.'
                  : '보통 30초쯤 걸려요. 화면을 나갔다 와도 이어서 보여 드려요.'}
          </span>
        </div>
      )}
      {creditZero && !loading && (
        <CreditZeroPanel earn={creditZero.earn} type={initialType} />
      )}
      {limitNote && !loading && (
        <p style={{ margin: 0, padding: '24px 8px', textAlign: 'center', fontFamily: SERIF, fontSize: 16,
          lineHeight: 1.7, color: INK.ink70, wordBreak: 'keep-all' }}>
          {limitNote}
        </p>
      )}
      {err && !loading && (
        <div style={{ textAlign: 'center', padding: '24px 0' }}>
          <p style={{ fontSize: 14, lineHeight: 1.6, color: '#d98a7c', margin: '0 0 12px' }}>{err}</p>
          <button onClick={() => load()}
            style={{ border: `1px solid ${INK.cardLine}`, background: 'transparent', color: INK.ink70,
              borderRadius: 8, minHeight: 44, padding: '0 22px', cursor: 'pointer', fontFamily: SERIF, fontSize: 14 }}>
            다시 시도
          </button>
        </div>
      )}
      {reading && !loading && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          style={{ display: 'flex', flexDirection: 'column', gap: 12, width: '100%' }}>
          {cachedOldVoice && birth && reading.sections === cachedSections && (
            <div style={{ padding: '14px 16px', borderRadius: 10, border: `1px solid ${INK.cardLine}`,
              background: INK.panel, display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'flex-start' }}>
              <p style={{ margin: 0, fontFamily: SANS, fontSize: 14.5, lineHeight: 1.65, color: INK.ink, wordBreak: 'keep-all' }}>
                예전 말투로 쓴 풀이예요. 지금은 용어 없이 더 쉽게 써 드려요.
              </p>
              <button onClick={() => { track('saju_voice_upgrade', { type: initialType }); load(); }}
                style={{ ...ACTION_BTN, color: INK.ink, borderColor: INK.ink28 }}>
                새 말투로 다시 받기
              </button>
            </div>
          )}
          {reading.cautions.length > 0 && (
            <p style={{ fontSize: 13, lineHeight: 1.6, fontFamily: SANS, color: INK.ink70, border: `1px solid ${INK.cardLine}`,
              background: INK.panel, borderRadius: 8, padding: '10px 12px', margin: 0, wordBreak: 'keep-all' }}>
              ⚠ {reading.cautions.join(' · ')}
            </p>
          )}
          {hanji
            ? <>
                {birth?.concern && <ConcernNote concern={birth.concern} />}
                <PlainTermHint texts={reading.sections.map((x: ReadingSection) => {
                  const r = splitRemedy(x.body);
                  const parts = splitReadingBody(r.text, { hasRemedy: !!r.remedy });
                  return [...parts.lead, parts.action ?? ''].join('\n');
                })} />
                <GatedSections reading="full" sections={reading.sections} enabled={!!birth}
                  subject={birth ? [birth.year, birth.month, birth.day, birth.hour ?? 'x', birth.minute ?? 'x', birth.sex].join('-') : 'shared'}
                  renderOpen={(s: ReadingSection, i: number) => <HanjiSectionCard section={s} index={i} data={hanji} />} />
              </>
            : initialType === 'today'
            ? <TodayCards sections={reading.sections} todayPillar={reading.todayPillar} streak={reading.credit?.streak} streakReward={reading.credit?.streakReward} />
            : wide && reading.sections.length >= 4
            ? <div style={{ display: 'grid', gridTemplateColumns: '340px minmax(0, 1fr)', gap: 24, alignItems: 'start' }}>
                {/* 왼쪽 — 한눈에 보기 · 목차. 본문을 읽는 동안 화면에 따라 내려온다 */}
                <aside style={{ position: 'sticky', top: 84, maxHeight: 'calc(100vh - 100px)', overflowY: 'auto',
                  display: 'flex', flexDirection: 'column', gap: 12, scrollbarWidth: 'none' }}>
                  <ReadingSummary sections={reading.sections} type={initialType} lucky={rich?.lucky ?? null} titleInHero={titleInHero}
                    freeLabels={paywall.on && birth ? FREE_LABELS[initialType] : null} side />
                  <ReadingToc sections={reading.sections} vertical />
                </aside>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
                  {initialType === 'full' && result && <TimingTimeline result={result} type="full" />}
                  {birth?.concern && <ConcernNote concern={birth.concern} />}
                  <PlainTermHint texts={reading.sections.map((x: ReadingSection) => {
                    const r = splitRemedy(x.body);
                    const parts = splitReadingBody(r.text, { hasRemedy: !!r.remedy });
                    return [...parts.lead, parts.action ?? ''].join('\n');
                  })} />
                  <GatedSections reading={initialType} sections={reading.sections} enabled={!!birth}
                    subject={birth ? [birth.year, birth.month, birth.day, birth.hour ?? 'x', birth.minute ?? 'x', birth.sex].join('-') : 'shared'}
                    renderOpen={(s: ReadingSection, i: number) => <ReadingSectionCard section={s} index={i} rich={rich} />} />
                </div>
              </div>
            : <>
                <ReadingSummary sections={reading.sections} type={initialType} lucky={rich?.lucky ?? null} titleInHero={titleInHero}
                  freeLabels={paywall.on && birth ? FREE_LABELS[initialType] : null} />
                {/* 종합 풀이도 10년 흐름 표시를 본다 — 연애·직업은 탭 위에 따로 있다 */}
                {initialType === 'full' && result && <TimingTimeline result={result} type="full" />}
                {birth?.concern && <ConcernNote concern={birth.concern} />}
                <ReadingToc sections={reading.sections} />
                <PlainTermHint texts={reading.sections.map((x: ReadingSection) => {
                  const r = splitRemedy(x.body);
                  const parts = splitReadingBody(r.text, { hasRemedy: !!r.remedy });
                  return [...parts.lead, parts.action ?? ''].join('\n');
                })} />
                {/* 결제 모드가 켜져 있으면 앞부분만 열고 나머지를 잠근다 (꺼져 있으면 그대로).
                    공유 링크로 연 풀이(birth 없음)는 늘 전부 무료 — 사용자 결정 2026-12-22 */}
                <GatedSections reading={initialType} sections={reading.sections} enabled={!!birth}
                  subject={birth ? [birth.year, birth.month, birth.day, birth.hour ?? 'x', birth.minute ?? 'x', birth.sex].join('-') : 'shared'}
                  renderOpen={(s: ReadingSection, i: number) => <ReadingSectionCard section={s} index={i} rich={rich} />} />
              </>}
          {birth && <ReadingActions showTop={initialType !== 'today' && reading.sections.length > 3}
            onShareReading={onShareReading} onShare={onShare} onRefresh={() => load(true)} refreshCosts={refreshCosts} />}
          {/* 공유받은 화면 — 이 풀이를 카드·PDF 로 간직 */}
          {!birth && onShareReading && (
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: 12 }}>
              <button onClick={onShareReading} style={ACTION_BTN}>이 풀이 카드·PDF로 저장</button>
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
}

/**
 * 풀이 끝 버튼 줄 — 주 버튼 하나(공유·PDF), 나머지는 작게 (2026-12-22 "왜케 하찮게 생겼냐").
 */
export function ReadingActions({ showTop, onShareReading, onShare, onRefresh, refreshCosts }: {
  showTop: boolean; onShareReading?: () => void; onShare?: () => void; onRefresh: () => void; refreshCosts: boolean;
}) {
  const { m } = useContext(SajuUICtx);
  const primary = onShareReading ? { label: '풀이 공유 · PDF 저장', on: onShareReading } : onShare ? { label: '카드 공유', on: onShare } : null;
  const quiet: React.CSSProperties = { border: 'none', background: 'transparent', cursor: 'pointer', minHeight: 44, padding: '0 12px',
    fontFamily: SANS, fontSize: 14.5, color: INK.ink70, textDecoration: 'underline', textUnderlineOffset: 4, textDecorationColor: INK.ink28 };
  return (
    <div style={{ marginTop: 20, padding: m ? '20px 16px 14px' : '26px 28px 18px', ...SAJU_CARD_FRAME, textAlign: 'center' }}>
      <p style={{ margin: 0, fontFamily: SERIF, fontSize: m ? 17 : 19, fontWeight: 700, color: INK.ink, wordBreak: 'keep-all' }}>
        풀이를 다 읽었어요
      </p>
      <p style={{ margin: '6px 0 0', fontFamily: SANS, fontSize: 14, color: INK.ink70, wordBreak: 'keep-all' }}>
        사진·PDF로 저장해 두거나 친구에게 보낼 수 있어요.
      </p>
      {primary && (
        <button type="button" onClick={primary.on}
          style={{ marginTop: 16, width: '100%', maxWidth: 380, minHeight: 52, borderRadius: 12, border: 'none', cursor: 'pointer',
            background: INK.gold, color: INK.onGold, fontFamily: SANS, fontSize: 16, fontWeight: 700 }}>
          {primary.label}
        </button>
      )}
      <div style={{ marginTop: 8, display: 'flex', gap: 4, justifyContent: 'center', flexWrap: 'wrap' }}>
        <button type="button" onClick={onRefresh} style={quiet}>↻ 다시 풀이받기</button>
        {showTop && (
          <button type="button" onClick={() => document.getElementById('saju-sec-0')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            style={quiet}>↑ 처음으로</button>
        )}
      </div>
      <p style={{ margin: '2px 0 0', fontFamily: SANS, fontSize: 12.5, color: INK.ink45, lineHeight: 1.6, wordBreak: 'keep-all' }}>
        다시 풀이받기는 사주 원국은 그대로 두고 해석 문장만 새로 써요{refreshCosts ? ' (크레딧 1개)' : ''}.
      </p>
    </div>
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
 */
function HanjiSectionCard({ section, index, data }: { section: ReadingSection; index: number; data: HanjiData }) {
  const { text, remedy: rawRemedy } = splitRemedy(section.body);
  const todo = rawRemedy?.find(t => /^오늘\s*할\s*것\s*[:：]/.test(t))?.replace(/^오늘\s*할\s*것\s*[:：]\s*/, '') ?? null;
  const { lead, why, action } = splitReadingBody(text, { hasRemedy: !!rawRemedy });
  const used = new Set<string>();
  const P: React.CSSProperties = { fontFamily: SANS, fontSize: 16.5, lineHeight: 1.85, color: HANJI.ink2, wordBreak: 'keep-all', overflowWrap: 'anywhere' };
  const paras = lead.map((para, k) => (
    <p key={k} style={{ ...P, margin: k === 0 ? 0 : '14px 0 0' }}><PlainTermText text={para} used={used} /></p>
  ));
  const whyFold = why.length > 0 && (
    <details style={{ marginTop: 12 }}>
      <summary style={{ fontFamily: SANS, fontSize: 13, color: HANJI.ink3, cursor: 'pointer', listStyle: 'none', minHeight: 32, display: 'flex', alignItems: 'center' }}>왜 이렇게 봤는지 ▾</summary>
      {why.map((w, k) => (
        <p key={k} style={{ margin: k === 0 ? '4px 0 0' : '8px 0 0', fontFamily: SANS, fontSize: 14, lineHeight: 1.7, color: HANJI.ink3, wordBreak: 'keep-all' }}>
          <PlainTermText text={w} used={used} />
        </p>
      ))}
    </details>
  );
  const mark = HANJI_NUMERAL[index] ?? String(index + 1);
  const sectionStyle: React.CSSProperties = { paddingLeft: 0, paddingRight: 0 };

  if (section.label === '처방') {
    return (
      <HanjiSection id={`saju-sec-${index}`} style={sectionStyle}>
        <HanjiChapter mark={mark} title="처방" />
        <div style={{ marginTop: 22 }}>
          <HanjiRemedy title={section.title} lucky={data.lucky} todo={todo ?? (action ? <PlainTermText text={action} used={used} /> : undefined)}>
            {paras}
            {todo && action && <HanjiAction><PlainTermText text={action} used={used} /></HanjiAction>}
            {whyFold}
          </HanjiRemedy>
        </div>
      </HanjiSection>
    );
  }

  const spot = hanjiSpot(section.label, data);
  const visual = hanjiVisual(section.label, data);
  return (
    <HanjiSection id={`saju-sec-${index}`} style={sectionStyle}>
      <div style={{ display: 'grid', gridTemplateColumns: spot ? 'minmax(0, 1fr) 112px' : '1fr', gap: 10, alignItems: 'center' }}>
        <div>
          <HanjiChapter mark={mark} title={section.label ?? ''} />
          <h3 style={{ margin: '18px 0 0', fontFamily: SERIF, fontSize: 'clamp(22px, 5.8vw, 25px)', fontWeight: 700, lineHeight: 1.42,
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

export function ReadingSectionCard({ section, index, rich = null }: { section: ReadingSection; index: number; rich?: RichData | null }) {
  const { m } = useContext(SajuUICtx);
  const { text, remedy: rawRemedy } = splitRemedy(section.body);
  // 라벨에 맞는 근거 그림 (오행 막대·올해 간지·관계 신살·대운 띠·행운 카드). 모르는 라벨이면 없다.
  const extras = sectionExtras(section.label, rich, m);
  // 행운 카드가 색·숫자·방향을 그리면 글로 온 같은 칩은 뺀다 — "오늘 할 것" 만 남긴다
  const remedyChips = extras.lucky && rawRemedy
    ? rawRemedy.filter(t => !/^(색|숫자|방향)\s*[:：]/.test(t))
    : rawRemedy;
  // "오늘 할 것: …" 은 알약이 아니라 행동 카드로 따로 (2026-12-22 "왜케 하찮게 생겼냐")
  const todo = remedyChips?.find(t => /^오늘\s*할\s*것\s*[:：]/.test(t))?.replace(/^오늘\s*할\s*것\s*[:：]\s*/, '') ?? null;
  const chips = remedyChips?.filter(t => !/^오늘\s*할\s*것\s*[:：]/.test(t)) ?? [];
  const remedy = chips.length ? chips : null;
  // 빈 줄이 없으면 문장 2~3개씩 묶어 문단을 만든다 — 통으로 온 본문이 벽처럼 보이지 않게
  // 본문은 "본문 / 근거 / 해볼 것" 3문단으로 온다 (voice.ts). 근거는 접어 두고, 해볼 것은 따로 눈에 띄게.
  const { lead: bodyParas, why, action } = splitReadingBody(text, { hasRemedy: !!rawRemedy });
  // 섹션마다 처음 나온 용어만 밑줄 (렌더마다 새로 — 같은 Set 을 다시 쓰면 두 번째 렌더에서 밑줄이 사라진다)
  const used = new Set<string>();
  return (
    <section id={`saju-sec-${index}`}
      style={{ scrollMarginTop: m ? 84 : 108, padding: m ? '22px 18px 24px' : '30px 34px 32px', borderRadius: 12,
        background: 'var(--sj-bg-raise)', border: `1px solid ${INK.cardLine}` }}>
      {/* 꼬리표: 번호 · 이 칸이 무엇을 다루는지 */}
      <p style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8,
        fontFamily: SANS, fontSize: 13, fontWeight: 600, color: INK.accent }}>
        <span style={{ fontWeight: 500, color: INK.ink45 }}>
          {String(index + 1).padStart(2, '0')}
        </span>
        {section.label && <span>{section.label}</span>}
      </p>
      <h3 style={{ margin: '8px 0 0', fontFamily: SERIF, fontSize: m ? 20 : 22, fontWeight: 700,
        color: INK.ink, lineHeight: 1.45, letterSpacing: -0.3, wordBreak: 'keep-all' }}>
        {section.title}
      </h3>
      <div style={{ height: 1, background: INK.hair, margin: m ? '16px 0 18px' : '18px 0 20px' }} />
      {extras.top}
      {bodyParas.map((para, k) => (
        <p key={k} style={{ fontFamily: SANS, fontSize: m ? 16 : 16.5, color: INK.ink, lineHeight: 1.8,
          letterSpacing: -0.1, wordBreak: 'keep-all', overflowWrap: 'anywhere',
          margin: k === bodyParas.length - 1 ? 0 : '0 0 1em' }}>
          <PlainTermText text={para} used={used} />
        </p>
      ))}
      {why.length > 0 && (
        <WhyFold>
          {why.map((w, k) => (
            <p key={k} style={{ margin: k === why.length - 1 ? 0 : '0 0 0.8em' }}>
              <PlainTermText text={w} used={used} />
            </p>
          ))}
        </WhyFold>
      )}
      {action && <ActionBox m={m}><PlainTermText text={action} used={used} /></ActionBox>}
      {todo && <TodoCard text={todo} m={m} />}
      {extras.bottom}
      {remedy && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 18 }}>
          {remedy.map((r, k) => (
            <span key={k} style={{ fontFamily: SANS, fontSize: 14, lineHeight: 1.5,
              color: INK.ink, background: INK.panel,
              border: `1px solid ${INK.cardLine}`, borderRadius: 20, padding: '6px 13px' }}>
              {r}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}

/** 오늘 할 것 — 해 봤으면 눌러 두는 행동 카드. 표시는 이 기기에 오늘 날짜로만 남는다. */
function TodoCard({ text, m }: { text: string; m: boolean }) {
  const key = `saju:todo-done:${new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10)}:${text.length}:${text.slice(0, 12)}`;
  const [done, setDone] = useState(false);
  useEffect(() => { try { setDone(localStorage.getItem(key) === '1'); } catch { /* 저장 못 하는 브라우저 */ } }, [key]);
  const toggle = () => {
    const next = !done;
    setDone(next);
    try { if (next) localStorage.setItem(key, '1'); else localStorage.removeItem(key); } catch { /* 무시 */ }
  };
  return (
    <div style={{ marginTop: 18, padding: m ? '16px 16px' : '18px 20px', ...SAJU_CARD_FRAME,
      display: 'flex', gap: m ? 12 : 16, alignItems: m ? 'flex-start' : 'center', flexDirection: m ? 'column' : 'row' }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', flex: 1, minWidth: 0 }}>
        <span aria-hidden style={{ flex: '0 0 auto', width: 40, height: 40, borderRadius: '50%', display: 'grid', placeItems: 'center',
          background: 'rgb(var(--sj-gold-rgb) / 0.14)', color: INK.gold, fontFamily: SERIF, fontSize: 18, fontWeight: 700 }}>日</span>
        <div style={{ minWidth: 0 }}>
          <p style={{ margin: 0, fontFamily: SANS, fontSize: 12.5, fontWeight: 700, color: INK.gold, letterSpacing: 0.5 }}>오늘 할 것</p>
          <p style={{ margin: '4px 0 0', fontFamily: SERIF, fontSize: m ? 17 : 18, fontWeight: 600, color: INK.ink, lineHeight: 1.55,
            wordBreak: 'keep-all', overflowWrap: 'anywhere', textDecoration: done ? 'line-through' : 'none',
            textDecorationColor: INK.ink45, opacity: done ? 0.6 : 1 }}>
            {text}
          </p>
        </div>
      </div>
      <button type="button" onClick={toggle} aria-pressed={done}
        style={{ flex: '0 0 auto', alignSelf: m ? 'stretch' : 'center', minHeight: 44, padding: '0 18px', borderRadius: 10, cursor: 'pointer',
          fontFamily: SANS, fontSize: 14.5, fontWeight: 600,
          border: `1px solid ${done ? INK.gold : INK.cardLine}`,
          background: done ? 'rgb(var(--sj-gold-rgb) / 0.14)' : 'transparent', color: done ? INK.gold : INK.ink }}>
        {done ? '✓ 해 봤어요' : '해 봤어요'}
      </button>
    </div>
  );
}

// ── 한눈에 — 10편을 다 읽기 전에 결론부터 ──
const SUMMARY_PICKS: Partial<Record<ReadingType, { label: string; show: string }[]>> = {
  full:   [{ label: '강점', show: '강점' }, { label: '약점', show: '조심할 점' }, { label: '올해', show: '올해' }],
  love:   [{ label: '인연', show: '인연' }, { label: '타이밍', show: '타이밍' }, { label: '피할 유형', show: '피할 사람' }],
  career: [{ label: '직업', show: '맞는 일' }, { label: '재물', show: '돈' }, { label: '타이밍', show: '타이밍' }],
};

function ReadingSummary({ sections, type, lucky = null, titleInHero = false, freeLabels = null, side = false }: {
  sections: ReadingSection[]; type: ReadingType;
  /** PC 왼쪽 좁은 칸에 놓일 때 — 안쪽 여백을 줄인다 */
  side?: boolean;
  /** 결제 모드에서 무료로 열린 섹션 라벨 — 잠긴 섹션(처방)의 "오늘 할 것" 을 위로 끌어올리지 않는다 */
  freeLabels?: string[] | null;
  /** 용신 기준 색·숫자·방향 — 있으면 맨 아래 한 줄 */
  lucky?: LuckyCard | null;
  /** 총평 제목을 위 대표 카드가 이미 보여 주면 여기선 크게 되풀이하지 않는다 */
  titleInHero?: boolean;
}) {
  const { m } = useContext(SajuUICtx);
  if (sections.length < 4) return null;
  const top = sections[0];
  const showTitle = !(titleInHero && top.label === '총평');
  let picks = (SUMMARY_PICKS[type] ?? [])
    .map(p => { const i = sections.findIndex(s => s.label === p.label); return i > 0 ? { i, show: p.show } : null; })
    .filter((x): x is { i: number; show: string } => x !== null);
  if (picks.length < 2) picks = [1, 2, 3].map(i => ({ i, show: sections[i]?.label ?? '' }));
  // 이번 주 해볼 것: 처방의 "오늘 할 것" 칩 → 없으면 총평의 마지막 문단
  let todo: string | null = null;
  for (const sec of sections) {
    if (freeLabels && !(sec.label && freeLabels.includes(sec.label))) continue;
    const r = splitRemedy(sec.body).remedy?.find(t => /^오늘\s*할\s*것\s*[:：]/.test(t));
    if (r) { todo = r.replace(/^오늘\s*할\s*것\s*[:：]\s*/, ''); break; }
  }
  if (!todo) {
    const tp = splitParagraphs(splitRemedy(top.body).text);
    if (tp.length >= 3) todo = tp[tp.length - 1];
  }
  const jump = (i: number) => document.getElementById(`saju-sec-${i}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return (
    <div style={{ padding: m ? '22px 18px' : side ? '22px 22px' : '28px 32px', borderRadius: 12,
      background: 'var(--sj-bg-raise)', border: `1px solid ${INK.cardLine}` }}>
      <p style={{ margin: 0, fontFamily: SANS, fontSize: 13, fontWeight: 700, color: INK.accent }}>한눈에 보기</p>
      {showTitle && (
        <p style={{ margin: '8px 0 0', fontFamily: SERIF, fontSize: m ? 21 : 24, fontWeight: 700, color: INK.ink,
          lineHeight: 1.4, letterSpacing: -0.3, wordBreak: 'keep-all' }}>
          {top.title}
        </p>
      )}
      <div style={{ marginTop: showTitle ? 16 : 10, display: 'flex', flexDirection: 'column' }}>
        {picks.map(({ i, show }) => (
          <button key={i} type="button" onClick={() => jump(i)}
            style={{ display: 'flex', alignItems: 'baseline', gap: 12, textAlign: 'left', cursor: 'pointer',
              background: 'transparent', border: 'none', borderTop: `1px solid ${INK.hair}`,
              padding: '12px 0', color: INK.ink, width: '100%' }}>
            <span style={{ flex: '0 0 64px', fontFamily: SANS, fontSize: 13, fontWeight: 600, color: INK.ink45 }}>{show}</span>
            <span style={{ flex: 1, fontFamily: SANS, fontSize: 15.5, lineHeight: 1.55, wordBreak: 'keep-all' }}>{sections[i].title}</span>
            <span aria-hidden style={{ color: INK.ink28, fontSize: 13 }}>›</span>
          </button>
        ))}
      </div>
      {todo && (
        <div style={{ marginTop: 6, padding: '14px 16px', borderRadius: 10, background: INK.panel }}>
          <p style={{ margin: '0 0 4px', fontFamily: SANS, fontSize: 12.5, fontWeight: 700, color: INK.ink70 }}>이번 주에 해볼 것</p>
          <p style={{ margin: 0, fontFamily: SANS, fontSize: 15.5, lineHeight: 1.65, color: INK.ink, wordBreak: 'keep-all' }}>{todo}</p>
        </div>
      )}
      {lucky && <LuckyRow lucky={lucky} />}
    </div>
  );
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
  const { m } = useContext(SajuUICtx);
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
  // PC 왼쪽 칸 — 세로 길(점과 선), 지금 읽는 칸은 제목까지
  if (vertical) return (
    <nav aria-label="풀이 목차" style={{ padding: '18px 18px 14px', ...SAJU_CARD_FRAME }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
        <span style={{ fontFamily: SERIF, fontSize: 16, fontWeight: 700, color: INK.ink }}>풀이 {total}편</span>
        <span style={{ fontFamily: SANS, fontSize: 12.5, color: active >= 0 ? INK.gold : INK.ink45, fontWeight: 600 }}>
          {active >= 0 ? `${readN} / ${total} 읽는 중` : '처음부터 읽어 보세요'}
        </span>
      </div>
      <div aria-hidden style={{ marginTop: 10, height: 4, borderRadius: 2, background: INK.hair, overflow: 'hidden' }}>
        <div style={{ width: `${pct}%`, height: '100%', background: INK.gold, transition: 'width .3s ease' }} />
      </div>
      <ol style={{ listStyle: 'none', margin: '12px 0 0', padding: 0, position: 'relative' }}>
        {/* 점을 잇는 세로선 */}
        <span aria-hidden style={{ position: 'absolute', left: 13, top: 16, bottom: 16, width: 1, background: INK.cardLine }} />
        {sections.map((s, i) => {
          const isCur = i === active, isRead = i < active;
          return (
            <li key={i} style={{ position: 'relative' }}>
              <button type="button" onClick={() => go(i)} aria-current={isCur ? 'location' : undefined}
                style={{ display: 'flex', alignItems: 'flex-start', gap: 12, width: '100%', textAlign: 'left', cursor: 'pointer',
                  border: 'none', borderRadius: 10, padding: isCur ? '9px 8px 10px 6px' : '7px 8px 7px 6px', margin: '1px 0',
                  background: isCur ? 'rgb(var(--sj-gold-rgb) / 0.10)' : 'transparent' }}>
                <span aria-hidden style={{ flex: '0 0 auto', marginTop: 2, width: 16, height: 16, borderRadius: '50%', boxSizing: 'border-box',
                  display: 'grid', placeItems: 'center', position: 'relative', zIndex: 1,
                  background: isRead ? INK.gold : INK.bgRaise,
                  border: `1.5px solid ${isRead || isCur ? INK.gold : INK.ink28}` }}>
                  {isCur && <span style={{ width: 6, height: 6, borderRadius: '50%', background: INK.gold }} />}
                  {isRead && <span style={{ fontSize: 9, lineHeight: 1, color: INK.onGold, fontWeight: 700 }}>✓</span>}
                </span>
                <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                  <span style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                    <span style={{ fontFamily: SANS, fontSize: 11.5, color: isCur ? INK.gold : INK.ink45, fontVariantNumeric: 'tabular-nums' }}>
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span style={{ fontFamily: SANS, fontSize: 14.5, lineHeight: 1.4, wordBreak: 'keep-all',
                      fontWeight: isCur ? 700 : 500, color: isCur ? INK.ink : isRead ? INK.ink70 : INK.ink }}>
                      {s.label || s.title}
                    </span>
                  </span>
                  {isCur && s.label && s.title && (
                    <span style={{ fontFamily: SANS, fontSize: 12.5, lineHeight: 1.5, color: INK.ink70, wordBreak: 'keep-all',
                      display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                      {s.title}
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
  // 폰 — 가로 칩. 읽는 칸은 금색으로 채우고, 읽은 칸은 ✓. 읽는 동안 위에 붙어 따라온다
  return (
    <div style={{ position: 'sticky', top: 56, zIndex: 5, padding: '10px 0 8px',
      background: 'rgb(var(--sj-bg-rgb) / 0.94)', backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, margin: '0 2px 8px' }}>
        <span style={{ fontFamily: SERIF, fontSize: 15, fontWeight: 700, color: INK.ink }}>풀이 {total}편</span>
        <span style={{ fontFamily: SANS, fontSize: 12.5, fontWeight: 600, color: active >= 0 ? INK.gold : INK.ink45 }}>
          {active >= 0 ? `${readN} / ${total}` : '눌러서 바로 가기'}
        </span>
      </div>
      <div ref={chipRow} style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 2, scrollbarWidth: 'none' }}>
        {sections.map((s, i) => {
          const isCur = i === active, isRead = i < active;
          return (
            <button key={i} data-toc={i} type="button" onClick={() => go(i)} aria-current={isCur ? 'location' : undefined}
              style={{ flex: '0 0 auto', cursor: 'pointer', whiteSpace: 'nowrap', fontFamily: SANS, fontSize: 14,
                fontWeight: isCur ? 700 : 500, minHeight: 40, padding: '0 14px', borderRadius: 20,
                border: `1px solid ${isCur ? INK.gold : INK.cardLine}`,
                background: isCur ? INK.gold : INK.card, color: isCur ? INK.onGold : isRead ? INK.ink70 : INK.ink }}>
              <span style={{ fontSize: 12, marginRight: 6, color: isCur ? INK.onGold : isRead ? INK.gold : INK.ink45 }}>
                {isRead ? '✓' : String(i + 1).padStart(2, '0')}
              </span>
              {s.label || s.title}
            </button>
          );
        })}
      </div>
      <div aria-hidden style={{ marginTop: 8, height: 3, borderRadius: 2, background: INK.hair, overflow: 'hidden' }}>
        <div style={{ width: `${pct}%`, height: '100%', background: INK.gold, transition: 'width .3s ease' }} />
      </div>
    </div>
  );
}

/** 입력한 고민을 되돌려준다 — "내가 쓴 걸 보고 풀었구나" 가 보여야 신뢰가 생긴다. */
function ConcernNote({ concern }: { concern: string }) {
  return (
    <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', padding: '14px 16px',
      borderRadius: 12, border: `1px solid ${INK.cardLine}`, background: INK.card }}>
      <span aria-hidden style={{ fontFamily: SERIF, fontSize: 16, color: INK.gold, lineHeight: 1.5, opacity: 0.8 }}>問</span>
      <span style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
        <span style={{ fontFamily: SERIF, fontSize: 13, color: INK.ink45 }}>
          적어주신 고민을 반영했습니다
        </span>
        <span style={{ fontFamily: SERIF, fontSize: 16, color: INK.ink, lineHeight: 1.6, wordBreak: 'keep-all' }}>
          &ldquo;{concern}&rdquo;
        </span>
      </span>
    </div>
  );
}

// ── 오늘의 사주 — 카드 3장 한 화면 (P3-1) ──
function TodayCards({ sections, todayPillar, streak, streakReward }: {
  sections: ReadingSection[];
  todayPillar?: ReadingResponse['todayPillar'];
  streak?: number;
  streakReward?: boolean;
}) {
  const { m } = useContext(SajuUICtx);
  const first = sections[0]?.body ?? '';
  const energyMatch = first.match(/에너지\s*([1-5])\s*\/\s*5/);
  const energy = energyMatch ? parseInt(energyMatch[1], 10) : null;
  const firstBody = energy !== null ? first.replace(/^\s*에너지\s*[1-5]\s*\/\s*5\.?\s*/, '') : first;
  // 2026-12-23 기준 §4: 다른 풀이 카드와 같은 바탕·선. 색은 금색 하나 (예전엔 종이색 고정 + 나무·불 색 상자라 다크 모드에서 혼자 튀었다)
  const ACCENT = ['rgb(var(--sj-gold-rgb) / 0.10)', INK.panel, INK.panel];
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', fontFamily: SERIF, fontSize: 14, color: INK.ink70 }}>
        <span title={todayPillar ? `오늘 일진 ${todayPillar.stem}${todayPillar.branch}` : undefined}>오늘 하루 흐름</span>
        {streak !== undefined && streak > 0 && (
          <span style={{ color: streakReward ? INK.gold : INK.ink45 }}>
            {streakReward ? '7일 연속 · 크레딧 +1' : `연속 ${streak}일 · 7일이면 +1`}
          </span>
        )}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: m ? '1fr' : 'repeat(3, minmax(0, 1fr))', gap: 10 }}>
        {sections.slice(0, 3).map((sec, i) => (
          <div key={i} style={{ padding: m ? '20px 18px' : 22, borderRadius: 12, background: 'var(--sj-bg-raise)', border: `1px solid ${INK.cardLine}`, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
              <div style={{ minWidth: 0 }}>
                <p style={{ fontSize: 13, fontWeight: 600, color: INK.accent, fontFamily: SANS, margin: 0 }}>
                  {sec.label ?? ['에너지', '집중', '주의'][i]}
                </p>
                {/* title 은 이제 라벨이 아니라 오늘을 한 줄로 찌르는 문장이다 */}
                <h3 style={{ fontSize: m ? 18.5 : 18, fontWeight: 700, fontFamily: SERIF, color: INK.ink,
                  margin: '6px 0 0', lineHeight: 1.45, wordBreak: 'keep-all' }}>
                  {sec.title}
                </h3>
              </div>
              {i === 0 && energy !== null && (
                <span style={{ display: 'flex', gap: 3, flexShrink: 0, marginTop: 4 }} aria-label={`에너지 ${energy}/5`}>
                  {[1,2,3,4,5].map(n => <span key={n} style={{ width: 8, height: 8, borderRadius: 4, background: n <= energy ? 'var(--sj-gold)' : INK.hair }} />)}
                </span>
              )}
            </div>
            {/* 안쪽 글 상자가 카드 바닥까지 차게 — 글 길이가 달라도 세 장이 한 모양으로 선다 (2026-12-22) */}
            <div style={{ background: ACCENT[i], padding: '14px 16px', borderRadius: 8, flex: 1 }}>
              {(() => {
                const used = new Set<string>();
                return splitParagraphs(i === 0 ? firstBody : sec.body).map((para, k, all) => (
                  <p key={k} style={{ fontSize: m ? 16 : 15.5, color: INK.ink, lineHeight: 1.8, wordBreak: 'keep-all',
                    overflowWrap: 'anywhere', margin: k === all.length - 1 ? 0 : '0 0 0.9em' }}>
                    <PlainTermText text={para} used={used} />
                  </p>
                ));
              })()}
            </div>
          </div>
        ))}
      </div>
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
      <Link href="/saju/compat?mode=invite" style={{ textDecoration: 'none', fontFamily: MONO, fontSize: 11, color: INK.ink45, textAlign: 'center', padding: '6px 0' }}>
        궁합 상대를 저장해 두면 여기에 &quot;오늘 둘은?&quot;이 나와요 →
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
      : `오늘 날의 기운은 두 사람 모두와 무난해요. 평소대로 지내면 돼요.`;
  return (
    <Link href={`/saju/compat/${partner.readingId}`} style={{ textDecoration: 'none', display: 'flex', gap: 10, alignItems: 'center', padding: '10px 14px', borderRadius: 8, border: `1px solid ${INK.cardLine}`, background: INK.card }}>
      <span style={{ fontFamily: SERIF, fontSize: 16, color: INK.gold }}>合</span>
      <span style={{ fontFamily: SERIF, fontSize: 13, color: INK.ink70, lineHeight: 1.5 }}>{who}{josa(who, '과', '와')} 오늘 · {text}</span>
    </Link>
  );
}

// ── 타이밍 타임라인 (P3-3) — 緣: 배우자성 대운·세운, 財: 재성·관성·식상 대운 ──
function TimingTimeline({ result, type }: { result: SajuUIResult; type: ReadingType }) {
  const { m } = useContext(SajuUICtx);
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
  const firstLive = all.findIndex(x => !x.past);
  const marks = all.filter((x, i) => (firstLive < 0 || i >= firstLive - 1) && x.startYear <= currentYear + 30);
  const nowMark = marks.find(x => x.current);
  // "좋은 해"는 운 흐름 엔진(flowPeaks)에서 — AI 풀이가 받는 [정해진 시기]와 같은 연도다.
  // 예전엔 세운 십신만 보고 따로 골라서 풀이 본문과 이 줄의 연도가 어긋날 수 있었다.
  const peaks = flowPeaks(flowInputFromChart(analyzeChart(fp, { applyHapHwa: result.birth?.applyHapHwa ?? false }), sex), currentYear, kstDate().month);
  const hitYears = type === 'love'
    ? peaks.best.love.map(y => ({ y, tag: '인연' as string | null }))
    : [...peaks.best.career.map(y => ({ y, tag: '일' as string | null })), ...peaks.best.money.map(y => ({ y, tag: '돈' as string | null }))]
        .sort((a, b) => a.y - b.y);
  if (!marks.some(x => x.tag) && hitYears.length === 0) return null;

  return (
    <Panel style={{ padding: m ? '16px 16px' : '18px 22px' }}>
      <KoLabel style={{ color: INK.ink45 }}>
        {type === 'love' ? '인연이 들어오는 시기' : type === 'full' ? '돈·자리·표현이 움직이는 시기' : '돈·자리가 움직이는 시기'}
      </KoLabel>
      <div style={{ display: 'flex', gap: 0, marginTop: 14, overflowX: 'auto', scrollbarWidth: 'none', paddingBottom: 4 }}>
        {marks.map((x, i) => (
          <div key={i} style={{ flex: '0 0 auto', width: m ? 74 : 92, textAlign: 'center', opacity: x.past ? 0.4 : 1 }}>
            <div style={{ position: 'relative', height: 14 }}>
              <div style={{ position: 'absolute', left: 0, right: 0, top: 6, height: 1, background: INK.hair }} />
              <div style={{ position: 'absolute', left: '50%', top: x.tag ? 2 : 4, transform: 'translateX(-50%)',
                width: x.tag ? 10 : 6, height: x.tag ? 10 : 6, borderRadius: '50%',
                background: x.tag || x.current ? INK.accent : INK.ink28 }} />
            </div>
            <div
              style={{ fontFamily: MONO, fontSize: 11, color: x.current ? INK.gold : INK.ink45, marginTop: 6, whiteSpace: 'nowrap' }}>
              {x.startYear}~{String(x.endYear).slice(2)}
            </div>
            <div title={`${x.gz} 대운`} style={{ fontFamily: SANS, fontSize: 12.5, color: INK.ink70 }}>{x.startAge}~{x.startAge + 9}세</div>
            <div style={{ display: 'flex', gap: 3, justifyContent: 'center', flexWrap: 'wrap', marginTop: 2, minHeight: 12 }}>
              {x.current && (
                <span style={{ fontFamily: SANS, fontSize: 11, fontWeight: 700, color: INK.ink }}>지금</span>
              )}
              {x.tag && <span style={{ fontFamily: SANS, fontSize: 11, color: INK.accent }}>{x.tag}</span>}
            </div>
          </div>
        ))}
      </div>
      {nowMark && (
        <p style={{ margin: '12px 0 0', fontFamily: SANS, fontSize: 13.5, color: INK.ink70, lineHeight: 1.65, wordBreak: 'keep-all' }}>
          한 칸이 10년이에요. 지금 {currentYear}년은 <b style={{ color: INK.ink, fontWeight: 600 }}>{nowMark.startAge}~{nowMark.startAge + 9}세 칸</b>({nowMark.startYear}~{nowMark.endYear}년)이고,
          {' '}{nowMark.endYear < currentYear + 10 ? `${nowMark.endYear + 1}년부터 다음 10년 흐름으로 넘어가요.` : '이 칸이 한동안 이어져요.'}
        </p>
      )}
      {hitYears.length > 0 && (
        <p style={{ margin: '6px 0 0', fontFamily: SANS, fontSize: 13.5, color: INK.ink70, lineHeight: 1.65, wordBreak: 'keep-all' }}>
          {(() => {
            if (type === 'love') {
              return <>앞으로 10년 중 연애 흐름이 가장 좋은 해: <b style={{ color: INK.ink, fontWeight: 600 }}>{hitYears.map(y => `${y.y}년`).join(', ')}</b> (흐름 탭에서 해마다 볼 수 있어요)</>;
            }
            return <>앞으로 10년 중 눈여겨볼 해: <b style={{ color: INK.ink, fontWeight: 600 }}>{hitYears.map(y => `${y.y}년(${y.tag})`).join(', ')}</b> (흐름 탭에서 해마다 볼 수 있어요)</>;
          })()}
        </p>
      )}
    </Panel>
  );
}

// ── 다음으로 볼 것 (P3-2) — 타입 간 딥링크 ──
const NEXT_LINKS: Record<ReadingType, { href: string; seal: string; ko: string; why: string }[]> = {
  full:   [{ href: '/saju/love', seal: '緣', ko: '연애운', why: '상대 유형과 만남 시기까지' }, { href: '/saju/career', seal: '財', ko: '직업·재물운', why: '직업군 3개와 타이밍' }],
  love:   [{ href: '/saju/compat?mode=invite', seal: '合', ko: '궁합', why: '지금 만나는 사람이 있다면' }, { href: '/saju/today', seal: '日', ko: '오늘의 사주', why: '오늘 하루의 흐름' }],
  career: [{ href: '/saju/full', seal: '命', ko: '종합 사주', why: '전체 그림에서 다시' }, { href: '/saju/today', seal: '日', ko: '오늘의 사주', why: '오늘 결정해도 되는지' }],
  today:  [{ href: '/saju/compat?mode=invite', seal: '合', ko: '궁합', why: '오늘 둘은 어떤지' }, { href: '/saju/full', seal: '命', ko: '종합 사주', why: '올해 흐름 전체' }],
};
export function NextReadings({ type }: { type: ReadingType }) {
  const { m } = useContext(SajuUICtx);
  return (
    <div style={{ marginTop: 24 }}>
      <h3 style={{ margin: 0, fontFamily: SERIF, fontSize: 16, fontWeight: 600, color: INK.ink70 }}>다음으로 볼 풀이</h3>
      <div style={{ display: 'grid', gridTemplateColumns: m ? '1fr' : '1fr 1fr', gap: 8, marginTop: 10 }}>
        {NEXT_LINKS[type].map(l => (
          <Link key={l.href} href={l.href} style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 12, minHeight: 64, boxSizing: 'border-box', padding: '12px 16px', borderRadius: 12, border: `1px solid ${INK.cardLine}`, background: INK.card }}>
            <span aria-hidden style={{ fontFamily: SERIF, fontSize: 18, color: INK.gold, opacity: 0.75 }}>{l.seal}</span>
            <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span style={{ fontFamily: SERIF, fontSize: 16, fontWeight: 600, color: INK.ink }}>{l.ko}</span>
              <span style={{ fontFamily: SERIF, fontSize: 14, color: INK.ink70 }}>{l.why}</span>
            </span>
            <span aria-hidden style={{ marginLeft: 'auto', color: INK.ink45, fontSize: 18 }}>›</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

// ── 크레딧 소진 (402) — 자정 충전을 설명하고 길을 두 개 준다 ──
// 서버가 크레딧이 있으면 자동으로 쓰므로, 이 화면이 뜬다 = 잔액 0 이다.
function CreditZeroPanel({ earn, type }: { earn: { key: string; text: string }[]; type: ReadingType }) {
  const router = useRouter();
  const titles = SECTION_TITLES[type];
  const tomorrow = (() => {
    const kst = new Date(Date.now() + 9 * 3600 * 1000);
    const left = 24 - kst.getUTCHours();
    return left <= 1 ? '곧' : `약 ${left}시간 뒤`;
  })();
  return (
    <div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, filter: 'blur(2px)', opacity: 0.3, pointerEvents: 'none' }} aria-hidden>
        {titles.slice(0, 3).map((t, i) => (
          <div key={i} style={{ padding: 14, borderRadius: 8, background: 'var(--sj-bg-raise)', border: `1px solid ${INK.cardLine}` }}>
            <p style={{ fontSize: 11, color: INK.ink45, letterSpacing: 2, fontFamily: MONO, margin: '0 0 4px' }}>{t}</p>
            <p style={{ fontSize: 14, fontWeight: 600, fontFamily: SERIF, color: INK.ink, margin: 0 }}>
              {SECTION_SUBTITLES[type][i] ?? ''}
            </p>
          </div>
        ))}
      </div>
      <div style={{ marginTop: -60, position: 'relative', padding: '20px 18px', borderRadius: 14, background: 'rgb(var(--sj-bg-rgb) / 0.96)', border: `1px solid ${INK.cardLine}` }}>
        <p style={{ margin: 0, fontFamily: SERIF, fontSize: 16, fontWeight: 600, color: INK.ink }}>크레딧을 다 쓰셨습니다</p>
        <p style={{ margin: '6px 0 16px', fontFamily: SERIF, fontSize: 13, color: INK.ink45, lineHeight: 1.65 }}>
          풀이 한 편에 크레딧 1개입니다. 크레딧은 <b style={{ color: INK.ink70 }}>{tomorrow}</b>(자정)에 1개 채워지고,
          이미 읽으신 풀이는 몇 번을 다시 보셔도 크레딧이 들지 않습니다.
        </p>
        <p style={{ margin: '0 0 8px', fontFamily: MONO, fontSize: 11, letterSpacing: 1, color: INK.ink28 }}>
          기다리지 않고 모으려면
        </p>
        <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
          {earn.map(e => (
            <li key={e.key} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontFamily: SERIF, fontSize: 14, color: INK.ink70, lineHeight: 1.5 }}>
              <span style={{ color: INK.gold, fontFamily: MONO, fontSize: 12, marginTop: 2 }}>+1</span>
              <span>{e.text}</span>
            </li>
          ))}
        </ul>
        <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
          <button onClick={() => router.push('/saju/compat?mode=invite')}
            style={{ flex: 1, padding: '11px 0', borderRadius: 10, border: 'none', cursor: 'pointer', background: INK.gold, color: 'var(--sj-on-gold)', fontFamily: SERIF, fontSize: 14, fontWeight: 600 }}>
            궁합 초대 만들기
          </button>
          <button onClick={() => router.push('/saju')}
            style={{ flex: 1, padding: '11px 0', borderRadius: 10, border: `1px solid ${INK.cardLine}`, cursor: 'pointer', background: 'transparent', color: INK.ink70, fontFamily: SERIF, fontSize: 14 }}>
            읽은 풀이 다시 보기
          </button>
        </div>
      </div>
    </div>
  );
}

// ── 비로그인 미리보기 게이트 — 섹션 제목만 블러로 보여주고 로그인으로 보낸다 ──
function PreviewGate({ type, onLogin }: { type: ReadingType; onLogin: () => void }) {
  const { m } = useContext(SajuUICtx);
  useEffect(() => { track('saju_preview_view', { type }); }, [type]);
  const titles = SECTION_TITLES[type];
  // 가려진 카드는 3장만 — 10장을 다 깔면 화면이 끝없이 길어지고 안내 카드가 묻힌다.
  const bodyLines = 4;
  return (
    <div style={{ position: 'relative' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, filter: 'blur(5px)', opacity: 0.45, pointerEvents: 'none', userSelect: 'none' }}
        aria-hidden>
        {titles.slice(0, 3).map((t, i) => (
          <div key={i} style={{ padding: 18, borderRadius: 10, background: 'var(--sj-bg-raise)', border: `1px solid ${INK.cardLine}` }}>
            <p style={{ fontSize: 12, color: INK.gold, fontFamily: SANS, fontWeight: 600, margin: '0 0 4px' }}>
              {String(i + 1).padStart(2, '0')} {t}
            </p>
            <p style={{ fontSize: 16, fontWeight: 600, fontFamily: SERIF, color: INK.ink, margin: '0 0 12px' }}>
              {SECTION_SUBTITLES[type][i] ?? ''}
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              {Array.from({ length: bodyLines }).map((_, k) => (
                <span key={k} style={{ display: 'block', height: 11, borderRadius: 3,
                  background: mix(INK.ink, 0x26), width: k === bodyLines - 1 ? '62%' : '100%' }} />
              ))}
            </div>
          </div>
        ))}
      </div>

      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: m ? '0 4px' : 0 }}>
        <div style={{ width: '100%', maxWidth: 420, textAlign: 'center', padding: m ? '22px 18px' : '26px 26px',
          ...SAJU_CARD_FRAME,
          boxShadow: `0 12px 36px ${mix(INK.ink, 0x22)}` }}>
          <p style={{ fontFamily: SERIF, fontSize: 19, fontWeight: 700, color: INK.ink, margin: 0, wordBreak: 'keep-all' }}>
            내 사주 풀이 {titles.length}편이 준비됐어요
          </p>
          <p style={{ fontFamily: SANS, fontSize: 14, color: INK.ink70, margin: '8px 0 14px', lineHeight: 1.6, wordBreak: 'keep-all' }}>
            {titles.join(' · ')}
          </p>
          <button onClick={onLogin}
            style={{ width: '100%', minHeight: 50, borderRadius: 10, border: 'none', cursor: 'pointer',
              background: INK.gold, color: 'var(--sj-on-gold)', fontFamily: SANS, fontSize: 16, fontWeight: 700 }}>
            카카오로 로그인하고 풀이 보기
          </button>
          <p style={{ fontFamily: SANS, fontSize: 12.5, color: INK.ink45, margin: '10px 0 0', lineHeight: 1.6, wordBreak: 'keep-all' }}>
            입력한 생년월일은 그대로 이어지고, 풀이는 마이페이지에 저장돼요. 위의 사주 원국은 로그인 없이 볼 수 있어요.
          </p>
        </div>
      </div>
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

  const btn: React.CSSProperties = { width: '100%', minHeight: 50, borderRadius: 12, cursor: 'pointer', fontFamily: SANS, fontSize: 15, fontWeight: 600 };

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      onClick={onClose}
      style={{ position: 'fixed', inset: 0, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
        background: 'rgb(0 0 0 / 0.6)', backdropFilter: 'blur(4px)' }}
    >
      <motion.div
        role="dialog" aria-modal="true" aria-label="공유하기"
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96 }}
        transition={{ duration: 0.2 }}
        onClick={e => e.stopPropagation()}
        style={{ width: '100%', maxWidth: 400, ...SAJU_CARD_FRAME,
          padding: '14px 16px 16px', boxShadow: `0 20px 50px ${mix(INK.ink, 0x30)}` }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <p style={{ margin: 0, fontFamily: SANS, fontSize: 17, fontWeight: 700, color: INK.ink }}>내 일주 카드 공유하기</p>
          <button onClick={onClose} aria-label="닫기"
            style={{ width: 44, height: 44, marginRight: -10, border: 'none', background: 'transparent', color: INK.ink45, fontSize: 24, lineHeight: 1, cursor: 'pointer' }}>×</button>
        </div>

        {/* 받는 사람이 보게 될 카드 */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={ogUrl} alt="내 일주 카드"
          style={{ display: 'block', margin: '0 auto 12px', maxWidth: '100%', borderRadius: 12, border: `1px solid ${INK.cardLine}`,
            height: 'min(440px, 52dvh)', aspectRatio: pillar ? '1080 / 1350' : '1 / 1', objectFit: 'cover' }} />

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {/* 카카오톡 — NEXT_PUBLIC_KAKAO_JS_KEY 가 있을 때만 (src/lib/kakao.ts) */}
          {kakaoEnabled && (
            <button onClick={async () => {
              track('saju_share_kakao', { pillar: `${params.stem}${params.branch}`, saved: !!savedLink, vs: !!vsPath });
              if (!(await shareToKakao(`${SITE_URL}${await withFrom('kakao')}`))) await copyLink();
            }}
              style={{ ...btn, border: 'none', background: '#FEE500', color: '#191919' }}>
              카카오톡으로 보내기
            </button>
          )}
          {/* 링크 공유 — 로그인 없이 볼 수 있는 공개 URL */}
          <button onClick={copyLink}
            style={{ ...btn, border: kakaoEnabled ? `1px solid ${INK.cardLine}` : 'none', background: kakaoEnabled ? 'transparent' : INK.gold,
              color: kakaoEnabled ? INK.ink : 'var(--sj-on-gold)' }}>
            {copied === 'link' ? '링크를 복사했어요' : '링크 보내기'}
          </button>
          <button onClick={download} disabled={downloading}
            style={{ ...btn, border: `1px solid ${INK.cardLine}`, background: 'transparent', color: INK.ink70, opacity: downloading ? 0.6 : 1 }}>
            {downloading ? '카드 만드는 중…' : canFile ? '스토리에 카드 올리기' : '카드 이미지로 저장'}
          </button>
        </div>
        <p style={{ margin: '10px 0 0', textAlign: 'center', fontFamily: SANS, fontSize: 13, lineHeight: 1.6, color: INK.ink45, wordBreak: 'keep-all' }}>
          {vsPath ? '받은 사람이 생일만 넣으면 나랑 케미가 바로 나와요. 내 생년월일은 안 보여요.' : savedLink ? '받은 사람은 로그인 없이 내 풀이를 볼 수 있어요.' : '생년월일은 빼고 일주 카드만 보내져요.'}
        </p>
      </motion.div>
    </motion.div>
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
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 p-4 backdrop-blur-sm" onClick={onClose}>
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }} transition={{ duration: 0.2 }}
        onClick={e => e.stopPropagation()}
        style={{ width: '100%', maxWidth: 400, borderRadius: 14, border: `1px solid ${INK.cardLine}`, background: INK.bg, padding: '18px 16px 20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <p style={{ margin: 0, fontFamily: SERIF, fontSize: 17, fontWeight: 600, color: INK.ink }}>친구랑 궁합 보기</p>
          <button onClick={onClose} aria-label="닫기" style={{ background: 'none', border: 'none', color: INK.ink45, fontSize: 22, cursor: 'pointer', lineHeight: 1 }}>×</button>
        </div>
        <p style={{ margin: '6px 0 12px', fontFamily: SERIF, fontSize: 13, lineHeight: 1.6, color: INK.ink45 }}>
          링크를 받은 사람이 자기 생년월일만 넣으면 둘의 궁합 점수가 바로 열려요. 내 생년월일은 보이지 않아요.
        </p>
        <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
          {(Object.keys(RELATION_LABEL) as CompatRelation[]).map(r => (
            <button key={r} onClick={() => { if (r !== relation) void make(r); }} disabled={busy}
              style={{ flex: 1, padding: '8px 0', borderRadius: 8, cursor: 'pointer', fontFamily: SERIF, fontSize: 13,
                border: `1px solid ${r === relation ? INK.gold : INK.cardLine}`, background: r === relation ? 'rgb(var(--sj-gold-rgb) / 0.12)' : 'transparent',
                color: r === relation ? INK.gold : INK.ink45 }}>
              {RELATION_LABEL[r]}
            </button>
          ))}
        </div>
        {inv ? (
          <>
            <p style={{ margin: '0 0 12px', fontFamily: SERIF, fontSize: 15, lineHeight: 1.6, color: INK.ink }}>
              <span style={{ color: INK.gold }}>{inv.hook.dayPillarHanja}</span> · {inv.hook.line}
            </p>
            <InviteShareActions path={inv.path} hookLine={inv.hook.line} place="result" />
          </>
        ) : (
          <p style={{ margin: 0, padding: '14px 0', textAlign: 'center', fontFamily: MONO, fontSize: 12, color: err ? 'var(--sj-el-fire)' : INK.ink45 }}>
            {err ?? '링크 만드는 중…'}
          </p>
        )}
      </motion.div>
    </motion.div>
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

// ── IlganCard ──
/**
 * 결과 맨 위 대표 카드 — 일주(나를 나타내는 글자) · 키워드 3개 · 총평 제목.
 * 2026-12-16: 위에 일간 카드·원국 카드·탭 6개가 같은 무게로 쌓여 눈 둘 곳이 없었다.
 * 이 카드 하나를 주인공으로 두고, 원국 표는 아래에 작게 둔다.
 */
// ── 팩폭 3줄 — 규칙 엔진만. 캡처해서 단톡방에 던지라고 워터마크를 찍는다 ──
function RoastCard({ result }: { result: SajuUIResult }) {
  const { m } = useContext(SajuUICtx);
  const lines = roastLines(result.dayMaster.stem, result.advanced.strengths.ratios, result.advanced.bodyStrength);
  return (
    <div style={{ padding: m ? '18px 20px 14px' : '22px 30px 16px', ...SAJU_CARD_FRAME }}>
      <div style={{ fontFamily: SANS, fontSize: 13, fontWeight: 700, color: INK.ink70 }}>팩폭 3줄</div>
      <ol style={{ margin: '10px 0 0', padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
        {lines.map((l, i) => (
          <li key={i} style={{ display: 'flex', gap: 10, fontFamily: SERIF, fontSize: m ? 16.5 : 18, fontWeight: 600,
            lineHeight: 1.5, color: INK.ink, wordBreak: 'keep-all' }}>
            <span style={{ fontFamily: SANS, fontSize: 14, fontWeight: 700, color: INK.ink45, paddingTop: 3 }}>{i + 1}</span>
            <span>{l}</span>
          </li>
        ))}
      </ol>
      <CaptureMark style={{ marginTop: 12 }} />
    </div>
  );
}

function IlganCard({ result, title = null, aside }: { result: SajuUIResult; title?: string | null; aside?: React.ReactNode }) {
  const { m } = useContext(SajuUICtx);
  const { dayMaster, pillars: fp, advanced, sipshinMap } = result;
  const dm = dayMaster.stem;
  const cg = CHEONGAN_DATA[dm];
  // 한 줄·키워드는 일간 정해진 문구가 아니라 여덟 글자 전체에서 (2026-12-22 — chart-traits.ts)
  const traits = chartTraits(dm, advanced.strengths.ratios, advanced.bodyStrength, cg?.img ?? dayMaster.image);
  const keywords: string[] = traits.keywords;
  const sub  = traits.line;

  // 일지 데이터
  const dayBranch = fp.day.branch;
  const jj = JIJI_DATA[dayBranch];
  const dayBranchSipshin = sipshinMap.dayBranch;
  const branchEl = BRANCH_DATA[dayBranch].element;

  // 신강약·격국
  const { bodyStrength, geokGuk } = advanced;

  // 통근
  const allBranches = [fp.year.branch, fp.month.branch, fp.day.branch, ...(fp.hour ? [fp.hour.branch] : [])] as Branch[];
  const roots = findRoots(dm, allBranches);

  // 개인화 핵심 한 줄 (일지·신강약·격국 종합)
  const coreDesc = buildCoreDesc(dm, dayBranch, dayBranchSipshin, bodyStrength, geokGuk);

  // 2026-12-22 외부 검토: 무료로 재미 삼아 온 사람한테 "신강(추정) · 정인격(추정)" 이 바로 보이면
  // "그래서 맞는 거야 아닌 거야?" 가 된다. 용어는 접어 두고, (추정) 괄호 대신 아래 한 줄로 설명한다.
  const bodyBadge = bodyStrength === 'strong' ? '신강' : bodyStrength === 'weak' ? '신약' : '중화';
  const geokBadge = geokGuk.name;

  return (
    <div style={{ padding: m ? '22px 20px 20px' : '30px 34px 28px', ...SAJU_CARD_FRAME,
      display: 'grid', gridTemplateColumns: m || !aside ? '1fr' : 'minmax(0, 1fr) minmax(0, 1fr)', gap: m ? 0 : 36 }}>
      {/* 왼쪽: 나는 누구인가 — 일주 글자 · 한 줄 성격 · 키워드 */}
      <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <KoLabel style={{ color: INK.ink45 }}>나를 나타내는 글자 · 일주</KoLabel>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 14, position: 'relative' }}>
          {/* 2026-12-22 사용자 의견: 들어올 때 효과·오행 색 없이 먹 글자 그대로 */}
          {/* 일간 (大) */}
          <span style={{ fontSize: m ? 68 : 82, lineHeight: 0.85, fontWeight: 500, color: INK.accent, fontFamily: SERIF }}>
            {dm}
          </span>
          {/* 일지 (中) */}
          <span style={{ fontSize: m ? 42 : 52, lineHeight: 0.85, fontWeight: 300, color: INK.ink70, fontFamily: SERIF }}>
            {dayBranch}
          </span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ fontSize: 21, fontWeight: 300, fontFamily: SERIF, color: INK.ink70 }}>
              {cg?.han ?? dayMaster.hanja}{jj?.han ?? ''}
            </div>
            {/* 큰 글자 두 개(일간·일지)와 짝을 맞춰 일간 오행 · 일지 동물(오행) 순서로 */}
            <div style={{ fontFamily: SANS, fontSize: 12.5, color: INK.ink45 }}>
              {cg?.oh ?? ''} · {jj?.animal ?? ''}({jj?.oh ?? branchEl})
            </div>
            <div style={{ fontSize: 13, color: INK.ink70 }}>{cg?.img ?? dayMaster.image}</div>
          </div>
          {/* 일지 동물 — 글자를 몰라도 "나는 토끼" 처럼 바로 기억에 남게 */}
          <AnimalBadge branch={dayBranch} size={m ? 54 : 64} style={{ marginLeft: 'auto', animationDelay: '0.35s' }} />
        </div>
        {sub && (
          <p style={{ fontFamily: SERIF, fontSize: m ? 18 : 19, fontWeight: 600, lineHeight: 1.5, margin: '18px 0 12px',
            color: INK.ink, wordBreak: 'keep-all' }}>{sub}</p>
        )}
        {/* 해시태그 알약 대신 한 줄 글자로 — 색 칸이 늘수록 AI 티가 난다 (2026-12-22) */}
        <p style={{ margin: sub ? 0 : '16px 0 0', fontFamily: SANS, fontSize: 14, fontWeight: 600, color: INK.accent, wordBreak: 'keep-all' }}>
          {keywords.join(' · ')}
        </p>
        {/* 총평 한 줄 → 강점 → 전문 용어(작게) — 예전 오른쪽 칸 */}
        {title && (
          <>
            <p style={{ margin: '18px 0 0', fontFamily: SANS, fontSize: 13, fontWeight: 700, color: INK.accent }}>총평</p>
            <p style={{ margin: '6px 0 0', fontFamily: SERIF, fontSize: m ? 20 : 22, fontWeight: 700, color: INK.ink,
              lineHeight: 1.4, letterSpacing: -0.3, wordBreak: 'keep-all' }}>
              {title}
            </p>
          </>
        )}
        <p style={{ fontFamily: SANS, fontSize: 14.5, lineHeight: 1.65, margin: '14px 0 0', color: INK.ink70, wordBreak: 'keep-all' }}>
          {traits.detail}
        </p>
        <details style={{ margin: '10px 0 0', paddingTop: 10, borderTop: `1px solid ${INK.hair}` }}>
          <summary style={{ cursor: 'pointer', fontFamily: SANS, fontSize: 12.5, fontWeight: 600, color: INK.ink45 }}>
            사주 공부한 사람들이 쓰는 말로는
          </summary>
          <p style={{ fontFamily: SANS, fontSize: 12.5, lineHeight: 1.7, color: INK.ink45, margin: '6px 0 0', wordBreak: 'keep-all' }} title={coreDesc}>
            {dm}{dayBranch} 일주 · {bodyBadge} · {geokBadge}
            {roots.length > 0 && <> · 뿌리 {Array.from(new Set(roots.map(r => r.branch))).join('·')}</>}
          </p>
          <p style={{ fontFamily: SANS, fontSize: 12, lineHeight: 1.6, color: INK.ink45, margin: '4px 0 0', wordBreak: 'keep-all' }}>
            {geokGuk.confidence === 'heuristic'
              ? '기운이 센지 약한지와 격은 보는 법마다 조금씩 달라서, 계산으로 고른 참고값이에요.'
              : '기운이 센지 약한지는 보는 법마다 조금씩 달라서, 계산으로 고른 참고값이에요.'}
          </p>
        </details>
      </div>

      {/* 오른쪽: 인생 주가 (2026-12-22 사용자 의견 — 요약·전문 용어는 왼쪽 해시태그 아래로, 주가는 작게 오른쪽에) */}
      {aside && (
        <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center',
          marginTop: m ? 18 : 0, paddingTop: m ? 16 : 0, borderTop: m ? `1px solid ${INK.hair}` : 'none',
          paddingLeft: m ? 0 : 32, borderLeft: m ? 'none' : `1px solid ${INK.hair}` }}>
          {aside}
        </div>
      )}
    </div>
  );
}

// ── WonGukCard ──
// 여덟 글자를 눌렀을 때 보여 줄 뜻 — 옛 원국 카드와 새 명식 표(한지)가 같이 쓴다
function buildGanPayload(label: string, pillar: Pillar, sipGan: string | null): DetailPayload {
  const cg = CHEONGAN_DATA[pillar.stem] ?? {};
  const oh = STEM_DATA[pillar.stem].element;
  return {
    head: pillar.stem,
    han: cg.han ?? null,
    oh,
    chips: [`${oh} · ${cg.yy === '양' ? '양(陽)' : '음(陰)'}`, cg.img ?? STEM_DATA[pillar.stem].image],
    blocks: [
      { label: `십신 — ${sipGan ?? ''}`, text: SIPSIN_GLOSS[sipGan ?? ''] ?? '' },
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
      { label: `십신 — ${sipJi ?? ''}`, text: SIPSIN_GLOSS[sipJi ?? ''] ?? '' },
      { label: `${label} · 지지`, text: ROLE_GLOSS[label] ?? '' },
      { label: '지장간', text: '이 지지 속에 숨은 천간: ' + jijangItems.map(j => `${j.stem}(${POS_LABEL[j.pos]})`).join(' · ') },
    ],
  };
}

function WonGukCard({ result, compact = false }: { result: SajuUIResult; compact?: boolean }) {
  const { m, openDetail } = useContext(SajuUICtx);
  const { pillars: fp, sipshinMap } = result;
  // compact: 대표 카드 아래 보조 자리 — 글자를 줄이고 바탕을 비워 시선을 덜 끈다
  const cs = compact ? (m ? 24 : 30) : (m ? 30 : 42);

  // 시·일·월·년 순 (디자인 명세)
  const pillarsDisplay = [
    { label: '시주', role: '활동·미래', isSelf: false,
      pillar: fp.hour, sipGan: sipshinMap.hourStem, sipJi: sipshinMap.hourBranch },
    { label: '일주', role: '나 자신',   isSelf: true,
      pillar: fp.day,  sipGan: '일간',               sipJi: sipshinMap.dayBranch  },
    { label: '월주', role: '환경·사회', isSelf: false,
      pillar: fp.month, sipGan: sipshinMap.monthStem, sipJi: sipshinMap.monthBranch },
    { label: '년주', role: '뿌리·조상', isSelf: false,
      pillar: fp.year,  sipGan: sipshinMap.yearStem,  sipJi: sipshinMap.yearBranch  },
  ];

  const wonGukInfoPayload: DetailPayload = {
    head: '命式', han: '사주 여덟 글자', oh: null,
    chips: ['년주', '월주', '일주', '시주'],
    blocks: [
      { label: '사주 여덟 글자란', text: '태어난 해·달·날·시를 각각 두 글자(윗글자 천간, 아랫글자 지지)로 나타낸 여덟 자예요. 이 여덟 글자가 사주의 뼈대예요.' },
      { label: '일주(日柱) — 나 자신', text: '가장 중심이 되는 기둥이에요. 윗글자(일간)가 나 자신, 아랫글자(일지)가 속마음과 배우자 자리예요. 모든 풀이가 여기서 시작해요.' },
      { label: '월주(月柱) — 환경·사회', text: '자란 환경, 부모, 일하는 자리를 나타내요. 나에게 가장 큰 영향을 주는 기둥이라, 사주의 큰 틀(격국)도 여기서 정해요.' },
      { label: '년주(年柱) — 뿌리·조상', text: '태어난 해의 기둥이에요. 집안 배경과 어린 시절을 나타내요.' },
      { label: '시주(時柱) — 활동·미래', text: '태어난 시간의 기둥이에요. 하는 일의 방향, 자녀, 말년을 나타내요.' },
    ],
  };

  return (
    <Panel style={compact
      ? { padding: m ? 14 : 18, background: 'transparent', border: `1px solid ${INK.hair}` }
      : { padding: m ? 16 : 22 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: compact ? 10 : 14, gap: 8, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <KoLabel style={{ color: INK.ink45 }}>사주 여덟 글자 · 命式</KoLabel>
          <button
            onClick={() => openDetail(wonGukInfoPayload)}
            style={{ width: 18, height: 18, borderRadius: '50%', border: `1px solid ${INK.ink28}`,
              background: 'transparent', color: INK.ink28, fontSize: 11, lineHeight: 1,
              cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              fontFamily: MONO, flexShrink: 0 }}>
            ?
          </button>
        </div>
        <span style={{ fontFamily: MONO, fontSize: 11, letterSpacing: 1, color: INK.ink28 }}>글자를 눌러 뜻을 확인하세요</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: m ? 6 : 10 }}>
        {pillarsDisplay.map(({ label, role, isSelf, pillar, sipGan, sipJi }) => {
          if (!pillar) {
            return (
              <div key={label} style={{ borderRadius: 6, border: `1px solid ${INK.hair}`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                minHeight: compact ? 96 : 120, textAlign: 'center' }}>
                <span style={{ fontSize: 11, color: INK.ink28 }}>시간<br/>미상</span>
              </div>
            );
          }
          const stemEl   = STEM_DATA[pillar.stem].element;
          const branchEl = BRANCH_DATA[pillar.branch].element;
          return (
            <div key={label} style={{ borderRadius: 6, overflow: 'hidden',
              border: `1px solid ${isSelf ? mix(INK.accent, 0.55) : INK.hair}` }}>
              <div style={{ textAlign: 'center', padding: '9px 0',
                background: isSelf ? 'rgb(var(--sj-ink-rgb) / 0.06)' : 'rgb(var(--sj-ink-rgb) / 0.02)' }}>
                <KoLabel style={{ fontSize: 11, letterSpacing: 1.5, color: isSelf ? INK.accent : INK.ink45, fontWeight: isSelf ? 700 : undefined }}>{label}</KoLabel>
                {!m && <div style={{ fontSize: 11, color: INK.ink28, marginTop: 2 }}>{role}</div>}
              </div>
              <div style={{ textAlign: 'center', padding: m ? '8px 0 9px' : '10px 0 12px',
                background: OH[stemEl]?.soft ? `color-mix(in srgb, ${OH[stemEl].color} 7%, transparent)` : 'transparent' }}>
                <div style={{ fontSize: 11, color: INK.ink45 }}>{sipGan}</div>
                <TapChar char={pillar.stem} el={stemEl} size={cs}
                  onTap={() => openDetail(buildGanPayload(label, pillar, sipGan))} />
                <div style={{ fontSize: 11, color: INK.ink28 }}>{stemEl}</div>
              </div>
              <Hair />
              <div style={{ textAlign: 'center', padding: m ? '9px 0 8px' : '12px 0 11px',
                background: OH[branchEl]?.soft ? `color-mix(in srgb, ${OH[branchEl].color} 7%, transparent)` : 'transparent' }}>
                <TapChar char={pillar.branch} el={branchEl} size={cs}
                  onTap={() => openDetail(buildJiPayload(label, pillar, sipJi))} />
                <div style={{ fontSize: 11, color: INK.ink28, marginTop: 2, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 3 }}>
                  <AnimalIcon branch={pillar.branch} size={15} />{branchEl} · {BRANCH_DATA[pillar.branch].animal}
                </div>
                <div style={{ fontSize: 11, color: INK.ink45, marginTop: 4 }}>{sipJi}</div>
              </div>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

// ── ManseTab ──
function ManseTab({ result }: { result: SajuUIResult }) {
  const { m, openDetail } = useContext(SajuUICtx);
  const { pillars: fp, advanced, sipshinMap, dayMaster } = result;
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

  const gutter = m ? 52 : 86;
  const cs = m ? 30 : 46;
  const rowGrid: React.CSSProperties = { display: 'grid', gridTemplateColumns: `${gutter}px repeat(4,1fr)` };

  function GutterTerm({ children }: { children: string }) {
    return (
      <div style={{ padding: m ? '10px 8px' : '12px 18px', display: 'flex', alignItems: 'center' }}>
        <Term termKey={children} onOpen={openDetail}>
          <KoLabel style={{ fontSize: m ? 9.5 : 10.5 }}>{children}</KoLabel>
        </Term>
      </div>
    );
  }

  function Cell({ children, isSelf, style }: { children: React.ReactNode; isSelf?: boolean; style?: React.CSSProperties }) {
    return (
      <div style={{ padding: m ? '10px 4px' : '12px 8px', textAlign: 'center',
        borderLeft: `1px solid ${INK.hair}`,
        background: isSelf ? 'rgb(var(--sj-ink-rgb) / 0.025)' : 'transparent', ...style }}>
        {children}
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
    <div style={{ display: 'flex', flexDirection: 'column', gap: m ? 14 : 20 }}>

      {/* 오행 분포는 '오행' 탭에 있어 여기서는 뺀다 */}
      {/* 여덟 글자 표는 위 원국 카드와 같아 여기서는 뺀다. 이 탭은 강점·주의와 전문 정보를 본다 */}
      {/* ③ 강점/주의 */}
      <div style={{ display: 'grid', gridTemplateColumns: m ? '1fr' : '1fr 1fr', gap: m ? 12 : 16 }}>
        <Panel style={{ padding: 22 }}>
          <KoLabel style={{ fontSize: 11, color: INK.ink }}>강점</KoLabel>
          <div style={{ fontSize: 16, lineHeight: 1.65, color: INK.ink, marginTop: 8 }}>
            {chartTraits(fp.day.stem, strengths.ratios, bodyStrength, CHEONGAN_DATA[fp.day.stem]?.img).line}
          </div>
        </Panel>
        <Panel style={{ padding: 22 }}>
          <KoLabel style={{ fontSize: 11, color: INK.ink }}>주의</KoLabel>
          <div style={{ fontSize: 16, lineHeight: 1.65, color: INK.ink, marginTop: 8 }}>
            {/* 강점과 같은 근거(여덟 글자 전체)에서 — 예전 일간 고정 문구는 강점 줄과 서로 다른 사람 얘기를 했다 */}
            {chartTraits(fp.day.stem, strengths.ratios, bodyStrength, CHEONGAN_DATA[fp.day.stem]?.img).caution}
          </div>
        </Panel>
      </div>

      {/* 신살 — 예전엔 전문 정보 맨 아래 작은 글씨 한 줄이었다. 카드로 꺼내 한 줄씩 쉬운 말로 */}
      {sinsal.length > 0 && (
        <Panel style={{ padding: m ? 16 : 22 }}>
          <SinsalCards sinsal={sinsal} m={m} />
        </Panel>
      )}

      {/* ④ 근거 더보기 토글 */}
      <button
        onClick={() => setShowExpert(v => !v)}
        style={{ background: 'none', border: `1px solid ${INK.cardLine}`, borderRadius: 6,
          padding: m ? '9px 16px' : '10px 20px', cursor: 'pointer', width: '100%',
          fontFamily: SANS, fontSize: 13.5,
          color: INK.ink70, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
        {showExpert ? '▲ 전문 정보 접기' : '▼ 격국 · 용신 · 지장간 · 운성 같은 전문 정보 보기'}
      </button>

      {/* ⑤ 전문 정보 (접힘) */}
      {showExpert && (
        <>
          {/* 격국·용신·신강약 */}
          <Panel style={{ padding: m ? '18px 0' : '22px 0' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)' }}>
              {[
                { l: '격국', v: geokGuk.name, s: `사주의 큰 틀 · ${geokGuk.confidence === 'deterministic' ? '확정' : '추정'}`, c: INK.ink },
                { l: '용신 / 기신',
                  v: yongSin.yongsin
                    ? `${yongSin.yongsin}${yongSin.present ? '' : '(사주에 없음)'} / ${yongSin.gisin}`
                    : yongSin.label,
                  s: yongSin.yongsin ? '균형을 잡는 쪽 / 흔드는 쪽' : '하나로 정하기 어려운 사주',
                  c: INK.ink },
                { l: '신강약', v: bodyLabel, s: `내 편 기운 ${selfRatio}%`, c: INK.ink },
              ].map((item, i) => (
                <div key={item.l} style={{ padding: m ? '2px 12px' : '4px 24px', borderLeft: i ? `1px solid ${INK.hair}` : 'none' }}>
                  <Term termKey={item.l} onOpen={openDetail}>
                    <KoLabel style={{ fontSize: m ? 9 : 10, letterSpacing: 1.5, whiteSpace: 'nowrap' }}>{item.l}</KoLabel>
                  </Term>
                  <div style={{ fontSize: m ? 18 : 22, fontWeight: 600, color: item.c, marginTop: 10, whiteSpace: 'nowrap' }}>{item.v}</div>
                  <div style={{ fontSize: m ? 11 : 12, color: INK.ink45, marginTop: 6 }}>{item.s}</div>
                </div>
              ))}
            </div>
          </Panel>

          {/* 운성·지장간·통근·사령신·합충·공망·신살 */}
          <Panel style={{ overflow: 'hidden' }}>
            {/* 기둥 머리 — 위 원국 카드와 같은 시·일·월·년 순서 */}
            <div style={{ ...rowGrid, borderBottom: `1px solid ${INK.hair}` }}>
              <div />
              {pillarsAll.map(p => (
                <div key={p.label} style={{ padding: '10px 0', textAlign: 'center', borderLeft: `1px solid ${INK.hair}`,
                  background: p.isSelf ? 'rgb(var(--sj-gold-rgb) / 0.05)' : 'transparent' }}>
                  <KoLabel style={{ fontSize: 12, color: p.isSelf ? INK.ink : INK.ink45 }}>{p.label} {p.stem}{p.branch}</KoLabel>
                </div>
              ))}
            </div>
            {/* 운성 행 */}
            <div style={{ ...rowGrid, borderBottom: `1px solid ${INK.hair}` }}>
              <GutterTerm>운성</GutterTerm>
              {pillarsAll.map(p => {
                // 일간 기준(봉법) — 사이트 전체가 같은 방식으로 센다 (lib/saju/unsung)
                const u = unsungByDayStem(fp.day.stem, p.branch as Branch);
                return (
                  <Cell key={p.label} isSelf={p.isSelf}>
                    <span style={{ fontSize: m ? 13 : 15, color: INK.ink70 }}>{u}</span>
                    {!m && <span style={{ display: 'block', fontSize: 10.5, color: INK.ink45, marginTop: 3, wordBreak: 'keep-all' }}>{UNSUNG_PLAIN[u]}</span>}
                  </Cell>
                );
              })}
            </div>

            {/* 지장간 행 */}
            <div style={{ ...rowGrid, borderBottom: `1px solid ${INK.hair}` }}>
              <GutterTerm>지장간</GutterTerm>
              {pillarsAll.map(p => {
                const jj = JIJANGGAN[p.branch as Branch] ?? [];
                return (
                  <Cell key={p.label} isSelf={p.isSelf} style={{ padding: m ? '11px 4px' : '14px 8px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'center' }}>
                      {jj.map((hs, k) => (
                        <div key={k} style={{ display: 'flex', alignItems: 'baseline', gap: 5 }}>
                          <span style={{ fontSize: m ? 14 : 17, fontWeight: 500, color: INK.ink }}>{hs.stem}</span>
                          <span style={{ fontSize: 11, color: INK.ink28, fontFamily: MONO }}>{POS_LABEL[hs.pos][0]}</span>
                        </div>
                      ))}
                    </div>
                  </Cell>
                );
              })}
            </div>

            {/* 통근 행 */}
            <div style={{ ...rowGrid }}>
              <GutterTerm>통근</GutterTerm>
              {pillarsAll.map(p => {
                const roots = findRoots(p.stem as Stem, allBranches);
                return (
                  <Cell key={p.label} isSelf={p.isSelf}>
                    {roots.length > 0
                      ? <span style={{ fontSize: m ? 12 : 14, color: INK.ink70 }}>{roots.map(r => r.branch).join(' ')}</span>
                      : <span style={{ fontSize: m ? 12 : 14, color: INK.ink28 }}>—</span>}
                  </Cell>
                );
              })}
            </div>

            {/* 사령신·합충·공망·신살 */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: m ? 10 : 16,
              padding: m ? '13px 16px' : '15px 18px',
              borderTop: `1px solid ${INK.hair}`, fontSize: m ? 11.5 : 12.5,
              color: INK.ink45, alignItems: 'baseline' }}>
              <span>
                <Term termKey="사령신" onOpen={openDetail}>사령신</Term>{' '}
                <b style={{ color: INK.ink }}>
                  {strengths.salyeong.stem}({strengths.salyeong.element}) {POS_LABEL[strengths.salyeong.pos]}
                </b>
              </span>
              {hapParts.length > 0 && <span>· <Term termKey="합충" onOpen={openDetail}>합충</Term> {hapParts.join(' / ')}</span>}
              <span>· <Term termKey="공망" onOpen={openDetail}>공망</Term>(비어 있는 자리) {gongmang.join(' · ')}</span>
            </div>
          </Panel>
        </>
      )}
    </div>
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
  const { m, openDetail } = useContext(SajuUICtx);
  const { elements } = result;
  const total = elements.reduce((s, e) => s + e.count, 0);
  const OH_ORDER: Element[] = ['목','화','토','금','수'];

  // 가장 많은 오행과 용신 찾기
  const topEl = elements.reduce((a, b) => a.count > b.count ? a : b);
  const { yongSin } = result.advanced;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: m ? 12 : 16 }}>
      <Panel style={{ padding: m ? 20 : 28 }}>
        <KoLabel style={{ color: INK.ink45 }}>오행의 균형 · 五行</KoLabel>
        <div style={{ marginTop: 20 }}>
          <OhaengStackBar elements={elements} m={m} />
        </div>
        <p style={{ marginTop: 22, fontSize: m ? 14 : 15, lineHeight: 1.75, color: INK.ink70 }}>
          <span style={{ color: INK.ink, fontWeight: 600 }}>{topEl.el}</span>{josa(topEl.el, '이', '가')}{' '}
          {total > 0 ? Math.round((topEl.count / total) * 100) : 0}%로 가장 많아요.{' '}
          {yongSin.yongsin
            ? <>균형을 잡아 주는 기운(<Term termKey="용신" onOpen={openDetail}>용신</Term>)은 <span style={{ color: INK.ink, fontWeight: 600 }}>{yongSin.yongsin}</span>{josa(yongSin.yongsin, '이에요', '예요')}. 이 기운을 쓰는 일을 일부러 늘리면 흐름이 풀리기 쉬워요.</>
            : <>{/종격/.test(yongSin.label)
                ? '한 기운이 압도적으로 많아서(종격), 그 흐름을 따라가는 쪽이 맞는 사주예요.'
                : '다섯 가지가 한쪽으로 크게 기울지 않아서(중화), 균형을 잡아 줄 기운(용신)을 딱 하나로 고르기 어려운 사주예요.'}</>
          }
        </p>
      </Panel>
      <Panel style={{ overflow: 'hidden' }}>
        {OH_ORDER.map((oh, i) => {
          const e = elements.find(el => el.el === oh);
          const pct = total > 0 && e ? Math.round((e.count / total) * 100) : 0;
          return (
            <div key={oh} style={{ display: 'flex', alignItems: 'center', gap: m ? 14 : 20,
              padding: m ? '15px 18px' : '18px 26px',
              borderTop: i ? `1px solid ${INK.hair}` : 'none' }}>
              <div style={{ width: m ? 40 : 52, textAlign: 'center', flex: '0 0 auto' }}>
                <div style={{ fontSize: m ? 24 : 28, fontWeight: 600, color: OH[oh]?.color, lineHeight: 1 }}>{oh}</div>
                <div style={{ fontSize: 11, color: INK.ink28, fontFamily: MONO, marginTop: 3 }}>
                  {CHEONGAN_DATA[oh] ? '' : ''}木火土金水'[i]
                </div>
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ flex: 1, height: 8, borderRadius: 4, background: 'rgb(var(--sj-ink-rgb) / 0.06)', overflow: 'hidden' }}>
                    <div style={{ width: `${pct}%`, height: '100%', background: OH[oh]?.color, opacity: 0.85, borderRadius: 4 }} />
                  </div>
                  <span style={{ width: 40, textAlign: 'right', fontSize: 14, fontFamily: MONO,
                    color: pct >= 40 ? OH[oh]?.color : INK.ink45 }}>{pct}%</span>
                </div>
                <div style={{ fontSize: m ? 12.5 : 13.5, color: INK.ink70, marginTop: 8 }}>{OH_MEAN[oh]}</div>
                {e?.comment && <div style={{ fontSize: 13, color: INK.ink45, marginTop: 6 }}>{e.comment}</div>}
              </div>
            </div>
          );
        })}
      </Panel>
    </div>
  );
}

// ── DaeunTab ──
function DaeunTab({ result }: { result: SajuUIResult }) {
  const { m, openDetail } = useContext(SajuUICtx);
  const { pillars: fp } = result;
  const dm = fp.day.stem;
  const currentYear = kstYear(); // AI 풀이(세운)와 같은 KST 연도
  const birthYear = fp.trace.birthYear ?? result.birth?.year ?? fp.trace.sajuYear;
  const ageAt = (y: number) => y - birthYear; // 그해 만 나이

  const daeunList = fp.daeun;
  const currentIdx = daeunList.findIndex(d => currentYear >= d.startYear && currentYear < d.startYear + 10);
  const currentDaeun = currentIdx >= 0 ? daeunList[currentIdx] : null;
  const wideDaeun = !useIsMobile(1024) && daeunList.length >= 4;
  const daeunRows = Math.ceil(daeunList.length / 2);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: m ? 10 : 12 }}>
      {/* 헤더 */}
      <Panel style={{ padding: m ? '16px 18px' : '18px 24px' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
          <Term termKey="대운" onOpen={openDetail}>
            <KoLabel style={{ color: INK.ink45 }}>대운 · 大運 — 10년의 흐름</KoLabel>
          </Term>
          {daeunList.length > 0 && (
            <span style={{ fontFamily: MONO, fontSize: 11, color: INK.ink28 }}>
              대운수 {daeunList[0].startAge} · {daeunList[0].startYear}년부터
            </span>
          )}
        </div>
        {currentDaeun && (() => {
          const se = STEM_DATA[currentDaeun.pillar.stem];
          const be = BRANCH_DATA[currentDaeun.pillar.branch];
          const ss = getSipshin(dm, currentDaeun.pillar.stem);
          const bs = getBranchSipshin(dm, currentDaeun.pillar.branch);
          const ageInDaeun = currentYear - currentDaeun.startYear;
          const progress = Math.round(((ageInDaeun + 0.5) / 10) * 100);
          return (
            <div style={{ marginTop: 16, padding: m ? '14px 16px' : '16px 18px',
              borderRadius: 10, border: `1px solid ${INK.cardLine}`,
              background: 'color-mix(in srgb, var(--sj-accent, var(--sj-gold)) 6%, transparent)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                <span style={{ fontSize: 11, fontFamily: MONO, color: INK.accent, letterSpacing: 2,
                  border: `1px solid ${INK.cardLine}`, borderRadius: 3, padding: '2px 6px' }}>지금</span>
                <span style={{ fontSize: 12, color: INK.ink45, fontFamily: MONO }}>
                  {currentDaeun.startYear}~{currentDaeun.startYear + 9}년 · 만 {ageAt(currentDaeun.startYear)}~{ageAt(currentDaeun.startYear) + 9}세
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: m ? 14 : 18 }}>
                <div style={{ display: 'flex', gap: 2 }}>
                  <span style={{ fontSize: m ? 36 : 42, fontWeight: 500, fontFamily: SERIF, lineHeight: 1,
                    color: INK.ink }}>{currentDaeun.pillar.stem}</span>
                  <span style={{ fontSize: m ? 36 : 42, fontWeight: 500, fontFamily: SERIF, lineHeight: 1,
                    color: INK.ink }}>{currentDaeun.pillar.branch}</span>
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', gap: 6, marginBottom: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 11, fontFamily: MONO, color: INK.ink45,
                      border: `1px solid ${INK.cardLine}`, borderRadius: 4,
                      padding: '2px 7px' }}>{ss}</span>
                    <span style={{ fontSize: 11, fontFamily: MONO, color: INK.ink45,
                      border: `1px solid ${INK.cardLine}`, borderRadius: 4,
                      padding: '2px 7px' }}>{bs}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ flex: 1, height: 4, borderRadius: 2, background: 'rgb(var(--sj-ink-rgb) / 0.08)', overflow: 'hidden' }}>
                      <div style={{ width: `${progress}%`, height: '100%', background: INK.accent, borderRadius: 2, opacity: 0.7 }} />
                    </div>
                    <span style={{ fontSize: 11, fontFamily: MONO, color: INK.accent, opacity: 0.7 }}>{progress}%</span>
                  </div>
                  <p style={{ fontSize: 11, color: INK.ink28, marginTop: 4, fontFamily: MONO }}>
                    {currentYear}년 기준 · {ageInDaeun + 1}년째
                  </p>
                </div>
              </div>
            </div>
          );
        })()}
      </Panel>

      {/* 전체 타임라인 */}
      {/* PC 넓은 화면 — 10칸을 왼쪽 5·오른쪽 5 두 줄로 (한 줄로 길게 늘이면 오른쪽이 비었다) */}
      <Panel style={wideDaeun
        ? { overflow: 'hidden', display: 'grid', gridTemplateColumns: '1fr 1fr', gridTemplateRows: `repeat(${daeunRows}, auto)`, gridAutoFlow: 'column' }
        : { overflow: 'hidden' }}>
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
            <div key={d.startAge}
              onClick={() => openDetail({
                head: `${d.pillar.stem}${d.pillar.branch}`, han: null, oh: se.element,
                chips: [`${startYear}~${startYear + 9}년`, `만 ${a0}~${a0 + 9}세`, isCurrent ? '현재 대운' : isPast ? '지난 대운' : '다가올 대운'],
                blocks: [
                  { label: `천간 ${d.pillar.stem} (${ss})`, text: CHEONGAN_DATA[d.pillar.stem]?.img ?? se.image },
                  { label: `지지 ${d.pillar.branch} (${bs})`, text: `${be.element} · ${be.animal}` },
                ],
              })}
              style={{
                display: 'flex', alignItems: 'center', gap: m ? 12 : 16, cursor: 'pointer',
                padding: m ? '14px 18px' : '16px 24px',
                borderTop: (wideDaeun ? i % daeunRows : i) ? `1px solid ${INK.hair}` : 'none',
                borderLeft: wideDaeun && i >= daeunRows ? `1px solid ${INK.hair}` : 'none',
                opacity: isPast ? 0.45 : 1,
                background: isCurrent ? 'color-mix(in srgb, var(--sj-accent, var(--sj-gold)) 5%, transparent)' : 'transparent',
                transition: 'background 0.15s',
              }}>
              {/* 타임라인 도트 */}
              <div style={{ flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
                <div style={{
                  width: isCurrent ? 10 : 7, height: isCurrent ? 10 : 7, borderRadius: '50%',
                  background: isCurrent ? INK.accent : isPast ? INK.ink28 : INK.ink45,
                  boxShadow: 'none',
                  flexShrink: 0,
                }} />
              </div>

              {/* 연도/나이 */}
              <div style={{ flexShrink: 0, width: m ? 72 : 88, textAlign: 'right' }}>
                <div style={{ fontSize: m ? 11 : 12, fontFamily: MONO,
                  color: isCurrent ? INK.accent : INK.ink45 }}>
                  {startYear}~{startYear + 9}
                </div>
                <div style={{ fontSize: 11, color: INK.ink28, fontFamily: MONO, marginTop: 1 }}>
                  만 {a0}~{a0 + 9}세
                </div>
              </div>

              {/* 천간·지지 */}
              <div style={{ display: 'flex', gap: 1, flexShrink: 0 }}>
                <span style={{ fontSize: m ? 26 : 30, fontWeight: 500, fontFamily: SERIF, lineHeight: 1,
                  color: isCurrent ? INK.ink : INK.ink70,
                  opacity: isPast ? 1 : 1 }}>{d.pillar.stem}</span>
                <span style={{ fontSize: m ? 26 : 30, fontWeight: 500, fontFamily: SERIF, lineHeight: 1,
                  color: isCurrent ? INK.ink : INK.ink70 }}>{d.pillar.branch}</span>
              </div>

              {/* 십신 뱃지 */}
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 11, fontFamily: MONO,
                  color: INK.ink45, opacity: 0.8 }}>{ss}</span>
                <span style={{ fontSize: 11, color: INK.ink28 }}>·</span>
                <span style={{ fontSize: 11, fontFamily: MONO,
                  color: INK.ink45, opacity: 0.8 }}>{bs}</span>
              </div>

              {/* 화살표 */}
              <span style={{ marginLeft: 'auto', fontSize: 11, color: INK.ink28, flexShrink: 0 }}>›</span>
            </div>
          );
        })}
      </Panel>
    </div>
  );
}

// ── OlhaeTab ──
function OlhaeTab({ result }: { result: SajuUIResult }) {
  const { m } = useContext(SajuUICtx);
  const dm = result.pillars.day.stem;
  const currentYear = kstYear(); // AI 풀이(세운)와 같은 KST 연도

  const { stem: curStem, branch: curBranch } = seyunPillar(currentYear);
  const { stem: nextStem, branch: nextBranch } = seyunPillar(currentYear + 1);

  const curStemEl   = STEM_DATA[curStem].element;
  const curBranchEl = BRANCH_DATA[curBranch].element;
  const nextStemEl  = STEM_DATA[nextStem].element;

  const curSipGan  = getSipshin(dm, curStem);
  const curSipJi   = getBranchSipshin(dm, curBranch);
  const nextSipGan = getSipshin(dm, nextStem);
  const nextSipJi  = getBranchSipshin(dm, nextBranch);
  // 그해 천간이 나에게 무엇인지(십신)로 한 줄 — 모든 사람에게 같은 문장을 보여 주던 자리
  const curFlow  = yearFlow(dm, currentYear);
  const nextFlow = yearFlow(dm, currentYear + 1);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: m ? 12 : 16 }}>
      <Panel style={{ padding: m ? 22 : 28, display: 'flex', flexDirection: m ? 'column' : 'row',
        gap: m ? 20 : 30, alignItems: m ? 'stretch' : 'center' }}>
        <div style={{ textAlign: 'center', flex: '0 0 auto' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, justifyContent: 'center' }}>
            <span style={{ fontSize: 14, fontFamily: MONO, color: INK.ink70 }}>{currentYear}</span>
            <span style={{ fontSize: 11, color: INK.gold, letterSpacing: 1 }}>올해</span>
          </div>
          <div style={{ fontSize: 64, fontWeight: 500, fontFamily: SERIF, lineHeight: 1.1, marginTop: 6 }}>
            <span style={{ color: INK.ink }}>{curStem}</span>
            <span style={{ color: INK.ink }}>{curBranch}</span>
          </div>
          <div style={{ fontSize: 13, color: INK.ink45, marginTop: 4 }}>{curSipGan} · {curSipJi}</div>
        </div>
        <div style={{ width: m ? '100%' : 1, height: m ? 1 : 'auto', alignSelf: 'stretch', background: INK.hair }} />
        <div>
          <div style={{ fontFamily: SANS, fontSize: 13, fontWeight: 600, marginBottom: 6, color: INK.ink45 }}>올해 흐름</div>
          <div style={{ fontFamily: SERIF, fontSize: m ? 19 : 21, fontWeight: 700, marginBottom: 10, color: INK.ink, lineHeight: 1.4, wordBreak: 'keep-all' }}>
            {curFlow.phrase}
          </div>
          <p style={{ fontFamily: SANS, fontSize: m ? 14.5 : 15.5, lineHeight: 1.8, color: INK.ink70, margin: 0, wordBreak: 'keep-all' }}>
            올해는 <b style={{ color: INK.ink }}>{curStem}{curBranch}</b>년이에요.{' '}
            나를 기준으로 보면 &lsquo;{SIPSHIN_PLAIN_TAB[curSipGan] ?? curSipGan}&rsquo; 기운이 들어와요.
          </p>
        </div>
      </Panel>
      <Panel style={{ padding: m ? '18px 22px' : '20px 28px', display: 'flex', alignItems: 'center',
        justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <KoLabel style={{ fontSize: 11 }}>다음 해 미리보기</KoLabel>
          <div style={{ fontFamily: SANS, fontSize: 15, fontWeight: 600, color: INK.ink, marginTop: 6, wordBreak: 'keep-all' }}>{nextFlow.phrase}</div>
          <div style={{ fontSize: 13, color: INK.ink45, marginTop: 4 }}>{nextSipGan} · {nextSipJi}</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
          <span style={{ fontSize: 13, fontFamily: MONO, color: INK.ink45 }}>{currentYear + 1}</span>
          <span style={{ fontSize: 30, fontWeight: 500, fontFamily: SERIF, whiteSpace: 'nowrap' }}>
            <span style={{ color: INK.ink }}>{nextStem}</span>
            {' '}
            <span style={{ color: INK.ink }}>{nextBranch}</span>
          </span>
        </div>
      </Panel>
    </div>
  );
}

// ── GunghapTab ──
// 궁합 페이지·서버와 같은 궁합 엔진(analyzeCompat)으로 점수를 낸다. 예전엔 일간 오행 하나만 비교하는
// 별도 표(getCompat)를 써서 같은 두 사람이 이 탭과 궁합 페이지에서 다른 결과를 받았다.
function GunghapTab({ result }: { result: SajuUIResult }) {
  const { m } = useContext(SajuUICtx);
  const [form, setForm] = useState<CompatPersonForm>({ ...COMPAT_PERSON_DEFAULTS });
  const [relation, setRelation] = useState<CompatRelation>('lover');
  const [res, setRes] = useState<CompatAnalysis | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function check() {
    const bad = compatFormError(form, '상대');
    if (bad) { setErr(bad); return; }
    setErr(null);
    const y = parseInt(form.year, 10), mm = parseInt(form.month, 10), d = parseInt(form.day, 10);
    const hour = form.unknownHour || form.hour.trim() === '' ? null : parseInt(form.hour, 10);
    const sexB = form.sex as 'male' | 'female';
    const index = await loadSeolgi();
    const fp2 = computeFourPillars(index, fromKST(y, mm, d, hour), sexB);
    const { analysis } = analyzeCompat(result.pillars, fp2, { relation, sexA: result.birth?.sex, sexB });
    setRes(analysis);
  }

  return (
    <Panel style={{ padding: m ? '32px 18px' : '44px 28px' }}>
      <div style={{ maxWidth: 460, margin: '0 auto' }}>
        <div style={{ fontFamily: SANS, fontSize: m ? 18 : 20, fontWeight: 700, color: INK.ink, textAlign: 'center' }}>누구랑 맞춰 볼까요?</div>
        <p style={{ fontFamily: SANS, fontSize: 14, lineHeight: 1.7, color: INK.ink70, margin: '8px 0 20px', textAlign: 'center', wordBreak: 'keep-all' }}>
          상대의 생년월일을 넣으면 두 사람이 어떻게 맞는지 바로 보여 드려요.
        </p>
        {!res ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, textAlign: 'left' }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {(Object.keys(RELATION_LABEL) as CompatRelation[]).map(r => (
                <button key={r} type="button" onClick={() => setRelation(r)}
                  style={{ minHeight: 40, padding: '0 14px', borderRadius: 20, cursor: 'pointer', fontFamily: SANS, fontSize: 14, fontWeight: relation === r ? 700 : 500,
                    border: `1px solid ${relation === r ? INK.gold : INK.cardLine}`, background: relation === r ? mix(INK.gold, 0x1f) : 'transparent', color: relation === r ? INK.ink : INK.ink70 }}>
                  {RELATION_LABEL[r]}
                </button>
              ))}
            </div>
            <CompatPersonInput idPrefix="gh" label="상대" form={form} onChange={setForm} showName={false} />
            {err && <p role="alert" style={{ margin: 0, fontFamily: SANS, fontSize: 14, color: '#c0453a', textAlign: 'center' }}>{err}</p>}
            <GoldButton onClick={() => { void check(); }}>궁합 보기</GoldButton>
          </div>
        ) : (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} style={{ display: 'flex', flexDirection: 'column', gap: 12, textAlign: 'left' }}>
            <div style={{ border: `1px solid ${INK.cardLine}`, borderRadius: 12, background: INK.card, padding: '18px 18px 14px', textAlign: 'center' }}>
              <div style={{ fontFamily: SANS, fontSize: 13, fontWeight: 600, color: INK.ink45 }}>{RELATION_LABEL[relation]} 궁합</div>
              <div style={{ fontFamily: SANS, fontSize: 40, fontWeight: 800, color: INK.gold, lineHeight: 1.15 }}>{res.score}<span style={{ fontSize: 16, fontWeight: 600 }}>점</span></div>
              <div style={{ fontFamily: SANS, fontSize: 15, fontWeight: 700, color: INK.ink }}>{res.level}</div>
              <CompatPair a={res.stems} b={res.dayBranches} nameA="나" nameB="상대" />
            </div>
            <CompatPlainPanel analysis={res} nameA="나" nameB="상대" />
            <Link href="/saju/compat" style={{ display: 'block', textAlign: 'center', padding: '12px 0', fontFamily: SANS, fontSize: 15, fontWeight: 600, color: INK.gold, textDecoration: 'none' }}>
              두 사람 궁합 풀이 글로 보기 →
            </Link>
            <button type="button" onClick={() => setRes(null)}
              style={{ minHeight: 44, border: 'none', background: 'transparent', color: INK.ink45, fontFamily: SANS, fontSize: 14, cursor: 'pointer' }}>
              다른 사람으로 다시 보기
            </button>
          </motion.div>
        )}
      </div>
    </Panel>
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

/** 종합 풀이는 새 디자인(한지), 오늘·연애·직업은 아직 예전 화면 */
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
    { label: '2027 카드', action: () => {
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
    <SajuUICtx.Provider value={ctx}>
      <div data-theme="light" style={{ background: HANJI.paperDeep, color: HANJI.ink, minHeight: '100vh', paddingTop: m ? 56 : 64,
        ['--sj-accent' as string]: EL_VAR[STEM_DATA[result.dayMaster.stem as Stem].element] } as React.CSSProperties}>
        <div style={{ maxWidth: HANJI.pageMax, margin: '0 auto', background: HANJI_PAPER, boxShadow: '0 0 60px rgba(31,27,23,0.10)', minHeight: '100vh', paddingBottom: 56 }}>

          <HanjiCover data={data}
            headline={title}
            sub={title ? data.traits.line : null}
            meta={birth ? (
              <>
                <b style={{ fontWeight: 600, color: HANJI.onNight }}>{birth.name || '내 사주'}</b><br />
                {birth.year}. {birth.month}. {birth.day}. {hourLabel} · {birth.sex === 'male' ? '남' : '여'}<br />
                <button onClick={onReset} style={{ marginTop: 2, padding: '6px 0', minHeight: 32, background: 'transparent', border: 'none', cursor: 'pointer',
                  fontFamily: SANS, fontSize: 12.5, color: HANJI.onNight2, textDecoration: 'underline', textUnderlineOffset: 3 }}>다시 입력</button>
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

          <HanjiSection first>
            <HanjiChapter mark="命式" title="타고난 여덟 글자" />
            <div style={{ marginTop: 22 }}><HanjiPillars data={data} onTap={tapPillar} /></div>
            <p style={{ margin: '8px 0 0', textAlign: 'right', fontFamily: SANS, fontSize: 12, color: HANJI.ink4 }}>글자를 누르면 뜻을 볼 수 있어요</p>
            <HanjiIljuAnimal data={data} />
            {birth && (
              <div style={{ marginTop: 22, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {actions.map(({ label, action, primary }) => (
                  <button key={label} onClick={action} style={{ ...hanjiButton(!!primary), flex: primary ? '1 1 100%' : '1 1 0', ...(primary ? {} : { minHeight: 46, fontSize: 14.5, padding: '0 12px' }) }}>{label}</button>
                ))}
              </div>
            )}
            {birth && <div style={{ marginTop: 12 }}><DogamEntry compact /></div>}
          </HanjiSection>

          <HanjiSection bleed><HanjiStock data={data} /></HanjiSection>
          <HanjiSection><HanjiRoast data={data} /></HanjiSection>

          {/* 탭 — 글자만, 고른 탭 아래 붉은 줄 */}
          <div role="tablist" style={{ display: 'flex', gap: 2, padding: `0 ${G - 8}px`, borderBottom: `1px solid ${HANJI.rule}`, overflowX: 'auto', scrollbarWidth: 'none' }}>
            {visibleTabs.map(id => TABS.find(t => t.id === id)!).map(t => {
              const on = tab === t.id;
              return (
                <button key={t.id} role="tab" aria-selected={on} onClick={() => setTab(t.id)}
                  style={{ flex: '0 0 auto', minHeight: 48, padding: '0 10px', background: 'transparent', border: 'none', cursor: 'pointer', whiteSpace: 'nowrap',
                    fontFamily: SERIF, fontSize: 16, fontWeight: on ? 700 : 500, color: on ? HANJI.ink : HANJI.ink3,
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
                  result={result} onSections={onSections} titleInHero hanji={data} />}
            {loggedIn && birth && <NextReadings type="full" />}
          </div>
          {tab !== 'ai' && (
            <motion.div key={tab} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.15 }}
              style={{ padding: `24px ${m ? 12 : G}px 0`, display: 'flex', flexDirection: 'column', gap: 12 }}>
              {tab === 'flow'    && <ImportantDayCard fp={fp} sex={birth?.sex ?? null} applyHapHwa={birth?.applyHapHwa ?? false} m={m} />}
              {tab === 'flow'    && <FlowTab fp={fp} sex={birth?.sex ?? null} applyHapHwa={birth?.applyHapHwa ?? false} m={m} />}
              {tab === 'manse'   && <ManseTab result={result} />}
              {tab === 'ohaeng'  && <OhaengTab result={result} />}
              {tab === 'daeun'   && <DaeunTab result={result} />}
              {tab === 'olhae'   && <OlhaeTab result={result} />}
              {tab === 'gunghap' && <GunghapTab result={result} />}
            </motion.div>
          )}
        </div>
      </div>
      <DetailSheet data={detail} onClose={() => setDetail(null)} />
    </SajuUICtx.Provider>
  );
}

function ClassicResultView({ result, defaultType = 'full', cachedSections, cachedOldVoice = false, onReadingId, currentReadingId, onReset, onShare, onShareReading, onInvite, engineChanged = false, loggedIn = true, onLogin }: ResultViewProps) {
  const m = useIsMobile();
  // PC 넓은 화면 — 풀이 칸도 위 원국·탭 바와 같은 폭을 쓴다 (2026-12-22, "위는 넓은데 풀이만 좁게 세로로")
  const wide = !useIsMobile(1024);
  // 기능 스펙이 탭 구성을 정한다. 만세력 탭이 없는 풀이(오늘·연애·직업)는 AI 탭에서 시작한다.
  const visibleTabs = NATAL_FEATURES[defaultType].ui.tabs;
  // 비로그인은 게이트가 바로 보이도록 AI 탭에서 시작.
  // 저장된 풀이(이력·공유 링크)로 들어오면 기다릴 것이 없으니 바로 풀이를 연다 —
  // 만세력을 먼저 보여주는 건 새 풀이가 생성되는 동안 볼거리를 주려는 것이었다.
  // 원국은 탭 위에 늘 보이니, 탭은 처음부터 풀이로 연다. 생성 중에도 진행 막대와 나올 목록이 보인다.
  const [tab, setTab] = useState<TabId>('ai');
  const [detail, setDetail] = useState<DetailPayload | null>(null);
  // 오늘의 사주 — 가벼운 오늘의 운 카드를 먼저, 자세한 풀이는 '오늘의 사주 풀이 보기'를 누르면 (2026-12-22 사용자 의견).
  // 카드를 뒤집으면 풀이를 뒤에서 미리 받아 둔다(예전엔 화면을 열자마자 받았다). 출생정보가 없는 공유 화면은 예전처럼 바로 풀이.
  const todayFirst = defaultType === 'today' && !!result.birth;
  // 오늘 풀이를 이미 받아 둔 사람(저장된 풀이로 들어옴)은 버튼 없이 바로 본다 — 다시 쓰는 비용이 없다
  const [todayOpen, setTodayOpen] = useState(() => !!cachedSections?.length);
  const [todayPrefetch, setTodayPrefetch] = useState(false);
  const showReading = !todayFirst || todayOpen;
  const openToday = (via: 'card' | 'tab') => {
    setTodayOpen(true); setTab('ai');
    track('saju_today_reading_open', { prefetched: todayPrefetch, via });
    setTimeout(() => document.getElementById('saju-today-reading')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  };
  const mountReading = showReading || todayPrefetch;
  // 운 도감(/saju/dogam)이 기준으로 삼을 사주 — 출생정보가 있는 결과(공개 공유 화면 제외)만 이 기기에 남긴다
  useEffect(() => {
    const b = result.birth;
    if (!b) return;
    rememberMyChart({ fp: result.pillars, sex: b.sex, applyHapHwa: b.applyHapHwa, label: `${b.year}년 ${b.month}월 ${b.day}일생` });
  }, [result]);
  const { birth, dayMaster } = result;
  // 대표 카드에 띄울 총평 제목 — 저장된 풀이면 바로, 새 풀이면 다 쓴 뒤에 채워진다
  const totalTitle = (secs: ReadingSection[] | null | undefined) => secs?.find(x => x.label === '총평')?.title ?? null;
  const [heroTitle, setHeroTitle] = useState<string | null>(() => totalTitle(cachedSections));
  const [secsVersion, setSecsVersion] = useState<string | null>(() => cachedSections?.length ? sectionsVersion(cachedSections) : null);
  const onSections = useCallback((secs: ReadingSection[]) => { setHeroTitle(totalTitle(secs)); setSecsVersion(secs.length ? sectionsVersion(secs) : null); }, []);
  // 풀이가 저장돼 있어야(id) 풀이 링크·카드·PDF 를 만들 수 있다. 아직이면 일주 카드 공유만
  const shareReading = currentReadingId && secsVersion && onShareReading ? () => onShareReading(secsVersion) : undefined;

  const ctx = useMemo(() => ({ m, openDetail: setDetail }), [m]);

  const sexLabel  = birth ? (birth.sex === 'male' ? '남' : '여') : '';
  const hourLabel = birth ? (birth.hour === null ? '시간 미상' : `${birth.hour}:${String(birth.minute).padStart(2,'0')}`) : '';

  return (
    <SajuUICtx.Provider value={ctx}>
      {/* 강조색 하나 = 이 사람 일간 오행 색 (INK.accent). 2026-12-22: 색이 너무 많다 → 너무 없다 → 한 가지만 */}
      <div style={{ background: INK.bg, fontFamily: SERIF, color: INK.ink, minHeight: '100vh',
        ['--sj-accent' as string]: EL_VAR[STEM_DATA[result.dayMaster.stem as Stem].element] } as React.CSSProperties}>
        <div style={{ maxWidth: 1180, margin: '0 auto', padding: m ? '76px 15px 48px' : '96px 44px 64px', boxSizing: 'border-box' }}>

          {/* 상단 바 — 무슨 풀이인지 · 누구의 사주인지 · 할 수 있는 일 */}
          <div style={{ display: 'flex', alignItems: m ? 'stretch' : 'flex-end',
            justifyContent: 'space-between', flexDirection: m ? 'column' : 'row',
            gap: m ? 14 : 16, paddingBottom: m ? 18 : 22, borderBottom: `1px solid ${INK.hair}` }}>
            <div style={{ minWidth: 0 }}>
              <p style={{ margin: 0, fontFamily: SANS, fontSize: 13, fontWeight: 600, color: INK.ink45 }}>
                {TYPE_META[defaultType]?.title ?? '사주 풀이'}
              </p>
              <h1 style={{ margin: '4px 0 0', fontFamily: SERIF, fontSize: m ? 24 : 28, fontWeight: 700,
                lineHeight: 1.3, color: INK.ink, overflowWrap: 'anywhere' }}>
                {birth?.name || (birth ? '내 사주' : `${dayMaster.stem}${result.pillars.day.branch} 일주`)}
              </h1>
              <p style={{ margin: '6px 0 0', fontFamily: SERIF, fontSize: 14, color: INK.ink70 }}>
                {birth
                  ? `${birth.year}.${String(birth.month).padStart(2,'0')}.${String(birth.day).padStart(2,'0')} · ${hourLabel} · ${sexLabel === '남' ? '남성' : '여성'}`
                  : '공유받은 사주'}
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, flex: '0 0 auto', alignItems: 'center', flexWrap: 'wrap' }}>
              {/* 공유받은 사람에게 가장 중요한 버튼은 "내 사주 보기" — 금색으로 앞에 둔다 */}
              {!birth && (
                <button onClick={onReset}
                  style={{ flex: m ? '1 1 100%' : '0 0 auto', fontFamily: SANS, fontSize: 15, fontWeight: 700,
                    color: 'var(--sj-on-gold)', background: INK.gold, border: 'none', minHeight: 48,
                    padding: '0 20px', borderRadius: 10, cursor: 'pointer', whiteSpace: 'nowrap' }}>
                  내 사주도 보기
                </button>
              )}
              {/* 내 결과의 공유·궁합 버튼은 결과(일주·팩폭·주가) 아래로 옮겼다 — 결과보다 버튼 넷이 먼저 보였다
                  (2026-12-20 UX 점검). 공유받은 화면은 버튼이 하나뿐이라 그대로 둔다 */}
              {!birth && (
                <button onClick={onShare}
                  style={{ flex: m ? 1 : '0 0 auto', textAlign: 'center',
                    fontFamily: SANS, fontSize: 14.5, fontWeight: 500, whiteSpace: 'nowrap', color: INK.ink,
                    border: `1px solid ${INK.cardLine}`, minHeight: 44, padding: '0 16px',
                    borderRadius: 10, background: INK.card, cursor: 'pointer' }}>
                  카드로 공유
                </button>
              )}
              {birth && (
                <button onClick={onReset}
                  style={{ flex: '0 0 auto', fontFamily: SANS, fontSize: 13.5, color: INK.ink45,
                    background: 'transparent', border: 'none', minHeight: 44, padding: '0 6px',
                    cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 3 }}>
                  다시 입력
                </button>
              )}
            </div>
          </div>

          {/* 원국 자체에 영향을 준 계산 조건 — AI 풀이(cautions)를 못 보는 비로그인·미리보기에서도 보여야 한다 */}
          {(result.pillars.trace.tzAdjust || result.pillars.trace.boundaryCaution) && (
            <div style={{ marginTop: 14, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {result.pillars.trace.tzAdjust && (
                <span style={{ fontFamily: SERIF, fontSize: 13, lineHeight: 1.55, color: INK.ink70,
                  border: `1px solid ${INK.cardLine}`, background: INK.panel,
                  borderRadius: 8, padding: '8px 12px' }}>
                  ⓘ {result.pillars.trace.tzAdjust} — 입력하신 시각을 당시 시계 기준으로 환산했습니다
                </span>
              )}
              {result.pillars.trace.boundaryCaution && (
                <span style={{ fontFamily: SERIF, fontSize: 13, lineHeight: 1.55, color: INK.ink70,
                  border: `1px solid ${INK.cardLine}`, borderRadius: 8, padding: '8px 12px' }}>
                  ⓘ 절기 경계 출생 — 월주가 갈릴 수 있습니다
                </span>
              )}
            </div>
          )}

          {engineChanged && (
            <div style={{ marginTop: 16, padding: '12px 16px', borderRadius: 8,
              border: `1px solid ${INK.cardLine}`, background: INK.panel,
              fontSize: 14, color: INK.ink70, lineHeight: 1.65 }}>
              계산 규칙이 업데이트되어, 지금 보시는 원국은 <b style={{ color: INK.ink }}>풀이받으실 당시 기준</b>입니다.
              최신 계산으로 보시려면 아래 "다시 풀이받기"를 눌러 주세요.
            </div>
          )}

          {/* 대표 카드(일주·키워드·총평) 하나를 주인공으로, 여덟 글자 표는 그 아래 작게 */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: m ? 10 : 14, marginTop: m ? 18 : 28 }}>
            {todayFirst && result.birth && (
              <Panel style={{ padding: m ? '20px 16px' : 28 }}>
                <div style={{ display: 'grid', gridTemplateColumns: m ? '1fr' : '300px minmax(0, 1fr)', gap: m ? 18 : 32, alignItems: 'center' }}>
                  <TodayLuckCard
                    me={{ fp: result.pillars, sex: result.birth.sex, applyHapHwa: result.birth.applyHapHwa, label: '' }}
                    onFlip={() => { setTodayPrefetch(true); track('saju_today_card_flip', { via: 'today' }); }} />
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12, alignItems: m ? 'stretch' : 'flex-start', textAlign: m ? 'center' : 'left' }}>
                    <p style={{ margin: 0, fontFamily: SERIF, fontSize: m ? 20 : 22, fontWeight: 700, color: INK.ink, lineHeight: 1.45, wordBreak: 'keep-all' }}>
                      오늘의 운 카드부터 한 장
                    </p>
                    <p style={{ margin: 0, fontFamily: SANS, fontSize: 15, color: INK.ink70, lineHeight: 1.7, wordBreak: 'keep-all' }}>
                      카드를 뒤집어 오늘 점수와 행운 색을 먼저 보고, 더 궁금하면 에너지·집중·주의 세 장으로 자세히 풀어 드려요.
                    </p>
                    {!todayOpen && (
                      <button type="button"
                        onClick={() => openToday('card')}
                        style={{ minHeight: 48, padding: '0 22px', borderRadius: 10, border: 'none', cursor: 'pointer',
                          background: INK.gold, color: 'var(--sj-on-gold)', fontFamily: SANS, fontSize: 16, fontWeight: 700 }}>
                        오늘의 사주 풀이 보기
                      </button>
                    )}
                  </div>
                </div>
              </Panel>
            )}
            <IlganCard result={result} title={loggedIn || !result.birth ? heroTitle : null}
              aside={<StockCard bare fp={result.pillars} sex={result.birth?.sex ?? null} applyHapHwa={result.birth?.applyHapHwa ?? false} m={m} />} />
            {/* 재미있는 계산 도구를 위로 — 흐름 탭 맨 아래에 묻혀 있었다 (2026-12-22 사용자 의견) */}
            <ImportantDayCard fp={result.pillars} sex={result.birth?.sex ?? null} applyHapHwa={result.birth?.applyHapHwa ?? false} m={m} />
            <RoastCard result={result} />
            <WonGukCard result={result} compact />
          </div>

          {/* 결과를 본 다음 할 일 — 공유 하나를 앞에, 나머지는 같은 줄 */}
          {birth && (
            <section aria-label="이 결과로 더 하기" style={{ marginTop: m ? 14 : 18 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {[
                ...(shareReading
                  ? [{ label: '풀이 공유 · PDF', action: shareReading, primary: true }, { label: '일주 카드', action: onShare }]
                  : [{ label: '카드로 공유', action: onShare, primary: true }]),
                ...(birth && onInvite ? [{ label: '친구와 궁합', action: onInvite }] : []),
                ...(birth ? [{ label: '2027 카드', action: () => {
                  // 규칙 엔진만 — 이 결과 화면의 원국(태어난 시간 포함)으로 바로 만든다
                  const code = wrappedCode(wrappedOf(
                    flowInputFromChart(analyzeChart(result.pillars, { applyHapHwa: birth.applyHapHwa ?? false }), birth.sex),
                    result.pillars.day.branch));
                  try { localStorage.setItem(WRAPPED_MINE_KEY, code); } catch { /* ignore */ }
                  track('saju_wrapped_make', { via: 'result' });
                  window.location.href = wrappedPagePath(code);
                } }] : []),
                ...(birth && onInvite ? [{ label: '단톡방 궁합', action: () => {
                  try { sessionStorage.setItem(GROUP_ME_KEY, JSON.stringify({ year: birth.year, month: birth.month, day: birth.day, name: birth.name })); } catch { /* ignore */ }
                  window.location.href = '/saju/group';
                } }] : []),
              ].map(({ label, action, primary }: { label: string; action: () => void; primary?: boolean }) => (
                <button key={label} onClick={action}
                  style={{ flex: m ? (primary ? '1 1 100%' : '1 1 0') : '0 0 auto', textAlign: 'center',
                    fontFamily: SANS, fontSize: 14.5, fontWeight: primary ? 700 : 500, whiteSpace: 'nowrap',
                    color: primary ? 'var(--sj-on-gold)' : INK.ink,
                    border: primary ? 'none' : `1px solid ${INK.cardLine}`, minHeight: 44, padding: '0 16px',
                    borderRadius: 10, background: primary ? INK.gold : INK.card, cursor: 'pointer' }}>
                  {label}
                </button>
              ))}
              </div>
              {/* 매일 다시 올 이유 — 운 도감 오늘 카드. 예전엔 '오늘의 사주' 결과에만 있었다 (규칙 계산, API 비용 없음) */}
              {defaultType !== 'today' && <div style={{ marginTop: 10 }}><DogamEntry compact /></div>}
            </section>
          )}

          {/* 탭 바 — 대표 카드보다 가볍게 */}
          <div style={{ display: 'flex', gap: 4, marginTop: m ? 18 : 26, padding: 4,
            borderRadius: 10, border: `1px solid ${INK.cardLine}`,
            background: 'rgb(var(--sj-ink-rgb) / 0.02)',
            overflowX: m ? 'auto' : 'visible', scrollbarWidth: 'none' }}>
            {visibleTabs.map(id => TABS.find(t => t.id === id)!).map(t => {
              const on = tab === t.id;
              return (
                <button key={t.id} onClick={() => setTab(t.id)}
                  style={{ flex: m ? '0 0 auto' : 1, cursor: 'pointer',
                    border: 'none', borderRadius: 7, minHeight: 42,
                    padding: m ? '0 14px' : '0 8px', whiteSpace: 'nowrap',
                    fontFamily: SANS, fontSize: 14.5,
                    fontWeight: on ? 600 : 400, letterSpacing: 0.5,
                    transition: 'background-color .18s, color .18s',
                    backgroundColor: on ? 'rgb(var(--sj-ink-rgb) / 0.10)' : 'rgba(0,0,0,0)',
                    color: on ? INK.ink : INK.ink70,
                    boxShadow: on ? `inset 0 0 0 1px rgb(var(--sj-ink-rgb) / 0.10)` : 'none' }}>
                  
                  {t.ko}
                </button>
              );
            })}
          </div>

          {/* 탭 콘텐츠 */}
          <div style={{ marginTop: m ? 16 : 24 }}>
            {/* 풀이는 탭 선택과 무관하게 항상 마운트한다 — 만세력을 보는 동안 뒤에서 미리 생성된다.
                탭을 눌러야 그때 부르면 사용자가 로딩을 처음부터 기다리게 된다. */}
            {/* 겉 카드와 안의 풀이가 한 폭으로 붙게 — 예전엔 풀이만 760px 로 가운데 놓여 겉 카드 안에서 따로 놀았다 (2026-12-22).
                오늘의 사주는 카드 3장이 가로로 서니 넓게, 긴 글 풀이는 읽기 좋은 폭으로 칸 전체를 줄인다 */}
            <div style={{ display: tab === 'ai' ? 'flex' : 'none', flexDirection: 'column', gap: 10,
              width: '100%', maxWidth: defaultType === 'today' || wide ? undefined : 860, margin: '0 auto' }}>
              {(defaultType === 'love' || defaultType === 'career') && <TimingTimeline result={result} type={defaultType} />}
              {/* 오늘의 사주 — 버튼을 누르기 전엔 풀이 탭이 통째로 비어 보였다 (2026-12-22 "왜 풀이가 안 보여").
                  탭 안에도 같은 버튼을 둔다 */}
              {!showReading && (
                <Panel style={{ padding: m ? '22px 18px' : 28 }}>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, textAlign: 'center' }}>
                    <p style={{ margin: 0, fontFamily: SANS, fontSize: 15, color: INK.ink70, lineHeight: 1.7, wordBreak: 'keep-all' }}>
                      에너지·집중·주의 세 장으로 오늘을 자세히 풀어 드려요.
                    </p>
                    <button type="button" onClick={() => openToday('tab')}
                      style={{ minHeight: 48, padding: '0 22px', borderRadius: 10, border: 'none', cursor: 'pointer',
                        background: INK.gold, color: 'var(--sj-on-gold)', fontFamily: SANS, fontSize: 16, fontWeight: 700 }}>
                      오늘의 사주 풀이 보기
                    </button>
                  </div>
                </Panel>
              )}
              {mountReading && (
              <div id="saju-today-reading" style={{ display: showReading ? 'block' : 'none', scrollMarginTop: m ? 80 : 100 }}>
              {/* PC 에선 겉 카드를 벗긴다 — 안의 요약·풀이 카드가 이미 카드라 이중 테두리가 된다 */}
              <Panel style={wide ? { padding: 0, border: 'none', background: 'transparent' } : { padding: m ? '16px 10px' : 28 }}>
                {!loggedIn && result.birth
                  ? <PreviewGate type={defaultType ?? 'full'} onLogin={() => onLogin?.()} />
                  : <ReadingTab birth={result.birth} initialType={defaultType ?? 'full'}
                      cachedSections={cachedSections} cachedOldVoice={cachedOldVoice} onReadingId={onReadingId} onShare={onShare} onShareReading={shareReading}
                      result={result} onSections={onSections} titleInHero />}
                {loggedIn && result.birth && <NextReadings type={defaultType ?? 'full'} />}
              </Panel>
              </div>
              )}
            </div>
            {/* exit 를 기다리지 않는다 — 탭을 누르면 바로 바뀌어야 한다 */}
            {tab !== 'ai' && (
              <motion.div key={tab} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.15 }}>
                {tab === 'flow'    && <FlowTab fp={result.pillars} sex={result.birth?.sex ?? null} applyHapHwa={result.birth?.applyHapHwa ?? false} m={m} />}
                {tab === 'manse'   && <ManseTab result={result} />}
                {tab === 'ohaeng'  && <OhaengTab result={result} />}
                {tab === 'daeun'   && <DaeunTab result={result} />}
                {tab === 'olhae'   && <OlhaeTab result={result} />}
                {tab === 'gunghap' && <GunghapTab result={result} />}
              </motion.div>
            )}
          </div>

        </div>
      </div>

      <DetailSheet data={detail} onClose={() => setDetail(null)} />
    </SajuUICtx.Provider>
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
  birth_name?: string | null; concern?: string | null;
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
  return (
    <div aria-live="polite" style={{
      marginTop: compact ? 22 : 28,
      padding: compact ? '14px 12px 12px' : '16px 14px 14px',
      borderRadius: 14,
      background: 'rgb(var(--sj-ink-rgb) / 0.025)',
      border: `1px solid ${INK.hair}`,
    }}>
      <p style={{ fontFamily: SANS, fontSize: 12.5, fontWeight: 600, color: fp ? INK.gold : INK.ink45, margin: '0 0 10px 4px' }}>
        {fp ? '내 여덟 글자' : '생년월일을 넣으면 여덟 글자가 채워져요'}
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: compact ? 4 : 6 }}>
        <PillarTile label="시주" stem={hourKnown ? fp!.hour?.stem : null} branch={hourKnown ? fp!.hour?.branch : null} size={compact ? 'sm' : 'md'} delay={0.24} />
        <PillarTile label="일주 · 나" stem={fp?.day.stem} branch={fp?.day.branch} highlight size={compact ? 'sm' : 'md'} delay={0.16} />
        <PillarTile label="월주" stem={fp?.month.stem} branch={fp?.month.branch} size={compact ? 'sm' : 'md'} delay={0.08} />
        <PillarTile label="년주" stem={fp?.year.stem} branch={fp?.year.branch} size={compact ? 'sm' : 'md'} delay={0} />
      </div>
      {dm && fp && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '12px 4px 0' }}>
          <AnimalBadge branch={fp.day.branch} size={compact ? 46 : 52} style={{ animationDelay: '0.3s' }} />
          <p className="sj-tile-in" style={{ fontFamily: SERIF, fontSize: 14, lineHeight: 1.55, color: INK.ink70, margin: 0, wordBreak: 'keep-all', animationDelay: '0.3s' }}>
            나를 나타내는 글자는 <b style={{ color: EL_VAR[dm.element], fontWeight: 600 }}>{fp.day.stem}{fp.day.branch}</b>
            {' '}— {dm.image} 같은 {dm.element} 기운에, 동물로는 {withIeyo(BRANCH_DATA[fp.day.branch].animal)}.
            {!hourKnown && <span style={{ color: INK.ink45 }}> 시간을 넣으면 시주도 채워져요.</span>}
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
  name: '', concern: '',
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
          if (fixedType === 'today') void openRemembered(r);
        }
      } else {
        // 세션 폼 없으면 저장된 프로필로 pre-fill. 프로필에 생일이 없으면 이 기기에 기억해 둔 생일로
        fetch('/api/user/profile')
          .then(r => r.ok ? r.json() : null)
          .then(async (d: ProfileBirthLike | null) => {
            if (!(d?.birth_year && d.birth_month && d.birth_day)) {
              const r = loadRemembered();
              if (r) { setRemembered(r); setForm(f => fillFromRemembered(f, r)); }
              return;
            }
            if (d?.birth_year && d.birth_month && d.birth_day) {
              // 오늘의 사주: 프로필이 있으면 바로 계산 (랜딩 → 결과 2탭, P3-1)
              if (fixedType === 'today' && loggedIn) {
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
              setForm(f => ({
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
    };
    try { sessionStorage.setItem(RESULT_KEY, JSON.stringify(birthParams)); } catch { /* ignore */ }
    // 다음에 와도 다시 치지 않게 이 기기에 기억한다 (고민은 빼고). 로그인한 사람도 같이 — 로그아웃해도 남게
    rememberBirth(birthParams);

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
      router.replace(`/saju/${fixedType}/${id}`);
    }
  }

  // readingId 복원 중 — 폼 대신 스피너
  if (!result && initialReadingId && loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center" style={{ background: INK.bg }}>
        <p style={{ fontFamily: SANS, fontSize: 14, color: INK.ink45 }}>사주를 불러오는 중이에요…</p>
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

  const inputBase: React.CSSProperties = {
    width: '100%', boxSizing: 'border-box',
    background: INK.card, border: `1px solid ${INK.cardLine}`,
    borderRadius: 9, color: INK.ink,
    fontFamily: SERIF, fontSize: 16,
    padding: '14px 16px', outline: 'none',
  };

  const labelStyle: React.CSSProperties = {
    fontFamily: SERIF, fontSize: 14, fontWeight: 500,
    color: INK.ink70, letterSpacing: 0.3, display: 'block', marginBottom: 11,
  };

  const fieldGap = isMobile ? 22 : 26;

  const DISPLAY_FONT = '"Shilla", var(--font-noto-serif-kr), serif';

  return (
    <div style={{ background: INK.bg, minHeight: '100dvh', color: INK.ink, fontFamily: SERIF }}>
      <div style={{
        width: '100%',
        maxWidth: isMobile ? 560 : 880,
        margin: '0 auto',
        boxSizing: 'border-box',
        padding: isSmall ? '34px 18px 60px' : (isMobile ? '40px 24px 60px' : '56px 40px 80px'),
      }}>

        {/* FormHead */}
        <div style={{ marginBottom: isMobile ? 30 : 40 }}>
          <Link href="/saju" style={{
            fontFamily: MONO, fontSize: 12, letterSpacing: 1,
            color: INK.ink45, display: 'inline-flex', alignItems: 'center',
            gap: 8, cursor: 'pointer', textDecoration: 'none',
          }}>
            ← 사주팔자
          </Link>
          <h1 style={{
            fontFamily: DISPLAY_FONT,
            fontSize: isMobile ? '38px' : '50px',
            color: INK.ink, margin: '16px 0 0',
            letterSpacing: 1, fontWeight: 400, lineHeight: 1.1,
          }}>
            {TYPE_META[selectedType]?.title ?? '사주팔자'}
          </h1>
          <p style={{
            fontFamily: SERIF,
            fontSize: isMobile ? '14.5px' : '16px',
            color: INK.ink45, margin: '12px 0 0',
          }}>
            {TYPE_META[selectedType]?.sub}
          </p>
        </div>

        {/* 이 기기에 기억해 둔 생일 — 다시 치지 않고 바로 */}
        {remembered && (
          <div style={{
            display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12,
            ...SAJU_CARD_FRAME,
            padding: isMobile ? '16px 18px' : '18px 24px', marginBottom: 14,
          }}>
            <div style={{ minWidth: 0 }}>
              <p style={{ margin: 0, fontFamily: SANS, fontSize: 12, fontWeight: 600, color: INK.gold }}>지난번에 넣은 생일</p>
              <p style={{ margin: '3px 0 0', fontFamily: SERIF, fontSize: 16, fontWeight: 600, color: INK.ink, wordBreak: 'keep-all' }}>
                {rememberedLabel(remembered)}
              </p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <button type="button" onClick={forgetRemembered}
                style={{ minHeight: 44, padding: '0 12px', border: 'none', background: 'transparent', color: INK.ink45,
                  fontFamily: SANS, fontSize: 13, cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 3 }}>
                이 기기에서 지우기
              </button>
              <button type="button" disabled={loading} onClick={() => { void openRemembered(remembered, 'button'); }}
                style={{ minHeight: 44, padding: '0 18px', borderRadius: 10, border: 'none', background: INK.gold,
                  color: 'var(--sj-on-gold)', fontFamily: SANS, fontSize: 15, fontWeight: 700, cursor: loading ? 'not-allowed' : 'pointer',
                  opacity: loading ? 0.6 : 1 }}>
                이 생일로 바로 보기
              </button>
            </div>
          </div>
        )}

        {/* Form card */}
        <div style={{
          ...SAJU_CARD_FRAME,
          padding: isMobile ? '24px 20px' : '36px 40px',
        }}>
          <form onSubmit={submit}>

            {/* Inner grid */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: isMobile ? '1fr' : '1fr 1px 1fr',
              gap: isMobile ? 0 : 44,
            }}>
              {/* LEFT col — 꼭 필요한 것 */}
              <div>
                <p style={{ fontFamily: SANS, fontSize: 12, fontWeight: 600, color: INK.gold, margin: '0 0 4px' }}>꼭 필요한 것</p>
                <p style={{ fontFamily: SERIF, fontSize: 16, fontWeight: 600, color: INK.ink70, marginBottom: isMobile ? 20 : 24 }}>생년월일 · 시간 · 성별</p>

                {/* 생년월일 */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 11 }}>
                    <label htmlFor="sj-birth" style={{ ...labelStyle, marginBottom: 0 }}>생년월일</label>
                    {/* Cal toggle */}
                    <div style={{
                      display: 'inline-flex', padding: '3px', gap: 3,
                      borderRadius: 7, border: `1px solid ${INK.cardLine}`, background: INK.card,
                    }}>
                      {(['solar', 'lunar'] as const).map(t => (
                        <button key={t} type="button" onClick={() => set('calType', t)}
                          style={{
                            padding: '7px 16px', borderRadius: 6, fontSize: 13, cursor: 'pointer',
                            border: 'none', fontFamily: SERIF, transition: 'all 0.15s',
                            fontWeight: form.calType === t ? 600 : 400,
                            color: form.calType === t ? INK.ink : INK.ink45,
                            background: form.calType === t ? 'rgb(var(--sj-ink-rgb) / 0.11)' : 'transparent',
                          }}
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
                      fontFamily: SERIF, fontSize: 14, color: INK.ink45, cursor: 'pointer',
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
                  <label style={labelStyle}>태어난 시간</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
                    {/* 시 */}
                    <div style={{ position: 'relative' }}>
                      <input
                        type="text" inputMode="numeric" pattern="[0-9]*"
                        id="sj-hour" aria-label="태어난 시"
                        placeholder="" value={form.hour} disabled={form.unknownHour}
                        onChange={e => setNum('hour', e.target.value)}
                        style={{
                          ...inputBase, width: 110, paddingRight: 36,
                          opacity: form.unknownHour ? 0.35 : 1,
                        }}
                      />
                      <span style={{
                        position: 'absolute', right: 14, top: '50%',
                        transform: 'translateY(-50%)',
                        fontFamily: MONO, fontSize: 12, color: INK.ink45,
                        pointerEvents: 'none',
                      }}>시</span>
                    </div>
                    <span style={{ fontFamily: MONO, color: INK.ink28, fontSize: 16 }}>:</span>
                    {/* 분 */}
                    <div style={{ position: 'relative' }}>
                      <input
                        type="text" inputMode="numeric" pattern="[0-9]*"
                        id="sj-minute" aria-label="태어난 분"
                        placeholder="" value={form.minute} disabled={form.unknownHour}
                        onChange={e => setNum('minute', e.target.value)}
                        style={{
                          ...inputBase, width: 110, paddingRight: 36,
                          opacity: form.unknownHour ? 0.35 : 1,
                        }}
                      />
                      <span style={{
                        position: 'absolute', right: 14, top: '50%',
                        transform: 'translateY(-50%)',
                        fontFamily: MONO, fontSize: 12, color: INK.ink45,
                        pointerEvents: 'none',
                      }}>분</span>
                    </div>
                    {/* 모름 */}
                    <label style={{
                      display: 'flex', alignItems: 'center', gap: 8,
                      fontFamily: SERIF, fontSize: 14, color: INK.ink70, cursor: 'pointer',
                    }}>
                      <span style={{
                        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                        width: 18, height: 18, borderRadius: 5, flexShrink: 0,
                        border: `1px solid ${form.unknownHour ? INK.gold : INK.cardLine}`,
                        background: form.unknownHour ? INK.gold : 'transparent',
                        cursor: 'pointer', transition: 'all 0.15s',
                      }}>
                        {form.unknownHour && (
                          <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
                            <path d="M1 4l3 3 5-6" stroke="var(--sj-on-gold)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                          </svg>
                        )}
                      </span>
                      <input
                        type="checkbox" checked={form.unknownHour}
                        onChange={e => set('unknownHour', e.target.checked)}
                        style={{ display: 'none' }}
                      />
                      모름
                    </label>
                  </div>
                  <p style={{ fontFamily: SANS, fontSize: 13, color: INK.ink45, lineHeight: 1.6, margin: '10px 0 0' }}>
                    {form.unknownHour
                      ? '시간 없이도 풀이는 나와요. 시간이 들어가는 부분만 덜 구체적이에요.'
                      : '24시간으로 적어 주세요. 오후 3시면 15시예요. 모르면 \'모름\'에 체크해도 돼요.'}
                  </p>
                  {/* 정확한 시각은 모르고 '새벽쯤'만 아는 사람이 많다. 예시값(7·30)이 이미 채운 칸처럼 보이기도 했다
                      (2026-12-20 UX 점검). 시진 가운데 시각으로 채워 경도 보정(서울 약 -32분) 뒤에도 같은 시주가 나오게 한다 */}
                  <SijinPicker
                    hour={form.hour} minute={form.minute} unknown={form.unknownHour}
                    onPick={(h, mi) => { set('unknownHour', false); set('hour', h); set('minute', mi); track('saju_sijin_pick', { hour: h }); }}
                  />
                </div>

                {/* 성별 */}
                <div style={{ marginTop: fieldGap }}>
                  <label style={labelStyle}>성별</label>
                  <div style={{
                    display: 'inline-flex', width: '100%', padding: 4, gap: 4,
                    borderRadius: 9, border: `1px solid ${INK.cardLine}`, background: INK.card,
                    boxSizing: 'border-box',
                  }}>
                    {(['male', 'female'] as const).map(s => (
                      <button
                        key={s} type="button" onClick={() => set('sex', s)}
                        style={{
                          flex: 1, textAlign: 'center', cursor: 'pointer',
                          padding: '11px 20px', borderRadius: 6, border: 'none',
                          fontFamily: SERIF, fontSize: 16, transition: 'all 0.15s',
                          fontWeight: form.sex === s ? 600 : 400,
                          color: form.sex === s ? INK.ink : INK.ink45,
                          background: form.sex === s ? 'rgb(var(--sj-ink-rgb) / 0.11)' : 'transparent',
                          boxShadow: form.sex === s ? `inset 0 0 0 1px ${INK.cardLine}` : 'none',
                        }}
                      >
                        {s === 'male' ? '남자' : '여자'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Vertical divider (desktop) / horizontal divider (mobile) */}
              {isMobile ? (
                <div style={{ height: 1, background: INK.hair, margin: `${fieldGap}px 0` }} />
              ) : (
                <div style={{ background: INK.hair }} />
              )}

              {/* RIGHT col — 있으면 더 정확한 것 */}
              <div>
                <p style={{ fontFamily: SANS, fontSize: 12, fontWeight: 600, color: INK.ink45, margin: '0 0 4px' }}>있으면 더 정확해요</p>
                <p style={{ fontFamily: SERIF, fontSize: 16, fontWeight: 600, color: INK.ink70, marginBottom: isMobile ? 20 : 24 }}>태어난 곳 · 이름</p>

                {/* 태어난 곳 — 대부분 서울 근처라 접어 두고, 바꿀 때만 고른다 */}
                <div>
                  <label htmlFor="sj-city" style={labelStyle}>
                    태어난 곳{' '}
                    <span style={{ fontFamily: SANS, fontSize: 12, color: INK.ink45 }}>시간을 지역 경도에 맞춰 보정해요</span>
                  </label>
                  {!cityOpen && form.city === '서울' ? (
                    <div style={{
                      ...inputBase, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                      gap: 12, padding: '6px 6px 6px 16px', minHeight: 50,
                    }}>
                      <span>서울</span>
                      <button
                        type="button" onClick={() => setCityOpen(true)}
                        aria-label="태어난 곳 바꾸기"
                        style={{
                          minHeight: 38, minWidth: 64, padding: '0 14px', borderRadius: 7, cursor: 'pointer',
                          border: `1px solid ${INK.cardLine}`, background: 'transparent',
                          color: INK.ink70, fontFamily: SANS, fontSize: 14,
                        }}
                      >
                        바꾸기
                      </button>
                    </div>
                  ) : (
                    <select
                      id="sj-city" autoFocus={cityOpen}
                      value={form.city} onChange={e => set('city', e.target.value)}
                      style={{ ...inputBase, appearance: 'none', WebkitAppearance: 'none' }}
                    >
                      <option value="" style={{ background: 'var(--sj-bg-raise)' }}>도시 선택</option>
                      {DOMESTIC_CITIES.map(c => (
                        <option key={c.label} value={c.label} style={{ background: 'var(--sj-bg-raise)' }}>{c.label}</option>
                      ))}
                      <option value="__overseas__" disabled style={{ background: 'var(--sj-bg-raise)' }}>── 해외 ──</option>
                      {OVERSEAS_CITIES.map(c => (
                        <option key={c.label} value={c.label} style={{ background: 'var(--sj-bg-raise)' }}>{c.label}</option>
                      ))}
                      <option value="__custom__" style={{ background: 'var(--sj-bg-raise)' }}>직접 입력 (경도)</option>
                    </select>
                  )}
                  {form.city === '__custom__' && (
                    <input
                      type="number" placeholder="경도 (예: 127.0 = 서울, -118.2 = LA)"
                      value={form.customLon} onChange={e => set('customLon', e.target.value)}
                      step="0.1" min="-180" max="180"
                      style={{ ...inputBase, marginTop: 10 }}
                    />
                  )}
                </div>
                {/* 이름 */}
                <div style={{ marginTop: fieldGap }}>
                  <label style={labelStyle}>
                    이름{' '}
                    <span style={{ fontFamily: SANS, fontSize: 12, color: INK.ink45 }}>선택 · 결과 카드에 표시</span>
                  </label>
                  <input
                    type="text" placeholder="홍길동" maxLength={20} value={form.name}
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
              marginTop: isMobile ? 22 : 28,
              border: `1px solid ${INK.cardLine}`, borderRadius: 12,
              background: INK.card, padding: showAdvanced ? '14px 18px 16px' : '0',
            }}>
              <button type="button" onClick={() => setShowAdvanced(v => !v)} aria-expanded={showAdvanced}
                style={{
                  width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  gap: 12, background: 'transparent', border: 'none', cursor: 'pointer',
                  padding: showAdvanced ? '0 0 14px' : '14px 18px', color: INK.ink70,
                  fontFamily: SANS, fontSize: 14, textAlign: 'left',
                }}>
                <span>고급 설정 <span style={{ color: INK.ink28, fontSize: 12.5 }}>· 몰라도 돼요</span></span>
                <span aria-hidden style={{ color: INK.ink45, fontSize: 12, transform: showAdvanced ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }}>▼</span>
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
                      width: 36, height: 20, borderRadius: 10,
                      background: form.dayBoundaryRule === 'zi_hour' ? 'rgb(var(--sj-ink-rgb) / 0.3)' : 'rgb(var(--sj-ink-rgb) / 0.1)',
                      transition: 'background 0.2s', position: 'relative',
                    }}>
                      <div style={{
                        position: 'absolute', top: 2, left: 2, width: 16, height: 16,
                        borderRadius: '50%', background: '#fff',
                        transition: 'transform 0.2s',
                        transform: form.dayBoundaryRule === 'zi_hour' ? 'translateX(16px)' : 'translateX(0)',
                      }} />
                    </div>
                  </label>
                  <span style={{ fontFamily: SERIF, fontSize: 14, color: INK.ink70, flex: 1 }}>
                    자시(子時) 전체를 다음날 일주로
                  </span>
                  <button type="button"
                    onClick={() => setExpandedInfo(v => v === 'zi_hour' ? null : 'zi_hour')}
                    style={{
                      color: INK.ink28, fontSize: 11, border: `1px solid ${INK.cardLine}`,
                      borderRadius: '50%', width: 20, height: 20, display: 'flex',
                      alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                      background: 'transparent', cursor: 'pointer', fontFamily: MONO,
                    }}>
                    ?
                  </button>
                </div>
                {expandedInfo === 'zi_hour' && (
                  <div style={{ marginTop: 10, marginLeft: 48, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <p style={{ fontFamily: SERIF, fontSize: 12, color: INK.ink45, lineHeight: 1.7, margin: 0 }}>사주에서 하루가 언제 바뀌는지에 대한 두 가지 관법이 있어요.</p>
                    <p style={{ fontFamily: SERIF, fontSize: 12, color: INK.ink45, lineHeight: 1.7, margin: 0 }}><span style={{ color: INK.ink70 }}>기본 (지역시 자정 기준)</span> — 출생지 경도로 보정한 시각이 자정을 넘는 순간 날짜가 바뀌어요.</p>
                    <p style={{ fontFamily: SERIF, fontSize: 12, color: INK.ink45, lineHeight: 1.7, margin: 0 }}><span style={{ color: INK.ink70 }}>이 옵션 ON (자시설)</span> — 자시(보정한 시각 23:00~01:00) 전체를 다음 날로 계산해요.</p>
                    <p style={{ fontFamily: SERIF, fontSize: 12, color: INK.ink28, lineHeight: 1.7, margin: 0 }}>모르겠으면 그냥 꺼두세요. 자정 전후 출생이 아니면 결과가 같아요.</p>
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
                      width: 36, height: 20, borderRadius: 10,
                      background: form.applyHapHwa ? 'rgb(var(--sj-ink-rgb) / 0.3)' : 'rgb(var(--sj-ink-rgb) / 0.1)',
                      transition: 'background 0.2s', position: 'relative',
                    }}>
                      <div style={{
                        position: 'absolute', top: 2, left: 2, width: 16, height: 16,
                        borderRadius: '50%', background: '#fff',
                        transition: 'transform 0.2s',
                        transform: form.applyHapHwa ? 'translateX(16px)' : 'translateX(0)',
                      }} />
                    </div>
                  </label>
                  <span style={{ fontFamily: SERIF, fontSize: 14, color: INK.ink70, flex: 1 }}>
                    합(合)에 따른 오행 변화 반영
                  </span>
                  <button type="button"
                    onClick={() => setExpandedInfo(v => v === 'hapHwa' ? null : 'hapHwa')}
                    style={{
                      color: INK.ink28, fontSize: 11, border: `1px solid ${INK.cardLine}`,
                      borderRadius: '50%', width: 20, height: 20, display: 'flex',
                      alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                      background: 'transparent', cursor: 'pointer', fontFamily: MONO,
                    }}>
                    ?
                  </button>
                </div>
                {expandedInfo === 'hapHwa' && (
                  <div style={{ marginTop: 10, marginLeft: 48, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <p style={{ fontFamily: SERIF, fontSize: 12, color: INK.ink45, lineHeight: 1.7, margin: 0 }}>사주 여덟 글자가 서로 만나 오행이 바뀌는 현상을 강도 계산에 반영해요.</p>
                    <p style={{ fontFamily: SERIF, fontSize: 12, color: INK.ink45, lineHeight: 1.7, margin: 0 }}><span style={{ color: INK.ink70 }}>천간합화</span> — 갑(甲)·기(己)가 만나면 둘 다 흙(土)으로, 을(乙)·경(庚)은 쇠(金)로 바뀌는 식이에요.</p>
                    <p style={{ fontFamily: SERIF, fontSize: 12, color: INK.ink45, lineHeight: 1.7, margin: 0 }}><span style={{ color: INK.ink70 }}>지지합</span> — 子·丑(土), 寅·亥(木) 같은 짝이 나란히 있으면 합쳐진 오행의 힘이 강해져요.</p>
                    <p style={{ fontFamily: SERIF, fontSize: 12, color: INK.ink28, lineHeight: 1.7, margin: 0 }}>학파마다 적용 방식이 달라 정답은 없고, 비교해보고 더 잘 맞는 쪽을 쓰세요.</p>
                  </div>
                )}
              </div>
              </>)}
            </div>

            {/* 고민/질문 */}
            <div style={{ marginTop: isMobile ? 22 : 28 }}>
              <label style={labelStyle}>
                지금 가장 궁금한 것{' '}
                <span style={{ fontFamily: MONO, fontSize: 11, letterSpacing: 1, color: INK.ink28 }}>선택</span>
              </label>
              <textarea
                placeholder={
                  selectedType === 'today' ? '오늘 중요한 일정이 있어 / 오늘 기분이 왜 이럴까?' :
                  selectedType === 'love'  ? '지금 만나는 사람이랑 잘 맞는지 궁금해 / 내가 왜 항상 이런 사람만 만날까?' :
                  '올해 이직해도 될까? / 내가 잘 할 수 있는 일이 뭔지 모르겠어'
                }
                value={form.concern}
                onChange={e => set('concern', e.target.value)}
                maxLength={200} rows={3}
                style={{ ...inputBase, resize: 'none', padding: '14px 16px' }}
              />
              <p style={{ fontFamily: MONO, fontSize: 11, color: INK.ink28, textAlign: 'right', marginTop: 6 }}>
                {form.concern.length}/200
              </p>
            </div>

            {/* Bottom hairline */}
            <div style={{
              height: 1, background: INK.hair,
              margin: `${isMobile ? 26 : 34}px 0 0`,
            }} />

            {/* Error */}
            {error && (
              <p role="alert" style={{ fontFamily: SANS, fontSize: 14, color: '#c0453a', marginTop: 16 }}>
                {error}
              </p>
            )}

            {/* Submit */}
            <button
              type="submit" disabled={loading}
              style={{
                width: '100%', padding: isMobile ? '15px' : '17px',
                borderRadius: 10, marginTop: 16,
                background: INK.gold, color: 'var(--sj-on-gold)',
                fontFamily: SERIF, fontWeight: 700,
                fontSize: isMobile ? 16 : 17, letterSpacing: 1,
                border: 'none', cursor: loading ? 'not-allowed' : 'pointer',
                opacity: loading ? 0.6 : 1,
                transition: 'opacity 0.15s',
              }}
            >
              {loading ? '읽는 중...' : (
                TYPE_META[selectedType]
                  ? `${TYPE_META[selectedType].title} 보기`
                  : '사주 보기'
              )}
            </button>
            <p style={{ fontFamily: SANS, fontSize: 12.5, lineHeight: 1.6, color: INK.ink45, textAlign: 'center', margin: '10px 0 0', wordBreak: 'keep-all' }}>
              다음에 바로 볼 수 있게 생일은 이 기기에만 기억해요. 고민 내용은 남기지 않아요.
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}

/** 시진(두 시간 단위) — 한국 시계 기준 창과 가운데 시각. 자시는 밤·새벽으로 나눠 날짜가 헷갈리지 않게 */
const SIJIN: { name: string; range: string; h: string; m: string }[] = [
  { name: '자시', range: '밤 11:30~12시', h: '23', m: '45' },
  { name: '자시', range: '자정~새벽 1:30', h: '0', m: '45' },
  { name: '축시', range: '1:30~3:30', h: '2', m: '30' },
  { name: '인시', range: '3:30~5:30', h: '4', m: '30' },
  { name: '묘시', range: '5:30~7:30', h: '6', m: '30' },
  { name: '진시', range: '7:30~9:30', h: '8', m: '30' },
  { name: '사시', range: '9:30~11:30', h: '10', m: '30' },
  { name: '오시', range: '11:30~13:30', h: '12', m: '30' },
  { name: '미시', range: '13:30~15:30', h: '14', m: '30' },
  { name: '신시', range: '15:30~17:30', h: '16', m: '30' },
  { name: '유시', range: '17:30~19:30', h: '18', m: '30' },
  { name: '술시', range: '19:30~21:30', h: '20', m: '30' },
  { name: '해시', range: '21:30~23:30', h: '22', m: '30' },
];

function SijinPicker({ hour, minute, unknown, onPick }: { hour: string; minute: string; unknown: boolean; onPick: (h: string, m: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ marginTop: 8 }}>
      <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open}
        style={{ fontFamily: SANS, fontSize: 13, color: INK.gold, background: 'transparent', border: 'none',
          padding: '6px 0', minHeight: 32, cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 3 }}>
        {open ? '시간대 닫기' : '정확한 시각은 몰라요 · 시간대로 고르기'}
      </button>
      {open && (
        <div role="group" aria-label="태어난 시간대" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(118px, 1fr))', gap: 6, marginTop: 6 }}>
          {SIJIN.map(z => {
            const on = !unknown && hour === z.h && minute === z.m;
            return (
              <button key={z.range} type="button" aria-pressed={on} onClick={() => onPick(z.h, z.m)}
                style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 2, minHeight: 44,
                  padding: '7px 10px', borderRadius: 8, cursor: 'pointer', textAlign: 'left',
                  border: `1px solid ${on ? INK.gold : INK.cardLine}`, background: on ? 'rgb(var(--sj-gold-rgb) / 0.10)' : INK.card }}>
                <span style={{ fontFamily: SERIF, fontSize: 14, fontWeight: 600, color: INK.ink }}>{z.name}</span>
                <span style={{ fontFamily: SANS, fontSize: 12, color: INK.ink45 }}>{z.range}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
