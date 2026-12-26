"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import type { CompatResponse } from "@/app/api/saju/compat/route";
import type { InviteCreateResponse } from "@/app/api/saju/compat/invite/route";
import type { SavedReading } from "@/app/api/saju/readings/[id]/route";
import { analyzeCompat, RELATION_LABEL, type CompatAnalysis, type CompatRelation } from "@/lib/saju/compat";
import { buildSeolgiIndex, type SeolgiIndex, type SeolgiRow } from "@/lib/saju/seolgi-loader";
import { computeFourPillars, fromKST, type FourPillars } from "@/lib/saju/engine";
import { COMPAT_SECTION_TITLES, COMPAT_SECTION_SUBTITLES } from "@/lib/saju/sections";
import { track } from "@/lib/analytics";
import { GatedSections, LegacyNote, LimitOffer } from "./saju-paywall";
import { nameCompatSections } from "@/lib/saju/compat-names";
import { SajuAccent } from "@/components/saju-ui";
import { HANJI, HANJI_FRAME, HANJI_TYPE, HanjiChapter, HanjiLead, HanjiMeter, HanjiNote, HanjiWaiting, SUMUK, hanjiButton, hanjiChoice, hanjiFieldLabel, hanjiFold } from "@/components/saju-hanji";
import { InviteShareActions } from "./saju-invite-share";
import {
  CompatPersonInput, CompatPlainSection, CompatLockedGate, CompatPair, CompatPart, CompatReadingSection, CompatShell, GoldButton,
  COMPAT_ALERT, COMPAT_PERSON_DEFAULTS, compatFormError, compatHourMinute, type CompatPersonForm,
} from "./saju-compat-ui";

// ── 절기 인덱스 (클라이언트, 1회 로드) ──
let seolgiCache: SeolgiIndex | null = null;
async function loadSeolgi(): Promise<SeolgiIndex> {
  if (seolgiCache) return seolgiCache;
  const res = await fetch("/seolgi.json");
  const rows: SeolgiRow[] = await res.json();
  seolgiCache = buildSeolgiIndex(rows);
  return seolgiCache;
}

function calcLocal(index: SeolgiIndex, p: { year: number; month: number; day: number; hour: number | null; minute: number; sex: 'male' | 'female' }): FourPillars {
  return computeFourPillars(index, fromKST(p.year, p.month, p.day, p.hour, p.minute, 127.0, 'midnight'), p.sex);
}

type PersonForm = CompatPersonForm;
const PERSON_DEFAULTS = COMPAT_PERSON_DEFAULTS;

/** 좋은 것 강조 — 첫 번째 사람 일간 오행 색 하나 (SajuAccent 가 정한다) */
const ACCENT = 'var(--sj-accent, var(--sj-gold))';
/** PC 에서는 오른쪽 단의 첫 편 위 붓 자국을 감춘다 (왼쪽 점수 편과 나란히 시작) */
const RIGHT_CSS = `@media (min-width: 1024px) { .cp-right > section:first-child { padding-top: 0 !important; } .cp-right > section:first-child > img { display: none; } }`;

// ── 궁합 점수 편 — 표식 + 이름 → 한 줄 결론 → 막대 → 두 사람 ──
function CompatScore({ analysis, relation, headline, nameA, nameB }: {
  analysis: CompatAnalysis; relation: CompatRelation; headline?: string; nameA: string; nameB: string;
}) {
  return (
    <CompatPart first>
      <HanjiChapter mark="宮合" title={`${RELATION_LABEL[relation]} 궁합`} />
      {/* 숫자만 있으면 무슨 뜻인지 모른다 — AI 풀이가 있으면 관계를 한 줄로 정의한 첫 제목을 붙인다 */}
      <HanjiLead sub={headline}>{analysis.score}점, {analysis.level}</HanjiLead>
      <div style={{ marginTop: 24 }}>
        <HanjiMeter value={analysis.score} color={ACCENT} label="100점 만점" />
      </div>
      <div style={{ marginTop: 14 }}>
        <CompatPair a={analysis.stems} b={analysis.dayBranches} nameA={nameA} nameB={nameB} />
      </div>
      <HanjiNote style={{ marginTop: 10 }}>두 사람이 태어난 날의 글자와 오행으로 계산한 점수예요.</HanjiNote>
    </CompatPart>
  );
}

