"use client";

// 궁합 화면 세 곳(궁합 페이지 · 초대 받은 페이지 · 종합 결과의 궁합 탭)이 같이 쓰는 입력칸·분석·잠금 칸.
// 예전엔 곳마다 따로 만들어 글꼴·기본값·문구가 제각각이었다.
// 2026-12-24: 세 곳 다 한지 화면이다 (docs/saju-hanji-spec.md). 한지 밖에서 부르는 화면이 남아 있는
// GoldButton · CompatPersonInput · CompatPair · CompatPlainPanel 만 옛 갈래를 같이 둔다.

import { INK, mix } from "@/lib/saju-ink";
import { SAJU_CARD_FRAME } from "@/components/saju-ui";
import { useContext, useState, type CSSProperties, type ReactNode } from "react";
import { HanjiCtx } from "@/components/saju-hanji-panel";
import {
  HANJI, HANJI_FRAME, HANJI_NUMERAL, HANJI_TYPE, HanjiAction, HanjiTodos, HanjiChapter, HanjiDivider, HanjiLead, HanjiNote, HanjiPage, HanjiPrice, HanjiRows, HanjiTag,
  hanjiButton, hanjiChoice, hanjiField, hanjiFieldLabel, hanjiFold,
} from "@/components/saju-hanji";
import { compatPlainRows, type PlainTone } from "@/lib/saju/compat-plain";
import { closingTodos, splitReadingBody } from "@/lib/saju/reading-body";
import { priceTag } from "@/lib/saju/paywall/catalog";
import { birthDigitsError, partsToDigits } from "@/lib/saju/birth-date";
import { BirthDateInput } from "./saju-birth-input";
import { SijinChart, sijinIndex } from "./saju-sijin";
import type { CompatAnalysis } from "@/lib/saju/compat";

export const SANS = 'var(--font-sans), "Apple SD Gothic Neo", sans-serif';
export const SERIF = 'var(--font-noto-serif-kr), "Apple SD Gothic Neo", serif';

export type Sex = '' | 'male' | 'female';
export interface CompatPersonForm {
  name: string; year: string; month: string; day: string; hour: string;
  /** 고른 시진의 가운데 분 (SIJIN 의 m). 숫자 칸으로 시만 넣은 옛 화면에서는 빈 값 = 0분 */
  minute: string;
  sex: Sex; unknownHour: boolean;
}
export const COMPAT_PERSON_DEFAULTS: CompatPersonForm = {
  name: '', year: '', month: '', day: '', hour: '', minute: '', sex: '', unknownHour: false,
};

/** 비어 있으면 안내 문구, 다 찼으면 null */
export function compatFormError(f: CompatPersonForm, who = ''): string | null {
  const p = who ? `${who} ` : '';
  const y = parseInt(f.year, 10), m = parseInt(f.month, 10), d = parseInt(f.day, 10);
  if (!y || !m || !d) return `${p}생년월일 8자리를 넣어 주세요.`;
  const dateErr = birthDigitsError(partsToDigits(f), 'solar', { minYear: 1900 });
  if (dateErr) return `${p}${dateErr}`;
  if (!f.unknownHour && f.hour.trim() !== '') {
    const h = parseInt(f.hour, 10);
    if (isNaN(h) || h < 0 || h > 23) return `${p}태어난 시는 0~23 사이로 넣어 주세요.`;
  }
  if (!f.sex) return `${p}성별을 골라 주세요.`;
  return null;
}

/** 계산에 넘길 태어난 시·분. 모름이거나 고르지 않았으면 시는 null, 분은 0 (저장해 둔 옛 폼에는 minute 이 없을 수 있다) */
export function compatHourMinute(f: CompatPersonForm): { hour: number | null; minute: number } {
  if (f.unknownHour || f.hour.trim() === '') return { hour: null, minute: 0 };
  const h = parseInt(f.hour, 10);
  if (isNaN(h)) return { hour: null, minute: 0 };
  return { hour: h, minute: parseInt(f.minute ?? '', 10) || 0 };
}

const MAXLEN: Record<'hour', number> = { hour: 2 };

/** 좋은 것 강조 — 이 사람 일간 오행 색 하나 */
const ACCENT = 'var(--sj-accent, var(--sj-gold))';

