---
paths:
  - "src/lib/{score,constants,camp-board,data,stories,duplicates,headline,actor-name,paragraphs}.ts"
  - "src/lib/story-*.ts"
  - "src/types/index.ts"
  - "src/components/{issue,event,story,camp,big-story,politics,category,radar}*.tsx"
  - "src/app/{politics,issues,stories,politicians,now,big,about}/**"
  - "src/app/api/{issues,stories,events,scores,now}/**"
  - "src/app/page.tsx"
---

# 정치 기록 규칙

절대 안 하는 것은 `CLAUDE.md` 에 있다. 기계 검사가 붙은 제약(M-번호)은 `.harness/constraints.md`.

## 카테고리 — 정본은 `src/lib/constants.ts` `CATEGORIES`

- **점수 6**: `criminal_conviction`(`criminal_stage` 필수) · `civil_judgment` · `ethics_violation` · `factcheck_false`(IFCN 인증 매체의 false 만) · `self_admission` · `official_misconduct`
- **기록만 6**: `controversial_statement` · `policy_record` · `attendance_record` · `media_coverage` · `politician_sns` · `social_controversy`
- **입법 5 (점수 없음)**: `bill_proposed` → `bill_committee` → `bill_plenary` → `bill_promulgated` → `bill_enforced`
- 기사 주제가 다른데 과거 전과를 언급만 했으면 `criminal_conviction` 이 아니라 `media_coverage` 다.
- 카테고리를 바꾸면 DB CHECK 제약과 크롤러 `config.py` `ALL_CATEGORIES` 도 같이 바꾼다.

## 점수가 두 가지다 — 섞지 않는다

1. **첫 화면 "진영별 처분 비율"** — `camp-board.ts`, DB 뷰 `board_cases`. 사건(사람 × 혐의) 하나를 지금 도달한 단계 하나로 센다. 보도량·시간 감쇠를 쓰지 않는다. 무죄·불기소·탄핵 기각은 빠진다.
2. **이슈·사건 점수** — `score.ts`. 목록 정렬과 상세에 쓴다.

```
base  = 보도량×0.40 + 공식 처리 단계×0.35 + 지속일수×0.25
화면  = min(base × 출처 독립성(0.7/1.0/1.3) × 직책(0.5~1.2) × 시간 감쇠(뷰마다 다름) × 100, 100)
저장  = 같은 식에서 시간 감쇠만 뺀 값 (크롤러)
```

- 형사 단계: 수사 0 · 기소유예 1.5 · 기소 2 · 1심 4 · 2심 6 · 확정 10 · 사면 10(유지) · 무죄·혐의없음·각하 0
- 출처 독립성은 **서로 다른 언론사 수**다(계열 매체는 한 곳). 점수 배수를 매체의 진영으로 재지 않는다 — 매체의 정치색은 우리가 정할 일이 아니다.
- 저장값에는 시간 감쇠를 넣지 않는다. 화면에서만 곱한다.
- 식이나 상수를 고치면 크롤러 `scorer.py`·`config.py` 도 같이 고친다 (M-01, `score-parity`).
- 진영을 셀 때 blue 와 red 를 각각 비교한다. 나머지를 `else` 로 한쪽에 얹지 않는다 (M-02).

## 출처 신뢰도

| Tier | 출처 | 점수 |
|---|---|---|
| 1 | 국회 API, 법원, 선관위, 법제처, 감사원 | 바로 반영 |
| 2 | 팩트체크 | 바로 반영 |
| 3 | 뉴스 | 교차검증(`verified`) 뒤에만 |
| 4 | 보조 참고 | 절대 반영 안 함 |

뉴스를 `verified` 로 올릴지는 크롤러 `trust_gate.py` 가 정한다(점수 배수와 다른 일이고, 여기서는 매체 진영을 본다). 신호: 자기 진영 매체가 자기 진영을 비판 + 여러 매체 · 좌·중·우 고른 보도 · 본인 공식 시인 · 공식 기관 처분 · 여러 매체 + 물증.
팩트체크는 인증된 국내 매체가 없어 수집을 멈췄다. 인증 안 된 매체로 채우지 않는다.

## 사안(Storyline) — 자세한 것은 `docs/storylines.md`

- 사람이 손대는 곳이 없다. 발견·장 구분·등급은 규칙으로 정하고, 문장만 AI 가 쓴다.
- 등급 규칙이 크롤러 `storyline_shape.event_grade` 와 `lib/story-format.ts` `deriveGrade` 양쪽에 있다. **한쪽만 고치면 화면과 DB 가 다른 말을 한다.** 테스트 표도 양쪽을 같이 고친다.
- AI 에 날짜를 넘기지 않는다. 입력에 근거 없는 날짜가 나오면 원고 전체를 버린다.

## 화면 표기

- 카드에서 이름이 두 번 나오면 이름이 아니라 요약 앞머리를 뗀다(`actor-name.ts`). 통으로 온 요약은 `paragraphs.ts`, 제목과 겹치는 보조 요약은 `headline.ts` 로 다룬다.
- 요약은 가장 중요한 사실이 첫 문장에 온다.
