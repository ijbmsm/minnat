"use client";

// 궁합 화면 세 곳(궁합 페이지 · 초대 받은 페이지 · 종합 결과의 궁합 탭)이 같이 쓰는 입력칸·분석·잠금 카드.
// 예전엔 곳마다 따로 만들어 글꼴·기본값·문구가 제각각이었다.

import { INK, mix } from "@/lib/saju-ink";
import { SAJU_CARD_FRAME } from "@/components/saju-ui";
import { useContext } from "react";
import { HanjiCtx } from "@/components/saju-hanji-panel";
import { HANJI, HANJI_TYPE, hanjiButton, hanjiChoice, hanjiField, hanjiFieldLabel } from "@/components/saju-hanji";
import { compatPlainRows, type PlainTone } from "@/lib/saju/compat-plain";
import { birthDigitsError, partsToDigits } from "@/lib/saju/birth-date";
import { BirthDateInput } from "./saju-birth-input";
import type { CompatAnalysis } from "@/lib/saju/compat";

export const SANS = 'var(--font-sans), "Apple SD Gothic Neo", sans-serif';
export const SERIF = 'var(--font-noto-serif-kr), "Apple SD Gothic Neo", serif';

export type Sex = '' | 'male' | 'female';
export interface CompatPersonForm {
  name: string; year: string; month: string; day: string; hour: string; sex: Sex; unknownHour: boolean;
}
export const COMPAT_PERSON_DEFAULTS: CompatPersonForm = {
  name: '', year: '', month: '', day: '', hour: '', sex: '', unknownHour: false,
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

const MAXLEN: Record<'hour', number> = { hour: 2 };

/** 한 사람 입력칸. 숫자는 다 차면 다음 칸으로 넘어간다. */
export function CompatPersonInput({ label, form, onChange, idPrefix, showName = true }: {
  label?: string; form: CompatPersonForm; onChange: (f: CompatPersonForm) => void; idPrefix: string; showName?: boolean;
}) {
  function setHour(raw: string) {
    const v = raw.replace(/\D/g, '').slice(0, MAXLEN.hour);
    onChange({ ...form, hour: v, unknownHour: false });
  }

  const hj = useContext(HanjiCtx);
  const box: React.CSSProperties = hj ? { ...hanjiField(), position: 'relative', display: 'flex', alignItems: 'center', padding: 0, minWidth: 0 } : {
    position: 'relative', display: 'flex', alignItems: 'center',
    border: `1px solid ${INK.cardLine}`, borderRadius: 10, background: INK.bg, minWidth: 0,
  };
  const inp: React.CSSProperties = {
    width: '100%', minWidth: 0, border: 'none', background: 'transparent', outline: 'none',
    color: INK.ink, fontFamily: hj ? HANJI.serif : SANS, fontSize: hj ? 18 : 16, padding: '12px 30px 12px 12px',
  };
  const unit: React.CSSProperties = { position: 'absolute', right: 11, fontFamily: SANS, fontSize: 13, color: INK.ink45, pointerEvents: 'none' };
  const fieldLabel: React.CSSProperties = hj ? { ...hanjiFieldLabel(), margin: '0 0 6px' } : { fontFamily: SANS, fontSize: 13, fontWeight: 600, color: INK.ink70, margin: '0 0 7px' };

  const dateInput: React.CSSProperties = hj ? hanjiField() : {
    width: '100%', boxSizing: 'border-box', border: `1px solid ${INK.cardLine}`, borderRadius: 10,
    background: INK.bg, outline: 'none', color: INK.ink, fontFamily: SANS, fontSize: 16, padding: '12px 12px',
  };

  return (
    <div style={hj ? undefined : { ...SAJU_CARD_FRAME, padding: '18px 18px 20px' }}>
      {label && <p style={hj ? { ...HANJI_TYPE.head, margin: '0 0 14px' } : { margin: '0 0 14px', fontFamily: SANS, fontSize: 15, fontWeight: 700, color: INK.ink }}>{label}</p>}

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
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', color: INK.ink70, fontFamily: SANS, fontSize: 14, minHeight: 44 }}>
          <input type="checkbox" checked={form.unknownHour}
            onChange={e => onChange({ ...form, unknownHour: e.target.checked, hour: '' })}
            style={{ width: 18, height: 18, cursor: 'pointer', accentColor: 'var(--sj-gold)' }} />
          모름
        </label>
      </div>
      <p style={{ margin: '6px 0 0', fontFamily: SANS, fontSize: 12.5, color: INK.ink45, lineHeight: 1.5 }}>
        {form.unknownHour ? '시간 없이 세 기둥으로 계산해요. 점수는 그대로 나와요.' : '24시간으로 적어 주세요. 오후 3시면 15시예요.'}
      </p>

      <p style={{ ...fieldLabel, marginTop: 14 }}>성별</p>
      <div role="radiogroup" aria-label="성별" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        {(['male', 'female'] as const).map(s => {
          const on = form.sex === s;
          return (
            <button key={s} type="button" role="radio" aria-checked={on}
              onClick={() => onChange({ ...form, sex: s })}
              style={hj ? hanjiChoice(on) : {
                minHeight: 44, borderRadius: 10, cursor: 'pointer', fontFamily: SANS, fontSize: 15, fontWeight: on ? 700 : 500,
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
          <p style={{ ...fieldLabel, marginTop: 14 }}>이름 <span style={{ fontWeight: 400, color: INK.ink45 }}>· 없어도 돼요</span></p>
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

/** 금색 큰 버튼 */
export function GoldButton({ children, onClick, disabled, pay = false }: { children: React.ReactNode; onClick: () => void; disabled?: boolean; pay?: boolean }) {
  const hj = useContext(HanjiCtx);
  // 한지 화면: 주 버튼은 먹색 면, 돈 내는 버튼만 인주색 (docs/saju-hanji-spec.md §3)
  if (hj) return <button onClick={onClick} disabled={disabled} style={{ ...hanjiButton(pay ? 'pay' : true), width: '100%', cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.6 : 1 }}>{children}</button>;
  return (
    <button onClick={onClick} disabled={disabled}
      style={{ width: '100%', minHeight: 52, borderRadius: 12, border: 'none', cursor: disabled ? 'default' : 'pointer',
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
  return (
    <p style={{ margin: 0, textAlign: 'center', fontFamily: SANS, fontSize: 14, color: INK.ink70 }}>
      <b style={{ color: INK.ink }}>{nameA}</b> <span title="태어난 날의 기둥(일주)" style={{ color: INK.ink45 }}>{a.a}{b.a}일주</span>
      <span style={{ margin: '0 8px', color: INK.ink28 }}>×</span>
      <b style={{ color: INK.ink }}>{nameB}</b> <span title="태어난 날의 기둥(일주)" style={{ color: INK.ink45 }}>{a.b}{b.b}일주</span>
    </p>
  );
}

/** 엔진 분석을 쉬운 말로 — 한 줄씩, 전문 용어는 아래 작은 글씨로 */
export function CompatPlainPanel({ analysis, nameA = 'A', nameB = 'B', title = '두 사람은 이래요' }: {
  analysis: CompatAnalysis; nameA?: string; nameB?: string; title?: string;
}) {
  const rows = compatPlainRows(analysis, nameA, nameB);
  return (
    <div style={{ ...SAJU_CARD_FRAME, overflow: 'hidden' }}>
      <p style={{ margin: 0, padding: '16px 18px 12px', fontFamily: SANS, fontSize: 15, fontWeight: 700, color: INK.ink }}>{title}</p>
      {rows.map(r => (
        <div key={r.key} style={{ padding: '14px 18px', borderTop: `1px solid ${INK.hair}` }}>
          <p style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8, fontFamily: SANS, fontSize: 13, fontWeight: 700, color: INK.ink70 }}>
            <span aria-hidden style={{ width: 8, height: 8, borderRadius: 4, background: TONE[r.tone].dot, flexShrink: 0 }} />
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

/** 로그인 전 잠금 — 흐린 카드 세 장 + 가운데 안내 카드 (사주 풀이 게이트와 같은 모양) */
export function CompatLockedGate({ titles, subtitles, heading, note, button, onClick, loading, error }: {
  titles: readonly string[]; subtitles?: readonly string[]; heading: string; note: string; button: string;
  onClick: () => void; loading?: boolean; error?: string | null;
}) {
  return (
    <div style={{ position: 'relative' }}>
      <div aria-hidden style={{ display: 'flex', flexDirection: 'column', gap: 10, filter: 'blur(5px)', opacity: 0.45, pointerEvents: 'none', userSelect: 'none' }}>
        {titles.slice(0, 3).map((t, i) => (
          <div key={i} style={{ padding: 18, borderRadius: 10, background: INK.bgRaise, border: `1px solid ${INK.cardLine}` }}>
            <p style={{ fontSize: 12, color: INK.gold, fontFamily: SANS, fontWeight: 600, margin: '0 0 4px' }}>{String(i + 1).padStart(2, '0')} {t}</p>
            <p style={{ fontSize: 16, fontWeight: 600, fontFamily: SERIF, color: INK.ink, margin: '0 0 12px' }}>{subtitles?.[i] ?? ''}</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              {[0, 1, 2, 3].map(k => (
                <span key={k} style={{ display: 'block', height: 11, borderRadius: 3, background: mix(INK.ink, 0x26), width: k === 3 ? '62%' : '100%' }} />
              ))}
            </div>
          </div>
        ))}
      </div>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 4px' }}>
        <div style={{ width: '100%', maxWidth: 420, textAlign: 'center', padding: '22px 18px', ...SAJU_CARD_FRAME, boxShadow: `0 12px 36px ${mix(INK.ink, 0x22)}` }}>
          <p style={{ fontFamily: SERIF, fontSize: 19, fontWeight: 700, color: INK.ink, margin: 0, wordBreak: 'keep-all' }}>{heading}</p>
          <p style={{ fontFamily: SANS, fontSize: 14, color: INK.ink70, margin: '8px 0 14px', lineHeight: 1.6, wordBreak: 'keep-all' }}>{titles.join(' · ')}</p>
          <GoldButton onClick={onClick} disabled={loading}>{loading ? '잠시만요…' : button}</GoldButton>
          {error && <p role="alert" style={{ margin: '10px 0 0', fontFamily: SANS, fontSize: 13, color: '#c0453a' }}>{error}</p>}
          <p style={{ fontFamily: SANS, fontSize: 12.5, color: INK.ink45, margin: '10px 0 0', lineHeight: 1.6, wordBreak: 'keep-all' }}>{note}</p>
        </div>
      </div>
    </div>
  );
}
