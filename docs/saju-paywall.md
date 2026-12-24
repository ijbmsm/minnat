# 사주 유료·무료 구조

2026-12-24 사용자 결정: "코드가 무료로 짜여 있으면 무료, 유료로 짜여 있으면 유료."
환경변수 스위치(`NEXT_PUBLIC_SAJU_PAYWALL`·`SAJU_FREE_MODE`·`NEXT_PUBLIC_SAJU_PRICE_AB`·`NEXT_PUBLIC_REPORT2027_DOOR`),
주소 덧붙임(`?paywall=`·`?price=`), 가짜 결제 문, 포트원 테스트 결제, 가격 A/B 는 없앴다.
무엇을 잠그고 얼마에 파는지는 `src/lib/saju/paywall/catalog.ts` 한 파일이 정한다.

## 층
| 층 | 무엇 | 조건 |
|---|---|---|
| 무료 | 계산 화면 — 여덟 글자, 일주 카드, 인생 주가, 탭 여섯 개, 궁합 점수, 이름의 소리, 공유 카드 | 로그인 없음 |
| 무료 | 오늘의 사주 (AI) | 로그인, 하루 상한 |
| 맛보기 + 유료 | 2027 새해 운세 · 종합 풀이 · 연애·직업·궁합 묶음 | 각 1,000원, 기한 없음 |

맛보기: 종합 3편(총평·기질·오행), 연애 1편(민낯), 직업 1편(직업), 궁합 1편(케미). 2027 새해 운세는 열두 달 그래프가 무료.

## 지금 실제로 파는 것
- **2027 새해 운세** — 페이앱 실결제. 주문 `api/pay/payapp/order` → 통보 `api/pay/payapp/feedback` → `saju_purchases` → `api/saju/2027-report` 가 결제 확인 뒤에만 풀이를 만든다.
- **종합 풀이 · 묶음** — 상품표에는 있지만 아직 잠그지 않는다 (`SOLD_READINGS` 가 비어 있다). 잠긴 글을 서버에서 걸러 주는 일이 먼저다:
  풀이 API(`api/saju/reading`·`compat`)·저장된 풀이 다시 보기·공유 화면·PDF·공유 그림이 구매 기록으로 권한을 판정해 잠긴 편의 본문을 내려 주지 않아야 한다.
  그게 붙으면 `SOLD_READINGS` 에 넣는다 — 넣어서 머지하는 순간이 유료 전환이다.

## 지키는 것
- 결제한 풀이는 월 호출 상한에 막히지 않는다 (`reserveLLMCall(…, { paid: true })`).
- 크레딧 장부(충전·출석·초대 보상)는 쓰지 않는다. 코드는 설 이후 지운다.
- 결제 화면에는 환불 조건(풀이를 연 뒤에는 단순 변심 환불 불가, 안 나오거나 잘못 나오면 전액 환불)과 사업자 정보(`NEXT_PUBLIC_BIZ_*`, 비면 "준비 중")를 보여 준다.
- 사업자등록은 **실결제 50건**이 나오면 한다 (2026-12-24 사용자 결정: 돈이 들어오는 걸 확인하고 등록, 단가가 낮고 서비스가 간단해서 기준을 50건으로). 등록 시점은 무엇을 파는지와 상관없다 — 상품 셋은 서버 잠금이 붙는 대로 전부 판다 (2026-12-24 사용자 정정: "등록 뒤에 연다"고 한 적 없다).
- 페이앱: 카드 4% + 부가세, 건당 최소 1,000원. 가상계좌(건당 220원)는 꺼 둔다.

## 기록 (site_events)
`saju_lock_view` → `saju_unlock_click` → `saju_checkout_view` → `saju_pay_click` → `saju_pay_success`/`saju_pay_fail`,
결제 화면을 그냥 닫으면 `saju_checkout_exit`, 이어서 한 번만 묻는 `saju_exit_reason`(price·trust·enough·later). props: product, price.
깔때기: `select * from saju_paywall_funnel order by day_kst desc;` (supabase/058-saju-paywall.sql)
