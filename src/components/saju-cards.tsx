"use client";

import { SajuWelcomeBack } from "./saju-welcome-back";
import { useState, useEffect } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { SajuHistory } from "@/components/saju-history";
import { SajuFreeTools } from "@/components/saju-free-tools";
import type { CreditsResponse } from "@/app/api/saju/credits/route";
import { INK, mix } from "@/lib/saju-ink";
import { SajuArt, type SajuArtKind } from "@/components/saju-visual";
import { track } from "@/lib/analytics";

// ── Design tokens ──
const SERIF   = 'var(--font-noto-serif-kr), serif';
const MONO    = 'var(--font-ibm-plex-mono), monospace';
const DISPLAY = '"Shilla", var(--font-noto-serif-kr), serif';

// ── Responsive hook ──
function useBp(bp: number) {
  const [m, setM] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(`(max-width:${bp - 1}px)`);
    const h = () => setM(mq.matches);
    h();
    mq.addEventListener('change', h);
    return () => mq.removeEventListener('change', h);
  }, [bp]);
  return m;
}

// 그림 위 글자·틀 — 그림이 늘 남색 비단이라 테마와 상관없이 같은 색을 쓴다
const CREAM = '#f3ead6';
const CREAM_DIM = 'rgba(243, 234, 214, 0.8)';
const GOLD = '#d8b46a';
const FRAME = 'rgba(216, 180, 106, 0.42)';
const FRAME_INNER = 'rgba(216, 180, 106, 0.22)';
// 모바일 정사각에 가까운 카드에서 주제가 잘리지 않게 고른 초점
const FOCUS_SMALL: Record<string, string> = {
  today: '50% 70%', love: '52% 72%', career: '40% 60%', compat: '50% 75%',
};

// ── SAJU_TYPES ──
const SAJU_TYPES = [
  { id: 'full',   href: '/saju/full',   seal: '命', ko: '종합 사주',   tagline: '성격·연애·직업부터 올해 운세까지 한 번에 볼 수 있어요.', featured: true },
  { id: 'today',  href: '/saju/today',  seal: '日', ko: '오늘의 사주', tagline: '오늘 날의 기운(일진)이 내 사주와 만나 하루가 어떻게 흐를지 알려 줘요.' },
  { id: 'love',   href: '/saju/love',   seal: '緣', ko: '연애운',      tagline: '내 연애 패턴과 잘 맞는 상대 유형을 알려 줘요.' },
  { id: 'career', href: '/saju/career', seal: '財', ko: '직업·재물운', tagline: '어울리는 일의 방향과 돈이 모이는 방식을 알려 줘요.' },
  { id: 'compat', href: '/saju/compat', seal: '合', ko: '궁합',        tagline: '두 사람이 끌리는 이유와 부딪히는 이유가 나와요.' },
];

// ── CreditCoin — 있음/없음이 한눈에 갈리는 아이콘 ──
// 6px 점으로는 "1개 있음" 과 "다 씀" 이 구분되지 않았다. 찬 동전 / 빈 테두리로 바꾼다.
function CreditCoin({ filled }: { filled: boolean }) {
  return (
    <span aria-hidden style={{
      width: 15, height: 15, borderRadius: '50%', flexShrink: 0,
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      border: `1.5px solid ${filled ? INK.gold : INK.ink28}`,
      background: filled ? INK.gold : 'transparent',
      boxShadow: filled ? `0 0 0 3px ${mix(INK.gold, 0x22)}` : 'none',
      transition: 'background-color .15s, border-color .15s',
    }}>
      {/* 찼을 때만 가운데 각인 — 멀리서도 채워짐이 보인다 */}
      {filled && <span style={{ width: 5, height: 5, borderRadius: '50%', background: 'var(--sj-bg-raise)' }} />}
    </span>
  );
}

