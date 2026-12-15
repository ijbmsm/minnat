"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import type { InvitePublicView } from "@/lib/saju/invite-server";
import type { InvitePreviewResponse } from "@/app/api/saju/compat/invite/[token]/preview/route";
import type { CompatResponse } from "@/app/api/saju/compat/route";
import type { CompatAnalysis } from "@/lib/saju/compat";
import { RELATION_LABEL } from "@/lib/saju/compat";
import { COMPAT_SECTION_TITLES } from "@/lib/saju/sections";
import { track } from "@/lib/analytics";
import { splitParagraphs } from "@/lib/paragraphs";
import { INK } from "@/lib/saju-ink";
import type { InviteCreateResponse } from "@/app/api/saju/compat/invite/route";
import { InviteShareActions } from "./saju-invite-share";

const OH: Record<string, string> = { 목: 'var(--sj-el-wood)', 화: 'var(--sj-el-fire)', 토: 'var(--sj-el-earth)', 금: 'var(--sj-el-metal)', 수: 'var(--sj-el-water)' };
const SERIF = 'var(--font-noto-serif-kr), "Apple SD Gothic Neo", serif';
const MONO  = 'var(--font-ibm-plex-mono), "Courier New", monospace';

interface PersonForm { name: string; year: string; month: string; day: string; hour: string; sex: 'male' | 'female'; unknownHour: boolean }
const DEFAULTS: PersonForm = { name: '', year: '', month: '', day: '', hour: '', sex: 'female', unknownHour: false };
const STORAGE_KEY = 'saju:invite-form';

function toPerson(f: PersonForm) {
  const n = (s: string) => (s.trim() === '' ? null : parseInt(s, 10));
  const year = n(f.year), month = n(f.month), day = n(f.day);
  if (!year || !month || !day) return null;
  return { year, month, day, hour: f.unknownHour ? null : n(f.hour), minute: 0, sex: f.sex, longitudeE: 127.0, dayBoundaryRule: 'midnight' as const, name: f.name.trim() || undefined };
}

function InviterCard({ v }: { v: InvitePublicView }) {
  const color = OH[v.inviter.element] ?? INK.ink;
  return (
    <div style={{ border: `1px solid ${INK.cardLine}`, borderRadius: 14, background: INK.card, padding: '22px 20px', display: 'flex', gap: 18, alignItems: 'center' }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 4, flexShrink: 0 }}>
        <span style={{ fontFamily: SERIF, fontSize: 54, fontWeight: 700, color, lineHeight: 1 }}>{v.inviter.stem}</span>
        <span style={{ fontFamily: SERIF, fontSize: 34, color: INK.ink45, lineHeight: 1, marginBottom: 3 }}>{v.inviter.branch}</span>
      </div>
      <div style={{ minWidth: 0 }}>
        <p style={{ margin: 0, fontFamily: MONO, fontSize: 11, letterSpacing: 1.5, color: INK.ink45 }}>
          {v.inviter.hook.dayPillarHanja} · {v.inviter.hook.keyword}
        </p>
        <p style={{ margin: '8px 0 0', fontFamily: SERIF, fontSize: 16, lineHeight: 1.6, color: INK.ink }}>
          {v.inviter.hook.line}
        </p>
        <p style={{ margin: '8px 0 0', fontFamily: MONO, fontSize: 11, color: INK.ink28 }}>
          끌리는 기운 · {v.inviter.hook.partnerElementHanja}
        </p>
      </div>
    </div>
  );
}

