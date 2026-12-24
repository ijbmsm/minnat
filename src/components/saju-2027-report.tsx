/**
 * 2027 새해 운세 화면 조각 — 열두 달 막대, 새해 운세 본문, 바깥 틀.
 *
 * 한지 디자인 (2026-12-24, docs/saju-hanji-spec.md): 먹색 머리 + 한지 기둥(Report2027Frame), 편은 붓 자국과 붉은 표식으로 나누고
 * 흰 카드를 두르지 않는다. 테두리 칸은 맨 위 요약 하나(겹테두리). 서버 화면(샘플)에서도 쓰므로 훅·컨텍스트를 넣지 않는다.
 * PC(≥900px)에서는 열두 달을 두 줄로 펼친다.
 */
import { SajuAccent, SajuKeywords } from "./saju-ui";
import {
  HANJI, HANJI_BLOCK, HANJI_EL, HANJI_FRAME, HANJI_NUMERAL, HANJI_TYPE, HanjiPage,
  HanjiAction, HanjiChapter, HanjiDivider, HanjiMeter, HanjiTable, HanjiTag, hanjiCell, tintedAnimal,
} from "./saju-hanji";
import { INK, mix } from "@/lib/saju-ink";
import { REPORT_DOMAINS, REPORT_DOMAIN_LABEL, factIndex, type Report2027Chart, type Report2027Data, type ReportDomain } from "@/lib/saju/report2027";
import { STEM_DATA, BRANCH_DATA, type Element } from "@/lib/saju/constants";
import { seyunPillar } from "@/lib/saju/chart";
import { OhaengStackBar } from "./saju-rich";
import type { Line, Report2027Text } from "@/lib/saju/report2027-prompt";
import { BodyPanel, Calendar2027, DaeunTable, MonthTable, PillarTable } from "./saju-2027-detail";
import { TONE_GRADE } from "@/lib/saju/writing-standard";
import { lowLabel, topLabel } from "@/lib/saju/verdict";

export const SERIF = 'var(--font-noto-serif-kr), "Apple SD Gothic Neo", serif';
export const SANS = 'var(--font-sans), "Apple SD Gothic Neo", sans-serif';

const TONE_WORD: Record<string, string> = TONE_GRADE;

/**
 * 바깥 틀 — 먹색 머리(화면 끝까지) + 한지 기둥. 입구·결제한 풀이·샘플이 같이 쓴다.
 * 사이트 테마와 상관없이 한지색이다 (data-theme="light" + HANJI_VARS 로 안에 든 옛 부품도 밝게).
 */
export function Report2027Frame({ children, title = "2027 새해 운세", sub, wide = false }: { children: React.ReactNode; title?: string; sub?: React.ReactNode; wide?: boolean }) {
  return <HanjiPage title={title} kicker="丁未年 · 붉은 양의 해" sub={sub} wide={wide}>{children}</HanjiPage>;
}

/** 열두 달 막대 — 가장 높은 두 달은 금색, 가장 낮은 달은 숫자만 진하게 */
export function MonthBars({ totals, best, worst, caption }: { totals: number[]; best: number[]; worst: number; caption?: string }) {
  const max = Math.max(...totals, 60), min = Math.min(...totals, 40);
  const h = (v: number) => 18 + ((v - min) / Math.max(1, max - min)) * 82;
  return (
    <figure style={{ margin: 0 }} aria-label={caption ?? "2027 열두 달 흐름"}>
      <div role="img" aria-label={totals.map((v, i) => `${i + 1}월 ${v}점`).join(", ")}
        style={{ display: "grid", gridTemplateColumns: "repeat(12, 1fr)", gap: 4, alignItems: "end", height: 132 }}>
        {totals.map((v, i) => {
          const m = i + 1, good = best.includes(m), bad = m === worst;
          return (
            <div key={m} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, height: "100%", justifyContent: "flex-end" }}>
              <span style={{ fontFamily: SANS, fontSize: 12, fontWeight: good || bad ? 700 : 500, color: good ? INK.accent : bad ? INK.ink : INK.ink45 }}>{v}</span>
              <div style={{ width: "100%", maxWidth: 26, height: `${h(v)}%`, borderRadius: 1,
                background: good ? INK.accent : bad ? INK.ink45 : INK.cardLine }} />
            </div>
          );
        })}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(12, 1fr)", gap: 4, marginTop: 6 }}>
        {totals.map((_, i) => (
          <span key={i} style={{ textAlign: "center", fontFamily: SANS, fontSize: 12, color: best.includes(i + 1) ? INK.accent : INK.ink45, fontWeight: best.includes(i + 1) ? 700 : 400 }}>{i + 1}월</span>
        ))}
      </div>
      {caption && <figcaption style={{ marginTop: 8, fontFamily: SANS, fontSize: 13.5, color: INK.ink70, textAlign: "center", wordBreak: "keep-all" }}>{caption}</figcaption>}
    </figure>
  );
}