/** 한지 화면의 오류 문구 */
export const COMPAT_ALERT: CSSProperties = { ...HANJI_TYPE.desc, margin: 0, textAlign: 'center', color: HANJI.seal };

/** 궁합 화면 바깥 틀 — 먹색 머리 + 한지 기둥. 안에 든 옛 공용 부품도 한지 모양으로 그린다 */
export function CompatShell({ sub, kicker = '宮合', wide = false, fill = true, children }: {
  sub?: ReactNode; kicker?: ReactNode; wide?: boolean; fill?: boolean; children: ReactNode;
}) {
  return (
    <HanjiCtx.Provider value={true}>
      <HanjiPage title="궁합" kicker={kicker} sub={sub} wide={wide} fill={fill}>{children}</HanjiPage>
    </HanjiCtx.Provider>
  );
}

/** 편 하나 — 첫 편이 아니면 위에 붓 자국. 편 안은 여백으로만 나눈다 */
export function CompatPart({ first = false, children, style }: { first?: boolean; children: ReactNode; style?: CSSProperties }) {
  return (
    <section style={{ minWidth: 0, paddingTop: first ? 0 : HANJI.sectionPad, ...style }}>
      {!first && <HanjiDivider />}
      {children}
    </section>
  );
}

/** 한 사람 입력칸. 한지 화면에서는 태어난 시간을 시진 표에서 고른다 (가운데 시각의 시·분이 폼에 들어간다). */
export function CompatPersonInput({ label, form, onChange, idPrefix, showName = true }: {
  label?: string; form: CompatPersonForm; onChange: (f: CompatPersonForm) => void; idPrefix: string; showName?: boolean;
}) {
  function setHour(raw: string) {
    const v = raw.replace(/\D/g, '').slice(0, MAXLEN.hour);
    onChange({ ...form, hour: v, minute: '', unknownHour: false });
  }

  const hj = useContext(HanjiCtx);
  const hourHelp = form.unknownHour ? '시간 없이 세 기둥으로 계산해요. 점수는 그대로 나와요.' : '24시간으로 적어 주세요. 오후 3시면 15시예요.';

  if (hj) {
    const label2: CSSProperties = { ...hanjiFieldLabel(), margin: '20px 0 6px' };
    const hint: CSSProperties = { fontWeight: 400, color: HANJI.ink3 };
    return (
      <div style={{ minWidth: 0 }}>
        {label && <p style={{ ...HANJI_TYPE.head, margin: '0 0 14px' }}>{label}</p>}

        <label htmlFor={`${idPrefix}-birth`} style={hanjiFieldLabel()}>생년월일 <span style={hint}>· 양력 숫자 8자리</span></label>
        <BirthDateInput
          id={`${idPrefix}-birth`}
          year={form.year} month={form.month} day={form.day}
          onChange={p => onChange({ ...form, ...p })}
          minYear={1900}
          inputStyle={hanjiField()}
        />

        <p id={`${idPrefix}-time`} style={label2}>태어난 시간 <span style={hint}>· 해당하는 때를 눌러 고르세요</span></p>
        <SijinChart picked={sijinIndex(form.hour, form.minute ?? '')} unknown={form.unknownHour} labelledBy={`${idPrefix}-time`} unknownNote="시간 없이 보기"
          onPick={(h, m) => onChange({ ...form, hour: h, minute: m, unknownHour: false })}
          onUnknown={() => onChange({ ...form, unknownHour: true, hour: '', minute: '' })} />
        <HanjiNote style={{ marginTop: 8 }}>
          {form.unknownHour || form.hour === '' ? '시간 없이도 세 기둥으로 점수가 나와요. 시간을 고르면 시주까지 맞춰 봐요.' : '고른 때의 가운데 시각으로 계산해요.'}
        </HanjiNote>

        <p style={label2}>성별</p>
        <div role="radiogroup" aria-label="성별" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          {(['female', 'male'] as const).map(s => {
            const on = form.sex === s;
            return (
              <button key={s} type="button" role="radio" aria-checked={on}
                onClick={() => onChange({ ...form, sex: s })}
                style={{ ...hanjiChoice(on), minHeight: 52, fontFamily: HANJI.serif, fontSize: 16 }}>
                {s === 'male' ? '남자' : '여자'}
              </button>
            );
          })}
        </div>

        {showName && (
          <>
            <label htmlFor={`${idPrefix}-name`} style={label2}>이름 <span style={hint}>· 비워 둬도 계산은 같아요</span></label>
            <input id={`${idPrefix}-name`} type="text" placeholder="결과에 이 이름으로 나와요" value={form.name} maxLength={20}
              onChange={e => onChange({ ...form, name: e.target.value })}
              style={hanjiField()} />
          </>
        )}
      </div>
    );
  }

  const box: React.CSSProperties = {
    position: 'relative', display: 'flex', alignItems: 'center',
    border: `1px solid ${INK.cardLine}`, borderRadius: 2, background: INK.bg, minWidth: 0,
  };
  const inp: React.CSSProperties = {
    width: '100%', minWidth: 0, border: 'none', background: 'transparent', outline: 'none',
    color: INK.ink, fontFamily: SANS, fontSize: 16, padding: '12px 30px 12px 12px',
  };
  const unit: React.CSSProperties = { position: 'absolute', right: 11, fontFamily: SANS, fontSize: 13.5, color: INK.ink45, pointerEvents: 'none' };
  const fieldLabel: React.CSSProperties = { fontFamily: SANS, fontSize: 13.5, fontWeight: 600, color: INK.ink70, margin: '0 0 7px' };
  const dateInput: React.CSSProperties = {
    width: '100%', boxSizing: 'border-box', border: `1px solid ${INK.cardLine}`, borderRadius: 2,
    background: INK.bg, outline: 'none', color: INK.ink, fontFamily: SANS, fontSize: 16, padding: '12px 12px',
  };

  return (
    <div style={{ ...SAJU_CARD_FRAME, padding: '18px 18px 20px' }}>
      {label && <p style={{ margin: '0 0 14px', fontFamily: SANS, fontSize: 14.5, fontWeight: 700, color: INK.ink }}>{label}</p>}

      <label htmlFor={`${idPrefix}-birth`} style={{ ...fieldLabel, display: 'block' }}>생년월일 (양력)</label>
      <BirthDateInput
        id={`${idPrefix}-birth`}
        year={form.year} month={form.month} day={form.day}
        onChange={p => onChange({ ...form, ...p })}
        nextId={form.unknownHour ? undefined : `${idPrefix}-hour`}
        minYear={1900}
        inputStyle={dateInput}
      />

      <p style={{ ...fieldLabel, marginTop: 14 }}>태어난 시</p>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
        <div style={{ width: 110, flexShrink: 0 }}>
          <div style={{ ...box, opacity: form.unknownHour ? 0.4 : 1 }}>
            <input
              id={`${idPrefix}-hour`}
              type="text" inputMode="numeric" autoComplete="off" placeholder="7" aria-label="태어난 시"
              value={form.hour} disabled={form.unknownHour}
              onChange={e => setHour(e.target.value)}
              style={inp}
            />
            <span style={unit}>시</span>
          </div>
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', color: INK.ink70, fontFamily: SANS, fontSize: 14.5, minHeight: 44 }}>
          <input type="checkbox" checked={form.unknownHour}
            onChange={e => onChange({ ...form, unknownHour: e.target.checked, hour: '', minute: '' })}
            style={{ width: 18, height: 18, cursor: 'pointer', accentColor: 'var(--sj-gold)' }} />
          모름
        </label>
      </div>
      <p style={{ margin: '6px 0 0', fontFamily: SANS, fontSize: 12, color: INK.ink45, lineHeight: 1.5 }}>{hourHelp}</p>

      <p style={{ ...fieldLabel, marginTop: 14 }}>성별</p>
      <div role="radiogroup" aria-label="성별" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        {(['male', 'female'] as const).map(s => {
          const on = form.sex === s;
          return (
            <button key={s} type="button" role="radio" aria-checked={on}
              onClick={() => onChange({ ...form, sex: s })}
              style={{
                minHeight: 44, borderRadius: 2, cursor: 'pointer', fontFamily: SANS, fontSize: 14.5, fontWeight: on ? 700 : 500,
                border: `1px solid ${on ? INK.gold : INK.cardLine}`,
                background: on ? mix(INK.gold, 0x1f) : INK.bg, color: on ? INK.ink : INK.ink70,
              }}>
              {s === 'male' ? '남자' : '여자'}
            </button>
          );
        })}
      </div>

      {showName && (
        <>
          <p style={{ ...fieldLabel, marginTop: 14 }}>이름 <span style={{ fontWeight: 400, color: INK.ink45 }}>· 비워 둬도 계산은 같아요</span></p>
          <div style={box}>
            <input type="text" placeholder="결과에 이 이름으로 나와요" value={form.name} maxLength={20}
              onChange={e => onChange({ ...form, name: e.target.value })}
              style={{ ...inp, paddingRight: 12 }} />
          </div>
        </>
      )}
    </div>
  );
}

