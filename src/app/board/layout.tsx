import { ClarityMask } from "@/components/clarity-mask";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "게시판",
  description:
    "술자리 게시판 — 정치 사안에 대한 의견을 나누는 공간.",
  path: "/board",
  kicker: "게시판",
});

// 사용자가 쓴 의견이 보이는 곳이라 Clarity 녹화에서 가린다
export default function BoardLayout({ children }: { children: React.ReactNode }) {
  return <ClarityMask>{children}</ClarityMask>;
}
