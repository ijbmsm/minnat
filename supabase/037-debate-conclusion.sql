-- 037: 쟁점 토론 결론 — 사안에 결정적인 일(임명 재가, 법안 통과, 판결 선고 등)이 생기면
-- 질문을 열린 채로 두지 않고 "결론" 을 붙인 뒤 투표를 닫는다. 표는 지우지 않는다.
-- 크롤러 storyline_debate.py --refresh 가 30분마다 채운다.

alter table public.story_debates
  add column if not exists status text not null default 'open',
  add column if not exists conclusion text,
  add column if not exists conclusion_issue_ids text[] not null default '{}',
  add column if not exists concluded_at timestamptz,
  add column if not exists checked_at timestamptz,
  add column if not exists state_key text;

do $$ begin
  alter table public.story_debates
    add constraint story_debates_status_check check (status in ('open', 'concluded'));
exception when duplicate_object then null; end $$;