function Why({ line, facts }: { line: Line; facts: Map<string, { text: string }> }) {
  const list = line.b.map(id => facts.get(id)?.text).filter((x): x is string => !!x);
  if (!list.length) return null;
  return (
    <details style={{ marginTop: 4 }}>
      <summary style={{ cursor: "pointer", fontFamily: SANS, fontSize: 12, color: INK.ink45, listStyle: "none" }}>왜 이렇게 나왔나요 ›</summary>
      <ul style={{ margin: "6px 0 0", padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 3 }}>
        {[...new Set(list)].map(t => <li key={t} style={{ fontFamily: SANS, fontSize: 12, color: INK.ink70, lineHeight: 1.5 }}>· {t}</li>)}
      </ul>
    </details>
  );
}

const P = ({ children, color = HANJI.ink2 }: { children: React.ReactNode; color?: string }) => (
  <p style={{ ...HANJI_TYPE.body, margin: 0, color }}>{children}</p>
);

// 편 안의 덩어리는 칸을 두르지 않는다. 테두리 칸은 맨 위 요약 하나 (값은 saju-hanji.tsx)
const card = HANJI_BLOCK;
const FRAME = HANJI_FRAME;

function Todo({ line }: { line: Line }) {
  return <HanjiAction>{line.t}</HanjiAction>;
}

/** 편 머리 — 붓 자국 → 붉은 한자 표식 + 편 이름 → 한 줄 제목 */
function SectionHead({ id, mark, kicker, title }: { id: string; mark: string; kicker: string; title: string }) {
  return (
    <div id={id} style={{ scrollMarginTop: 72, marginBottom: 20 }}>
      <HanjiDivider />
      <HanjiChapter mark={mark} title={kicker} />
      <h2 style={{ ...HANJI_TYPE.title, margin: "18px 0 0" }}>{title}</h2>
    </div>
  );
}

/** 분야 점수 세 줄 — 달 칸 안에 짧은 막대로 */
function MiniBars({ scores, top }: { scores: Record<ReportDomain, number>; top: ReportDomain }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 12 }}>
      {REPORT_DOMAINS.map(d => (
        <div key={d} style={{ display: "grid", gridTemplateColumns: "44px minmax(0, 1fr)", alignItems: "center", gap: 8 }}>
          {/* 그달 가장 나은 분야는 굵게. 붉은색은 "좋음"(62점) 이상일 때만 — 39점짜리 막대가 붉게 나와 좋은 것처럼 보였다 (2026-12-24 사용자 비평) */}
          <span style={{ ...HANJI_TYPE.tail, color: d === top ? (scores[d] >= 62 ? INK.accent : HANJI.ink) : HANJI.ink3, fontWeight: d === top ? 700 : 400 }}>{REPORT_DOMAIN_LABEL[d]}</span>
          <HanjiMeter value={scores[d]} color={d === top ? (scores[d] >= 62 ? INK.accent : HANJI.ink) : HANJI.ink3} label={scores[d]} />
        </div>
      ))}
    </div>
  );
}

const OH_WORD: Record<Element, string> = { 목: "나무", 화: "불", 토: "흙", 금: "쇠", 수: "물" };

/** 받침 있으면 "이에요", 없으면 "예요" */
function hasBatchim(word: string): boolean {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  return c >= 0 && c <= 11171 && c % 28 !== 0;
}
function iyeyo(word: string): string { return hasBatchim(word) ? "이에요" : "예요"; }

/**
 * 내 2027 운의 바퀴 — 열두 달 점수를 둥근 그림으로 (코드로 그린 SVG, 생성 비용 없음).
 * 1월이 12시 방향, 시계 방향. 좋은 달은 금색, 가장 낮은 달은 진한 회색.
 */
