import { notFound } from "next/navigation";
import { Nav } from "@/components/nav";
import { ReadingTailDemo } from "./demo";

/**
 * 풀이 끝부분(처방·행운 카드·버튼 줄·다음 풀이) 점검 화면 — 미리보기 배포·로컬에서만 열린다. 운영에서는 404.
 * 진짜 풀이는 로그인하고 AI 를 써야 나와서, 같은 화면을 돈 안 쓰고 폰·PC 로 찍어 보려고 둔다.
 */
export const metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default function ReadingTailDemoPage() {
  if (process.env.VERCEL_ENV === "production") notFound();
  return (
    <>
      <Nav />
      <ReadingTailDemo />
    </>
  );
}
