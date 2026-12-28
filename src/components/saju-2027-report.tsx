/**
 * 2027 새해 운세 화면 조각 — 표지, 새해 운세 본문, 책 틀(결제한 풀이·샘플), 입구 틀.
 *
 * 한지 디자인 (docs/saju-hanji-spec.md). 2026-12-25 사용자 "종합사주처럼 바꿔줘": 결제한 풀이는 종합 풀이와 같은 책 모양 —
 * 그림 표지(HanjiCoverBase, 그해 간지) + 720 기둥(Report2027Book), 맨 위는 큰 점수와 산 능선(HanjiRidge), 표는 괘선, 강조는 인주색 하나.
 * 입구(입력·무료 맛보기)는 입력 화면 형식인 Report2027Frame 을 쓴다. 서버 화면(샘플)에서도 쓰므로 훅·컨텍스트를 넣지 않는다.
 */
import Link from "next/link";
import { SajuAccent } from "./saju-ui";
import {
  HANJI, HANJI_BLOCK, HANJI_EL, HANJI_NUMERAL, HANJI_PAPER, HANJI_TYPE, HANJI_VARS, HanjiPage,
  HanjiAction, HanjiChapter, HanjiCoverBase, HanjiDivider, HanjiMeter, HanjiRidge, HanjiTable, hanjiCell, hanjiFold, tintedAnimal,
  HanjiFiveElements,
} from "./saju-hanji";
import { INK, mix } from "@/lib/saju-ink";
import { REPORT_DOMAINS, REPORT_DOMAIN_LABEL, factIndex, type Report2027Chart, type Report2027Data, type ReportDomain } from "@/lib/saju/report2027";
import { STEM_DATA, BRANCH_DATA, type Element } from "@/lib/saju/constants";
import { seyunPillar } from "@/lib/saju/chart";
import { cycleNo } from "@/lib/saju/ilju";
import type { Line, Report2027Text } from "@/lib/saju/report2027-prompt";
import { plainMonthTitle } from "@/lib/saju/report2027-title";
import { SAMJAE_PATH, TTI, samjaeSpan } from "@/lib/saju/zodiac-year";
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

/**
 * 표지 — 종합 풀이 표지(HanjiCover)와 같은 모양: 수묵 그림 위 금박 겹선, 큰 한자, 세로 키워드, 큰 한 줄.
 * 큰 한자는 그해의 간지(丁未), 그림은 그해 간지의 수묵 그림(붉은 양)이다. 2026-12-25 사용자: "종합사주처럼 바꿔줘".
 */
export function Report2027Cover({ headline, keywords, meta, sub }: { headline: string; keywords: string[]; meta?: React.ReactNode; sub?: React.ReactNode }) {
  const se = seyunPillar(2027);
  return (
    <HanjiCoverBase art={cycleNo(se.stem, se.branch)} kicker="新年運勢" kickerSub="二〇二七" meta={meta}
      hanja={`${STEM_DATA[se.stem].hanja}${BRANCH_DATA[se.branch].hanja}`} name={`${se.stem}${se.branch}년`} nick="붉은 양의 해"
      keywords={keywords} headline={headline} sub={sub} />
  );
}

/**
 * 풀이 끝의 같이 보기 줄 — 종합 풀이 끝(EndLinks)과 같은 글자 링크 한 줄.
 * 운세는 혼자 보고 끝나지만 궁합은 사람을 데려온다 (2026-12-25 홍보 플랜: 새해 운세 → 단톡방 궁합·초대 궁합).
 */
