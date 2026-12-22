import { notFound } from "next/navigation";
import { Nav } from "@/components/nav";
import { PaywallDemo } from "./demo";

/**
 * 결제 흐름 점검용 화면 — 미리보기 배포(Vercel preview)·로컬에서만 열린다. 운영에서는 404.
 * 진짜 풀이는 로그인해야 나와서, 로그인 없이 잠금·결제 화면을 폰으로 확인하려고 둔다.
 */
export const metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default function PaywallDemoPage() {
  if (process.env.VERCEL_ENV === "production") notFound();
  return (
    <>
      <Nav />
      <PaywallDemo />
    </>
  );
}
