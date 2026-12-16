import { Nav } from "@/components/nav";
import { SajuGroupPage } from "@/components/saju-group-page";
import { loadGroup } from "@/lib/saju/group-server";
import { groupOgPath, groupTitle } from "@/lib/saju/group";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

/** 단톡방 궁합 방. 미리보기는 누가 들어왔는지만 보이고 결과는 가린다 */
export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const { token } = await params;
  const g = await loadGroup(token);
  if (!g) return { title: "단톡방 궁합", robots: { index: false, follow: false } };
  const title = `${groupTitle(g.title)} 케미, 제일 잘 맞는 둘은 ██`;
  const description = `${g.members.length}명 들어왔어요 · 이름이랑 생일만 넣으면 바로 나와요`;
  const url = `https://drinkplace.kr/saju/group/${token}`;
  const image = `https://drinkplace.kr${groupOgPath(g.title, g.members)}`;
  return {
    title,
    description,
    robots: { index: false },
    alternates: { canonical: url },
    openGraph: { title, description, url, images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image" },
  };
}

export default async function GroupRoomPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const g = await loadGroup(token);
  if (!g) notFound();
  return (
    <>
      <Nav />
      <SajuGroupPage group={g} />
    </>
  );
}
