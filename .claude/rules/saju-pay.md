---
paths:
  - "src/lib/saju/paywall/**"
  - "src/lib/saju/{credits,spend,pipeline,cache,generating,compat-server,invite-server,reading-public,report2027-server}.ts"
  - "src/app/api/pay/**"
  - "src/app/api/saju/**"
  - "src/components/saju-{paywall,page,compat-page,2027-report,2027-report-page}.tsx"
  - "src/lib/admin/**"
---

# 사주 유료·횟수 규칙

진짜 돈이 오가는 길이다. 결정의 배경은 `docs/saju-paywall.md`.

## 지금 규칙

| 무엇 | 규칙 | 어디 |
|---|---|---|
| 상품 | 넷, 각 1,000원: 2027 새해 운세(`report2027`) · 종합(`full`) · 연애·직업 묶음(`duo`) · 궁합(`compat`). 오늘의 사주는 팔지 않는다 | `paywall/catalog.ts` 한 파일 |
| 같은 사람 | 연·월·일·**시진**·성별. 분·경도는 보지 않는다. 사람을 가르는 값은 여기서만 만든다 | `paywall/subject.ts` |
| 주문 | **새해 운세는 로그인 없이 산다.** 나머지 셋은 로그인한 계정에 붙는다(미리보기부터 계정에 묶여 있다). 로그인한 사람이 같은 생일로 이미 샀으면 결제창을 열지 않는다 | `api/pay/payapp/order` |
| 산 새해 운세 | 풀이마다 주소가 있고(`/saju/2027/my?k=`) 그 주소만 있으면 어디서든 열린다. 열쇠는 주문 번호(무작위 128비트)다. 계정에는 산 뒤에 붙인다. 글은 결제 통보를 받은 서버가 쓴다. 쓸 재료(생일)는 `app_kv` 에 맡았다가 다 쓰면 지운다. 산 글을 여는 길은 이 화면 하나다 | `my-report.ts`, `my-report-server.ts`, `my-orders.ts`(이 기기 목록) |
| 받아 둔 풀이 | 유료 전환(`PAID_SINCE`) 전에 받은 **그 글만** 바로 뜬다. "새 풀이 받아 보기"(`fresh`)는 손님과 같이 잠긴다 | `entitle.ts` `legacyReadingFor`·`isLegacyRow` |
| 저장된 글 | 지시문 버전만 다른 내 저장분이 있으면 그 줄로 이어 간다. 산 글은 바뀌지 않는다. 궁합은 점수가 같을 때만 | `entitle.ts` `savedKeyFor`, `compat-server.ts` `pickSeenCompat` |
| 산 사람의 덜 쓰인 편 | 잠금이 아니라 `pending`("쓰는 중"). 이어 쓰기는 한 함수에서, 한 번만 | `paywall/continue.ts`, `catalog.veilSections` |
| 하루 미리보기 | 받은 편 3(풀이가 나온 뒤 +1), 시도 6(쓰기 전 +1). 오늘의 사주는 따로 센다. 산 풀이는 세지 않는다. 상한 화면에는 결제 버튼을 둔다(막다른 길을 만들지 않는다) | `credits.ts`, `LimitOffer` |
| 로그인 없는 오늘의 사주 | 기기(쿠키)마다 하루 한 번, 남용 막이로 IP 5번·서비스 전체 50번. 세지 못하면 닫는다. 계정에 저장하지 않고 그 탭에만 남긴다. 쓰는 중이면 409 | `anon-today.ts` |
| 초대 궁합 무료 | 계정마다 첫 한 번. 0원 주문(`provider = invite`, `product = compat_invite`)으로 남긴다 | `entitle.ts` `recordInviteFree` |
| 운영자 | 손님과 같은 잠금 화면 + "운영자 계정으로 열기" 버튼(0원 주문 `provider = admin`). 저절로 열리지 않는다. 결제 버튼은 진짜 결제다. **새해 운세만 다르다**: 주문을 남기지 않고 같은 생일·상황의 글을 30일 동안 다시 쓴다. 하루 횟수와 월 상한은 면제 | `api/pay/admin-open`, 새해 운세는 `api/saju/2027-report` |
| 월 상한 | 호출 수 기본 800. 달러 한도는 두지 않는다(수집기 지출이 사주를 막은 적이 있다). **돈 낸 풀이는 막지 않는다**(`paid: true`). DB 가 세지 못하면 통과시킨다 | `spend.ts` |

## 풀이를 여는 라우트의 순서

`savedKeyFor` → `readingOpenFor` → (받아 둔 글이면 바로) → 쓰기 → `continueIfOwned` → `veilSections`

- 잠그는 곳은 서버다. 잠긴 편의 본문은 응답에 넣지 않는다. 화면은 `locked` 만 보고 그린다.
- 처리 순서와 한도 규칙은 `pipeline.ts` 하나에 둔다. 라우트는 입력과 응답 모양만 갖는다.
- 두 단계로 쓴다(`two-stage.ts`): 사지 않은 사람에게는 무료 편과 제목만, 결제 뒤 나머지 본문. 먼저 보여 준 제목은 바꾸지 않는다.
- 끊김 대비(`generating.ts`, 화면의 `peek`)에 **새 분기를 더 얹지 않는다.** 이미 화면과 서버에 흩어져 있다. 손댄다면 "쓰기 시작 → 상태 묻기" 한 길로 합친다.

## 상품을 더할 때

주문 번호 모양은 `paywall/pay-wait.ts` 의 `ORDER_RE` 하나다(통보·확인 라우트·화면이 같이 쓴다). `order`·`admin-open` 의 enum 도 같이 고친다.

## 결제하고 돌아온 화면

기다리는 규칙과 안내는 `paywall/pay-wait.ts` 의 `waitForOrder` 하나다. 끝나지 않은 까닭마다 안내가 있어야 하고, 말없이 잠금 화면으로 돌아가지 않는다. 로그인이 풀렸거나 늦어진 주문은 주소의 주문 번호를 남긴다. 새해 운세만 산 풀이 화면(`saju-2027-my-page.tsx`)에서 기다린다. 이 주소에는 열쇠가 있어 GA·Clarity 를 띄우지 않는다(`isPrivatePath`) — 이 화면으로는 늘 새로 열어서 들어간다(`Link` 를 쓰지 않는다).

## 셀 때

- 결제 건수와 매출에서 `provider in ('admin', 'invite')` 를 뺀다.
- 사업자등록은 실결제 50건에서 한다. 이때 운영자와 지인 결제도 빼고, 지인은 사용자가 이름을 보고 가른다.
- 화면에 환불 조건과 사업자 정보를 보여 준다.

## 고친 뒤

`npx vitest run src/lib/saju` 와 타입 검사. 결제 흐름은 로컬에서 끝까지 시험할 수 없다(로컬이 운영 DB 를 본다). 못 해 본 것은 못 했다고 적는다.
