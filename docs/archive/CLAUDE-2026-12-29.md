# 술자리 (drinkplace) — 프로젝트 가이드

> 📍 **현재 진행 상태는 [`STATUS.md`](./STATUS.md) 가 기준입니다.**
> `plan.md` · `plan-v1.1.md` · `SAJU_BUILD_PLAN.md` 는 실제 코드보다 뒤처져 있습니다.
> DB 복구가 필요하면 [`supabase/README.md`](./supabase/README.md) 의 런북을 따르세요.

> "우리는 점수 매기지 않는다. 사회·제도의 반응을 측정만 한다."

## 프로젝트 구조

```
minnat/                  ← Next.js 프론트엔드 (이 repo)
minnat-crawler/          ← Python 크롤러 (별도 repo: ijbmsm/minnat-crawler)
```

## 핵심 철학 (코드에 반영 필수)

1. **공식 처분만 점수화** — 검찰 기소/법원 판결/윤리위 처분/감사원 적발/팩트체크 false/본인 시인
2. **막말·위선·정책 호불호 = archive** — 원문 보존, 점수 X, 판단은 사용자 몫
3. **정치인 개인 종합 점수 절대 금지** — 이슈 단위만, 랭킹 금지
4. **법안 통과 = 가점 아님** — 입법은 사실 기록(archive)일 뿐
5. **표결 점수화 금지** — 의견은 존중, 점수 대상 아님
6. **단정·평가 표현 금지** — "부패한", "무능한" 등 사용 금지, attribution 형태만

## 카테고리 체계 v1.1

### 점수 카테고리 (6개, 공식 처분)
- `criminal_conviction` — 형사 유죄/기소/기소유예 (criminal_stage 필수)
- `civil_judgment` — 민사 패소
- `ethics_violation` — 윤리위·선관위 처분
- `factcheck_false` — IFCN false 판정
- `self_admission` — 본인 공식 시인·사과
- `official_misconduct` — 감사원·국정감사 적발

### Archive 카테고리 (5개, 점수 X)
- `controversial_statement` — 막말·논란 발언
- `policy_record` — 정책·발의·표결 이력
- `attendance_record` — 출석률
- `media_coverage` — 보도 모음
- `politician_sns` — 본인 SNS

### 입법 기록 (5개, 점수 X)
- `bill_proposed` → `bill_committee` → `bill_plenary` → `bill_promulgated` → `bill_enforced`

## 점수 공식 v1.1

```
base = 보도량(×0.40) + 공식처리단계(×0.35) + 지속일수(×0.25)
score = base × 진영다양도(0.7~1.3) × 직책가중치(0.5~1.2) × 시간감쇠
```

형사 단계 가중치: 수사(0) → 기소(2) → 기소유예(1.5) → 1심(4) → 2심(6) → 대법(10) → 사면(10유지)

## 사안(Storyline) — 사건 위의 층

기사 → 사건(`issue_clusters`) 위에 몇 년짜리 사안을 얹는다. **사람이 손대는 곳이 없다.**
발견·장 구분·등급은 규칙으로, 문장만 Haiku 가 쓴다. 자세한 것은
[`docs/storylines.md`](./docs/storylines.md).

- 등급 규칙이 Python(`storyline_shape.event_grade`)과 TS(`lib/story-format.deriveGrade`)
  양쪽에 있다. **한쪽만 고치면 화면과 DB 가 다른 말을 한다** — 테스트가 양쪽에 같은 표로 있다.
- LLM 에 날짜를 넘기지 않는다. 입력에 근거 없는 날짜가 나오면 원고 전체를 버린다.
- 저장소: `supabase/027-storylines-auto.sql`

## 기술 스택

- **프론트**: Next.js 15 (App Router), TypeScript, Tailwind v4, Framer Motion
- **DB**: Supabase (PostgreSQL + RLS)
- **배포**: Vercel
- **크롤러**: Python + GitHub Actions cron
- **AI**: Claude Haiku 4.5

## 주요 파일

### 프론트
- `src/types/index.ts` — 모든 타입 정의
- `src/lib/constants.ts` — 카테고리, 형사 단계, 직책 가중치, 매체 매핑
- `src/lib/score.ts` — 점수 계산 + 시간 감쇠 4개 뷰
- `src/lib/data.ts` — Supabase 데이터 fetch
- `src/components/split-screen.tsx` — 메인 스코어보드
- `src/components/fluid-background.tsx` — 먹물 배경
- `src/components/issue-card.tsx` — 이슈 카드
- `src/components/issue-detail-page.tsx` — 이슈 상세

### 크롤러 (minnat-crawler repo)
- `config.py` — 카테고리, 가중치, 매체 매핑
- `analyzer.py` — Claude Haiku AI 분류 (v1.1 프롬프트)
- `trust_gate.py` — 신뢰도 게이트 (costly signal, 매체 다양성)
- `validator.py` — 2차 검증 (camp 일치, confidence 임계값)
- `expression_filter.py` — 표현 자동 검수 (금지어, attribution)
- `dedup.py` — 중복 감지
- `auto_verify.py` — 미검증 이슈 자동 승격
- `scorer.py` — 점수 산출 + 스냅샷
- `main.py` — 크롤러 파이프라인
- `seed_historical.py` — 역사 데이터 시드
- `sync_politicians.py` — 정치인 DB 동기화

## 소스 신뢰도

| Tier | 소스 | 점수 반영 |
|------|------|-----------|
| 1 | 국회 API, 법원, 선관위, 법제처, 감사원 | 즉시 verified |
| 2 | JTBC/MBC/KBS/SBS/연합 팩트체크 | 즉시 verified |
| 3 | 뉴스 (네이버, RSS) | 교차검증 후 |
| 4 | 보조 참고 | 절대 미반영 |

## 신뢰도 게이트 HIGH 신호

- 자기 진영 매체가 자기 진영 비판 + 다수 매체 (costly signal)
- 좌+중+우 매체 다양 보도
- 본인 공식 시인·사과
- 공식 기관 처분
- 다중 매체 + 물증 키워드

## 알려진 이슈 (해결 필요)

### 정치 플랫폼
1. **dedup 미흡** — 같은 사건이 3건씩 중복 저장됨.
   **원인 규명(2026-09-17)**: OpenAI 크레딧 소진으로 임베딩이 전부 NULL 이라
   Stage 2(임베딩 비교) 매칭이 몇 달간 꺼져 있었다.
   **임베딩 재생성 완료(2026-09-19)** — `backfill_embeddings.py --apply` 로 클러스터
   67건 전부 채웠다(NULL 67 → 0, 실패 0). Stage 2 가 다시 돈다.
   **남은 일**: 크롤러를 한 번 돌려 중복이 실제로 줄었는지 재평가. 그래도 남으면
   actor + category + 7일 이내 병합 규칙을 손봐야 한다.
1-b. **Stage 3(LLM 판정) 전량 실패 — 해결 (2026-09-19)**. 모델이 `"주어진 정보를
   분석하겠습니다."` 같은 서두를 먼저 쓰고 `max_tokens=50` 에서 잘려 JSON 이 아예
   나오지 않았다. 2026-09-19 실행에서 24번 호출돼 24번 전부 파싱 실패했고, 그 기사들이
   모두 "새 사건"으로 떨어져 중복이 됐다. assistant 턴을 `{"match":` 로 prefill 해서
   고쳤다 — 같은 실행 조건에서 19/19 매칭 성공, 실패 0.
   **NEW 비율 67% → 42%.** 다만 그 전에 이미 만들어진 중복은 그대로 남아 있다.
