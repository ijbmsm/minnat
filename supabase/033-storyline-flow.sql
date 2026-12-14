-- ==========================================================================
-- 033 — 사안 흐름 (minnat-crawler storyline_flow.py 가 쓴다)
--
-- 사안 화면이 "언제 누가 뭘 했고 누가 어떻게 받았나" 를 날짜순으로 보여 주려고
-- 기사 단위 흐름을 jsonb 로 둔다. 장(storyline_chapters)과는 별개다.
--
--   { version, summary: {what, what_date, sides:[{who,party,says}], now, as_of},
--     beats: [{date, kind, who, party, text, reacts_to, issue_ids}],
--     off_topic: [issue_id], article_count, model, generated_at }
--
-- 비어 있으면(null) 사이트는 기사 날짜로 기계적 흐름을 만든다.
-- 추가만 한다. 멱등.
-- ==========================================================================

ALTER TABLE storylines ADD COLUMN IF NOT EXISTS flow JSONB;

COMMENT ON COLUMN storylines.flow IS '날짜순 사안 흐름 (storyline_flow.py). null 이면 사이트가 기사로 만든다';
