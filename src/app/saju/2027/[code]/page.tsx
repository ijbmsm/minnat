import { Nav } from "@/components/nav";
import { SajuWrappedPage } from "@/components/saju-wrapped-page";
import { iljuCard } from "@/lib/saju/ilju";
import { parseWrappedCode, wrappedLines, wrappedOgPath } from "@/lib/saju/wrapped";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

/** 공유된 2027 카드. 주소에는 계산이 끝난 숫자 코드만 있다 (생일 없음) */
export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const { code } = await params;
  const w = parseWrappedCode(decodeURIComponent(code));
  if (!w) return { title: "내 2027", robots: { index: false, follow: false } };
  const l = wrappedLines(w);
  const c = iljuCard(w.stem, w.branch);
  const title = `${c.nickname}의 2027 키워드는 '${l.keyword}'`;
  const description = "좋은 달 둘이랑 일·돈·연애도 나와요. 생일만 넣으면 내 것도 바로 볼 수 있어요.";
  const url = `https://drinkplace.kr/saju/2027/${code}`;
  const image = `https://drinkplace.kr${wrappedOgPath(code, 1, "og")}`;
  return {
    title,
    description,
    robots: { index: false },
    alternates: { canonical: url },
    openGraph: { title, description, url, images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image" },
  };
}

export default async function Wrapped2027CodePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const raw = decodeURIComponent(code);
  if (!parseWrappedCode(raw)) notFound();
  return (
    <>
      <Nav />
      <SajuWrappedPage code={raw} />
    </>
  );
}
