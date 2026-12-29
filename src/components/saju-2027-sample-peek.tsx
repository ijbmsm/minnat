/**
 * 2027 새해 운세 결제 칸 안 "이런 글이 나와요" — 샘플 한 단락을 펼친 채로 보여 준다.
 *
 * 광고로 온 사람 20명이 결제 칸까지 봤지만 샘플 링크를 연 사람은 1명이었고, 안 사는 이유 답 5개 중 2개가 "믿음이 안 가서"였다 (2026-12-29).
 * 링크 뒤에 숨기지 않고 결제 버튼 위에 실제 문장을 둔다. 고정 샘플(report2027-sample)이라 AI 비용은 0이다.
 * 화면 규칙은 한지 디자인 그대로 (글자 크기는 HANJI_TYPE 만, 왼쪽 색 띠 없음).
 */
import { HANJI, HANJI_TYPE } from "./saju-hanji";
import { SAMPLE_BIRTH, SAMPLE_TEXT } from "@/lib/saju/report2027-sample";

/** 결제 칸에 펼칠 샘플 한 단락 — 일 분야 제목, 문장 셋, 할 것 */
export function samplePeek() {
  const d = SAMPLE_TEXT.domains.career;
  return { title: d.title, lines: d.lines.slice(0, 3).map(l => l.t), todo: d.todo?.t ?? null };
}

export function Report2027SamplePeek() {
  const p = samplePeek();
  return (
    <div style={{ marginTop: 18, paddingTop: 16, borderTop: `1px solid ${HANJI.rule}` }}>
      <p style={{ ...HANJI_TYPE.tail, margin: 0, color: HANJI.ink3 }}>
        이런 글이 나와요 · 다른 사람 샘플 ({SAMPLE_BIRTH.year}년생 여성, 일 편)
      </p>
      <p style={{ ...HANJI_TYPE.head, margin: "8px 0 0" }}>{p.title}</p>
      {p.lines.map(t => (
        <p key={t} style={{ ...HANJI_TYPE.body, margin: "8px 0 0" }}>{t}</p>
      ))}
      {p.todo && (
        <p style={{ ...HANJI_TYPE.body, margin: "10px 0 0" }}>
          <b style={{ color: HANJI.seal }}>할 것</b> · {p.todo}
        </p>
      )}
    </div>
  );
}
