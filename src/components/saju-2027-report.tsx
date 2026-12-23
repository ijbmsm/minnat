/**
 * 2027 정밀 풀이 화면 조각 — 열두 달 막대, 정밀 풀이 본문.
 *
 * 디자인 규칙: 색은 금색 하나(INK.gold)만 강조로 쓴다. 왼쪽 색 테두리 카드는 쓰지 않는다 —
 * 강조는 글자·숫자·라벨·막대 색으로 한다. 2026-12-23: 칸은 흰 바탕(bgRaise)+얇은 선, 좋은 달·해볼 것만 금색을 옅게 깐다.
 * PC(≥900px)에서는 열두 달을 두 줄로 펼친다.
 */
import { INK, mix } from "@/lib/saju-ink";
import { REPORT_DOMAINS, REPORT_DOMAIN_LABEL, factIndex, type Report2027Chart, type Report2027Data, type ReportDomain } from "@/lib/saju/report2027";
import { STEM_DATA, BRANCH_DATA, type Element } from "@/lib/saju/constants";
import { seyunPillar } from "@/lib/saju/chart";
import { PillarTile, AnimalBadge, EL_VAR } from "./saju-visual";
import { OhaengStackBar } from "./saju-rich";
import type { Line, Report2027Text } from "@/lib/saju/report2027-prompt";
import { BodyPanel, Calendar2027, DaeunTable, MonthTable, PillarTable } from "./saju-2027-detail";

export const SERIF = 'var(--font-noto-serif-kr), "Apple SD Gothic Neo", serif';
export const SANS = 'var(--font-sans), "Apple SD Gothic Neo", sans-serif';

const TONE_WORD: Record<string, string> = { 대길: "아주 좋음", 길: "좋음", 평: "보통", 주의: "조심" };

/** 열두 달 막대 — 좋은 달은 금색, 조심할 달은 숫자만 진하게 */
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
              <span style={{ fontFamily: SANS, fontSize: 11, fontWeight: good || bad ? 700 : 500, color: good ? INK.gold : bad ? INK.ink : INK.ink45 }}>{v}</span>
              <div style={{ width: "100%", maxWidth: 26, height: `${h(v)}%`, borderRadius: 4,
                background: good ? INK.gold : bad ? INK.ink45 : INK.cardLine }} />
            </div>
          );
        })}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(12, 1fr)", gap: 4, marginTop: 6 }}>
        {totals.map((_, i) => (
          <span key={i} style={{ textAlign: "center", fontFamily: SANS, fontSize: 11.5, color: best.includes(i + 1) ? INK.gold : INK.ink45, fontWeight: best.includes(i + 1) ? 700 : 400 }}>{i + 1}월</span>
        ))}
      </div>
      {caption && <figcaption style={{ marginTop: 8, fontFamily: SANS, fontSize: 13, color: INK.ink70, textAlign: "center", wordBreak: "keep-all" }}>{caption}</figcaption>}
    </figure>
  );
}

function Why({ line, facts }: { line: Line; facts: Map<string, { text: string }> }) {
  const list = line.b.map(id => facts.get(id)?.text).filter((x): x is string => !!x);
  if (!list.length) return null;
  return (
    <details style={{ marginTop: 4 }}>
      <summary style={{ cursor: "pointer", fontFamily: SANS, fontSize: 12.5, color: INK.ink45, listStyle: "none" }}>왜 이렇게 나왔나요 ›</summary>
      <ul style={{ margin: "6px 0 0", padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 3 }}>
        {[...new Set(list)].map(t => <li key={t} style={{ fontFamily: SANS, fontSize: 12.5, color: INK.ink70, lineHeight: 1.5 }}>· {t}</li>)}
      </ul>
    </details>
  );
}

const P = ({ children, size = 15.5, color = INK.ink }: { children: React.ReactNode; size?: number; color?: string }) => (
  <p style={{ margin: 0, fontFamily: SANS, fontSize: size, lineHeight: 1.7, color, wordBreak: "keep-all" }}>{children}</p>
);

