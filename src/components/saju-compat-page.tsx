"use client";

import { useState, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import type { CompatResponse, CompatSection } from "@/app/api/saju/compat/route";
import type { InviteCreateResponse } from "@/app/api/saju/compat/invite/route";
import type { SavedReading } from "@/app/api/saju/readings/[id]/route";
import { analyzeCompat, RELATION_LABEL, type CompatAnalysis, type CompatRelation } from "@/lib/saju/compat";
import { buildSeolgiIndex, type SeolgiIndex, type SeolgiRow } from "@/lib/saju/seolgi-loader";
import { computeFourPillars, fromKST, type FourPillars } from "@/lib/saju/engine";
import { COMPAT_SECTION_TITLES, COMPAT_SECTION_SUBTITLES } from "@/lib/saju/sections";
import { track } from "@/lib/analytics";
import { PlainReadingBody } from "./saju-why-fold";
import { Bokchae } from "./bokchae";
import { GatedSections } from "./saju-paywall";
import { INK } from "@/lib/saju-ink";
import { InviteShareActions } from "./saju-invite-share";
import { CompatPersonInput, CompatPlainPanel, CompatLockedGate, CompatPair, GoldButton, COMPAT_PERSON_DEFAULTS, compatFormError, SANS, type CompatPersonForm } from "./saju-compat-ui";

// ── 절기 인덱스 (클라이언트, 1회 로드) ──
let seolgiCache: SeolgiIndex | null = null;
async function loadSeolgi(): Promise<SeolgiIndex> {
  if (seolgiCache) return seolgiCache;
  const res = await fetch("/seolgi.json");
  const rows: SeolgiRow[] = await res.json();
  seolgiCache = buildSeolgiIndex(rows);
  return seolgiCache;
}

function calcLocal(index: SeolgiIndex, p: { year: number; month: number; day: number; hour: number | null; sex: 'male' | 'female' }): FourPillars {
  return computeFourPillars(index, fromKST(p.year, p.month, p.day, p.hour, 0, 127.0, 'midnight'), p.sex);
}

// ── 디자인 토큰 (saju-page와 동일 팔레트) ──


const SERIF = 'var(--font-noto-serif-kr), "Apple SD Gothic Neo", serif';
const MONO  = 'var(--font-ibm-plex-mono), "Courier New", monospace';

type PersonForm = CompatPersonForm;
const PERSON_DEFAULTS = COMPAT_PERSON_DEFAULTS;

// ── 궁합 점수 게이지 ──
function CompatScoreBar({ score, level, headline }: { score: number; level: string; headline?: string }) {
  const color =
    score >= 80 ? 'var(--sj-gold)' :
    score >= 65 ? 'var(--sj-el-wood)' :
    score >= 45 ? 'var(--sj-el-water)' :
    score >= 30 ? 'var(--sj-el-earth)' : 'var(--sj-el-fire)';

  return (
    <div style={{ textAlign: 'center', padding: '24px 0 16px' }}>
      <div style={{ fontFamily: SANS, fontSize: 14, fontWeight: 600, color: INK.ink70, marginBottom: 8 }}>
        궁합 점수
      </div>
      <div style={{ fontSize: 52, fontWeight: 700, color, fontFamily: SANS, lineHeight: 1 }}>
        {score}<span style={{ fontSize: 16, fontWeight: 500, color: INK.ink45, marginLeft: 4 }}>점</span>
      </div>
      <div style={{ display: 'inline-block', marginTop: 10, padding: '5px 14px', borderRadius: 20,
        border: `1px solid ${color}`, color, fontFamily: SANS, fontSize: 14, fontWeight: 600 }}>
        {level}
      </div>
      {/* 숫자만 있으면 무슨 뜻인지 모른다 — 관계를 한 줄로 정의해 붙인다 */}
      {headline && (
        <p style={{ margin: '16px auto 0', maxWidth: 360, padding: '0 16px', fontFamily: SERIF,
          fontSize: 18, fontWeight: 700, color: INK.ink, lineHeight: 1.5, wordBreak: 'keep-all' }}>
          {headline}
        </p>
      )}

      {/* 진행 바 */}
      <div style={{ margin: '16px auto 0', maxWidth: 280, height: 4, borderRadius: 2, background: INK.cardLine, overflow: 'hidden' }}>
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${score}%` }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
          style={{ height: '100%', background: color, borderRadius: 2 }}
        />
      </div>
    </div>
  );
}

// ── 섹션 카드 ──
// 접기 기능은 두되 기본은 펼침. 머리(꼬리표 → 제목)와 본문(문단)을 분리해 훑어 읽을 수 있게 한다.
function SectionCard({ section, index }: { section: CompatSection; index?: number }) {
  const [open, setOpen] = useState(true);
  return (
    <section
      style={{ border: `1px solid ${INK.cardLine}`, borderRadius: 12, overflow: 'hidden', background: INK.bgRaise }}
    >
      <button
        onClick={() => setOpen(v => !v)}
        aria-expanded={open}
        style={{ width: '100%', textAlign: 'left', padding: '18px 18px 16px', background: 'transparent',
          border: 'none', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}
      >
        <span style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
          {(section.label || index !== undefined) && (
            <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontFamily: SANS, fontSize: 13, fontWeight: 600, color: INK.gold }}>
              {index !== undefined && (
                <span style={{ fontWeight: 500, color: INK.ink45 }}>{String(index + 1).padStart(2, '0')}</span>
              )}
              {section.label && <span>{section.label}</span>}
            </span>
          )}
          <span style={{ fontFamily: SERIF, fontSize: 18, fontWeight: 700, color: INK.ink, lineHeight: 1.45, wordBreak: 'keep-all' }}>
            {section.title}
          </span>
        </span>
        <span aria-hidden style={{ color: INK.ink45, fontSize: 12, fontFamily: MONO, flexShrink: 0, marginTop: 4 }}>{open ? '▲' : '▼'}</span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            style={{ overflow: 'hidden' }}
          >
            <div style={{ height: 1, background: INK.hair, margin: '0 18px' }} />
            <div style={{ padding: '16px 18px 20px' }}>
              <PlainReadingBody body={section.body} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

interface CompatLocalResult {
  analysis: CompatAnalysis;
}

type Mode = 'both' | 'invite';
const RELATIONS: CompatRelation[] = ['lover', 'friend', 'coworker', 'family'];

// ── 관계 선택 칩 ──
function RelationChips({ value, onChange }: { value: CompatRelation; onChange: (r: CompatRelation) => void }) {
  return (
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
      {RELATIONS.map(r => (
        <button key={r} onClick={() => onChange(r)}
          style={{ minHeight: 40, padding: '0 16px', borderRadius: 20, cursor: 'pointer', fontFamily: SANS, fontSize: 14, fontWeight: value === r ? 700 : 500,
            border: `1px solid ${value === r ? INK.gold : INK.cardLine}`,
            background: value === r ? 'rgb(var(--sj-gold-rgb) / 0.12)' : 'transparent', color: value === r ? INK.ink : INK.ink70 }}>
          {RELATION_LABEL[r]}
        </button>
      ))}
    </div>
  );
}

// ── 초대 링크 결과 카드 ──
function InviteLinkCard({ inv, onReset }: { inv: InviteCreateResponse; onReset: () => void }) {
  const url = typeof window !== 'undefined' ? `${window.location.origin}${inv.path}` : inv.path;
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
      style={{ border: `1px solid rgb(var(--sj-gold-rgb) / 0.35)`, borderRadius: 14, background: 'rgb(var(--sj-gold-rgb) / 0.06)', padding: '20px 18px' }}>
      <p style={{ margin: 0, fontFamily: SANS, fontSize: 13, fontWeight: 600, color: INK.ink70 }}>{RELATION_LABEL[inv.relation]} 초대 링크 · 7일 동안 열려요</p>
      <p style={{ margin: '10px 0 0', fontFamily: SERIF, fontSize: 16, lineHeight: 1.6, color: INK.ink }}>
        <span style={{ color: INK.gold }}>{inv.hook.dayPillarHanja}</span> · {inv.hook.line}
      </p>
      <p style={{ margin: '6px 0 0', fontFamily: SANS, fontSize: 13, color: INK.ink45, lineHeight: 1.6 }}>상대에게는 이 카드만 보여요. 내 생년월일은 전달되지 않아요.</p>
      <div style={{ margin: '14px 0 12px', padding: '10px 12px', borderRadius: 8, background: INK.card, border: `1px solid ${INK.cardLine}`, fontFamily: MONO, fontSize: 12, color: INK.ink70, wordBreak: 'break-all' }}>{url}</div>
      <InviteShareActions path={inv.path} hookLine={inv.hook.line} place="compat" />
      <p style={{ margin: '12px 0 0', textAlign: 'center', fontFamily: SANS, fontSize: 14, lineHeight: 1.6, color: INK.ink70, wordBreak: 'keep-all' }}>
        {inv.open
          ? '받은 사람이 자기 생년월일을 넣으면 바로 궁합 점수가 나와요. 단톡방에 올려도 각자 볼 수 있어요.'
          : '상대가 생년월일을 넣으면 두 사람 다 결과를 볼 수 있어요.'}
      </p>
      <button onClick={onReset} style={{ marginTop: 10, width: '100%', padding: 10, borderRadius: 8, border: 'none', background: 'transparent', color: INK.ink45, fontFamily: SANS, fontSize: 14, minHeight: 44, cursor: 'pointer' }}>
        다른 초대 만들기
      </button>
    </motion.div>
  );
}

// ── 크레딧 소진 (궁합) ──
function CompatCreditZero({ onInvite }: { onInvite: () => void }) {
  return (
    <div style={{ border: `1px solid ${INK.cardLine}`, borderRadius: 14, background: INK.card, padding: '20px 18px' }}>
      <p style={{ margin: 0, fontFamily: SANS, fontSize: 16, fontWeight: 700, color: INK.ink }}>오늘 볼 수 있는 풀이를 다 봤어요</p>
      <p style={{ margin: '6px 0 14px', fontFamily: SANS, fontSize: 14, color: INK.ink70, lineHeight: 1.6, wordBreak: 'keep-all' }}>
        궁합은 방법이 하나 더 있어요. 상대에게 초대 링크를 보내면
        <b style={{ color: INK.ink }}> 크레딧 없이 두 사람 다</b> 결과를 보고, 둘 다 크레딧 1개를 더 받아요.
      </p>
      <button onClick={onInvite} style={{ width: '100%', padding: '12px 0', borderRadius: 10, border: 'none', cursor: 'pointer', background: INK.gold, color: 'var(--sj-on-gold)', fontFamily: SANS, fontSize: 15, fontWeight: 700, minHeight: 48 }}>
        초대 링크로 보내기
      </button>
    </div>
  );
}

// ── 메인 페이지 컴포넌트 ──
export function SajuCompatPage({ loggedIn = true, initialMode = 'both', readingId }: { loggedIn?: boolean; initialMode?: Mode; readingId?: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [relation, setRelation] = useState<CompatRelation>('lover');
  const [formA, setFormA] = useState<PersonForm>({ ...PERSON_DEFAULTS });
  const [formB, setFormB] = useState<PersonForm>({ ...PERSON_DEFAULTS });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CompatResponse | null>(null);
  const [local, setLocal] = useState<CompatLocalResult | null>(null);
  const [autoSubmit, setAutoSubmit] = useState(false);
  const [creditZero, setCreditZero] = useState(false);
  const [invite, setInvite] = useState<InviteCreateResponse | null>(null);
  const [saved, setSaved] = useState<SavedReading | null>(null);
  // 같은 궁합을 이미 쓰고 있어 그 결과를 기다리는 중
  const [busyNote, setBusyNote] = useState(false);

  // 저장된 궁합 리딩 복원 (이력 진입) — 분석은 두 chart 로 로컬 재계산
  useEffect(() => {
    if (!readingId) return;
    setLoading(true);
    fetch(`/api/saju/readings/${readingId}`)
      .then(r => r.ok ? r.json() : null)
      .then((d: SavedReading | null) => {
        if (!d?.chart || !d.partner?.chart || !d.ai_sections) return;
        const sexSelf = d.birth_sex === 'male' || d.birth_sex === 'female' ? d.birth_sex : undefined;
        const { analysis } = analyzeCompat(d.chart, d.partner.chart, { relation: d.partner.relation, sexA: sexSelf, sexB: d.partner.sex });
        setSaved(d);
        setRelation(d.partner.relation);
        setResult({ cacheKey: '', cached: true, sections: d.ai_sections, analysis, tier: 'free', readingId: d.id });
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [readingId]);

  async function deleteSaved() {
    if (!saved) return;
    if (!window.confirm('이 궁합 기록과 상대 출생정보를 지울까요?')) return;
    const res = await fetch(`/api/saju/readings/${saved.id}`, { method: 'DELETE' });
    if (res.ok) router.push('/saju');
  }

  // 로그인 전 입력을 복원 (재입력 0회)
  useEffect(() => {
    if (readingId) return;
    try {
      const raw = sessionStorage.getItem('saju:compat-form');
      if (raw) {
        const s = JSON.parse(raw) as { a: PersonForm; b: PersonForm; relation?: CompatRelation; mode?: Mode; resume?: boolean };
        setFormA(s.a); setFormB(s.b);
        if (s.relation) setRelation(s.relation);
        if (s.mode) setMode(s.mode);
        if (s.resume && loggedIn) { sessionStorage.removeItem('saju:compat-form'); setAutoSubmit(true); }
      }
    } catch { /* ignore */ }
  }, [loggedIn, readingId]);

  // 초대 링크 생성 — 로그인 없이도 된다 (그땐 열린 초대: 여러 친구가 각자 열어봄)
  const createInvite = useCallback(async () => {
    setError(null);
    const toNum = (s: string) => (s.trim() === '' ? null : parseInt(s, 10));
    const bad = compatFormError(formA);
    if (bad) { setError(bad); return; }
    const y = toNum(formA.year)!, m = toNum(formA.month)!, d = toNum(formA.day)!;
    const sexA = formA.sex as 'male' | 'female';
    try { sessionStorage.setItem('saju:compat-form', JSON.stringify({ a: formA, b: formB, relation, mode: 'invite' })); } catch { /* ignore */ }
    setLoading(true);
    try {
      const res = await fetch('/api/saju/compat/invite', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ relation, person: { year: y, month: m, day: d, hour: formA.unknownHour ? null : toNum(formA.hour), sex: sexA, name: formA.name || undefined, longitudeE: 127.0 } }),
      });
      const data = await res.json() as InviteCreateResponse & { error?: string };
      if (!res.ok) { setError(data.error ?? '링크를 만들지 못했어요. 잠시 뒤 다시 눌러 주세요.'); return; }
      track('saju_invite_create', { relation, place: 'compat', open: data.open });
      setInvite(data);
    } catch { setError('인터넷 연결이 잠깐 끊겼어요. 다시 눌러 주세요.'); }
    finally { setLoading(false); }
  }, [formA, formB, relation]);

  const handleSubmit = useCallback(async () => {
    setError(null);

    const toNum = (s: string) => (s.trim() === '' ? null : parseInt(s, 10));

    const yA = toNum(formA.year), mA = toNum(formA.month), dA = toNum(formA.day);
    const yB = toNum(formB.year), mB = toNum(formB.month), dB = toNum(formB.day);

    const bad = compatFormError(formA, '첫 번째 사람') ?? compatFormError(formB, '두 번째 사람');
    if (bad || !yA || !mA || !dA || !yB || !mB || !dB) { setError(bad ?? '생년월일을 넣어 주세요.'); return; }
    const sexA = formA.sex as 'male' | 'female', sexB = formB.sex as 'male' | 'female';

    track('saju_form_submit', { type: 'compat', logged_in: loggedIn });
    try { sessionStorage.setItem('saju:compat-form', JSON.stringify({ a: formA, b: formB, relation, mode: 'both' })); } catch { /* ignore */ }

    // 1) 엔진 분석은 로그인 여부와 무관하게 클라이언트에서 (LLM 비용 0)
    setLoading(true);
    try {
      const index = await loadSeolgi();
      const fpA = calcLocal(index, { year: yA, month: mA, day: dA, hour: formA.unknownHour ? null : toNum(formA.hour), sex: sexA });
      const fpB = calcLocal(index, { year: yB, month: mB, day: dB, hour: formB.unknownHour ? null : toNum(formB.hour), sex: sexB });
      setLocal({ analysis: analyzeCompat(fpA, fpB, { relation, sexA, sexB }).analysis });
    } catch (e) {
      setError(`계산하다 문제가 생겼어요. ${e instanceof Error ? e.message : '입력을 한 번 더 확인해 주세요.'}`);
      setLoading(false);
      return;
    }

    // 2) AI 섹션은 로그인 시에만
    if (!loggedIn) { setLoading(false); return; }
    try {
      const reqBody = JSON.stringify({
          personA: {
            year: yA, month: mA, day: dA,
            hour: formA.unknownHour ? null : toNum(formA.hour),
            sex: sexA, name: formA.name || undefined,
            longitudeE: 127.0,
          },
          personB: {
            year: yB, month: mB, day: dB,
            hour: formB.unknownHour ? null : toNum(formB.hour),
            sex: sexB, name: formB.name || undefined,
            longitudeE: 127.0,
          },
          relation,
          tier: 'free',
        });
      const post = () => fetch('/api/saju/compat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: reqBody,
      });
      let res = await post();
      // 409: 같은 궁합을 이미 쓰는 중 (새로고침·재진입 뒤 다시 누름). 두 번 쓰지 않고,
      // 다 써서 저장되면 같은 요청이 "이미 본 풀이" 로 바로 돌아온다 — 몇 초마다 다시 묻는다.
      for (let i = 0; res.status === 409 && i < 40; i++) {
        setBusyNote(true);
        await new Promise(r => setTimeout(r, 4000));
        try { res = await post(); } catch { /* 다음 확인으로 */ }
      }
      setBusyNote(false);
      const data = await res.json() as CompatResponse & { error?: string; message?: string };
      if (!res.ok) {
        if (res.status === 402) { track('saju_credit_zero', { type: 'compat' }); setCreditZero(true); return; }
        setError(data.message ?? data.error ?? '풀이를 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.');
        return;
      }
      track('saju_reading_view', { type: 'compat', cached: data.cached });
      setResult(data);
    } catch {
      setError('인터넷 연결이 잠깐 끊겼어요. 다시 눌러 주세요.');
    } finally {
      setLoading(false);
    }
  }, [formA, formB, relation, loggedIn]);

  // 로그인 후 돌아오면 자동 제출 (모드별)
  useEffect(() => {
    if (!autoSubmit) return;
    setAutoSubmit(false);
    if (mode === 'invite') void createInvite(); else void handleSubmit();
  }, [autoSubmit, mode, handleSubmit, createInvite]);

  function handleLogin() {
    track('saju_login_prompt', { type: 'compat' });
    try { sessionStorage.setItem('saju:compat-form', JSON.stringify({ a: formA, b: formB, relation, mode: 'both', resume: true })); } catch { /* ignore */ }
    router.push(`/auth/login?next=${encodeURIComponent('/saju/compat')}`);
  }

  const analysis = result?.analysis ?? local?.analysis ?? null;
  const nameA = saved ? '나' : (formA.name.trim() || 'A');
  const nameB = saved ? (saved.partner?.name?.trim() || '상대') : (formB.name.trim() || 'B');

  return (
    <main style={{ minHeight: '100dvh', paddingTop: 56, paddingBottom: 32 }}>
      <div style={{ maxWidth: 520, margin: '0 auto', padding: '0 16px' }}>

        {/* 헤더 */}
        <div style={{ textAlign: 'center', padding: '32px 0 24px' }}>
          <h1 style={{ fontFamily: SERIF, fontSize: 32, fontWeight: 700, color: INK.ink,
            WebkitTextStroke: '0.5px currentColor', margin: 0, letterSpacing: 2 }}>
            궁합
          </h1>
          <p style={{ fontFamily: SERIF, fontSize: 16, color: INK.ink70, marginTop: 8 }}>
            두 사람이 끌리는 이유, 부딪히는 이유
          </p>
        </div>

        {invite ? (
          <InviteLinkCard inv={invite} onReset={() => setInvite(null)} />
        ) : creditZero ? (
          <CompatCreditZero onInvite={() => { setCreditZero(false); setLocal(null); setMode('invite'); }} />
        ) : !analysis ? (
          // ── 입력 폼 ──
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {/* 모드 토글 */}
            <div style={{ display: 'flex', borderRadius: 10, border: `1px solid ${INK.cardLine}`, padding: 4, background: 'rgb(var(--sj-ink-rgb) / 0.02)' }}>
              {([['both', '둘 다 입력'], ['invite', '상대에게 링크 보내기']] as [Mode, string][]).map(([mv, label]) => (
                <button key={mv} onClick={() => setMode(mv)}
                  style={{ flex: 1, minHeight: 44, borderRadius: 7, border: 'none', cursor: 'pointer', fontFamily: SANS, fontSize: 15,
                    background: mode === mv ? 'rgb(var(--sj-ink-rgb) / 0.10)' : 'transparent', color: mode === mv ? INK.ink : INK.ink45, fontWeight: mode === mv ? 600 : 400 }}>
                  {label}
                </button>
              ))}
            </div>

            <div>
              <p style={{ margin: '4px 0 8px', fontFamily: SANS, fontSize: 13, fontWeight: 600, color: INK.ink70 }}>어떤 사이인가요?</p>
              <RelationChips value={relation} onChange={setRelation} />
            </div>

            <CompatPersonInput idPrefix="cp-a" label={mode === 'invite' ? '나' : '첫 번째 사람'} form={formA} onChange={setFormA} />

            {mode === 'both' && (
              <>
                <div aria-hidden style={{ textAlign: 'center', color: INK.ink28, fontFamily: SANS, fontSize: 20, lineHeight: 1 }}>×</div>
                <CompatPersonInput idPrefix="cp-b" label="두 번째 사람" form={formB} onChange={setFormB} />
              </>
            )}

            {error && (
              <p role="alert" style={{ color: '#c0453a', fontFamily: SANS, fontSize: 14, textAlign: 'center', margin: 0 }}>
                {error}
              </p>
            )}

            <div style={{ marginTop: 4 }}>
              <GoldButton onClick={mode === 'invite' ? createInvite : handleSubmit} disabled={loading}>
                {loading ? (mode === 'invite' ? '링크 만드는 중…' : '계산하는 중…') : (mode === 'invite' ? '초대 링크 만들기' : '궁합 보기')}
              </GoldButton>
            </div>

            <p style={{ textAlign: 'center', fontFamily: SANS, fontSize: 13, color: INK.ink45, margin: 0, lineHeight: 1.6, wordBreak: 'keep-all' }}>
              {mode === 'invite'
                ? (loggedIn ? '상대가 생년월일을 넣으면 두 사람 다 무료로 결과를 볼 수 있어요.' : '로그인 없이 바로 만들 수 있어요.') + ' 상대에게 내 생년월일은 보이지 않아요.'
                : '점수와 분석은 바로 나와요. 글로 쓴 풀이는 로그인하면 무료로 볼 수 있어요.'}
            </p>
          </div>
        ) : (
          // ── 결과 ──
          <AnimatePresence>
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
            >
              {saved && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, fontFamily: SERIF, fontSize: 14, color: INK.ink70 }}>
                  <span style={{ minWidth: 0 }}>{RELATION_LABEL[relation]} 궁합 · 상대 <b style={{ color: INK.ink, fontWeight: 600 }}>{saved.partner?.name ? saved.partner.name : `${saved.partner?.day_stem ?? ''}일간`}</b></span>
                  <button onClick={deleteSaved} style={{ flexShrink: 0, minHeight: 44, padding: '0 2px 0 10px', border: 'none', background: 'transparent', color: INK.ink45, cursor: 'pointer', fontFamily: SERIF, fontSize: 13 }}>기록 삭제</button>
                </div>
              )}

              {/* 점수 */}
              <div style={{ border: `1px solid ${INK.cardLine}`, borderRadius: 12, background: INK.card, paddingBottom: 16 }}>
                <CompatScoreBar score={analysis.score} level={analysis.level} headline={result?.sections?.[0]?.title} />
                <CompatPair a={analysis.stems} b={analysis.dayBranches} nameA={nameA} nameB={nameB} />
              </div>

              {/* 분석 — 쉬운 말 먼저, 전문 용어는 줄마다 작은 글씨로 */}
              <CompatPlainPanel analysis={analysis} nameA={nameA} nameB={nameB} />

              {/* AI 섹션 — 로그인 전엔 게이트, 로그인 후 로딩 중엔 스피너 */}
              {result
                ? <GatedSections reading="compat" sections={result.sections} numbered={false}
                    subject={result.readingId ?? result.cacheKey ?? 'compat'}
                    renderOpen={(s, i) => <SectionCard section={s} index={i} />} />
                : loggedIn
                  ? <p role={error ? 'alert' : undefined} style={{ textAlign: 'center', fontFamily: SANS, fontSize: 15, lineHeight: 1.6, color: error ? '#c0453a' : INK.ink70, padding: '20px 0', margin: 0 }}>{loading ? (busyNote ? '아까 시작한 궁합을 마저 쓰고 있어요. 다시 누르지 않아도 돼요.' : '두 사람 풀이를 쓰고 있어요. 보통 30초쯤 걸려요.') : (error ?? '')}</p>
                  : <CompatLockedGate titles={COMPAT_SECTION_TITLES} subtitles={COMPAT_SECTION_SUBTITLES}
                      heading={`두 사람 궁합 풀이 ${COMPAT_SECTION_TITLES.length}편이 준비됐어요`}
                      button="카카오로 로그인하고 풀이 보기" onClick={handleLogin}
                      note="입력한 생년월일은 그대로 이어지고, 풀이는 마이페이지에 저장돼요. 위의 점수와 분석은 로그인 없이 볼 수 있어요." />}
              {result && <Bokchae type="compat" />}

              {/* 다시 보기 버튼 */}
              <button
                onClick={() => { if (saved) { router.push('/saju/compat'); return; } setResult(null); setLocal(null); }}
                style={{ minHeight: 48, borderRadius: 10, border: `1px solid ${INK.cardLine}`,
                  background: 'transparent', color: INK.ink70, fontFamily: SANS, fontSize: 15,
                  cursor: 'pointer', marginTop: 4 }}
              >
                다시 입력
              </button>
            </motion.div>
          </AnimatePresence>
        )}
      </div>
    </main>
  );
}
