-- 065 · 같은 정치인 두 줄 정리 — 2026-12-23
-- 2026-09-16 시드에서 6명이 똑같은 줄로 두 번 들어갔다(이름·직책·정당·나머지 칸 모두 같음).
-- 두 줄 모두 issues·politician_responses·president_profiles 에서 참조 0.
-- ⚠ next.config.ts 의 DUPLICATE_POLITICIANS 이동이 운영에 배포된 뒤에 실행할 것 (먼저 지우면 지운 주소가 404).

create table if not exists public.backup_politicians_dupes_20261223 as
  select * from public.politicians where id in (
    'f6525d56-5ac3-432b-85a7-6c8c066d2dda','f0490192-d6f2-4451-b346-54c54b2e8e53','b4e32861-9b75-44d8-a55e-b4b3ef9cf92a',
    'c01292b8-e6f7-4933-92c9-a17833edd6d7','da373579-8ed7-4c61-83dd-f436c9ba6f18','2160e7b1-4f81-49dd-930e-ef9ab493e1a7');
alter table public.backup_politicians_dupes_20261223 enable row level security;

delete from public.politicians where id in (
  'f6525d56-5ac3-432b-85a7-6c8c066d2dda','f0490192-d6f2-4451-b346-54c54b2e8e53','b4e32861-9b75-44d8-a55e-b4b3ef9cf92a',
  'c01292b8-e6f7-4933-92c9-a17833edd6d7','da373579-8ed7-4c61-83dd-f436c9ba6f18','2160e7b1-4f81-49dd-930e-ef9ab493e1a7');
