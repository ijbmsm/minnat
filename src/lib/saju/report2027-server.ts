/**
 * 2027 새해 운세 생성 — 서버 전용. 결제가 확인된 주문에만 부른다 (무료 화면에서는 부르지 않는다).
 *
 * 원가 (2026-12-22 실측 기준): 종합 풀이 1건이 입력 8.1k·출력 9.0k 토큰에 $0.109 였다(claude-sonnet-5-5, $2/$10).
 * 이 풀이는 입력 약 6k(시스템 2.5k + 근거 3.5k), 출력 약 4~6k(JSON 12달 + 생각) 라 건당 $0.05~0.08, 많아야 $0.11.
 * 같은 생일·같은 버전이면 다시 부르지 않고 저장분을 쓴다 (saju_purchases.report).
 */
import { canonLines } from './canon';
import { STEM_DATA } from './constants';
import { kstDate, kstYear } from './time';
import { calcSajuServer } from './server';
import type { Branch, Element, Stem } from './constants';

import { analyzeChart } from './chart';
import { report2027Detail } from './report2027-detail';
import { flowInputFromChart } from './flow';
import { isPartnered, type LoveStatus } from './features/love-status';
import { callSajuLLM } from './llm';
import { reserveLLMCall, releaseLLMCall } from './spend';
import { escapeRawControlChars } from './json-repair';
import { report2027Of, type Report2027Chart, type Report2027Data } from './report2027';
import { REPORT_MAX_TOKENS, REPORT_SYSTEM, reportUserMessage, validateReport, reportQuality, type Report2027Text, type Dropped, type Situation } from './report2027-prompt';

export interface ReportPerson {
  year: number; month: number; day: number; hour: number | null; minute: number;
  sex: 'male' | 'female'; longitudeE: number; dayBoundaryRule: 'midnight' | 'zi_hour';
}


/** 짝이 있는 상황이면 연애 이유 문장이 그 사람과의 얘기로 바뀐다 (flow.ts) — 글과 근거 표가 같은 말을 하도록 모든 계산에 같이 넘긴다 */
const partnerOf = (love?: LoveStatus | null) => (isPartnered(love) ? love : undefined);

export function report2027Chart(p: ReportPerson, love?: LoveStatus | null): Report2027Chart {
  const fp = calcSajuServer(p.year, p.month, p.day, p.hour, p.sex, p.longitudeE, p.minute, p.dayBoundaryRule);
  const c = analyzeChart(fp);
  const lite = (x: { stem: Stem; branch: Branch }) => ({ stem: x.stem, branch: x.branch });
  return {
    pillars: { year: lite(fp.year), month: lite(fp.month), day: lite(fp.day), hour: p.hour !== null && fp.hour ? lite(fp.hour) : null },
    elements: (['목', '화', '토', '금', '수'] as Element[]).map(el => ({ el, count: c.elements[el] })),
    detail: report2027Detail(c, flowInputFromChart(c, p.sex, partnerOf(love))),
  };
}

/** 이 사람의 줄기 — 다른 풀이와 같은 말 (canon.ts) */
export function reportCanonFor(p: ReportPerson, love?: LoveStatus | null): string[] {
  const fp = calcSajuServer(p.year, p.month, p.day, p.hour, p.sex, p.longitudeE, p.minute, p.dayBoundaryRule);
  const chart = analyzeChart(fp);
  return canonLines({
    stem: fp.day.stem, image: STEM_DATA[fp.day.stem].image, ratios: chart.advanced.strengths.ratios, bodyStrength: chart.advanced.bodyStrength,
    elements: chart.elements, tenGodCounts: chart.tenGodCounts, sex: p.sex, flow: flowInputFromChart(chart, p.sex, partnerOf(love)), year: kstYear(), month: kstDate().month, love: love ?? null,
  });
}

export function reportDataFor(p: ReportPerson, love?: LoveStatus | null): Report2027Data {
  const fp = calcSajuServer(p.year, p.month, p.day, p.hour, p.sex, p.longitudeE, p.minute, p.dayBoundaryRule);
  return report2027Of(flowInputFromChart(analyzeChart(fp), p.sex, partnerOf(love)), { hourKnown: p.hour !== null });
}

export async function generateReport2027(p: ReportPerson, userId: string | null, situation: Situation | null = null, love: LoveStatus | null = null): Promise<{
  data: Report2027Data; text: Report2027Text; dropped: Dropped[]; quality: ReturnType<typeof reportQuality>;
}> {
  const data = reportDataFor(p, love);
  await reserveLLMCall(userId, { paid: true }); // 결제 확인 뒤에만 불린다 (api/saju/2027-report)
  try {
    const user = reportUserMessage(data, situation, reportCanonFor(p, love));
    // 돈을 받은 뒤에 쓰는 글이다 — AI 가 깨진 JSON 을 돌려주면(문자열 안의 따옴표 등) 한 번 더 쓴다. 2026-12-25 검토용 생성에서 실제로 한 번 깨졌다
    let raw: unknown;
    for (let attempt = 1; ; attempt++) {
      const res = await callSajuLLM({ label: attempt === 1 ? 'report:2027' : 'report:2027:retry', system: REPORT_SYSTEM, user, maxTokens: REPORT_MAX_TOKENS });
      try { raw = parseReportJson(res.text); break; }
      catch (e) {
        console.error(`[report2027] JSON 파싱 실패 (${attempt}번째)`, e instanceof Error ? e.message : e);
        if (attempt >= 2) throw e;
      }
    }
    const { text, dropped } = validateReport(raw, data);
    return { data, text, dropped, quality: reportQuality(text, dropped) };
  } catch (e) {
    await releaseLLMCall(userId);
    throw e;
  }
}

/** 코드 울타리·앞뒤 말을 걷어내고 바깥 { … } 만 읽는다 */
export function parseReportJson(s: string): unknown {
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b <= a) throw new Error('no json object');
  return JSON.parse(escapeRawControlChars(s.slice(a, b + 1)));
}
