-- 사안 페이지에서 내린 엉뚱한 기사 (구조 점검이 판정, 크롤러 storyline_builder 가 다시 쓸 때 뺀다).
-- 2026-12-14: '한준호 장관 지명·임명' 사안에 G20 순방 출국·지지율 조사·헌혈 팩트체크 기사가 붙어 있었다.
create table if not exists storyline_offtopic (
  storyline_id uuid not null references storylines(id) on delete cascade,
  issue_id     uuid not null references issues(id) on delete cascade,
  model        text,
  judged_at    timestamptz not null default now(),
  primary key (storyline_id, issue_id)
);
-- 서버(서비스 키)만 읽고 쓴다
alter table storyline_offtopic enable row level security;
