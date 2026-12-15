"use client";

// 궁합 화면 세 곳(궁합 페이지 · 초대 받은 페이지 · 종합 결과의 궁합 탭)이 같이 쓰는 입력칸·분석·잠금 카드.
// 예전엔 곳마다 따로 만들어 글꼴·기본값·문구가 제각각이었다.

import { useRef } from "react";
import { INK, mix } from "@/lib/saju-ink";
import { compatPlainRows, type PlainTone } from "@/lib/saju/compat-plain";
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
  if (!y || !m || !d) return `${p}생년월일을 넣어 주세요.`;
  if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return `${p}생년월일을 다시 확인해 주세요.`;
  if (!f.unknownHour && f.hour.trim() !== '') {
    const h = parseInt(f.hour, 10);
    if (isNaN(h) || h < 0 || h > 23) return `${p}태어난 시는 0~23 사이로 넣어 주세요.`;
  }
  if (!f.sex) return `${p}성별을 골라 주세요.`;
  return null;
}

const MAXLEN: Record<'year' | 'month' | 'day' | 'hour', number> = { year: 4, month: 2, day: 2, hour: 2 };

/** 한 사람 입력칸. 숫자는 다 차면 다음 칸으로 넘어간다. */
export function CompatPersonInput({ label, form, onChange, idPrefix, showName = true }: {
  label?: string; form: CompatPersonForm; onChange: (f: CompatPersonForm) => void; idPrefix: string; showName?: boolean;
}) {
  const refs = useRef<Record<string, HTMLInputElement | null>>({});
  const order: ('year' | 'month' | 'day' | 'hour')[] = ['year', 'month', 'day', 'hour'];

  function setNum(k: 'year' | 'month' | 'day' | 'hour', raw: string) {
    const v = raw.replace(/\D/g, '').slice(0, MAXLEN[k]);
    const next = { ...form, [k]: v } as CompatPersonForm;
    if (k === 'hour') next.unknownHour = false;
    onChange(next);
    // 월·일·시는 첫 자리가 2 이상이면(월은 2~9, 일은 4~9, 시는 3~9) 한 자리로 끝난다
    const done = v.length === MAXLEN[k]
      || (k === 'month' && v.length === 1 && +v >= 2)
      || (k === 'day' && v.length === 1 && +v >= 4)
      || (k === 'hour' && v.length === 1 && +v >= 3);
    if (done) {
      const i = order.indexOf(k);
      const nk = order[i + 1];
      if (nk && !(nk === 'hour' && form.unknownHour)) refs.current[nk]?.focus();
    }
  }

  const box: React.CSSProperties = {
    position: 'relative', display: 'flex', alignItems: 'center',
    border: `1px solid ${INK.cardLine}`, borderRadius: 10, background: INK.bg, minWidth: 0,
  };
  const inp: React.CSSProperties = {
    width: '100%', minWidth: 0, border: 'none', background: 'transparent', outline: 'none',
    color: INK.ink, fontFamily: SANS, fontSize: 16, padding: '12px 30px 12px 12px',
  };
  const unit: React.CSSProperties = { position: 'absolute', right: 11, fontFamily: SANS, fontSize: 13, color: INK.ink45, pointerEvents: 'none' };
  const fieldLabel: React.CSSProperties = { fontFamily: SANS, fontSize: 13, fontWeight: 600, color: INK.ink70, margin: '0 0 7px' };

  const num = (k: 'year' | 'month' | 'day' | 'hour', ph: string, u: string, aria: string, disabled = false) => (
    <div style={{ ...box, opacity: disabled ? 0.4 : 1 }}>
      <input
        id={`${idPrefix}-${k}`} ref={el => { refs.current[k] = el; }}
        type="text" inputMode="numeric" autoComplete="off" placeholder={ph} aria-label={aria}
        value={form[k]} disabled={disabled}
        onChange={e => setNum(k, e.target.value)}
        style={inp}
      />
      <span style={unit}>{u}</span>
    </div>
  );

  return (
    <div style={{ border: `1px solid ${INK.cardLine}`, borderRadius: 14, padding: '18px 18px 20px', background: INK.card }}>
      {label && <p style={{ margin: '0 0 14px', fontFamily: SANS, fontSize: 15, fontWeight: 700, color: INK.ink }}>{label}</p>}

      <p style={fieldLabel}>생년월일 (양력)</p>
      <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr 1fr', gap: 8 }}>
        {num('year', '1995', '년', '태어난 년')}
        {num('month', '3', '월', '태어난 월')}
        {num('day', '14', '일', '태어난 일')}
      </div>

      <p style={{ ...fieldLabel, marginTop: 14 }}>태어난 시</p>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
        <div style={{ width: 110, flexShrink: 0 }}>{num('hour', '7', '시', '태어난 시', form.unknownHour)}</div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', color: INK.ink70, fontFamily: SANS, fontSize: 14, minHeight: 44 }}>
          <input type="checkbox" checked={form.unknownHour}
            onChange={e => onChange({ ...form, unknownHour: e.target.checked, hour: '' })}
            style={{ width: 18, height: 18, cursor: 'pointer', accentColor: 'var(--sj-gold)' }} />
          모름
        </label>
      </div>
      <p style={{ margin: '6px 0 0', fontFamily: SANS, fontSize: 12.5, color: INK.ink45, lineHeight: 1.5 }}>
        {form.unknownHour ? '시간 없이 세 기둥으로 봐요. 점수는 그대로 나와요.' : '24시간으로 적어 주세요. 오후 3시면 15시예요.'}
      </p>

      <p style={{ ...fieldLabel, marginTop: 14 }}>성별</p>
      <div role="radiogroup" aria-label="성별" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        {(['male', 'female'] as const).map(s => {
          const on = form.sex === s;
          return (
            <button key={s} type="button" role="radio" aria-checked={on}
              onClick={() => onChange({ ...form, sex: s })}
              style={{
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
export function GoldButton({ children, onClick, disabled }: { children: React.ReactNode; onClick: () => void; disabled?: boolean }) {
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
      <b style={{ color: INK.ink }}>{nameA}</b> <span style={{ color: INK.ink45 }}>{a.a}{b.a}일주</span>
      <span style={{ margin: '0 8px', color: INK.ink28 }}>×</span>
      <b style={{ color: INK.ink }}>{nameB}</b> <span style={{ color: INK.ink45 }}>{a.b}{b.b}일주</span>
    </p>
  );
}

/** 엔진 분석을 쉬운 말로 — 한 줄씩, 전문 용어는 아래 작은 글씨로 */
export function CompatPlainPanel({ analysis, nameA = 'A', nameB = 'B', title = '두 사람은 이래요' }: {
  analysis: CompatAnalysis; nameA?: string; nameB?: string; title?: string;
}) {
  const rows = compatPlainRows(analysis, nameA, nameB);
  return (
    <div style={{ border: `1px solid ${INK.cardLine}`, borderRadius: 14, background: INK.card, overflow: 'hidden' }}>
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
        <div style={{ width: '100%', maxWidth: 420, textAlign: 'center', padding: '22px 18px', borderRadius: 14,
          background: INK.bgRaise, border: `1px solid ${INK.cardLine}`, boxShadow: `0 12px 36px ${mix(INK.ink, 0x22)}` }}>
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
