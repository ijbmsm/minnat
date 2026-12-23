import { Nav } from "@/components/nav";
import { SajuGroupPage } from "@/components/saju-group-page";
import { pageMeta } from "@/lib/seo";
import { exampleGroup } from "@/lib/saju/group-server";
import { hreflang } from "@/lib/saju/intl/locale";

export const metadata = pageMeta({
  title: "단톡방 궁합 — 제일 잘 맞는 둘, 지뢰 조합, 오늘 술값",
  description: "3명부터 8명까지 생일만 넣으면 단톡방 사람들 사주 궁합과 인도식 36점 궁합이 한 번에 나와요. 로그인 없이 무료예요.",
  path: "/saju/group",
  kicker: "사주",
  languages: hreflang("group", "/saju/group"),
  keywords: ["단톡방 궁합", "친구 궁합", "그룹 궁합", "여러 명 궁합", "사주 궁합", "인도 궁합", "쿤달리 궁합", "36점 궁합"],
});

export default function GroupNewPage() {
  return (
    <>
      <Nav />
      <SajuGroupPage group={null} example={exampleGroup()} />
    </>
  );
}
