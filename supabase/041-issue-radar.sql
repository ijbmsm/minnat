-- ==========================================================================
-- 041 — 이슈 레이더 (지금 뜨는 이슈)
--
-- 크롤러 radar.py 가 30분마다 쓴다. 여러 곳에서 동시에 늘어나는 이야기를 잡아
-- 무슨 일인지·어떻게 시작됐는지·다음은 무엇인지 기사로 확인해 정리한다.
--
--   radar_signals        관측한 제목 (뉴스 RSS·구글 트렌드·커뮤니티 인기글). 서버만, 7일 보관.
--                        커뮤니티 글 제목은 약관상 화면에 싣지 않는다 — 셈과 감지에만 쓴다.
--   radar_issues         감지한 이슈. hidden=false 만 공개. explain 에 설명과 출처 번호.
--   radar_issue_articles 이슈를 설명한 근거 기사 (제목·매체·시각·링크만, 본문 없음)
--   radar_runs           실행 기록 (몇 개 읽었고 모델에 얼마 썼는지). 서버만.
--
-- 멱등. SQL Editor 에 통째로 붙여넣어 실행할 수 있다.
-- ==========================================================================

CREATE TABLE IF NOT EXISTS radar_signals (
  id           BIGSERIAL PRIMARY KEY,
  source       TEXT NOT NULL,          -- 'news:연합뉴스', 'community:ruliweb', 'trend:google', 'wiki:ko'
  kind         TEXT NOT NULL CHECK (kind IN ('news', 'community', 'trend', 'wiki')),
  title        TEXT NOT NULL,
  url          TEXT NOT NULL,
  metric       INTEGER,                -- 트렌드 검색량(대략), 위키 조회수, 게시판 순위
  ai_ok        BOOLEAN NOT NULL DEFAULT true,  -- false: robots 가 AI 봇을 막은 곳. 모델에 넣지 않는다
  published_at TIMESTAMPTZ,
  seen_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (source, url)
);
CREATE INDEX IF NOT EXISTS idx_radar_signals_seen ON radar_signals(seen_at DESC);
ALTER TABLE radar_signals ENABLE ROW LEVEL SECURITY;
-- 정책 없음: 서버(service_role)만 읽고 쓴다.

CREATE TABLE IF NOT EXISTS radar_issues (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug          TEXT NOT NULL UNIQUE,
  title         TEXT NOT NULL,
  section       TEXT NOT NULL DEFAULT '사회',
  query         TEXT NOT NULL,
  anchors       TEXT[] NOT NULL DEFAULT '{}',
  status        TEXT NOT NULL DEFAULT 'rising' CHECK (status IN ('rising', 'hot', 'cooling', 'past')),
  score         REAL NOT NULL DEFAULT 0,
  peak_score    REAL NOT NULL DEFAULT 0,
  -- {"news_outlets":, "boards":, "board_names":[], "trend":{"keyword":,"traffic":}, "families":[], "hourly":[{"h":,"news":,"community":,"trend":}],
  --  "first":{"at":,"kind":,"source":}, "spread":[{"at":,"kind":,"source":}], "articles":, "outlets":}
  signals       JSONB NOT NULL DEFAULT '{}'::jsonb,
  -- {"headline":, "what":[{"text":,"cites":[]}], "why":[...], "next":[...], "trail":[{"at":,"text":,"cites":[]}],
  --  "checked":{"kept":,"dropped":}, "model":, "version":}
  explain       JSONB,
  explained_at  TIMESTAMPTZ,
  explain_count INTEGER NOT NULL DEFAULT 0,
  related       JSONB,                 -- {"story": {"slug":, "title":}, "big": {...}}
  first_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  peak_at       TIMESTAMPTZ,
  last_seen_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  hidden        BOOLEAN NOT NULL DEFAULT true,
  -- thin: 근거 기사 부족 · excluded: 판정에서 뺌(사생활 등) · unverified: 설명이 확인을 못 넘김 · manual
  hidden_reason TEXT,
  created_at    TIMESTAMPTZ DEFAULT now(),
  updated_at    TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_radar_issues_visible ON radar_issues(last_seen_at DESC) WHERE hidden = false;
ALTER TABLE radar_issues ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "radar_issues_public_read" ON radar_issues;
CREATE POLICY "radar_issues_public_read" ON radar_issues FOR SELECT USING (hidden = false);

CREATE TABLE IF NOT EXISTS radar_issue_articles (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  issue_id     UUID NOT NULL REFERENCES radar_issues(id) ON DELETE CASCADE,
  ref          INTEGER NOT NULL,       -- 설명의 [n] 번호
  url          TEXT NOT NULL,
  title        TEXT NOT NULL,
  outlet       TEXT,
  published_at TIMESTAMPTZ NOT NULL,
  created_at   TIMESTAMPTZ DEFAULT now(),
  UNIQUE (issue_id, url)
);
CREATE INDEX IF NOT EXISTS idx_radar_issue_articles_issue ON radar_issue_articles(issue_id, published_at);
ALTER TABLE radar_issue_articles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "radar_issue_articles_public_read" ON radar_issue_articles;
CREATE POLICY "radar_issue_articles_public_read" ON radar_issue_articles FOR SELECT
  USING (EXISTS (SELECT 1 FROM radar_issues i WHERE i.id = issue_id AND i.hidden = false));

CREATE TABLE IF NOT EXISTS radar_runs (
  id          BIGSERIAL PRIMARY KEY,
  started_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at TIMESTAMPTZ,
  -- {"signals":{"news":,"community":,"trend":,"wiki":}, "candidates":, "new":, "updated":, "explained":}
  counts      JSONB NOT NULL DEFAULT '{}'::jsonb,
  -- {"haiku":{"in":,"out":}, "sonnet":{"in":,"out":}, "usd":}
  cost        JSONB NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS idx_radar_runs_started ON radar_runs(started_at DESC);
ALTER TABLE radar_runs ENABLE ROW LEVEL SECURITY;
-- 정책 없음: 서버만. 화면의 '마지막 확인' 은 공개 이슈의 updated_at 으로 보인다.
