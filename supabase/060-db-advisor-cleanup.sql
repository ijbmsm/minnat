-- 060 · Supabase 보안·성능 점검(advisors) 정리 — 2026-12-23 프로덕션 적용 완료
-- 적용은 MCP migration 060~063 네 번으로 나눠 했다. 이 파일은 그 기록이다. 다시 돌려도 안전하다.

-- ① 트리거·내부용 SECURITY DEFINER 함수는 API(/rest/v1/rpc)로 못 부르게
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
revoke execute on function public.update_post_like_count() from public, anon, authenticated;
revoke execute on function public.update_issue_comment_like_count() from public, anon, authenticated;
-- 사이트는 이 둘을 서비스 키로만 부른다 (api/debates/[id]/votes, api/issues/[id]/reactions)
revoke execute on function public.debate_vote_counts(uuid) from public, anon, authenticated;
revoke execute on function public.issue_reaction_counts(uuid) from public, anon, authenticated;
-- 사이트 코드가 부르지 않는 사주 함수. 나머지 saju_* 는 로그인 사용자가 부르므로 그대로 둔다
revoke execute on function public.saju_use_free() from public, anon, authenticated;
revoke execute on function public.saju_touch_today(date) from public, anon, authenticated;
-- 점수 재계산은 크롤러(서비스 키)만
revoke execute on function public.rescore(text) from public, anon, authenticated;
revoke execute on function public.rescore_all() from public, anon, authenticated;
grant execute on function public.rescore(text), public.rescore_all() to service_role;
-- search_path 고정
alter function public.update_post_like_count() set search_path = public;
alter function public.handle_new_user() set search_path = public;
alter function public.update_issue_comment_like_count() set search_path = public;
alter function public.rescore(text) set search_path = public;
alter function public.rescore_all() set search_path = public;

-- ② 뷰는 부르는 사람 권한으로 (사이트는 두 뷰를 읽지 않는다. 화면은 board_cases)
alter view public.case_board set (security_invoker = true);
alter view public.scoring_compare set (security_invoker = true);
revoke insert, update, delete, truncate, references, trigger on public.case_board, public.scoring_compare from anon, authenticated;

-- ③ RLS 정책 51곳: auth.uid()/auth.role() 을 (select …) 로 감싸 행마다 다시 부르지 않게. 의미는 같다
do $$
declare p record; q text; w text; s text;
begin
  for p in select tablename, policyname, qual, with_check from pg_policies
           where schemaname='public' and (coalesce(qual,'')||coalesce(with_check,'')) ~ 'auth\.(uid|role)\(\)'
  loop
    q := regexp_replace(regexp_replace(p.qual, '(?<!select )auth\.uid\(\)', '(select auth.uid())', 'g'), '(?<!select )auth\.role\(\)', '(select auth.role())', 'g');
    w := regexp_replace(regexp_replace(p.with_check, '(?<!select )auth\.uid\(\)', '(select auth.uid())', 'g'), '(?<!select )auth\.role\(\)', '(select auth.role())', 'g');
    s := format('alter policy %I on public.%I', p.policyname, p.tablename);
    if q is not null then s := s || ' using (' || q || ')'; end if;
    if w is not null then s := s || ' with check (' || w || ')'; end if;
    execute s;
  end loop;
end $$;

-- ④ 인덱스 없는 외래키 21개
create index if not exists idx_board_posts_user_id on public.board_posts (user_id);
create index if not exists idx_case_scores_scoring_version on public.case_scores (scoring_version);
create index if not exists idx_cluster_issues_issue_id on public.cluster_issues (issue_id);
create index if not exists idx_debate_comments_user_id on public.debate_comments (user_id);
create index if not exists idx_debate_votes_user_id on public.debate_votes (user_id);
create index if not exists idx_disp_cases_merged_into on public.disp_cases (merged_into);
create index if not exists idx_disp_codes_issue_id on public.disp_codes (issue_id);
create index if not exists idx_issue_clusters_representative_issue_id on public.issue_clusters (representative_issue_id);
create index if not exists idx_issue_comments_user_id on public.issue_comments (user_id);
create index if not exists idx_issue_reactions_user_id on public.issue_reactions (user_id);
create index if not exists idx_issues_politician_id on public.issues (politician_id);
create index if not exists idx_politician_responses_issue_id on public.politician_responses (issue_id);
create index if not exists idx_politician_responses_politician_id on public.politician_responses (politician_id);
create index if not exists idx_politicians_party_id on public.politicians (party_id);
create index if not exists idx_saju_invites_invitee_id on public.saju_invites (invitee_id);
create index if not exists idx_saju_invites_reading_id on public.saju_invites (reading_id);
create index if not exists idx_storyline_articles_event_id on public.storyline_articles (event_id);
create index if not exists idx_storyline_articles_issue_id on public.storyline_articles (issue_id);
create index if not exists idx_storyline_candidates_event_id on public.storyline_candidates (event_id);
create index if not exists idx_storyline_offtopic_issue_id on public.storyline_offtopic (issue_id);
create index if not exists idx_storyline_slug_aliases_storyline_id on public.storyline_slug_aliases (storyline_id);

-- 쓰이지 않는 인덱스 24개(unused_index)는 지우지 않았다. 통계가 초기화된 지 얼마 안 됐을 수 있다.
