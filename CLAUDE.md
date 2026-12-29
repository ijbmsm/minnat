# 술자리 (drinkplace.kr)

> "우리는 점수 매기지 않는다. 사회·제도의 반응을 측정만 한다."

한 저장소에 서비스가 둘이다. **정치 기록**(공식 처분 중심)과 **사주**(`/saju`, 유료). DB 와 배포만 같이 쓰고 코드는 섞지 않는다.
수집·분류는 형제 저장소 `../minnat-crawler`(Python, GitHub Actions)가 한다. 점수 규칙은 두 저장소가 같아야 한다(하네스가 본다).

스택: Next.js 16 (App Router) · TypeScript · Tailwind v4 · Supabase(Postgres + RLS) · Vercel. **Redis 는 없다** — 캐시와 횟수 제한도 Postgres(`src/lib/pg-kv.ts`).

## 규칙은 어디에

아래 파일은 Claude Code 가 해당 코드를 열 때 저절로 읽는다. **다른 도구를 쓰거나, 셸 명령으로 고치거나, 새 파일을 만들 때는 먼저 직접 연다.**

| 고치는 것 | 규칙 |
|---|---|
| 정치 점수·카테고리·사안 화면 | `.claude/rules/politics.md` |
| 사주 계산·점수·판정 | `.claude/rules/saju-engine.md` |
| 결제·잠금·횟수 제한·풀이 여는 순서 | `.claude/rules/saju-pay.md` |
| AI 지시문·풀이 글·스레드 게시글 | `.claude/rules/saju-writing.md` |
| 사주 화면 | `.claude/rules/saju-screen.md` + 스킬 `saju-hanji` |
| DB·마이그레이션 | `.claude/rules/db.md` |

그 밖: 아직 안 고친 문제 `docs/known-issues.md` · 기계 검사가 붙은 제약 `.harness/constraints.md` · DB 복구 `supabase/README.md` · 새 풀이 만드는 법 `docs/saju-feature-design.md` · 지난 이력 `docs/archive/`(지금 규칙이 아니다)

## 사고로 이어지는 것 — 늘 지킨다

1. **로컬 서버가 운영 DB 를 본다.** 시험용 DB 가 없다. `next dev` 에서 버튼을 누르면 운영 데이터가 생긴다.
   화면을 자동으로 찍거나 시험할 때는 GET 이 아닌 `/api/**` 요청을 전부 막고, 결제 버튼은 누르지 않는다.
2. **운영 DB 에 마이그레이션을 적용하는 것은 맡겨졌을 때만** 한다.
3. **공개 저장소다.** 키, 운영자 계정 값, 실제 사람의 생년월일+시각+성별 조합을 코드·예시·테스트·문서에 넣지 않는다. 계정 값은 환경변수로만 둔다.
4. **화면이 말한 것은 코드가 한다.** "다시 열 수 있어요", "취소돼요" 같은 문장은 그 일을 하는 코드가 있을 때만 쓴다.
5. **결제한 사람은 잠금 화면을 다시 보지 않는다.** 풀이를 여는 라우트의 순서를 바꾸지 않는다(`saju-pay.md`).
6. **사주 계산을 화면이나 지시문에서 다시 짜지 않는다.** 화면과 서버가 같은 함수를 쓴다(`saju-engine.md`).
7. **곧 지울 코드에 새 코드를 기대지 않는다** (설 이후 삭제 예정): `src/lib/saju/{pillars,solar,index,name-sound}.ts`, `credits.ts` 의 크레딧 장부(충전·출석·초대 보상), `saju-page.tsx` 의 `ReadingToc`·`ReadingSectionCard`.

## 정치 쪽에서 절대 안 하는 것

- **공식 처분만 점수로 센다** — 기소·판결, 윤리위 처분, 감사원 적발, 팩트체크 false, 본인 시인
- 막말·위선·정책 호불호·표결·출석·법안 통과는 점수로 세지 않는다. 원문을 기록만 하고 판단은 사용자가 한다
- 정치인 개인 종합 점수, 랭킹, "X당이 더 나쁘다" 같은 결론을 만들지 않는다
- "부패한", "무능한" 같은 단정·평가·추측 표현을 쓰지 않는다. 누가 말했는지 밝히는 형태로만 쓴다
- 익명 반론 폼을 만들지 않는다

## 명령

```bash
npm run dev
npx tsc --noEmit                    # 화면 파일의 문법 오류는 여기서만 잡힌다
npx vitest run src/lib              # Node 22 필요
harness                             # 규칙 검사 (CI 는 node scripts/harness/run.mjs)
node scripts/harness/selftest.mjs   # 검사가 살아 있나
npm run e2e
```

PR 마다 CI 가 타입 검사·단위 테스트·하네스를 돌린다.

## 일하는 방식

- 구조를 바꾸는 일은 설계를 먼저 보여 주고 승인받은 뒤 구현한다.
- 밖으로 나가는 글(화면 문구·게시글·광고)은 에이전트 하나와 agy 의 검토를 거친다.
- 작업은 채점표로 마무리한다. 통과/탈락 기준을 먼저 적고, 증거는 돌려서 나온 값만 쓴다. 배포 직후 채점은 배포가 끝났는지부터 본다.
- "데이터가 없어서 못 한다"는 스키마 문서가 아니라 쿼리를 쳐 보고 판정한다.

## 문서 고치는 법

- **덧붙이지 말고 고쳐 쓴다.** 지금 규칙만 적고 날짜별 이력은 쌓지 않는다. 이유는 규칙 옆에 한 줄로 남긴다.
- 한 규칙은 한 곳에만 적는다. 이 파일은 120줄·10KB 를 넘기지 않는다.
- 문제를 고치면 `docs/known-issues.md` 에서 지운다. API·파일 전체 목록은 만들지 않는다(코드가 정본이다).

## 환경변수 (`.env.local`)

- 꼭 필요: `NEXT_PUBLIC_SUPABASE_URL` `NEXT_PUBLIC_SUPABASE_ANON_KEY` `SUPABASE_SERVICE_KEY`(서버 전용 — 캐시·횟수 제한·결제도 이 키로 쓴다) `ANTHROPIC_API_KEY`
- 사주 운영: `SAJU_ADMIN_USER_ID`(쉼표로 여러 개) `SAJU_MONTHLY_CALL_LIMIT` `SAJU_FREE_DAILY_LIMIT` `MINNAT_AI_MONTH_USD` `THREADS_POSTING` `THREADS_ACCESS_TOKEN` `CRON_SECRET`
- 검증 스크립트 전용: `DATA_GO_KR_API_KEY`

문의 메일 `help@drinkplace.kr` 은 ImprovMX 가 운영자 메일함으로 넘긴다(가비아 DNS 의 MX, 코드 없음).
