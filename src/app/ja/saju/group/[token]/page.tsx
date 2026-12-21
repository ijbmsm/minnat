import type { Metadata } from "next";
import { IntlGroupRoomPage, groupRoomMetadata } from "@/components/intl-saju/intl-pages";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  return groupRoomMetadata("ja", (await params).token);
}

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  return <IntlGroupRoomPage lang="ja" token={(await params).token} />;
}