/** 칸 — 회색 위 회색이 흐리다는 의견(2026-12-23)으로 흰 바탕(bgRaise)에 얇은 선. 왼쪽 색 테두리는 쓰지 않는다 */
const card: React.CSSProperties = { background: INK.card, border: `1px solid ${INK.cardLine}`, borderRadius: 18, padding: "20px 20px" };
const goldTint = mix(INK.gold, 0.08);

function Chip({ children, strong = false }: { children: React.ReactNode; strong?: boolean }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "5px 11px", borderRadius: 999, fontFamily: SANS, fontSize: 13, fontWeight: 700,
      background: strong ? mix(INK.gold, 0.12) : INK.panel, color: strong ? INK.gold : INK.ink70, whiteSpace: "nowrap" }}>{children}</span>
  );
}

function Todo({ line }: { line: Line }) {
  return (
    <div style={{ marginTop: 14, background: goldTint, borderRadius: 12, padding: "12px 14px" }}>
      <p style={{ margin: 0, fontFamily: SANS, fontSize: 12.5, fontWeight: 800, color: INK.gold, letterSpacing: 0.3 }}>해볼 것</p>
      <p style={{ margin: "4px 0 0", fontFamily: SANS, fontSize: 15, lineHeight: 1.6, color: INK.ink, wordBreak: "keep-all" }}>{line.t}</p>
    </div>
  );
}

function SectionHead({ id, kicker, title }: { id?: string; kicker: string; title: string }) {
  return (
    <div id={id} style={{ margin: "0 0 14px", scrollMarginTop: 72 }}>
      <p style={{ margin: 0, fontFamily: SANS, fontSize: 13, fontWeight: 800, color: INK.gold, letterSpacing: 0.3 }}>{kicker}</p>
      <h2 style={{ margin: "4px 0 0", fontFamily: SERIF, fontSize: 24, fontWeight: 700, lineHeight: 1.4, wordBreak: "keep-all" }}>{title}</h2>
    </div>
  );
}

/** 분야 점수 세 줄 — 달 칸 안에 짧은 막대로 */
function MiniBars({ scores, top }: { scores: Record<ReportDomain, number>; top: ReportDomain }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 5, marginTop: 10 }}>
      {REPORT_DOMAINS.map(d => (
        <div key={d} style={{ display: "grid", gridTemplateColumns: "58px 1fr 26px", alignItems: "center", gap: 8, fontFamily: SANS }}>
          <span style={{ fontSize: 12.5, color: INK.ink45 }}>{REPORT_DOMAIN_LABEL[d]}</span>
          <span aria-hidden style={{ height: 6, borderRadius: 3, background: INK.panel, position: "relative", overflow: "hidden" }}>
            <span style={{ position: "absolute", inset: 0, width: `${Math.max(4, Math.min(100, scores[d]))}%`, borderRadius: 3, background: d === top ? INK.gold : INK.ink28 }} />
          </span>
          <span style={{ fontSize: 12.5, fontWeight: 700, textAlign: "right", color: d === top ? INK.gold : INK.ink70 }}>{scores[d]}</span>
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
        return <path key={m} d={wedge(i, len(v))} style={{ fill: good ? INK.gold : bad ? INK.ink45 : INK.ink28, opacity: good ? 1 : bad ? 0.9 : 0.55 }} />;
      })}
      {totals.map((_, i) => {
        const { x, y } = label(i), good = best.includes(i + 1);
        return <text key={i} x={x} y={y} textAnchor="middle" dominantBaseline="central" style={{ fontFamily: SANS, fontSize: size * 0.042, fontWeight: good ? 800 : 500, fill: good ? INK.gold : INK.ink45 }}>{i + 1}</text>;
      })}
      <circle cx={c} cy={c} r={r0 - 4} style={{ fill: INK.bgRaise, stroke: INK.cardLine }} />
      <text x={c} y={c - size * 0.03} textAnchor="middle" dominantBaseline="central" style={{ fontFamily: SERIF, fontSize: size * 0.14, fontWeight: 700, fill: INK.gold }}>{score}</text>
      <text x={c} y={c + size * 0.07} textAnchor="middle" dominantBaseline="central" style={{ fontFamily: SANS, fontSize: size * 0.04, fill: INK.ink45 }}>2027 점수</text>
    </svg>
  );
}

