import Link from "next/link";
import { HANJI, HANJI_TYPE, HanjiNote, smallAnimal } from "@/components/saju-hanji";
import { SAMJAE_PATH, TTI, ttiPagePath } from "@/lib/saju/zodiac-year";

/**
 * 열두 띠 고르는 칸 — 2027 운세 카드 첫 화면·띠별 운세·삼재 화면이 같이 쓴다 (한지 디자인, 2026-12-24).
 * 낱칸마다 테두리를 치지 않고 수묵 띠 그림과 이름만 둔다. 지금 보고 있는 띠는 먹색 이름 + 밑줄.
 */
export function TtiLinks({ year, current, samjae = true }: { year: number; current?: string; samjae?: boolean }) {
  return (
    <>
      <div className="grid grid-cols-4 min-[761px]:grid-cols-6" style={{ gap: "18px 6px", marginTop: 20 }}>
        {TTI.map((t) => {
          const on = t.slug === current;
          return (
            <Link key={t.slug} href={ttiPagePath(year, t.slug)} aria-current={on ? "page" : undefined}
              style={{ display: "block", minWidth: 0, textAlign: "center", textDecoration: "none", color: HANJI.ink }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={smallAnimal(t.branch)} alt="" width={128} height={128} loading="lazy" style={{ display: "block", width: 56, height: 56, margin: "0 auto", objectFit: "contain" }} />
              <span style={{ ...HANJI_TYPE.desc, display: "inline-block", marginTop: 6, color: on ? HANJI.ink : HANJI.ink2, fontWeight: on ? 700 : 400,
                borderBottom: on ? `1px solid ${HANJI.seal}` : "1px solid transparent" }}>{t.name}</span>
            </Link>
          );
        })}
      </div>
      {samjae && (
        <HanjiNote style={{ marginTop: 22 }}>
          {year}년에 삼재인 띠가 궁금하다면{" "}
          <Link href={SAMJAE_PATH(year)} style={{ color: HANJI.ink, fontWeight: 600, textUnderlineOffset: 3 }}>{year} 삼재 띠 보기</Link>
        </HanjiNote>
      )}
    </>
  );
}
