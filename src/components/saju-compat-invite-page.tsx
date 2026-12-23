"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import type { InvitePublicView } from "@/lib/saju/invite-server";
import type { InvitePreviewResponse } from "@/app/api/saju/compat/invite/[token]/preview/route";
import { bestSituation } from "@/lib/saju/situations";
import { CaptureMark } from "./saju-capture-mark";
import type { CompatResponse } from "@/app/api/saju/compat/route";
import type { CompatAnalysis } from "@/lib/saju/compat";
import { RELATION_LABEL } from "@/lib/saju/compat";
import { COMPAT_SECTION_TITLES, COMPAT_SECTION_SUBTITLES } from "@/lib/saju/sections";
import { track } from "@/lib/analytics";
import { PlainReadingBody } from "./saju-why-fold";
import { INK } from "@/lib/saju-ink";
import type { InviteCreateResponse } from "@/app/api/saju/compat/invite/route";
import { InviteShareActions } from "./saju-invite-share";
import { CompatPersonInput, CompatPlainPanel, CompatLockedGate, CompatPair, GoldButton, COMPAT_PERSON_DEFAULTS, compatFormError, SANS, type CompatPersonForm } from "./saju-compat-ui";
import { BirthDateInput } from "./saju-birth-input";
import { chemiOf } from "@/lib/saju/chemi";
import { GROUP_ME_KEY } from "@/lib/saju/group";
import { iljuCard, iljuOgPath } from "@/lib/saju/ilju";
import type { Stem, Branch } from "@/lib/saju/constants";

const SERIF = 'var(--font-noto-serif-kr), "Apple SD Gothic Neo", serif';

type PersonForm = CompatPersonForm;
const DEFAULTS: PersonForm = { ...COMPAT_PERSON_DEFAULTS };
const STORAGE_KEY = 'saju:invite-form';

/**
 * 연인 궁합이 아니면 성별은 점수에 안 쓰인다 (배우자성은 연인일 때만 본다).
 * 그래서 친구·동료·가족 초대는 생일만 받고, 성별을 안 골랐으면 계산용 기본값을 넣는다.
 */
function withDefaultSex(f: PersonForm, needSex: boolean): PersonForm {
  return !needSex && !f.sex ? { ...f, sex: 'male' } : f;
}

function toPerson(f: PersonForm) {
  const n = (s: string) => (s.trim() === '' ? null : parseInt(s, 10));
  const year = n(f.year), month = n(f.month), day = n(f.day);
  if (!year || !month || !day || !f.sex) return null;
  return { year, month, day, hour: f.unknownHour || f.hour.trim() === '' ? null : n(f.hour), minute: 0, sex: f.sex as 'male' | 'female', longitudeE: 127.0, dayBoundaryRule: 'midnight' as const, name: f.name.trim() || undefined };
}

/** 보낸 사람이 공유한 일주 카드 그대로 — 받은 사람이 "이 사람 카드" 를 먼저 본다 */
function SenderCard({ v }: { v: InvitePublicView }) {
  const c = iljuCard(v.inviter.stem as Stem, v.inviter.branch as Branch);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={iljuOgPath(c.stem, c.branch)} alt={`${c.nickname} ${c.pillar}일주 카드`}
      style={{ display: 'block', width: '100%', aspectRatio: '1200 / 630', borderRadius: 14, border: `1px solid ${INK.cardLine}`, background: INK.card }} />
  );
}

