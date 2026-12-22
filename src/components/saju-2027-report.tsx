/**
 * 2027 정밀 풀이 화면 조각 — 열두 달 막대, 정밀 풀이 본문.
 *
 * 디자인 규칙: 색은 금색 하나(INK.gold)만 강조로 쓴다. 왼쪽 색 테두리 카드는 쓰지 않는다 —
 * 강조는 글자·숫자·라벨·막대 색으로 한다. 칸 바탕은 INK.panel(중립 회색).
 * PC(≥900px)에서는 열두 달을 두 줄로 펼친다.
 */
import { INK } from "@/lib/saju-ink";
import { REPORT_DOMAINS, REPORT_DOMAIN_LABEL, factIndex, type Report2027Data, type ReportDomain } from "@/lib/saju/report2027";
import type { Line, Report2027Text } from "@/lib/saju/report2027-prompt";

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
      <summary style={{ cursor: "pointer", fontFamily: SANS, fontSize: 12.5, color: INK.ink45, listStyle: "none" }}>왜 이렇게 봤나 ›</summary>
      <ul style={{ margin: "6px 0 0", padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 3 }}>
        {[...new Set(list)].map(t => <li key={t} style={{ fontFamily: SANS, fontSize: 12.5, color: INK.ink70, lineHeight: 1.5 }}>· {t}</li>)}
      </ul>
    </details>
  );
}

const P = ({ children, size = 15.5, color = INK.ink }: { children: React.ReactNode; size?: number; color?: string }) => (
  <p style={{ margin: 0, fontFamily: SANS, fontSize: size, lineHeight: 1.7, color, wordBreak: "keep-all" }}>{children}</p>
);

function Todo({ line }: { line: Line }) {
  return (
    <p style={{ margin: "10px 0 0", fontFamily: SANS, fontSize: 15, lineHeight: 1.6, wordBreak: "keep-all" }}>
      <span style={{ fontWeight: 700, color: INK.gold, marginRight: 8 }}>해볼 것</span>{line.t}
    </p>
  );
}

function SectionHead({ kicker, title }: { kicker: string; title: string }) {
  return (
    <div style={{ margin: "0 0 14px" }}>
      <p style={{ margin: 0, fontFamily: SANS, fontSize: 13, fontWeight: 700, color: INK.ink45, letterSpacing: 0.2 }}>{kicker}</p>
      <h2 style={{ margin: "4px 0 0", fontFamily: SERIF, fontSize: 22, fontWeight: 700, lineHeight: 1.4, wordBreak: "keep-all" }}>{title}</h2>
    </div>
  );
}

const panel = { background: INK.panel, borderRadius: 14, padding: "18px 18px" };

