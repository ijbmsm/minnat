"use client";

import { call } from "@/lib/saju/call";
import { useConfirm } from "@/components/saju-confirm";
import { useCallback, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { currentPath, loginHref } from "@/lib/login";
import type { SajuHistoryItem } from "@/app/api/saju/history/route";
import { INK } from "@/lib/saju-ink";
import { dedupeHistory } from "@/lib/saju-history-dedupe";
import { HANJI, HANJI_EL, HANJI_TYPE, HanjiNote, hanjiButton } from "@/components/saju-hanji";
import { HanjiCtx } from "@/components/saju-hanji-panel";
import type { Element } from "@/lib/saju/constants";

// ── Design tokens ──
const SANS = 'var(--font-sans), "Apple SD Gothic Neo", sans-serif';

/**
 * 색·글꼴 한 벌 — 한지 화면(/saju) 안이면 한지 값, 마이페이지처럼 사이트 테마를 따르는 화면이면 테마 변수.
 * 모양(네모, 선 없는 줄, 알약 없음)은 두 곳이 같다.
 */
function usePalette() {
  const hanji = useContext(HanjiCtx);
  return hanji
    ? { hanji, ink: HANJI.ink as string, ink2: HANJI.ink2 as string, ink3: HANJI.ink3 as string, name: HANJI.serif as string, line: HANJI.rule as string,
        el: (e: string | null | undefined) => (e && e in HANJI_EL ? HANJI_EL[e as Element].ink : HANJI.ink4) }
    : { hanji, ink: INK.ink as string, ink2: INK.ink70 as string, ink3: INK.ink45 as string, name: SANS, line: INK.hair as string,
        el: (e: string | null | undefined) => (e && e in EL_VAR ? EL_VAR[e] : INK.ink45) };
}
type Palette = ReturnType<typeof usePalette>;

const EL_VAR: Record<string, string> = { 목: 'var(--sj-el-wood)', 화: 'var(--sj-el-fire)', 토: 'var(--sj-el-earth)', 금: 'var(--sj-el-metal)', 수: 'var(--sj-el-water)' };

const TYPE_LABEL: Record<string, string> = {
  full:   '종합',
  today:  '오늘',
  love:   '연애',
  career: '직업·재물',
  compat: '궁합',
};

type Status = 'loading' | 'unauthed' | 'empty' | 'loaded' | 'failed';
interface HistoryReply { items?: SajuHistoryItem[]; hasMore?: boolean }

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
function HistoryHeading({ showAll, c }: { showAll: boolean; c: Palette }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 44, boxSizing: 'border-box' }}>
      <h2 style={{ ...HANJI_TYPE.head, fontFamily: c.name, color: c.ink, margin: 0 }}>
        최근 본 풀이
      </h2>
      {showAll && (
        <Link href="/mypage" style={{ ...HANJI_TYPE.sub, color: c.ink3, display: 'inline-flex', alignItems: 'center', minHeight: 44, padding: '0 0 0 12px', textDecoration: 'underline', textUnderlineOffset: 3 }}>
          모두 보기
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
  const c = usePalette();
  const note: React.CSSProperties = { color: c.ink3, padding: '18px 0', textAlign: c.hanji ? 'left' : 'center' };
  const [status, setStatus] = useState<Status>('loading');
  const [items, setItems] = useState<SajuHistoryItem[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  /** 더 불러오기·지우기가 안 된 까닭 */
  const [notice, setNotice] = useState<string | null>(null);
  const [again, setAgain] = useState(0);
  const [ask, askNode] = useConfirm();
  const [deleting, setDeleting] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setStatus('loading');
    void call<HistoryReply>(`/api/saju/history?limit=${manage ? PAGE : Math.min(maxItems * 4, 100)}`).then(r => {
      if (!alive) return;
      if (!r.ok) { setStatus(r.kind === 'login' ? 'unauthed' : 'failed'); onHasItems?.(false); return; }
      const list = r.data.items ?? [];
      setItems(list); setHasMore(Boolean(r.data.hasMore));
      setStatus(list.length > 0 ? 'loaded' : 'empty');
      onHasItems?.(list.length > 0);
    });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 알림 콜백이 바뀌어도 다시 불러올 필요는 없다
  }, [manage, maxItems, again]);

  const loadMore = useCallback(async () => {
    if (loadingMore) return;
    setLoadingMore(true);
    setNotice(null);
    const r = await call<HistoryReply>(`/api/saju/history?limit=${PAGE}&offset=${items.length}`);
    setLoadingMore(false);
    if (!r.ok) { setNotice(r.message); return; }
    const more = r.data.items ?? [];
    setItems(prev => [...prev, ...more.filter(n => !prev.some(p => p.id === n.id))]);
    setHasMore(Boolean(r.data.hasMore));
  }, [items.length, loadingMore]);

  const remove = useCallback(async (item: SajuHistoryItem) => {
    const what = item.type === 'compat' ? '이 궁합 풀이와 상대방 출생 정보' : '이 풀이';
    if (!await ask({ title: `${what}를 지울까요?`, desc: '되돌릴 수 없어요.', yes: '지우기' })) return;
    setNotice(null); setDeleting(item.id);
    const r = await call(`/api/saju/readings/${item.id}`, { method: 'DELETE' });
    setDeleting(null);
    if (!r.ok) { setNotice(r.message); return; }
    setItems(prev => {
      const next = prev.filter(i => i.id !== item.id);
      if (next.length === 0) setStatus('empty');
      return next;
    });
  }, [ask]);

  const isSidebar = variant === 'sidebar';

  // 머리줄을 직접 그릴 때는 바깥 여백을 부모가 정한다
  const outer: React.CSSProperties = heading || isSidebar ? {} : { marginTop: manage ? 0 : 40 };
  const head = (showAll: boolean) => heading ? <HistoryHeading showAll={showAll} c={c} /> : null;

  if (onlyWithItems && (status === 'loading' || status === 'unauthed' || status === 'empty' || status === 'failed')) return null;

  // ── 불러오는 동안 — 깜빡이는 뼈대 대신 안내 한 줄 ──
  if (status === 'loading') {
    return (
      <div style={outer} role="status">
        {head(false)}
        <HanjiNote style={{ ...note, minHeight: 68, boxSizing: 'border-box' }}>본 풀이를 불러오고 있어요.</HanjiNote>
      </div>
    );
  }

  // ── 못 불러왔다 — 기록이 없는 것과 다르다 ──
  if (status === 'failed') {
    return (
      <div style={outer} role="alert">
        {head(false)}
        <HanjiNote style={{ ...note, paddingBottom: 12 }}>본 풀이를 불러오지 못했어요. 기록은 그대로 있어요.</HanjiNote>
        <div style={{ textAlign: note.textAlign }}>
          <button type="button" onClick={() => setAgain(n => n + 1)} style={{ ...linkButton(false, c), minHeight: 44, cursor: 'pointer' }}>다시 불러오기</button>
        </div>
      </div>
    );
  }

  // ── 비로그인 안내 ──
  if (status === 'unauthed') {
    return (
      <div style={outer}>
        {head(false)}
        <HanjiNote style={{ ...note, paddingBottom: 12 }}>로그인하면 본 풀이가 여기 모여요.</HanjiNote>
        <div style={{ textAlign: note.textAlign }}>
          <Link href={loginHref(currentPath())} style={{ ...linkButton(false, c), minHeight: 44 }}>로그인</Link>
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
        <HanjiNote style={{ ...note, paddingBottom: 12 }}>아직 본 풀이가 없어요. 풀이를 보면 여기 모여요.</HanjiNote>
        {manage && (
          <div style={{ textAlign: note.textAlign, paddingBottom: 8 }}>
            <Link href="/saju/full" style={{ ...linkButton(true, c), minHeight: 44 }}>내 사주 보기</Link>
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
        const birthLabel = `${item.birth_year}.${String(item.birth_month).padStart(2, '0')}.${String(item.birth_day).padStart(2, '0')}`;
        const who = item.birth_name || birthLabel;

        return (
          <div key={item.id} style={{ display: 'flex', alignItems: 'center', opacity: deleting === item.id ? 0.4 : 1,
            borderTop: idx === 0 || grid ? 'none' : `1px solid ${c.line}` }}>
          <Link
            href={`/saju/${item.type}/${item.id}`}
            style={{ display: 'flex', flex: 1, minWidth: 0, minHeight: 64, boxSizing: 'border-box', alignItems: 'center', gap: 12, padding: '10px 0', cursor: 'pointer', textDecoration: 'none' }}
          >
            {/* 일간 오행 — 이름 앞 작은 먹 점 하나 */}
            <span
              aria-hidden
              title={item.day_stem ? `${item.day_stem} 일간` : undefined}
              style={{ width: 7, height: 7, flexShrink: 0, background: c.el(item.day_element), transform: 'rotate(45deg)' }}
            />

            <div style={{ flex: 1, minWidth: 0 }}>
              {/* 1줄: 누구 ……… 언제 */}
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
                <span style={{
                  ...HANJI_TYPE.strong, flex: 1, minWidth: 0, fontFamily: c.name, fontWeight: 700, lineHeight: 1.4,
                  color: item.birth_name ? c.ink : c.ink2,
                  overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', wordBreak: 'normal',
                }}>
                  {who}
                </span>
                <span style={{ ...HANJI_TYPE.tail, color: c.ink3, flexShrink: 0 }}>
                  {relativeTime(item.last_viewed_at)}
                </span>
              </div>
              {/* 2줄: 풀이 종류 · 질문 */}
              <div style={{ ...HANJI_TYPE.sub, lineHeight: 1.4, color: c.ink3, marginTop: 3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', wordBreak: 'normal' }}>
                <span style={{ color: c.ink2, fontWeight: 600 }}>{TYPE_LABEL[item.type] ?? item.type}</span>
                {item.concern && <> · {item.concern}</>}
              </div>
            </div>
          </Link>
          {manage && (
            <button
              type="button"
              onClick={() => remove(item)}
              disabled={deleting === item.id}
              aria-label="이 풀이 삭제"
              style={{ ...HANJI_TYPE.sub, color: c.ink3, flexShrink: 0, marginLeft: 4, minWidth: 44, minHeight: 44, padding: '0 10px', background: 'transparent', border: 'none', cursor: 'pointer' }}
            >
              삭제
            </button>
          )}
          </div>
        );
      })}
    </div>
  );

  const tail = <>{notice && <HanjiNote style={{ ...note, padding: '12px 0 0' }}>{notice}</HanjiNote>}{askNode}</>;
  if (isSidebar) return <div>{head(true)}{rows}{tail}</div>;

  return (
    <div style={outer}>
      {head(true)}
      {rows}
      {tail}
      {manage && hasMore && (
        <button type="button" onClick={loadMore} disabled={loadingMore}
          style={{ ...linkButton(false, c), display: 'flex', width: '100%', marginTop: 12, minHeight: 44, cursor: loadingMore ? 'default' : 'pointer' }}>
          {loadingMore ? '불러오고 있어요' : '더 보기'}
        </button>
      )}
    </div>
  );
}

/** 버튼 모양 — 한지 화면은 hanjiButton, 그 밖은 같은 네모에 테마 색만 */
function linkButton(primary: boolean, c: Palette): React.CSSProperties {
  const base: React.CSSProperties = { ...hanjiButton(primary), display: 'inline-flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none' };
  if (c.hanji) return base;
  return { ...base, fontFamily: SANS, background: primary ? INK.gold : 'transparent', color: primary ? INK.onGold : c.ink, border: `1px solid ${primary ? INK.gold : INK.cardLine}` };
}
