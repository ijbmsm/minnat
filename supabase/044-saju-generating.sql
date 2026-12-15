-- 044: 풀이 "쓰는 중" 표시 — 같은 풀이를 두 번 쓰지 않는다
--
-- 휴대폰에서 풀이를 기다리다 새로고침하거나 다른 페이지에 갔다 오면 화면에는 로딩이 없다.
-- 사람은 한 번 더 누르고, 서버는 같은 풀이를 두 번째로 쓰기 시작한다(AI 비용 두 배, 결과가 엇갈림).
-- 쓰기 시작할 때 (user_id, cache_key) 한 줄을 잡고, 저장이 끝나면 지운다.
-- 이미 잡혀 있으면 새로 쓰지 않고 "쓰는 중" 을 돌려준다 → 화면은 저장된 결과를 기다린다.
-- 함수가 중간에 죽어 줄이 남아도 3분 뒤엔 다시 잡을 수 있다 (풀이는 보통 30~60초).

CREATE TABLE IF NOT EXISTS saju_generating (
  user_id    UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  cache_key  TEXT        NOT NULL,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, cache_key)
);

ALTER TABLE saju_generating ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS saju_generating_select_own ON saju_generating;
CREATE POLICY saju_generating_select_own ON saju_generating
  FOR SELECT USING (user_id = auth.uid());

-- 잡기: 비어 있거나 3분 넘게 묵은 줄이면 잡는다. 잡았으면 true.
CREATE OR REPLACE FUNCTION saju_claim_generation(p_cache_key TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_ok  BOOLEAN;
BEGIN
  IF v_uid IS NULL THEN RETURN TRUE; END IF;
  INSERT INTO saju_generating (user_id, cache_key, started_at)
  VALUES (v_uid, p_cache_key, now())
  ON CONFLICT (user_id, cache_key) DO UPDATE SET started_at = now()
    WHERE saju_generating.started_at < now() - interval '3 minutes'
  RETURNING TRUE INTO v_ok;
  RETURN COALESCE(v_ok, FALSE);
END $$;

CREATE OR REPLACE FUNCTION saju_release_generation(p_cache_key TEXT)
RETURNS VOID
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  DELETE FROM saju_generating WHERE user_id = auth.uid() AND cache_key = p_cache_key;
$$;

REVOKE ALL ON FUNCTION saju_claim_generation(TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION saju_release_generation(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION saju_claim_generation(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION saju_release_generation(TEXT) TO authenticated;
