import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-DNS-Prefetch-Control", value: "on" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      // 구글 애널리틱스(gtag) 스크립트와 수집 요청. 빠져 있어 GA 가 한 건도 못 보냈다 (2026-12-13)
      // 카카오톡 공유 SDK (키가 있을 때만 불러온다 — src/lib/kakao.ts)
      // Microsoft Clarity (프로젝트 ID 가 있을 때만 — src/lib/clarity.ts). 태그는 www.clarity.ms, 본체는 scripts.clarity.ms
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com https://t1.kakaocdn.net https://*.clarity.ms",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: https:",
      "font-src 'self' https://fonts.gstatic.com",
      "connect-src 'self' https://*.supabase.co https://www.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com https://*.kakao.com https://*.clarity.ms https://c.bing.com",
      "frame-src 'self' https://*.kakao.com",
      "frame-ancestors 'none'",
    ].join("; "),
  },
];

/** /brief 신청 화면이 같은 사이트 안에서 메일 예시(/api/brief/preview)를 iframe 으로 띄운다. 그 주소만 같은 출처 액자를 허용 */
const sameOriginFrameHeaders = securityHeaders.map((h) =>
  h.key === "X-Frame-Options"
    ? { key: h.key, value: "SAMEORIGIN" }
    : h.key === "Content-Security-Policy"
      ? { key: h.key, value: h.value.replace("frame-ancestors 'none'", "frame-ancestors 'self'") }
      : h,
);

const nextConfig: NextConfig = {
  // www 는 정본(drinkplace.kr)으로 영구 이동. 둘 다 200 이면 같은 문서가 두 주소로 잡힌다.
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.drinkplace.kr" }],
        destination: "https://drinkplace.kr/:path*",
        permanent: true,
      },
      {
        // 기록 탐색(/explore)은 2026-12-17 에 걷어냈다. 옛 기록별 점수로 최근 기록만 읽어
        // 버블맵·타임라인이 늘 비어 있었고, 하던 일은 /issues 필터와 /politics 진영판이 한다.
        source: "/explore",
        destination: "/issues",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
      {
        source: "/api/brief/preview",
        headers: sameOriginFrameHeaders,
      },
      {
        // Pretendard 서브셋은 파일명이 버전에 묶여 있어 내용이 바뀌지 않는다
        source: "/fonts/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
};

export default nextConfig;
