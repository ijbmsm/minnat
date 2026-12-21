import type { Metadata } from "next";

export const SITE_URL = "https://drinkplace.kr";
export const SITE_NAME = "술자리";

/**
 * 페이지 메타데이터 — canonical·Open Graph·트위터 카드를 한 번에 맞춘다.
 *
 * 루트 layout 의 openGraph/twitter 는 하위 페이지가 덮어쓰지 않으면 그대로 물려받는다.
 * 그래서 사안 목록·사주 페이지 공유 미리보기가 og:url=홈, 제목=사이트 제목으로 나갔다 (2026-12-13 점검).
 * 공유 카드와 AI 검색이 읽는 제목·주소가 페이지마다 맞도록 모든 공개 페이지가 이걸 쓴다.
 */
export function pageMeta({
  title,
  description,
  path,
  type = "website",
  image,
  kicker,
  keywords,
  publishedTime,
  modifiedTime,
  noindex,
  canonicalPath,
  googleNoindex,
  languages,
  locale = "ko_KR",
  ogBrand,
  titleAbsolute,
}: {
  /** layout 의 template("%s — 술자리")이 붙기 전 제목 */
  title: string;
  description: string;
  /** "/stories/abc" 처럼 사이트 안 경로. 홈은 "/" */
  path: string;
  type?: "website" | "article";
  /** 없으면 /api/og/card 로 제목 카드를 그린다 */
  image?: { url: string; width: number; height: number };
  /** 제목 카드 위쪽 작은 글씨 ("사건 추적", "사주") */
  kicker?: string;
  keywords?: string[];
  publishedTime?: string;
  modifiedTime?: string;
  /** 검색 결과에서 빼되 링크는 따라가게 한다 */
  noindex?: boolean;
  /** 같은 내용을 대표하는 다른 페이지가 있을 때 그 경로 (없으면 path) */
  canonicalPath?: string;
  /** 구글 검색에서만 빼고 다른 검색엔진(네이버 등)에는 그대로 둔다 — lib/index-policy */
  googleNoindex?: boolean;
  /** hreflang — { ko: "/saju", en: "/en/saju", "x-default": … } 처럼 사이트 안 경로 */
  languages?: Record<string, string>;
  /** og:locale (기본 ko_KR) */
  locale?: string;
  /** 제목 카드 위쪽 사이트 이름 (기본 "술자리"). 해외용 화면은 한글 이름 대신 쓴다 */
  ogBrand?: string;
  /** layout 의 "— 술자리" 꼬리를 붙이지 않는다 (해외용 화면: 제목에 자기 이름이 이미 있다) */
  titleAbsolute?: boolean;
}): Metadata {
  const url = path === "/" ? SITE_URL : `${SITE_URL}${path}`;
  const img = image ?? {
    url: ogImageUrl(title, kicker, ogBrand),
    width: 1200,
    height: 630,
  };
  const og = {
    title,
    description,
    url,
    siteName: SITE_NAME,
    locale,
    images: [{ ...img, alt: title }],
  };
  return {
    title: titleAbsolute ? { absolute: title } : title,
    description,
    ...(keywords ? { keywords } : {}),
    alternates: {
      canonical: canonicalPath ? `${SITE_URL}${canonicalPath}` : url,
      ...(languages
        ? { languages: Object.fromEntries(Object.entries(languages).map(([k, v]) => [k, `${SITE_URL}${v}`])) }
        : {}),
    },
    openGraph:
      type === "article"
        ? {
            ...og,
            type: "article",
            ...(publishedTime ? { publishedTime } : {}),
            ...(modifiedTime ? { modifiedTime } : {}),
          }
        : { ...og, type: "website" },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [img.url],
    },
    ...(noindex
      ? { robots: { index: false, follow: true } }
      : googleNoindex
        ? { robots: { index: true, follow: true, googleBot: { index: false, follow: true } } }
        : {}),
  };
}

export function ogImageUrl(title: string, kicker?: string, brand?: string): string {
  const q = new URLSearchParams({ title: title.slice(0, 80) });
  if (kicker) q.set("kicker", kicker.slice(0, 20));
  if (brand) q.set("brand", brand.slice(0, 24));
  return `${SITE_URL}/api/og/card?${q.toString()}`;
}

/** JSON-LD 를 <script> 안에 넣을 때 "</script>" 로 태그가 끊기지 않게 < 를 이스케이프한다 */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
