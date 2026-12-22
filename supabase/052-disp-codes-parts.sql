-- 052: 처분 코드를 기사 제목으로 판정(fv2)할 수 있게 disp_codes 를 넓힌다 (2026-12-20)
--
-- 왜: fv1 은 한 묶음(issue_clusters 행)의 단계를 묶음 요약 = 첫 기사로 정했다. 뒤 단계 기사가 같은
--     묶음에 붙어도 단계가 그대로였다(오세훈 2심 무죄 기사 46건 → 판에는 1심 유죄).
--     또 한 묶음에 다른 사건 기사가 섞이면(윤석열 정치자금 묶음의 허위사실공표 2심 유죄) 그 사건이 판에서 빠졌다.
-- 무엇: disp_codes 한 묶음이 여러 줄을 가질 수 있게 part 를 키에 넣는다.
--   part ''      묶음 자체의 사건 (issue_clusters.case_id 와 같은 사건)
--   part '<혐의>' 같은 묶음 안의 다른 사건 기사들 (case_rules 의 사건 이름)
--   issue_id     그 줄의 결정을 알린 가장 늦은 기사 — 판에서 이슈 링크로 쓴다
-- board_cases 는 issue_clusters 로 링크가 안 잡히는 사건(part 로만 있는 사건)에 disp_codes.issue_id 를 쓴다.
-- 비교용으로 fv1 그대로 매기는 판 'v2-case-fv1' 을 남긴다(053 에서 v2-* 를 fv2 로 옮긴다).
-- 되돌리기: delete from disp_codes where part <> ''; alter table disp_codes drop constraint disp_codes_pkey,
--           add primary key (cluster_id, feature_version); alter table disp_codes drop column part, drop column issue_id;
--           048 의 board_cases 를 다시 만든다.

alter table disp_codes add column if not exists part text not null default '';
alter table disp_codes add column if not exists issue_id uuid references issues(id) on delete set null;

alter table disp_codes drop constraint if exists disp_codes_pkey;
alter table disp_codes add primary key (cluster_id, feature_version, part);

insert into scoring_versions (version, feature_version, spec, description)
select 'v2-case-fv1', 'fv1', spec, 'v2-case 를 fv1(묶음 요약) 코드로 — 2026-12-20 fv2 전환 비교용, 더 갱신되지 않음'
from scoring_versions where version = 'v2-case'
on conflict (version) do nothing;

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
       coalesce(ic.representative_issue_id, kp.issue_id) as issue_id,
       coalesce(ic.last_reported_at, kp.decided_on::timestamptz) as last_reported_at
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
left join lateral (
  select k.issue_id, k.decided_on
  from disp_codes k
  where k.case_id = cs.case_id and k.feature_version = sv.feature_version
    and k.is_disposition and k.issue_id is not null
  order by k.decided_on desc nulls last
  limit 1
) kp on ic.representative_issue_id is null
where cs.included
  and cs.camp in ('blue', 'red')
  and sv.activated_at = (select max(activated_at) from scoring_versions);

grant select on board_cases to anon, authenticated;
