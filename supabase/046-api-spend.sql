-- AI 호출 지출 장부 (2026-12-16)
-- 크롤러(api_budget.py)와 사주 풀이(src/lib/saju/llm.ts)가 호출마다 쓴 돈을 쌓고,
-- 하루·월 한도를 넘으면 호출하지 않는다. 서비스 키로만 읽고 쓴다(RLS 켜고 정책 없음).

create table if not exists api_spend (
  day            date        not null,
  feature        text        not null,
  model          text        not null,
  calls          integer     not null default 0,
  input_tokens   bigint      not null default 0,
  output_tokens  bigint      not null default 0,
  cost_usd       numeric(12,6) not null default 0,
  updated_at     timestamptz not null default now(),
  primary key (day, feature, model)
);
alter table api_spend enable row level security;

-- 호출 한 번을 더한다
create or replace function add_api_spend(
  p_day date, p_feature text, p_model text, p_input bigint, p_output bigint, p_cost numeric
) returns void language sql security definer set search_path = public as $$
  insert into api_spend as s (day, feature, model, calls, input_tokens, output_tokens, cost_usd)
  values (p_day, p_feature, p_model, 1, p_input, p_output, p_cost)
  on conflict (day, feature, model) do update set
    calls = s.calls + 1,
    input_tokens = s.input_tokens + excluded.input_tokens,
    output_tokens = s.output_tokens + excluded.output_tokens,
    cost_usd = s.cost_usd + excluded.cost_usd,
    updated_at = now();
$$;

-- 그날과 그달의 합계 (다시 쓰기 개수 표시 행은 돈이 0 이라 합에 영향 없다)
create or replace function api_spend_totals(p_day date)
returns table (day_usd numeric, month_usd numeric) language sql stable security definer set search_path = public as $$
  select
    coalesce(sum(cost_usd) filter (where day = p_day), 0),
    coalesce(sum(cost_usd) filter (where day >= date_trunc('month', p_day)::date and day <= p_day), 0)
  from api_spend
  where day >= date_trunc('month', p_day)::date;
$$;

-- 이미 있는 사안을 다시 쓸 자리 하나를 잡는다. 그날 상한이면 false.
create or replace function take_rewrite_slot(p_day date, p_cap integer)
returns boolean language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  insert into api_spend (day, feature, model, calls) values (p_day, 'rewrite-slot', '-', 0)
  on conflict (day, feature, model) do nothing;
  update api_spend set calls = calls + 1, updated_at = now()
   where day = p_day and feature = 'rewrite-slot' and model = '-' and calls < p_cap
  returning calls into n;
  return n is not null;
end $$;

revoke all on function add_api_spend(date, text, text, bigint, bigint, numeric) from public, anon, authenticated;
revoke all on function api_spend_totals(date) from public, anon, authenticated;
revoke all on function take_rewrite_slot(date, integer) from public, anon, authenticated;
