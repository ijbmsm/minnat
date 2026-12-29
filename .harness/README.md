# .harness

에이전트와 사람이 **작업 전에 읽는** 규칙 모음.

```
constraints.md     제약 정본. M-01 ~ (검사 없는 '알려진 한계' 도 여기 적는다)
```

엔진은 `scripts/harness/` 에 있다.

```bash
node scripts/harness/run.mjs                      # 전체
node scripts/harness/run.mjs --check score-parity # 하나만
node scripts/harness/run.mjs --json               # 기계용
```

## 엔진은 전역에 있다

`~/harness` 가 엔진이고, 이 리포는 **`harness.json`** 으로 붙는다.

```jsonc
// minnat/harness.json          — 군 본체
{ "group": ".", "config": "scripts/harness/harness.config.mjs" }
// minnat-crawler/harness.json  — 형제 리포
{ "group": "../minnat" }
```

편집·종료 훅은 `~/.claude/settings.json` 에 **전역으로** 걸려 있다. 엔진이 편집된
파일 경로로 프로젝트를 찾으므로 세션을 어디서 열었는지와 무관하다.
**프로젝트에 훅을 또 등록하지 않는다** — 두 곳에 걸면 편집마다 두 번 돈다.

`scripts/harness/run.mjs` 는 **CI 전용 사본**이다. CI 에는 `~/harness` 가 없다.

## 어디서 왔나

charzing 의 하네스에서 **엔진만** 떠왔다 (2026-09-25). 검사는 처음부터 새로 썼다 —
남의 검사는 그 코드베이스의 함수 이름과 폴더 구조에 묶여 있다.

| | 파일 | 고쳤나 |
| --- | --- | --- |
| 엔진 | `run.mjs` · `lib/findings.mjs` · `lib/audit.mjs` · `checks/index.mjs` | 안 고침 |
| 엔진 | `hook-edit.mjs` | **1줄** — 표식 디렉터리 이름이 프로젝트명으로 박혀 있어 `ROOT` 해시로 바꿨다 (주석 3줄은 charzing 이력 서술이라 일반화) |
| 설정 | `harness.config.mjs` | 전부 새로 씀 |
| 규범 | `checks/*.mjs` · `constraints.md` · `baseline.json` | 전부 새로 씀 |

**엔진이 언어를 모른다는 게 실제로 확인됐다.** 대상이 파이썬 리포인데 엔진은 한 줄도
달라지지 않았다. 유일하게 고친 줄도 언어와 무관한 프로젝트명 하드코딩이었다.

## 번호 체계

| 표기 | 뜻 | 어디에 |
| --- | --- | --- |
| `M-01` ~ | **제약.** 두 자리 고정 | `constraints.md` |

charzing 은 `C-NN` 을 쓴다. 두 리포를 오갈 때 섞이지 않게 접두를 다르게 뒀다.

## 규칙

- **규범 문장은 한 곳에만 쓴다.** 복제가 곧 드리프트다
- "반드시 X" 를 적을 거면 **확인할 검사를 같이 만든다.** 못 만들면 "권장" 으로 낮춘다
- **검사를 한 번에 다 켜지 않는다.** 하나 켜고 → 오늘 안 고칠 것만 사유·기한을 적어
  baseline 에 등록 → 다음 검사
- **`until` 에 `null` 이나 `TRIAGE` 를 쓰지 않는다.** 정할 수 없으면 가까운 날짜를 박는다.
  이른 날짜는 자기교정된다 — CI 가 빨개지면 고치든 미루든 어느 쪽이든 결정이 일어난다.
  charzing 은 `--update-baseline` 을 일괄로 돌려 48건이 기한 없이 들어갔고, 앉은자리에
  48건을 분류할 사람은 없었다
- **검사를 만들기 전에 센다.** 잡으려는 패턴이 리포에 몇 번 나오는지부터 확인한다
- **통과를 믿지 않는다.** 값을 일부러 어긋낸 사본으로 한 번 돌려본다 (아래)

