---
paths:
  - "src/lib/saju/{prompt,voice,writing-standard,reading-body,canon,evidence,flow,verdict,copy-rules,plain-flow,plain-terms,roast,hooks,llm,json-repair,sections,compat-names,compat-plain,report2027-prompt,report2027-server,report2027-detail,threads-post}.ts"
  - "src/lib/saju/features/**"
  - "src/lib/saju/humanize/**"
  - "src/app/api/cron/threads/**"
  - "scripts/{review-gen,saju-qa,report2027-qa,threads-check}.ts"
---

# 사주 글·AI 지시문 규칙

말투·용어·분량의 정본은 `docs/saju-style.md`, 칸 길이와 모양의 정본은 `writing-standard.ts`.
새 풀이를 만드는 순서는 `docs/saju-feature-design.md` §5.

## 새 풀이·새 편을 만들 때 붙이는 곳

| 무엇 | 어디 | 규칙 |
|---|---|---|
| 재료 가르기 | `flow.ts` `flowPromptBlock`(lens)·`yearAheadPromptBlock` | 종합 = 사람·10년·해(달 재료를 안 넘긴다). 새해 운세 = 그해의 달·날. 연애·직업 = 그 분야의 해·달만 |
| 줄기 | `canon.ts` | 모든 풀이가 같은 계산값 몇 줄을 받는다. 그래야 풀이끼리 말이 안 갈린다 |
| 근거 | `evidence.ts` | 편마다 근거 한두 개를 계산으로 나눠 준다. 한 사실은 풀이 하나에 두 번까지. 새 편은 `EVIDENCE_WANT` 에 주제를 적는다. 궁합에는 배정하지 않는다 |
| 편의 모양 | `writing-standard.ts` `SectionShape`, `reading-body.ts` | 결론 · 더 들여다보기 · 근거(`lmr`). 해볼 것은 편에 넣지 않고 풀이 끝 한 편에 세 가지(`todos`), 종합은 처방 편 |
| 판정 | `verdict.ts` | 좋다/조심 문구를 지시문에서 따로 만들지 않는다 |

- 서로의 글을 읽히는 방식은 쓰지 않는다. 산 순서에 따라 글이 달라지고 공용 캐시가 깨진다.
- 종합의 올해·내년은 "한 해" 한 편이다. 11·12월에는 다음 해를 다룬다 — 연말에 산 사람의 "올해"가 남은 며칠이 되지 않게.
- 결론 첫 문장은 판정이다. "직장 vs 사업"도 판정부터 말한다.
- 없는 기운 하나를 근거로 드는 편은 풀이 전체에서 둘까지다.
- 오늘의 사주 글은 화면 카드와 같은 점수·에너지·좋은 시간대를 받아 쓴다(`prompt.ts` `todayScoreLine`).

## 지시문을 쓸 때

- **예시 문장은 결과물에 그대로 나온다고 생각하고 쓴다.** 같은 말이 여러 편에 되풀이되면 규칙을 더하기 전에 예시부터 본다. 맺음말의 본보기는 일부러 주지 않는다.
- 고르는 입력(연애의 지금 상황)은 무엇을 먼저 답할지만 정한다. 무엇을 말하지 말라고 막지 않는다. 솔로·썸·연애 중·결혼했어요는 연애운과 새해 운세가 같은 값을 받고, 풀이 키 끝에 `:s{값}` 으로 붙는다(DB 칸 없음). 종합은 받지 않는다.
- system 프롬프트에 사용자별 값을 넣지 않는다. 캐시가 깨진다. 사용자 값은 user 메시지로 보낸다.
- 궁합 글의 A 는 늘 원국 순서상 앞사람이다. 화면이 이름으로 바꾼다(`compat-names.ts`). 십신의 방향(누가 누구에게)을 적어 준다.
- 새해 운세에서 다음 달을 말한 조언은 지우지 말고 달 숫자만 "그 뒤"로 바꾼다(`deferWithoutMonth`).
- 분량: 유료 편은 440~480자쯤이다.

## 바꾼 뒤 반드시

1. `FACTSHEET_VERSION`(원국 풀이) · `COMPAT_FEATURE.promptVersion`(궁합) · `REPORT_PROMPT_VERSION`(새해 운세) 중 닿는 것을 올린다. `voice.ts`·`writing-standard.ts` 는 셋 다다.
2. `npx tsx scripts/review-gen.ts <폴더>` 로 같은 생일을 다시 뽑아 견준다. **AI 를 실제로 불러 돈이 든다.**
3. `[saju fit]` 로그에서 "기본 문장"으로 바뀐 비율을 본다. 지시문과 검사가 어긋나면 오류 없이 고정 문장이 나간다.

사용자 역할을 흉내 낸 비평은 다시 하지 않는다(사용자 결정). 확인은 캡처와 숫자로 한다.
모델을 바꿀 때도 2·3 을 한다. 지시문과 문장 검사가 지금 모델의 버릇에 맞춰져 있다.

## AI 응답 다루기

- 모델은 `llm.ts` 한 곳에서 정한다. 거절하면 예비 모델로 한 번 다시 부른다. 풀이 문장이 곧 상품이라 Haiku 로 내리지 않는다.
- 모델은 JSON 문자열 안에 날 줄바꿈을 넣는다. `json-repair.ts` 를 거친다. 타입 검사와 빌드로는 안 잡힌다 — 실제로 한 번 불러 본다.
- 새해 운세의 토큰 한도(`REPORT_MAX_TOKENS`)를 낮추지 않는다. 한도에서 잘려 결제한 풀이의 JSON 이 깨진 적이 있다. 깨지면 한 번 더 쓴다.

## 스레드 자동 게시

`threads-post.ts` + `api/cron/threads`. 하루 두 칸(12:30 · 20:00 KST, 낮 칸은 글이 있는 날만), AI 없이 정해 둔 글이다. 운영 환경변수 `THREADS_POSTING=on` 일 때만 올린다.
점검(올리지 않는다): `npx tsx --env-file=.env.local scripts/threads-check.ts --api`