// ── CreditBadge — 지금 몇 편 볼 수 있는지 ──
// 정책 v4: 통화는 크레딧 하나. 자정에 1까지 채워진다. N/1 로만 읽힌다.
function CreditBadge({ loggedIn, credits, align = 'right' }: {
  loggedIn: boolean | null;
  credits: CreditsResponse | null;
  /** 배지가 좌/우 어디에 붙어 있는지 — 툴팁이 화면 밖으로 나가지 않게 한다 */
  align?: 'left' | 'right';
}) {
  const [tip, setTip] = useState(false);
  const base: React.CSSProperties = {
    display: 'inline-flex', alignItems: 'center', gap: 9,
    border: `1px solid ${INK.cardLine}`, borderRadius: 999,
    padding: '7px 15px', background: INK.card,
    fontFamily: MONO, fontSize: 11, letterSpacing: 0.4, color: INK.ink70,
  };
  // 무료 모드에서는 "남은 수량" 처럼 읽히는 것을 아무것도 보여주지 않는다 — 조용한 안내 한 줄만.
  const note: React.CSSProperties = {
    fontFamily: SERIF, fontSize: 14, lineHeight: 1.5, color: INK.ink70, margin: 0,
  };
  if (loggedIn === null) return <p style={{ ...note, opacity: 0 }} aria-hidden>·</p>;
  if (!loggedIn) return <p style={note}>타고난 여덟 글자(원국)는 로그인 없이 볼 수 있고, 풀이는 로그인하면 무료예요.</p>;
  if (!credits) return <p style={{ ...note, opacity: 0 }} aria-hidden>·</p>;
  if (credits.free) {
    return (
      <p style={note}>
        모든 풀이가 무료예요.
      </p>
    );
  }
  if (credits.admin) {
    return (
      <div style={{ ...base, borderColor: `${mix(INK.gold, 0x55)}`, color: INK.ink }}>
        <CreditCoin filled />
        <span>관리자</span>
        <span style={{ fontSize: 13, letterSpacing: 0, color: INK.gold }}><b style={{ fontWeight: 700 }}>∞</b></span>
      </div>
    );
  }

  const n = credits.balance;
  const has = n > 0;
  const tipText = has
    ? `풀이 한 편에 크레딧 1개를 써요.\n자정마다 ${credits.dailyCap}개까지 저절로 채워져요.`
    : `자정에 ${credits.dailyCap}개가 채워져요.\n궁합 초대나 공유로 더 모을 수 있어요.`;

  return (
    <div style={{ position: 'relative' }}
      onMouseEnter={() => setTip(true)} onMouseLeave={() => setTip(false)}>
      <button type="button"
        onClick={() => setTip(v => !v)}
        aria-label={`크레딧 ${n}개 (자정마다 ${credits.dailyCap}개까지 충전)`}
        style={{
          ...base, cursor: 'help',
          borderColor: has ? `${mix(INK.gold, 0x55)}` : INK.cardLine,
          color: has ? INK.ink : INK.ink45,
        }}>
        <CreditCoin filled={has} />
        <span>크레딧</span>
        <span style={{ fontSize: 13, letterSpacing: 0, color: has ? INK.gold : INK.ink45 }}>
          <b style={{ fontWeight: 700 }}>{n}</b>
          <span style={{ opacity: 0.5 }}>/{credits.dailyCap}</span>
        </span>
      </button>
      {tip && (
        <div role="tooltip" style={{
          position: 'absolute', top: 'calc(100% + 8px)', zIndex: 20,
          ...(align === 'left' ? { left: 0 } : { right: 0 }),
          width: 230, maxWidth: '78vw', padding: '10px 12px', borderRadius: 8,
          border: `1px solid ${INK.cardLine}`, background: 'rgb(var(--sj-bg-rgb) / 0.98)',
          boxShadow: '0 12px 34px rgba(0,0,0,0.55)',
          fontFamily: SERIF, fontSize: 12, lineHeight: 1.6, color: INK.ink70,
          whiteSpace: 'pre-line', textAlign: 'left',
        }}>
          {tipText}
        </div>
      )}
    </div>
  );
}

/**
 * 사주 첫 화면 — 하나의 폭(1080) 안에서 위에서 아래로:
 * 제목·안내 → 종합 사주(첫 클릭) → 나머지 풀이 넷 → 최근 본 풀이(있을 때만) | 로그인 없이 바로 → 자주 묻는 질문(접힘).
 * children 은 서버가 그리는 아래쪽 안내(자주 묻는 질문)다 — 같은 폭 안에 둔다.
 */
