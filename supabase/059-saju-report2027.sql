-- 059: 2027 정밀 풀이 (2026-12-22)
-- 결제 확인된 주문에 만든 풀이 글을 붙여 둔다 (같은 주문으로 다시 열면 AI 를 다시 부르지 않는다).
-- 생일 원문은 넣지 않는다 — subject_hash 로 같은 사람인지만 맞춘다.
ALTER TABLE saju_purchases ADD COLUMN IF NOT EXISTS report JSONB;
ALTER TABLE saju_purchases ADD COLUMN IF NOT EXISTS report_version TEXT;
COMMENT ON COLUMN saju_purchases.report IS '2027 정밀 풀이 글(Report2027Text). 근거 검사를 통과한 문장만.';
