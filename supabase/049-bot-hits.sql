-- 049: 검색·AI 봇 방문 기록 (서치 콘솔을 기다리지 않는 빠른 피드백)
--
-- middleware 가 알려진 검색·AI 봇 User-Agent 를 만나면 한 줄 남긴다 (사람 방문은 남기지 않음).
-- UA 는 위조될 수 있다 (역방향 DNS 확인 없음): 추세를 보는 용도로만 쓴다.
-- 쓰기는 service role 만. 공개 정책 없음.

CREATE TABLE IF NOT EXISTS bot_hits (
  id          BIGSERIAL   PRIMARY KEY,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  bot         TEXT        NOT NULL,   -- Googlebot, Yeti, bingbot, GPTBot …
  path        TEXT        NOT NULL,   -- 쿼리 없는 경로
  section     TEXT        NOT NULL    -- 첫 경로 조각: issues, stories, saju, sitemap.xml …
);

CREATE INDEX IF NOT EXISTS idx_bot_hits_time ON bot_hits (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bot_hits_bot_time ON bot_hits (bot, created_at DESC);

ALTER TABLE bot_hits ENABLE ROW LEVEL SECURITY;

-- 봇별 하루 방문 (KST)
CREATE OR REPLACE VIEW bot_hits_daily WITH (security_invoker = true) AS
SELECT
  (created_at AT TIME ZONE 'Asia/Seoul')::date AS day_kst,
  bot,
  count(*)              AS hits,
  count(DISTINCT path)  AS pages
FROM bot_hits
GROUP BY 1, 2;

-- 봇 × 구역 하루 방문 (KST): 어떤 종류의 페이지를 긁어가는지
CREATE OR REPLACE VIEW bot_hits_daily_section WITH (security_invoker = true) AS
SELECT
  (created_at AT TIME ZONE 'Asia/Seoul')::date AS day_kst,
  bot,
  section,
  count(*)              AS hits,
  count(DISTINCT path)  AS pages
FROM bot_hits
GROUP BY 1, 2, 3;

-- 오래된 기록 정리 (90일). 루프가 필요할 때 부른다.
CREATE OR REPLACE FUNCTION prune_bot_hits() RETURNS integer
LANGUAGE sql SECURITY INVOKER SET search_path = public AS $$
  WITH d AS (DELETE FROM bot_hits WHERE created_at < now() - interval '90 days' RETURNING 1)
  SELECT count(*)::int FROM d;
$$;
REVOKE ALL ON FUNCTION prune_bot_hits() FROM PUBLIC, anon, authenticated;