10. **score_snapshots 스키마 드리프트 — 마이그레이션 025 적용 필요**.
   테이블이 v1.0 구조(`blue_negative`/`blue_net`)인데 크롤러와 앱은 `blue_score`/`blue_count`
   를 쓴다. 그래서 크롤러가 매 실행 끝에 PGRST204 로 죽었고 **`score_snapshots` 행이 0개**다.
   일별 추이가 한 번도 쌓이지 않았다. `supabase/025-score-snapshots-v11.sql` 실행하면 된다.
11. ~~**EVENT_MATCH_THRESHOLD(0.85)가 높다**~~ — **2026-09-19 해결: 0.78 로 인하**.
   2026-09-19 실측: 거의 같은 문장인 `"김승원 법무장관 후보자 자진 사퇴"` 와
   `"김승원 법무부 장관 후보자 자진 사퇴"` 가 **0.774** 다. 같은 인물·범주·7일 이내
   쌍 73건 중 0.85 를 넘는 건 4건뿐이었고, 0.70~0.85 대역에 명백한 중복이 다수 있다.
   임계가 높으면 Stage 2 가 회색지대로 떠넘기고 Stage 3(LLM) 비용이 는다.
   낮추면 1심/항소심처럼 "같은 사건의 다른 국면"까지 합쳐질 수 있어 제품 판단이 필요하다.
   국면을 잇는 건 사안(storyline) 계층의 일이므로 사건 단위는 과감히 합친다.
   사안 발견 품질이 사건 중복에 직접 영향을 받는 것도 확인됐다(2건짜리 사안 상당수가
   서로 중복이었다).
2. **criminal_conviction 오분류** — 기사 주제가 선거인데 과거 전과 "언급만" → media_coverage여야 함.
   프롬프트에 엄격 규칙 6개가 들어가 있다. 그래도 남으면 그때가 모델 문제.
3. **배경 깜빡임** — 뷰 탭 전환 시 width 변화 + blur 레이어 reflow. CSS transition으로 변경함, 확인 필요
4. **시드 데이터 부족** — 네이버 날짜 필터(ds/de) 추가했으나 재실행 필요
5. **경계선 직선 2개** — 파랑/빨강 gradient 끝이 겹치는 부분. overlap 조정 필요
6. ~~**유사 사례 무작위**~~ — **해결 (2026-09-19)**. `match_similar_events` 가 유사도로
   `NaN` 을 돌려주던 버그였다(영벡터 → pgvector `<=>` 가 NaN → Postgres 가 NaN 을 최댓값으로
   취급 → 임계값 통과·정렬 1위). `supabase/022-embedding-nan-guard.sql` 로 증상을 막고,
   `backfill_embeddings.py` 로 임베딩 67건을 다시 채워 실제로 복구했다.
   검증: 탄핵 인용 → 12·3 계엄 탄핵(0.848) 1위, 특별사면 사건끼리 0.77~0.82 로 묶인다.

### 사주 서비스
> 구조에서 약한 곳 일곱 가지와 글 쪽 문제는 아래 **"구조의 약한 곳 (2026-12-24 점검)"** 에 따로 정리했다.

7. **profile PATCH 500** — `/api/user/profile` PATCH 시 Supabase 400 반환. 원인: migration 012 (`supabase/012-profile-birth.sql`) 프로덕션 미적용 가능성. 해결: Supabase SQL Editor에서 012 실행. 에러 로그는 Vercel 함수 로그 `[profile PATCH] supabase error:` 로 확인.
8. ~~SAJU_ADMIN_USER_ID 미설정~~ — Vercel 운영 환경에 들어 있다 (2026-12-25 확인). **운영자 계정은 돈을 받지 않는다 (2026-12-25 사용자)**: **입구는 둘이다 (2026-12-25 사용자)**: 그 계정도 손님과 같은 잠금 화면을 보고(결제 버튼은 진짜 결제), 그 자리에 "운영자 계정으로 열기" 버튼이 하나 더 보인다. 종합·연애·직업·궁합은 그 버튼이 0원 주문(`saju_purchases.provider = 'admin'`)을 남겨 산 사람과 같은 길로 열린다(`api/pay/admin-open`) — 저절로 열리지 않는다. 새해 운세는 `api/saju/2027-report`(같은 생일·상황이면 30일 동안 다시 쓰지 않음). **결제 건수·매출을 셀 때는 `provider = 'admin'` 을 뺀다. 사업자등록 기준 50건에서는 운영자·지인 결제를 빼고, 지인은 사용자가 이름을 보고 가른다.** 계정 값은 코드에 적지 않고 환경변수로만 둔다. 쉼표로 여러 계정을 넣을 수 있다.
9. ~~월 호출 상한 재검토~~ — **2026-09-18 결정: 기본값 3000 → 800 (목표 DAU 20)**.
   하루 크레딧 1개 × DAU 20 × 30일 = 600 이 이론 천장, 연속 보너스까지 700~750,
   여유 10% 를 더해 800. 회당 $0.053 이므로 월 최대 약 $42.
   Vercel 에 `SAJU_MONTHLY_CALL_LIMIT` 이 설정돼 있지 않아 코드 기본값이 그대로 상한이다.

## 환경변수

### minnat (.env.local)
```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
ANTHROPIC_API_KEY=              ← 사주 LLM 호출
SUPABASE_SERVICE_KEY=           ← 캐시·횟수 제한(Postgres app_kv·app_rate)도 이 키로 쓴다. Redis 는 2026-12-24 에 걷었다
SAJU_ADMIN_USER_ID=             ← 어드민 Supabase UUID (일일 캡 면제)
```

### minnat-crawler (GitHub Secrets)
```
SUPABASE_URL=
SUPABASE_SERVICE_KEY=
ANTHROPIC_API_KEY=
NAVER_CLIENT_ID=
NAVER_CLIENT_SECRET=
DATA_GO_KR_API_KEY=
```

## 참고 문서

- `plan-v1.1.md` — 구현 계획서
- `docs/research.md` — 외부 AI 리서치 (검증/편향/학술)
- `docs/direction-research.md` — v1.1 갭 분석
- `supabase/migration-v1.1.sql` — DB 스키마

## 명시적으로 안 하는 것

- 정치인 개인 종합 점수
- 정치인 랭킹
- "X당이 더 나쁘다" 결론 문구
- 막말·위선·정책 호불호 점수화
- 표결 점수화
- 법안 통과 자체 가점
- 추측·평가·단정 표현
- 익명 반론 폼

---

# 술자리 사주 — 엔진 아키텍처 가이드

> **참고 문서**: `SAJU_BUILD_PLAN.md` — M0/M1/M2 빌드 플랜 + 완료 이력

## 서비스 개요

사주(四柱) 명리 AI 풀이 서비스. 생년월일시 입력 → 사주 4주 계산 → LLM 해석 반환.
minnat 레포 내 `/saju` 경로에 독립적으로 존재. 정치 플랫폼과 DB·배포 공유, 코드베이스 분리.

