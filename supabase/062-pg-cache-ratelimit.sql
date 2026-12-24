-- 062: 캐시와 횟수 제한을 Postgres 로 (2026-12-24)
--
-- 지금까지 Upstash Redis 에 두었는데, 무료 DB 가 안 쓰면 지워진다. 2026-09 에 한 번, 2026-12 에 또 주소가 사라져
-- 풀이 캐시와 횟수 제한이 조용히 꺼져 있었다. Supabase 를 Pro 로 올렸으니 Redis 를 걷고 여기로 옮긴다 (사용자 결정).
-- 둘 다 service_role 만 읽고 쓴다 (정책 없음). 지난 줄은 쓸 때 가끔 지운다.

CREATE TABLE IF NOT EXISTS app_kv (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL,
  expires_at TIMESTAMPTZ,                  -- NULL 이면 지우지 않는다
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS app_kv_expires_idx ON app_kv (expires_at) WHERE expires_at IS NOT NULL;
ALTER TABLE app_kv ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION app_kv_set(p_key TEXT, p_value TEXT, p_ttl_sec INT)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO app_kv (key, value, expires_at, updated_at)
  VALUES (p_key, p_value, CASE WHEN p_ttl_sec IS NULL THEN NULL ELSE now() + make_interval(secs => p_ttl_sec) END, now())
  ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, expires_at = EXCLUDED.expires_at, updated_at = now();
  -- 쉰 번에 한 번쯤 지난 줄을 걷는다
  IF random() < 0.02 THEN DELETE FROM app_kv WHERE expires_at IS NOT NULL AND expires_at < now(); END IF;
END $$;

CREATE TABLE IF NOT EXISTS app_rate (
  key        TEXT   NOT NULL,
  bucket     BIGINT NOT NULL,              -- floor(지금 초 / 창 길이)
  n          INT    NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (key, bucket)
);
CREATE INDEX IF NOT EXISTS app_rate_expires_idx ON app_rate (expires_at);
ALTER TABLE app_rate ENABLE ROW LEVEL SECURITY;

-- 창(p_window_sec) 안에서 p_limit 번까지 true. 넘으면 올리지 않고 false. 한 문장으로 원자 처리한다.
CREATE OR REPLACE FUNCTION app_rate_take(p_key TEXT, p_limit INT, p_window_sec INT)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_bucket BIGINT := floor(extract(epoch FROM now()) / GREATEST(p_window_sec, 1));
  v_n INT;
BEGIN
  INSERT INTO app_rate (key, bucket, n, expires_at)
  VALUES (p_key, v_bucket, 1, now() + make_interval(secs => GREATEST(p_window_sec, 1) * 2))
  ON CONFLICT (key, bucket) DO UPDATE SET n = app_rate.n + 1 WHERE app_rate.n < p_limit
  RETURNING n INTO v_n;
  IF random() < 0.02 THEN DELETE FROM app_rate WHERE expires_at < now(); END IF;
  RETURN v_n IS NOT NULL;
END $$;

REVOKE ALL ON FUNCTION app_kv_set(TEXT, TEXT, INT)      FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_rate_take(TEXT, INT, INT)    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION app_kv_set(TEXT, TEXT, INT)   TO service_role;
GRANT EXECUTE ON FUNCTION app_rate_take(TEXT, INT, INT) TO service_role;
