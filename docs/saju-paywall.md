# 사주 유료·무료 구조

2026-12-24 사용자 결정: "코드가 무료로 짜여 있으면 무료, 유료로 짜여 있으면 유료."
환경변수 스위치(`NEXT_PUBLIC_SAJU_PAYWALL`·`SAJU_FREE_MODE`·`NEXT_PUBLIC_SAJU_PRICE_AB`·`NEXT_PUBLIC_REPORT2027_DOOR`),
주소 덧붙임(`?paywall=`·`?price=`), 가짜 결제 문, 포트원 테스트 결제, 가격 A/B 는 없앴다.
무엇을 잠그고 얼마에 파는지는 `src/lib/saju/paywall/catalog.ts` 한 파일이 정한다.

## 층
| 층 | 무엇 | 조건 |
|---|---|---|
| 무료 | 계산 화면 — 여덟 글자, 일주 카드, 인생 주가, 탭 여섯 개, 궁합 점수, 공유 카드 | 로그인 없음 |
| 무료 | 오늘의 사주 (AI) | 로그인, 하루 상한 |
| 맛보기 + 유료 | 2027 새해 운세 · 종합 풀이 · 연애·직업·궁합 묶음 | 각 1,000원, 기한 없음, 생일 하나(리포트 하나) 기준 |

맛보기: 종합 3편(총평·기질·오행), 연애 1편(민낯), 직업 1편(직업), 궁합 1편(케미). 2027 새해 운세는 열두 달 그래프가 무료.

## 지금 실제로 파는 것 (2026-12-24 유료 전환)
셋 다 판다. `SOLD_READINGS = ['full','love','career','compat']`.

- **2027 새해 운세** — 로그인 없이. 주문 `api/pay/payapp/order` → 통보 `api/pay/payapp/feedback` → `saju_purchases` → `api/saju/2027-report` 가 주문 번호와 생일로 결제를 확인한 뒤에만 풀이를 만든다.
- **종합 풀이 · 연애·직업·궁합 묶음** — 계정에 붙는다 (풀이 자체가 로그인해야 나온다).
  - 주문: 같은 `order` 라우트에 `product: 'full' | 'trio'`, 로그인 필수, `user_id` + `subject_hash`(생일 해시) 저장. 결제 뒤에는 보던 화면(`back`)으로 돌아온다.
  - 여는 기준 (`lib/saju/paywall/entitle.ts` `readingOpenFor`, 궁합은 아래 "초대 링크" 항목이 하나 더 있다): ① 그 계정이 **그 생일로** 그 상품을 샀다 (환불되면 다시 잠긴다) ② 유료 전환(`PAID_SINCE`) 전에 그 계정이 그 생일로 그 풀이를 이미 받아 뒀다 (사용자 결정: "이미 받아 둔 건 계속 열어 둬"). 궁합은 '나' 쪽 생일로 보고, ②는 같은 상대와 본 것만.
  - 잠그는 곳: 서버가 응답을 내보내기 직전에 잠긴 편의 본문을 뺀다 (`veilSections` — 라벨·제목과 `locked: true` 만 남는다).
    `api/saju/reading`(새로 받기·peek) · `api/saju/compat` · 초대 수락 · `api/saju/readings/[id]`(저장된 풀이) · `reading-public.ts`(공유 화면·카드·PDF — 여기는 잠긴 편을 아예 뺀다).
  - 화면 (`saju-paywall.tsx` `GatedSections`): 서버가 붙인 `locked` 만 보고 잠긴 줄을 그린다. 결제 → 이 탭에서 페이앱 결제창 → 돌아오면 `?order=` 를 보고 `api/pay/payapp/status` 를 4초마다 물어, 확인되면 풀이를 다시 받는다.
- 오늘의 사주는 팔지 않는다 (늘 무료).

알아 둘 것
- **두 단계로 쓴다** (`lib/saju/paywall/two-stage.ts`, 2026-12-24). 사지 않은 사람에게는 무료 편 본문 + 나머지 편의 제목만 쓰고(맛보기), 결제가 확인된 뒤 다시 받을 때 나머지 본문을 이어 쓴다. 먼저 보여 준 제목은 바꾸지 않는다. system 프롬프트는 그대로라 캐시가 맞는다 — 지시는 user 메시지 끝에 붙인다.
  - 저장분·캐시에는 본문이 빈 편이 있을 수 있다. 빈 편은 산 사람에게도 잠긴 줄로 보이고(`veilSections`), 다시 받으면(`api/saju/reading`·`compat`) 서버가 이어 쓴다.
  - 결제하고 창을 닫은 사람이 또 결제하지 않게, 주문 라우트는 같은 생일로 이미 산 상품이면 `{ already: true }` 를 돌려주고 화면은 결제창 없이 풀이를 다시 받는다.
  - 초대 수락은 두 사람 중 한 명에게라도 전부 열릴 궁합이면 전체를 쓴다.
  - 실측(같은 생일, 환율 1,450원): 종합 175원 → 맛보기 97원 + 나머지 79원 / 연애 99 → 44 + 30 / 직업 60 → 46 + 35 / 궁합 58 → 37 + 35. 다시 재려면 `npx tsx scripts/review-gen.ts <폴더> --two-stage`.
- 계정당 하루 새 풀이 상한은 3편 (`SAJU_FREE_DAILY_LIMIT`, 20 에서 낮춤). 산 풀이는 세지 않고 월 상한에도 막히지 않는다.
- `PAID_SINCE` 는 코드에 적힌 시각이다. 머지가 그보다 늦어지면 그 사이에 받은 풀이가 잠기니 머지 시각에 맞춰 고친다.
- 초대 링크 궁합은 **계정마다 첫 한 번만** 풀이 전체가 무료다 (2026-12-24 사용자 결정, 보낸 사람·받은 사람 각자 1회). 저장할 때 `partner.invite` 에 토큰을 남기고, 가장 먼저 저장된 초대 궁합 한 건과 두 사람이 같으면 연다. 그다음부터는 첫 편까지.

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
