-- 057: 정치인의 실제 소속 정당 이름
--
-- parties 테이블은 진영(camp)마다 한 줄뿐이라(더불어민주당=blue, 국민의힘=red),
-- 조국혁신당·개혁신당 의원도 화면에 '더불어민주당'·'국민의힘'으로 나왔다.
-- 진영 판정은 그대로 party_id 로 하고, 화면 표기만 국회 API 의 실제 정당명(PLPT_NM 마지막 값)을 쓴다.
-- 크롤러 sync_politicians.py 가 매 실행마다 채운다. 비어 있으면 화면은 예전처럼 parties.name 을 쓴다.
alter table public.politicians add column if not exists party_name text;
comment on column public.politicians.party_name is '실제 소속 정당명(국회 API). 진영 판정에는 쓰지 않는다 — party_id 가 진영.';
