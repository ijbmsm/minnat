"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { currentPath, loginHref } from "@/lib/login";
import type { SajuHistoryItem } from "@/app/api/saju/history/route";
import { INK } from "@/lib/saju-ink";
import { dedupeHistory } from "@/lib/saju-history-dedupe";

// ── Design tokens ──
const SANS = 'var(--font-sans), "Apple SD Gothic Neo", sans-serif';

// ── Element color map ──
const OH: Record<string, { color: string; soft: string }> = {
  목: { color: 'var(--sj-el-wood)', soft: 'color-mix(in srgb, var(--sj-el-wood) 16%, transparent)' },
  화: { color: 'var(--sj-el-fire)', soft: 'color-mix(in srgb, var(--sj-el-fire) 16%, transparent)'  },
  토: { color: 'var(--sj-el-earth)', soft: 'color-mix(in srgb, var(--sj-el-earth) 16%, transparent)'  },
  금: { color: 'var(--sj-el-metal)', soft: 'color-mix(in srgb, var(--sj-el-metal) 14%, transparent)' },
  수: { color: 'var(--sj-el-water)', soft: 'color-mix(in srgb, var(--sj-el-water) 16%, transparent)' },
};

const TYPE_LABEL: Record<string, string> = {
  full:   '종합',
  today:  '오늘',
  love:   '연애',
  career: '직업·재물',
  compat: '궁합',
};

type Status = 'loading' | 'unauthed' | 'empty' | 'loaded';

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1)   return '방금';
  if (m < 60)  return `${m}분 전`;
  const h = Math.floor(m / 60);
  if (h < 24)  return `${h}시간 전`;
  const d = Math.floor(h / 24);
  if (d < 30)  return `${d}일 전`;
  return new Date(iso).toLocaleDateString('ko-KR', { month: 'short', day: 'numeric' });
}

interface SajuHistoryProps {
  maxItems?: number;
  variant?: 'standalone' | 'sidebar';
  /** 마이페이지 — 삭제 버튼, 더 보기, 빈 상태 안내를 켠다 */
  manage?: boolean;
  /** "최근 본 풀이 · 모두 보기" 머리줄을 직접 그린다 (사주 홈) */
  heading?: boolean;
  /** 본 풀이가 있을 때만 그린다 — 로딩·비로그인·빈 상태에서는 아무것도 없다 (사주 홈) */
  onlyWithItems?: boolean;
  /** 넓은 화면에서 가로로 나란히 (사주 홈) — 세로 목록이 카드 폭의 절반만 차지하던 것 */
  strip?: boolean;
  /** 본 풀이가 있는지 부모에게 알린다 (사주 홈 배치를 바꾸려고) */
  onHasItems?: (has: boolean) => void;
}

/** 최근 본 풀이 머리줄 — "모두 보기" 는 마이페이지의 전체 목록으로 간다 */
function HistoryHeading({ showAll }: { showAll: boolean }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
      minHeight: 44, boxSizing: 'border-box', padding: '0 4px 4px', borderBottom: `1px solid ${INK.hair}` }}>
      <h2 style={{ fontFamily: SANS, fontSize: 16, fontWeight: 700, color: INK.ink, margin: 0 }}>
        최근 본 풀이
      </h2>
      {showAll && (
        <Link href="/mypage" style={{
          display: 'inline-flex', alignItems: 'center', minHeight: 44,
          padding: '0 2px 0 12px', fontFamily: SANS, fontSize: 14, color: INK.ink45, textDecoration: 'none',
        }}>
          모두 보기 ›
        </Link>
      )}
    </div>
  );
}

const PAGE = 20;

/** 760px 미만이면 세로 목록 */
function useNarrow() {
  const [n, setN] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(max-width:759px)');
    const h = () => setN(mq.matches);
    h();
    mq.addEventListener('change', h);
    return () => mq.removeEventListener('change', h);
  }, []);
  return n;
}

