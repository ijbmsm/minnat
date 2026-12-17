-- 048: 사이트 처분 판이 사건 단위(v2-case)를 읽게 한다.
--
-- board_cases  화면이 쓰는 판(activated_at 이 가장 늦은 scoring_versions 행)의 포함된 사건만.
--              사람·혐의 이름과 그 사건에 묶인 가장 최근 처분 기록(이슈 링크용)을 붙인다.
-- 읽기 권한은 밑 테이블의 RLS 를 그대로 따른다(security_invoker). 모두 공개 읽기다.
-- 되돌리기: drop view board_cases; update scoring_versions set activated_at = null;

create or replace view board_cases with (security_invoker = true) as
select cs.case_id,
       cs.scoring_version as version,
       cs.camp,
       cs.state,
       cs.tier,
       cs.weight,
       cs.pardoned,
       cs.decided_on,
       cs.date_quality,
       c.person_name,
       c.charge_label,
       c.track,
       ic.representative_issue_id as issue_id,
       ic.last_reported_at
from case_scores cs
join scoring_versions sv on sv.version = cs.scoring_version
join disp_cases c on c.id = cs.case_id
left join lateral (
  select i.representative_issue_id, i.last_reported_at
  from issue_clusters i
  where i.case_id = cs.case_id
  order by i.last_reported_at desc nulls last
  limit 1
) ic on true
where cs.included
  and cs.camp in ('blue', 'red')
  and sv.activated_at = (select max(activated_at) from scoring_versions);

grant select on board_cases to anon, authenticated;

-- 사용자 결정 2026-12-17: 사이트 판을 "사건 수(전체)" 기준으로
update scoring_versions set activated_at = now() where version = 'v2-case' and activated_at is null;
