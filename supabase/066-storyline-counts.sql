-- 066: 사안별 장·근거 기사 수를 DB 에서 센다.
--
-- 왜: 사안 목록(listStories)은 기사 수를 세려고 storyline_articles·storyline_chapters 의
-- storyline_id 를 전부(2026-12-28 기준 3,443 + 427 행, 1000행씩 4~5번) 받아 앱에서 셌다.
-- 첫 화면·정치·사안 목록·404·사이트맵·llms.txt·오늘의 퀴즈가 모두 이 목록을 부른다.
-- 이 뷰는 공개 사안 한 줄에 숫자 둘만 돌려준다 (214행).
--
-- security_invoker: 부르는 쪽 권한으로 아래 표의 RLS 를 그대로 따른다(세 표 모두 공개 읽기).
-- 되돌리기: drop view public.storyline_counts;  — 앱은 뷰가 없으면 예전 방식으로 센다.

create or replace view public.storyline_counts
with (security_invoker = true) as
select
  s.id as storyline_id,
  (select count(*) from public.storyline_chapters c where c.storyline_id = s.id)::int as chapters,
  (select count(*) from public.storyline_articles a where a.storyline_id = s.id and not a.hidden)::int as articles
from public.storylines s
where not s.hidden;

grant select on public.storyline_counts to anon, authenticated;
