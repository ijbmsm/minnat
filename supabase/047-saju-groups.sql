-- 047: 단톡방 궁합 (3~8명). 규칙 엔진만 쓴다 — LLM 없음.
-- 사람마다 일주·오행 비율·재성/비겁 개수만 저장한다. 생년월일은 저장하지 않는다.
-- 읽기·쓰기는 전부 API 라우트(service_role) 경유. anon·authenticated 정책 없음.

CREATE TABLE IF NOT EXISTS saju_groups (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token       TEXT NOT NULL UNIQUE,
  title       TEXT CHECK (title IS NULL OR char_length(title) <= 20),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at  TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS saju_group_members (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id    UUID NOT NULL REFERENCES saju_groups(id) ON DELETE CASCADE,
  name        TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 10),
  day_stem    TEXT NOT NULL,
  day_branch  TEXT NOT NULL,
  ratios      JSONB NOT NULL,
  money       SMALLINT NOT NULL DEFAULT 0,
  pals        SMALLINT NOT NULL DEFAULT 0,
  -- 본인만 나갈 수 있게 브라우저에 주는 열쇠 (sha-256 hex 로 저장)
  member_key  TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_saju_group_members_group ON saju_group_members (group_id, created_at);

ALTER TABLE saju_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE saju_group_members ENABLE ROW LEVEL SECURITY;
