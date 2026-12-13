-- ==========================================================================
-- 032 — 사건 관계 판정 결과 (minnat-crawler relation_judge.py 가 쓴다)
--
-- 사이트의 관계 규칙(src/lib/relations.ts)은 겹치는 말이 있어야만 잇는다.
-- 말이 안 겹치는 원인→결과(발언→징계)와 반론은 크롤러가 Sonnet 5.5 로 판정해 여기 쌓는다.
--
--   · 한 쌍에 한 줄. issue_id 가 판정할 때 기준이었던 기사, related_id 가 상대.
--     kind 는 기준 기사에서 본 관계 — earlier(상대가 앞선 원인) / later(상대가 다음 단계) /
--     other_side(다른 쪽 반응) / none(잇지 않기로 함, 다시 묻지 않으려고 남긴다).
--   · 근거로 두 기사에서 그대로 인용한 구절을 남긴다. 화면에 그대로 보여 준다.
--   · said 는 모델이 실제로 한 답. kind='none' 이면서 said='none' 이면 모델이 "같은 일이 아니다"라고
--     본 쌍이다. 사이트는 겹치는 말 규칙이 이은 연결이라도 이 쌍은 지운다.
--     (said 가 관계인데 kind 가 none 이면 확신이 낮거나 인용이 원문에 없어서 버린 것 — 지우지 않는다)
--   · 공개 읽기는 전부(공개 기사에서 나온 인용·판정뿐이다). 쓰기는 서버(service_role)만.
--
-- 멱등. SQL Editor 에 통째로 붙여넣어 실행할 수 있다.
-- ==========================================================================

CREATE TABLE IF NOT EXISTS issue_relations (
  issue_id      UUID NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
  related_id    UUID NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
  kind          TEXT NOT NULL CHECK (kind IN ('earlier', 'later', 'other_side', 'none')),
  anchor_quote  TEXT,
  related_quote TEXT,
  reason        TEXT,
  confidence    TEXT,
  model         TEXT,
  said          TEXT,
  judged_at     TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (issue_id, related_id),
  CHECK (issue_id <> related_id)
);

ALTER TABLE issue_relations ADD COLUMN IF NOT EXISTS said TEXT;

CREATE INDEX IF NOT EXISTS idx_issue_relations_related ON issue_relations(related_id);

ALTER TABLE issue_relations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS issue_relations_public_read ON issue_relations;
CREATE POLICY issue_relations_public_read ON issue_relations
  FOR SELECT USING (true);
