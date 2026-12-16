-- 045: 처분 기록을 "사건(case) + 코딩된 특징 + 버전 붙은 채점"으로 나눈다 (2026-12-16)
--
-- 왜: 지금 점수(issue_clusters.weighted_score)는 보도량·헤드라인 일수가 65%라
--     심각도가 아니라 주목도를 잰다. 같은 사건이 여러 행으로 겹쳐 세지고(기소→1심→확정→사면),
--     처분이 아닌 것(논란·정책·탄핵 기각·수사 착수)도 섞여 있다.
--
-- 원칙: 특징(feature)은 비싸게 한 번, 점수는 싸게 매번.
--   disp_codes      한 처분 기록(issue_clusters 행)에 붙은 코딩 결과. feature_version 별로 쌓인다.
--   disp_cases      같은 사람·같은 혐의 묶음. 같은 사건의 여러 단계·중복 행이 여기로 모인다.
--   scoring_versions 채점 규칙(spec jsonb). 규칙을 바꾸면 새 행을 넣는다.
--   case_scores     rescore(version) 이 만든 결과. LLM 없이 SQL 한 번이면 다시 매겨진다.
--
-- 기존 화면은 그대로 둔다. issue_clusters 에는 nullable case_id 하나만 붙는다.
-- 되돌리기: 아래 표·함수·뷰를 drop 하고 issue_clusters.case_id 를 drop 하면 끝.

