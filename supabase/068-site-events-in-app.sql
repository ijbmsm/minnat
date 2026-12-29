-- 068 · 방문 기록에 '어느 앱 안 브라우저인지' — 2026-12-29
--
-- 왜: 12-27~28 m.facebook.com 방문(미국·0초·짝 방문)을 사람/메타 확인 브라우저로 가르지 못했고,
-- 12-28 인스타그램 유입은 참조 도메인으로만 알았다. /api/t 가 User-Agent 에서 짧은 이름만
-- (instagram·facebook·threads·kakaotalk·naver·daum·line·everytime·x) 뽑아 넣는다. UA 원문은 남기지 않는다.
-- site_sessions 에도 같은 칸을 맨 끝에 붙인다(067 의 looks_human 규칙 그대로).
-- 되돌리기: 칸을 지우기 전에 /api/t 가 in_app 을 안 넣게 먼저 되돌릴 것(없는 칸에 넣으면 insert 가 실패한다).

alter table public.site_events add column if not exists in_app text;

create or replace view public.site_sessions
with (security_invoker = true) as
select
  session_id,
  min(visitor_id)                                                     as visitor_id,
  min(created_at)                                                     as started_at,
  max(created_at)                                                     as ended_at,
  extract(epoch from max(created_at) - min(created_at))::int         as seconds,
  max(country)                                                        as country,
  max(device)                                                         as device,
  max(referrer)                                                       as referrer,
  max(source)                                                         as source,
  (array_agg(path order by created_at))[1]                            as first_path,
  count(distinct path) filter (where event = 'page_view')            as pages,
  count(*)                                                            as events,
  count(*) filter (where event like '%read_depth' or event like '%flow_reach') as reads,
  coalesce(bool_or(referrer in ('searchadvisor.naver.com', 'search.google.com')), false) as operator_ref,
  (count(*) filter (where event like '%read_depth' or event like '%flow_reach') > 0
    or count(*) filter (where event = 'saju_form_submit') > 0
    or (extract(epoch from max(created_at) - min(created_at)) >= 10
        and count(distinct path) filter (where event = 'page_view') >= 2))      as looks_human,
  max(in_app)                                                         as in_app
from public.site_events
where session_id is not null
group by session_id;

revoke all on public.site_sessions from anon, authenticated;
comment on view public.site_sessions is '세션 요약(루프 분석용). service_role 전용. looks_human 은 추정이다 — 운영자 세션도 들어간다.';
