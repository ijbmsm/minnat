-- 053: 채점 판(v2-*)이 fv2 코드(기사 제목 판정)를 읽게 한다 (2026-12-20)
-- 052 적용 → 크롤러 disposition_cases.py(fv2) --apply 로 fv2 코드가 생긴 뒤에 돌린다.
-- fv2 코드가 없을 때 돌리면 판이 비니 확인부터 한다.
-- 되돌리기: update scoring_versions set feature_version = 'fv1' where version like 'v2-%' and version <> 'v2-case-fv1'; select rescore_all();
do $$ begin
  if not exists (select 1 from disp_codes where feature_version = 'fv2') then
    raise exception 'fv2 codes missing — run disposition_cases.py --apply first';
  end if;
end $$;

update scoring_versions set feature_version = 'fv2'
where version like 'v2-%' and version <> 'v2-case-fv1' and feature_version = 'fv1';

select rescore_all();
