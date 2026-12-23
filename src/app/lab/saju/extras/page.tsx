import type { CSSProperties, ReactNode } from "react";
import { notFound } from "next/navigation";
import { Nav } from "@/components/nav";
import { iljuCard, parseIlju, ALL_ILJU } from "@/lib/saju/ilju";
import { STEM_DATA, BRANCH_DATA, type Branch, type Element, type Stem } from "@/lib/saju/constants";
import { T, EL } from "../tokens";

/**
 * 사주 디자인 실험실 — 수묵 동물을 쓰는 다른 화면 시안 모음. 운영에서는 404.
 * 공유 카드 · PDF 표지 · 궁합 · 도감 · 기다림 화면 · 작은 그림. 다른 일주로 보려면 ?ilju=임인
 */
export const metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const A = "/saju/sumuk";
const EL_FILE: Record<Element, string> = { 목: "wood", 화: "fire", 토: "earth", 금: "metal", 수: "water" };
const ANIMAL_FILE: Record<Branch, string> = { 자: "rat", 축: "ox", 인: "tiger", 묘: "rabbit", 진: "dragon", 사: "snake", 오: "horse", 미: "sheep", 신: "monkey", 유: "rooster", 술: "dog", 해: "pig" };
/** 그림 속 동물이 오른쪽을 보는 띠 — 마주 보게 놓을 때 뒤집을지 정한다 */
const FACES_RIGHT = new Set<Branch>(["축", "인", "묘", "술"]);
const PAPER = `${T.paper} url(${A}/paper.jpg) 0 0 / 560px 560px`;

const tinted = (stem: Stem, branch: Branch) => `${A}/tint/${EL_FILE[STEM_DATA[stem].element]}-${ANIMAL_FILE[branch]}.webp`;
const hj = (stem: Stem, branch: Branch) => `${STEM_DATA[stem].hanja}${BRANCH_DATA[branch].hanja}`;