export function FortuneWheel({ totals, best, worst, score, size = 260 }: { totals: number[]; best: number[]; worst: number; score: number; size?: number }) {
  const c = size / 2, r0 = size * 0.2, rMax = size * 0.44;
  const max = Math.max(...totals, 70), min = Math.min(...totals, 30);
  const len = (v: number) => r0 + 8 + ((v - min) / Math.max(1, max - min)) * (rMax - r0 - 8);
  const wedge = (i: number, r: number) => {
    const a0 = (i / 12) * Math.PI * 2 - Math.PI / 2 + 0.035, a1 = ((i + 1) / 12) * Math.PI * 2 - Math.PI / 2 - 0.035;
    const p = (a: number, rr: number) => `${(c + Math.cos(a) * rr).toFixed(2)} ${(c + Math.sin(a) * rr).toFixed(2)}`;
    return `M ${p(a0, r0)} L ${p(a0, r)} A ${r} ${r} 0 0 1 ${p(a1, r)} L ${p(a1, r0)} A ${r0} ${r0} 0 0 0 ${p(a0, r0)} Z`;
  };
  const label = (i: number) => {
    const a = ((i + 0.5) / 12) * Math.PI * 2 - Math.PI / 2, rr = size * 0.485;
    return { x: c + Math.cos(a) * rr, y: c + Math.sin(a) * rr };
  };
  return (
    <svg viewBox={`0 0 ${size} ${size}`} width="100%" style={{ maxWidth: size, display: "block", margin: "0 auto" }} role="img"
      aria-label={`2027 열두 달 점수. ${totals.map((v, i) => `${i + 1}월 ${v}점`).join(", ")}`}>
      <circle cx={c} cy={c} r={rMax + 2} style={{ fill: "none", stroke: INK.hair }} strokeDasharray="2 4" />
      <circle cx={c} cy={c} r={r0 + 8 + ((50 - min) / Math.max(1, max - min)) * (rMax - r0 - 8)} style={{ fill: "none", stroke: INK.cardLine }} />
      {totals.map((v, i) => {
        const m = i + 1, good = best.includes(m), bad = m === worst;
        return <path key={m} d={wedge(i, len(v))} style={{ fill: good ? INK.accent : bad ? INK.ink45 : INK.ink28, opacity: good ? 1 : bad ? 0.9 : 0.55 }} />;
      })}
      {totals.map((_, i) => {
        const { x, y } = label(i), good = best.includes(i + 1);
        return <text key={i} x={x} y={y} textAnchor="middle" dominantBaseline="central" style={{ fontFamily: SANS, fontSize: size * 0.042, fontWeight: good ? 800 : 500, fill: good ? INK.accent : INK.ink45 }}>{i + 1}</text>;
      })}
      <circle cx={c} cy={c} r={r0 - 4} style={{ fill: INK.bgRaise, stroke: INK.cardLine }} />
      <text x={c} y={c - size * 0.03} textAnchor="middle" dominantBaseline="central" style={{ fontFamily: SERIF, fontSize: size * 0.14, fontWeight: 700, fill: INK.accent }}>{score}</text>
      <text x={c} y={c + size * 0.07} textAnchor="middle" dominantBaseline="central" style={{ fontFamily: SANS, fontSize: size * 0.04, fill: INK.ink45 }}>2027 점수</text>
    </svg>
  );
}

