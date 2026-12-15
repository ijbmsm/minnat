-- 043: 방문·핵심 행동 측정 (1st-party)
--
-- GA 는 화면으로만 볼 수 있어 운영 중 "뭐가 먹히는지"를 바로 묻기 어렵다. 같은 이벤트를
-- 여기에도 남겨 SQL 한 줄로 본다. 개인정보는 넣지 않는다: IP·생년월일·이름 없음.
-- visitor_id / session_id 는 브라우저가 만든 무작위 값(localStorage / sessionStorage).
-- 쓰기는 /api/t (service role) 만. 공개 정책 없음.

CREATE TABLE IF NOT EXISTS site_events (
  id          BIGSERIAL   PRIMARY KEY,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  event       TEXT        NOT NULL,
  path        TEXT,
  visitor_id  TEXT,
  session_id  TEXT,
  referrer    TEXT,          -- 참조 도메인만 (경로·쿼리 없음)
  source      TEXT,          -- ?from= / utm_source
  device      TEXT,          -- mobile | desktop
  country     TEXT,
  props       JSONB       NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_site_events_event_time ON site_events (event, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_site_events_time ON site_events (created_at DESC);

ALTER TABLE site_events ENABLE ROW LEVEL SECURITY;

-- 운영 확인용 일별 요약 (KST). security_invoker 라 anon 은 못 읽는다.
CREATE OR REPLACE VIEW site_events_daily WITH (security_invoker = true) AS
SELECT
  (created_at AT TIME ZONE 'Asia/Seoul')::date AS day_kst,
  event,
  count(*)                    AS events,
  count(DISTINCT visitor_id)  AS visitors
FROM site_events
GROUP BY 1, 2;

-- 초대 링크: 로그인 없이도 만든다 (inviter_id 없음). 받은 사람 누구나 점수를 본다.
ALTER TABLE saju_invites ALTER COLUMN inviter_id DROP NOT NULL;
