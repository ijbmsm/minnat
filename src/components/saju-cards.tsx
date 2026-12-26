"use client";

/**
 * 사주 첫 화면 — 한지 디자인 (2026-12-24 사용자: "/saju 디자인감을 /saju/full 처럼 맞춰야겠어").
 * 정본은 종합 풀이 결과 화면이다 (docs/saju-hanji-spec.md). 남색 비단 + 금선 그림 대신 같은 장면의 수묵 그림을 쓴다.
 *
 * 위에서 아래로: 먹색 머리 → 종합 사주(이 화면에서 하나뿐인 테두리 칸) → 2027 새해 운세 → 나머지 풀이 넷
 *   → 최근 본 풀이(있을 때만) | 로그인 없이 바로 → 자주 묻는 질문(children, 서버가 그린다).
 */
import { useState, useEffect } from "react";
import Link from "next/link";
import { SajuWelcomeBack } from "./saju-welcome-back";
import { SajuHistory } from "@/components/saju-history";
import { SajuFreeTools } from "@/components/saju-free-tools";
import { HanjiCtx } from "@/components/saju-hanji-panel";
import { HANJI, HANJI_PAPER, HANJI_TYPE, HANJI_VARS, SUMUK, HanjiPrice, HanjiTag, hanjiButton } from "@/components/saju-hanji";
import { PRODUCTS, priceTag } from "@/lib/saju/paywall/catalog";
import { track } from "@/lib/analytics";

function useBp(bp: number) {
  const [m, setM] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(`(max-width:${bp - 1}px)`);
    const h = () => setM(mq.matches);
    h();
    mq.addEventListener("change", h);
    return () => mq.removeEventListener("change", h);
  }, [bp]);
  return m;
}

const SAJU_TYPES = [
  { id: "full",   href: "/saju/full",   ko: "종합 사주",   tagline: "성격·연애·직업부터 올해 운세까지 한 번에 볼 수 있어요.", featured: true },
  { id: "today",  href: "/saju/today",  ko: "오늘의 사주", tagline: "오늘 날의 기운(일진)이 내 사주와 만나 하루가 어떻게 흐를지 알려 줘요." },
  { id: "love",   href: "/saju/love",   ko: "연애운",      tagline: "내 연애 패턴과 잘 맞는 상대 유형을 알려 줘요." },
  { id: "career", href: "/saju/career", ko: "직업·재물운", tagline: "어울리는 일의 방향과 돈이 모이는 방식을 알려 줘요." },
  { id: "compat", href: "/saju/compat", ko: "궁합",        tagline: "두 사람이 끌리는 이유와 부딪히는 이유가 나와요." },
];

/** 풀이 종류마다 수묵 그림 한 장 (public/saju/sumuk/art-kind-*.webp, 900×675, 바탕 투명) */
function KindArt({ id, eager = false }: { id: string; eager?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`${SUMUK}/art-kind-${id}.webp`} alt="" width={900} height={675} loading={eager ? "eager" : "lazy"}
      style={{ display: "block", width: "100%", height: "auto" }} />
  );
}

