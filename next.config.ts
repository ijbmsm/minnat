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
      // 페이앱 결제창 스크립트 (2027 정밀 풀이). 결제창은 lite.payapp.kr 로 폼을 보내 이 탭에서 연다 — docs.payapp.kr/dev_center01.html
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com https://t1.kakaocdn.net https://*.clarity.ms https://lite.payapp.kr",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: https:",
      "font-src 'self' https://fonts.gstatic.com",
      "connect-src 'self' https://*.supabase.co https://www.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com https://*.kakao.com https://*.clarity.ms https://c.bing.com",
      "frame-src 'self' https://*.kakao.com",
      "frame-ancestors 'none'",
    ].join("; "),
  },
];

/** [지울 id, 남길 id] — 2026-12-23 */
const DUPLICATE_POLITICIANS: [string, string][] = [
  ["f6525d56-5ac3-432b-85a7-6c8c066d2dda", "389dc8fb-ef43-4d39-a608-8fef57b6a1dc"], // 김민석
  ["f0490192-d6f2-4451-b346-54c54b2e8e53", "81b07513-307e-4d9a-a0c2-236b0fe105ba"], // 김의겸
  ["b4e32861-9b75-44d8-a55e-b4b3ef9cf92a", "7011c2d8-99e2-448a-a82d-59361716ec44"], // 박찬대
  ["c01292b8-e6f7-4933-92c9-a17833edd6d7", "037c85bd-0f19-40b3-b53e-1df743f6bd3c"], // 조국
  ["da373579-8ed7-4c61-83dd-f436c9ba6f18", "31608594-480e-42a9-bedc-651909e2c60c"], // 진성준
  ["2160e7b1-4f81-49dd-930e-ef9ab493e1a7", "16c48357-e33e-4a0f-a26a-972280699d8b"], // 한민수
];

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
      // 같은 정치인이 두 줄로 들어가 있던 6명(2026-09-16 시드, 이름·직책·정당 모두 같음).
      // 남길 줄로 옮기고 지울 줄의 주소는 영구 이동 — supabase/065-dedupe-politicians.sql
      ...DUPLICATE_POLITICIANS.map(([from, to]) => ({
        source: `/politicians/${from}`,
        destination: `/politicians/${to}`,
        permanent: true,
      })),
      {
        // 기록 탐색(/explore)은 2026-12-17 에 걷어냈다. 옛 기록별 점수로 최근 기록만 읽어
        // 버블맵·타임라인이 늘 비어 있었고, 하던 일은 /issues 필터와 /politics 진영판이 한다.
        source: "/explore",
        destination: "/issues",
        permanent: true,
      },
      {
        // 정치 브리핑 메일 실험은 2026-12-22 에 접었다 (메일 발송 계정 준비가 어려워 사용자 결정)
        source: "/brief/:path*",
        destination: "/politics",
        permanent: false,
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
        // Pretendard 서브셋은 파일명이 버전에 묶여 있어 내용이 바뀌지 않는다
        source: "/fonts/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
};

export default nextConfig;
