-- 063 — 궁합 초대 관계에 부부(spouse) 추가 (2026-12-24, 3차 사용자 비평: "궁합 관계에 부부가 없다")
--
-- saju_invites.relation 의 CHECK 가 네 값(lover·friend·coworker·family)만 받는다.
-- 2026-12-25 운영 적용 (사용자). 여러 번 실행해도 같다.

ALTER TABLE saju_invites DROP CONSTRAINT IF EXISTS saju_invites_relation_check;
ALTER TABLE saju_invites ADD CONSTRAINT saju_invites_relation_check
  CHECK (relation IN ('lover', 'spouse', 'friend', 'coworker', 'family'));