export function SajuCards({ children, variant = "page" }: {
  children?: React.ReactNode;
  /**
   * home — 사이트 첫 화면(/) 맨 위에 얹을 때 (2026-12-22 사용자 요청: 사주가 먼저).
   * 높이를 화면 가득 잡지 않고, 누른 칸은 saju_home_click 으로 센다.
   */
  variant?: "page" | "home";
}) {
  const home = variant === "home";
  const isSmall = useBp(760);
  const [hasHistory, setHasHistory] = useState(false);
  // 폰은 좌우 22, PC 는 사이트 머리줄(max-w-6xl, 좌우 16)과 같은 선
  const G = isSmall ? HANJI.gutter : 16;
  const padX = isSmall ? HANJI.gutter : 40;
  const click = (to: string) => (home ? () => track("saju_home_click", { to }) : undefined);
  const featured = SAJU_TYPES[0];
  const today = SAJU_TYPES.find(t => t.id === "today")!;
  // 묶음 하나로 파는 풀이 둘 — 상품표(PRODUCTS.duo)가 여는 풀이와 같다. 궁합은 따로 판다 (2026-12-27)
  const bundle = PRODUCTS.duo;
  const compat = SAJU_TYPES.find(t => t.id === "compat")!;
  const bundled = SAJU_TYPES.filter(t => (bundle.unlocks as readonly string[]).includes(t.id));
  const newYear = PRODUCTS.report2027;

  return (
    <HanjiCtx.Provider value={true}>
      <div data-theme="light" style={{ ...HANJI_VARS, background: HANJI.paperDeep, color: HANJI.ink, minHeight: home ? undefined : "100dvh", paddingTop: 56 }}>

        {/* 머리 — 결과 화면 표지·입력 화면과 같은 먹색 */}
        <div style={{ background: HANJI.night, color: HANJI.onNight }}>
          <div style={{ maxWidth: 1152, margin: "0 auto", boxSizing: "border-box", padding: isSmall ? `28px ${G}px 30px` : `44px ${G}px 46px` }}>
            <h1 style={{ fontFamily: HANJI.brush, fontSize: isSmall ? 46 : 64, color: HANJI.onNight, letterSpacing: 2, margin: 0, fontWeight: 400, lineHeight: 1.1 }}>
              사주팔자
            </h1>
            <p style={{ ...HANJI_TYPE.desc, color: HANJI.onNight2, margin: "12px 0 0" }}>
              생년월일만 넣으면 타고난 여덟 글자부터 풀이까지 볼 수 있어요.
            </p>
          </div>
        </div>

        <div style={{ width: "100%", maxWidth: 1152, margin: "0 auto", boxSizing: "border-box", background: HANJI_PAPER,
          boxShadow: "0 0 60px rgba(31,27,23,0.10)", padding: `${isSmall ? 28 : 40}px ${padX}px ${isSmall ? 56 : 72}px` }}>

          {/* 이 기기에 생일을 기억해 둔 사람 — 오늘의 사주로 바로 (처음 온 사람에겐 안 보인다) */}
          <SajuWelcomeBack />

          <section aria-labelledby="saju-types">
            <h2 id="saju-types" className="sr-only">풀이 종류</h2>

            {/* 종합 사주 — 이 화면에서 하나뿐인 테두리 칸 (겹테두리) */}
            <Link href={featured.href} onClick={click(featured.id)} className="sj-type-card"
              style={{ display: "grid", gridTemplateColumns: isSmall ? "minmax(0, 1fr)" : "minmax(0, 0.72fr) minmax(0, 1fr)", alignItems: "center", gap: isSmall ? 0 : 8,
                textDecoration: "none", color: HANJI.ink, background: HANJI.paperLight, border: `1px solid ${HANJI.ruleStrong}`, overflow: "hidden",
                boxShadow: `0 0 0 4px ${HANJI.paperLight}, 0 0 0 5px ${HANJI.rule}, 0 14px 34px rgba(31,27,23,0.12)`, margin: 5 }}>
              <span style={{ display: "block", padding: isSmall ? "10px 10px 0" : "18px 0 18px 18px", overflow: "hidden" }}>
                <KindArt id={featured.id} eager />
              </span>
              <span style={{ display: "block", padding: isSmall ? "6px 22px 24px" : "28px 36px 28px 8px" }}>
                <span style={{ display: "flex", gap: 6 }}><HanjiTag>추천</HanjiTag><HanjiPrice {...priceTag(featured.id)} /></span>
                <span style={{ display: "block", fontFamily: HANJI.serif, fontSize: isSmall ? 26 : 34, fontWeight: 700, lineHeight: 1.3, margin: "10px 0 0" }}>{featured.ko}</span>
                <span style={{ ...HANJI_TYPE.body, display: "block", margin: "8px 0 0" }}>{featured.tagline}</span>
                <span style={{ ...hanjiButton(true), display: "inline-flex", alignItems: "center", marginTop: 20 }}>내 여덟 글자 보기</span>
              </span>
            </Link>

            {/* 2027 새해 운세 — 지금 파는 풀이 */}
            <Link href="/saju/2027/report" onClick={click("report2027")}
              style={{ display: "grid", gridTemplateColumns: "auto minmax(0, 1fr) auto", alignItems: "center", gap: isSmall ? 12 : 20, textDecoration: "none", color: HANJI.ink,
                marginTop: isSmall ? 28 : 36, padding: isSmall ? "6px 4px" : "8px 12px", borderTop: `3px double ${HANJI.ruleStrong}`, borderBottom: `3px double ${HANJI.ruleStrong}` }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`${SUMUK}/art-sunrise.webp`} alt="" width={480} height={480} loading="lazy" style={{ display: "block", width: isSmall ? 84 : 112, height: "auto" }} />
              <span style={{ minWidth: 0 }}>
                <span style={{ ...HANJI_TYPE.tail, display: "block", color: HANJI.seal }}>붉은 양의 해 · 정미년</span>
                <span style={{ display: "block", fontFamily: HANJI.serif, fontSize: 22, fontWeight: 700, lineHeight: 1.3, marginTop: 2 }}>{newYear.name}</span>
                <span style={{ ...HANJI_TYPE.desc, display: "block", marginTop: 3 }}>열두 달 운세를 달마다 풀어 드려요.</span>
              </span>
              <HanjiPrice price={newYear.price} style={{ fontSize: 13.5, padding: "4px 9px" }} />
            </Link>

            {/* 연애·직업은 한 상품이다 — 한 덩어리로 묶어 값은 한 번만 적는다. 궁합은 그 아래 따로 (2026-12-27).
                예전엔 카드 셋에 값이 따로 붙어 세 가지를 따로 파는 것처럼 보였다 (2026-12-25 사용자: "왜 아직도 연애운 따로 빠져??" → "묶음 하나로 보여야 함") */}
            <div style={{ marginTop: isSmall ? 28 : 36, padding: isSmall ? "16px 4px 18px" : "20px 12px 22px", borderBottom: `3px double ${HANJI.ruleStrong}` }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: "block", fontFamily: HANJI.serif, fontSize: 22, fontWeight: 700, lineHeight: 1.3 }}>{bundle.name}</span>
                  <span style={{ ...HANJI_TYPE.desc, display: "block", marginTop: 3 }}>한 번 사면 둘 다 열려요. 보고 싶은 것부터 골라 보세요.</span>
                </span>
                <HanjiPrice price={bundle.price} style={{ fontSize: 13.5, padding: "4px 9px", flex: "none" }} />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: isSmall ? 12 : 36, marginTop: isSmall ? 16 : 22 }}>
                {bundled.map(t => (
                  <Link key={t.id} href={t.href} onClick={click(t.id)} className="sj-type-card" style={{ display: "block", textDecoration: "none", color: HANJI.ink, minWidth: 0 }}>
                    <span style={{ display: "block", overflow: "hidden" }}><KindArt id={t.id} /></span>
                    <span style={{ ...(isSmall ? HANJI_TYPE.strong : HANJI_TYPE.head), display: "block", marginTop: 8, fontWeight: 700 }}>{t.ko}</span>
                    {!isSmall && <span style={{ ...HANJI_TYPE.desc, display: "block", marginTop: 4 }}>{t.tagline}</span>}
                  </Link>
                ))}
              </div>
            </div>

            {/* 궁합 — 따로 파는 풀이. 새해 운세·오늘의 사주와 같은 줄 모양 */}
            <Link href={compat.href} onClick={click(compat.id)}
              style={{ display: "grid", gridTemplateColumns: "auto minmax(0, 1fr) auto", alignItems: "center", gap: isSmall ? 12 : 20, textDecoration: "none", color: HANJI.ink,
                padding: isSmall ? "10px 4px" : "12px 12px", borderBottom: `1px solid ${HANJI.rule}` }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`${SUMUK}/art-kind-compat.webp`} alt="" width={900} height={675} loading="lazy" style={{ display: "block", width: isSmall ? 84 : 112, height: "auto" }} />
              <span style={{ minWidth: 0 }}>
                <span style={{ display: "block", fontFamily: HANJI.serif, fontSize: 22, fontWeight: 700, lineHeight: 1.3 }}>{compat.ko}</span>
                <span style={{ ...HANJI_TYPE.desc, display: "block", marginTop: 3 }}>{compat.tagline}</span>
              </span>
              <HanjiPrice price={PRODUCTS.compat.price} style={{ fontSize: 13.5, padding: "4px 9px" }} />
            </Link>

            {/* 오늘의 사주 — 무료. 새해 운세와 같은 줄 모양 */}
            <Link href={today.href} onClick={click(today.id)}
              style={{ display: "grid", gridTemplateColumns: "auto minmax(0, 1fr) auto", alignItems: "center", gap: isSmall ? 12 : 20, textDecoration: "none", color: HANJI.ink,
                padding: isSmall ? "10px 4px" : "12px 12px", borderBottom: `1px solid ${HANJI.rule}` }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`${SUMUK}/art-kind-today.webp`} alt="" width={900} height={675} loading="lazy" style={{ display: "block", width: isSmall ? 84 : 112, height: "auto" }} />
              <span style={{ minWidth: 0 }}>
                <span style={{ display: "block", fontFamily: HANJI.serif, fontSize: 22, fontWeight: 700, lineHeight: 1.3 }}>{today.ko}</span>
                <span style={{ ...HANJI_TYPE.desc, display: "block", marginTop: 3 }}>{today.tagline}</span>
              </span>
              <HanjiPrice price={null} style={{ fontSize: 13.5, padding: "4px 9px" }} />
            </Link>
          </section>

          {/* 왼쪽 최근 본 풀이(본 풀이가 있을 때만) · 오른쪽 로그인 없이 바로 쓰는 도구 */}
          <div style={{ marginTop: HANJI.sectionPad + 8, display: "grid", gridTemplateColumns: isSmall || !hasHistory ? "minmax(0, 1fr)" : "minmax(0, 1fr) minmax(0, 1.15fr)", gap: isSmall ? 36 : 40, alignItems: "start" }}>
            <div style={{ display: hasHistory ? "block" : "none", minWidth: 0 }}>
              <SajuHistory variant="standalone" heading onlyWithItems maxItems={5} onHasItems={setHasHistory} />
            </div>
            <SajuFreeTools columns={!isSmall && !hasHistory ? 2 : 1} small={isSmall} />
          </div>

          {children && <div style={{ marginTop: HANJI.sectionPad + 8 }}>{children}</div>}
        </div>
      </div>
    </HanjiCtx.Provider>
  );
}