export default async function SajuLabExtras({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (process.env.VERCEL_ENV === "production") notFound();
  const q = await searchParams;
  const me = parseIlju(typeof q.ilju === "string" ? q.ilju : "병술") ?? { stem: "병" as Stem, branch: "술" as Branch };
  const card = iljuCard(me.stem, me.branch);
  const mate = parseIlju(card.match) ?? me;
  const mateCard = iljuCard(mate.stem, mate.branch);
  const el = EL[card.element];

  return (
    <>
      <Nav />
      <main style={{ background: T.paperDeep, minHeight: "100dvh", padding: "84px 20px 100px", fontFamily: T.sans, color: T.ink, wordBreak: "keep-all" }}>
        <div style={{ maxWidth: 1080, margin: "0 auto" }}>
          <h1 style={{ margin: 0, fontFamily: T.serif, fontSize: 26, fontWeight: 700 }}>수묵 동물을 쓰는 화면 시안</h1>
          <p style={{ margin: "8px 0 0", fontSize: 14.5, color: T.ink2 }}>
            지금 일주: {card.pillar} ({card.nickname}). 주소 뒤에 <code>?ilju=임인</code> 처럼 붙이면 바뀌어요. <a href="/lab/saju" style={{ color: T.seal }}>종합 풀이 목업으로</a>
          </p>

          <Row title="공유 카드" note="카톡·인스타에 올리는 세로 카드 (4:5). 동물은 일간 오행 색. 한지 카드 한 가지만 쓴다.">
            <div style={{ ...cardBox, width: 360, aspectRatio: "4 / 5", background: PAPER, padding: 26, display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <p style={{ margin: 0, fontFamily: T.serif, fontSize: 12, letterSpacing: "0.3em", color: T.seal }}>日柱</p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`${A}/logo-mark.svg`} alt="술자리" width={36} height={37} />
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={tinted(me.stem, me.branch)} alt="" style={{ width: "86%", margin: "-18px auto -6px", aspectRatio: "1 / 1" }} />
              <p style={{ margin: 0, fontFamily: T.serif, fontSize: 15, color: el.ink, fontWeight: 700 }}>{card.nickname}</p>
              <p style={{ margin: "2px 0 0", fontFamily: T.serif, fontSize: 46, fontWeight: 700, lineHeight: 1.05 }}>
                {hj(me.stem, me.branch)} <span style={{ fontSize: 19, color: T.ink3, fontWeight: 600 }}>{card.pillar}</span>
              </p>
              <p style={{ margin: "10px 0 0", fontFamily: T.serif, fontSize: 17, fontWeight: 600, lineHeight: 1.5 }}>{card.vibe}</p>
              <p style={{ margin: "auto 0 0", fontSize: 12.5, color: T.ink3 }}>{card.keywords.slice(0, 3).join(" / ")}</p>
            </div>
          </Row>

          <Row title="PDF 표지" note="유료 풀이 PDF 첫 장 (A4). 목차·표는 둘째 장으로.">
            <div style={{ ...cardBox, width: 420, aspectRatio: "210 / 297", background: PAPER, padding: "38px 36px 30px", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
              <p style={{ margin: 0, fontFamily: T.serif, fontSize: 13, letterSpacing: "0.5em", color: T.seal }}>綜合四柱</p>
              <p style={{ margin: "6px 0 0", fontSize: 12.5, color: T.ink3 }}>종합 사주 풀이</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={tinted(me.stem, me.branch)} alt="" style={{ width: "88%", margin: "8px 0 -4px", aspectRatio: "1 / 1" }} />
              <p style={{ margin: 0, fontFamily: T.serif, fontSize: 68, fontWeight: 700, lineHeight: 1 }}>{hj(me.stem, me.branch)}</p>
              <p style={{ margin: "10px 0 0", fontFamily: T.serif, fontSize: 16, letterSpacing: "0.3em", color: T.ink2 }}>{card.pillar}일주 · {card.nickname}</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`${A}/stroke-short.png`} alt="" style={{ width: 80, height: 11, margin: "20px 0 16px", opacity: 0.55 }} />
              <p style={{ margin: 0, fontFamily: T.serif, fontSize: 17, fontWeight: 600, lineHeight: 1.6, maxWidth: 300 }}>{card.vibe}</p>
              <div style={{ marginTop: "auto", width: "100%", display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
                <p style={{ margin: 0, textAlign: "left", fontSize: 12.5, lineHeight: 1.7, color: T.ink2 }}>홍길동 님<br />2004. 3. 8. 15시 · 남</p>
                <Brand />
              </div>
            </div>
          </Row>

          <Row title="궁합" note={`두 사람 동물이 마주 봐요. 예시는 ${card.pillar}의 찰떡 짝 ${mateCard.pillar}.`}>
            <div style={{ ...cardBox, width: "100%", maxWidth: 720, background: PAPER, padding: "30px 24px 28px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr auto 1fr", alignItems: "center", gap: 4 }}>
                <Side stem={me.stem} branch={me.branch} name="나" nickname={card.nickname} faceRight />
                <div style={{ textAlign: "center" }}>
                  <div style={{ width: 62, height: 62, display: "grid", placeItems: "center", background: `url(${A}/disc-fire.png) center / 122% no-repeat`, fontFamily: T.serif, fontSize: 26, fontWeight: 700, color: "#F7F1E3" }}>合</div>
                </div>
                <Side stem={mate.stem} branch={mate.branch} name="상대" nickname={mateCard.nickname} faceRight={false} />
              </div>
              <p style={{ margin: "18px 0 0", textAlign: "center", fontFamily: T.serif, fontSize: 21, fontWeight: 700 }}>하늘 글자도 땅 글자도 맞는 짝</p>
              <p style={{ margin: "8px auto 0", maxWidth: 460, textAlign: "center", fontSize: 15, lineHeight: 1.75, color: T.ink2 }}>
                {card.pillar}과 {mateCard.pillar}는 위 글자끼리, 아래 글자끼리 모두 합이 돼요. 예순 가지 일주 가운데 이렇게 맞는 짝은 하나뿐이에요.
              </p>
            </div>
          </Row>

          <Row title="도감" note="예순 일주가 전부 다른 그림. 모은 것만 색이 들어가고, 못 모은 것은 옅은 먹 그림자.">
            <div style={{ ...cardBox, width: "100%", background: PAPER, padding: 18, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(104px, 1fr))", gap: 6 }}>
              {ALL_ILJU.map((p, i) => {
                const x = parseIlju(p);
                if (!x) return null;
                const c = iljuCard(x.stem, x.branch);
                const got = i % 7 === 0 || i % 5 === 2 || p === card.pillar;
                return (
                  <div key={p} style={{ padding: "6px 4px 10px", textAlign: "center", background: p === card.pillar ? T.paperLight : undefined, outline: p === card.pillar ? `1px solid ${T.seal}` : undefined }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img loading="lazy" src={got ? tinted(x.stem, x.branch) : `${A}/m/${ANIMAL_FILE[x.branch]}.webp`} alt="" style={{ width: "100%", aspectRatio: "1 / 1", opacity: got ? 1 : 0.16, filter: got ? undefined : "grayscale(1)" }} />
                    <div style={{ fontFamily: T.serif, fontSize: 16, fontWeight: 700, color: got ? T.ink : T.ink4 }}>{hj(x.stem, x.branch)}</div>
                    <div style={{ fontSize: 11.5, color: got ? EL[c.element].ink : T.ink4 }}>{got ? c.nickname : "아직"}</div>
                  </div>
                );
              })}
            </div>
          </Row>

          <Row title="일간 그림 열 가지" note="일간마다 전해 오는 상징. 종합 풀이 기질 편에 그 사람 일간 그림이 들어가요.">
            <Gallery items={[["stem-gap", "갑 · 큰 나무"], ["stem-eul", "을 · 풀과 화초"], ["stem-byeong", "병 · 태양"], ["stem-jeong", "정 · 등불"], ["stem-mu", "무 · 큰 산"], ["stem-gi", "기 · 논밭"], ["stem-gyeong", "경 · 원석"], ["stem-sin", "신 · 보석과 칼"], ["stem-im", "임 · 큰 강과 바다"], ["stem-gye", "계 · 비와 샘물"]]} />
          </Row>

          <Row title="처방 소품 다섯 가지" note="채워 줄 기운에 따라 처방 칸에 들어가요.">
            <Gallery items={[["cure-wood", "나무 · 대나무 화분"], ["cure-fire", "불 · 화로"], ["cure-earth", "흙 · 옹기"], ["cure-metal", "쇠 · 풍경"], ["tea", "물 · 찻잔"]]} />
          </Row>

          <Row title="열두 달 그림" note="2027 정밀 풀이처럼 달마다 나오는 화면에 써요.">
            <Gallery items={["동백", "매화와 까치", "진달래", "벚꽃", "모란", "연꽃", "포도", "달과 억새", "국화", "단풍", "감나무와 까치", "눈 맞은 대나무"].map((t, i) => [`month-${String(i + 1).padStart(2, "0")}`, `${i + 1}월 · ${t}`] as [string, string])} />
          </Row>

          <Row title="풀이 종류별 그림" note="지금 쓰는 남색 비단 그림과 같은 소재를 수묵으로 다시 그렸어요.">
            <Gallery wide items={[["kind-full", "종합 · 소나무와 학"], ["kind-today", "오늘 · 해 뜨는 산"], ["kind-love", "연애 · 원앙과 연꽃"], ["kind-career", "직업 · 뛰어오르는 잉어"], ["kind-compat", "궁합 · 이어진 두 나무"]]} />
          </Row>

          <Row title="기다리는 화면 · 작은 그림" note="풀이를 쓰는 동안 보이는 화면, 그리고 표 안에 들어가는 작은 띠 그림 (48 · 32 · 22px).">
            <Waiting />
            <div style={{ ...cardBox, flex: 1, minWidth: 300, background: PAPER, padding: 22 }}>
              {[48, 32, 22].map((sz) => (
                <div key={sz} style={{ display: "flex", alignItems: "center", gap: sz / 3, padding: "8px 0" }}>
                  <span style={{ width: 34, fontSize: 12, color: T.ink3 }}>{sz}px</span>
                  {Object.values(ANIMAL_FILE).map((f) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={f} src={`${A}/s/${f}.webp`} alt="" width={sz} height={sz} />
                  ))}
                </div>
              ))}
            </div>
          </Row>
        </div>
      </main>
    </>
  );
}

/**
 * 기다리는 화면 — 손이 벼루에 먹을 가는 수묵 영상 (원을 그리는 동작이 맞물리는 지점에서 이어 붙여 끊김 없이 돈다).
 * 영상 바탕은 흰색으로 맞춰 두고 한지 위에 곱하기로 얹어서 네모난 테두리가 안 보인다.
 * 움직이는 건 영상 하나뿐이고, 안내 문장만 조용히 바뀐다. 움직임을 줄인 기기에서는 첫 장면 그림.
 */
function Waiting() {
  const LOOP = 5; // 안내 문장이 바뀌는 간격(초)
  const steps = ["여덟 글자를 하나씩 읽고 있어요", "다섯 기운을 세고 있어요", "풀이를 적고 있어요"];
  return (
    <div style={{ ...cardBox, width: 360, background: PAPER, padding: "10px 24px 34px", textAlign: "center" }}>
      <style>{`
        @keyframes sj-wait-step { 0% { opacity: 0; } 5%, 28% { opacity: 1; } 33.3%, 100% { opacity: 0; } }
        .sj-wait-step { animation: sj-wait-step ${LOOP * 3}s ease infinite both; }
        .sj-wait-still { display: none; }
        @media (prefers-reduced-motion: reduce) {
          .sj-wait-video { display: none; } .sj-wait-still { display: block; }
          .sj-wait-step { animation: none; opacity: 0; } .sj-wait-step:first-child { opacity: 1; }
        }
      `}</style>
      <video className="sj-wait-video" src={`${A}/wait-grind.mp4`} poster={`${A}/wait-grind.jpg`} autoPlay muted loop playsInline preload="auto"
        style={{ display: "block", width: 280, height: 280, margin: "0 auto -26px", mixBlendMode: "multiply" }} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="sj-wait-still" src={`${A}/wait-grind.jpg`} alt="" style={{ width: 280, height: 280, margin: "0 auto -26px", mixBlendMode: "multiply" }} />
      <p style={{ margin: 0, fontFamily: T.serif, fontSize: 21, fontWeight: 700 }}>풀이를 쓰고 있어요</p>
      <div style={{ position: "relative", height: 24, marginTop: 8 }}>
        {steps.map((t, i) => (
          <span key={t} className="sj-wait-step" style={{ position: "absolute", inset: 0, fontSize: 14.5, color: T.ink2, animationDelay: `${i * LOOP}s` }}>{t}</span>
        ))}
      </div>
      <p style={{ margin: "6px 0 0", fontSize: 12.5, color: T.ink3 }}>30초쯤 걸려요</p>
    </div>
  );
}

const cardBox: CSSProperties = { boxSizing: "border-box", boxShadow: "0 12px 34px rgba(31,27,23,0.16)", flex: "none" };

function Gallery({ items, wide = false }: { items: [string, string][]; wide?: boolean }) {
  return (
    <div style={{ ...cardBox, width: "100%", background: PAPER, padding: 18, display: "grid", gridTemplateColumns: `repeat(auto-fill, minmax(${wide ? 190 : 150}px, 1fr))`, gap: 8 }}>
      {items.map(([file, label]) => (
        <figure key={file} style={{ margin: 0, textAlign: "center" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img loading="lazy" src={`${A}/art-${file}.webp`} alt="" style={{ width: "100%", aspectRatio: wide ? "4 / 3" : "1 / 1", objectFit: "contain" }} />
          <figcaption style={{ fontFamily: T.serif, fontSize: 13.5, color: T.ink2 }}>{label}</figcaption>
        </figure>
      ))}
    </div>
  );
}

function Row({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <section style={{ marginTop: 56 }}>
      <h2 style={{ margin: 0, fontFamily: T.serif, fontSize: 20, fontWeight: 700 }}>{title}</h2>
      <p style={{ margin: "4px 0 18px", fontSize: 14, color: T.ink2 }}>{note}</p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 24, alignItems: "flex-start" }}>{children}</div>
    </section>
  );
}

function Side({ stem, branch, name, nickname, faceRight }: { stem: Stem; branch: Branch; name: string; nickname: string; faceRight: boolean }) {
  const flip = FACES_RIGHT.has(branch) !== faceRight;
  return (
    <div style={{ textAlign: "center", minWidth: 0 }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={tinted(stem, branch)} alt="" style={{ width: "100%", maxWidth: 250, aspectRatio: "1 / 1", transform: flip ? "scaleX(-1)" : undefined }} />
      <div style={{ fontSize: 12.5, color: T.ink3 }}>{name}</div>
      <div style={{ fontFamily: T.serif, fontSize: 30, fontWeight: 700, lineHeight: 1.2 }}>{hj(stem, branch)}</div>
      <div style={{ fontSize: 13.5, color: EL[STEM_DATA[stem].element].ink, fontWeight: 700 }}>{nickname}</div>
    </div>
  );
}

function Seal({ text, size }: { text: string; size: number }) {
  return (
    <span aria-hidden style={{
      flex: "none", width: size, height: size, background: `${T.seal} url(${A}/seal-grain.png) center / 100% 100%`, color: "#F6E9DA", borderRadius: 3,
      display: "grid", placeItems: "center", fontFamily: T.brush, fontSize: size * 0.36, lineHeight: 1, writingMode: "vertical-rl",
      transform: "rotate(-3deg)", boxShadow: "inset 0 0 0 2px rgba(246,233,218,0.5)",
    }}>{text}</span>
  );
}

/** 브랜드 표시는 실제 로고만 쓴다 */
function Brand({ light = false }: { light?: boolean }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.svg" alt="술자리" width={24} height={24} style={{ borderRadius: 3 }} />
      <span style={{ fontSize: 11.5, color: light ? "rgba(239,232,216,0.6)" : T.ink3 }}>drinkplace.kr/saju</span>
    </span>
  );
}