/** 큰 버튼 — 한지 화면에서는 먹색 주 버튼, 그 밖에서는 금색 */
export function GoldButton({ children, onClick, disabled, pay = false }: { children: React.ReactNode; onClick: () => void; disabled?: boolean; pay?: boolean }) {
  const hj = useContext(HanjiCtx);
  // 한지 화면: 주 버튼은 먹색 면, 돈 내는 버튼만 인주색 (docs/saju-hanji-spec.md §3)
  if (hj) return <button onClick={onClick} disabled={disabled} style={{ ...hanjiButton(pay ? 'pay' : true), width: '100%', whiteSpace: 'normal', wordBreak: 'keep-all', lineHeight: 1.4, padding: '10px 20px', cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.6 : 1 }}>{children}</button>;
  return (
    <button onClick={onClick} disabled={disabled}
      style={{ width: '100%', minHeight: 52, borderRadius: 2, border: 'none', cursor: disabled ? 'default' : 'pointer',
        background: INK.gold, color: INK.onGold, fontFamily: SANS, fontSize: 16, fontWeight: 700,
        opacity: disabled ? 0.6 : 1 }}>
      {children}
    </button>
  );
}

const TONE: Record<PlainTone, { dot: string; word: string }> = {
  good: { dot: 'var(--sj-el-wood)', word: '잘 맞아요' },
  mid:  { dot: INK.ink28, word: '무난해요' },
  care: { dot: 'var(--sj-el-fire)', word: '신경 쓸 점' },
};

