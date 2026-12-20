-- 054: 사안 주소 별칭 (2026-12-20)
-- 크롤러는 사안 신원(group_key)을 유지한 채 원고를 다시 쓴다. 묶음이 다른 일로 옮겨 가면 제목은 바뀌는데
-- 주소(slug)는 처음 것 그대로 남는다. 예: 9월 '영화 암살자(들)' 사안으로 생긴 assassins-film-controversy 가
-- 지금은 '김혜경 여사 태릉CC 골프 의혹 공방'. 공유하면 주소가 엉뚱해 보인다(2026-12-20 UX 점검).
-- 주소를 고치되 옛 주소는 별칭으로 남겨 검색·공유·'이어 보던 사안' 유입이 끊기지 않게 한다.
-- 크롤러(storyline_builder)는 기존 사안의 slug 를 DB 에서 읽어 그대로 쓰므로 바꾼 주소가 유지된다.
-- 되돌리기: update storylines set slug = a.alias from storyline_slug_aliases a where a.storyline_id = storylines.id and a.alias = 'assassins-film-controversy';
--           (community_posts/reactions/storyline_candidates 의 storyline_slug 도 같이)

create table if not exists storyline_slug_aliases (
  alias        text primary key,
  storyline_id uuid not null references storylines(id) on delete cascade,
  created_at   timestamptz not null default now()
);
alter table storyline_slug_aliases enable row level security;
do $$ begin
  create policy storyline_slug_aliases_read on storyline_slug_aliases for select using (true);
exception when duplicate_object then null; end $$;

do $$
declare
  sid uuid;
  old_slug constant text := 'assassins-film-controversy';
  new_slug constant text := 'kimhyegyeong-taereung-golf';
begin
  select id into sid from storylines where slug = old_slug;
  if sid is null then
    raise notice 'no storyline with slug %, skip', old_slug;
    return;
  end if;
  if exists (select 1 from storylines where slug = new_slug) then
    raise exception 'slug % already taken', new_slug;
  end if;
  insert into storyline_slug_aliases(alias, storyline_id) values (old_slug, sid) on conflict (alias) do nothing;
  update storylines set slug = new_slug where id = sid;
  update community_posts set storyline_slug = new_slug where storyline_slug = old_slug;
  update community_reactions set storyline_slug = new_slug where storyline_slug = old_slug;
  update storyline_candidates set storyline_slug = new_slug where storyline_slug = old_slug;
end $$;