/** 내 여덟 글자 — 결과 화면 명식 표와 같은 괘선 표·물들인 동물. 아래에 2027 들어오는 기운 */
function ChartSection({ chart, incoming, part }: { chart: Report2027Chart; incoming: string; part: "incoming" | "basis" }) {
  const { pillars: p } = chart;
  const dm = STEM_DATA[p.day.stem];
  const se = seyunPillar(2027);
  const top = chart.elements.reduce((a, b) => (b.count > a.count ? b : a));
  const zero = chart.elements.filter(e => e.count === 0).map(e => e.el);
  const cols = [
    { name: "시", hanja: "時", p: p.hour ?? null }, { name: "일", hanja: "日", p: p.day, self: true },
    { name: "월", hanja: "月", p: p.month }, { name: "년", hanja: "年", p: p.year },
  ];
  const glyph = (ch: string, ko: string, el: Element) => (
    <div>
      <span style={{ display: "block", fontFamily: HANJI.serif, fontSize: 34, fontWeight: 700, lineHeight: 1.15, color: HANJI_EL[el].ink }}>{ch}</span>
      <span style={{ ...HANJI_TYPE.tail, display: "block", color: HANJI.ink2 }}>{ko} <span style={{ color: HANJI.ink3 }}>{HANJI_EL[el].plain}</span></span>
    </div>
  );
  // 맨 위에는 "2027에 들어오는 기운" 한 칸만 — 여덟 글자 표와 오행은 맨 뒤 "계산 근거" 로 접어 보낸다.
  // 예전엔 표 두 번·오행 두 번을 지나야(두세 화면) 일·돈·연애가 나왔다 (2026-12-24 사용자 비평 3차, 플랜 P4)
  if (part === "incoming") return (
    <section style={{ marginTop: -18 }}>
      <div style={{ display: "grid", gridTemplateColumns: "auto minmax(0, 1fr)", gap: 16, alignItems: "center", padding: "16px 18px", background: HANJI.paperLight }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontFamily: HANJI.serif, fontSize: 30, fontWeight: 700, lineHeight: 1.1, color: HANJI.ink }}>{STEM_DATA[se.stem].hanja}{BRANCH_DATA[se.branch].hanja}</div>
          <div style={HANJI_TYPE.tail}>2027 {se.stem}{se.branch}년</div>
        </div>
        <div>
          <p style={{ ...HANJI_TYPE.tail, margin: 0, color: HANJI.seal, fontWeight: 700 }}>2027에 들어오는 기운</p>
          <p style={{ ...HANJI_TYPE.desc, margin: "4px 0 0", color: HANJI.ink }}>{incoming}</p>
        </div>
      </div>
    </section>
  );
  return (
    <section>
      <SectionHead id="r27-chart" mark="命式" kicker="계산 근거" title="이 풀이는 이 사주로 계산했어요" />
      <details className="group">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 [&::-webkit-details-marker]:hidden" style={{ minHeight: 48 }}>
        <span style={{ ...HANJI_TYPE.strong }}>내 여덟 글자와 다섯 기운 · {p.day.stem}{p.day.branch}일주</span>
        <span aria-hidden className="shrink-0 transition-transform group-open:rotate-45" style={{ ...HANJI_TYPE.head, color: HANJI.ink3, lineHeight: 1 }}>+</span>
      </summary>
      <div className="r27-chart" style={{ marginTop: 14 }}>
        <div style={card}>
          <HanjiTable style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))" }}>
            {cols.map((c, i) => (
              <div key={c.name} style={{ ...hanjiCell({ first: i === 0, self: c.self }), position: "relative", padding: "12px 2px 14px", minHeight: 156, boxSizing: "border-box" }}>
                <div style={{ fontFamily: HANJI.serif, fontSize: 13.5, color: c.self ? HANJI.seal : HANJI.ink3 }}>
                  {c.hanja}<span style={{ ...HANJI_TYPE.tail, marginLeft: 4, color: "inherit" }}>{c.name}주{c.self ? " · 나" : ""}</span>
                </div>
                {c.p ? (
                  <div style={{ marginTop: 10, display: "grid", gap: 8 }}>
                    {glyph(STEM_DATA[c.p.stem].hanja, c.p.stem, STEM_DATA[c.p.stem].element)}
                    {glyph(BRANCH_DATA[c.p.branch].hanja, c.p.branch, BRANCH_DATA[c.p.branch].element)}
                  </div>
                ) : (
                  <div style={{ ...HANJI_TYPE.tail, color: HANJI.ink4, padding: "38px 6px 0" }}>시간 모름</div>
                )}
                {c.self && <span aria-hidden style={{ position: "absolute", top: -3, left: "50%", width: 26, marginLeft: -13, height: 3, background: HANJI.seal }} />}
              </div>
            ))}
          </HanjiTable>
          <div style={{ display: "grid", gridTemplateColumns: "auto minmax(0, 1fr)", gap: 14, alignItems: "center", marginTop: 14 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={tintedAnimal(p.day.stem, p.day.branch)} alt="" width={84} height={84} />
            <p style={{ ...HANJI_TYPE.desc, margin: 0 }}>
              <span style={{ ...HANJI_TYPE.strong, display: "block", fontWeight: 700 }}>나를 나타내는 글자는 <span style={{ color: HANJI_EL[dm.element].ink }}>{p.day.stem}{p.day.branch}</span></span>
              {dm.image}{hasBatchim(dm.image) ? "을" : "를"} 닮은 {OH_WORD[dm.element]} 기운이고, 동물로는 {BRANCH_DATA[p.day.branch].animal}{iyeyo(BRANCH_DATA[p.day.branch].animal)}.
              {!p.hour && <span style={{ color: HANJI.ink3 }}> 태어난 시간 없이 계산해서 시주는 비어 있어요.</span>}
            </p>
          </div>
        </div>
        <div style={{ ...card, display: "flex", flexDirection: "column", gap: 18 }}>
          <div>
            <p style={{ ...HANJI_TYPE.strong, margin: "0 0 10px", fontWeight: 700 }}>여덟 글자 속 다섯 기운</p>
            <OhaengStackBar elements={chart.elements} m={false} height={10} />
            <p style={{ ...HANJI_TYPE.desc, margin: "10px 0 0" }}>
              <b style={{ color: HANJI.ink }}>{OH_WORD[top.el]}</b> 기운이 가장 많{zero.length > 0 ? <>고, {zero.map(el => OH_WORD[el]).join("과 ")} 기운은 하나도 없어요</> : "아요"}.
            </p>
          </div>
        </div>
      </div>
      {chart.detail && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16, marginTop: 22 }}>
          {/* 위 표와 같은 여덟 글자를 신살까지 붙여 다시 그리는 표 — 궁금한 사람만 한 번 더 편다 */}
          <details className="group">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 [&::-webkit-details-marker]:hidden" style={{ minHeight: 44 }}>
              <span style={{ ...HANJI_TYPE.desc, color: HANJI.ink2, textDecoration: "underline", textUnderlineOffset: 4, textDecorationColor: HANJI.rule }}>속 글자와 신살까지 보기</span>
            </summary>
          <PillarTable pillars={chart.detail.pillars} />
          {/* 글은 "물이 없다" 는데 표의 속 글자 줄에는 물 글자가 보인다는 지적 — 무엇을 기준으로 세는지 적는다 (2026-12-24 사용자 비평) */}
          <p style={{ margin: "10px 0 0", fontFamily: SANS, fontSize: 12, lineHeight: 1.6, color: INK.ink45, wordBreak: "keep-all" }}>
            속 글자는 아랫글자 안에 숨어 약하게 깔린 기운이에요. 풀이에서 어떤 기운이 없다고 할 때는 겉으로 드러난 여덟 글자를 기준으로 말해요.
          </p>
          </details>
          <BodyPanel detail={chart.detail} elements={chart.elements} />
        </div>
      )}
      </details>
    </section>
  );
}