/** 두 사람 — 이름(없으면 A/B)과 일주 */
export function CompatPair({ a, b, nameA, nameB }: { a: CompatAnalysis['stems']; b: CompatAnalysis['dayBranches']; nameA: string; nameB: string }) {
  const hj = useContext(HanjiCtx);
  if (hj) {
    return (
      <p style={{ ...HANJI_TYPE.desc, margin: 0 }}>
        <b style={{ color: HANJI.ink }}>{nameA}</b> <span title="태어난 날의 기둥(일주)" style={{ color: HANJI.ink3 }}>{a.a}{b.a}일주</span>
        <span style={{ margin: '0 8px', color: HANJI.ink4 }}>·</span>
        <b style={{ color: HANJI.ink }}>{nameB}</b> <span title="태어난 날의 기둥(일주)" style={{ color: HANJI.ink3 }}>{a.b}{b.b}일주</span>
      </p>
    );
  }
  return (
    <p style={{ margin: 0, textAlign: 'center', fontFamily: SANS, fontSize: 14.5, color: INK.ink70 }}>
      <b style={{ color: INK.ink }}>{nameA}</b> <span title="태어난 날의 기둥(일주)" style={{ color: INK.ink45 }}>{a.a}{b.a}일주</span>
      <span style={{ margin: '0 8px', color: INK.ink28 }}>×</span>
      <b style={{ color: INK.ink }}>{nameB}</b> <span title="태어난 날의 기둥(일주)" style={{ color: INK.ink45 }}>{a.b}{b.b}일주</span>
    </p>
  );
}

