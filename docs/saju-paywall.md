# 사주 단품 결제 (준비 중)

2026-12-22. 결제 계약 전에 결제 흐름과 기록을 먼저 깔아 둔다. 사람들이 가격 때문에 안 사는지,
미리보기 품질·믿음 때문에 안 사는지를 숫자로 가르는 게 목적이다.

## 켜고 끄기

| 환경변수 | 값 | 뜻 |
|---|---|---|
| `NEXT_PUBLIC_SAJU_PAYWALL` | `off`(기본) | 지금처럼 전부 무료. 잠금 없음 |
| | `fake` | 앞부분만 무료, 나머지 잠금. 결제 버튼을 누르면 "아직 결제를 받지 않아요" 라고 말하고 무료로 연다 |
| | `test` | 포트원 테스트 결제창. `NEXT_PUBLIC_PORTONE_STORE_ID`·`NEXT_PUBLIC_PORTONE_CHANNEL_KEY` 없으면 fake 와 같다 |
| | `live` | 아직 막혀 있다(fake 로 내려감). 서버 금액 검증·웹훅·`saju_purchases` 저장을 붙인 뒤 연다 |
| `NEXT_PUBLIC_SAJU_PRICE_AB` | `1` | 개별 운세 990원을 방문자 절반에게 보여 준다. 사주 방문 하루 100명 넘으면 켠다 |
| `NEXT_PUBLIC_BIZ_*` | | 상호·대표자·사업자등록번호·통신판매업·주소·문의. 비면 "준비 중" |

점검: 아무 사주 주소에 `?paywall=fake` 를 붙이면 그 탭에서만 켜진다(`?paywall=off` 로 끔).
`?price=low` 는 990원 쪽을 본다. 이렇게 본 기록은 `forced=true` 로 남고 깔때기 표에서 빠진다.

## 상품 (src/lib/saju/paywall/catalog.ts)

고민 질문 990원 · 연애·직업·궁합·2027 신년운세 1,900원 · 종합 풀이 2,900원. 묶음·크레딧 없음.
무료 미리보기: 종합 3편(총평·기질·오행), 연애 1편(민낯), 직업 1편(직업), 궁합 1편(케미).
오늘의 사주·만세력·오행·대운 표는 늘 무료.
공유 링크(/saju/view/[id] 등 출생 정보 없이 열리는 풀이)는 잠긴 부분까지 전부 무료다 — 사용자 결정(2026-12-22). `GatedSections` 의 `enabled={!!birth}` 가 이걸 지킨다. 새 공유 화면을 만들면 잠금을 끄거나 `enabled={false}` 로 둔다. 신년운세는 종합 풀이 안의 올해·내년 2편을 연다.
고민 질문은 상품표만 있고 입구는 아직 없다(고민 답을 따로 떼는 풀이가 없어서).

## 기록 (site_events)

`saju_lock_view` → `saju_unlock_click` → `saju_checkout_view` → `saju_pay_click` → `saju_pay_success`/`saju_pay_fail`,
결제 화면을 그냥 닫으면 `saju_checkout_exit`, 이어서 한 번만 묻는 `saju_exit_reason`(price·trust·enough·later).
props: product, price, variant(base|ab_low), mode.

깔때기: `select * from saju_paywall_funnel order by day_kst desc;` (supabase/058-saju-paywall.sql)

읽는 법: 잠금을 본 사람 대비 열기를 누른 비율이 낮으면 미리보기가 약하다. 결제 화면까지 왔는데
결제 버튼을 안 누르면 가격이나 믿음 문제다 — `why_price` 와 `why_trust` 로 가른다.