interface CompatLocalResult {
  analysis: CompatAnalysis;
}

type Mode = 'both' | 'invite';
const RELATIONS: CompatRelation[] = ['lover', 'spouse', 'friend', 'coworker', 'family'];

// ── 어떤 사이인지 고르기 ──
function RelationChips({ value, onChange }: { value: CompatRelation; onChange: (r: CompatRelation) => void }) {
  return (
    <div role="radiogroup" aria-label="어떤 사이인지" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
      {RELATIONS.map(r => (
        <button key={r} type="button" role="radio" aria-checked={value === r} onClick={() => onChange(r)} style={{ ...hanjiChoice(value === r), padding: 0 }}>
          {RELATION_LABEL[r]}
        </button>
      ))}
    </div>
  );
}

// ── 초대 링크를 만든 뒤 — 이 화면에서 하나뿐인 테두리 칸 ──
function InviteLinkCard({ inv, onReset }: { inv: InviteCreateResponse; onReset: () => void }) {
  const url = typeof window !== 'undefined' ? `${window.location.origin}${inv.path}` : inv.path;
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} style={{ maxWidth: 560, margin: '0 auto' }}>
      <HanjiChapter mark="招待" title={`${RELATION_LABEL[inv.relation]} 초대 링크`} />
      <HanjiLead sub="이 링크는 7일 동안 열려요. 상대에게는 아래 한 줄만 보이고 내 생년월일은 전달되지 않아요.">보낼 링크 완성</HanjiLead>
      <div style={{ ...HANJI_FRAME, marginTop: 24 }}>
        <p style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 14 }}>
          <span aria-hidden style={{ fontFamily: HANJI.serif, fontSize: 34, fontWeight: 700, lineHeight: 1, color: ACCENT, whiteSpace: 'nowrap' }}>{inv.hook.dayPillarHanja}</span>
          <span style={HANJI_TYPE.strong}>{inv.hook.line}</span>
        </p>
        <p style={{ ...HANJI_TYPE.sub, margin: '16px 0 14px', wordBreak: 'break-all' }}>{url}</p>
        <InviteShareActions path={inv.path} hookLine={inv.hook.line} place="compat" />
        <HanjiNote style={{ marginTop: 14 }}>
          {inv.open
            ? '받은 사람이 자기 생년월일을 넣으면 바로 궁합 점수가 나와요. 단톡방에 올려도 각자 볼 수 있어요.'
            : '상대가 생년월일을 넣으면 두 사람 다 결과를 볼 수 있어요.'}
        </HanjiNote>
      </div>
      <button type="button" onClick={onReset} style={{ ...hanjiFold(), margin: '14px auto 0' }}>다른 초대 만들기</button>
    </motion.div>
  );
}

