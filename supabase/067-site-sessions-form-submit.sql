-- 067 · site_sessions: 사주 입력을 마친 세션도 사람으로 센다 — 2026-12-29
--
-- 왜: 12-28 18:57 KST 부터 인스타그램에서 온 국내 휴대폰 세션 40개 중 35개가 2027 정밀 풀이에서
-- 생년월일을 넣고 '보기'까지 눌렀다(saju_form_start → saju_form_submit, 7~20초). 한 화면 안에서
-- 끝나는 흐름이라 064 의 기준(읽기 깊이 이벤트, 또는 10초 넘게 2쪽 이상)에선 5개만 사람으로 잡혔다.
-- 생일을 직접 넣고 제출하는 건 확인 브라우저가 하지 않는 일이라, 제출이 하나라도 있으면 사람으로 본다.
-- 칸 이름·순서는 064 그대로(create or replace view 는 칸을 바꾸지 못한다).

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
        and count(distinct path) filter (where event = 'page_view') >= 2))      as looks_human
from public.site_events
where session_id is not null
group by session_id;

revoke all on public.site_sessions from anon, authenticated;
comment on view public.site_sessions is '세션 요약(루프 분석용). service_role 전용. looks_human 은 추정이다 — 운영자 세션도 들어간다.';
