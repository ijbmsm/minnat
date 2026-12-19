-- 051: 방문자 쪽 statement timeout(anon 3초) 줄이기 — 2026-12-19 루프 점검
--
-- 근거 (Vercel 런타임 에러 24시간, 2026-12-19 00:4x UTC 기준):
--   / (첫 화면)      getBoardCases  3/3 재시도 모두 timeout → 첫 화면 실패 1번 (12-18 15:32Z)
--   /issues/[id]     getIssueFlow   timeout 4번, getSimilarEvents 2번
-- pg_stat_statements: board_cases 평균 268ms·최대 2.0s.
--   EXPLAIN: 사건 119개마다 issue_clusters 를 통째로 훑음(case_id 색인 없음,
--   loop 119 × 2,505행, 버퍼 74,021).
-- issues.actor_name 단독·정렬 조회도 색인이 없어 published_at 색인을 훑고 거른다.
--
-- 둘 다 작은 표(issue_clusters 2.5천, issues 6천 행)라 잠금 시간은 짧다.
-- 되돌리기: drop index if exists idx_clusters_case_recent, idx_issues_actor_published;

create index if not exists idx_clusters_case_recent
  on public.issue_clusters (case_id, last_reported_at desc nulls last)
  where case_id is not null;

create index if not exists idx_issues_actor_published
  on public.issues (actor_name, published_at desc);

analyze public.issue_clusters;
analyze public.issues;
