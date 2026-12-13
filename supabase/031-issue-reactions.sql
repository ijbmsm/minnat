-- ==========================================================================
-- 031 — 기사 반응 한 표 ("이 사건, 어떻게 보세요?")
--
-- 기사를 읽고 바로 나가는 사람이 많아서, 댓글보다 부담이 적은 첫 참여 단계를 둔다.
-- 한 번 누르면 전체 분포와 "본인이 고른 성향"별 분포를 보여 주고 댓글로 잇는다.
--
--   · 로그인 없이도 누를 수 있다. 비로그인은 서버가 발급한 무작위 쿠키 키로 1표만 인정한다.
--   · 진영(camp)은 추정하지 않는다. 로그인 사용자의 user_profiles.display_camp 를
--     투표 시점에 복사하고, 비로그인은 'none' 으로 둔다.
--   · 누가 어디에 눌렀는지는 공개하지 않는다. RLS 를 켜고 정책을 두지 않아서
--     서버(service_role)만 읽고 쓴다. 화면에는 집계만 나간다.
--
-- 멱등. SQL Editor 에 통째로 붙여넣어 실행할 수 있다.
-- ==========================================================================

CREATE TABLE IF NOT EXISTS issue_reactions (
  issue_id   UUID NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
  -- 'u:<user id>' 또는 'a:<쿠키 키>'
  voter_key  TEXT NOT NULL CHECK (char_length(voter_key) BETWEEN 3 AND 80),
  user_id    UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  camp       TEXT NOT NULL DEFAULT 'none' CHECK (camp IN ('blue', 'red', 'free', 'none')),
  choice     TEXT NOT NULL CHECK (choice IN ('serious', 'watch', 'overblown', 'unsure')),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (issue_id, voter_key)
);

CREATE INDEX IF NOT EXISTS idx_issue_reactions_issue ON issue_reactions(issue_id);

ALTER TABLE issue_reactions ENABLE ROW LEVEL SECURITY;
-- 정책 없음: anon / authenticated 는 직접 읽거나 쓸 수 없다.

-- 집계 함수 — 행을 내려받지 않고 (choice, camp) 별 개수만 돌려준다.
CREATE OR REPLACE FUNCTION issue_reaction_counts(p_issue_id UUID)
RETURNS TABLE (choice TEXT, camp TEXT, n BIGINT)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT choice, camp, count(*)::BIGINT AS n
  FROM issue_reactions
  WHERE issue_id = p_issue_id
  GROUP BY choice, camp;
$$;

REVOKE ALL ON FUNCTION issue_reaction_counts(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION issue_reaction_counts(UUID) TO anon, authenticated, service_role;
