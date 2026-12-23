import { Nav } from "@/components/nav";
import { SajuDogamPage } from "@/components/saju-dogam";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "나의 운 도감 · 오늘의 운 카드",
  description: "하루 한 장 오늘의 운 카드를 뒤집고 60갑자 일진 카드를 모아 보세요. 연속 기록과 배지, 다음 황금 카드가 나올 날까지 한눈에 볼 수 있어요.",
  keywords: ["오늘의 운세 카드", "일진", "60갑자", "운세 도감", "오늘 운세"],
  path: "/saju/dogam",
  kicker: "사주",
});

export default function DogamPage() {
  return (
    <>
      <Nav />
      <main style={{ minHeight: '100dvh', paddingTop: 56 }}>
        <SajuDogamPage />
      </main>
    </>
  );
}
