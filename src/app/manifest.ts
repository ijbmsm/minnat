import type { MetadataRoute } from "next";

/**
 * 웹 앱 매니페스트 (2026-12-20) — 휴대폰에서 "홈 화면에 추가"하면 앱처럼 열린다.
 * 다시 올 길을 하나 더 만든다. 첫 화면은 다시 온 사람에게 "이어 보던 사안"을 보여 준다(lib/story-memory).
 * start_url 의 from=homescreen 은 page_view 의 source 로 남아 홈 화면에서 연 횟수를 센다.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "술자리 — 사주 · 정치 팩트",
    short_name: "술자리",
    description: "무료 사주 풀이와 공유 카드, 공식 처분 기록과 정치 사안의 흐름.",
    start_url: "/?from=homescreen",
    scope: "/",
    display: "standalone",
    background_color: "#17171b",
    theme_color: "#17171b",
    lang: "ko",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-192-maskable.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icon-512-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