function ScoreBlock({ a }: { a: CompatAnalysis }) {
  const color = a.score >= 80 ? 'var(--sj-gold)' : a.score >= 65 ? 'var(--sj-el-wood)' : a.score >= 45 ? 'var(--sj-el-water)' : a.score >= 30 ? 'var(--sj-el-earth)' : 'var(--sj-el-fire)';
  return (
    <div style={{ border: `1px solid ${INK.cardLine}`, borderRadius: 12, background: INK.card, padding: '20px 18px', textAlign: 'center' }}>
      <div style={{ fontFamily: SERIF, fontSize: 12, color: INK.ink45, letterSpacing: 2 }}>궁합 점수</div>
      <div style={{ fontFamily: MONO, fontSize: 48, fontWeight: 700, color, lineHeight: 1.1 }}>{a.score}</div>
      <div style={{ display: 'inline-block', marginTop: 8, padding: '3px 12px', borderRadius: 20, border: `1px solid ${color}`, color, fontFamily: MONO, fontSize: 12 }}>{a.level}</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center', marginTop: 14 }}>
        {a.summary.map((s, i) => (
          <span key={i} style={{ padding: '4px 10px', borderRadius: 20, fontSize: 11, border: `1px solid ${INK.cardLine}`, color: INK.ink45, fontFamily: MONO }}>{s}</span>
        ))}
      </div>
    </div>
  );
}

// ── 받은 사람이 바로 자기 링크를 만들어 다른 친구에게 보내게 (생년월일은 이미 넣었으니 버튼 하나) ──
function PassItOn({ form, relation }: { form: PersonForm; relation: InvitePublicView['relation'] }) {
  const [mine, setMine] = useState<InviteCreateResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function make() {
    const person = toPerson(form);
    if (!person) return;
    setBusy(true); setErr(null);
    try {
      const res = await fetch('/api/saju/compat/invite', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ person, relation }) });
      const data = await res.json() as InviteCreateResponse & { error?: string };
      if (!res.ok) { setErr(data.error ?? '오류'); return; }
      track('saju_invite_create', { relation, place: 'invite_received', open: data.open });
      setMine(data);
    } catch { setErr('네트워크 오류'); }
    finally { setBusy(false); }
  }
  return (
    <div style={{ border: `1px solid rgb(var(--sj-gold-rgb) / 0.35)`, borderRadius: 14, background: 'rgb(var(--sj-gold-rgb) / 0.06)', padding: '18px 16px' }}>
      <p style={{ margin: 0, fontFamily: SERIF, fontSize: 16, fontWeight: 600, color: INK.ink }}>
        {mine ? '내 궁합 링크가 만들어졌어요' : '다른 친구랑도 맞춰볼까요?'}
      </p>
      <p style={{ margin: '6px 0 12px', fontFamily: SERIF, fontSize: 13, lineHeight: 1.6, color: INK.ink45 }}>
        {mine ? '받은 사람이 생년월일만 넣으면 바로 점수가 나옵니다. 내 생년월일은 보이지 않아요.' : '방금 넣은 생년월일로 내 링크를 바로 만들어 드려요.'}
      </p>
      {mine
        ? <InviteShareActions path={mine.path} hookLine={mine.hook.line} place="invite_received" />
        : (
          <button onClick={make} disabled={busy}
            style={{ width: '100%', padding: '12px 0', borderRadius: 10, border: 'none', cursor: 'pointer', background: INK.gold, color: 'var(--sj-on-gold)', fontFamily: SERIF, fontSize: 14, fontWeight: 600 }}>
            {busy ? '만드는 중…' : '내 궁합 링크 만들기'}
          </button>
        )}
      {err && <p style={{ color: 'var(--sj-el-fire)', fontFamily: MONO, fontSize: 12, textAlign: 'center', margin: '10px 0 0' }}>{err}</p>}
    </div>
  );
}

