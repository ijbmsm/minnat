"use client";

import { StoryPage, type StoryPageVariant } from "./story-page";
import type { Storyline } from "@/types";

/** 큰 이슈 읽기 화면 — 정치 사안과 같은 흐름 화면에 글자만 바꿔 쓴다 (함수 prop 은 서버에서 못 넘기므로 여기서 만든다) */
export function BigStoryPage({ story, category, evidence }: { story: Storyline; category: string; evidence: string }) {
  const variant: StoryPageVariant = {
    backHref: "/big",
    backLabel: "큰 이슈",
    sidesLabel: "엇갈리는 시각",
    closedLabel: "지난 일",
    kicker: category,
    evidence,
    offTopicLabel: (n) => `검색어만 겹친 다른 일 기사 ${n}건`,
    restLabel: (n) => `흐름에 넣지 않은 같은 일 기사 ${n}건`,
  };
  return <StoryPage story={story} variant={variant} />;
}
