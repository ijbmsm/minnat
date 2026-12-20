import type { MetadataRoute } from "next";

const PRIVATE = ["/api/", "/admin/", "/auth/", "/mypage/", "/report/"];
// 공유 카드 이미지는 /api 아래에 있다. 트위터 등 robots 를 지키는 미리보기 봇이 읽을 수 있게 연다
// 공개 만세력 API·MCP 도 연다 — AI 답변 엔진(ChatGPT-User 등)이 사용자 대신 불러 계산하고 출처 링크를 남기게 (/developers)
const PUBLIC_API = ["/api/og", "/api/saju/og", "/api/v1/", "/api/mcp"];

/**
 * AI 검색·답변 엔진 크롤러. 막지 않을 뿐 아니라 이름을 적어 명시적으로 연다 —
 * 일부 운영자는 "*" 규칙과 별도로 자기 이름의 규칙을 먼저 찾는다.
 * 학습용(GPTBot·ClaudeBot·Google-Extended 등)도 연다: 답변 엔진이 우리 기록을 출처로 인용하게 하려는 게 목적이다.
 */
const AI_AGENTS = [
  "OAI-SearchBot", "ChatGPT-User", "GPTBot",
  "Claude-SearchBot", "Claude-User", "ClaudeBot",
  "PerplexityBot", "Perplexity-User",
  "Google-Extended", "Applebot", "Applebot-Extended",
  "Bingbot", "DuckAssistBot", "MistralAI-User", "cohere-ai",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: ["/", ...PUBLIC_API], disallow: PRIVATE },
      // 네이버(Yeti)·다음(Daum) 국내 검색
      { userAgent: ["Yeti", "Daum"], allow: ["/", ...PUBLIC_API], disallow: PRIVATE },
      { userAgent: AI_AGENTS, allow: ["/", ...PUBLIC_API], disallow: PRIVATE },
    ],
    sitemap: [
      "https://drinkplace.kr/sitemap.xml",
      "https://drinkplace.kr/sitemap-core.xml",
      "https://drinkplace.kr/news-sitemap.xml",
      "https://drinkplace.kr/rss.xml",
    ],
  };
}