/** 0 에서 n 까지 짧게 올라가는 숫자 */
function useCountUp(n: number, ms = 900): number {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf = 0; const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      setV(Math.round(n * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [n, ms]);
  return v;
}

function ChemiBlock({ a, relation, nameA }: { a: CompatAnalysis; relation: InvitePublicView['relation']; nameA: string }) {
  const ch = chemiOf(a, relation);
  const shown = useCountUp(ch.pct);
  const color = a.score >= 80 ? 'var(--sj-gold)' : a.score >= 65 ? 'var(--sj-el-wood)' : a.score >= 45 ? 'var(--sj-el-water)' : a.score >= 30 ? 'var(--sj-el-earth)' : 'var(--sj-el-fire)';
  return (
    <div style={{ border: `1px solid ${INK.cardLine}`, borderRadius: 14, background: INK.card, padding: '22px 18px 20px', textAlign: 'center' }}>
      <div style={{ fontFamily: SANS, fontSize: 14, fontWeight: 600, color: INK.ink70 }}>{nameA}님이랑 나</div>
      <div style={{ fontFamily: SANS, fontSize: 64, fontWeight: 800, color, lineHeight: 1.1, marginTop: 4, fontVariantNumeric: 'tabular-nums' }}>
        <span style={{ fontSize: 22, fontWeight: 700, marginRight: 8, color: INK.ink70 }}>케미</span>{shown}<span style={{ fontSize: 26, fontWeight: 700, marginLeft: 2 }}>%</span>
      </div>
      <p style={{ margin: '10px 0 0', fontFamily: SERIF, fontSize: 19, fontWeight: 600, lineHeight: 1.5, color: INK.ink, wordBreak: 'keep-all' }}>{ch.line}</p>
      <div style={{ display: 'inline-block', marginTop: 10, padding: '3px 12px', borderRadius: 20, border: `1px solid ${color}`, color, fontFamily: SANS, fontSize: 13, fontWeight: 600 }}>{ch.level}</div>
      <CaptureMark align="center" style={{ marginTop: 12 }} />
    </div>
  );
}

type Extras = Pick<InvitePreviewResponse, 'situations' | 'roles'>;

// ── 상황별 궁합 + 술자리 역할 (규칙 엔진만) ──
function SituationsBlock({ x, nameA }: { x: Extras; nameA: string }) {
  const best = bestSituation(x.situations).key;
  const row = { display: 'flex', alignItems: 'baseline', gap: 10, padding: '12px 0' } as const;
  return (
    <div style={{ border: `1px solid ${INK.cardLine}`, borderRadius: 14, background: INK.card, padding: '16px 18px 6px' }}>
      <div style={{ fontFamily: SANS, fontSize: 13, fontWeight: 700, color: INK.ink70 }}>상황별로 보면</div>
      {x.situations.map((s, i) => (
        <div key={s.key} style={{ ...row, borderTop: i ? `1px solid ${INK.cardLine}` : 'none' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: SANS, fontSize: 15, fontWeight: 700, color: s.key === best ? 'var(--sj-gold)' : INK.ink }}>{s.label}</div>
            <div style={{ fontFamily: SANS, fontSize: 14, lineHeight: 1.5, color: INK.ink70, marginTop: 2, wordBreak: 'keep-all' }}>{s.line}</div>
          </div>
          <div style={{ fontFamily: SANS, fontSize: 20, fontWeight: 800, color: s.key === best ? 'var(--sj-gold)' : INK.ink, fontVariantNumeric: 'tabular-nums' }}>{s.pct}%</div>
        </div>
      ))}
      <div style={{ fontFamily: SANS, fontSize: 13, fontWeight: 700, color: INK.ink70, marginTop: 10 }}>술자리에선</div>
      {([[nameA, x.roles.a], ['나', x.roles.b]] as const).map(([who, r], i) => (
        <div key={i} style={{ ...row, borderTop: i ? `1px solid ${INK.cardLine}` : 'none' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: SANS, fontSize: 15, fontWeight: 700, color: INK.ink }}>{who} <span style={{ fontWeight: 600, color: INK.ink70 }}>· {r.nickname}</span></div>
            <div style={{ fontFamily: SANS, fontSize: 14, lineHeight: 1.5, color: INK.ink70, marginTop: 2, wordBreak: 'keep-all' }}>{r.line}</div>
          </div>
          <div style={{ fontFamily: SANS, fontSize: 14, fontWeight: 700, color: 'var(--sj-gold)', whiteSpace: 'nowrap' }}>{r.label}</div>
        </div>
      ))}
      <CaptureMark style={{ margin: '2px 0 10px' }} />
    </div>
  );
}

// ── 받은 사람이 바로 자기 링크를 만들어 다른 친구에게 보내게 (생년월일은 이미 넣었으니 버튼 하나) ──
function PassItOn({ form, relation }: { form: PersonForm; relation: InvitePublicView['relation'] }) {
  const [mine, setMine] = useState<InviteCreateResponse | null>(null);
  const [name, setName] = useState(form.name);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function make() {
    const person = toPerson({ ...form, name });
    if (!person) return;
    setBusy(true); setErr(null);
    try {
      const res = await fetch('/api/saju/compat/invite', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ person, relation }) });
      const data = await res.json() as InviteCreateResponse & { error?: string };
      if (!res.ok) { setErr(data.error ?? '링크를 만들지 못했어요. 잠시 뒤 다시 눌러 주세요.'); return; }
      track('saju_invite_create', { relation, place: 'invite_received', open: data.open });
      setMine(data);
    } catch { setErr('인터넷 연결이 잠깐 끊겼어요. 다시 눌러 주세요.'); }
    finally { setBusy(false); }
  }
  return (
    <div style={{ border: `1px solid rgb(var(--sj-gold-rgb) / 0.35)`, borderRadius: 14, background: 'rgb(var(--sj-gold-rgb) / 0.06)', padding: '18px 16px' }}>
      <p style={{ margin: 0, fontFamily: SANS, fontSize: 16, fontWeight: 700, color: INK.ink }}>
        {mine ? '내 링크 나왔어요' : '나도 단톡방에 던져 보세요'}
      </p>
      <p style={{ margin: '6px 0 12px', fontFamily: SANS, fontSize: 14, lineHeight: 1.6, color: INK.ink70, wordBreak: 'keep-all' }}>
        {mine ? '받은 사람이 생일만 넣으면 나랑 케미가 바로 나와요. 내 생년월일은 안 보여요.' : '방금 넣은 생일로 내 링크를 만들어요. 친구들이 누군지 알아보게 이름만 적어 주세요.'}
      </p>
      {mine
        ? <InviteShareActions path={mine.path} hookLine={mine.hook.line} place="invite_received" />
        : (
          <>
            <input type="text" value={name} maxLength={10} placeholder="이름이나 별명 (없어도 돼요)" aria-label="내 이름"
              onChange={e => setName(e.target.value)}
              style={{ width: '100%', boxSizing: 'border-box', marginBottom: 10, border: `1px solid ${INK.cardLine}`, borderRadius: 10, background: INK.bg, outline: 'none', color: INK.ink, fontFamily: SANS, fontSize: 16, padding: '12px 12px' }} />
            <GoldButton onClick={make} disabled={busy}>{busy ? '만드는 중…' : '내 링크 만들기'}</GoldButton>
          </>
        )}
      {err && <p role="alert" style={{ color: '#c0453a', fontFamily: SANS, fontSize: 14, textAlign: 'center', margin: '10px 0 0' }}>{err}</p>}
      <button type="button" onClick={() => {
          try { sessionStorage.setItem(GROUP_ME_KEY, JSON.stringify({ year: +form.year, month: +form.month, day: +form.day, name: name.trim() || undefined })); } catch { /* ignore */ }
          window.location.href = '/saju/group';
        }}
        style={{ display: 'block', margin: '12px auto 0', padding: '4px 0', border: 'none', background: 'none', cursor: 'pointer', fontFamily: SANS, fontSize: 14, color: INK.ink70, textDecoration: 'underline' }}>
        여럿이면 단톡방 궁합이 더 재밌어요
      </button>
    </div>
  );
}

