-- ==========================================================================
-- 036 — 쟁점 토론 (사안마다 질문 하나 · 양쪽 논거 · 독자 투표 · 편별 댓글)
--
-- 크롤러 storyline_debate.py 가 story_debates 를 쓴다. 의견이 실제로 갈리는 사안에만 만든다.
--
-- 투표는 표본을 뽑은 여론조사가 아니다. 화면에 "독자 참여 투표" 로 밝히고,
-- 선거·정당·후보를 묻는 질문은 크롤러가 만들지 않는다 (공직선거법 제108조).
-- 선거일 전 6일부터는 사이트가 결과를 숨긴다 (src/lib/debate.ts).
--
--   · 투표: 로그인 없이도 1표. 비로그인은 서버가 발급한 쿠키 키(031 과 같은 방식).
--     누가 어디에 눌렀는지는 공개하지 않는다 — RLS 정책 없이 서버만 읽고 쓰고, 화면엔 집계만.
--     진영(camp)을 기록하지 않는다. 진영별 분포는 보여 주지 않는다 (편 가르기 지표가 되지 않게).
--   · 댓글: 로그인 필요. 어느 편 의견인지(a/b/none)를 글쓴이가 고른다.
--
-- 멱등. SQL Editor 에 통째로 붙여넣어 실행할 수 있다.
-- ==========================================================================

CREATE TABLE IF NOT EXISTS story_debates (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  storyline_id  UUID NOT NULL UNIQUE REFERENCES storylines(id) ON DELETE CASCADE,
  question      TEXT NOT NULL DEFAULT '',
  background    TEXT,
  -- {"label", "position", "arguments": [{"text", "issue_ids": [...]}]}
  side_a        JSONB NOT NULL DEFAULT '{}',
  side_b        JSONB NOT NULL DEFAULT '{}',
  model         TEXT,
  generated_at  TIMESTAMPTZ DEFAULT now(),
  hidden        BOOLEAN NOT NULL DEFAULT false,
  -- not_debatable: 모델이 토론거리가 아니라고 본 사안 (다시 묻지 않게 남긴다) · manual
  hidden_reason TEXT,
  created_at    TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE story_debates ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "story_debates_public_read" ON story_debates;
CREATE POLICY "story_debates_public_read" ON story_debates FOR SELECT USING (hidden = false);

CREATE TABLE IF NOT EXISTS debate_votes (
  debate_id  UUID NOT NULL REFERENCES story_debates(id) ON DELETE CASCADE,
  voter_key  TEXT NOT NULL CHECK (char_length(voter_key) BETWEEN 3 AND 80),
  user_id    UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  side       TEXT NOT NULL CHECK (side IN ('a', 'b')),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (debate_id, voter_key)
);
CREATE INDEX IF NOT EXISTS idx_debate_votes_debate ON debate_votes(debate_id);
ALTER TABLE debate_votes ENABLE ROW LEVEL SECURITY;
-- 정책 없음: anon / authenticated 는 직접 읽거나 쓸 수 없다.

CREATE OR REPLACE FUNCTION debate_vote_counts(p_debate_id UUID)
RETURNS TABLE (side TEXT, n BIGINT)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT side, count(*)::BIGINT AS n FROM debate_votes WHERE debate_id = p_debate_id GROUP BY side;
$$;
REVOKE ALL ON FUNCTION debate_vote_counts(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION debate_vote_counts(UUID) TO anon, authenticated, service_role;

CREATE TABLE IF NOT EXISTS debate_comments (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  debate_id  UUID NOT NULL REFERENCES story_debates(id) ON DELETE CASCADE,
  user_id    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  side       TEXT NOT NULL DEFAULT 'none' CHECK (side IN ('a', 'b', 'none')),
  body       TEXT NOT NULL CHECK (char_length(body) >= 2 AND char_length(body) <= 500),
  created_at TIMESTAMPTZ DEFAULT now(),
  deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_debate_comments_debate ON debate_comments(debate_id, created_at DESC);
ALTER TABLE debate_comments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "debate_comments_public_read" ON debate_comments;
CREATE POLICY "debate_comments_public_read" ON debate_comments FOR SELECT USING (deleted_at IS NULL);
DROP POLICY IF EXISTS "debate_comments_auth_insert" ON debate_comments;
CREATE POLICY "debate_comments_auth_insert" ON debate_comments FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "debate_comments_owner_update" ON debate_comments;
CREATE POLICY "debate_comments_owner_update" ON debate_comments FOR UPDATE USING (auth.uid() = user_id);
