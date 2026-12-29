---
paths:
  - "src/lib/saju/{engine,server,seolgi-loader,eot,kst-offset,constants,sipshin,advanced,chart,chart-traits,time,factsheet,compat,compat-server,lunar,flow,verdict,interpret,ilju,best-month,important-day,public-api,public-chart,report2027,report2027-percentile}.ts"
  - "src/lib/saju/intl/**"
  - "src/app/api/v1/**"
  - "scripts/verify-*.ts"
  - "scripts/{report2027-percentile,xcheck-lunar-js}.ts"
---

# 사주 계산 규칙

모든 사주 기능은 입구와 출구만 다르고 **엔진은 하나**다.
`calcSajuServer()`(server.ts) → `analyzeChart()`(chart.ts) → `buildFactSheet()`(factsheet.ts), 궁합은 `analyzeCompat()`(compat.ts).
화면(원국·오행·신살·세운·궁합 탭)도 같은 함수를 부른다. 화면 전용으로 다시 짜면 화면과 AI 의 말이 갈린다 — 예전에 신살과 궁합이 그랬다.

## 가져다 쓰지 않는 것

`pillars.ts`·`solar.ts`·`index.ts`(`buildSajuResult`, `@/lib/saju`)는 균시차·표준시 보정이 없는 옛 계산이다. 새 코드에서 import 하지 않는다. `interpret.getCompat()` 도 옛 것이다.

## 한 곳에서만 정하는 것

| 무엇 | 어디 |
|---|---|
| 지지의 십신 (본기 기준) | `sipshin.getBranchSipshin`. 겉 음양으로 따로 계산하면 자·오·사·해에서 정·편이 뒤집힌다 |
| 등급 자르기 (78 · 62 · 42) | `flow.toneOf` |
| 좋다/보통/조심 문구·색·비율 | `verdict.ts` (`toneFill`, `roundShares` 는 합 100) |
| "지금"(올해·오늘) | `time.ts` — 전부 KST. 서버 UTC 와 섞지 않는다 |
| 표준시·서머타임 이력 | `kst-offset.ts` |
| 학파 값 (신강 0.58 · 신약 0.42 · 종격 0.70 · 午未합 토 · 반합 loose · 대운 round) | `advanced.ts` `DEFAULT_SCHOOL` |

- 합·충은 판정이 아니라 이유 한 줄이다.
- 등급 말(좋음·보통·조심)과 순위 말(가장 높은·가장 낮은)을 섞지 않는다. "조심할 달"은 조심 등급인 달 전부다. 가장 낮은 해가 보통 등급이면 "조심할 해"라 부르지 않는다.

## 네 기둥

- **연·월주**는 절기 순간(UTC)끼리 비교한다. 출생지 보정을 하지 않는다.
- **일·시주**는 출생지 시각으로 본다. 기본은 경도만 보정한 `local_mean`(포스텔러·갑술만세력과 같다). 균시차까지 넣는 `true_solar` 는 선택이다.
- **일주** `gz = (JDN + 49) % 60`. 49 를 바꾸면 일주와 시주가 전부 틀어진다. 두 기준점을 반드시 같이 확인한다: `1999-04-04 = 丙戌(22)`, `2024-01-01 = 甲子(0)`.
- **월간** `(TIGER[연간%5] + 인월부터의 순서) % 10`, TIGER = 2·4·6·8·0 (갑기→병 / 을경→무 / 병신→경 / 정임→임 / 무계→갑)
- **시간** `(RAT[일간%5] + 시지) % 10`, RAT = 0·2·4·6·8. 시지 = `floor((분 + 60) / 120) % 12` — 23시부터 자시다.
- **대운** 양년 남·음년 여는 순행(다음 절입까지), 반대는 역행(앞 절입까지). 일수 ÷ 3 을 반올림한 나이가 시작이다.
- **세운** `gz = (연도 - 4) mod 60`

## 세력과 용신

- 오행 세력 = 위치 × 왕상휴수사(1.4 / 1.2 / 1.0 / 0.8 / 0.6) × 통근(정기 1.5 · 중기 1.2 · 여기 1.1) × 사령 1.3. 지장간은 여기 0.3 · 중기 0.6 · 정기 1.2.
- 신강약 = (일간 오행 + 인성 오행) ÷ 전체.
- 용신은 억부법. 한 오행이 70% 이상이면 종격이라 억부를 쓰지 않고 그 오행이 용신이다. 신강은 식상·재·관 중 가장 낮은 것, 신약은 인성·비겁 중 가장 낮은 것, 중화는 없음.
- 격국은 건록·양인을 먼저 보고, 아니면 사령신이 드러났는지로 정한다.

## 점수

- 총운 = 바탕 + 총운 보정 + 세 분야 보정의 평균 (`flow.ts` `finalize`, 사용자 결정). 총점이 세 분야보다 낮게 나오던 것을 막는다.
- 점수에 닿는 것을 바꾸면 상위 % 표를 다시 만든다: `scripts/report2027-percentile.ts`.
- 한 해 점수는 연운, 달 점수는 월운 65% + 그해 35% 라 **열두 달 평균과 한 해 점수가 다른 것이 정상**이다.
- 시기 표의 "승진·이직" 표시는 10년 평균이 높은 칸 둘에만 붙인다.

## 입력과 버전

- `public/seolgi.json` 은 1880~2100년뿐이고 범위 밖이면 오류 없이 틀린 값이 나온다. API 입력에서 반드시 막는다(zod `min(1880).max(2100)`).
- 절기 경계 ±30분 출생은 `boundary_caution` 이 선다. 풀이에서 알려 준다.
- 풀이 재료가 달라지면 `FACTSHEET_VERSION` 과 궁합 `promptVersion`, 새해 운세 `REPORT_PROMPT_VERSION`, 공개 API 버전 중 닿는 것을 올린다. 캐시가 이 값으로 갈린다.

## 확인

`npx vitest run src/lib/saju`, 천문연구원 대조 `npm run verify:kasi:day` · `:seolgi` · `:lunar`, 다른 라이브러리와 대조 `npm run verify:xcheck`.
