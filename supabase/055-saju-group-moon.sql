-- 055: 단톡방 궁합 — 인도 쿤달리(36점)용 달자리.
-- 사람마다 낙샤트라(0~26)·라시(0~11)·바샤(0~4) 번호와, 시각을 몰라서 하루 안에 바뀔 수 있는지(sure)만 저장한다.
-- 생년월일·시각은 여전히 저장하지 않는다. 이 칸이 없어도 앱은 쿤달리만 빼고 그대로 돈다 (group-server.isMissingColumn).
ALTER TABLE saju_group_members ADD COLUMN IF NOT EXISTS moon JSONB;

-- 보관 기간: 방은 30일(saju_groups.expires_at). 끝난 지 하루 지난 방은 새 방을 만들 때 앱이 지운다
-- (api/saju/group POST). 멤버는 ON DELETE CASCADE 로 같이 지워진다. pg_cron 은 이 DB 에 없다.