export function Report2027Together({ onPick }: { onPick?: (to: "group" | "invite") => void }) {
  const link: React.CSSProperties = { ...hanjiFold(), display: "inline", minHeight: 0, padding: 0, textDecoration: "underline", textUnderlineOffset: 4, textDecorationColor: HANJI.rule, color: HANJI.ink2 };
  return (
    <div style={{ marginTop: 34 }}>
      <p style={{ ...HANJI_TYPE.sub, margin: 0 }}>같이 보기</p>
      <p style={{ ...HANJI_TYPE.desc, margin: "8px 0 0", lineHeight: 2.3 }}>
        <Link href="/saju/group?from=report2027" onClick={onPick ? () => onPick("group") : undefined} style={link}>단톡방 사람들과 궁합 보기</Link>
        <span aria-hidden style={{ margin: "0 10px", color: HANJI.ink4 }}>·</span>
        <Link href="/saju/compat?mode=invite&from=report2027" onClick={onPick ? () => onPick("invite") : undefined} style={link}>한 사람에게 궁합 초대 보내기</Link>
      </p>
    </div>
  );
}

/**
 * 결제한 풀이 한 권 — 표지 + 종합 풀이와 같은 720 기둥. 샘플 화면도 같이 쓴다 (lead 에 안내 글).
 * 예전에는 입구와 같은 넓은 틀(1152) 안에 본문을 두 단·세 단으로 펼쳤다.
 */
