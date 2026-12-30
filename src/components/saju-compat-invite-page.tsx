"use client";

import { useCallback, useEffect, useState, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { loginHref } from "@/lib/login";
import { isShown, loadView, markShown, saveGroupMe, saveView } from "@/lib/saju/viewing";
import { motion } from "framer-motion";
import type { InvitePublicView } from "@/lib/saju/invite-server";
import { GatedSections } from "./saju-paywall";
import { nameCompatSections } from "@/lib/saju/compat-names";
import type { InvitePreviewResponse } from "@/app/api/saju/compat/invite/[token]/preview/route";
import { bestSituation } from "@/lib/saju/situations";
import { CaptureMark } from "./saju-capture-mark";
import type { CompatResponse } from "@/app/api/saju/compat/route";
import type { CompatAnalysis } from "@/lib/saju/compat";
import { RELATION_LABEL } from "@/lib/saju/compat";
import { COMPAT_SECTION_TITLES, COMPAT_SECTION_SUBTITLES } from "@/lib/saju/sections";
import { track } from "@/lib/analytics";
import { SajuAccent } from "@/components/saju-ui";
import { HANJI, HANJI_BOX, HANJI_TYPE, HanjiChapter, HanjiLead, HanjiNote, hanjiButton, hanjiField, hanjiFieldLabel, hanjiFold } from "@/components/saju-hanji";
import type { InviteCreateResponse } from "@/app/api/saju/compat/invite/route";
import { InviteShareActions } from "./saju-invite-share";
import {
  CompatPersonInput, CompatPlainSection, CompatLockedGate, CompatPair, CompatPart, CompatReadingSection, CompatShell, GoldButton,
  COMPAT_ALERT, COMPAT_PERSON_DEFAULTS, compatFormError, compatHourMinute, type CompatPersonForm,
} from "./saju-compat-ui";
import { BirthDateInput } from "./saju-birth-input";
import { chemiOf } from "@/lib/saju/chemi";
import { iljuCard, iljuOgPath } from "@/lib/saju/ilju";
import type { Stem, Branch } from "@/lib/saju/constants";

/** 좋은 것 강조 — 보낸 사람 일간 오행 색 하나 (SajuAccent 가 정한다) */
const ACCENT = 'var(--sj-accent, var(--sj-gold))';

type PersonForm = CompatPersonForm;
const DEFAULTS: PersonForm = { ...COMPAT_PERSON_DEFAULTS };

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
  return { year, month, day, ...compatHourMinute(f), sex: f.sex as 'male' | 'female', longitudeE: 127.0, dayBoundaryRule: 'midnight' as const, name: f.name.trim() || undefined };
}

/** 보낸 사람이 공유한 일주 카드 그대로 — 받은 사람이 "이 사람 카드" 를 먼저 본다 */
function SenderCard({ v }: { v: InvitePublicView }) {
  const c = iljuCard(v.inviter.stem as Stem, v.inviter.branch as Branch);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={iljuOgPath(c.stem, c.branch)} alt={`${c.nickname} ${c.pillar}일주 카드`}
      style={{ display: 'block', width: '100%', aspectRatio: '1200 / 630', border: `1px solid ${HANJI.rule}` }} />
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
  return (
    <div style={{ ...HANJI_BOX, padding: '26px 18px 18px', textAlign: 'center' }}>
      <p style={{ ...HANJI_TYPE.desc, margin: 0 }}>{nameA}님이랑 나</p>
      <p style={{ margin: '6px 0 0', fontFamily: HANJI.serif, fontSize: 64, fontWeight: 700, color: ACCENT, lineHeight: 1.1, fontVariantNumeric: 'tabular-nums' }}>
        <span style={{ fontSize: 22, marginRight: 10, color: HANJI.ink2 }}>케미</span>{shown}<span style={{ fontSize: 26, marginLeft: 2 }}>%</span>
      </p>
      <p style={{ ...HANJI_TYPE.title, margin: '12px 0 0' }}>{ch.line}</p>
      <p style={{ ...HANJI_TYPE.desc, margin: '8px 0 0', fontWeight: 700 }}>{ch.level}</p>
      <CaptureMark align="center" style={{ marginTop: 14 }} />
    </div>
  );
}

type Extras = Pick<InvitePreviewResponse, 'situations' | 'roles'>;