create table if not exists disp_cases (
  id uuid primary key default gen_random_uuid(),
  case_key text not null unique,            -- 'red|윤석열|내란' — 다시 돌려도 같은 사건으로 모이게
  person_name text not null,
  person_role text not null default 'officeholder'
    check (person_role in ('officeholder','family','aide','subordinate','other')),
  camp_at_act text not null check (camp_at_act in ('blue','red','other')),
  charge_label text not null,
  track text not null
    check (track in ('criminal','constitutional','administrative','ethics','civil','admission')),
  merged_into uuid references disp_cases(id),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists disp_codes (
  cluster_id uuid not null references issue_clusters(id) on delete cascade,
  feature_version text not null,
  case_id uuid references disp_cases(id) on delete set null,
  is_disposition boolean not null,
  exclude_reason text,                     -- not_disposition | procedural_news | investigation_only ...
  kind text,                               -- indicted | guilty_1st | guilty_2nd | confirmed | pardoned |
                                           -- not_guilty | no_charges | dismissed | remanded |
                                           -- impeachment_upheld | impeachment_rejected | sanction | civil_loss | admission
  decided_on date,
  date_quality text,                       -- report | seed | placeholder
  verified_gate boolean not null default false,  -- 출처 등급 관문 통과 여부 (tier4 ×, tier3 미검증 ×)
  coder text not null,                     -- rule:fv1 | human:review-2026-12-16 | llm:<model>
  prompt_hash text,
  note text,
  created_at timestamptz not null default now(),
  primary key (cluster_id, feature_version)
);
create index if not exists disp_codes_case_idx on disp_codes (case_id, feature_version);

create table if not exists scoring_versions (
  version text primary key,
  feature_version text not null,
  spec jsonb not null,
  description text,
  created_at timestamptz not null default now(),
  activated_at timestamptz                 -- 화면이 쓰는 판. null 이면 비교용
);

create table if not exists case_scores (
  case_id uuid not null references disp_cases(id) on delete cascade,
  scoring_version text not null references scoring_versions(version) on delete cascade,
  camp text not null,
  track text not null,
  person_role text not null,
  state text not null,                     -- 현재 유효 단계(kind) 또는 not_guilty 등 취소 상태
  tier smallint,                           -- spec.ladder 값
  weight numeric not null default 0,
  included boolean not null,
  reason text,                             -- 빠진 이유
  pardoned boolean not null default false,
  decided_on date,                         -- 현재 상태를 만든 결정의 날짜
  date_quality text,
  computed_at timestamptz not null default now(),
  primary key (case_id, scoring_version)
);

alter table issue_clusters add column if not exists case_id uuid references disp_cases(id) on delete set null;

-- 공개 데이터라 읽기는 열고, 쓰기는 service role 만.
alter table disp_cases enable row level security;
alter table disp_codes enable row level security;
alter table scoring_versions enable row level security;
alter table case_scores enable row level security;
do $$ begin
  create policy disp_cases_read on disp_cases for select using (true);
  create policy disp_codes_read on disp_codes for select using (true);
  create policy scoring_versions_read on scoring_versions for select using (true);
  create policy case_scores_read on case_scores for select using (true);
exception when duplicate_object then null; end $$;

-- ── 채점: 결정론적, LLM 없음 ─────────────────────────────────────────────
-- 사건의 현재 상태 = 가장 늦은 결정. 그것이 취소형(무죄·불기소·기각)이면 사건은 빠진다.
-- 아니면 지금까지 도달한 가장 높은 단계(ladder 최댓값)가 그 사건의 단계다.
-- 파기환송(remanded)처럼 ladder 에 없는 결정은 단계를 바꾸지 않는다(무죄 뒤 파기환송이면 이전 유죄 단계로 돌아간다).
create or replace function rescore(p_version text) returns integer
language plpgsql as $$
declare
  s jsonb; fv text; n integer;
begin
  select spec, feature_version into s, fv from scoring_versions where version = p_version;
  if s is null then raise exception 'unknown scoring version %', p_version; end if;

  delete from case_scores where scoring_version = p_version;

  insert into case_scores (case_id, scoring_version, camp, track, person_role, state, tier, weight,
                           included, reason, pardoned, decided_on, date_quality)
  with d as (
    select c.id as case_id, c.camp_at_act as camp, c.track, c.person_role,
           k.kind, k.decided_on, k.date_quality,
           (s->'ladder'->>k.kind)::numeric as lad,
           k.kind in (select jsonb_array_elements_text(s->'cancelling_kinds')) as cancels
    from disp_codes k
    join disp_cases c on c.id = k.case_id
    where k.feature_version = fv
      and k.is_disposition
      and c.merged_into is null
      and (not coalesce((s->>'require_verified')::boolean, true) or k.verified_gate)
  ),
  latest as (
    select distinct on (case_id) case_id, kind, cancels, decided_on, date_quality
    from d
    order by case_id, decided_on desc nulls last, cancels asc, lad desc nulls last
  ),
  top as (
    select distinct on (case_id) case_id, kind, lad, decided_on, date_quality
    from d where lad is not null
    order by case_id, lad desc, decided_on desc nulls last
  ),
  agg as (
    select case_id, min(camp) camp, min(track) track, min(person_role) person_role,
           bool_or(kind = 'pardoned') pardoned
    from d group by case_id
  )
  select a.case_id, p_version, a.camp, a.track, a.person_role,
         case when l.cancels then l.kind else coalesce(t.kind, 'none') end,
         case when l.cancels then null else t.lad end,
         case when ok then coalesce((s->'weights'->>(t.lad::int)::text)::numeric, 1) else 0 end,
         ok,
         case
           when l.case_id is null then 'no_scored_decision'
           when l.cancels then 'cancelled:' || l.kind
           when a.camp not in ('blue','red') then 'camp_other'
           when not (a.track in (select jsonb_array_elements_text(s->'tracks'))) then 'track:' || a.track
           when not (a.person_role in (select jsonb_array_elements_text(s->'roles'))) then 'role:' || a.person_role
           when t.lad is null then 'not_on_ladder'
           when t.lad < coalesce((s->>'min_tier')::numeric, 1) then 'below_min_tier'
         end,
         a.pardoned,
         case when l.cancels then l.decided_on else t.decided_on end,
         case when l.cancels then l.date_quality else t.date_quality end
  from agg a
  left join latest l on l.case_id = a.case_id
  left join top t on t.case_id = a.case_id
  cross join lateral (
    select (l.case_id is not null and not l.cancels and t.lad is not null
            and a.camp in ('blue','red')
            and a.track in (select jsonb_array_elements_text(s->'tracks'))
            and a.person_role in (select jsonb_array_elements_text(s->'roles'))
            and t.lad >= coalesce((s->>'min_tier')::numeric, 1)) as ok
  ) z;

  get diagnostics n = row_count;
  return n;
end $$;

-- 모든 판을 다시 매긴다 (규칙 바뀐 뒤·새 코딩 들어온 뒤 한 번 부르면 끝)
create or replace function rescore_all() returns table(version text, cases integer)
language plpgsql as $$
declare v text;
begin
  for v in select sv.version from scoring_versions sv order by sv.version loop
    version := v; cases := rescore(v); return next;
  end loop;
end $$;

-- 판별 비교: 같은 기록을 세는 방법만 바꿔 나란히 본다
create or replace view scoring_compare as
select cs.scoring_version as version,
       sv.activated_at is not null as active,
       count(*) filter (where included and camp = 'blue') as blue_cases,
       count(*) filter (where included and camp = 'red') as red_cases,
       sum(weight) filter (where camp = 'blue') as blue_weight,
       sum(weight) filter (where camp = 'red') as red_weight,
       round(100 * sum(weight) filter (where camp = 'blue')
             / nullif(sum(weight) filter (where camp in ('blue','red')), 0), 1) as blue_pct
from case_scores cs join scoring_versions sv on sv.version = cs.scoring_version
group by cs.scoring_version, sv.activated_at
union all
select 'v1.1-legacy (행 단위, 보도량 포함, 감쇠 없음)', false,
       count(*) filter (where camp = 'blue' and weighted_score > 0),
       count(*) filter (where camp = 'red' and weighted_score > 0),
       sum(weighted_score) filter (where camp = 'blue'),
       sum(weighted_score) filter (where camp = 'red'),
       round(100 * sum(weighted_score) filter (where camp = 'blue')
             / nullif(sum(weighted_score) filter (where camp in ('blue','red')), 0), 1)
from issue_clusters
where category in ('criminal_conviction','civil_judgment','ethics_violation','factcheck_false','self_admission','official_misconduct');

-- 단계별 사건 수 (헤드라인 표 후보)
create or replace view case_board as
select scoring_version as version, camp, tier, state, count(*) as cases,
       count(*) filter (where pardoned) as pardoned
from case_scores where included
group by 1,2,3,4;

-- ── 규칙 판 ────────────────────────────────────────────────────────────
-- v2-case: 형사 + 헌법(탄핵 인용) 사건 수, 본인만, 단계 무관 1건
-- 나머지는 "세는 방법을 바꾸면" 비교용(robustness).
insert into scoring_versions (version, feature_version, spec, description) values
('v2-case', 'fv1', '{
  "ladder": {"indicted":1,"suspended_indictment":1,"guilty_1st":2,"guilty_2nd":3,"confirmed":4,"pardoned":4,"impeachment_upheld":4},
  "cancelling_kinds": ["not_guilty","no_charges","dismissed","impeachment_rejected"],
  "tracks": ["criminal","constitutional"],
  "roles": ["officeholder"],
  "min_tier": 1,
  "weights": {"1":1,"2":1,"3":1,"4":1},
  "require_verified": true
}', '형사·탄핵 사건 수. 같은 사건은 한 건, 현재 단계로'),
('v2-guilty', 'fv1', '{
  "ladder": {"indicted":1,"suspended_indictment":1,"guilty_1st":2,"guilty_2nd":3,"confirmed":4,"pardoned":4,"impeachment_upheld":4},
  "cancelling_kinds": ["not_guilty","no_charges","dismissed","impeachment_rejected"],
  "tracks": ["criminal","constitutional"], "roles": ["officeholder"],
  "min_tier": 2, "weights": {"2":1,"3":1,"4":1}, "require_verified": true
}', '유죄 판결(1심 이상)이 난 사건만'),
('v2-final', 'fv1', '{
  "ladder": {"indicted":1,"suspended_indictment":1,"guilty_1st":2,"guilty_2nd":3,"confirmed":4,"pardoned":4,"impeachment_upheld":4},
  "cancelling_kinds": ["not_guilty","no_charges","dismissed","impeachment_rejected"],
  "tracks": ["criminal","constitutional"], "roles": ["officeholder"],
  "min_tier": 4, "weights": {"4":1}, "require_verified": true
}', '확정(사면 포함)·탄핵 인용만'),
('v2-ordinal', 'fv1', '{
  "ladder": {"indicted":1,"suspended_indictment":1,"guilty_1st":2,"guilty_2nd":3,"confirmed":4,"pardoned":4,"impeachment_upheld":4},
  "cancelling_kinds": ["not_guilty","no_charges","dismissed","impeachment_rejected"],
  "tracks": ["criminal","constitutional"], "roles": ["officeholder"],
  "min_tier": 1, "weights": {"1":1,"2":2,"3":3,"4":4}, "require_verified": true
}', '단계에 1·2·3·4 가중'),
('v2-all-tracks', 'fv1', '{
  "ladder": {"indicted":1,"suspended_indictment":1,"guilty_1st":2,"guilty_2nd":3,"confirmed":4,"pardoned":4,"impeachment_upheld":4,"sanction":2,"civil_loss":2},
  "cancelling_kinds": ["not_guilty","no_charges","dismissed","impeachment_rejected"],
  "tracks": ["criminal","constitutional","administrative","ethics","civil"], "roles": ["officeholder"],
  "min_tier": 1, "weights": {"1":1,"2":1,"3":1,"4":1}, "require_verified": true
}', '형사·탄핵에 감사·징계·민사까지 한 건씩')
on conflict (version) do nothing;
