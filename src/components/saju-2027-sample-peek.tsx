/**
 * 새해 운세 결제 칸 바로 위의 샘플 한 달. 광고 손님 99명이 결제 칸을 봤지만 샘플 링크를 연 사람은 3명이었고,
 * 안 사는 이유는 "믿음" 이 가장 많았다 (2027-01-02). 글은 실제로 받은 풀이 그대로이고 결제한 풀이와 같은 부품(MonthEntry)으로 그린다.
 * 근거·AI 설명은 붙이지 않는다 (사용자: AI 같다). 서버에서 그린다 — 샘플 글 전체가 브라우저로 내려가지 않게.
 */
import { HANJI_TYPE, HanjiChapter } from "./saju-hanji";
import { MonthEntry } from "./saju-2027-report";
import { reportDataFor } from "@/lib/saju/report2027-server";
import { SAMPLE_BIRTH } from "@/lib/saju/report2027-sample";
import { SAMPLE_PEEK_MONTH, SAMPLE_READING } from "@/lib/saju/report2027-sample-reading";

export function Report2027SamplePeek() {
  const mt = SAMPLE_READING.months.find(m => m.month === SAMPLE_PEEK_MONTH);
  if (!mt) return null;
  return (
    <>
      <HanjiChapter mark="月運" title={`다른 사람의 ${mt.month}월 풀이`} />
      <p style={{ ...HANJI_TYPE.desc, margin: "14px 0 20px" }}>
        {SAMPLE_BIRTH.year}년생 직장인 여성이 받은 풀이예요. 내 풀이에는 열두 달이 다 나와요.
      </p>
      <MonthEntry mt={mt} data={reportDataFor({ ...SAMPLE_BIRTH, dayBoundaryRule: "midnight" })} bars={false} />
    </>
  );
}