---

## 프로덕션 파이프라인

모든 사주 기능(종합·오늘·연애·직업·궁합)은 **입구·출구만 다르고 엔진은 하나**다.
기능별 설계·새 기능 추가 순서: `docs/saju-feature-design.md`

```
입구 (기능별)                 공통 엔진                              기능 스펙 (features/)          출구 (기능별)
──────────────               ──────────────────────────────         ──────────────────────          ─────────────
/api/saju/reading   ─┐       calcSajuServer()   ← server.ts         NATAL_FEATURES[type]            ReadingResponse
                     ├──→    analyzeChart()     ← chart.ts          · 페르소나·섹션·분량             saju-page 탭
/api/saju/compat    ─┤         ├ analyzeAdvanced (사령·신강·격국·용신)  · 초점 신호(focus.ts)           CompatResponse
초대 수락            ─┘         ├ 신살·대운·세운·절입일                 · 캐시 범위(연도/날짜)          saju-compat-page
                             buildFactSheet()   ← factsheet.ts      COMPAT_FEATURE
                             analyzeCompat()    ← compat.ts          · 관계별 페르소나·섹션

요청 처리 순서는 pipeline.ts 하나: 이미 본 풀이(DB) → 크레딧 → 공용 캐시(Postgres app_kv) → 킬스위치 → LLM → parseSections → 저장
캐시키: saju:r:{version}:{tier}:{type}:{y.gz}-{m.gz}-{d.gz}-{h.gz|'x'} + (:y{KST연도} | :{KST YYYYMMDD}) + :q{고민}
```

> 화면(클라이언트)도 같은 엔진을 쓴다: `saju-page` 의 오행·신살·세운·궁합 탭은 `chart.ts`·`compat.ts` 함수를 그대로 호출한다.
> 화면 전용으로 계산을 다시 짜지 말 것 — 예전에 신살·궁합이 화면과 AI 에서 달랐던 원인이다.

---

## 파일별 역할

### 프로덕션 파일 (`src/lib/saju/`)

| 파일 | 역할 | 신뢰도 |
|------|------|--------|
| `engine.ts` | 4주+대운 순수 계산. `fromKST()` + `computeFourPillars()`. 일주 offset=49 | ✅ 안정 |
| `seolgi-loader.ts` | seolgi.json 이진탐색. `latestJieBefore` / `nextJieAfter` / `prevJieBefore` | ✅ 안정 |
| `eot.ts` | Spencer 균시차(EOT) 공식. 진태양시 계산. ±30초 정확도 | ✅ 안정 |
| `constants.ts` | STEMS/BRANCHES/ELEMENTS/STEM_DATA/BRANCH_DATA/GENERATES/CONTROLS | ✅ 안정 |
| `sipshin.ts` | 십신(十神) 계산. `getSipshin()` / `getBranchSipshin()` (지지는 본기 기준, 2026-12-27) | ✅ 테스트 |
| `advanced.ts` | 사령·오행세력·합화·신강/신약·격국·용신(억부법). `analyzeAdvanced()` | ✅ 테스트 44케이스 |
| `verdict.ts` | **판정 한 곳** — 날·달·해의 판정 문구·색·등급 말과 순위 말·합 100 비율 (2026-12-25) | ✅ 테스트 |
| `evidence.ts` | **근거 배정** — 편마다 근거가 될 사실을 계산으로 나눠 준다 (2026-12-25) | ✅ 테스트 |
| `chart.ts` | **공통 원국 분석** `analyzeChart()` — 절입일·advanced·오행 개수·십신 분포·신살·대운. `seyunPillar`·`sinsalOf`·`dayPillarOn`·`currentDaeun`. 서버·화면 공용 | ✅ 안정 |
| `time.ts` | KST "지금" (`kstYear`·`kstDate`·`kstDateKey`). 서버 UTC 와 섞지 말 것 | ✅ 안정 |
| `factsheet.ts` | LLM 앵커링용 `SajuFactSheet` 빌드 (chart.ts 위에 notableSignals·cautions) | ✅ 안정 |
| `features/` | 기능 스펙 레지스트리 — 섹션 라벨·부제·지시문, 페르소나, 분량, 초점 신호, 캐시 범위. `sections.ts`·`prompt.ts`·`compat.ts` 가 여기서 읽는다 | ✅ 안정 |
| `pipeline.ts` | 요청 처리 순서(재열람→크레딧→캐시→LLM→저장)·`parseSections`. IO 는 주입 | ✅ 테스트 |
| `server.ts` | `getSeolgiIndex()` (모듈 캐시) + `calcSajuServer()` 진입점 | ✅ 안정 |
| `interpret.ts` | `DAY_MASTER_PROFILE` (일간별 성격) + `SIPSHIN_DESC`. (`getCompat()` 는 레거시 — 궁합은 `compat.analyzeCompat()`) | ✅ 안정 |
| `lunar.ts` | `lunarToSolar()` — korean-lunar-calendar 래퍼 | ✅ 안정 |

### 레거시 파일 (프로덕션 미사용, @deprecated 완료)

| 파일 | 이유 | 위험 |
|------|------|------|
| `pillars.ts` | Jean Meeus 근사, EOT 보정 없음 | MEDIUM — export 중이므로 혼용 주의 |
| `solar.ts` | 위와 동일. `pillars.ts`에서만 사용 | MEDIUM |
| `index.ts` | `buildSajuResult` 등 레거시 API 재export | MEDIUM |

> **규칙**: 새 코드에서 `pillars.ts` / `solar.ts` / `buildSajuResult` 절대 임포트 금지.
> 프로덕션은 항상 `server.ts → engine.ts` 파이프라인만 사용.

### 정적 데이터

| 파일 | 내용 |
|------|------|
| `public/seolgi.json` | 1880–2100년 절기 5304개. Skyfield 배치로 생성. UTC 인스턴트 포함 |

---

## 핵심 알고리즘

### 일주 (日柱)

```
JDN = 율리우스적일 (Fliegel-Van Flandern 공식)
gz  = (JDN + 49) % 60           ← offset=49
일주 = STEMS[gz%10] + BRANCHES[gz%12]
```

**기준점 (교차검증 완료)**:
- 1999-04-04 = 丙戌(gz=22): 복수 한국 사주 플랫폼 확인
- 2024-01-01 = 甲子(gz=0): offset 검산

> ⚠️ offset을 변경하면 전체 일주 + 시주가 틀어짐. 반드시 두 기준점 모두 재검증.

### 진태양시 (眞太陽時)

```
apparentMin = UTC분 + 경도×4 + EOT(doy)
solarDate   = UTC날짜 + dayOffset        ← 일주 경계 판정 기준
solarTime   = apparentMin % 1440         ← 시주 계산 기준
```

- **연·월주**: UTC 절기 인스턴트로 직접 비교 (진태양시 보정 없음 — 개념 분리)
- **일·시주**: 출생지 시각으로 판정. 기본은 경도만 보정한 지역시(`local_mean`, 2026-12-21~, 포스텔러·갑술만세력과 같음). 균시차까지 넣는 진태양시는 `true_solar` 선택

### 월주 — 오호둔(五虎遁)

