-- 057: 대통령 공약 이행 추적 (2026-12-22)
-- 공약 상태가 시드 값(미착수)에 멈춰 있던 문제. 근거·확인일을 남기고, 크롤러(promises.py)가
-- 새 기사 제목에서 공약 관련 소식을 모으고 정해 둔 규칙(정규식)에 맞는 확정 보도가
-- 서로 다른 매체 2곳 이상에서 나오면 상태를 앞으로만 옮긴다. API 호출 없음.

alter table public.president_promises
  add column if not exists watch_re          text,          -- 관련 소식으로 모을 제목 정규식
  add column if not exists auto_rules        jsonb not null default '[]'::jsonb,
                                                             -- [{"re": "...", "to": "ongoing|fulfilled"}]
  add column if not exists status_changed_on date,          -- 지금 상태가 된 사건의 날짜
  add column if not exists checked_at        timestamptz,   -- 사람이든 크롤러든 마지막으로 근거를 확인한 때
  add column if not exists sort_order        integer,
  add column if not exists updated_at        timestamptz default now();

comment on column public.president_promises.watch_re is '이 공약 관련 기사 제목을 모을 정규식 (python re)';
comment on column public.president_promises.auto_rules is '자동 상태 이동 규칙. 제목이 re 에 맞는 기사가 서로 다른 매체 2곳 이상이면 to 로 옮긴다 (앞으로만)';

create table if not exists public.promise_news (
  id            uuid primary key default gen_random_uuid(),
  promise_id    uuid not null references public.president_promises(id) on delete cascade,
  url           text not null,
  title         text not null,
  source_name   text,
  published_at  timestamptz,
  milestone     text,            -- 통과·시행·출범 같은 단계 표현이 제목에 있으면 그 말
  created_at    timestamptz not null default now(),
  unique (promise_id, url)
);
create index if not exists promise_news_promise_pub_idx on public.promise_news (promise_id, published_at desc);
alter table public.promise_news enable row level security;
drop policy if exists "public_read_promise_news" on public.promise_news;
create policy "public_read_promise_news" on public.promise_news for select using (true);

comment on table public.promise_news is '공약별 관련 기사 (크롤러 promises.py 가 raw_articles 제목에서 모음). 공개 읽기';