/** 내 여덟 글자 — 기존 사주 결과와 같은 기둥 타일·동물·오행 막대. 아래에 2027 들어오는 기운 */
function ChartSection({ chart, incoming }: { chart: Report2027Chart; incoming: string }) {
  const { pillars: p } = chart;
  const dm = STEM_DATA[p.day.stem];
  const se = seyunPillar(2027);
  const top = chart.elements.reduce((a, b) => (b.count > a.count ? b : a));
  const zero = chart.elements.filter(e => e.count === 0).map(e => e.el);
  return (
    <section>
      <SectionHead id="r27-chart" kicker="내 여덟 글자" title="이 풀이는 이 사주로 계산했어요" />
      <div className="r27-chart">
        <div style={card}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0,1fr))", gap: 6 }}>
            <PillarTile label="시주" stem={p.hour?.stem ?? null} branch={p.hour?.branch ?? null} />
            <PillarTile label="일주 · 나" stem={p.day.stem} branch={p.day.branch} highlight />
            <PillarTile label="월주" stem={p.month.stem} branch={p.month.branch} />
            <PillarTile label="년주" stem={p.year.stem} branch={p.year.branch} />
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 14 }}>
            <AnimalBadge branch={p.day.branch} size={52} />
            <p style={{ margin: 0, fontFamily: SERIF, fontSize: 14.5, lineHeight: 1.6, color: INK.ink70, wordBreak: "keep-all" }}>
              나를 나타내는 글자는 <b style={{ color: EL_VAR[dm.element] }}>{p.day.stem}{p.day.branch}</b>{iyeyo(p.day.branch)}. {dm.image}{hasBatchim(dm.image) ? "을" : "를"} 닮은 기운이고, 동물로는 {BRANCH_DATA[p.day.branch].animal}{iyeyo(BRANCH_DATA[p.day.branch].animal)}.
              {!p.hour && <span style={{ color: INK.ink45 }}> 태어난 시간 없이 계산해서 시주는 비어 있어요.</span>}
            </p>
          </div>
        </div>
        <div style={{ ...card, display: "flex", flexDirection: "column", gap: 16 }}>
          <div>
            <p style={{ margin: "0 0 10px", fontFamily: SANS, fontSize: 13, fontWeight: 800, color: INK.ink70 }}>여덟 글자 속 다섯 기운</p>
            <OhaengStackBar elements={chart.elements} m={false} height={10} />
            <p style={{ margin: "10px 0 0", fontFamily: SANS, fontSize: 13.5, lineHeight: 1.6, color: INK.ink70, wordBreak: "keep-all" }}>
              <b style={{ color: INK.ink }}>{OH_WORD[top.el]}</b> 기운이 가장 많{zero.length > 0 ? <>고, {zero.map(el => OH_WORD[el]).join("과 ")} 기운은 하나도 없어요</> : "아요"}.
            </p>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 92px) 1fr", gap: 12, alignItems: "center", paddingTop: 14, borderTop: `1px solid ${INK.hair}` }}>
            <PillarTile label="2027 정미년" stem={se.stem} branch={se.branch} size="sm" />
            <div>
              <p style={{ margin: 0, fontFamily: SANS, fontSize: 13, fontWeight: 800, color: INK.gold }}>2027에 들어오는 기운</p>
              <p style={{ margin: "4px 0 0", fontFamily: SANS, fontSize: 14.5, lineHeight: 1.6, color: INK.ink, wordBreak: "keep-all" }}>{incoming}</p>
            </div>
          </div>
        </div>
      </div>
      {chart.detail && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 12 }}>
          <PillarTable pillars={chart.detail.pillars} />
          <BodyPanel detail={chart.detail} elements={chart.elements} />
        </div>
      )}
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
    ...(chart ? [["r27-chart", "내 여덟 글자"] as [string, string]] : []),
    ["r27-flow", "열두 달 흐름"], ["r27-domains", "일·돈·연애"], ["r27-months", "달마다 할 것"],
    ...(detail ? [["r27-days", "날마다 보기"] as [string, string]] : []),
    ...(showDecade ? [["r27-decade", "10년 흐름"] as [string, string]] : []),
  ];
  const titleOf = new Map(text.months.map(mt => [mt.month, mt.title]));
  return (
    <article className="r27" style={{ display: "flex", flexDirection: "column", gap: 32 }}>
      <style>{`
        .r27-months { display: grid; grid-template-columns: 1fr; gap: 12px; }
        .r27-domains { display: grid; grid-template-columns: 1fr; gap: 12px; }
        .r27-hero { display: grid; grid-template-columns: 1fr; gap: 18px; }
        .r27-chart { display: grid; grid-template-columns: 1fr; gap: 12px; }
        .r27-body { display: grid; grid-template-columns: 1fr; gap: 12px; }
        .r27-cal { display: grid; grid-template-columns: 1fr; gap: 12px; align-items: start; }
        @media (max-width: 420px) { .r27-cal-gz { font-size: 10.5px !important; } }
        @media (min-width: 900px) {
          .r27-body { grid-template-columns: repeat(3, 1fr); }
          .r27-cal { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
          .r27-cal-tabs { grid-template-columns: repeat(12, 1fr) !important; }
          .r27-months { grid-template-columns: 1fr 1fr; }
          .r27-domains { grid-template-columns: repeat(3, 1fr); }
          .r27-hero { grid-template-columns: minmax(0, 1fr) 280px; align-items: center; }
          .r27-chart { grid-template-columns: 1fr 1fr; }
        }
      `}</style>

      <header style={{ borderRadius: 22, padding: "28px 24px", border: `1px solid ${mix(INK.gold, 0.28)}`,
        background: `linear-gradient(135deg, ${mix(INK.gold, 0.14)}, ${mix(INK.gold, 0.03)} 70%)` }}>
        <div className="r27-hero">
          <div>
            <p style={{ margin: 0, fontFamily: SANS, fontSize: 13, fontWeight: 800, color: INK.gold, letterSpacing: 0.3 }}>나만의 2027 정밀 풀이</p>
            <h1 style={{ margin: "8px 0 0", fontFamily: SERIF, fontSize: 30, fontWeight: 700, lineHeight: 1.35, wordBreak: "keep-all" }}>{text.headline.t}</h1>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 16 }}>
              <Chip>{TONE_WORD[data.year1.tone] ?? ""} · 50이 보통</Chip>
              <Chip>키워드 {data.keyword}</Chip>
              <Chip strong>좋은 달 {data.total.best.join("·")}월</Chip>
              <Chip>조심할 달 {data.total.worst}월</Chip>
            </div>
          </div>
          <FortuneWheel totals={data.months.map(m => m.scores.total)} best={data.total.best} worst={data.total.worst} score={data.year1.score} />
        </div>
        <ol style={{ margin: "22px 0 0", padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 10 }}>
          {text.summary.map((l, i) => (
            <li key={i} style={{ display: "grid", gridTemplateColumns: "26px 1fr", gap: 10, alignItems: "start" }}>
              <span aria-hidden style={{ width: 26, height: 26, borderRadius: 13, background: INK.gold, color: INK.onGold, fontFamily: SANS, fontSize: 13, fontWeight: 800,
                display: "flex", alignItems: "center", justifyContent: "center", marginTop: 1 }}>{i + 1}</span>
              <P>{l.t}</P>
            </li>
          ))}
        </ol>
      </header>

      <nav aria-label="정밀 풀이 목차" style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: -14 }}>
        {nav.map(([id, label]) => (
          <a key={id} href={`#${id}`} style={{ padding: "8px 14px", borderRadius: 999, border: `1px solid ${INK.cardLine}`, background: INK.bgRaise,
            fontFamily: SANS, fontSize: 13.5, fontWeight: 700, color: INK.ink70, textDecoration: "none" }}>{label}</a>
        ))}
      </nav>

      {chart && <ChartSection chart={chart} incoming={data.year1.incoming} />}

      <section>
        <SectionHead id="r27-flow" kicker="열두 달 흐름" title="언제 오르고 언제 쉬어 가는지" />
        <div style={card}>
          <MonthBars totals={data.months.map(m => m.scores.total)} best={data.total.best} worst={data.total.worst}
            caption={`전체 점수 · 50이 보통 · ${data.total.worst}월이 가장 낮아요`} />
          {text.turns.length > 0 && (
            <div style={{ marginTop: 16, paddingTop: 14, borderTop: `1px solid ${INK.hair}`, display: "flex", flexDirection: "column", gap: 4 }}>
              {text.turns.map((l, i) => <P key={i} size={15}>{l.t}</P>)}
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
        <SectionHead id="r27-domains" kicker="분야별" title="일 · 돈 · 연애" />
        <div className="r27-domains">
          {REPORT_DOMAINS.map(d => {
            const p = data.domains[d], t = text.domains[d];
            const lead = d === topDomain;
            return (
              <div key={d} style={{ ...card, display: "flex", flexDirection: "column" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
                  <div>
                    <p style={{ margin: 0, fontFamily: SANS, fontSize: 14, fontWeight: 800, color: lead ? INK.gold : INK.ink70 }}>{REPORT_DOMAIN_LABEL[d]}</p>
                    <p style={{ margin: "2px 0 0", fontFamily: SANS, fontSize: 12.5, color: INK.ink45 }}>{TONE_WORD[p.tone]}{lead ? " · 올해 가장 센 분야" : ""}</p>
                  </div>
                  <span style={{ fontFamily: SERIF, fontSize: 38, fontWeight: 700, lineHeight: 1, color: lead ? INK.gold : INK.ink }}>{p.score}</span>
                </div>
                <h3 style={{ margin: "14px 0 8px", fontFamily: SERIF, fontSize: 19, fontWeight: 700, lineHeight: 1.4, wordBreak: "keep-all" }}>{t.title}</h3>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {t.lines.map((l, i) => <P key={i} size={15}>{l.t}</P>)}
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 12 }}>
                  <Chip strong>좋은 달 {p.best.join("·")}월</Chip>
                  <Chip>조심할 달 {p.worst}월</Chip>
                </div>
                <div style={{ marginTop: "auto" }}><Todo line={t.todo} /></div>
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <SectionHead id="r27-months" kicker="달마다 할 것" title="열두 달 계획표" />
        <div className="r27-months">
          {text.months.map(mt => {
            const m = data.months[mt.month - 1];
            const top = best(m);
            const good = data.total.best.includes(mt.month), bad = data.total.worst === mt.month;
            return (
              <div key={mt.month} style={{ ...card, ...(good ? { border: `1px solid ${mix(INK.gold, 0.35)}`, background: `linear-gradient(180deg, ${goldTint}, ${INK.bgRaise} 60%)` } : {}) }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <span style={{ flex: "0 0 auto", width: 52, height: 52, borderRadius: 26, display: "flex", alignItems: "center", justifyContent: "center",
                    fontFamily: SERIF, fontSize: 20, fontWeight: 700, background: good ? INK.gold : INK.panel, color: good ? INK.onGold : INK.ink }}>{mt.month}월</span>
                  <div style={{ minWidth: 0 }}>
                    {(good || bad) && <p style={{ margin: "0 0 2px", fontFamily: SANS, fontSize: 12, fontWeight: 800, color: good ? INK.gold : INK.ink45 }}>{good ? "좋은 달" : "쉬어 갈 달"} · 전체 {m.scores.total}점</p>}
                    {!good && !bad && <p style={{ margin: "0 0 2px", fontFamily: SANS, fontSize: 12, fontWeight: 700, color: INK.ink45 }}>전체 {m.scores.total}점</p>}
                    <p style={{ margin: 0, fontFamily: SERIF, fontSize: 18, fontWeight: 700, lineHeight: 1.4, wordBreak: "keep-all" }}>{mt.title}</p>
                  </div>
                </div>
                <MiniBars scores={m.scores} top={top} />
                <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 4 }}>
                  <P size={15}>{mt.line.t}</P>
                  {mt.more && <P size={15} color={INK.ink70}>{mt.more.t}</P>}
                </div>
                <Todo line={mt.todo} />
                <Why line={{ t: "", b: [...mt.line.b, ...(mt.more?.b ?? []), ...mt.todo.b].filter(id => !id.endsWith(".score")) }} facts={facts} />
              </div>
            );
          })}
        </div>
      </section>

      {detail && (
        <section>
          <SectionHead id="r27-days" kicker="날마다 보기" title="2027 365일 달력" />
          <Calendar2027 calendar={detail.calendar} />
        </section>
      )}

      {showDecade && (
        <section>
          <SectionHead id="r27-decade" kicker="10년 흐름 · 대운"
            title={data.decade ? `${data.decade.from}~${data.decade.to}년, ${data.decade.nth}번째 해` : "10년마다 바뀌는 큰 흐름"} />
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {text.decade && data.decade && (
              <div style={card}>
                <P>{text.decade.t}</P>
                <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 14, fontFamily: SANS }}>
                  <div style={{ textAlign: "center" }}>
                    <p style={{ margin: 0, fontSize: 12.5, color: INK.ink45 }}>지금 10년</p>
                    <p style={{ margin: 0, fontFamily: SERIF, fontSize: 30, fontWeight: 700, color: INK.ink }}>{data.decade.score}</p>
                  </div>
                  <span aria-hidden style={{ fontSize: 20, color: INK.ink28 }}>→</span>
                  <div style={{ textAlign: "center" }}>
                    <p style={{ margin: 0, fontSize: 12.5, color: INK.ink45 }}>{data.decade.nextFrom}년부터</p>
                    <p style={{ margin: 0, fontFamily: SERIF, fontSize: 30, fontWeight: 700, color: data.decade.nextScore > data.decade.score ? INK.gold : INK.ink }}>{data.decade.nextScore}</p>
                  </div>
                </div>
              </div>
            )}
            {detail && detail.daeun.length > 0 && <DaeunTable rows={detail.daeun} />}
          </div>
        </section>
      )}

      <footer style={{ display: "flex", flexDirection: "column", gap: 6, fontFamily: SANS, fontSize: 12.5, color: INK.ink45, lineHeight: 1.6, wordBreak: "keep-all" }}>
        {note && <p style={{ margin: 0 }}>{note}</p>}
        <p style={{ margin: 0 }}>{data.hourKnown ? "태어난 시간까지 넣어 계산했어요." : "태어난 시간 없이 계산했어요. 시간을 넣으면 좋은 달이 바뀔 수 있어요."} 점수는 전통 명리의 일반 원칙을 단순화한 참고값이에요.</p>
        <p style={{ margin: 0 }}>모든 문장은 계산된 근거에 묶여 있고, 근거가 없는 문장은 자동으로 지웠어요.</p>
      </footer>
    </article>
  );
}