```
TIGER_MONTH_STEM = [2, 4, 6, 8, 0]   // 甲己→丙 / 乙庚→戊 / 丙辛→庚 / 丁壬→壬 / 戊癸→甲
월간 = (TIGER[yearStemIdx % 5] + monthOrder) % 10
monthOrder = (branch - 2 + 12) % 12   // 寅(2)을 0번째로
```

### 시주 — 오서둔(五鼠遁)

```
RAT_HOUR_STEM = [0, 2, 4, 6, 8]      // 甲己→甲 / 乙庚→丙 / 丙辛→戊 / 丁壬→庚 / 戊癸→壬
branch = floor((solarTotalMin + 60) / 120) % 12   // 23:00 → 子(0)
시간 = (RAT[dayStemIdx % 5] + branch) % 10
```

### 대운 (大運)

```
양년남/음년여 → 순행 (nextJieAfter까지 일수 ÷ 3 = 교운나이)
음년남/양년여 → 역행 (prevJieBefore까지 일수 ÷ 3)
교운나이 = Math.round(exactYears)   // 자평 기본값 (학파별 ceil/floor 가능)
```

### 세운 (歲運) — factsheet.ts 내부

```
gz = mod(year - 4, 60)
세운간지 = STEMS[gz%10] + BRANCHES[gz%12]
현재년도 기준: KST UTC+9 보정 (UTC 12/31 23:xx 오판 방지)
```

---

## advanced.ts — L3/L4 레이어

### 사령 (司令 / 月律分野)

- 지장간(JIJANGGAN) — 여기(0.3) / 중기(0.6) / 정기(1.2) 가중치
- `calcSalyeong(branch, daysFromJie)` → 당령신 반환
- `daysFromJie` = `(birthUTC - jieUTC) / 86400000`

### 오행 세력 정량화

```
S(e) = Σ [ w_pos × seasonCoeff(e, monthEl) × rootBonus × salyeongBonus(1.3) ]
```

- **왕상휴수사**: 旺1.4 / 相1.2 / 休1.0 / 囚0.8 / 死0.6
- **통근 보너스**: 정기근1.5 / 중기근1.2 / 여기근1.1

### 신강/신약

```
ratio = (일간오행점수 + 인성오행점수) / total
> 0.58 → strong  /  < 0.42 → weak  /  그 외 → neutral
```

### 격국 (格局)

```
건록격: mbIdx === ROK_IDX[dm]       // ROK_IDX: 갑2 을3 병5 무5 정6 기6 경8 신9 임11 계0
양인격: mbIdx === YANGIN_IDX[dm]    // YANGIN_IDX: 갑3 을4 병6 무6 정7 기7 경9 신10 임0 계1
십신격: 사령신 투간여부 → deterministic/heuristic
```

### 용신 (用神) — 억부법

```
종격 가드: 한 오행 ≥ 70% → 억부 부적용, dominant 오행이 용신
신강: 식상·재·관 중 점수 최소 오행
신약: 인성·비겁 중 점수 최소 오행
중화: yongsin=null
```

---

## SchoolProfile (학파 파라미터)

```typescript
DEFAULT_SCHOOL = {
  strongThreshold:    0.58,   // 신강 임계값
  weakThreshold:      0.42,   // 신약 임계값
  halfHapRule:        'loose', // 반합: loose(통설) / strict(왕지 포함만)
  yukhapOhMi:         '토',    // 午未합 화신: 자평진전 기준 土
  jonggyeokThreshold: 0.70,   // 종격 판단 임계값
  daeunRounding:      'round', // 대운 교운나이 반올림 규약
}
```

---

## 테스트 현황 (2026-06-05 기준)

| 파일 | 케이스 | 상태 |
|------|--------|------|
| `__tests__/golden.test.ts` | 43 | ✅ all green |
| `__tests__/advanced.test.ts` | 44 | ✅ all green |
| **합계** | **87** | **✅** |

### golden.test.ts 커버리지

- 핵심 4주 (병술일 1999-04-04, 갑자일 기준점, 60년주기, KST 롤오버)
- 입춘 경계 ±30분 정밀 케이스
- 절기 경계 (청명 전후)
- 오호둔 寅月 + **子月·丑月 5연간 ×2 = 10케이스** ← 이전 공백
- 오서둔 시주, 진태양시 경계
- 야자시/조자시 (zi_hour 모드)
- 대운 순행/역행
- **경도 차이** — 서울(127°E) vs 부산(129°E) 시주 분파
- **seolgi.json 1880년 최초 범위**
- **boundary_caution 플래그**
- **음력 입력** — lunarToSolar 변환 후 4주 검증
- seolgi-loader 이진탐색 정확성 (2020년 전수)
- EOT 수치 범위

### advanced.test.ts 커버리지

- 사령(calcSalyeong) 지장간 경계 케이스
- 통근(findRoots) 정기/중기/여기 보너스
- 합화 성립/불성립 (dist·月令 계수)
- 육합·삼합·반합·육충 탐지
- 신강/신약/중화 판정
- 격국: 건록·양인·십신격, 투간 여부
- 종격 가드, 임계값 커스텀
- 용신 억부법 (신강→관금, 신약→비겁)
- SchoolProfile loose/strict 반합 차이

---

## API 라우트

| 엔드포인트 | 설명 |
|------------|------|
| `POST /api/saju/reading` | 사주 AI 풀이 (메인. Postgres 캐시 + Anthropic) |
| `GET /api/saju/history` | 사용자 풀이 이력 |
| `GET /api/saju/readings/[id]` | 특정 풀이 상세 |
| `GET /api/saju/public/[id]` | 공개 공유 풀이 |

## 페이지 라우트

| 경로 | 설명 |
|------|------|
| `/saju` | 사주 입력 폼 |
| `/saju/[type]` | 풀이 유형 선택 (full/today/love/career) |
| `/saju/[type]/[id]` | 풀이 결과 페이지 |
| `/saju/view/[id]` | 공개 공유 뷰 |

---

## 환경변수 (사주)

```
(Redis 없음 — 캐시와 횟수 제한은 Postgres 에 있다: lib/pg-kv.ts, supabase/062. 2026-12-24 무료 Upstash DB 가 두 번째로 지워진 뒤 옮겼다)
ANTHROPIC_API_KEY=           ← LLM 호출 (Sonnet 5 단일)
SAJU_ADMIN_USER_ID=          ← 어드민 UUID (크레딧·킬스위치 면제)
SUPABASE_SERVICE_KEY=        ← 공개 공유 조회·초대·크레딧 지급 (서버 전용)
SAJU_MONTHLY_CALL_LIMIT=     ← 월 LLM 호출 상한 (기본 800 ≈ $42, 목표 DAU 20 기준. 미설정이면 기본값)
DATA_GO_KR_API_KEY=          ← scripts/verify-*-kasi.ts 전용 (공공데이터포털)
```

## v2 (2026-09-16) 주요 모듈 — 자세한 것은 `SAJU_PLAN_V2.md`

