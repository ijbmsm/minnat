import { notFound } from "next/navigation";
import { Nav } from "@/components/nav";
import { calcSajuServer } from "@/lib/saju/server";
import {
  HANJI, HANJI_PAPER, HANJI_NUMERAL, buildHanjiData, hanjiButton, hanjiVisual, hanjiSpot,
  HanjiCover, HanjiSection, HanjiChapter, HanjiPillars, HanjiIljuAnimal, HanjiStock, HanjiRoast, HanjiRemedy, HanjiAction, HanjiWaiting,
} from "@/components/saju-hanji";
import { SECTIONS } from "./fixture";

/**
 * 사주 디자인 실험실 — 종합 풀이 결과 화면을 로그인·AI 없이 그려 보는 곳. 운영에서는 404.
 * 부품은 운영 화면과 같은 것(components/saju-hanji.tsx)을 쓴다. 여기서 고치면 운영도 같이 바뀐다.
 * 그림과 숫자는 엔진 계산값, 글은 fixture.ts 고정 문장. 다른 사람으로 보려면 ?y=1988&m=11&d=3&h=14&sex=female
 * 기다리는 화면은 ?wait=1
 */
export const metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const num = (v: string | string[] | undefined, d: number) => {
  const n = Number(Array.isArray(v) ? v[0] : v);
  return Number.isFinite(n) && v !== undefined ? n : d;
};

export default async function SajuLabPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (process.env.VERCEL_ENV === "production") notFound();
  const q = await searchParams;
  // 예시 생일은 아무와도 상관없는 날짜 — 공개 저장소라 실제 사람의 생일·시각을 넣지 않는다
  const birth = { y: num(q.y, 2004), m: num(q.m, 3), d: num(q.d, 8), h: num(q.h, 15) };
  const sex = q.sex === "female" ? "female" : "male";
  const data = buildHanjiData(calcSajuServer(birth.y, birth.m, birth.d, birth.h, sex), sex);
  const P = { margin: 0, fontFamily: HANJI.sans, fontSize: 16.5, lineHeight: 1.85, color: HANJI.ink2, wordBreak: "keep-all" } as const;

  return (
    <>
      <Nav />
      <main data-theme="light" style={{ background: HANJI.paperDeep, minHeight: "100dvh", paddingTop: 56, color: HANJI.ink }}>
        <div style={{ maxWidth: HANJI.pageMax, margin: "0 auto", background: HANJI_PAPER, boxShadow: "0 0 60px rgba(31,27,23,0.10)", paddingBottom: 56 }}>
          <HanjiCover data={data} meta={<>홍길동<br />{birth.y}. {birth.m}. {birth.d}. {birth.h}시 · {sex === "male" ? "남" : "여"}</>} />

          <HanjiSection first>
            <HanjiChapter mark="命式" title="타고난 여덟 글자" />
            <div style={{ marginTop: 22 }}><HanjiPillars data={data} /></div>
            <HanjiIljuAnimal data={data} />
            <div style={{ marginTop: 22, display: "flex", gap: 8 }}>
              <button style={{ ...hanjiButton(true), flex: 1 }}>풀이 공유 · PDF</button>
              <button style={hanjiButton(false)}>일주 카드</button>
            </div>
          </HanjiSection>

          <HanjiSection bleed><HanjiStock data={data} /></HanjiSection>
          <HanjiSection><HanjiRoast data={data} /></HanjiSection>

          {q.wait && (
            <HanjiSection>
              <HanjiWaiting title="풀이를 쓰고 있어요" lines={["여덟 글자를 하나씩 읽고 있어요", "다섯 기운을 세고 있어요", "풀이 열 편을 적고 있어요"]} />
            </HanjiSection>
          )}

          {SECTIONS.map((s, i) => {
            const mark = HANJI_NUMERAL[i];
            if (s.label === "처방") {
              return (
                <HanjiSection key={s.id} id={s.id}>
                  <HanjiChapter mark={mark} title="처방" />
                  <div style={{ marginTop: 22 }}>
                    <HanjiRemedy title={s.title} lucky={data.lucky} todo={s.todo}><p style={P}>{s.lead}</p></HanjiRemedy>
                  </div>
                </HanjiSection>
              );
            }
            const spot = hanjiSpot(s.label, data), visual = hanjiVisual(s.label, data);
            return (
              <HanjiSection key={s.id} id={s.id}>
                <div style={{ display: "grid", gridTemplateColumns: spot ? "minmax(0, 1fr) 112px" : "1fr", gap: 10, alignItems: "center" }}>
                  <div>
                    <HanjiChapter mark={mark} title={s.label} />
                    <h2 style={{ margin: "18px 0 0", fontFamily: HANJI.serif, fontSize: 25, fontWeight: 700, lineHeight: 1.42, wordBreak: "keep-all" }}>{s.title}</h2>
                  </div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {spot && <img src={spot} alt="" style={{ width: 124, maxWidth: "none", aspectRatio: "1 / 1", marginRight: -12, justifySelf: "end" }} />}
                </div>
                {visual && <div style={{ marginTop: 24 }}>{visual}</div>}
                <p style={{ ...P, marginTop: visual ? 26 : 16 }}>{s.lead}</p>
                {s.more && <p style={{ ...P, marginTop: 14 }}>{s.more}</p>}
                <HanjiAction>{s.todo}</HanjiAction>
                <details style={{ marginTop: 12 }}>
                  <summary style={{ fontFamily: HANJI.sans, fontSize: 13, color: HANJI.ink3, cursor: "pointer", listStyle: "none" }}>왜 이렇게 봤는지 ▾</summary>
                  <p style={{ margin: "6px 0 0", fontFamily: HANJI.sans, fontSize: 14, lineHeight: 1.7, color: HANJI.ink3 }}>{s.why}</p>
                </details>
              </HanjiSection>
            );
          })}
        </div>
      </main>
    </>
  );
}
