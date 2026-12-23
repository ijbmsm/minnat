---
name: saju-hanji
description: 술자리 사주 화면(/saju, 종합 풀이·오늘·연애·직업·궁합·2027·공유 그림)을 만들거나 고치거나, 사주 화면에 나오는 글(고정 문구·AI 지시문)을 쓰거나 바꿀 때 먼저 읽는다. 디자인·글 형식·말투의 정본과 확인 방법.
---

# 사주 화면 — 한지 디자인과 글 기준

정본은 **종합 풀이 결과 화면**(`src/components/saju-page.tsx` `FullResultView`)이다. 다른 화면은 거기에 맞춘다.
새 값·새 칸·새 말투를 화면에서 만들지 않는다. 없는 게 필요하면 명세에 먼저 적고 부품을 만든다.

## 읽을 것 (필요한 것만)
| 할 일 | 읽을 곳 |
|---|---|
| 화면 모양 (색·글자·여백·부품·놓는 순서) | `docs/saju-hanji-spec.md` |
| 문장 (말투·용어·분량) | `docs/saju-style.md` §1~3, §7 |
| 칸 길이·제목 모양·해볼 것 모양 (코드) | `src/lib/saju/writing-standard.ts` |
| 부품 코드 | `src/components/saju-hanji.tsx`, `saju-hanji-panel.tsx` |
| 왜 이렇게 됐는지 (사용자 지적) | `docs/saju-style.md` §4-2 |

## 순서
1. 고칠 화면을 폰 폭 390 으로 찍어 지금 모습을 본다.
2. 덩어리마다 종류를 정한다: AI 풀이 편 / 계산 편 / 한 장 카드 / 입력. 종류마다 놓는 순서가 정해져 있다 (명세 §4).
3. `saju-hanji.tsx` 부품과 `HANJI_TYPE` 글자 단계로만 짠다. 여러 화면이 같이 쓰는 옛 부품은 `useContext(HanjiCtx)` 로 갈라 그린다.
4. 문장은 해요체, 한 문장 45자 안팎. 제목은 명사로 끝나는 짧은 말. 표 앞에는 "그래서 무슨 뜻인지" 한 줄.
5. 옮긴 함수 이름을 `saju-design-guard.test.ts` 의 한지 검사 목록에 넣는다.
6. 테스트를 돌리고 다시 찍어 본다. 명세 §5 표를 고친다.

## 하지 않는 것
- 흰 카드, 둥근 모서리(3 초과), 알약 칩, 회색 면, 그라데이션, 고정폭 글꼴
- SVG 선으로 그은 그림, 이모지, 새로 만든 도장·로고, CSS 로 깜빡이는 로딩, 뒤집은(invert) 그림
- 표·숫자만 늘어놓기, 붉은색을 도장·꼬리표·결제 밖에 쓰기
- AI 글에서 뽑은 값으로 그림 그리기 (그림·숫자는 계산값만)
- 예시·테스트에 실제 사람의 생년월일+시각+성별 조합 넣기 (공개 저장소다)

## 확인
```bash
npx -y node@22 node_modules/vitest/vitest.mjs run src/lib/saju   # Node 22 필요
npx tsc --noEmit -p .
```
- 계산 화면: 개발 서버에서 `sessionStorage['saju:result-birth']` 에 생일 값을 넣고 `/saju/full?r=1`. Playwright(`channel: 'chrome'`, 폭 390)로 찍는다. 헤드리스 크롬 CLI 는 최소 폭이 500 이라 가짜 넘침이 보인다.
- 저장된 풀이: `/saju/view/<풀이 id>` (로그인 없이 열린다). 실험실: `/lab/saju`, `/lab/saju/extras`.
- 화면이 깨져 보이면 `.next/dev` 캐시부터 의심한다.
