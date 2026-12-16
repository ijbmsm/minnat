import { Nav } from "@/components/nav";
import { SajuCompatInvitePage } from "@/components/saju-compat-invite-page";
import { loadInvite, publicInviteView } from "@/lib/saju/invite-server";
import { chemiTeaserTitle, chemiOgPath } from "@/lib/saju/chemi";
import { iljuCard } from "@/lib/saju/ilju";
import type { Stem, Branch } from "@/lib/saju/constants";
import { createClient } from "@/lib/supabase/server";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

/**
 * 궁합 초대 랜딩 (P2-5). 메타데이터는 요청 시점에 초대 row 로 생성 — 카톡·인스타 크롤러가 읽는다.
 * 카드·메타 어디에도 생년월일시는 없다 (일주·오행·후킹 문장만).
 */
export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const { token } = await params;
  const inv = await loadInvite(token);
  if (!inv) return { title: "궁합 초대", robots: { index: false, follow: false } };
  const v = publicInviteView(inv);
  // 결론(%)은 가린다 — 받은 사람이 눌러서 생일을 넣어야 보인다
  const title = chemiTeaserTitle(v.inviter.name);
  const nick = iljuCard(v.inviter.stem as Stem, v.inviter.branch as Branch).nickname;
  const ogImage = `https://drinkplace.kr${chemiOgPath(v.inviter.stem, v.inviter.branch, v.inviter.name)}`;
  const url = `https://drinkplace.kr/saju/compat/i/${token}`;
  return {
    title,
    description: `${nick} ${v.inviter.stem}${v.inviter.branch}일주 · 생일 넣으면 바로 나와요`,
    robots: { index: false },
    alternates: { canonical: url },
    openGraph: {
      title,
      description: `${nick} ${v.inviter.stem}${v.inviter.branch}일주 · 생일 넣으면 바로 나와요`,
      url,
      images: [{ url: ogImage, width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image" },
  };
}

export default async function CompatInviteRoute({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const inv = await loadInvite(token);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const view = inv ? publicInviteView(inv) : null;
  const isInviter = !!inv && !!user && inv.inviter_id === user.id;

  return (
    <>
      <Nav />
      <SajuCompatInvitePage token={token} invite={view} loggedIn={!!user} isInviter={isInviter} />
    </>
  );
}