export function Report2027Book({ data, text, chart, note, lead, tail }: { data: Report2027Data; text: Report2027Text; chart?: Report2027Chart; note?: string; lead?: React.ReactNode; /** 풀이 끝에 붙는 줄 (같이 보기) */ tail?: React.ReactNode }) {
  const day = chart?.pillars.day;
  return (
    <main data-theme="light" style={{ ...HANJI_VARS, minHeight: "100dvh", background: HANJI.paperDeep, color: HANJI.ink, paddingTop: 56 }}>
      <div style={{ maxWidth: HANJI.pageMax, margin: "0 auto", background: HANJI_PAPER, boxShadow: "0 0 60px rgba(31,27,23,0.10)", minHeight: "100dvh", paddingBottom: 64 }}>
        <Report2027Cover headline={text.headline.t} keywords={[data.keyword, TONE_WORD[data.year1.tone] ?? ""].filter(Boolean)}
          meta={day ? <><b style={{ fontWeight: 600, color: HANJI.onNight }}>2027 새해 운세</b><br />{day.stem}{day.branch}일주</> : "2027 새해 운세"}
          sub={`${data.hourKnown ? "태어난 시간까지 넣어" : "태어난 시간 없이"} 열두 달의 일·돈·연애를 계산했어요.`} />
        <div style={{ padding: `${HANJI.sectionPad}px ${HANJI.gutter}px 0` }}>
          {lead}
          <Report2027Full data={data} text={text} chart={chart} note={note} />
          {tail}
        </div>
      </div>
    </main>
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
          <span style={{ ...HANJI_TYPE.tail, color: d === top ? (scores[d] >= 62 ? HANJI.seal : HANJI.ink) : HANJI.ink3, fontWeight: d === top ? 700 : 400 }}>{REPORT_DOMAIN_LABEL[d]}</span>
          <HanjiMeter value={scores[d]} color={d === top ? (scores[d] >= 62 ? HANJI.seal : HANJI.ink) : HANJI.ink3} label={scores[d]} />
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
            <HanjiFiveElements counts={Object.fromEntries(chart.elements.map(e => [e.el, e.count])) as Record<Element, number>} />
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

const SAMJAE_YEAR = 2027;
const SAMJAE_NTH: Record<string, string> = { 들삼재: "첫해", 눌삼재: "둘째 해", 날삼재: "마지막 해" };

/**
 * 삼재 — 태어난 해의 띠로 2027년이 삼재인지 (2026-12-28 사용자: "삼재 관련된 내용도 넣어줬음 좋겠다").
 * 계산만 한다 (AI 없음). 띠는 명식의 연지라 이미 저장된 풀이에도 나온다. 점수에는 들어가지 않는다는 것을 같이 적는다.
 */
/**
 * 삼재와 여덟 글자 점수를 이어 말하는 한 문단 — "너 삼재임" 에서 끝나지 않게 (2026-12-28 사용자: "삼재도 포함해서 전체적으로 봐줘야 하는 거 아냐?").
 * 삼재는 점수에 넣지 않는다 (몇 점으로 칠지 기준이 없다). 대신 띠로 본 것과 여덟 글자로 본 것을 나란히 놓고 결론을 말한다. 계산값으로 고르는 고정 문장.
 */
export function samjaeVerdict(nth: string, tone: string, worstMonth: number, year = 2027): string {
  const grade = TONE_WORD[tone] ?? "보통";
  if (tone === "대길" || tone === "길")
    return `띠로는 삼재의 ${nth}지만, 여덟 글자로 본 ${year}년은 '${grade}' 등급이에요. 사주에서는 띠 한 글자보다 여덟 글자 전체를 더 크게 봐요.`;
  if (tone === "주의")
    return `띠로도 삼재의 ${nth}이고, 여덟 글자로 본 ${year}년은 '${grade}' 등급이에요. 점수가 가장 낮은 ${worstMonth}월을 미리 챙겨 보세요.`;
  return `띠로는 삼재의 ${nth}이고, 여덟 글자로 본 ${year}년은 '${grade}' 등급이에요. 사주에서는 여덟 글자 전체를 함께 보니, 점수가 가장 낮은 ${worstMonth}월을 먼저 챙겨 보세요.`;
}

function SamjaeSection({ yearBranch, tone, worstMonth }: { yearBranch: Report2027Chart["pillars"]["year"]["branch"]; tone: string; worstMonth: number }) {
  const tti = TTI.find(t => t.branch === yearBranch);
  if (!tti) return null;
  const s = samjaeSpan(yearBranch, SAMJAE_YEAR);
  return (
    <section>
      <SectionHead id="r27-samjae" mark="三災" kicker="삼재"
        title={s.now ? `${tti.name}, ${SAMJAE_YEAR}년은 ${s.now}` : `${tti.name}, ${SAMJAE_YEAR}년은 삼재가 아닌 해`} />
      <div style={card}>
        <P>
          {s.now
            ? `${tti.name}는 ${s.from}년부터 ${s.to}년까지 세 해가 삼재예요. ${SAMJAE_YEAR}년은 그 ${SAMJAE_NTH[s.now]}인 ${s.now}예요.${s.to === SAMJAE_YEAR ? ` ${s.to + 1}년부터는 삼재에서 벗어나요.` : ""}`
            : `${tti.name}는 ${SAMJAE_YEAR}년에 삼재가 아니에요. 다음 삼재는 ${s.from}년부터 ${s.to}년까지예요.`}
        </P>
        {s.now && (
          <div style={{ marginTop: 8 }}>
            <P color={HANJI.ink}>{samjaeVerdict(SAMJAE_NTH[s.now], tone, worstMonth, SAMJAE_YEAR)}</P>
          </div>
        )}
        <div style={{ marginTop: 8 }}>
          <P>삼재는 띠마다 열두 해에 한 번, 세 해씩 이어지는 때를 말해요. 첫해를 들삼재, 둘째 해를 눌삼재, 마지막 해를 날삼재라고 불러요.</P>
        </div>
        <p style={{ margin: "12px 0 0", fontFamily: SANS, fontSize: 12, lineHeight: 1.6, color: INK.ink45, wordBreak: "keep-all" }}>
          삼재는 태어난 해의 띠로 보고, 이 풀이의 점수는 여덟 글자 전체로 계산해요. 그래서 삼재는 점수에 넣지 않고 따로 적었어요. {SAMJAE_YEAR}년이 어떤 해인지는 위의 총운과 달마다 점수로 봐 주세요.
          띠는 입춘(양력 2월 4일쯤)을 기준으로 해서, 1월이나 2월 초에 태어났다면 알고 있던 띠와 다를 수 있어요.{" "}
          <Link href={SAMJAE_PATH(SAMJAE_YEAR)} style={{ color: "inherit", textDecoration: "underline", textUnderlineOffset: 3 }}>띠별 삼재 보기</Link>
        </p>
      </div>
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
    ...(chart ? [["r27-samjae", "삼재"] as [string, string]] : []),
    ...(chart ? [["r27-chart", "계산 근거"] as [string, string]] : []),
  ];
  const titleOf = new Map(text.months.map(mt => [mt.month, plainMonthTitle(mt.title)]));
  // 깃발은 점수가 가장 높은 달 하나에 (동점이면 이른 달)
  const peakMonth = [...data.months].sort((x, y) => y.scores.total - x.scores.total || x.month - y.month)[0].month;
  return (
    <SajuAccent stem={chart?.pillars.day.stem}>
    <article className="r27" style={{ display: "flex", flexDirection: "column", gap: HANJI.sectionPad }}>
      <style>{`
        .r27-months { display: grid; grid-template-columns: 1fr; gap: 40px; }
        .r27-domains { display: grid; grid-template-columns: 1fr; gap: 52px; }
        .r27-hero { display: grid; grid-template-columns: 1fr; gap: 18px; }
        .r27-chart { display: grid; grid-template-columns: 1fr; gap: 26px; }
        .r27-body { display: grid; grid-template-columns: 1fr; gap: 12px; }
        .r27-cal { display: grid; grid-template-columns: 1fr; gap: 12px; align-items: start; }
        @media (max-width: 420px) { .r27-cal-gz { font-size: 10.5px !important; } }
        @media (min-width: 900px) {
          .r27-cal-tabs { grid-template-columns: repeat(12, 1fr) !important; }
        }
      `}</style>

      {/* 맨 위는 종합의 "인생 주가" 와 같은 모양 — 큰 점수, 한 줄, 산 능선. 겹테두리 상자와 둥근 그래프를 걷었다 (2026-12-25 사용자: "맨 위 그래프라던지 예전 디자인 느낌") */}
      <section>
        <HanjiChapter mark="一年" title="2027 한 해" />
        <p style={{ ...HANJI_TYPE.desc, margin: "14px 0 0" }}>
          2027년 내 운이 얼마나 좋은지 100점 만점으로 매긴 점수예요. 산은 열두 달의 오르내림이에요.
        </p>
        <div style={{ marginTop: 22, display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
            <span style={{ fontFamily: HANJI.serif, fontSize: "clamp(60px, 17vw, 76px)", fontWeight: 700, lineHeight: 0.9, fontVariantNumeric: "tabular-nums" }}>{data.year1.score}</span>
            <span style={{ fontFamily: HANJI.serif, fontSize: 18 }}>점</span>
          </div>
          <p style={{ ...HANJI_TYPE.sub, margin: 0, textAlign: "right" }}>
            한 해 등급 · {TONE_WORD[data.year1.tone] ?? ""}<br />2027년 키워드 · {data.keyword}
          </p>
        </div>
        <p style={{ ...HANJI_TYPE.strong, margin: "12px 0 0", fontWeight: 700 }}>
          {topLabel("month", 2)}은 <span style={{ color: HANJI.seal }}>{data.total.best.join("·")}월</span>, {lowLabel("month", data.months[data.total.worst - 1].tone.total)}은 {data.total.worst}월이에요.
        </p>
        <div style={{ margin: `0 -${HANJI.gutter}px` }}>
          <HanjiRidge nowYear={null} peakYear={peakMonth} peakText="가장 높은 달" ariaLabel={`2027 열두 달 점수. ${data.months.map(m => `${m.month}월 ${m.scores.total}점`).join(", ")}`}
            points={data.months.map(m => ({ year: m.month, score: m.scores.total }))} label={p => (p.year === 1 ? "1월" : String(p.year))} />
        </div>
        <ol style={{ margin: "26px 0 0", padding: 0, listStyle: "none" }}>
          {text.summary.map((l, i) => (
            <li key={i} style={{ display: "grid", gridTemplateColumns: "40px 1fr", alignItems: "baseline", padding: "11px 0" }}>
              <span aria-hidden style={{ fontFamily: HANJI.serif, fontSize: 22, color: HANJI.seal }}>{HANJI_NUMERAL[i] ?? i + 1}</span>
              <span style={{ fontFamily: HANJI.serif, fontSize: 18, fontWeight: 600, lineHeight: 1.55, wordBreak: "keep-all" }}>{l.t}</span>
            </li>
          ))}
        </ol>
      </section>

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
                {/* 종합의 풀이 편과 같은 머리 — 번호 도장 + 칸 이름 → 제목. 점수는 제목 아래 한 줄로 */}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                  <HanjiChapter mark={HANJI_NUMERAL[REPORT_DOMAINS.indexOf(d)]} title={REPORT_DOMAIN_LABEL[d]} />
                  <span style={{ fontFamily: HANJI.serif, fontSize: 30, fontWeight: 700, lineHeight: 1, color: HANJI.ink, fontVariantNumeric: "tabular-nums" }}>{p.score}<span style={{ fontSize: 14.5, fontWeight: 500, marginLeft: 2 }}>점</span></span>
                </div>
                <h3 style={{ ...HANJI_TYPE.title, margin: "18px 0 0" }}>{t.title}</h3>
                <p style={{ ...HANJI_TYPE.sub, margin: "6px 0 14px" }}>{TONE_WORD[p.tone]}{lead ? " · 2027년 가장 센 분야" : ""}</p>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {t.lines.map((l, i) => <P key={i}>{l.t}</P>)}
                </div>
                {/* 일간 오행 색(초록·파랑)으로 강조하던 줄 — 한지 화면의 강조는 먹색 굵게와 인주색 하나뿐이다 */}
                <p style={{ ...HANJI_TYPE.sub, margin: "12px 0 0" }}>
                  <b style={{ color: HANJI.ink }}>{topLabel("month", 2)} {p.best.join("·")}월</b>
                  <span aria-hidden style={{ margin: "0 8px", color: HANJI.ink4 }}>·</span>
                  {lowLabel("month", data.months[p.worst - 1].tone[d])} {p.worst}월
                </p>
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
                  <span style={{ flex: "0 0 auto", minWidth: 52, fontFamily: HANJI.serif, fontSize: 38, fontWeight: 700, lineHeight: 1, color: good ? HANJI.seal : HANJI.ink }}>
                    {mt.month}<span style={{ fontSize: 16, marginLeft: 2 }}>월</span>
                  </span>
                  <div style={{ minWidth: 0 }}>
                    {(good || bad) && <p style={{ margin: "0 0 2px", fontFamily: SANS, fontSize: 12, fontWeight: 800, color: good ? HANJI.seal : INK.ink45 }}>{good ? "가장 높은 달" : badWord} · 전체 {m.scores.total}점</p>}
                    {!good && !bad && <p style={{ margin: "0 0 2px", fontFamily: SANS, fontSize: 12, fontWeight: 700, color: INK.ink45 }}>전체 {m.scores.total}점</p>}
                    <p style={{ margin: 0, fontFamily: SERIF, fontSize: 18, fontWeight: 700, lineHeight: 1.4, wordBreak: "keep-all" }}>{plainMonthTitle(mt.title)}</p>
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
                    <p style={{ margin: 0, fontFamily: SERIF, fontSize: 30, fontWeight: 700, color: data.decade.nextScore > data.decade.score ? HANJI.seal : INK.ink }}>{data.decade.nextScore}</p>
                  </div>
                </div>
              </div>
            )}
            {detail && detail.daeun.length > 0 && <DaeunTable rows={detail.daeun} />}
          </div>
        </section>
      )}

      {chart && <SamjaeSection yearBranch={chart.pillars.year.branch} tone={data.year1.tone} worstMonth={data.total.worst} />}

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
