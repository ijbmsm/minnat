-- 059: 세션 하나를 한 줄로 — 개선 루프가 매 회차 손으로 하던 "사람 방문만 고르기"를 고정한다
--
-- site_events 는 RLS 가 켜져 있고 정책이 없어 service_role 만 읽는다.
-- 이 뷰도 security_invoker 로 같은 규칙을 따르고, anon·authenticated 에는 아예 권한을 주지 않는다.
--
-- 판정 기준 (12-17~12-22 루프 회차들이 손으로 쓰던 것):
--   operator_ref  : 서치어드바이저·서치 콘솔에서 넘어온 세션 = 운영자 확인
--   looks_human   : 읽기 깊이 이벤트가 하나라도 있거나, 10초 넘게 2쪽 이상 본 세션
-- 나라(country)·기기(device)는 걸러 두지 않는다 — 해외 점검 브라우저를 뺄지는 쓰는 쪽이 정한다.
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
    or (extract(epoch from max(created_at) - min(created_at)) >= 10
        and count(distinct path) filter (where event = 'page_view') >= 2))      as looks_human
from public.site_events
where session_id is not null
group by session_id;

revoke all on public.site_sessions from anon, authenticated;
comment on view public.site_sessions is '세션 요약(루프 분석용). service_role 전용. looks_human 은 추정이다 — 운영자 세션도 들어간다.';