/** 엔진 분석을 쉬운 말로 — 한 줄씩, 전문 용어는 아래 작은 글씨로. 한지 화면에서 title 을 비우면 제목 없이 줄만 그린다 */
export function CompatPlainPanel({ analysis, nameA = 'A', nameB = 'B', title = '두 사람은 이래요' }: {
  analysis: CompatAnalysis; nameA?: string; nameB?: string; title?: string;
}) {
  const hj = useContext(HanjiCtx);
  const rows = compatPlainRows(analysis, nameA, nameB);
  if (hj) {
    return (
      <div style={{ minWidth: 0 }}>
        {title && <p style={{ ...HANJI_TYPE.head, margin: '0 0 16px' }}>{title}</p>}
        {rows.map((r, i) => (
          <div key={r.key} style={{ marginTop: i ? 22 : 0 }}>
            <p style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span style={{ ...HANJI_TYPE.strong, fontWeight: 700 }}>{r.label}</span>
              {r.tone === 'care'
                ? <HanjiTag>{TONE.care.word}</HanjiTag>
                : <span style={{ ...HANJI_TYPE.tail, fontWeight: r.tone === 'good' ? 700 : 400, color: r.tone === 'good' ? ACCENT : HANJI.ink3 }}>{TONE[r.tone].word}</span>}
              {/* 이 항목이 총점에 보탠 점수 — "잘 맞아요" 가 셋인데 왜 57점인지가 여기서 보인다 */}
              {(r.points || r.pointsNote) && (
                <span style={{ ...HANJI_TYPE.tail, marginLeft: 'auto', fontVariantNumeric: 'tabular-nums' }}>
                  {r.points ? `${r.points.max}점 중 ${r.points.got}점` : r.pointsNote}
                </span>
              )}
            </p>
            <p style={{ ...HANJI_TYPE.body, margin: '4px 0 0' }}>{r.text}</p>
            <p style={{ ...HANJI_TYPE.sub, margin: '4px 0 0' }}>{r.term}</p>
          </div>
        ))}
      </div>
    );
  }
  return (
    <div style={{ ...SAJU_CARD_FRAME, overflow: 'hidden' }}>
      <p style={{ margin: 0, padding: '16px 18px 12px', fontFamily: SANS, fontSize: 14.5, fontWeight: 700, color: INK.ink }}>{title}</p>
      {rows.map(r => (
        <div key={r.key} style={{ padding: '14px 18px', borderTop: `1px solid ${INK.hair}` }}>
          <p style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8, fontFamily: SANS, fontSize: 13.5, fontWeight: 700, color: INK.ink70 }}>
            <span aria-hidden style={{ width: 8, height: 8, borderRadius: 2, background: TONE[r.tone].dot, flexShrink: 0 }} />
            {r.label}
            <span style={{ fontWeight: 500, color: INK.ink45 }}>· {TONE[r.tone].word}</span>
          </p>
          <p style={{ margin: '6px 0 0', fontFamily: SANS, fontSize: 16, lineHeight: 1.65, color: INK.ink, wordBreak: 'keep-all' }}>{r.text}</p>
          <p style={{ margin: '6px 0 0', fontFamily: SANS, fontSize: 12, lineHeight: 1.5, color: INK.ink45, wordBreak: 'keep-all' }}>{r.term}</p>
        </div>
      ))}
    </div>
  );
}

/** 쉬운 분석 편 — 표식 + 이름 → 한 줄 결론 → 줄마다 쉬운 말과 근거 (계산값만) */
export function CompatPlainSection({ analysis, nameA, nameB, first = false }: { analysis: CompatAnalysis; nameA: string; nameB: string; first?: boolean }) {
  const rows = compatPlainRows(analysis, nameA, nameB);
  const good = rows.filter(r => r.tone === 'good').length;
  const care = rows.filter(r => r.tone === 'care').length;
  return (
    <CompatPart first={first}>
      <HanjiChapter mark="相性" title="두 사람은 이래요" />
      <HanjiLead sub={care > 0 ? `신경 쓸 점은 ${care}가지예요. 아래에서 어디인지 볼 수 있어요.` : '크게 부딪히는 곳은 없어요.'}>
        {good > 0 ? `${rows.length}가지 중 ${good}가지가 잘 맞는 사이` : '맞춰 갈 곳이 더 많은 사이'}
      </HanjiLead>
      {analysis.parts && (
        <HanjiNote style={{ marginTop: 10 }}>
          {analysis.score}점은 아래 네 항목의 점수를 더한 값이에요. 잘 맞는 항목도 만점이 아니면 그만큼 덜 받아요.
        </HanjiNote>
      )}
      <div style={{ marginTop: 24 }}>
        <CompatPlainPanel analysis={analysis} nameA={nameA} nameB={nameB} title="" />
      </div>
    </CompatPart>
  );
}