## 자기검사 — 검사가 살아 있는가

```bash
node scripts/harness/selftest.mjs      # 11건, 0.3초
```

위반이 0 건인 검사는 **위반을 심어 보기 전까지 작동 여부를 모른다.** 검사가
망가져도 0 건은 그대로다.

```
fixtures/dirty/   판정마다 위반을 하나씩 심었다  → 누락 방향
fixtures/clean/   같은 구조에서 규칙을 지켰다     → 오탐 방향
selftest.mjs      기대값은 여기 한 곳에만
```

실제로 이 장치가 두 번 잡았다. `if (false && ...)` 로 판정 하나를 죽여 보면
`run.mjs` 는 6건을 잡아 **정상처럼 보이는데** selftest 만 `not ok 5` 를 낸다.

> **새 검사를 추가하면 표본도 추가한다.** 표본 없는 검사는 0 건이 정상인지
> 죽은 것인지 구별할 수가 없다.

## 반대 방향 확인

검사가 내는 "통과" 가 진짜인지, 아무것도 안 본 건지 가르는 유일한 방법이다.

```bash
HARNESS_CRAWLER_ROOT=scripts/harness/fixtures/dirty/crawler \
HARNESS_WEB_ROOT=scripts/harness/fixtures/dirty/web \
  node scripts/harness/run.mjs
```

심어둔 드리프트가 안 잡히면 검사가 헛돌고 있는 것이다.

> 실제로 이 절차가 버그를 잡았다 (2026-09-25). 값 비교가
> `String(Number(a)) !== String(Number(b)) && ...` 였는데, 문자열이면 앞 항이
> `'NaN' !== 'NaN'` = false 라 `&&` 가 단락돼 **문자열 값은 영원히 통과했다.**
> `MEDIA_LEAN` 에 진영을 바꿔 심어도 안 잡혔다.

## 지금 돌아가는 것 (2026-09-25)

| | |
| --- | --- |
| 검사 | 3개 — `score-parity`(M-01) · `camp-tally`(M-02) · `doc-health`(M-04) |
| 앵커 | 4개 — 검사가 보는 심볼이 제자리에 있는가. 검사보다 **먼저** 돈다 |
| 이빨 | 있다. 실제 위반 3건을 잡았고 **전부 해소됐다.** baseline 비어 있음 |
| 편집 훅 | 등록됨 — `.claude/settings.json` |
| CI | **강제.** 관측 단계를 끝냈다. 새 위반은 빨간불이다 |
| 자기검사 | 판정마다 위반을 심어 확인한다. CI 에 **하드 게이트** — 이게 빨간불이면 나머지 초록은 의미가 없다 |

검사가 잡은 것: 크롤러 점수식에 진영 다양도와 100 상한이 없었다. 웹도,
`CLAUDE.md` 도, 심지어 크롤러 자기 독스트링도 둘 다 곱한다고 되어 있었다.
단독 보도면 DB 쪽이 약 1.43배 높게 저장됐고, 그 값이 매일 찍히는 진영
스냅샷의 근거였다.

고치면서 검사도 한 번 고쳤다. 공식이 `score_core` 로 합쳐지자 예전 검사가
`calculate_score` 의 return 줄만 보고 오탐을 냈다. 지금은 `score_core` 를 보고
**공식 사본이 다시 생기는 것**까지 잡는다.

## 다음

1. 두 번째 검사 — 후보는 `constraints.md` 의 "아직 검사가 없는 것".
   가장 가까운 것은 사안 등급 규칙(Python ↔ TS)이다. M-01 과 같은 모양이다
2. `bias_audit` · `cross_verify` 배선 — 만들어놓고 안 도는 게 아직 둘 남았다
3. 0 건 검사의 회귀 확인 — 지금은 사람이 손으로 위반을 심어 보고 끝이라
   검사가 망가져도 0 건은 그대로다. charzing 세션도 같은 구멍을 안고 있다