// ── 상황별 궁합 + 술자리 역할 (규칙 엔진만) ──
function SituationsBlock({ x, nameA }: { x: Extras; nameA: string }) {
  const best = bestSituation(x.situations).key;
  const bestLabel = x.situations.find(s => s.key === best)?.label ?? '';
  return (
    <>
      <CompatPart>
        <HanjiChapter mark="場面" title="상황별로 보면" />
        <HanjiLead>가장 잘 맞는 자리는 {bestLabel}</HanjiLead>
        <div style={{ marginTop: 20 }}>
          {x.situations.map((s, i) => (
            <div key={s.key} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', alignItems: 'baseline', gap: 12, marginTop: i ? 16 : 0 }}>
              <div style={{ minWidth: 0 }}>
                <p style={{ ...HANJI_TYPE.strong, margin: 0, fontWeight: 700 }}>{s.label}</p>
                <p style={{ ...HANJI_TYPE.desc, margin: '2px 0 0' }}>{s.line}</p>
              </div>
              <span style={{ ...HANJI_TYPE.value, color: s.key === best ? ACCENT : HANJI.ink, fontVariantNumeric: 'tabular-nums' }}>{s.pct}%</span>
            </div>
          ))}
        </div>
      </CompatPart>
      <CompatPart>
        <HanjiChapter mark="酒席" title="술자리에서는" />
        <HanjiLead>{nameA}님은 {x.roles.a.label}, 나는 {x.roles.b.label}</HanjiLead>
        <div style={{ marginTop: 20 }}>
          {([[nameA, x.roles.a], ['나', x.roles.b]] as const).map(([who, r], i) => (
            <div key={i} style={{ marginTop: i ? 16 : 0 }}>
              <p style={{ ...HANJI_TYPE.strong, margin: 0, fontWeight: 700 }}>{who} <span style={{ ...HANJI_TYPE.tail, marginLeft: 6, fontWeight: 400 }}>{r.nickname}</span></p>
              <p style={{ ...HANJI_TYPE.desc, margin: '2px 0 0' }}>{r.line}</p>
            </div>
          ))}
        </div>
        <CaptureMark style={{ marginTop: 12 }} />
      </CompatPart>
    </>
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
    <CompatPart>
      <HanjiChapter mark="招待" title="내 링크" />
      <HanjiLead sub={mine ? '받은 사람이 생일을 넣으면 나와의 케미가 바로 나와요. 내 생년월일은 보이지 않아요.' : '방금 넣은 생일로 내 링크를 만들어요. 친구들이 누군지 알아보게 이름을 적어 주세요.'}>
        {mine ? '보낼 내 링크 완성' : '나도 단톡방에 보내기'}
      </HanjiLead>
      <div style={{ marginTop: 20 }}>
        {mine
          ? <InviteShareActions path={mine.path} hookLine={mine.hook.line} place="invite_received" />
          : (
            <>
              <label htmlFor="iv-pass-name" style={hanjiFieldLabel()}>이름이나 별명 <span style={{ fontWeight: 400, color: HANJI.ink3 }}>· 비워 둬도 링크는 만들어져요</span></label>
              <input id="iv-pass-name" type="text" value={name} maxLength={10} placeholder="예) 하늘"
                onChange={e => setName(e.target.value)} style={{ ...hanjiField(), marginBottom: 10 }} />
              <button type="button" onClick={make} disabled={busy} style={{ ...hanjiButton(false), width: '100%', opacity: busy ? 0.6 : 1 }}>{busy ? '만드는 중이에요' : '내 링크 만들기'}</button>
            </>
          )}
      </div>
      {err && <p role="alert" style={{ ...COMPAT_ALERT, marginTop: 10 }}>{err}</p>}
      <button type="button" onClick={() => {
          saveGroupMe({ year: +form.year, month: +form.month, day: +form.day, name: name.trim() || undefined });
          window.location.href = '/saju/group';
        }}
        style={{ ...hanjiFold(), margin: '10px auto 0', textDecoration: 'underline', textUnderlineOffset: 3 }}>
        여럿이면 단톡방 궁합이 더 재밌어요
      </button>
    </CompatPart>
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
  // 입력으로 돌아간 뒤 늦게 온 응답은 버린다
  const run = useRef(0);
  const [restore, setRestore] = useState<false | 'accept' | 'preview'>(false);
  const [more, setMore] = useState(false);
  const needSex = invite?.relation === 'lover' || invite?.relation === 'spouse';

  // 결과 주소(?r=1)면 남겨 둔 생일로 되살린다 (lib/saju/viewing.ts).
  // 수락은 되돌릴 수 없는 일이라 "로그인하고 풀이 보기" 를 눌러 다녀왔거나(go=1) 결제하고 온 때만 이어서 하고, 나머지는 점수까지만 연다
  const searchParams = useSearchParams();
  const shown = isShown(searchParams);
  useEffect(() => {
    if (!shown) { run.current++; setLoading(false); setAnalysis(null); setResult(null); setExtras(null); }
    else if (analysis || result) return;
    const v = loadView('invite');
    if (v && v.token === token) setForm(v.form);
    if (!shown) return;
    if (!v || v.token !== token) { markShown('replace', false); return; }
    const wantsAccept = loggedIn && (searchParams.get('go') === '1' || !!searchParams.get('order'));
    if (searchParams.get('go')) markShown('replace');
    setRestore(wantsAccept ? 'accept' : 'preview');
  }, [shown, token]); // eslint-disable-line react-hooks/exhaustive-deps

  const preview = useCallback(async (restoring = false) => {
    setError(null);
    const f = withDefaultSex(form, needSex);
    const bad = compatFormError(f);
    const person = toPerson(f);
    if (bad || !person) { setError(bad ?? '생일을 넣어 주세요.'); return; }
    if (!restoring) track('saju_form_submit', { type: 'invite', logged_in: loggedIn });
    saveView('invite', { token, form });
    const mine = ++run.current;
    const left = () => run.current !== mine;
    setLoading(true);
    try {
      const res = await fetch(`/api/saju/compat/invite/${token}/preview`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ person }) });
      const data = await res.json() as InvitePreviewResponse & { error?: string };
      if (left()) return;
      if (!res.ok) { setError(data.error ?? '결과를 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.'); return; }
      setAnalysis(data.analysis);
      if (data.situations && data.roles) setExtras({ situations: data.situations, roles: data.roles });
      markShown('push'); // 이미 결과 주소면 아무 일도 하지 않는다
      if (!restoring) track('saju_preview_view', { type: 'invite' });
    } catch { if (!left()) setError('인터넷 연결이 잠깐 끊겼어요. 다시 눌러 주세요.'); }
    finally { if (!left()) setLoading(false); }
  }, [form, token, loggedIn, needSex]);

  const accept = useCallback(async () => {
    setError(null);
    const f = withDefaultSex(form, needSex);
    const bad = compatFormError(f);
    const person = toPerson(f);
    if (bad || !person) { setError(bad ?? '생년월일을 넣어 주세요.'); return; }
    const mine = ++run.current;
    const left = () => run.current !== mine;
    setLoading(true);
    try {
      const res = await fetch(`/api/saju/compat/invite/${token}/accept`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ person }) });
      const data = await res.json() as CompatResponse & { error?: string; message?: string };
      if (left()) return;
      if (!res.ok) { setError(data.message ?? data.error ?? '풀이를 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.'); return; }
      setResult(data); setAnalysis(data.analysis);
      track('saju_invite_accept', { relation: invite?.relation ?? 'lover' });
      // 로그인하고 바로 수락하면 미리보기를 안 거친다 — 상황별 궁합만 따로 받아 온다 (LLM 없음)
      fetch(`/api/saju/compat/invite/${token}/preview`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ person }) })
        .then((r) => r.ok ? r.json() as Promise<InvitePreviewResponse> : null)
        .then((d) => { if (d?.situations && d.roles) setExtras({ situations: d.situations, roles: d.roles }); })
        .catch(() => { /* 없어도 된다 */ });
    } catch { if (!left()) setError('인터넷 연결이 잠깐 끊겼어요. 다시 눌러 주세요.'); }
    finally { if (!left()) setLoading(false); }
  }, [form, token, invite, needSex]);

  useEffect(() => {
    if (!restore) return;
    setRestore(false);
    if (restore === 'accept') void accept(); else void preview(true);
  }, [restore, accept, preview]);

  function goLogin() {
    track('saju_login_prompt', { type: 'invite' });
    saveView('invite', { token, form });
    router.push(loginHref(`/saju/compat/i/${token}?r=1&go=1`));
  }

  if (!invite) {
    return (
      <CompatShell sub="친구가 보낸 궁합 초대를 여는 화면이에요.">
        <HanjiChapter mark="招待" title="궁합 초대" />
        <HanjiLead sub="링크가 잘못됐거나 지워졌어요. 보낸 사람에게 다시 받아 주세요.">찾을 수 없는 초대 링크</HanjiLead>
        <div style={{ marginTop: 24 }}>
          <button type="button" onClick={() => router.push('/saju/compat')} style={{ ...hanjiButton(false), width: '100%' }}>궁합 직접 보기</button>
        </div>
      </CompatShell>
    );
  }

  const rel = RELATION_LABEL[invite.relation];
  const sender = invite.inviter.name?.trim() || '이 사람';

  return (
    <CompatShell kicker={`宮合 · ${rel} 궁합`} sub="보낸 사람의 일주와 내 생일로 두 사람의 케미를 계산해요.">
      <SajuAccent stem={invite.inviter.stem as Stem}>
        <h2 style={{ ...HANJI_TYPE.title, margin: '0 0 18px' }}>{sender}님이랑 나, 케미 몇 %?</h2>

        <SenderCard v={invite} />

        {invite.expired && (
          <HanjiNote style={{ marginTop: 16, color: HANJI.ink2 }}>초대 기간이 지났어요. 보낸 사람에게 다시 보내 달라고 해 주세요.</HanjiNote>
        )}
        {isInviter && (
          <HanjiNote style={{ marginTop: 16, color: HANJI.ink2 }}>내가 만든 초대예요. 상대가 수락하면 마이페이지에 결과가 올라와요.</HanjiNote>
        )}

        {!invite.expired && !isInviter && !result && (
          <div style={{ marginTop: 28 }}>
            {needSex || more ? (
              <CompatPersonInput idPrefix="iv" label="내 생일" form={form} onChange={setForm} showName={false} />
            ) : (
              <>
                <label htmlFor="iv-birth" style={hanjiFieldLabel()}>내 생일 <span style={{ fontWeight: 400, color: HANJI.ink3 }}>· 양력 숫자 8자리</span></label>
                <BirthDateInput id="iv-birth" year={form.year} month={form.month} day={form.day}
                  onChange={p => setForm({ ...form, ...p })} minYear={1900} inputStyle={hanjiField()} />
                <button type="button" onClick={() => setMore(true)} style={{ ...hanjiFold(), marginTop: 4 }}>
                  태어난 시간·성별도 넣기 <span aria-hidden>▾</span>
                </button>
              </>
            )}
            {!analysis ? (
              <div style={{ marginTop: 18 }}>
                <GoldButton onClick={() => { void preview(); }} disabled={loading}>{loading ? '보는 중이에요' : '케미 보기 · 무료'}</GoldButton>
              </div>
            ) : null}
            {error && !analysis && <p role="alert" style={{ ...COMPAT_ALERT, marginTop: 10 }}>{error}</p>}
            <HanjiNote style={{ marginTop: 10, textAlign: 'center' }}>
              {invite.open ? '로그인 없이 바로 나와요. 내 생일은 보낸 사람에게 안 가요.' : '로그인 없이 바로 나와요. 내 생일은 상대에게 안 보여요.'}
            </HanjiNote>
          </div>
        )}

        {analysis && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} style={{ marginTop: 32 }}>
            <ChemiBlock a={analysis} relation={invite.relation} nameA={sender} />
            <div style={{ marginTop: 14, textAlign: 'center' }}>
              <CompatPair a={analysis.stems} b={analysis.dayBranches} nameA={invite.inviter.name?.trim() || '상대'} nameB="나" />
            </div>
            {extras && <SituationsBlock x={extras} nameA={sender} />}
            <CompatPlainSection analysis={analysis} nameA={invite.inviter.name?.trim() || '상대'} nameB="나" />
            <PassItOn form={withDefaultSex(form, needSex)} relation={invite.relation} />
            {result ? (
              <>
                {/* 계정마다 첫 초대 궁합 하나는 풀이 전체가 무료. 그다음부터는 첫 편까지 열리고 나머지는 내 생일로 산 궁합 풀이가 연다 */}
                <GatedSections reading="compat" numbered={false}
                  sections={nameCompatSections(result.sections, result.textA, '나', invite.inviter.name?.trim() || '상대')}
                  subject={result.readingId ?? result.cacheKey ?? token}
                  person={(() => { const pp = toPerson(withDefaultSex(form, needSex)); return pp ? { year: pp.year, month: pp.month, day: pp.day, hour: pp.hour, minute: pp.minute, sex: pp.sex, longitudeE: pp.longitudeE } : null; })()}
                  onPaid={() => { void accept(); }}
                  onPending={() => { void accept(); }}
                  renderOpen={(s, i) => <CompatReadingSection section={s} index={i} name={COMPAT_SECTION_TITLES[i]} />} />
                <HanjiNote style={{ marginTop: 32, textAlign: 'center' }}>이 결과는 마이페이지에서 다시 볼 수 있어요.</HanjiNote>
                <button type="button" onClick={() => router.push('/saju/full')} style={{ ...hanjiButton(false), width: '100%', marginTop: 12 }}>
                  내 사주도 보기
                </button>
              </>
            ) : (
              <CompatLockedGate titles={COMPAT_SECTION_TITLES} subtitles={COMPAT_SECTION_SUBTITLES}
                heading={`글로 읽는 궁합 풀이 ${COMPAT_SECTION_TITLES.length}편`}
                button={loggedIn ? '풀이 보기' : '카카오로 로그인하고 풀이 보기'} onClick={loggedIn ? accept : goLogin} loading={loading} error={error}
                note={invite.open ? '로그인하면 풀이를 보고 마이페이지에 저장돼요. 처음 받은 초대 궁합은 풀이 전체가 무료예요. 위의 점수와 분석은 로그인 없이 볼 수 있어요.' : '초대받은 궁합은 두 사람 다 볼 수 있어요. 결과를 저장하려면 로그인이 필요해요.'} />
            )}
          </motion.div>
        )}
      </SajuAccent>
    </CompatShell>
  );
}