/** AI 풀이 한 편 — 번호 도장 + 칸 이름 → 제목 → 결론 → 해볼 것 → 왜 이렇게 봤는지(접힘) */
export function CompatReadingSection({ section, index, name }: { section: { label?: string; title: string; body: string; shape?: 'lmr' | 'todos' }; index: number; name?: string }) {
  // 첫 편의 근거는 펼쳐 둔다 — 글자를 보고 썼다는 걸 처음에 한 번 보여 준다
  const [open, setOpen] = useState(index === 0);
  const { lead, why, action } = splitReadingBody(section.body, { shape: section.shape });
  // 풀이 끝의 둘이 해볼 것 세 가지
  if (section.shape === 'todos') return (
    <CompatPart>
      <HanjiChapter mark={HANJI_NUMERAL[index] ?? String(index + 1)} title="해볼 것" />
      <h3 style={{ ...HANJI_TYPE.title, margin: '18px 0 0' }}>{section.title}</h3>
      <HanjiTodos items={closingTodos(section.body)} />
    </CompatPart>
  );
  return (
    <CompatPart>
      <HanjiChapter mark={HANJI_NUMERAL[index] ?? String(index + 1)} title={section.label ?? name ?? '풀이'} />
      <h3 style={{ ...HANJI_TYPE.title, margin: '18px 0 0' }}>{section.title}</h3>
      {lead.map((para, k) => <p key={k} style={{ ...HANJI_TYPE.body, margin: k ? '14px 0 0' : '24px 0 0' }}>{para}</p>)}
      {action && <HanjiAction>{action}</HanjiAction>}
      {why.length > 0 && (
        <div style={{ marginTop: 12 }}>
          <button type="button" onClick={() => setOpen(v => !v)} aria-expanded={open} style={{ ...hanjiFold(), fontSize: 14.5, fontWeight: 600, color: HANJI.ink2, textDecoration: 'underline', textUnderlineOffset: 4, textDecorationColor: HANJI.rule }}>
            왜 이렇게 봤는지 <span aria-hidden>{open ? '▴' : '▾'}</span>
          </button>
          {open && why.map((w, k) => <p key={k} style={{ ...HANJI_TYPE.sub, fontSize: 14.5, color: HANJI.ink2, margin: k ? '8px 0 0' : 0 }}>{w}</p>)}
        </div>
      )}
    </CompatPart>
  );
}

/** 로그인 전 안내 — 이 화면에서 하나뿐인 테두리 칸. 어떤 편이 있는지 이름과 한 줄로 보여 준다 (흐린 가짜 글은 두지 않는다) */
export function CompatLockedGate({ titles, subtitles, heading, note, button, onClick, loading, error }: {
  titles: readonly string[]; subtitles?: readonly string[]; heading: string; note: string; button: string;
  onClick: () => void; loading?: boolean; error?: string | null;
}) {
  return (
    <div style={{ marginTop: HANJI.sectionPad }}>
      <div style={HANJI_FRAME}>
        <p style={{ ...HANJI_TYPE.title, margin: 0 }}>{heading} <HanjiPrice {...priceTag('compat')} style={{ marginLeft: 4 }} /></p>
        <div style={{ marginTop: 12 }}>
          <HanjiRows nameWidth={84} items={titles.map((t, i) => ({ key: t, name: t, desc: subtitles?.[i] ?? '' }))} />
        </div>
        <div style={{ marginTop: 18 }}>
          <GoldButton onClick={onClick} disabled={loading}>{loading ? '잠시만요…' : button}</GoldButton>
        </div>
        {error && <p role="alert" style={{ ...COMPAT_ALERT, marginTop: 10 }}>{error}</p>}
        <HanjiNote style={{ marginTop: 12 }}>{note}</HanjiNote>
      </div>
    </div>
  );
}
