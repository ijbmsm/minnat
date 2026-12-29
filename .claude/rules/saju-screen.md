---
paths:
  - "src/components/saju-*.tsx"
  - "src/components/intl-saju/**"
  - "src/app/saju/**"
  - "src/app/lab/saju/**"
---

# 사주 화면 규칙

디자인과 글 형식은 스킬 `saju-hanji` 를 먼저 읽는다. 색·글자·부품의 정본은 `docs/saju-hanji-spec.md`.

- **계산을 화면에서 다시 짜지 않는다.** `chart.ts`·`compat.ts`·`flow.ts` 의 함수를 부른다. 좋다/조심 문구와 색은 `verdict.ts`, 등급은 `flow.toneOf` 에서만 온다. 달력 칸과 범례는 `toneFill` 하나로 칠한다.
- 본문은 `splitReadingBody(body, { shape })` 로 읽는다. `shape` 가 없으면 예전 저장분이다.
- 잠긴 줄은 서버가 붙인 `locked` 만 보고 그린다. `pending` 은 "쓰는 중"이지 잠금이 아니다.
- 풀이 끝에 권하는 칸은 하나, 나머지는 글자 링크 한 줄이다(`EndLinks`).
- `saju-page.tsx` 는 3,500줄이 넘고 입력·종합·오늘·연애·직업 화면이 다 들어 있다. 한 곳을 고치면 다른 화면이 깨지기 쉽다. **`npx tsc --noEmit` 을 돌리고 화면을 띄워 본다** — 테스트는 화면 소스를 컴파일하지 않는다.
- 화면을 찍을 때 쓰기 요청을 막는다(로컬이 운영 DB 를 본다).
