import Link from "next/link";
import { Nav } from "@/components/nav";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "페이지를 찾을 수 없습니다",
  robots: { index: false },
};

export default function NotFound() {
  return (
    <>
      <Nav />
      <main className="flex min-h-[80dvh] flex-col items-center justify-center px-4">
        <h1 className="mb-2 text-6xl font-bold tabular-nums text-fg-2">404</h1>
        <p className="mb-6 text-sm text-fg-2">페이지를 찾을 수 없습니다.</p>
        <Link
          href="/politics"
          className="rounded-lg border border-line px-5 py-2 text-sm text-fg-2 transition-colors hover:border-line-strong hover:text-white"
        >
          정치 사안 보러 가기
        </Link>
      </main>
    </>
  );
}