export function Report2027Full({ data, text, note, chart }: { data: Report2027Data; text: Report2027Text; note?: string; chart?: Report2027Chart }) {
  const facts = factIndex(data);
  const best = (m: Report2027Data["months"][number]) =>
    REPORT_DOMAINS.reduce((a, d) => (m.scores[d] > m.scores[a] ? d : a), "career" as ReportDomain);
  const topDomain = REPORT_DOMAINS.reduce((a, d) => (data.domains[d].score > data.domains[a].score ? d : a), "career" as ReportDomain);
  const detail = chart?.detail;
  const showDecade = !!(detail?.daeun.length || (text.decade && data.decade));
  const nav: [string, string][] = [
    ["r27-flow", "열두 달 흐름"], ["r27-domains", "일·돈·연애"], ["r27-months", "달마다 할 것"],
    ...(detail ? [["r27-days", "날마다 보기"] as [string, string]] : []),
    ...(showDecade ? [["r27-decade", "10년 흐름"] as [string, string]] : []),
    ...(chart ? [["r27-chart", "계산 근거"] as [string, string]] : []),
  ];
  const titleOf = new Map(text.months.map(mt => [mt.month, mt.title]));
  return (
    <SajuAccent stem={chart?.pillars.day.stem}>
    <article className="r27" style={{ display: "flex", flexDirection: "column", gap: HANJI.sectionPad }}>
      <style>{`
        .r27-months { display: grid; grid-template-columns: 1fr; gap: 40px; }
        .r27-domains { display: grid; grid-template-columns: 1fr; gap: 36px; }
        .r27-hero { display: grid; grid-template-columns: 1fr; gap: 18px; }
        .r27-chart { display: grid; grid-template-columns: 1fr; gap: 26px; }
        .r27-body { display: grid; grid-template-columns: 1fr; gap: 12px; }
        .r27-cal { display: grid; grid-template-columns: 1fr; gap: 12px; align-items: start; }
        @media (max-width: 420px) { .r27-cal-gz { font-size: 10.5px !important; } }
        @media (min-width: 900px) {
          .r27-body { grid-template-columns: repeat(3, 1fr); }
          .r27-cal { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
          .r27-cal-tabs { grid-template-columns: repeat(12, 1fr) !important; }
          .r27-months { grid-template-columns: 1fr 1fr; gap: 44px 48px; }
          .r27-domains { grid-template-columns: repeat(3, 1fr); gap: 36px; }
          .r27-hero { grid-template-columns: minmax(0, 1fr) 280px; align-items: center; }
          .r27-chart { grid-template-columns: 1fr 1fr; gap: 40px; }
        }
      `}</style>

      <header style={FRAME}>
        <div className="r27-hero">
          <div>
            <HanjiTag>나만의 2027 새해 운세</HanjiTag>
            <h2 style={{ margin: "12px 0 0", fontFamily: HANJI.serif, fontSize: "clamp(26px, 6.6vw, 32px)", fontWeight: 700, lineHeight: 1.38, color: HANJI.ink, wordBreak: "keep-all" }}>{text.headline.t}</h2>
            <SajuKeywords style={{ marginTop: 14, fontSize: 14.5 }} items={[
              { text: `${TONE_WORD[data.year1.tone] ?? ""} · 50이 보통` },
              { text: `키워드 ${data.keyword}` },
              { text: `${topLabel("month", 2)} ${data.total.best.join("·")}월`, strong: true },
              { text: `${lowLabel("month", data.months[data.total.worst - 1].tone.total)} ${data.total.worst}월` },
            ]} />
          </div>
          <FortuneWheel totals={data.months.map(m => m.scores.total)} best={data.total.best} worst={data.total.worst} score={data.year1.score} />
        </div>
        <ol style={{ margin: "24px 0 0", padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 12 }}>
          {text.summary.map((l, i) => (
            <li key={i} style={{ display: "grid", gridTemplateColumns: "26px 1fr", gap: 10, alignItems: "baseline" }}>
              <span aria-hidden style={{ fontFamily: HANJI.serif, fontSize: 18, fontWeight: 700, color: HANJI.seal, textAlign: "center" }}>{HANJI_NUMERAL[i] ?? i + 1}</span>
              <P>{l.t}</P>
            </li>
          ))}
        </ol>
      </header>

      {/* 목차 — 알약 버튼 대신 가운뎃점으로 잇는 글자 줄 */}
      <nav aria-label="새해 운세 목차" style={{ marginTop: -18, textAlign: "center", lineHeight: 2.1 }}>
        {nav.map(([id, label], i) => (
          <span key={id}>
            {i > 0 && <span aria-hidden style={{ ...HANJI_TYPE.tail, margin: "0 8px", color: HANJI.ink4 }}>·</span>}
            <a href={`#${id}`} style={{ fontFamily: HANJI.serif, fontSize: 14.5, fontWeight: 600, color: HANJI.ink2, textDecoration: "underline", textDecorationColor: HANJI.rule, textUnderlineOffset: 4, whiteSpace: "nowrap" }}>{label}</a>
          </span>
        ))}
      </nav>

      {chart && <ChartSection chart={chart} incoming={data.year1.incoming} part="incoming" />}

      <section>
        <SectionHead id="r27-flow" mark="流年" kicker="열두 달 흐름" title="언제 오르고 언제 쉬어 가는지" />
        <div style={card}>
          <MonthBars totals={data.months.map(m => m.scores.total)} best={data.total.best} worst={data.total.worst}
            caption={`전체 점수 · 50이 보통 · ${data.total.worst}월이 가장 낮아요`} />
          {/* 한 해 점수(47)와 열두 달 평균(약 54)이 다르다는 지적 — 셈이 다르다는 걸 적어 둔다 (2026-12-24 사용자 비평) */}
          <p style={{ margin: "10px 0 0", fontFamily: SANS, fontSize: 12, lineHeight: 1.6, color: INK.ink45, wordBreak: "keep-all" }}>
            한 해 점수 {data.year1.score}점은 그해 기운만 본 값이에요. 달 점수는 그달 기운을 더 크게 봐서, 열두 달을 평균 내도 한 해 점수와 같지 않아요.
          </p>
          {text.turns.length > 0 && (
            <div style={{ marginTop: 16, paddingTop: 14, borderTop: `1px solid ${INK.hair}`, display: "flex", flexDirection: "column", gap: 4 }}>
              {text.turns.map((l, i) => <P key={i}>{l.t}</P>)}
            </div>
          )}
        </div>
        {detail && (
          <div style={{ marginTop: 12 }}>
            <MonthTable dayStem={chart!.pillars.day.stem} calendar={detail.calendar} best={data.total.best} worst={data.total.worst}
              rows={data.months.map(m => ({ month: m.month, total: m.scores.total, career: m.scores.career, money: m.scores.money, love: m.scores.love, title: titleOf.get(m.month) ?? "" }))} />
          </div>
        )}
      </section>

      <section>
        <SectionHead id="r27-domains" mark="分野" kicker="분야별" title="일 · 돈 · 연애" />
        <div className="r27-domains">
          {REPORT_DOMAINS.map(d => {
            const p = data.domains[d], t = text.domains[d];
            const lead = d === topDomain;
            return (
              <div key={d} style={{ ...card, display: "flex", flexDirection: "column" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
                  <div>
                    <p style={{ margin: 0, fontFamily: SANS, fontSize: 14.5, fontWeight: 800, color: lead ? INK.accent : INK.ink70 }}>{REPORT_DOMAIN_LABEL[d]}</p>
                    <p style={{ margin: "2px 0 0", fontFamily: SANS, fontSize: 12, color: INK.ink45 }}>{TONE_WORD[p.tone]}{lead ? " · 2027년 가장 센 분야" : ""}</p>
                  </div>
                  <span style={{ fontFamily: SERIF, fontSize: 38, fontWeight: 700, lineHeight: 1, color: lead ? INK.accent : INK.ink }}>{p.score}</span>
                </div>
                <h3 style={{ margin: "14px 0 8px", fontFamily: SERIF, fontSize: 18, fontWeight: 700, lineHeight: 1.4, wordBreak: "keep-all" }}>{t.title}</h3>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {t.lines.map((l, i) => <P key={i}>{l.t}</P>)}
                </div>
                <SajuKeywords style={{ marginTop: 12 }} items={[{ text: `${topLabel("month", 2)} ${p.best.join("·")}월`, strong: true }, { text: `${lowLabel("month", data.months[p.worst - 1].tone[d])} ${p.worst}월` }]} />
                <div style={{ marginTop: "auto" }}><Todo line={t.todo} /></div>
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <SectionHead id="r27-months" mark="月運" kicker="달마다 할 것" title="열두 달 계획표" />
        <div className="r27-months">
          {text.months.map(mt => {
            const m = data.months[mt.month - 1];
            const top = best(m);
            // 등급 말과 순위 말을 가른다 — "조심할 달" 은 조심 등급인 달 전부, 가장 낮은 달이 보통 등급이면 "가장 낮은 달" (verdict.ts)
            const good = data.total.best.includes(mt.month);
            const bad = m.tone.total === "주의" || data.total.worst === mt.month;
            const badWord = m.tone.total === "주의" ? "조심할 달" : "가장 낮은 달";
            return (
              <div key={mt.month} style={card}>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <span style={{ flex: "0 0 auto", minWidth: 52, fontFamily: HANJI.serif, fontSize: 38, fontWeight: 700, lineHeight: 1, color: good ? INK.accent : HANJI.ink }}>
                    {mt.month}<span style={{ fontSize: 16, marginLeft: 2 }}>월</span>
                  </span>
                  <div style={{ minWidth: 0 }}>
                    {(good || bad) && <p style={{ margin: "0 0 2px", fontFamily: SANS, fontSize: 12, fontWeight: 800, color: good ? INK.accent : INK.ink45 }}>{good ? "가장 높은 달" : badWord} · 전체 {m.scores.total}점</p>}
                    {!good && !bad && <p style={{ margin: "0 0 2px", fontFamily: SANS, fontSize: 12, fontWeight: 700, color: INK.ink45 }}>전체 {m.scores.total}점</p>}
                    <p style={{ margin: 0, fontFamily: SERIF, fontSize: 18, fontWeight: 700, lineHeight: 1.4, wordBreak: "keep-all" }}>{mt.title}</p>
                  </div>
                </div>
                <MiniBars scores={m.scores} top={top} />
                <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 4 }}>
                  <P>{mt.line.t}</P>
                  {/* 덧붙임도 본문색으로 — 흐린 회색이라 40대 눈에 읽기 힘들었고, 하필 조심하라는 내용이 흐린 쪽에 있었다 (2026-12-24 사용자 비평 3차) */}
                  {mt.more && <P>{mt.more.t}</P>}
                  {/* 큰 달(가장 높은 두 달·가장 낮은 두 달)에만 붙는 두 문장 */}
                  {mt.deep?.map((x, i) => <P key={i}>{x.t}</P>)}
                </div>
                <Todo line={mt.todo} />
                <Why line={{ t: "", b: [...mt.line.b, ...(mt.more?.b ?? []), ...(mt.deep ?? []).flatMap(x => x.b), ...mt.todo.b].filter(id => !id.endsWith(".score")) }} facts={facts} />
              </div>
            );
          })}
        </div>
      </section>

      {detail && (
        <section>
          <SectionHead id="r27-days" mark="日辰" kicker="날마다 보기" title="2027 365일 달력" />
          <Calendar2027 calendar={detail.calendar} />
        </section>
      )}

      {showDecade && (
        <section>
          <SectionHead id="r27-decade" mark="大運" kicker="10년 흐름 · 대운"
            title={data.decade ? `${data.decade.from}~${data.decade.to}년, ${data.decade.nth}번째 해` : "10년마다 바뀌는 큰 흐름"} />
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {text.decade && data.decade && (
              <div style={card}>
                <P>{text.decade.t}</P>
                <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 14, fontFamily: SANS }}>
                  <div style={{ textAlign: "center" }}>
                    <p style={{ margin: 0, fontSize: 12, color: INK.ink45 }}>지금 10년</p>
                    <p style={{ margin: 0, fontFamily: SERIF, fontSize: 30, fontWeight: 700, color: INK.ink }}>{data.decade.score}</p>
                  </div>
                  <span aria-hidden style={{ fontSize: 22, color: INK.ink28 }}>→</span>
                  <div style={{ textAlign: "center" }}>
                    <p style={{ margin: 0, fontSize: 12, color: INK.ink45 }}>{data.decade.nextFrom}년부터</p>
                    <p style={{ margin: 0, fontFamily: SERIF, fontSize: 30, fontWeight: 700, color: data.decade.nextScore > data.decade.score ? INK.accent : INK.ink }}>{data.decade.nextScore}</p>
                  </div>
                </div>
              </div>
            )}
            {detail && detail.daeun.length > 0 && <DaeunTable rows={detail.daeun} />}
          </div>
        </section>
      )}

      {chart && <ChartSection chart={chart} incoming={data.year1.incoming} part="basis" />}

      <footer style={{ display: "flex", flexDirection: "column", gap: 6, fontFamily: SANS, fontSize: 12, color: INK.ink45, lineHeight: 1.6, wordBreak: "keep-all" }}>
        {note && <p style={{ margin: 0 }}>{note}</p>}
        <p style={{ margin: 0 }}>{data.hourKnown ? "태어난 시간까지 넣어 계산했어요." : "태어난 시간 없이 계산했어요. 시간을 넣으면 좋은 달이 바뀔 수 있어요."} 점수는 전통 명리의 일반 원칙을 단순화한 참고값이에요.</p>
        <p style={{ margin: 0 }}>글은 AI가 썼어요. 문장마다 계산값을 근거로 달게 했고, 계산값과 어긋나는 문장은 자동으로 지웠어요.</p>
      </footer>
    </article>
    </SajuAccent>
  );
}
