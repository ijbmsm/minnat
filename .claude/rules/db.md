---
paths:
  - "supabase/**"
  - "src/lib/supabase/**"
  - "src/lib/{pg-kv,ratelimit,db-errors,db-retry}.ts"
---

# DB 규칙

복구 순서와 로컬 검증 방법은 `supabase/README.md`.

- **운영 DB 가 하나뿐이고 로컬 서버도 그것을 본다.** 운영 적용은 맡겨졌을 때만 한다.
- **`SETUP.sql` 은 빈 DB 전용이다.** 안에 `TRUNCATE issues` 가 있다. 데이터가 있으면 개별 마이그레이션 파일만 쓴다.
- 처음 마이그레이션들은 파일 이름 순서대로 돌리면 깨진다. `migration-v1.1` 이 `003` 보다, `008` 이 `v1.1` 뒤에 와야 한다.
- 새 파일은 다음 번호로 만들고 두 번 돌려도 안전하게(멱등) 쓴다. 되돌리는 법을 머리말에 적는다.
- **코드가 마이그레이션보다 먼저 배포될 수 있다.** 칸이나 함수가 없을 때 화면이 죽지 않게 만든다. 로그인 없이 열리는 것은 횟수를 세지 못하면 닫는다. 월 AI 상한은 반대로 통과시킨다 — 결제한 사람을 막지 않으려는 것이다.
- 서버만 쓰는 표는 RLS 를 켜고 정책을 만들지 않는다. 함수는 `PUBLIC`·`anon`·`authenticated` 에서 실행 권한을 뺀다.
- 새 풀이 종류를 더하면 `saju_readings_type_check` 제약을 먼저 바꾼다. 지금은 `full·today·love·career·compat` 만 받는다.
- 임베딩은 `issue_clusters.embedding_local`(768차원)을 쓴다. 옛 `embedding` 칸이 비어 있는 것은 정상이다. 실패한 임베딩은 0 벡터가 아니라 NULL 로 둔다 — 0 벡터는 유사도가 NaN 이 되어 1위로 올라온다.
- 캐시와 횟수 제한은 `app_kv`·`app_rate` 에 있다.