// ── 크레딧 소진 (궁합) ──
function CompatCreditZero({ onInvite }: { onInvite: () => void }) {
  return (
    <div style={{ maxWidth: 560, margin: '0 auto' }}>
      <HanjiChapter mark="案內" title="오늘 풀이" />
      <HanjiLead sub="궁합은 방법이 하나 더 있어요. 상대에게 초대 링크를 보내면 크레딧 없이 두 사람 다 결과를 보고, 둘 다 크레딧 1개를 더 받아요.">
        오늘 볼 수 있는 풀이는 여기까지
      </HanjiLead>
      <div style={{ marginTop: 22 }}>
        <GoldButton onClick={onInvite}>초대 링크로 보내기</GoldButton>
      </div>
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
  // 하루 미리보기 상한(429) — 오류가 아니라 안내다. 살 길을 같이 보인다 (2026-12-27 플랜 5 W4)
  const [limited, setLimited] = useState(false);
  // 받아 둔 궁합을 두고 "새 풀이 받아 보기" 를 골랐는지 — 그 뒤의 요청에 계속 붙는다 (풀이 화면과 같다)
  const freshRef = useRef(false);
  const [invite, setInvite] = useState<InviteCreateResponse | null>(null);
  const [saved, setSaved] = useState<SavedReading | null>(null);
  // 같은 궁합을 이미 쓰고 있어 그 결과를 기다리는 중
  const [busyNote, setBusyNote] = useState(false);

  // 결제가 확인되면 저장된 궁합을 다시 받는다 (잠긴 편이 열려서 온다)
  const [reloadKey, setReloadKey] = useState(0);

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
  }, [readingId, reloadKey]);

  /** 저장된 궁합에서 결제가 확인됐을 때 — 같은 두 사람으로 풀이를 다시 받는다 (서버가 나머지 편을 이어 쓴다) */
  async function reopenSaved() {
    const d = saved;
    const pb = d?.partner?.birth;
    if (!d || !pb || (d.birth_sex !== 'male' && d.birth_sex !== 'female')) { setReloadKey(k => k + 1); return; }
    setLoading(true); setError(null);
    try {
      const res = await fetch('/api/saju/compat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          personA: { year: d.birth_year, month: d.birth_month, day: d.birth_day, hour: d.birth_hour, minute: d.birth_minute ?? 0, sex: d.birth_sex, longitudeE: d.birth_longitude ?? 127.0, name: d.birth_name ?? undefined },
          personB: { year: pb.year, month: pb.month, day: pb.day, hour: pb.hour, minute: pb.minute ?? 0, sex: d.partner!.sex, longitudeE: pb.longitudeE ?? 127.0, name: d.partner!.name ?? undefined },
          relation: d.partner!.relation, tier: 'free',
        }),
      });
      const data = await res.json() as CompatResponse & { error?: string; message?: string };
      if (!res.ok) { setError(data.message ?? data.error ?? '풀이를 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.'); return; }
      setResult(r => ({ ...data, readingId: data.readingId ?? r?.readingId }));
    } catch { setError('인터넷 연결이 잠깐 끊겼어요. 다시 눌러 주세요.'); }
    finally { setLoading(false); }
  }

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
        body: JSON.stringify({ relation, person: { year: y, month: m, day: d, ...compatHourMinute(formA), sex: sexA, name: formA.name || undefined, longitudeE: 127.0 } }),
      });
      const data = await res.json() as InviteCreateResponse & { error?: string };
      if (!res.ok) { setError(data.error ?? '링크를 만들지 못했어요. 잠시 뒤 다시 눌러 주세요.'); return; }
      track('saju_invite_create', { relation, place: 'compat', open: data.open });
      setInvite(data);
    } catch { setError('인터넷 연결이 잠깐 끊겼어요. 다시 눌러 주세요.'); }
    finally { setLoading(false); }
  }, [formA, formB, relation]);

  const handleSubmit = useCallback(async () => {
    setError(null); setLimited(false);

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
      const fpA = calcLocal(index, { year: yA, month: mA, day: dA, ...compatHourMinute(formA), sex: sexA });
      const fpB = calcLocal(index, { year: yB, month: mB, day: dB, ...compatHourMinute(formB), sex: sexB });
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
            ...compatHourMinute(formA),
            sex: sexA, name: formA.name || undefined,
            longitudeE: 127.0,
          },
          personB: {
            year: yB, month: mB, day: dB,
            ...compatHourMinute(formB),
            sex: sexB, name: formB.name || undefined,
            longitudeE: 127.0,
          },
          relation,
          tier: 'free',
          ...(freshRef.current ? { fresh: true } : {}),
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
        if (res.status === 429 && data.error === 'daily_limit') { setLimited(true); return; }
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
  // 풀이 글의 A·B 를 이름으로 — 글의 A 가 누구인지 아는 풀이만 (예전 저장분은 그대로 둔다)
  const shownSections = result
    ? nameCompatSections(result.sections, result.textA ?? saved?.partner?.textA, nameA, nameB)
    : null;

  const formView = !invite && !creditZero && !analysis;

  return (
    <CompatShell wide fill={!!readingId} sub="두 사람의 생일로 끌리는 이유와 부딪히는 이유를 계산해요. 점수와 쉬운 분석은 무료예요.">
      <style>{RIGHT_CSS}</style>
      <SajuAccent stem={analysis?.stems.a ?? null}>
        {invite ? (
          <InviteLinkCard inv={invite} onReset={() => setInvite(null)} />
        ) : creditZero ? (
          <CompatCreditZero onInvite={() => { setCreditZero(false); setLocal(null); setMode('invite'); }} />
        ) : formView ? (
          // ── 입력 ── 단 이름 → 안내 한 줄 → 칸 → 도움말. PC 에서는 두 사람을 나란히
          <div>
            <div className="lg:grid lg:grid-cols-[300px_minmax(0,1fr)] lg:items-center lg:gap-14">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`${SUMUK}/art-kind-compat.webp`} alt="" width={900} height={675} className="lg:!w-[300px]"
                style={{ display: 'block', width: 220, height: 'auto', margin: '0 auto 14px' }} />
              <div style={{ minWidth: 0 }}>
                <p style={{ ...hanjiFieldLabel(), margin: '0 0 8px' }}>보는 방법 <span style={{ fontWeight: 400, color: HANJI.ink3 }}>· 상대 생일을 모르면 초대 링크를 보내 주세요</span></p>
                <div role="radiogroup" aria-label="보는 방법" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  {([['both', '두 사람 다 넣기'], ['invite', '초대 링크 보내기']] as [Mode, string][]).map(([mv, label]) => (
                    <button key={mv} type="button" role="radio" aria-checked={mode === mv} onClick={() => setMode(mv)}
                      style={{ ...hanjiChoice(mode === mv), minHeight: 52, padding: 0, fontFamily: HANJI.serif, fontSize: 16 }}>
                      {label}
                    </button>
                  ))}
                </div>
                <p style={{ ...hanjiFieldLabel(), margin: '22px 0 8px' }}>어떤 사이인가요 <span style={{ fontWeight: 400, color: HANJI.ink3 }}>· 사이마다 보는 항목이 달라요</span></p>
                <RelationChips value={relation} onChange={setRelation} />
              </div>
            </div>

            <div className={mode === 'both' ? 'lg:grid lg:grid-cols-2 lg:gap-14' : 'mx-auto max-w-[560px]'} style={{ marginTop: 40 }}>
              <CompatPersonInput idPrefix="cp-a" label={mode === 'invite' ? '나' : '첫 번째 사람'} form={formA} onChange={setFormA} />
              {mode === 'both' && (
                <div className="max-lg:mt-10">
                  <CompatPersonInput idPrefix="cp-b" label="두 번째 사람" form={formB} onChange={setFormB} />
                </div>
              )}
            </div>

            <div style={{ maxWidth: 560, margin: '28px auto 0' }}>
              <GoldButton onClick={mode === 'invite' ? createInvite : handleSubmit} disabled={loading}>
                {loading ? (mode === 'invite' ? '링크 만드는 중이에요' : '계산하는 중이에요') : (mode === 'invite' ? '초대 링크 만들기' : '궁합 보기 · 무료')}
              </GoldButton>
              {error && <p role="alert" style={{ ...COMPAT_ALERT, marginTop: 10 }}>{error}</p>}
              <HanjiNote style={{ marginTop: 10, textAlign: 'center' }}>
                {mode === 'invite'
                  ? (loggedIn ? '상대가 생년월일을 넣으면 두 사람 다 결과를 볼 수 있어요. 첫 초대 궁합은 풀이 전체가 무료예요.' : '로그인 없이 바로 만들 수 있어요.') + ' 상대에게 내 생년월일은 보이지 않아요.'
                  : '점수와 분석은 바로 나와요. 글로 쓴 풀이는 로그인하면 첫 편이 열려요. 나머지는 궁합 풀이(1,000원)를 사면 열려요.'}
              </HanjiNote>
            </div>
          </div>
        ) : analysis ? (
          // ── 결과 ── PC 에서는 왼쪽에 점수, 오른쪽에 분석과 풀이
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
            className="lg:grid lg:grid-cols-[380px_minmax(0,1fr)] lg:items-start lg:gap-14">
            <div className="lg:sticky lg:top-20">
              {saved && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                  <span style={{ ...HANJI_TYPE.sub, minWidth: 0 }}>저장한 궁합 · 상대 <b style={{ color: HANJI.ink, fontWeight: 600 }}>{saved.partner?.name ? saved.partner.name : `${saved.partner?.day_stem ?? ''}일간`}</b></span>
                  <button type="button" onClick={deleteSaved} style={{ ...hanjiFold(), flexShrink: 0, textDecoration: 'underline', textUnderlineOffset: 3 }}>기록 삭제</button>
                </div>
              )}
              <CompatScore analysis={analysis} relation={relation} headline={shownSections?.[0]?.title} nameA={nameA} nameB={nameB} />
              <button type="button" className="max-lg:hidden"
                onClick={() => { if (saved) { router.push('/saju/compat'); return; } setResult(null); setLocal(null); }}
                style={{ ...hanjiButton(false), width: '100%', marginTop: 28 }}>
                다시 입력
              </button>
            </div>

            <div style={{ minWidth: 0 }} className="cp-right">
              {/* 분석 — 쉬운 말 먼저, 전문 용어는 줄마다 작은 글씨로 */}
              <CompatPlainSection analysis={analysis} nameA={nameA} nameB={nameB} />

              {/* AI 풀이 — 로그인 전엔 안내 칸, 로그인 뒤 쓰는 동안엔 먹 가는 그림 */}
              {result?.legacy && !saved && (
                <div style={{ marginTop: 28 }}>
                  <LegacyNote onFresh={() => { track('saju_legacy_fresh', { type: 'compat' }); freshRef.current = true; void handleSubmit(); }} />
                </div>
              )}
              {result
                ? <GatedSections reading="compat" sections={shownSections ?? result.sections} numbered={false}
                    subject={result.readingId ?? result.cacheKey ?? 'compat'}
                    // 궁합 풀이는 '나'(A) 쪽 생일로 산다. 저장된 궁합이면 저장된 내 생일로
                    person={saved
                      ? (saved.birth_sex === 'male' || saved.birth_sex === 'female'
                        ? { year: saved.birth_year, month: saved.birth_month, day: saved.birth_day, hour: saved.birth_hour, minute: saved.birth_minute ?? 0, sex: saved.birth_sex, longitudeE: saved.birth_longitude ?? 127.0 }
                        : null)
                      : (parseInt(formA.year, 10) && parseInt(formA.month, 10) && parseInt(formA.day, 10) && (formA.sex === 'male' || formA.sex === 'female')
                        ? { year: parseInt(formA.year, 10), month: parseInt(formA.month, 10), day: parseInt(formA.day, 10), ...compatHourMinute(formA), sex: formA.sex, longitudeE: 127.0 }
                        : null)}
                    // 결제창으로 떠나기 전에 두 사람 입력을 남겨, 돌아오면 같은 궁합을 바로 다시 연다
                    onLeave={() => { if (!saved) { try { sessionStorage.setItem('saju:compat-form', JSON.stringify({ a: formA, b: formB, relation, mode: 'both', resume: true })); } catch { /* ignore */ } } }}
                    onPaid={() => { if (saved) void reopenSaved(); else void handleSubmit(); }}
                    onPending={() => { if (saved) void reopenSaved(); else void handleSubmit(); }}
                    renderOpen={(s, i) => <CompatReadingSection section={s} index={i} name={COMPAT_SECTION_TITLES[i]} />} />
                : loggedIn
                  ? loading
                    ? <CompatPart>
                        <HanjiWaiting title="두 사람 풀이를 쓰고 있어요"
                          lines={busyNote ? ['아까 시작한 궁합을 마저 쓰고 있어요', '다시 누르지 않아도 이어서 써요'] : ['보통 30초쯤 걸려요', '두 사람의 글자를 하나씩 맞춰 보고 있어요']} />
                      </CompatPart>
                    : limited
                      ? <div style={{ marginTop: 28 }}>
                          <LimitOffer reading="compat"
                            person={parseInt(formA.year, 10) && parseInt(formA.month, 10) && parseInt(formA.day, 10) && (formA.sex === 'male' || formA.sex === 'female')
                              ? { year: parseInt(formA.year, 10), month: parseInt(formA.month, 10), day: parseInt(formA.day, 10), ...compatHourMinute(formA), sex: formA.sex, longitudeE: 127.0 }
                              : null}
                            onLeave={() => { try { sessionStorage.setItem('saju:compat-form', JSON.stringify({ a: formA, b: formB, relation, mode: 'both', resume: true })); } catch { /* ignore */ } }}
                            onPaid={() => { setLimited(false); void handleSubmit(); }} />
                        </div>
                    : error ? <p role="alert" style={{ ...COMPAT_ALERT, marginTop: 28 }}>{error}</p> : null
                  : <CompatLockedGate titles={COMPAT_SECTION_TITLES} subtitles={COMPAT_SECTION_SUBTITLES}
                      heading={`글로 읽는 궁합 풀이 ${COMPAT_SECTION_TITLES.length}편`}
                      button="카카오로 로그인하고 풀이 보기" onClick={handleLogin}
                      note="입력한 생년월일은 그대로 이어지고, 풀이는 마이페이지에 저장돼요. 위의 점수와 분석은 로그인 없이 볼 수 있어요." />}

              {/* 결과 나누기 — 궁합에만 공유 버튼이 없었다 (2026-12-24 사용자 비평). 점수와 한 줄만 보낸다: 상대의 생일·풀이 글은 내 것만이 아니라서 링크로 열리게 하지 않는다 */}
              {result && (
                <div style={{ marginTop: 40 }}>
                  <HanjiChapter mark="同行" title="결과 나누기" />
                  <HanjiNote style={{ margin: '8px 0 14px' }}>점수와 제목 한 줄, 궁합 화면 링크를 보내요. 두 사람의 생년월일과 풀이 글은 보내지 않아요.</HanjiNote>
                  <InviteShareActions path="/saju/compat" hookLine="" place="compat_result" title="술자리 궁합"
                    text={`${nameA}·${nameB} 궁합 ${analysis.score}점${shownSections?.[0]?.title ? `, "${shownSections[0].title}"` : ''} 이렇게 나왔어. 생년월일만 넣으면 바로 나오니까 너도 궁합 보러 와`} />
                </div>
              )}

              {/* 다른 두 풀이 — 궁합에서 연애운·직업운으로 가는 길이 없었다. 궁합과는 따로 파는 묶음이다 (2026-12-27) */}
              {result && (
                <div style={{ marginTop: 40 }}>
                  <HanjiChapter mark="次" title="다른 풀이" />
                  <HanjiNote style={{ margin: '8px 0 6px' }}>연애운과 직업·재물운은 한 묶음이라 1,000원에 둘 다 열려요. 궁합 풀이와는 따로 사는 상품이에요.</HanjiNote>
                  {[{ href: '/saju/love', ko: '연애운', why: '어떤 사람을 언제 만나는지 볼 수 있어요.' }, { href: '/saju/career', ko: '직업·재물운', why: '맞는 일 세 가지와 움직일 때를 볼 수 있어요.' }].map(l => (
                    <Link key={l.href} href={l.href} style={{ textDecoration: 'none', display: 'grid', gridTemplateColumns: '1fr auto', gap: 12, alignItems: 'center', minHeight: 64, padding: '6px 0' }}>
                      <span style={{ minWidth: 0 }}>
                        <span style={{ ...HANJI_TYPE.strong, display: 'block' }}>{l.ko}</span>
                        <span style={{ ...HANJI_TYPE.desc, display: 'block', marginTop: 2 }}>{l.why}</span>
                      </span>
                      <span aria-hidden style={{ ...HANJI_TYPE.strong, color: HANJI.ink3 }}>›</span>
                    </Link>
                  ))}
                </div>
              )}

              <button type="button" className="lg:hidden"
                onClick={() => { if (saved) { router.push('/saju/compat'); return; } setResult(null); setLocal(null); }}
                style={{ ...hanjiButton(false), width: '100%', marginTop: 32 }}>
                다시 입력
              </button>
            </div>
          </motion.div>
        ) : null}
      </SajuAccent>
    </CompatShell>
  );
}