| 파일 | 역할 |
|---|---|
| `lib/saju/kst-offset.ts` | 표준시·서머타임 이력 (tzdata Asia/Seoul) → `fromKST()` 가 사용 |
| `lib/saju/credits.ts` | 크레딧 규칙 한 곳. v4(2026-09-17): 통화는 크레딧 하나, 자정에 1까지 top-up (재열람 무료 → 충전 → 소비 → 402) |
| `lib/saju/spend.ts` | 월 LLM 호출 킬스위치 (Postgres `saju_spend`) |
| `lib/saju/llm.ts` | Sonnet 5 공통 호출, system cache_control, usage 로그 |
| `lib/saju/prompt.ts` | 풀이 프롬프트 빌더 (system 불변 / user 가변) |
| `lib/saju/compat-server.ts`, `invite-server.ts`, `hooks.ts` | 궁합 계산·저장, 초대 로드, 후킹 템플릿 50개 |
| `lib/saju/reading-public.ts` | 공개 공유 로더 (출생정보 미노출) |
| `supabase/016~020` | chart 스냅샷·anon 컬럼 제한 / 크레딧 원장·RPC / 초대·compat 리딩 / 하루 한 편(`saju_use_daily`) / 월 호출 카운터(`saju_spend`) |
| `supabase/021~023` | **프로덕션 적용 완료 (2026-09-18).** 이슈 팔로우·댓글·`next_branch` / 임베딩 영벡터 정리·RPC NaN 가드 / 크레딧 통일(`saju_refill_daily`). 전부 로컬 Postgres 로 검증했다 — `STATUS.md` §F |
| `lib/saju/json-repair.ts` | LLM JSON 복구. 본문이 여러 문단이 되자 모델이 문자열 안에 날 줄바꿈을 넣어 `JSON.parse` 가 죽었다(502) |
| `lib/actor-name.ts`, `lib/paragraphs.ts`, `lib/headline.ts` | 정치 카드·상세 표기 헬퍼 (이름 중복 제거 / 요약 문단화 / 헤드라인·보조요약 중복 제거) |
| `scripts/verify-*-kasi.ts`, `saju-qa.ts` | KASI 전수 대조, 통변 QA (`npm run verify:kasi:*`, `qa:saju`) |

---

## 알려진 제약 / 주의사항

1. **seolgi.json 범위**: 1880–2100년. 범위 밖 입력 시 첫/마지막 절기로 fallback — 엔진이 오류를 내지 않으므로 입력 검증(zod: min(1880) max(2100))이 필수.

2. **EOT 정확도**: Spencer 근사 ±30초. 절기 경계 ±30분 이내 출생은 `boundary_caution=true` 플래그가 설정되며 LLM 프롬프트에서 사용자에게 안내 권장.

3. **일주 offset=49**: 두 기준점 반드시 함께 검증.
   - 1999-04-04 = 丙戌(gz=22)
   - 2024-01-01 = 甲子(gz=0)

4. **연·월주는 UTC 절기 기준**: 진태양시 보정 없음. 일·시주만 경도+EOT 적용. 혼용 금지.

5. **종격 임계값 0.70**: 단 하나의 오행이 70% 이상이면 억부법 부적용. 극단 차트 구성 시 용신 테스트 작성 시 주의.

6. **레거시 혼용 금지**: `import { calcSaju } from '@/lib/saju'` → `pillars.ts` 레거시 경로. 항상 `server.ts` 또는 `engine.ts` 직접 사용.

7. **LLM 비용**: `tier=free`는 간략 버전 프롬프트. `tier=paid`는 전체 factsheet 사용. 캐시(app_kv)가 안 될 때 동일 요청 반복 호출 주의.

---

## 구조의 약한 곳 (2026-12-24 점검)

뼈대(계산과 AI 분리, 엔진 하나, 비용 방어, 상품표 한 파일, 서버 잠금)는 괜찮다. 아래는 약한 곳이다.
고치면 이 목록에서 지우거나 "해결"로 바꾼다. 유료 구조 자체는 [`docs/saju-paywall.md`](./docs/saju-paywall.md).

| # | 약한 곳 | 지금 상태 | 왜 문제인가 | 할 일 |
|---|---|---|---|---|
| 1 | **종합·묶음 결제를 끝까지 돌려 본 적이 없다** | 2026-12-24 에 만들었다. 운영 DB 읽기·잠긴 응답을 넣은 화면·테스트로만 확인했다 | 진짜 돈이 오가는 길이다. 주문 → 페이앱 통보 → 돌아와 확인 → 이어 쓰기 중 한 곳만 어긋나도 "돈은 나갔는데 안 열림"이 된다 | 운영에서 종합 1건·묶음 1건을 실제로 결제한다. 받아 둔 생일은 예전 글이 바로 뜨니 "새로 받기"를 누르거나 다른 생일로 (2026-12-27: 받아 둔 것은 그 글만 열리고 새 글은 잠긴다) |
| 2 | **문제가 나도 알 방법이 없다** | 알림·모니터링 없음. `console.error` 로그뿐 (`[saju] 이어 쓰기 실패`, `[payapp] 통보 거절`, `[report2027] 생성 실패`) | 결제됐는데 풀이가 안 열린 사람이 생겨도 Vercel 로그를 직접 뒤져야 안다. 환불도 페이앱 화면에서 손으로 한다 | 먼저 하나만: `saju_purchases` 에서 `paid` 인데 풀이가 완성되지 않은 주문을 하루 한 번 찾아 알린다 |
| 3 | **AI 를 요청 안에서 기다린다** | 종합은 30초~1분 동안 연결을 붙잡는다 (`maxDuration` 300). 끊기면 서버는 끝까지 쓰고 화면이 `peek` 으로 몇 초마다 다시 묻는다 (`generating.ts`, `saju-page.tsx` `load`) | 끊김 대비가 화면·서버 양쪽에 흩어져 복잡하다. 두 단계 쓰기(`paywall/two-stage.ts`)가 얹혀 경우의 수가 늘었다 | 급하지 않다. 손댄다면 "쓰기 시작 → 상태 묻기" 를 하나의 길로 합친다. 새 분기를 더 얹지 않는다 |
| 4 | **화면 파일 하나가 3,400줄** | `src/components/saju-page.tsx` 에 입력 화면·종합 결과·오늘/연애/직업 결과·탭 내용·풀이 불러오기가 다 있다 | 한 군데를 고치면 다른 화면이 같이 깨지기 쉽다. 테스트는 화면 소스를 컴파일하지 않아 문법 오류도 타입 검사로만 잡힌다 | 고칠 때는 `tsc --noEmit` 을 꼭 돌리고 화면을 띄워 본다. 쪼갠다면 입력 / 종합 결과 / 오늘·연애·직업 결과 / 풀이 불러오기(`ReadingTab`) 순서로 |
| 5 | **안 쓰는 코드가 남아 있다** | 크레딧 장부(`credits.ts` 의 충전·출석·초대 보상, `saju_refill_daily` 등 DB 함수), 레거시 계산(`pillars.ts`·`solar.ts`·`index.ts`), `saju-page.tsx` 의 `ReadingToc`·`ReadingSectionCard`, 화면에서 뺀 `name-sound.ts` | 읽는 사람이 "이게 지금 도는 코드인가"를 매번 확인해야 한다. 크레딧 응답 필드(`credit`)가 아직 화면까지 흐른다 | 설 이후 지운다 (사용자와 미룬 계획). 그 전에는 여기에 새 코드를 기대지 않는다 |
| 6 | **로컬 서버가 운영 DB 를 본다** | 시험용 DB 가 없다. `next dev` 에서 버튼을 누르면 운영 데이터가 생긴다 | 결제·초대·저장 흐름을 로컬에서 끝까지 시험할 수 없다. 2026-12-24 화면 캡처 때 운영에 초대 링크 34건이 쌓였다 | 화면을 자동으로 찍을 때는 쓰기 요청을 전부 막는다 (GET 이 아닌 `/api/**`). 결제 버튼은 누르지 않는다. 길게는 Supabase 브랜치나 시험용 프로젝트 |
| 7 | **AI 모델 하나에 묶여 있다** | `llm.ts`: Sonnet 하나 + 예비 하나. 지시문(`prompt.ts`·`voice.ts`·`features/`)과 문장 검사(`writing-standard.ts`·`report2027-prompt.ts`)가 그 모델의 버릇에 맞춰져 있다 | 모델이 바뀌면 검사에 걸리는 비율이 달라진다. 지시문과 검사가 어긋나면 조용히 기본 문장으로 바뀐다 — 궁합의 "해볼 것" 여섯 줄이 전부 `FALLBACK_TODO` 고정 문장으로 나가는 것이 그 예다 | 모델·지시문을 바꾸면 `npx tsx scripts/review-gen.ts <폴더>` 로 같은 생일을 다시 뽑아 견준다. `[saju fit]` 로그에 "기본 문장"이 얼마나 나오는지 본다 |

