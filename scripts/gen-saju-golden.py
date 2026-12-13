"""사주 골든셋 생성 — 우리 엔진과 **독립된** 만세력으로 4주 기대값을 만든다.

    pip install lunar_python==1.5.0
    python scripts/gen-saju-golden.py > src/lib/saju/__tests__/fixtures/golden-lunar-python.json

출처: lunar_python (6tail/lunar-python, MIT). 寿星天文历 기반 절기 계산을 쓰는 중국권 만세력
라이브러리로, 우리 엔진(seolgi.json = Skyfield/DE440s 절기 + 자체 간지 공식)과 계산 경로가
겹치지 않는다. 두 독립 구현이 같은 답을 내는지를 본다.

이 라이브러리는 **베이징 시계(UTC+8 고정)** 로 입력을 받고 시주를 시계 시각으로 가른다.
우리 엔진은 일·시주를 서울(127°E) 진태양시로 가른다. 그래서 차이가 생길 수 없는 표본만 고른다:

  - 시각: 베이징 시계로 짝수 정시(02~20시) — 시진 한가운데다. 서울 진태양시는 베이징 시계보다
    약 +12~+44분(경도 28분 ± 균시차 16분)이라 같은 시진 안에 머문다. 자정 근처는 쓰지 않는다.
  - 절기: 직전·직후 절(節)에서 하루 이상 떨어진 날만 — 연·월주 경계 논쟁(초 단위 차이)을 피한다.
  - 한국 표준시 이력(1954~61 UTC+8:30, 서머타임 1948~51·55~60·87~88)은 zoneinfo Asia/Seoul 로
    풀어 같은 순간의 한국 시계 시각을 테스트 입력으로 쓴다. 그래서 그 해들도 표본에 넣을 수 있다.

기준점 두 개(1999-04-04 丙戌일, 2024-01-01 甲子일)는 CLAUDE.md 의 교차검증 기준점이라 같이 넣는다.
"""
import json
import random
import sys
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from lunar_python import Solar

SEOUL = ZoneInfo("Asia/Seoul")
BEIJING_FIXED = timezone(timedelta(hours=8))

HANJA_STEM = "甲乙丙丁戊己庚辛壬癸"
HANJA_BRANCH = "子丑寅卯辰巳午未申酉戌亥"
KO_STEM = "갑을병정무기경신임계"
KO_BRANCH = "자축인묘진사오미신유술해"


def ko(gz: str) -> str:
    return KO_STEM[HANJA_STEM.index(gz[0])] + KO_BRANCH[HANJA_BRANCH.index(gz[1])]


def jie_distance_days(solar) -> float:
    """가장 가까운 절(節)까지의 일수 — lunar_python 자신의 절기표로 잰다."""
    lunar = solar.getLunar()
    t = datetime(solar.getYear(), solar.getMonth(), solar.getDay(), solar.getHour(), solar.getMinute())
    best = 1e9
    for jq in (lunar.getPrevJie(), lunar.getNextJie()):
        s = jq.getSolar()
        jt = datetime(s.getYear(), s.getMonth(), s.getDay(), s.getHour(), s.getMinute(), s.getSecond())
        best = min(best, abs((t - jt).total_seconds()) / 86400)
    return best


def case(bj: datetime, note: str = "") -> dict:
    """bj = 베이징 시계(UTC+8 고정) 시각. 같은 순간의 서울 시계 시각을 입력으로 만든다."""
    kst = bj.replace(tzinfo=BEIJING_FIXED).astimezone(SEOUL)
    solar = Solar.fromYmdHms(bj.year, bj.month, bj.day, bj.hour, bj.minute, 0)
    ec = solar.getLunar().getEightChar()
    return {
        "input": {"year": kst.year, "month": kst.month, "day": kst.day, "hour": kst.hour, "minute": kst.minute},
        "beijingClock": bj.strftime("%Y-%m-%d %H:%M"),
        "utcOffsetKst": kst.utcoffset().total_seconds() / 3600,
        "expected": {
            "year": ko(ec.getYear()), "month": ko(ec.getMonth()),
            "day": ko(ec.getDay()), "hour": ko(ec.getTime()),
        },
        "jieDistanceDays": round(jie_distance_days(solar), 2),
        **({"note": note} if note else {}),
    }


def main() -> None:
    rng = random.Random(20261213)   # 고정 시드 — 다시 돌려도 같은 표본
    out = []

    # 교차검증 기준점 (CLAUDE.md)
    out.append(case(datetime(1999, 4, 4, 12, 0), "기준점 1999-04-04 丙戌일"))
    out.append(case(datetime(2024, 1, 1, 12, 0), "기준점 2024-01-01 甲子일"))

    # 표준시·서머타임 이력 해마다 하나씩 (입력 시각이 :30 이 되거나 서머타임으로 한 시간 밀린다)
    for y, m, d in [(1950, 7, 15), (1956, 8, 20), (1960, 6, 25), (1987, 7, 20), (1988, 8, 10)]:
        out.append(case(datetime(y, m, d, 14, 0), "표준시·서머타임 이력"))

    # 1900~2050 무작위 — 절기에서 하루 이상 떨어진 것만
    while len(out) < 120:
        y = rng.randint(1900, 2050)
        m = rng.randint(1, 12)
        d = rng.randint(1, 28)
        h = rng.choice([2, 4, 6, 8, 10, 12, 14, 16, 18, 20])
        c = case(datetime(y, m, d, h, 0))
        if c["jieDistanceDays"] < 1:
            continue
        out.append(c)

    meta = {
        "source": "lunar_python (github.com/6tail/lunar-python, MIT) — Solar.fromYmdHms(...).getLunar().getEightChar()",
        "generatedBy": "scripts/gen-saju-golden.py",
        "seed": 20261213,
        "rules": [
            "베이징 시계(UTC+8 고정) 짝수 정시 02~20시만",
            "직전·직후 절(節)에서 1일 이상",
            "입력은 같은 순간의 서울 시계 시각(zoneinfo Asia/Seoul — 표준시·서머타임 이력 포함)",
        ],
        "unconfirmed": "lunar_python 하나만의 값이다. 우리 엔진과 다르면 어느 쪽이 맞는지 KASI 로 다시 확인한다.",
    }
    json.dump({"meta": meta, "cases": out}, sys.stdout, ensure_ascii=False, indent=1)
    sys.stdout.write("\n")


if __name__ == "__main__":
    main()
