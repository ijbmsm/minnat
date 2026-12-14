-- 042: 지금 뜨는 이슈 — 기사 끝 독자 질문 투표
--
-- 질문과 보기는 radar_issues.explain.question 에 있다(크롤러가 씀). 여기는 표만 남긴다.
-- 비로그인도 누를 수 있다: 서버가 httpOnly 쿠키(mn_vk)로 무작위 키를 주고 (이슈, 키) 당 한 표.
-- 다시 누르면 고른 보기가 바뀐다. 읽기·쓰기는 서버(service role)만 — 공개 정책 없음.

CREATE TABLE IF NOT EXISTS radar_poll_votes (
  issue_id    UUID        NOT NULL REFERENCES radar_issues(id) ON DELETE CASCADE,
  voter_key   TEXT        NOT NULL,
  choice      SMALLINT    NOT NULL CHECK (choice BETWEEN 0 AND 2),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (issue_id, voter_key)
);

ALTER TABLE radar_poll_votes ENABLE ROW LEVEL SECURITY;

-- 보기별 표 수
CREATE OR REPLACE FUNCTION radar_poll_counts(p_issue_id UUID)
RETURNS TABLE (choice SMALLINT, n BIGINT)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT v.choice, count(*) FROM radar_poll_votes v WHERE v.issue_id = p_issue_id GROUP BY v.choice;
$$;

REVOKE ALL ON FUNCTION radar_poll_counts(UUID) FROM PUBLIC, anon, authenticated;