### 2026-12-27 — 유료 구조를 다시 맞춤 (플랜 5·6, PR #249~#254)

사용자가 직접 써 보다 "상식에 안 맞는 동작이 너무 많다" → 코드 점검 12건 → 플랜 → 구현. 자세한 것은 [`docs/saju-paywall.md`](./docs/saju-paywall.md) 끝의 플랜 5·6 절.
**아래 표가 지금 기준이다 — 이 문서의 더 오래된 설명과 어긋나면 이 표가 맞다.**

| 무엇 | 지금 규칙 | 어디 |
|---|---|---|
| 상품 | 넷, 전부 1,000원: 2027 새해 운세 · 종합 사주 풀이 · 연애·직업 묶음(`duo`) · 궁합 풀이(`compat`). 궁합은 따로 판다 | `paywall/catalog.ts` |
| 같은 사람 | 연·월·일·**시진**·성별. 분·경도는 보지 않는다. 사람을 가르는 값은 여기서만 만든다 | `paywall/subject.ts` |
| 주문 | 전부 로그인한 계정에 붙는다 (새해 운세 포함). 같은 계정·같은 생일로 이미 샀으면 결제창을 열지 않는다 | `api/pay/payapp/order`, `api/saju/2027-report` |
| 받아 둔 풀이 | 유료 전환 전에 받은 글은 **그 글만** 바로 뜬다. 새로 쓰는 글은 손님과 같이 잠긴다 ("새 풀이 받아 보기" = `fresh`) | `entitle.ts legacyReadingFor`·`isLegacyRow`, `LegacyNote` |
| 저장된 글 | 지시문 버전만 다른 내 저장분이 있으면 그 줄로 이어 간다 (산 글이 바뀌지 않는다). 궁합은 점수가 같을 때 | `entitle.ts savedKeyFor`, `compat-server.ts pickSeenCompat` |
| 산 사람의 덜 쓰인 풀이 | 잠금이 아니라 `pending`("쓰는 중"). 이어 쓰기는 한 함수, "쓰는 중" 표시 안에서 한 번만 | `paywall/continue.ts`, `catalog.veilSections` |
| 하루 미리보기 | 받은 편 수(풀이가 나온 뒤 +1) 3편, 시도 수 6번. 오늘의 사주는 따로 센다. 상한 화면에 결제 버튼 | `credits.ts`, `LimitOffer` |
| 초대 궁합 1회 무료 | 0원 주문(`provider = invite`, `product = compat_invite`)으로 남긴다 | `entitle.ts recordInviteFree` |
| 운영자 계정 | 손님과 같은 잠금 화면 + "운영자 계정으로 열기"(0원 주문 `provider = admin`). 저절로 열리지 않는다 | `api/pay/admin-open` |
| 결제 건수 세기 | `provider in ('admin', 'invite')` 를 뺀다. 사업자등록 기준 50건에서는 운영자·지인도 뺀다 | — |

- **풀이를 여는 라우트의 순서**: `savedKeyFor` → `readingOpenFor` → (받아 둔 글이면 바로) → 쓰기 → `continueIfOwned` → `veilSections`. 새 풀이를 만들면 이 순서를 지킨다.
- **화면이 말한 것은 코드가 한다.** "다시 열 수 있어요", "취소돼요" 같은 문장은 그 일을 하는 코드가 있을 때만 쓴다 (12-27 에 없는 기능을 약속하던 문구 넷을 고쳤다).
- **스레드 자동 게시** (2026-12-27 시작): 계정 `drinkplace.saju`, 하루 한 건(20:00 KST), 60일주 + 12띠 72종, AI 없음. `lib/saju/threads-post.ts`, `api/cron/threads`, 띠 카드 `api/saju/og?variant=tti`. 켜는 값은 운영 환경변수 `THREADS_POSTING=on`. 점검: `npx tsx --env-file=.env.local scripts/threads-check.ts --api` (게시하지 않는다).
- **밖으로 나가는 글은 에이전트 하나 + agy 검토를 거친다**, 작업은 **채점표 루프**(통과/탈락, 증거는 돌려서 나온 값)로 마무리한다 (사용자 지시). 배포 직후 채점은 배포가 끝났는지부터 본다.
- **지지의 십신은 본기 기준이다 (2026-12-27, 플랜 7)**: `sipshin.getBranchSipshin` 은 지지의 본기(`constants.BRANCH_MAIN_STEM`)를 천간처럼 놓고 본다. 그 전에는 지지의 겉 음양으로 계산해 자·오·사·해에서 정·편이 뒤집혀 있었다(임오일주의 일지가 정재가 아니라 편재). 이 함수 하나를 여덟 글자 표·대운·세운·점수(`flow.ts`)·AI 재료·일주 페이지·공개 API 가 같이 쓴다 — **지지의 십신을 다른 곳에서 따로 계산하지 않는다.** 점수가 바뀌어 상위 % 표를 다시 만들었고 FACTSHEET 3.1.0 · 궁합 3.1 · 새해 운세 1.11.0 · 공개 API 1.1 로 올렸다. 일주 페이지의 "깔고 앉아" 열 줄도 같은 날 다시 썼다(`ilju.ts SEAT_LINE`). 플랜·채점표: `review-kit/plan7/`.
- **실결제는 아직 한 번도 끝까지 돌려 보지 않았다** (새 구조 기준). 종합·묶음·궁합·새해 운세를 한 번씩, 특히 PC 에서 문자를 받아 폰으로 결제하는 길과 결제 뒤 탭을 닫고 다시 들어오는 길.

### 2026-12-25 — 3차 비평 일곱 갈래를 구조로 고침 (브랜치 `saju/verdict-contract`, 플랜은 사용자 승인)

뿌리 셋으로 묶어 고쳤다. **새 화면·새 풀이를 만들 때 아래 네 곳에 붙인다 — 화면이나 지시문에서 따로 만들지 않는다.**

