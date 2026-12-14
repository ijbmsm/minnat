-- ==========================================================================
-- 037 — 커뮤니티 반응 (사안별로 여러 커뮤니티에서 얼마나, 어느 쪽으로 이야기하나)
--
-- 크롤러 community_reactions.py 가 쓴다. 근거와 원칙은 그 파일 머리 주석에 있다.
--   community_posts      게시판 글 목록 (제목은 판정용, 30일 뒤 삭제, 서버만). 글쓴이 정보 없음
--   community_reactions  (사안, 커뮤니티) 별 집계 — 글 수·성향 수·우리가 쓴 요약·원문 링크. 공개
--   community_leans      커뮤니티별 최근 30일 정치 글 성향 분포. 공개
--
-- 글 제목은 공개 테이블에 두지 않는다(각 사이트 약관이 복제를 막는다).
-- 멱등. SQL Editor 에 통째로 붙여넣어 실행할 수 있다.
-- ==========================================================================

CREATE TABLE IF NOT EXISTS community_posts (
  id             BIGSERIAL PRIMARY KEY,
  source         TEXT NOT NULL,
  board          TEXT NOT NULL,
  post_id        TEXT NOT NULL,
  url            TEXT NOT NULL,
  title          TEXT NOT NULL,
  posted_at      TIMESTAMPTZ,
  views          INTEGER NOT NULL DEFAULT 0,
  comments       INTEGER NOT NULL DEFAULT 0,
  likes          INTEGER NOT NULL DEFAULT 0,
  storyline_slug TEXT,
  stance         TEXT CHECK (stance IN ('pro_gov', 'pro_opp', 'neutral', 'not_political')),
  matched_by     TEXT CHECK (matched_by IN ('ai', 'keyword')),
  judged_at      TIMESTAMPTZ,
  fetched_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (source, post_id)
);
CREATE INDEX IF NOT EXISTS idx_community_posts_fetched ON community_posts(fetched_at DESC);
CREATE INDEX IF NOT EXISTS idx_community_posts_unjudged ON community_posts(fetched_at) WHERE judged_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_community_posts_story ON community_posts(storyline_slug) WHERE storyline_slug IS NOT NULL;
ALTER TABLE community_posts ENABLE ROW LEVEL SECURITY;
-- 정책 없음: 서버(service_role)만 읽고 쓴다.

CREATE TABLE IF NOT EXISTS community_reactions (
  storyline_slug TEXT NOT NULL,
  source         TEXT NOT NULL,
  post_count     INTEGER NOT NULL DEFAULT 0,
  comment_count  INTEGER NOT NULL DEFAULT 0,
  judged_count   INTEGER NOT NULL DEFAULT 0,
  pro_gov        INTEGER NOT NULL DEFAULT 0,
  pro_opp        INTEGER NOT NULL DEFAULT 0,
  neutral        INTEGER NOT NULL DEFAULT 0,
  show_stance    BOOLEAN NOT NULL DEFAULT false,
  summary        TEXT,
  -- [{"url":, "posted_at":, "comments":}] 제목 없음
  links          JSONB NOT NULL DEFAULT '[]',
  fingerprint    TEXT,
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (storyline_slug, source)
);
ALTER TABLE community_reactions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "community_reactions_public_read" ON community_reactions;
CREATE POLICY "community_reactions_public_read" ON community_reactions FOR SELECT USING (true);

CREATE TABLE IF NOT EXISTS community_leans (
  source        TEXT PRIMARY KEY,
  n             INTEGER NOT NULL DEFAULT 0,
  pro_gov       INTEGER NOT NULL DEFAULT 0,
  pro_opp       INTEGER NOT NULL DEFAULT 0,
  neutral       INTEGER NOT NULL DEFAULT 0,
  not_political INTEGER NOT NULL DEFAULT 0,
  show          BOOLEAN NOT NULL DEFAULT false,
  days          INTEGER NOT NULL DEFAULT 30,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE community_leans ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "community_leans_public_read" ON community_leans;
CREATE POLICY "community_leans_public_read" ON community_leans FOR SELECT USING (true);

-- 최근 기사가 붙은 사안 — 크롤러가 글을 맞출 대상
CREATE OR REPLACE FUNCTION community_active_storylines(days INTEGER DEFAULT 14, max_rows INTEGER DEFAULT 30)
RETURNS TABLE (slug TEXT, title TEXT, match_keywords JSONB, people JSONB, last_at TIMESTAMPTZ)
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT s.slug, s.title, s.match_keywords, s.people, max(i.published_at) AS last_at
  FROM storylines s
  JOIN storyline_articles sa ON sa.storyline_id = s.id AND coalesce(sa.hidden, false) = false
  JOIN issues i ON i.id = sa.issue_id
  WHERE coalesce(s.hidden, false) = false
  GROUP BY s.id
  HAVING max(i.published_at) >= now() - make_interval(days => days)
  ORDER BY max(i.published_at) DESC
  LIMIT max_rows;
$$;
REVOKE ALL ON FUNCTION community_active_storylines(INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION community_active_storylines(INTEGER, INTEGER) TO service_role;