export function Report2027Full({ data, text, note }: { data: Report2027Data; text: Report2027Text; note?: string }) {
  const facts = factIndex(data);
  const best = (m: Report2027Data["months"][number]) =>
    REPORT_DOMAINS.reduce((a, d) => (m.scores[d] > m.scores[a] ? d : a), "career" as ReportDomain);
  return (
    <article className="r27" style={{ display: "flex", flexDirection: "column", gap: 28 }}>
      <style>{`
        .r27-months { display: grid; grid-template-columns: 1fr; gap: 10px; }
        .r27-domains { display: grid; grid-template-columns: 1fr; gap: 10px; }
        @media (min-width: 900px) {
          .r27-months { grid-template-columns: 1fr 1fr; }
          .r27-domains { grid-template-columns: repeat(3, 1fr); }
        }
      `}</style>

      <header>
        <p style={{ margin: 0, fontFamily: SANS, fontSize: 13, fontWeight: 700, color: INK.gold }}>2027 정밀 풀이</p>
        <h1 style={{ margin: "6px 0 0", fontFamily: SERIF, fontSize: 28, fontWeight: 700, lineHeight: 1.35, wordBreak: "keep-all" }}>{text.headline.t}</h1>
        <div style={{ display: "flex", gap: 18, margin: "14px 0 0", fontFamily: SANS, fontSize: 14, color: INK.ink70 }}>
          <span>2027 점수 <b style={{ fontSize: 20, color: INK.ink }}>{data.year1.score}</b></span>
          <span>키워드 <b style={{ color: INK.ink }}>{data.keyword}</b></span>
          <span>좋은 달 <b style={{ color: INK.gold }}>{data.total.best.join("·")}월</b></span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 14 }}>
          {text.summary.map((l, i) => <P key={i}>{l.t}</P>)}
        </div>
      </header>

      <section style={panel}>
        <MonthBars totals={data.months.map(m => m.scores.total)} best={data.total.best} worst={data.total.worst}
          caption={`전체 점수 · 50이 보통 · ${data.total.worst}월이 가장 낮아요`} />
        {text.turns.length > 0 && (
          <div style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 4 }}>
            {text.turns.map((l, i) => <P key={i} size={14.5}>{l.t}</P>)}
          </div>
        )}
      </section>

      <section>
        <SectionHead kicker="분야별" title="일 · 돈 · 연애" />
        <div className="r27-domains">
          {REPORT_DOMAINS.map(d => {
            const p = data.domains[d], t = text.domains[d];
            return (
              <div key={d} style={panel}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                  <span style={{ fontFamily: SANS, fontSize: 14, fontWeight: 700, color: INK.ink70 }}>{REPORT_DOMAIN_LABEL[d]}</span>
                  <span style={{ fontFamily: SANS, fontSize: 13, color: INK.ink45 }}>{p.score}점 · {TONE_WORD[p.tone]}</span>
                </div>
                <h3 style={{ margin: "6px 0 8px", fontFamily: SERIF, fontSize: 18.5, fontWeight: 700, lineHeight: 1.4, wordBreak: "keep-all" }}>{t.title}</h3>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {t.lines.map((l, i) => <P key={i} size={15}>{l.t}</P>)}
                </div>
                <p style={{ margin: "10px 0 0", fontFamily: SANS, fontSize: 13.5, color: INK.ink70 }}>
                  좋은 달 <b style={{ color: INK.gold }}>{p.best.join("·")}월</b> · 조심할 달 <b style={{ color: INK.ink }}>{p.worst}월</b>
                </p>
                <Todo line={t.todo} />
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <SectionHead kicker="열두 달" title="달마다 할 것" />
        <div className="r27-months">
          {text.months.map(mt => {
            const m = data.months[mt.month - 1];
            const top = best(m);
            return (
              <div key={mt.month} style={panel}>
                <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
                  <span style={{ fontFamily: SERIF, fontSize: 26, fontWeight: 700, color: data.total.best.includes(mt.month) ? INK.gold : INK.ink }}>{mt.month}월</span>
                  <span style={{ fontFamily: SERIF, fontSize: 17, fontWeight: 700, wordBreak: "keep-all" }}>{mt.title}</span>
                </div>
                <p style={{ margin: "6px 0 8px", fontFamily: SANS, fontSize: 13, color: INK.ink45 }}>
                  {REPORT_DOMAINS.map((d, i) => (
                    <span key={d}>{i > 0 && " · "}{REPORT_DOMAIN_LABEL[d]} <b style={{ color: d === top ? INK.gold : INK.ink70 }}>{m.scores[d]}</b></span>
                  ))}
                </p>
                <P size={15}>{mt.line.t}</P>
                <Todo line={mt.todo} />
                <Why line={{ t: "", b: [...mt.line.b, ...mt.todo.b].filter(id => !id.endsWith(".score")) }} facts={facts} />
              </div>
            );
          })}
        </div>
      </section>

      {text.decade && data.decade && (
        <section style={panel}>
          <SectionHead kicker="10년 흐름" title={`${data.decade.from}~${data.decade.to}년, ${data.decade.nth}번째 해`} />
          <P>{text.decade.t}</P>
          <p style={{ margin: "8px 0 0", fontFamily: SANS, fontSize: 13.5, color: INK.ink70 }}>
            지금 10년 점수 <b style={{ color: INK.ink }}>{data.decade.score}</b> → {data.decade.nextFrom}년부터 <b style={{ color: INK.ink }}>{data.decade.nextScore}</b>
          </p>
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