| 무엇 | 어디 | 규칙 |
|---|---|---|
| **판정 한 곳** | `lib/saju/verdict.ts` | 날·달·해가 좋다/보통이다를 말하는 문구·색·이름표는 여기서만. 합·충은 판정이 아니라 이유 한 줄. 등급 말(좋음·보통·조심)과 순위 말(가장 높은·가장 낮은)을 섞지 않는다 — "조심할 달" 은 조심 등급인 달 전부. 달력 칸과 범례는 `toneFill` 하나로 칠한다. 비율은 `roundShares` (합 100). |
| **편의 모양** | `writing-standard.ts` `SectionShape`, `reading-body.ts` | 편 = 결론 · 더 들여다보기 · 근거 (`shape: 'lmr'`). **해볼 것은 편에 없다** — 연애운·직업운·궁합은 풀이 끝 "해볼 것" 편에 세 가지(`shape: 'todos'`), 종합은 처방 편. 화면은 `splitReadingBody(body, { shape })` 로 읽는다 (shape 가 없으면 예전 저장분). |
| **근거 배정** | `lib/saju/evidence.ts` | 쓰기 전에 계산으로 편마다 근거 한두 개를 나눠 준다. 한 사실은 풀이 하나에 두 번까지. 새 편을 만들면 `EVIDENCE_WANT` 에 주제를 적는다. |
| **상품의 계약** | `flow.ts` `flowPromptBlock`·`yearAheadPromptBlock`, `features/love-status.ts` | 종합 = 사람·10년·해 (달 재료를 아예 안 넘긴다), 새해 운세 = 2027 달·날, 연애·직업 = 그 분야의 해·달. 종합의 올해·내년은 "한 해" 한 편(11·12월엔 다음 해) — 종합 10편, 유료 7편. 지금 상황(솔로·썸·연애 중·결혼했어요)은 사람의 것: 연애운과 새해 운세가 같은 값을 받고 `flow.ts` 의 연애 이유 문장이 바뀐다 (`FlowInput.partner`). 궁합 관계에 부부(`spouse`). |

- `supabase/063-saju-invite-spouse.sql` (초대 관계에 부부) — 2026-12-25 운영 적용 끝.
- 새해 운세 토큰 한도 16,000 → 21,000 (`REPORT_MAX_TOKENS`). 평소 출력이 14,700 토큰쯤이라 한도에 거의 닿아 있었고, 12-25 검토용 생성에서 세 번 연속 한도에서 잘려 JSON 이 깨졌다 — **운영에서 결제한 사람에게 날 수 있던 문제다.** 파싱이 깨지면 한 번 더 쓴다 (`report2027-server.ts`).
- 지시문 버전: FACTSHEET 3.0.0, 궁합 3.0, 새해 운세 1.10.0 (그대로). → 2026-12-27 플랜 7 에서 3.1.0 · 3.1 · 1.11.0.
- 화면: 종합에도 건너뛰기 줄, 끝의 권하는 칸은 하나 + 글자 링크 한 줄(`EndLinks`), 새해 운세의 여덟 글자·오행은 맨 뒤 "계산 근거" 로 접음, 근거 접기 화살표가 상태를 따름, 10년 표 도장이 글자를 덮지 않음.
- 같은 가짜 생일로 잰 숫자 (3차 비평 때 → 지금): 오늘의 판정 3 → 1 / 해볼 것 27 → 10 / 한 근거가 한 풀이에 3번 넘게 0 / 끝의 권하는 칸 4 → 1 / 종합 17화면 → 약 14, 새해 운세 18 → 약 14.5 (목표 12 에는 못 미쳤다 — 남은 길이는 글 자체다) / 종합의 달 이름 0 / 기혼으로 뽑은 새해 운세의 "인연·끌리는 사람·소개" 0.
- **지시문의 맺음말 예시도 베껴진다**: 근거 문단 예시 끝 "이렇게 읽었어요" → 열 편 전부 그렇게 끝남 → "~로 이어져요" 를 예시로 주자 일곱 편이 그렇게 끝남. 예시를 빼고 "끝맺음의 본보기는 일부러 주지 않는다" 라고 적자 풀렸다 (`voice.ts`).
- **새해 운세를 종합과 같은 책 모양으로 (2026-12-25 사용자 "종합사주처럼 바꿔줘")**: 표지는 `HanjiCoverBase`(종합과 같이 쓰는 틀, 그해 간지 丁未), 결제한 풀이·샘플은 720 기둥 `Report2027Book`, 맨 위는 큰 점수 + 산 능선(`HanjiRidge` 를 열두 달에도 쓰게 넓힘), 달 표는 괘선에 점수는 글자 무게로, 강조는 인주색 하나. 둥근 그래프·막대 그래프·색 배지를 걷었다.
- 남은 것: 사용자 역할 비평은 더 하지 않기로 했다 (2026-12-25 사용자). 공유 화면·PDF 의 궁합 글은 아직 A·B. 궁합 근거는 배정하지 않는다(케미·영향이 같은 십신 관계를 근거로 쓴다). 종합에서는 상황(기혼)을 받지 않는다. 검토 페이지(아티팩트)는 갱신하지 않았다 — 캡처는 `review-kit/shots4/`, 글은 `review-kit/gen13/`.

### 글 쪽에서 확인된 문제 (구조보다 먼저 고칠 것)

같은 날 결과물을 전부 뽑아 나열해서 찾았다. 돈을 받는 상품의 품질이라 위 3~5번보다 먼저다.

