import type { Metadata, Viewport } from "next";
import { SajuFooter, SiteFooter } from "@/components/site-footer";
import { FooterSwitch } from "@/components/footer-switch";
import { Geist, Geist_Mono, Noto_Serif_KR, IBM_Plex_Mono } from "next/font/google";
import { PublicAnalytics } from "@/components/public-analytics";
import { OrganizationJsonLd, WebsiteJsonLd } from "@/components/json-ld";
import { PoliticsSubNav } from "@/components/politics-subnav";
import { PageViewTracker } from "@/components/page-view-tracker";
import { ClarityScript } from "@/components/clarity-script";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// 굵기를 6개 나열하면 빌드 때 한글 조각 파일을 굵기마다(×6) 내려받다가 하나라도 실패하면 배포가 깨졌다
// (2026-12-13 운영 빌드 2번 실패). 가변 폰트 한 벌로 받으면 내려받는 파일이 1/6 이고 굵기는 그대로 다 쓴다.
const notoSerifKR = Noto_Serif_KR({
  variable: "--font-noto-serif-kr",
  subsets: ["latin"],
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  variable: "--font-ibm-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
});

const GA_ID = process.env.NEXT_PUBLIC_GA_ID?.trim();

export const metadata: Metadata = {
  metadataBase: new URL("https://drinkplace.kr"),
  title: {
    default: "술자리 — 정치 · 사주",
    template: "%s — 술자리",
  },
  description:
    "술자리에서 나누는 두 가지 주제 — 공식 처분 기록으로 보는 정치 사안과 무료 사주팔자 풀이.",
  keywords: ["정치", "정치 사안", "공식 처분", "팩트체크", "국회", "정치인 기록", "사주", "무료 사주"],
  openGraph: {
    title: "술자리 — 정치 · 사주",
    description: "술자리에서 나누는 두 가지 주제 — 정치 팩트와 사주팔자",
    siteName: "술자리",
    locale: "ko_KR",
    type: "website",
    url: "https://drinkplace.kr",
    images: [{ url: "/api/og/card?title=%EC%88%A0%EC%9E%90%EB%A6%AC%20%E2%80%94%20%EC%A0%95%EC%B9%98%20%C2%B7%20%EC%82%AC%EC%A3%BC", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "술자리 — 정치 · 사주",
    description: "술자리에서 나누는 두 가지 주제 — 정치 팩트와 사주팔자",
  },
  // canonical 은 페이지마다 지정한다. 여기에 두면 모든 하위 페이지가 홈을 정본으로
  // 선언해 색인에서 빠진다 (2026-09-17 수정).
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
    other: [
      { url: "/icon-192-maskable.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512-maskable.png", sizes: "512x512", type: "image/png" },
    ],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

// 주소창·상태 표시줄 색 — 기기 테마를 따른다 (사용자가 고른 테마와 다를 때는 테마 스크립트가 맞춘다)
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f5f7" },
    { media: "(prefers-color-scheme: dark)", color: "#17171b" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ko"
      // data-theme 은 그리기 전에 테마 스크립트가 붙인다 — 서버 HTML 과 달라도 경고하지 않게
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${notoSerifKR.variable} ${ibmPlexMono.variable} h-full antialiased`}
    >
      <head>
        {/* 테마: 저장된 선택(라이트·다크) → 없으면 기기 설정. 첫 그림 전에 붙여 깜빡임이 없다 */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        {/* Pretendard 동적 서브셋 — 92개 조각에 unicode-range 가 걸려 있어
            브라우저가 실제로 쓰는 글자 범위만 받아간다 (보통 50~120KB). self-host. */}
        <link rel="stylesheet" href="/fonts/pretendard/pretendard.css" />
      </head>
      <body className="min-h-full bg-canvas text-fg">
        <OrganizationJsonLd />
        <WebsiteJsonLd />
        <PoliticsSubNav />
        {children}
        <FooterSwitch saju={<SajuFooter />}><SiteFooter /></FooterSwitch>
        <PageViewTracker />
        <ClarityScript />
      </body>
      {/* Vercel 에 넣은 값 끝에 공백이 붙어 있어 gtag 주소가 깨졌다 (2026-12-13) — trim 한다 */}
      {GA_ID && <PublicAnalytics gaId={GA_ID} />}
    </html>
  );
}
