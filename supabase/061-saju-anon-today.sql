-- 061: 로그인 없는 오늘의 사주 — 기기(IP)마다 하루 한 번 세는 칸 (2026-12-24)
--
-- 오늘의 사주 글은 로그인 없이 하루 한 번 열린다 (api/saju/reading anonToday).
-- 횟수를 Redis 에 두지 않는다: 무료 Upstash DB 는 안 쓰면 지워지고(020 때 한 번 겪었다), 세지 못하면 누구든 계속 새로 쓰게 된다.
-- 이 칸이 없거나 세기에 실패하면 앱은 로그인 없는 길을 닫는다 (로그인 안내로 돌린다).
-- IP 는 그대로 두지 않고 앱이 해시해서 넘긴다. 지난 날짜의 줄은 셀 때마다 지운다.

CREATE TABLE IF NOT EXISTS saju_anon_daily (
  day  DATE NOT NULL,                       -- KST 날짜
  who  TEXT NOT NULL,                       -- IP 해시 (sha-256 앞 32자)
  n    INT  NOT NULL DEFAULT 0 CHECK (n >= 0),
  PRIMARY KEY (day, who)
);

-- 정책을 만들지 않는다 = anon·authenticated 접근 불가. service_role 만 읽고 쓴다.
ALTER TABLE saju_anon_daily ENABLE ROW LEVEL SECURITY;

-- 한도 안이면 +1 하고 true, 넘으면 올리지 않고 false. 한 문장으로 원자 처리한다.
CREATE OR REPLACE FUNCTION saju_anon_take(p_day DATE, p_who TEXT, p_limit INT)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_n INT;
BEGIN
  DELETE FROM saju_anon_daily WHERE day < p_day - 2;
  INSERT INTO saju_anon_daily (day, who, n) VALUES (p_day, p_who, 1)
  ON CONFLICT (day, who) DO UPDATE
    SET n = saju_anon_daily.n + 1
    WHERE saju_anon_daily.n < p_limit
  RETURNING n INTO v_n;
  RETURN v_n IS NOT NULL;
END $$;

-- 글을 쓰다 실패했을 때 되돌린다.
CREATE OR REPLACE FUNCTION saju_anon_giveback(p_day DATE, p_who TEXT)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE saju_anon_daily SET n = GREATEST(n - 1, 0) WHERE day = p_day AND who = p_who;
$$;

REVOKE ALL ON FUNCTION saju_anon_take(DATE, TEXT, INT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION saju_anon_giveback(DATE, TEXT)  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION saju_anon_take(DATE, TEXT, INT) TO service_role;
GRANT EXECUTE ON FUNCTION saju_anon_giveback(DATE, TEXT)  TO service_role;
