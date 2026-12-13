import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "게시판",
  description:
    "술자리 게시판 — 정치 이슈에 대한 의견을 나누는 공간.",
  path: "/board",
  kicker: "게시판",
});

export default function BoardLayout({ children }: { children: React.ReactNode }) {
  return children;
}
