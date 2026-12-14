-- ==========================================================================
-- 040 — 구조 점검 기록 (연결·묶음·순서가 맞는지)
--
-- 크롤러 structure_audit.py 가 크롤 뒤마다 쓴다. 사이트는 읽지 않는다 — 운영 기록이다.
--   · structure_audit_runs : 한 번 돌 때마다 한 줄. metrics 에 유형별 오류 수·비율,
--     fixed 에 자동으로 고친 것(되돌리기용 백업 위치 포함)을 남긴다.
--
-- issue_relations.said 에 'same'(같은 일을 다룬 다른 보도)이 들어갈 수 있다 — said 에는 CHECK 가 없어서
-- 따로 바꿀 것이 없다. kind 는 그대로 earlier·later·other_side·none 이다.
--
-- 추가만 한다. 멱등. SQL Editor 에 통째로 붙여넣어 실행할 수 있다.
-- ==========================================================================

CREATE TABLE IF NOT EXISTS structure_audit_runs (
  id        BIGSERIAL PRIMARY KEY,
  ran_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- crawl(크롤 뒤 자동) · manual · eval
  source    TEXT NOT NULL DEFAULT 'manual',
  metrics   JSONB NOT NULL,
  fixed     JSONB,
  model     TEXT
);

CREATE INDEX IF NOT EXISTS structure_audit_runs_ran_at ON structure_audit_runs (ran_at DESC);

-- 공개 읽기 없음 — service key 로만 읽고 쓴다
ALTER TABLE structure_audit_runs ENABLE ROW LEVEL SECURITY;