- ~~**궁합**: A·B 호칭, "해볼 것" 고정 문장, 근거 방향 뒤집힘~~ — **해결 (2026-12-24)**. 글의 A 는 원국 순서상 앞사람으로 고정하고 화면이 이름으로 바꾼다 (`compat-names.ts`, 응답·저장분의 `textA`). 십신 방향을 AI 에 명시했다. 해볼 것 검사는 이유 문장 하나 때문에 칸 전체를 기본 문장으로 바꾸지 않는다. 두 사람의 성향 한 줄도 넘긴다 (다른 풀이와 성격이 뒤집히던 것, 궁합 2.3). 항목마다 받은 점수를 화면에 낸다 (`CompatAnalysis.parts`). 남은 것: 공유 화면·PDF 는 아직 A·B 다.
- **오늘의 사주 — 로그인 없이 하루 한 번** (2026-12-24): 기기(IP 해시)마다 하루 한 번은 로그인 없이 글이 나온다 (`api/saju/reading` `anonToday`). 횟수는 Postgres 에서 센다 — **`supabase/061-saju-anon-today.sql` 을 적용해야 열린다.** 세지 못하면 닫힌다(로그인 안내). 저장은 하지 않는다.
- **오늘의 사주**: AI 글이 전부 220자쯤이다. 일진 편(무난)과 카드 문구는 따로 계산한 말이라 엇갈릴 수 있다. AI 글은 2026-12-24 부터 카드와 같은 점수·에너지·가장 좋은 시간대를 받아 쓴다 (`prompt.ts todayScoreLine`).
- ~~**2027 새해 운세**: 다음 달을 말한 조언이 지워지고 판박이 문장이 들어감~~ — **해결 (2026-12-24)**. 미루라는 문장은 달 숫자만 "그 뒤" 로 바꿔 살린다 (`deferWithoutMonth`). 기본 할 것은 그달 점수에 맞춘다 (`fallbackMonth`). 같은 원문 기준 지워지는 문장 6줄 → 1줄.
- ~~**종합 팩폭**: 물이 없는 사주의 둘째 줄("일단 저지르고")이 총평("오래 생각한 다음에")과 정반대~~ — **해결 (2026-12-24)** (`roast.ts`).
- ~~**총점이 세 분야보다 낮게 나옴**~~ — **해결 (2026-12-24)**. 총운 = 바탕 + 총운 보정 + 세 분야 보정의 평균 (`flow.ts finalize`, 사용자 결정). 상위 % 표를 다시 만들었다. 식을 또 바꾸면 `scripts/report2027-percentile.ts` 를 다시 돌린다.
- ~~**등급 잣대가 화면마다 다름**~~ — **해결 (2026-12-24)**. 새해 운세 화면도 `flow.toneOf`(78 · 62 · 42)를 쓴다 (`saju-2027-detail.tsx bandOf`). 등급을 자르는 곳을 새로 만들지 않는다.
- **한 해 점수와 열두 달 평균이 다르다**: 한 해 점수는 연운, 달 점수는 월운 65% + 그해 35% 라 평균이 안 맞는다 (예: 47 ↔ 약 54). 새해 운세 열두 달 그림 밑에 설명 한 줄을 넣었다 (2026-12-24). 총점 평균은 52.3 인데 화면은 아직 "50점이 보통" 이라고 한다.
- **풀이끼리·편끼리 말이 엇갈린다 — 한 편 안쪽은 고침 (2026-12-24, 2.14.0)**. 뿌리는 지시문의 예시 문장이었다: AI 가 근거 예시("물 기운은 하나도 없어서")·장면 예시("새 팀에 들어간 첫 달")·해볼 것 예시("10분 묵혔다가")를 그대로 베껴 열한 편에 되풀이했다. 예시를 바꾸고 [앞뒤 맞추기] 규칙을 넣었다 (`voice.ts`). 나이·남은 날 수·지금 10년을 부르는 말·평생 가장 좋은 때를 재료로 넘긴다 (`prompt.ts`). 가장 낮은 해가 보통 등급이면 "조심할 해" 라고 부르지 않는다 (`flow.ts flowPromptBlock`). **지시문에 예시를 넣을 때는 그 문장이 결과물에 그대로 나온다고 생각하고 쓴다.**
  **풀이끼리 재탕·엇갈림도 구조로 막았다 (2026-12-24 밤, 2.15.0)**: ① 풀이마다 재료를 가른다 — 연애운은 연애의 해·달만, 직업운은 일·돈만, 종합은 전체만 받는다 (`flow.ts flowPromptBlock` 의 lens). 같은 사실을 여러 풀이가 말할 수 없게 재료 자체를 나눴다. ② 모든 풀이와 새해 운세가 같은 "줄기" 를 받는다 (`canon.ts` — 성격·오행·돈 구조·인연 자리·해의 등급, 전부 계산값). **새 풀이를 만들면 lens 와 줄기부터 붙인다.** 서로의 글을 읽히는 방식은 쓰지 않는다 (구매 순서에 따라 글이 달라지고 공용 캐시가 깨진다 — agy 회의).
  남은 것: 새해 운세의 쉬어 가는 달에 "독립 시도에 힘이 붙어요" 같은 재료 문장이 그대로 나온다. 큰 달의 덧붙임(deep)이 앞 문장을 되풀이할 때가 있다.
- ~~**근거가 거의 다 한 가지**~~ — **줄임 (2026-12-24)**. 같은 생일에서 "하나도 없어서" 근거가 종합 6편 → 2편. 없는 기운 하나를 근거로 드는 편은 풀이 전체에서 둘까지로 정했다.
- **연애운의 지금 상황** (2026-12-24): 입력에서 솔로·썸·연애 중을 고를 수 있다 (`features/love-status.ts`). 상황은 어느 질문에 먼저 답할지만 정한다 — 무엇을 말하지 말라고 막지 않는다 (사용자 결정). DB 칸 없이 풀이 키 끝에 `:s{값}` 으로 붙는다.
- ~~**머지 전**: 문의 메일 받는 설정~~ — **해결 (2026-12-24)**. `help@drinkplace.kr` 로 온 메일은 ImprovMX 가 운영자 메일함으로 넘긴다 (가비아 DNS 의 MX, 코드 없음).
- 사용자 역할 비평을 두 번 받았다 (28세 여성·44세 남성). 원문과 1차 → 2차 비교는 검토 페이지에, 다시 돌리는 법은 인계 메모에 있다.
- **분량** (2026-12-24 밤): 인기 서비스 조사(`review-kit/saju-market.md`)에서 유료 편 하한이 300~500자였다. 연애·직업·궁합도 종합과 같은 4문단(더 들여다보기)으로 편당 440~480자, 결론 첫 문장은 판정. 원가: 종합 약 155원, 연애·직업·궁합 각 약 100원, 새해 운세 약 230원 (토큰 한도 16,000 — 10,000 에서는 글이 끊겼다).
- ~~**직업**: 시기 표의 "승진·이직" 표시가 대운의 84% 에 붙어 구분하는 힘이 없다~~ — 표시는 10년 평균 점수가 높은 칸 둘에만 붙인다 (2026-12-24 밤). "직장 vs 사업" 편은 첫 문장에 판정을 말하게 했다 (2026-12-24).
- **사지 않은 사람의 원가**: 두 단계로 써도 종합 맛보기가 약 97원이다 (지시문을 읽는 값이 바닥에 깔린다). 본 사람 열 명 중 한 명이 사야 본전이다.

---

## 빌드 플랜 진행 현황

> **다음 단계 플랜: `SAJU_PLAN_V2.md`** (2026-09-16 — 크레딧·초대 링크·표준시 보정·검증). 리서치 근거: `docs/saju-product-research.md`

자세한 내용: `SAJU_BUILD_PLAN.md`

```
M0 (완료) — 코어 락다운
  ✅ M0.1 seyun KST 수정
  ✅ M0.2 advanced.ts 단위 테스트 44케이스
  ✅ M0.3 골든 테스트 43케이스 (+18 추가)
  ✅ M0.4 @deprecated 레거시 정리

M1 (완료) — 무료 출시
  ✅ 무료 차트 일일 캡 (Upstash Redis, 3회/일, 어드민 면제)
  ✅ 일주(日柱) 기반 핵심 카드 개인화 — buildCoreDesc() (일지+신강약+격국 합성)
  ✅ OG 공유 이미지 — @vercel/og edge runtime, 로컬 폰트 (일주 표시)
  ✅ URL 직접진입/새로고침/히스토리 클릭 플리커 3건 수정
  ✅ LLM 응답 파싱 robustness — JSON 배열 regex 추출 (502 방지)
  [ ] 통변 모순/몰개성 차단 + 블라인드 QA
  [ ] 오늘의 운세 개인화 (대운+세운 프롬프트 강화)
  [ ] 궁합 엔진 (두 FourPillars 합충+오행보완+십신역학)
  [ ] 도메인 렌즈 분기 (love/career/today buildFactSheet 분기)

M2 (출시 후) — 트래픽 기반 확장
  방합·암합·12신살·월운일운·용신확장·SchoolProfile UI 등
```
