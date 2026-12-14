/** 지금 뜨는 이슈 — 기사 끝 독자 질문 투표 응답 */
export interface RadarPollResponse {
  available: boolean;
  total: number;
  counts: number[];
  mine: number | null;
}
