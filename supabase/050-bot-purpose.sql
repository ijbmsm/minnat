-- 050: 봇 방문을 용도별로 나눈다
--   search      검색엔진 색인 (Googlebot, Yeti, bingbot …)
--   ai_search   AI 답변에서 검색·인용할 때 가져가는 봇 (OAI-SearchBot, ChatGPT-User, PerplexityBot, Claude-SearchBot …)
--   ai_training AI 학습용 수집 (GPTBot, ClaudeBot, CCBot …)
-- AI 답변에 인용되는지는 ai_search 쪽을 본다. 아침 보고는 bot_hits_daily_purpose 를 읽는다.

CREATE OR REPLACE FUNCTION bot_purpose(bot text) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE
    WHEN bot IN ('OAI-SearchBot','ChatGPT-User','Claude-SearchBot','Claude-User',
                 'PerplexityBot','Perplexity-User','DuckAssistBot') THEN 'ai_search'
    WHEN bot IN ('GPTBot','ClaudeBot','Google-Extended','CCBot','Bytespider',
                 'meta-externalagent','Amazonbot') THEN 'ai_training'
    ELSE 'search'
  END
$$;

CREATE OR REPLACE VIEW bot_hits_daily_purpose WITH (security_invoker = true) AS
SELECT
  (created_at AT TIME ZONE 'Asia/Seoul')::date AS day_kst,
  bot_purpose(bot)      AS purpose,
  bot,
  count(*)              AS hits,
  count(DISTINCT path)  AS pages
FROM bot_hits
GROUP BY 1, 2, 3;
