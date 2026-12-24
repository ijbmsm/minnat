"use client";

/**
 * 태어난 시간 고르는 표 — 시진 열두 칸 (한자 크게 + 한글 이름 + 시계 시각) + "모름".
 * 2026-12-23 사용자: "시간대 클릭해서 쓰는 게 더 예쁘다, 한자로 쓰고 한글로도 표기".
 * 입력칸과 헷갈리지 않게 낱칸 테두리를 두지 않는다 — 이어진 괘선 표 한 장, 고른 칸만 먹색 ("입력하는 건가 헷갈린다").
 * 칸 수는 놓인 자리의 폭에 맞춘다 (칸 하나 96px 안팎 — 시각 글자가 옆 칸과 붙지 않게).
 * 쓰는 곳: 사주 입력 화면(saju-page), 2027 새해 운세(saju-2027-report-page).
 */
import { HANJI } from "@/components/saju-hanji";

/** 시진(두 시간 단위) — 한국 시계 기준 창과 가운데 시각. 자시는 밤·새벽으로 나눠 날짜가 헷갈리지 않게 */
export const SIJIN: { name: string; hanja: string; range: string; h: string; m: string }[] = [
  { name: '자시 밤', hanja: '子', range: '23:30~24:00', h: '23', m: '45' },
  { name: '자시 새벽', hanja: '子', range: '0:00~1:30', h: '0', m: '45' },
  { name: '축시', hanja: '丑', range: '1:30~3:30', h: '2', m: '30' },
  { name: '인시', hanja: '寅', range: '3:30~5:30', h: '4', m: '30' },
  { name: '묘시', hanja: '卯', range: '5:30~7:30', h: '6', m: '30' },
  { name: '진시', hanja: '辰', range: '7:30~9:30', h: '8', m: '30' },
  { name: '사시', hanja: '巳', range: '9:30~11:30', h: '10', m: '30' },
  { name: '오시', hanja: '午', range: '11:30~13:30', h: '12', m: '30' },
  { name: '미시', hanja: '未', range: '13:30~15:30', h: '14', m: '30' },
  { name: '신시', hanja: '申', range: '15:30~17:30', h: '16', m: '30' },
  { name: '유시', hanja: '酉', range: '17:30~19:30', h: '18', m: '30' },
  { name: '술시', hanja: '戌', range: '19:30~21:30', h: '20', m: '30' },
  { name: '해시', hanja: '亥', range: '21:30~23:30', h: '22', m: '30' },
];

/** 넣은 시각이 어느 시진 칸인지 (SIJIN 의 순서) */
export function sijinIndex(hour: string, minute: string): number | null {
  if (hour === '') return null;
  const h = parseInt(hour, 10);
  if (isNaN(h) || h < 0 || h > 23) return null;
  const t = h * 60 + (parseInt(minute, 10) || 0);
  if (t >= 1410) return 0;
  if (t < 90) return 1;
  return 2 + Math.floor((t - 90) / 120);
}

/** 시각이 속한 칸의 값 ("시:분", 칸 가운데 시각). 기억해 둔 생일을 표에 표시할 때 */
export function sijinValueOf(hour: number, minute: number): string {
  const i = sijinIndex(String(hour), String(minute)) ?? 0;
  return `${SIJIN[i].h}:${SIJIN[i].m}`;
}

/** 표에서 고른 값("시:분" | "x" | "") → 계산에 넘길 시·분. 모름·안 고름이면 시 null */
export function sijinTime(v: string): { hour: number | null; minute: number } {
  if (v === "" || v === "x") return { hour: null, minute: 0 };
  const [h, m] = v.split(":").map(n => parseInt(n, 10));
  return { hour: Number.isFinite(h) ? h : null, minute: Number.isFinite(m) ? m : 0 };
}

/** picked = SIJIN 의 순서(고른 칸), unknown = "모름" 을 골랐는지 */
export function SijinChart({ picked, unknown, onPick, onUnknown, labelledBy, unknownNote = "시간 없이 보기" }: {
  picked: number | null; unknown: boolean; onPick: (h: string, m: string) => void; onUnknown: () => void; labelledBy?: string; unknownNote?: string;
}) {
  const cell = (on: boolean): React.CSSProperties => ({
    display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 3,
    minHeight: 82, padding: "8px 2px", margin: 0, border: "none", borderRadius: 0, cursor: "pointer", textAlign: "center",
    boxShadow: `inset -1px -1px 0 ${HANJI.rule}`, background: on ? HANJI.ink : "transparent",
  });
  return (
    <div role="group" aria-labelledby={labelledBy} aria-label={labelledBy ? undefined : "태어난 시간대"}
      style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(96px, 24%), 1fr))", borderTop: `3px double ${HANJI.ruleStrong}`, borderBottom: `3px double ${HANJI.ruleStrong}`, overflow: "hidden" }}>
      {SIJIN.map((z, i) => {
        const on = !unknown && picked === i;
        return (
          <button key={z.range} type="button" aria-pressed={on} aria-label={`${z.name} ${z.range}`} onClick={() => onPick(z.h, z.m)} style={cell(on)}>
            <span aria-hidden style={{ fontFamily: HANJI.serif, fontSize: 26, fontWeight: 700, lineHeight: 1, color: on ? HANJI.paperLight : HANJI.ink }}>{z.hanja}</span>
            <span style={{ fontFamily: HANJI.sans, fontSize: 13.5, fontWeight: 700, lineHeight: 1.3, color: on ? HANJI.paperLight : HANJI.ink }}>{z.name}</span>
            <span style={{ fontFamily: HANJI.sans, fontSize: 12, lineHeight: 1.3, color: on ? "rgba(250,247,240,0.72)" : HANJI.ink3, fontVariantNumeric: "tabular-nums" }}>{z.range}</span>
          </button>
        );
      })}
      <button type="button" aria-pressed={unknown} onClick={onUnknown} style={cell(unknown)}>
        <span style={{ fontFamily: HANJI.serif, fontSize: 16, fontWeight: 700, lineHeight: 1.6, color: unknown ? HANJI.paperLight : HANJI.ink2 }}>모름</span>
        <span style={{ fontFamily: HANJI.sans, fontSize: 12, lineHeight: 1.3, color: unknown ? "rgba(250,247,240,0.72)" : HANJI.ink3 }}>{unknownNote}</span>
      </button>
    </div>
  );
}