export function SajuCards({ children, variant = 'page' }: {
  children?: React.ReactNode;
  /**
   * home — 사이트 첫 화면(/) 맨 위에 얹을 때 (2026-12-22 사용자 요청: 사주가 먼저).
   * 높이를 화면 가득 잡지 않고, 제목은 첫 화면 h1 로, 누른 칸은 saju_home_click 으로 센다.
   */
  variant?: 'page' | 'home';
}) {
  const home = variant === 'home';
  const isMobile = useBp(940);
  const isSmall = useBp(760);
  const [isLoggedIn, setIsLoggedIn] = useState<boolean | null>(null);
  const [credits, setCredits] = useState<CreditsResponse | null>(null);
  const [hasHistory, setHasHistory] = useState(false);

  // auth 상태 + 크레딧 배지
  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data: { user } }) => {
      setIsLoggedIn(!!user);
      if (user) {
        fetch('/api/saju/credits').then(r => r.ok ? r.json() : null).then((d: CreditsResponse | null) => { if (d) setCredits(d); }).catch(() => {});
      }
    });
  }, []);

  // 비로그인도 바로 폼으로 (P1-1). 로그인은 AI 풀이 단계에서. 카드는 <Link> 다.

  return (
    <div style={{
      background: INK.bg,
      minHeight: home ? undefined : '100dvh',
      display: 'flex',
      flexDirection: 'column',
      color: INK.ink,
      fontFamily: SERIF,
    }}>
      <div style={{
        width: '100%',
        maxWidth: 1080,
        margin: '0 auto',
        boxSizing: 'border-box',
        padding: home
          ? (isMobile ? '84px 20px 40px' : '112px 40px 56px')
          : (isMobile ? '64px 20px 56px' : '96px 40px 80px'),
      }}>

        {/* HERO — 제목 · 무료 안내. 수량·진행도 표시는 두지 않는다 */}
        <div style={{ marginBottom: isSmall ? 36 : 48 }}>
          <h1 style={{
            fontFamily: DISPLAY,
            fontSize: isSmall ? '48px' : '72px',
            color: INK.ink,
            letterSpacing: 2,
            margin: 0,
            fontWeight: 400,
            lineHeight: 1.05,
          }}>
            사주팔자
          </h1>
          <div style={{ marginTop: 14 }}>
            <CreditBadge loggedIn={isLoggedIn} credits={credits} align="left" />
          </div>
        </div>

        {/* 이 기기에 생일을 기억해 둔 사람 — 오늘의 사주로 바로 (처음 온 사람에겐 안 보인다) */}
        <SajuWelcomeBack />

        {/* 풀이 종류 — 그림이 주인공. 액자처럼 그림을 카드 가득 채우고 글은 그림 위에 얹는다 */}
        <section aria-labelledby="saju-types">
          {/* 제목 줄을 따로 두면 카드 위에 선 하나가 더 생겨 시선이 갈린다 — 화면 읽기 프로그램용으로만 */}
          <h2 id="saju-types" className="sr-only">풀이 종류</h2>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: isSmall ? 10 : 18,
          }}>
            {SAJU_TYPES.map(t => {
              const featured = !!t.featured;
              // 추천 카드: 데스크톱은 글을 오른쪽(별·구름 쪽)에, 소나무·학은 왼쪽에 그대로 둔다
              const textRight = featured && !isSmall;
              // 모바일 작은 카드는 글이 그림을 가리지 않게 그림 아래에 둔다
              const stacked = !featured && isSmall;
              return (
                // <a href> 라야 검색엔진이 기능별 페이지(/saju/full …)로 따라간다
                <Link
                  key={t.id}
                  href={t.href}
                  onClick={home ? () => track('saju_home_click', { to: t.id }) : undefined}
                  className="sj-type-card"
                  style={{
                    gridColumn: featured ? '1 / -1' : undefined,
                    position: 'relative',
                    display: 'block',
                    overflow: 'hidden',
                    borderRadius: isSmall ? 12 : 14,
                    aspectRatio: featured ? (isSmall ? '4 / 3.4' : '21 / 9') : (isSmall ? undefined : '3 / 2'),
                    background: '#121522',
                    border: `1px solid ${FRAME}`,
                    color: CREAM,
                    textDecoration: 'none',
                    minWidth: 0,
                    isolation: 'isolate',
                    zIndex: 0,
                  }}
                >
                  {/* 그림 — 넓은 카드는 카드 전체, 모바일 작은 카드는 위쪽에만 두고 글은 그 아래 */}
                  <span style={{
                    display: 'block', zIndex: 0,
                    ...(stacked
                      ? { position: 'relative', aspectRatio: '4 / 3' }
                      : { position: 'absolute', inset: 0 }),
                  }}>
                    <SajuArt
                      kind={t.id as SajuArtKind}
                      eager={featured}
                      sizes={featured ? '(max-width: 760px) 100vw, 1000px' : '(max-width: 760px) 50vw, 500px'}
                      position={featured ? (isSmall ? '30% 50%' : '50% 55%') : (isSmall ? FOCUS_SMALL[t.id] : '50% 70%')}
                      style={{ position: 'absolute', inset: 0 }}
                    />
                    {/* 글자가 읽히게 그림 한쪽만 어둡게 (모바일 작은 카드는 아래 글 칸으로 스며들게) */}
                    <span aria-hidden style={{
                      position: 'absolute', inset: 0, pointerEvents: 'none',
                      /* saju-ui: 그림 — 사진 위 글자가 읽히게 덮는 그림자 */
                      background: textRight
                        ? 'linear-gradient(to left, rgba(9,11,20,0.9) 0%, rgba(9,11,20,0.72) 30%, rgba(9,11,20,0) 58%)'
                        : stacked
                          ? 'linear-gradient(to top, #121522 0%, rgba(18,21,34,0) 28%)'
                          : 'linear-gradient(to top, rgba(9,11,20,0.92) 0%, rgba(9,11,20,0.7) 30%, rgba(9,11,20,0) 62%)',
                    }} />
                  </span>
                  {/* 표구 안쪽 금선 */}
                  <span aria-hidden style={{
                    position: 'absolute', inset: isSmall ? 6 : 9, pointerEvents: 'none',
                    border: `1px solid ${FRAME_INNER}`, borderRadius: isSmall ? 8 : 10,
                  }} />
                  <div style={{
                    position: stacked ? 'relative' : 'absolute', zIndex: 1,
                    ...(stacked ? { padding: '2px 13px 15px' } : textRight
                      ? { top: 0, bottom: 0, right: 0, width: '42%', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '0 44px 0 12px' }
                      : { left: 0, right: 0, bottom: 0, padding: featured ? '0 20px 22px' : '0 22px 22px' }),
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{
                        fontFamily: SERIF,
                        fontSize: featured ? (isSmall ? 24 : 32) : (isSmall ? 17 : 22),
                        fontWeight: 600, lineHeight: 1.25, color: CREAM,
                        textShadow: '0 1px 12px rgba(0,0,0,0.6)',
                      }}>
                        {t.ko}
                      </span>
                      {featured && (
                        <span style={{
                          fontFamily: SERIF, fontSize: 12, fontWeight: 600, lineHeight: 1,
                          color: GOLD, border: `1px solid ${FRAME}`, background: 'rgba(9,11,20,0.45)',
                          borderRadius: 999, padding: '4px 8px',
                        }}>
                          추천
                        </span>
                      )}
                    </div>
                    <p style={{
                      fontFamily: SERIF,
                      fontSize: featured ? (isSmall ? 14.5 : 17) : (isSmall ? 12.5 : 15),
                      lineHeight: 1.5, color: CREAM_DIM,
                      margin: isSmall ? '3px 0 0' : '6px 0 0', wordBreak: 'keep-all',
                      textShadow: '0 1px 10px rgba(0,0,0,0.6)',
                    }}>
                      {t.tagline}
                    </p>
                    {featured && (
                      <span style={{
                        display: 'inline-flex', alignSelf: 'flex-start', alignItems: 'center', gap: 6,
                        marginTop: isSmall ? 12 : 20,
                        fontFamily: 'var(--font-sans, sans-serif)', fontSize: 14, fontWeight: 600,
                        color: '#1a1408', background: GOLD, borderRadius: 999,
                        padding: isSmall ? '8px 14px' : '10px 18px',
                      }}>
                        내 여덟 글자 보기 →
                      </span>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* 왼쪽 최근 본 풀이(본 풀이가 있을 때만) · 오른쪽 로그인 없이 바로 쓰는 도구.
            본 풀이가 없으면 도구가 폭 전체를 두 줄로 쓴다. 모바일은 위아래로 쌓는다 */}
        <div style={{
          marginTop: isSmall ? 40 : 56,
          display: 'grid',
          gridTemplateColumns: isSmall || !hasHistory ? 'minmax(0, 1fr)' : 'minmax(0, 1fr) minmax(0, 1.15fr)',
          gap: isSmall ? 36 : 40,
          alignItems: 'start',
        }}>
          <div style={{ display: hasHistory ? 'block' : 'none', minWidth: 0 }}>
            <SajuHistory variant="standalone" heading onlyWithItems maxItems={5} onHasItems={setHasHistory} />
          </div>
          <SajuFreeTools columns={!isSmall && !hasHistory ? 2 : 1} small={isSmall} />
        </div>

        {children && <div style={{ marginTop: isSmall ? 48 : 72 }}>{children}</div>}
      </div>

    </div>
  );
}