export function SajuCompatInvitePage({ token, invite, loggedIn, isInviter }: {
  token: string; invite: InvitePublicView | null; loggedIn: boolean; isInviter: boolean;
}) {
  const router = useRouter();
  const [form, setForm] = useState<PersonForm>(DEFAULTS);
  const [analysis, setAnalysis] = useState<CompatAnalysis | null>(null);
  const [result, setResult] = useState<CompatResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [autoAccept, setAutoAccept] = useState(false);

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
    const person = toPerson(form);
    if (!person) { setError('생년월일을 입력해 주세요.'); return; }
    track('saju_form_submit', { type: 'invite', logged_in: loggedIn });
    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ token, form })); } catch { /* ignore */ }
    setLoading(true);
    try {
      const res = await fetch(`/api/saju/compat/invite/${token}/preview`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ person }) });
      const data = await res.json() as InvitePreviewResponse & { error?: string };
      if (!res.ok) { setError(data.error ?? '오류'); return; }
      setAnalysis(data.analysis);
      track('saju_preview_view', { type: 'invite' });
    } catch { setError('네트워크 오류'); }
    finally { setLoading(false); }
  }, [form, token, loggedIn]);

  const accept = useCallback(async () => {
    setError(null);
    const person = toPerson(form);
    if (!person) { setError('생년월일을 입력해 주세요.'); return; }
    setLoading(true);
    try {
      const res = await fetch(`/api/saju/compat/invite/${token}/accept`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ person }) });
      const data = await res.json() as CompatResponse & { error?: string; message?: string };
      if (!res.ok) { setError(data.message ?? data.error ?? '오류'); return; }
      setResult(data); setAnalysis(data.analysis);
      track('saju_invite_accept', { relation: invite?.relation ?? 'lover' });
    } catch { setError('네트워크 오류'); }
    finally { setLoading(false); }
  }, [form, token, invite]);

  useEffect(() => { if (autoAccept) { setAutoAccept(false); void accept(); } }, [autoAccept, accept]);

  function goLogin() {
    track('saju_login_prompt', { type: 'invite' });
    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ token, form, resume: true })); } catch { /* ignore */ }
    router.push(`/auth/login?next=${encodeURIComponent(`/saju/compat/i/${token}`)}`);
  }

  const inputStyle: React.CSSProperties = {
    border: `1px solid ${INK.cardLine}`, background: 'transparent', color: INK.ink, borderRadius: 8,
    padding: '11px 12px', fontFamily: MONO, fontSize: 16, outline: 'none',
    width: '100%', minWidth: 0, boxSizing: 'border-box', WebkitAppearance: 'none', MozAppearance: 'textfield',
  };

  if (!invite) {
    return (
      <main style={{ minHeight: '100dvh', background: INK.bg, color: INK.ink, fontFamily: SERIF, padding: '120px 20px', textAlign: 'center' }}>
        <p style={{ fontSize: 18 }}>초대 링크를 찾을 수 없습니다.</p>
        <p style={{ fontSize: 13, color: INK.ink45 }}>링크가 잘못되었거나 삭제되었습니다. 보내신 분께 다시 받아 주세요.</p>
      </main>
    );
  }

  const rel = RELATION_LABEL[invite.relation];

  return (
    <main style={{ minHeight: '100dvh', background: INK.bg, color: INK.ink, fontFamily: SERIF, paddingTop: 56, paddingBottom: 48 }}>
      <div style={{ maxWidth: 480, margin: '0 auto', padding: '0 16px' }}>
        <div style={{ textAlign: 'center', padding: '28px 0 20px' }}>
          <p style={{ margin: 0, fontFamily: MONO, fontSize: 11, letterSpacing: 2, color: INK.ink45 }}>{rel} 궁합 초대</p>
          <h1 style={{ margin: '10px 0 0', fontSize: 26, fontWeight: 600, lineHeight: 1.4 }}>
            {invite.inviter.name ? `${invite.inviter.name} 님이` : '누군가'} 너와의 궁합이 궁금하대
          </h1>
        </div>

        <InviterCard v={invite} />

        {invite.expired && (
          <p style={{ marginTop: 14, textAlign: 'center', color: 'var(--sj-el-fire)', fontFamily: MONO, fontSize: 12 }}>초대가 만료되었습니다. 다시 보내 달라고 요청해 주세요.</p>
        )}
        {isInviter && (
          <p style={{ marginTop: 14, textAlign: 'center', color: INK.ink45, fontFamily: MONO, fontSize: 12 }}>내가 만든 초대입니다. 상대가 수락하면 이력에 결과가 올라옵니다.</p>
        )}

        {!invite.expired && !isInviter && !result && (
          <div style={{ marginTop: 16, border: `1px solid ${INK.cardLine}`, borderRadius: 14, background: INK.card, padding: '20px 18px' }}>
            <p style={{ margin: '0 0 14px', fontFamily: MONO, fontSize: 11, letterSpacing: 1.5, color: INK.ink45 }}>내 생년월일</p>
            <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr 1fr', gap: 8 }}>
              <input type="number" inputMode="numeric" placeholder="년도" value={form.year} onChange={e => setForm({ ...form, year: e.target.value })} style={inputStyle} />
              <input type="number" inputMode="numeric" placeholder="월" value={form.month} onChange={e => setForm({ ...form, month: e.target.value })} style={inputStyle} />
              <input type="number" inputMode="numeric" placeholder="일" value={form.day} onChange={e => setForm({ ...form, day: e.target.value })} style={inputStyle} />
            </div>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 10 }}>
              <input type="number" inputMode="numeric" placeholder="시 (0~23)" value={form.hour} disabled={form.unknownHour}
                onChange={e => setForm({ ...form, hour: e.target.value })} style={{ ...inputStyle, width: 120, opacity: form.unknownHour ? 0.35 : 1 }} />
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, color: INK.ink45, fontFamily: MONO, fontSize: 12, cursor: 'pointer' }}>
                <input type="checkbox" checked={form.unknownHour} onChange={e => setForm({ ...form, unknownHour: e.target.checked, hour: '' })} /> 시간 모름
              </label>
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
              {(['female', 'male'] as const).map(sx => (
                <button key={sx} onClick={() => setForm({ ...form, sex: sx })}
                  style={{ flex: 1, padding: '10px 0', borderRadius: 8, border: `1px solid ${form.sex === sx ? INK.gold : INK.cardLine}`,
                    background: form.sex === sx ? 'rgb(var(--sj-gold-rgb) / 0.12)' : 'transparent', color: form.sex === sx ? INK.gold : INK.ink45, cursor: 'pointer', fontFamily: MONO, fontSize: 13 }}>
                  {sx === 'female' ? '여' : '남'}
                </button>
              ))}
            </div>
            <input type="text" placeholder="이름 (선택)" value={form.name} maxLength={20} onChange={e => setForm({ ...form, name: e.target.value })}
              style={{ ...inputStyle, width: '100%', boxSizing: 'border-box', marginTop: 10 }} />
            {error && <p style={{ color: 'var(--sj-el-fire)', fontFamily: MONO, fontSize: 12, textAlign: 'center', margin: '12px 0 0' }}>{error}</p>}
            {!analysis ? (
              <button onClick={preview} disabled={loading}
                style={{ width: '100%', marginTop: 16, padding: 14, borderRadius: 10, border: 'none', cursor: 'pointer',
                  background: INK.gold, color: 'var(--sj-on-gold)', fontFamily: SERIF, fontSize: 16, fontWeight: 600, letterSpacing: 1 }}>
                {loading ? '계산 중…' : '둘의 궁합 보기'}
              </button>
            ) : null}
            <p style={{ margin: '10px 0 0', textAlign: 'center', fontFamily: MONO, fontSize: 11, color: INK.ink28 }}>
              {invite.open ? '내 생년월일은 보낸 사람에게 전달되지 않습니다.' : '내 생년월일은 상대에게 보이지 않습니다. 결과만 함께 보십니다.'}
            </p>
          </div>
        )}

        {analysis && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 14 }}>
            <ScoreBlock a={analysis} />
            <PassItOn form={form} relation={invite.relation} />
            {result ? (
              <>
                {result.sections.map((s, i) => (
                  <section key={i} style={{ border: `1px solid ${INK.cardLine}`, borderRadius: 12, background: INK.card, padding: '18px 18px 20px' }}>
                    <h3 style={{ margin: 0, fontFamily: SERIF, fontSize: 18, fontWeight: 700, lineHeight: 1.45, color: INK.ink, wordBreak: 'keep-all' }}>{s.title}</h3>
                    <div style={{ height: 1, background: INK.hair, margin: '14px 0 16px' }} />
                    {splitParagraphs(s.body).map((para, k, all) => (
                      <p key={k} style={{ margin: k === all.length - 1 ? 0 : '0 0 1em', fontFamily: SERIF, fontSize: 16, lineHeight: 1.85,
                        color: INK.ink, wordBreak: 'keep-all', overflowWrap: 'anywhere' }}>{para}</p>
                    ))}
                  </section>
                ))}
                <p style={{ textAlign: 'center', fontFamily: MONO, fontSize: 11, color: INK.ink45, margin: '4px 0 0' }}>
                  이 결과는 내 이력에서 다시 보실 수 있습니다.
                </p>
                <button onClick={() => router.push('/saju/full')}
                  style={{ padding: 13, borderRadius: 10, border: `1px solid ${INK.cardLine}`, background: 'transparent', color: INK.ink70, fontFamily: SERIF, fontSize: 14, cursor: 'pointer' }}>
                  내 사주도 보기 →
                </button>
              </>
            ) : (
              <div style={{ position: 'relative' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, filter: 'blur(3px)', opacity: 0.5, pointerEvents: 'none' }} aria-hidden>
                  {COMPAT_SECTION_TITLES.map((t, i) => (
                    <div key={i} style={{ border: `1px solid ${INK.cardLine}`, borderRadius: 10, background: INK.card, padding: '14px 18px' }}>
                      <span style={{ fontFamily: SERIF, fontSize: 14, color: INK.ink70 }}>{t}</span>
                      <p style={{ margin: '10px 0 0', fontFamily: SERIF, fontSize: 14, lineHeight: 1.8, color: INK.ink45 }}>두 분의 일간·일지·십신 관계를 근거로 구체적으로 알려 드립니다.</p>
                    </div>
                  ))}
                </div>
                <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
                  <div style={{ width: '100%', maxWidth: 340, textAlign: 'center', padding: '22px 18px', borderRadius: 14, background: 'rgb(var(--sj-bg-rgb) / 0.95)', border: `1px solid ${INK.cardLine}` }}>
                    <p style={{ margin: 0, fontFamily: SERIF, fontSize: 16, fontWeight: 600 }}>풀이 4편이 준비되어 있습니다</p>
                    <p style={{ margin: '8px 0 16px', fontFamily: SERIF, fontSize: 13, color: INK.ink45, lineHeight: 1.6 }}>
                      {invite.open ? '로그인하면 풀이 4편을 무료로 보고 내 이력에 저장됩니다.' : '초대받은 궁합은 두 분 다 보실 수 있습니다. 결과를 저장하시려면 로그인이 필요합니다.'}
                    </p>
                    {error && <p style={{ color: 'var(--sj-el-fire)', fontFamily: MONO, fontSize: 12, margin: '0 0 10px' }}>{error}</p>}
                    <button onClick={loggedIn ? accept : goLogin} disabled={loading}
                      style={{ width: '100%', padding: '12px 0', borderRadius: 10, border: 'none', cursor: 'pointer', background: INK.gold, color: 'var(--sj-on-gold)', fontFamily: SERIF, fontSize: 14, fontWeight: 600 }}>
                      {loading ? '풀이 중…' : loggedIn ? '결과 보기' : '카카오로 1초 로그인'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </div>
    </main>
  );
}
