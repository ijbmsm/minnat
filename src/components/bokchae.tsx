"use client";

/**
 * 복채 — 사주 풀이는 무료로 열어두고, 마음에 든 사람만 계좌이체로 남기는 선택 섹션.
 *
 * 계좌 정보는 코드에 넣지 않는다. 배포 환경변수로만 받는다:
 *   NEXT_PUBLIC_BOKCHAE_BANK    은행 이름 (예: 카카오뱅크)
 *   NEXT_PUBLIC_BOKCHAE_ACCOUNT 계좌번호
 *   NEXT_PUBLIC_BOKCHAE_HOLDER  예금주
 * 계좌번호가 비어 있으면 섹션 전체가 나오지 않는다.
 *
 * NEXT_PUBLIC_ 값은 빌드 시점에 번들로 박힌다. 값을 바꾸면 다시 배포해야 한다.
 */
import { useState } from "react";
import { track } from "@/lib/analytics";

const INK = {
  card:     'rgba(232,223,200,0.035)',
  cardLine: 'rgba(232,223,200,0.10)',
  ink:      'rgba(232,223,200,0.94)',
  ink70:    'rgba(232,223,200,0.66)',
  ink45:    'rgba(232,223,200,0.42)',
  gold:     '#c2a35b',
};
const SERIF = 'var(--font-noto-serif-kr), "Apple SD Gothic Neo", serif';
const MONO  = 'var(--font-ibm-plex-mono), "Courier New", monospace';

export function bokchaeConfig() {
  const account = (process.env.NEXT_PUBLIC_BOKCHAE_ACCOUNT ?? "").trim();
  if (!account) return null;
  return {
    bank:    (process.env.NEXT_PUBLIC_BOKCHAE_BANK ?? "").trim(),
    account,
    holder:  (process.env.NEXT_PUBLIC_BOKCHAE_HOLDER ?? "").trim(),
  };
}

export function Bokchae({ type }: { type: string }) {
  const cfg = bokchaeConfig();
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState(false);
  if (!cfg) return null;

  const copy = async () => {
    const text = `${cfg.bank} ${cfg.account}`.trim();
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      track('saju_bokchae_copy', { type });
      setTimeout(() => setCopied(false), 2400);
    } catch {
      setOpen(true);
    }
  };

  return (
    <section aria-label="복채" style={{
      marginTop: 18, padding: '20px 18px', borderRadius: 12,
      border: `1px solid ${INK.cardLine}`, background: INK.card,
      display: 'flex', flexDirection: 'column', gap: 10,
    }}>
      <p style={{ margin: 0, fontFamily: MONO, fontSize: 10.5, letterSpacing: 2, color: INK.gold }}>복채 · 선택</p>
      <p style={{ margin: 0, fontFamily: SERIF, fontSize: 15.5, fontWeight: 600, color: INK.ink }}>
        풀이가 마음에 드셨다면 복채를 놓고 가셔도 좋습니다
      </p>
      <p style={{ margin: 0, fontFamily: SERIF, fontSize: 13, lineHeight: 1.7, color: INK.ink45 }}>
        사주 풀이는 지금 모두 무료입니다. 복채는 서버와 AI 비용에 보태지고, 안 내셔도 보시는 내용은 똑같습니다.
      </p>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 4 }}>
        <button type="button" onClick={copy}
          style={{ padding: '10px 16px', borderRadius: 10, border: 'none', cursor: 'pointer',
            background: INK.gold, color: '#1a140c', fontFamily: SERIF, fontSize: 13.5, fontWeight: 600 }}>
          {copied ? '계좌번호를 복사했어요' : '계좌번호 복사'}
        </button>
        <button type="button" onClick={() => setOpen(v => !v)}
          style={{ padding: '10px 14px', borderRadius: 10, border: `1px solid ${INK.cardLine}`, cursor: 'pointer',
            background: 'transparent', color: INK.ink70, fontFamily: SERIF, fontSize: 13 }}>
          {open ? '계좌 접기' : '계좌 보기'}
        </button>
      </div>
      {open && (
        <p style={{ margin: 0, fontFamily: MONO, fontSize: 13, color: INK.ink70, userSelect: 'all' }}>
          {cfg.bank} {cfg.account}{cfg.holder ? ` (${cfg.holder})` : ''}
        </p>
      )}
    </section>
  );
}