export function SajuCompatInvitePage({ token, invite, loggedIn, isInviter }: {
  token: string; invite: InvitePublicView | null; loggedIn: boolean; isInviter: boolean;
}) {
  const router = useRouter();
  const [form, setForm] = useState<PersonForm>(DEFAULTS);
  const [analysis, setAnalysis] = useState<CompatAnalysis | null>(null);
  const [extras, setExtras] = useState<Extras | null>(null);
  const [result, setResult] = useState<CompatResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [autoAccept, setAutoAccept] = useState(false);
  const [more, setMore] = useState(false);
  const needSex = invite?.relation === 'lover';

  // 로그인 전 입력 복원 → 자동 수락
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as { token: string; form: PersonForm; resume?: boolean };
      if (saved.token !== token) return;
      setForm(saved.form);
      if (saved.resume && loggedIn) { sessionStorage.removeItem(STORAGE_KEY); setAutoAccept(true); }
    } catch { /* ignore */ }
  }, [token, loggedIn]);

  const preview = useCallback(async () => {
    setError(null);
    const f = withDefaultSex(form, needSex);
    const bad = compatFormError(f);
    const person = toPerson(f);
    if (bad || !person) { setError(bad ?? '생일을 넣어 주세요.'); return; }
    track('saju_form_submit', { type: 'invite', logged_in: loggedIn });
    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ token, form })); } catch { /* ignore */ }
    setLoading(true);
    try {
      const res = await fetch(`/api/saju/compat/invite/${token}/preview`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ person }) });
      const data = await res.json() as InvitePreviewResponse & { error?: string };
      if (!res.ok) { setError(data.error ?? '결과를 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.'); return; }
      setAnalysis(data.analysis);
      if (data.situations && data.roles) setExtras({ situations: data.situations, roles: data.roles });
      track('saju_preview_view', { type: 'invite' });
    } catch { setError('인터넷 연결이 잠깐 끊겼어요. 다시 눌러 주세요.'); }
    finally { setLoading(false); }
  }, [form, token, loggedIn, needSex]);

  const accept = useCallback(async () => {
    setError(null);
    const f = withDefaultSex(form, needSex);
    const bad = compatFormError(f);
    const person = toPerson(f);
    if (bad || !person) { setError(bad ?? '생년월일을 넣어 주세요.'); return; }
    setLoading(true);
    try {
      const res = await fetch(`/api/saju/compat/invite/${token}/accept`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ person }) });
      const data = await res.json() as CompatResponse & { error?: string; message?: string };
      if (!res.ok) { setError(data.message ?? data.error ?? '풀이를 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.'); return; }
      setResult(data); setAnalysis(data.analysis);
      track('saju_invite_accept', { relation: invite?.relation ?? 'lover' });
      // 로그인하고 바로 수락하면 미리보기를 안 거친다 — 상황별 궁합만 따로 받아 온다 (LLM 없음)
      fetch(`/api/saju/compat/invite/${token}/preview`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ person }) })
        .then((r) => r.ok ? r.json() as Promise<InvitePreviewResponse> : null)
        .then((d) => { if (d?.situations && d.roles) setExtras({ situations: d.situations, roles: d.roles }); })
        .catch(() => { /* 없어도 된다 */ });
    } catch { setError('인터넷 연결이 잠깐 끊겼어요. 다시 눌러 주세요.'); }
    finally { setLoading(false); }
  }, [form, token, invite, needSex]);

  useEffect(() => { if (autoAccept) { setAutoAccept(false); void accept(); } }, [autoAccept, accept]);

  function goLogin() {
    track('saju_login_prompt', { type: 'invite' });
    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ token, form, resume: true })); } catch { /* ignore */ }
    router.push(`/auth/login?next=${encodeURIComponent(`/saju/compat/i/${token}`)}`);
  }

  if (!invite) {
    return (
      <main style={{ minHeight: '100dvh', background: INK.bg, color: INK.ink, fontFamily: SERIF, padding: '120px 20px', textAlign: 'center' }}>
        <p style={{ fontSize: 18 }}>초대 링크를 찾을 수 없어요.</p>
        <p style={{ fontSize: 14, color: INK.ink45, fontFamily: SANS }}>링크가 잘못됐거나 지워졌어요. 보낸 사람에게 다시 받아 주세요.</p>
      </main>
    );
  }

  const rel = RELATION_LABEL[invite.relation];
  const sender = invite.inviter.name?.trim() || '이 사람';

  return (
    <main style={{ minHeight: '100dvh', background: INK.bg, color: INK.ink, fontFamily: SERIF, paddingTop: 56, paddingBottom: 48 }}>
      <div style={{ maxWidth: 480, margin: '0 auto', padding: '0 16px' }}>
        <div style={{ textAlign: 'center', padding: '24px 0 16px' }}>
          <h1 style={{ margin: 0, fontSize: 26, fontWeight: 600, lineHeight: 1.4, wordBreak: 'keep-all' }}>
            {sender}님이랑 나, 케미 몇 %?
          </h1>
          {invite.relation !== 'friend' && (
            <p style={{ margin: '6px 0 0', fontFamily: SANS, fontSize: 13, fontWeight: 600, color: INK.ink45 }}>{rel} 궁합</p>
          )}
        </div>

        <SenderCard v={invite} />

        {invite.expired && (
          <p style={{ marginTop: 14, textAlign: 'center', color: 'var(--sj-el-fire)', fontFamily: SANS, fontSize: 14 }}>초대 기간이 지났어요. 보낸 사람에게 다시 보내 달라고 해 주세요.</p>
        )}
        {isInviter && (
          <p style={{ marginTop: 14, textAlign: 'center', color: INK.ink45, fontFamily: SANS, fontSize: 14 }}>내가 만든 초대예요. 상대가 수락하면 마이페이지에 결과가 올라와요.</p>
        )}

        {!invite.expired && !isInviter && !result && (
          <div style={{ marginTop: 16, border: `1px solid ${INK.cardLine}`, borderRadius: 14, background: INK.card, padding: '20px 18px' }}>
            {needSex || more ? (
              <CompatPersonInput idPrefix="iv" label="내 생일" form={form} onChange={setForm} showName={false} />
            ) : (
              <>
                <label htmlFor="iv-birth" style={{ display: 'block', fontFamily: SANS, fontSize: 15, fontWeight: 700, color: INK.ink, margin: '0 0 10px' }}>내 생일 8자리</label>
                <BirthDateInput id="iv-birth" year={form.year} month={form.month} day={form.day}
                  onChange={p => setForm({ ...form, ...p })} minYear={1900}
                  inputStyle={{ width: '100%', boxSizing: 'border-box', border: `1px solid ${INK.cardLine}`, borderRadius: 10, background: INK.bg, outline: 'none', color: INK.ink, fontFamily: SANS, fontSize: 18, padding: '14px 12px' }} />
                <button type="button" onClick={() => setMore(true)}
                  style={{ marginTop: 8, padding: '6px 0', border: 'none', background: 'none', cursor: 'pointer', fontFamily: SANS, fontSize: 13, color: INK.ink45, textDecoration: 'underline' }}>
                  태어난 시간·성별도 넣기
                </button>
              </>
            )}
            {error && !analysis && <p role="alert" style={{ color: '#c0453a', fontFamily: SANS, fontSize: 14, textAlign: 'center', margin: '12px 0 0' }}>{error}</p>}
            {!analysis ? (
              <div style={{ marginTop: 16 }}>
                <GoldButton onClick={preview} disabled={loading}>{loading ? '보는 중…' : '케미 보기'}</GoldButton>
              </div>
            ) : null}
            <p style={{ margin: '10px 0 0', textAlign: 'center', fontFamily: SANS, fontSize: 13, color: INK.ink45, wordBreak: 'keep-all' }}>
              {invite.open ? '로그인 없이 바로 나와요. 내 생일은 보낸 사람에게 안 가요.' : '로그인 없이 바로 나와요. 내 생일은 상대에게 안 보여요.'}
            </p>
          </div>
        )}

        {analysis && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 14 }}>
            <ChemiBlock a={analysis} relation={invite.relation} nameA={sender} />
            {extras && <SituationsBlock x={extras} nameA={sender} />}
            <CompatPair a={analysis.stems} b={analysis.dayBranches} nameA={invite.inviter.name?.trim() || '상대'} nameB="나" />
            <CompatPlainPanel analysis={analysis} nameA={invite.inviter.name?.trim() || '상대'} nameB="나" />
            <PassItOn form={withDefaultSex(form, needSex)} relation={invite.relation} />
            {result ? (
              <>
                {result.sections.map((s, i) => (
                  <section key={i} style={{ border: `1px solid ${INK.cardLine}`, borderRadius: 12, background: INK.card, padding: '18px 18px 20px' }}>
                    <h3 style={{ margin: 0, fontFamily: SERIF, fontSize: 18, fontWeight: 700, lineHeight: 1.45, color: INK.ink, wordBreak: 'keep-all' }}>{s.title}</h3>
                    <div style={{ height: 1, background: INK.hair, margin: '14px 0 16px' }} />
                    <PlainReadingBody body={s.body} serif />
                  </section>
                ))}
                <p style={{ textAlign: 'center', fontFamily: SANS, fontSize: 13, color: INK.ink45, margin: '4px 0 0' }}>
                  이 결과는 마이페이지에서 다시 볼 수 있어요.
                </p>
                <button onClick={() => router.push('/saju/full')}
                  style={{ padding: 13, borderRadius: 10, border: `1px solid ${INK.cardLine}`, background: 'transparent', color: INK.ink70, fontFamily: SANS, fontSize: 15, minHeight: 48, cursor: 'pointer' }}>
                  내 사주도 보기 →
                </button>
              </>
            ) : (
              <CompatLockedGate titles={COMPAT_SECTION_TITLES} subtitles={COMPAT_SECTION_SUBTITLES}
                heading={`두 사람 궁합 풀이 ${COMPAT_SECTION_TITLES.length}편이 준비됐어요`}
                button={loggedIn ? '풀이 보기' : '카카오로 로그인하고 풀이 보기'} onClick={loggedIn ? accept : goLogin} loading={loading} error={error}
                note={invite.open ? '로그인하면 풀이를 무료로 보고 마이페이지에 저장돼요. 위의 점수와 분석은 로그인 없이 볼 수 있어요.' : '초대받은 궁합은 두 사람 다 볼 수 있어요. 결과를 저장하려면 로그인이 필요해요.'} />
            )}
          </motion.div>
        )}
      </div>
    </main>
  );
}
