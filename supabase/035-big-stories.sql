-- ==========================================================================
-- 035 — 큰 이슈 (정치가 아닌, 나라 전체가 이야기하는 일)
--
-- 크롤러 big_stories.py 가 쓴다. 정치 사안(storylines)과 따로 둔다:
--   · 기준이 다르다 — 정치 사안은 정치인 발언·절차로 묶고, 큰 이슈는 보도량으로 고른다.
--   · 화면도 /big 아래 따로 보인다.
--
--   trend_headlines   주요 언론 전체기사 RSS 제목 (최근 10일, 서버만). 후보 찾기용
--   big_stories       후보와 큰 이슈. hidden=false 만 공개. evidence 에 잰 보도량
--   big_story_articles 큰 이슈에 묶인 기사 (제목·매체·보도일·링크만, 본문 없음)
--
-- 멱등. SQL Editor 에 통째로 붙여넣어 실행할 수 있다.
-- ==========================================================================

CREATE TABLE IF NOT EXISTS trend_headlines (
  url          TEXT PRIMARY KEY,
  title        TEXT NOT NULL,
  summary      TEXT,
  outlet       TEXT NOT NULL,
  published_at TIMESTAMPTZ NOT NULL,
  created_at   TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_trend_headlines_published ON trend_headlines(published_at DESC);
ALTER TABLE trend_headlines ENABLE ROW LEVEL SECURITY;
-- 정책 없음: 서버(service_role)만 읽고 쓴다.

CREATE TABLE IF NOT EXISTS big_stories (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug             TEXT NOT NULL UNIQUE,
  title            TEXT NOT NULL,
  category         TEXT NOT NULL DEFAULT '기타',
  blurb            TEXT,
  query            TEXT NOT NULL,
  anchors          TEXT[] NOT NULL DEFAULT '{}',
  -- {"articles":, "outlets":, "major_outlets":, "active_days":, "days":, "first":, "last":, "peak_day":, "window_days":}
  evidence         JSONB,
  flow             JSONB,
  flow_fingerprint TEXT,
  status           TEXT NOT NULL DEFAULT 'ongoing' CHECK (status IN ('ongoing', 'closed')),
  started_at       DATE,
  last_seen_at     DATE,
  measured_at      TIMESTAMPTZ,
  hidden           BOOLEAN NOT NULL DEFAULT true,
  -- small: 아직 기준 미달 · politics/entertainment: 판정에서 뺌 · manual: 사람이 내림
  hidden_reason    TEXT,
  created_at       TIMESTAMPTZ DEFAULT now(),
  updated_at       TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_big_stories_visible ON big_stories(last_seen_at DESC) WHERE hidden = false;

ALTER TABLE big_stories ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "big_stories_public_read" ON big_stories;
CREATE POLICY "big_stories_public_read" ON big_stories FOR SELECT USING (hidden = false);

CREATE TABLE IF NOT EXISTS big_story_articles (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  story_id     UUID NOT NULL REFERENCES big_stories(id) ON DELETE CASCADE,
  url          TEXT NOT NULL,
  title        TEXT NOT NULL,
  summary      TEXT,
  outlet       TEXT,
  published_at TIMESTAMPTZ NOT NULL,
  created_at   TIMESTAMPTZ DEFAULT now(),
  UNIQUE (story_id, url)
);
CREATE INDEX IF NOT EXISTS idx_big_story_articles_story ON big_story_articles(story_id, published_at);

ALTER TABLE big_story_articles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "big_story_articles_public_read" ON big_story_articles;
CREATE POLICY "big_story_articles_public_read" ON big_story_articles FOR SELECT
  USING (EXISTS (SELECT 1 FROM big_stories s WHERE s.id = story_id AND s.hidden = false));
