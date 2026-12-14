"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { SajuHistory } from "@/components/saju-history";
import type { CreditsResponse } from "@/app/api/saju/credits/route";

// ── Design tokens ──
const INK = {
  bg:       '#0c0907',
  bgRaise:  '#14100c',
  card:     'rgba(232,223,200,0.035)',
  cardLine: 'rgba(232,223,200,0.10)',
  hair:     'rgba(232,223,200,0.085)',
  ink:      'rgba(232,223,200,0.94)',
  ink70:    'rgba(232,223,200,0.66)',
  ink45:    'rgba(232,223,200,0.42)',
  ink28:    'rgba(232,223,200,0.26)',
  gold:     '#c2a35b',
};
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

// ── SAJU_TYPES ──
const SAJU_TYPES = [
  { id: 'full',   href: '/saju/full',   seal: '命', ko: '종합 사주',   tagline: '성격·연애·직업부터 올해 운세까지 한 번에.', featured: true },
  { id: 'today',  href: '/saju/today',  seal: '日', ko: '오늘의 사주', tagline: '오늘 일진으로 보는 하루의 흐름.' },
  { id: 'love',   href: '/saju/love',   seal: '緣', ko: '연애운',      tagline: '내 연애 패턴과 잘 맞는 상대 유형.' },
  { id: 'career', href: '/saju/career', seal: '財', ko: '직업·재물운', tagline: '어울리는 일의 방향과 돈이 모이는 방식.' },
  { id: 'compat', href: '/saju/compat', seal: '合', ko: '궁합',        tagline: '두 사람이 끌리는 이유와 부딪히는 이유.' },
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
      boxShadow: filled ? `0 0 0 3px ${INK.gold}22` : 'none',
      transition: 'background-color .15s, border-color .15s',
    }}>
      {/* 찼을 때만 가운데 각인 — 멀리서도 채워짐이 보인다 */}
      {filled && <span style={{ width: 5, height: 5, borderRadius: '50%', background: '#1a140c' }} />}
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
    fontFamily: SERIF, fontSize: 13.5, lineHeight: 1.5, color: INK.ink70, margin: 0,
  };
  if (loggedIn === null) return <p style={{ ...note, opacity: 0 }} aria-hidden>·</p>;
  if (!loggedIn) return <p style={note}>원국은 로그인 없이 · 풀이는 로그인 후 무료</p>;
  if (!credits) return <p style={{ ...note, opacity: 0 }} aria-hidden>·</p>;
  if (credits.free) {
    return (
      <p style={note}>
        모든 풀이 무료
        {credits.admin && <span style={{ color: INK.ink45 }}> · 관리자 계정</span>}
      </p>
    );
  }
  if (credits.admin) {
    return (
      <div style={{ ...base, borderColor: `${INK.gold}55`, color: INK.ink }}>
        <CreditCoin filled />
        <span>관리자</span>
        <span style={{ fontSize: 13, letterSpacing: 0, color: INK.gold }}><b style={{ fontWeight: 700 }}>∞</b></span>
      </div>
    );
  }

  const n = credits.balance;
  const has = n > 0;
  const tipText = has
    ? `풀이 한 편에 크레딧 1개를 씁니다.\n자정마다 ${credits.dailyCap}개까지 자동으로 채워집니다.`
    : `자정에 ${credits.dailyCap}개가 채워집니다.\n궁합 초대·공유로 더 모을 수 있습니다.`;

  return (
    <div style={{ position: 'relative' }}
      onMouseEnter={() => setTip(true)} onMouseLeave={() => setTip(false)}>
      <button type="button"
        onClick={() => setTip(v => !v)}
        aria-label={`크레딧 ${n}개 (자정마다 ${credits.dailyCap}개까지 충전)`}
        style={{
          ...base, cursor: 'help',
          borderColor: has ? `${INK.gold}55` : INK.cardLine,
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
          border: `1px solid ${INK.cardLine}`, background: 'rgba(12,9,7,0.98)',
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

// ── Seal — 한자는 장식이다. 라벨보다 튀지 않게 작고 옅게 ──
function Seal({ ch, size = 36, featured = false }: { ch: string; size?: number; featured?: boolean }) {
  const color = featured ? INK.gold : INK.ink45;
  return (
    <span aria-hidden style={{
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      width: size, height: size, borderRadius: 8,
      border: `1px solid ${featured ? `${INK.gold}40` : INK.hair}`,
      background: featured ? 'rgba(194,163,91,0.06)' : 'transparent',
      color, opacity: featured ? 0.9 : 0.75,
      fontFamily: SERIF, fontSize: Math.round(size * 0.46), fontWeight: 500,
      flexShrink: 0,
    }}>
      {ch}
    </span>
  );
}

// ── SectionHead ──
function SectionHead({ children }: { children: React.ReactNode }) {
  return (
    <h2 style={{
      display: 'flex', alignItems: 'center', minHeight: 44, boxSizing: 'border-box',
      fontFamily: SERIF, fontSize: 16, fontWeight: 600, color: INK.ink70,
      margin: 0, padding: '0 4px 4px', borderBottom: `1px solid ${INK.hair}`,
    }}>
      {children}
    </h2>
  );
}

export function SajuCards() {
  const isMobile = useBp(940);
  const isSmall = useBp(760);
  const [hovered, setHovered] = useState<string | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState<boolean | null>(null);
  const [credits, setCredits] = useState<CreditsResponse | null>(null);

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
  const readTypes = credits?.readTypes ?? [];

  return (
    <div style={{
      background: INK.bg,
      minHeight: '100dvh',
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
        padding: isMobile ? '64px 20px 56px' : '96px 40px 80px',
      }}>

        {/* HERO — 제목 · 한 줄 소개 · 무료 안내. 수량·진행도 표시는 두지 않는다 */}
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
          <p style={{
            fontFamily: SERIF,
            fontSize: isSmall ? 16 : 18,
            lineHeight: 1.6,
            color: INK.ink70,
            margin: '12px 0 10px',
          }}>
            나는 왜 이런가. 생년월일시로 풀어 봅니다.
          </p>
          <CreditBadge loggedIn={isLoggedIn} credits={credits} align="left" />
        </div>

        {/* MAIN GRID */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: isMobile ? '1fr' : 'minmax(0,1fr) 340px',
          gap: isMobile ? 44 : 56,
          alignItems: 'start',
        }}>

          {/* LEFT — 풀이 종류 */}
          <section aria-label="풀이 종류">
            <SectionHead>어떤 풀이를 볼까요</SectionHead>
            <div>
              {SAJU_TYPES.map(t => {
                const read = readTypes.includes(t.id as CreditsResponse['readTypes'][number]);
                return (
                  // <a href> 라야 검색엔진이 기능별 페이지(/saju/full …)로 따라간다. onClick div 는 링크로 안 읽힌다
                  <Link
                    key={t.id}
                    href={t.href}
                    onMouseEnter={() => setHovered(t.id)}
                    onMouseLeave={() => setHovered(null)}
                    style={{
                      minHeight: 76,
                      padding: isSmall ? '16px 4px' : '20px 8px',
                      borderBottom: `1px solid ${INK.hair}`,
                      display: 'flex',
                      alignItems: 'center',
                      gap: isSmall ? 14 : 18,
                      cursor: 'pointer',
                      color: 'inherit',
                      textDecoration: 'none',
                      background: hovered === t.id ? 'rgba(232,223,200,0.03)' : 'transparent',
                      transition: 'background 0.15s',
                    }}
                  >
                    <Seal ch={t.seal} size={isSmall ? 36 : 40} featured={t.featured} />

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span style={{
                          fontFamily: SERIF,
                          fontSize: isSmall ? 18 : 20,
                          fontWeight: 600,
                          lineHeight: 1.35,
                          color: INK.ink,
                        }}>
                          {t.ko}
                        </span>
                        {t.featured && (
                          <span style={{
                            fontFamily: SERIF, fontSize: 11.5, fontWeight: 600, lineHeight: 1,
                            color: INK.gold, background: 'rgba(194,163,91,0.12)',
                            borderRadius: 999, padding: '4px 8px',
                          }}>
                            추천
                          </span>
                        )}
                      </div>
                      <p style={{
                        fontFamily: SERIF,
                        fontSize: isSmall ? 14.5 : 15,
                        lineHeight: 1.55,
                        color: INK.ink70,
                        margin: '4px 0 0',
                        wordBreak: 'keep-all',
                      }}>
                        {t.tagline}
                      </p>
                      {/* 이미 본 풀이 — 수량이 아니라 "다시 열면 바로 보인다" 는 뜻 */}
                      {read && (
                        <p title="이미 본 풀이입니다 — 다시 열면 저장된 결과가 바로 보입니다"
                          style={{ fontFamily: SERIF, fontSize: 12.5, lineHeight: 1.4, color: INK.ink45, margin: '6px 0 0' }}>
                          ✓ 본 적 있는 풀이
                        </p>
                      )}
                    </div>

                    <svg aria-hidden width="18" height="18" viewBox="0 0 16 16" fill="none" style={{ flexShrink: 0 }}>
                      <path d="M6 3l5 5-5 5" stroke={INK.ink45} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </Link>
                );
              })}
            </div>

            {/* 모바일: 최근 본 풀이는 목록 아래 */}
            {isMobile && (
              <div style={{ marginTop: 44 }}>
                <SajuHistory variant="standalone" heading />
              </div>
            )}
          </section>

          {/* 데스크톱 사이드바 */}
          {!isMobile && (
            <aside style={{
              background: INK.card,
              border: `1px solid ${INK.cardLine}`,
              borderRadius: 14,
              padding: '18px 18px 10px',
            }}>
              <SajuHistory variant="sidebar" heading />
            </aside>
          )}
        </div>
      </div>

    </div>
  );
}