export function SajuHistory({ maxItems = 5, variant = 'standalone', manage = false, heading = false, onlyWithItems = false, strip = false, onHasItems }: SajuHistoryProps) {
  const isNarrow = useNarrow();
  const [status, setStatus] = useState<Status>('loading');
  const [items, setItems] = useState<SajuHistoryItem[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/saju/history?limit=${manage ? PAGE : Math.min(maxItems * 4, 100)}`)
      .then(r => {
        if (r.status === 401) { setStatus('unauthed'); onHasItems?.(false); return null; }
        return r.ok ? r.json() : null;
      })
      .then(d => {
        if (d === null) return;
        setItems(d?.items ?? []);
        setHasMore(Boolean(d?.hasMore));
        setStatus(d?.items?.length > 0 ? 'loaded' : 'empty');
        onHasItems?.(d?.items?.length > 0);
      })
      .catch(() => { setStatus('empty'); onHasItems?.(false); });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 알림 콜백이 바뀌어도 다시 불러올 필요는 없다
  }, [manage, maxItems]);

  const loadMore = useCallback(async () => {
    if (loadingMore) return;
    setLoadingMore(true);
    try {
      const r = await fetch(`/api/saju/history?limit=${PAGE}&offset=${items.length}`);
      const d = r.ok ? await r.json() : null;
      if (d?.items) {
        setItems(prev => [...prev, ...d.items.filter((n: SajuHistoryItem) => !prev.some(p => p.id === n.id))]);
        setHasMore(Boolean(d.hasMore));
      }
    } finally { setLoadingMore(false); }
  }, [items.length, loadingMore]);

  const remove = useCallback(async (item: SajuHistoryItem) => {
    const what = item.type === 'compat' ? '이 궁합 풀이와 상대방 출생 정보' : '이 풀이';
    if (!window.confirm(`${what}를 지울까요? 되돌릴 수 없어요.`)) return;
    setDeleting(item.id);
    try {
      const r = await fetch(`/api/saju/readings/${item.id}`, { method: 'DELETE' });
      if (r.ok) {
        setItems(prev => {
          const next = prev.filter(i => i.id !== item.id);
          if (next.length === 0) setStatus('empty');
          return next;
        });
      } else {
        window.alert('지우지 못했어요. 잠시 뒤 다시 해 주세요.');
      }
    } finally { setDeleting(null); }
  }, []);

  const isSidebar = variant === 'sidebar';

  // 머리줄을 직접 그릴 때는 바깥 여백을 부모가 정한다
  const outer: React.CSSProperties = heading || isSidebar ? {} : { marginTop: manage ? 0 : 40 };
  const head = (showAll: boolean) => heading ? <HistoryHeading showAll={showAll} /> : null;

  if (onlyWithItems && (status === 'loading' || status === 'unauthed' || status === 'empty')) return null;

  // ── 로딩 스켈레톤 ──
  if (status === 'loading') {
    const skRows = isSidebar ? 4 : 3;
    return (
      <div style={outer}>
        {head(false)}
        {Array.from({ length: skRows }).map((_, i) => (
          <div key={i} style={{
            display: 'flex', alignItems: 'center', gap: 12,
            padding: '14px 4px', minHeight: 68, boxSizing: 'border-box',
            borderTop: i === 0 ? 'none' : `1px solid ${INK.hair}`,
          }}>
            <div className="saju-skeleton" style={{ width: 8, height: 8, borderRadius: 999, flexShrink: 0 }} />
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="saju-skeleton" style={{ width: `${45 + i * 10}%`, height: 14, borderRadius: 4 }} />
              <div className="saju-skeleton" style={{ width: `${60 + i * 8}%`, height: 12, borderRadius: 4 }} />
            </div>
          </div>
        ))}
      </div>
    );
  }

  // ── 비로그인 안내 ──
  if (status === 'unauthed') {
    return (
      <div style={outer}>
        {head(false)}
        <div style={{ padding: '22px 4px 14px', textAlign: 'center' }}>
          <p style={{ fontFamily: SANS, fontSize: 14, lineHeight: 1.7, color: INK.ink45, margin: '0 0 12px' }}>
            로그인하면 본 풀이가 여기 모여요
          </p>
          <Link href={loginHref(currentPath())} style={{
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minHeight: 44,
            fontFamily: SANS, fontSize: 14, fontWeight: 600,
            color: INK.gold,
            border: `1px solid rgb(var(--sj-gold-rgb) / 0.35)`,
            borderRadius: 10,
            padding: '0 22px',
            textDecoration: 'none',
          }}>
            로그인
          </Link>
        </div>
      </div>
    );
  }

  // ── 로그인은 됐지만 이력 없음 ──
  if (status === 'empty') {
    if (!manage && !heading) return null;
    return (
      <div style={outer}>
        {head(false)}
        <p style={{ fontFamily: SANS, fontSize: 14, lineHeight: 1.7, color: INK.ink45, padding: '22px 4px', margin: 0, textAlign: 'center' }}>
          아직 본 풀이가 없어요. 풀이를 보면 여기 모여요.
        </p>
        {manage && (
          <div style={{ textAlign: 'center', paddingBottom: 8 }}>
            <Link href="/saju/full" style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, padding: '0 22px', borderRadius: 10,
              background: INK.gold, color: 'var(--sj-on-gold)', fontFamily: SANS, fontSize: 15, fontWeight: 700, textDecoration: 'none' }}>
              내 사주 보기
            </Link>
          </div>
        )}
      </div>
    );
  }

  // ── 이력 목록 ──
  // 한 줄에 "누구 · 언제", 둘째 줄에 "무슨 풀이 · 무슨 질문". 이름과 질문이 먼저 읽히고
  // 풀이 종류는 작은 꼬리표, 날짜는 오른쪽 끝에 붙는다.
  const grid = strip && !isNarrow;
  const rows = (
    <div style={grid ? { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', columnGap: 24 } : undefined}>
      {(manage ? items : dedupeHistory(items).slice(0, maxItems)).map((item, idx) => {
        const el = item.day_element ? OH[item.day_element] : null;
        const elColor = el?.color ?? INK.ink45;
        const birthLabel = `${item.birth_year}.${String(item.birth_month).padStart(2, '0')}.${String(item.birth_day).padStart(2, '0')}`;
        const who = item.birth_name || birthLabel;

        return (
          <div key={item.id} style={{
            display: 'flex', alignItems: 'center',
            borderTop: idx === 0 || grid ? 'none' : `1px solid ${INK.hair}`,
            opacity: deleting === item.id ? 0.4 : 1,
          }}>
          <Link
            href={`/saju/${item.type}/${item.id}`}
            style={{
              display: 'flex',
              flex: 1,
              minWidth: 0,
              minHeight: 68,
              boxSizing: 'border-box',
              alignItems: 'center',
              gap: 12,
              padding: '14px 4px',
              cursor: 'pointer',
              textDecoration: 'none',
            }}
          >
            {/* 일간 오행 — 이름 앞 작은 점 하나 */}
            <span
              aria-hidden
              title={item.day_stem ? `${item.day_stem} 일간` : undefined}
              style={{ width: 8, height: 8, borderRadius: 999, flexShrink: 0, background: elColor }}
            />

            <div style={{ flex: 1, minWidth: 0 }}>
              {/* 1줄: 누구 ……… 언제 */}
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
                <span style={{
                  flex: 1, minWidth: 0,
                  fontFamily: SANS, fontSize: 16, fontWeight: 600, lineHeight: 1.4,
                  color: item.birth_name ? INK.ink : INK.ink70,
                  overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                }}>
                  {who}
                </span>
                <span style={{ fontFamily: SANS, fontSize: 13, color: INK.ink45, flexShrink: 0 }}>
                  {relativeTime(item.last_viewed_at)}
                </span>
              </div>
              {/* 2줄: [풀이 종류] 질문 */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 5, minWidth: 0 }}>
                <span style={{
                  flexShrink: 0, fontFamily: SANS, fontSize: 12, fontWeight: 600, lineHeight: 1,
                  color: INK.ink70, background: 'rgb(var(--sj-ink-rgb) / 0.07)',
                  borderRadius: 999, padding: '4px 8px',
                }}>
                  {TYPE_LABEL[item.type] ?? item.type}
                </span>
                {item.concern && (
                  <span style={{
                    minWidth: 0, fontFamily: SANS, fontSize: 14, lineHeight: 1.4, color: INK.ink70,
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  }}>
                    {item.concern}
                  </span>
                )}
              </div>
            </div>
          </Link>
          {manage && (
            <button
              type="button"
              onClick={() => remove(item)}
              disabled={deleting === item.id}
              aria-label="이 풀이 삭제"
              style={{
                flexShrink: 0, marginLeft: 4, minWidth: 44, minHeight: 44, padding: '0 10px',
                fontFamily: SANS, fontSize: 13, color: INK.ink45,
                background: 'transparent', border: 'none', cursor: 'pointer',
              }}
            >
              삭제
            </button>
          )}
          </div>
        );
      })}
    </div>
  );

  if (isSidebar) return <div>{head(true)}{rows}</div>;

  return (
    <div style={outer}>
      {head(true)}
      {rows}
      {manage && hasMore && (
        <button
          type="button"
          onClick={loadMore}
          disabled={loadingMore}
          style={{
            display: 'block', width: '100%', marginTop: 12, minHeight: 44,
            fontFamily: SANS, fontSize: 14, color: INK.ink70,
            background: 'transparent', border: `1px solid ${INK.hair}`, borderRadius: 8, cursor: 'pointer',
          }}
        >
          {loadingMore ? '불러오는 중…' : '더 보기'}
        </button>
      )}
    </div>
  );
}
