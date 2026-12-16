import { jsonLd, SITE_URL, SITE_NAME } from "@/lib/seo";

export function OrganizationJsonLd() {
  const data = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: "술자리",
    // "술자리"는 일반 명사라 검색·AI 답변이 브랜드로 묶지 못한다. 도메인 이름을 함께 알려 준다.
    alternateName: ["drinkplace", "drinkplace.kr"],
    url: "https://drinkplace.kr",
    description: "대한민국 정치 사안을 검찰 기소·법원 판결·윤리위 징계 같은 공식 처분과 원문 출처 중심으로 기록하고, 전통 명리학 계산 기반의 무료 사주 풀이를 제공하는 사이트.",
    foundingDate: "2026",
    logo: { "@type": "ImageObject", url: `${SITE_URL}/icon-512.png`, width: 512, height: 512 },
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: jsonLd(data) }}
    />
  );
}

export function WebsiteJsonLd() {
  const data = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    name: "술자리",
    alternateName: ["drinkplace", "drinkplace.kr"],
    url: "https://drinkplace.kr",
    description: "공식 처분 기록으로 보는 대한민국 정치 사안, 그리고 무료 사주 풀이",
    inLanguage: "ko-KR",
    publisher: { "@id": `${SITE_URL}/#organization` },
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: jsonLd(data) }}
    />
  );
}

export function BreadcrumbJsonLd({ items }: { items: { name: string; url: string }[] }) {
  const data = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: item.url,
    })),
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: jsonLd(data) }}
    />
  );
}

const PUBLISHER = {
  "@type": "Organization",
  name: SITE_NAME,
  url: SITE_URL,
  logo: { "@type": "ImageObject", url: `${SITE_URL}/icon-512.png`, width: 512, height: 512 },
};

export function ArticleJsonLd({
  title,
  description,
  datePublished,
  dateModified,
  url,
  image,
  section,
  about,
  citations,
}: {
  title: string;
  description: string;
  datePublished: string;
  dateModified?: string;
  url: string;
  image?: string;
  section?: string;
  /** 기사·사안이 다루는 사람 — 이름과 역할만 (평가어 없이) */
  about?: { name: string; role?: string }[];
  /** 근거 기사 — 원문 주소가 있는 것만 */
  citations?: { title: string; url: string; publisher?: string; date?: string }[];
}) {
  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: title.slice(0, 110),
    description,
    datePublished,
    dateModified: dateModified ?? datePublished,
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    author: { "@type": "Organization", name: SITE_NAME, url: SITE_URL },
    publisher: PUBLISHER,
    inLanguage: "ko-KR",
    isAccessibleForFree: true,
  };
  if (image) data.image = [image];
  if (section) data.articleSection = section;
  if (about?.length) {
    data.about = about.map((p) => ({
      "@type": "Person",
      name: p.name,
      ...(p.role ? { description: p.role } : {}),
    }));
  }
  if (citations?.length) {
    data.citation = citations.map((c) => ({
      "@type": "NewsArticle",
      headline: c.title,
      url: c.url,
      ...(c.publisher ? { publisher: { "@type": "Organization", name: c.publisher } } : {}),
      ...(c.date ? { datePublished: c.date } : {}),
    }));
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: jsonLd(data) }}
    />
  );
}

/** 목록 페이지 — 화면엔 앞 몇 개만 그려도 크롤러는 전체 주소를 받는다 */
export function ItemListJsonLd({
  name,
  url,
  items,
}: {
  name: string;
  url: string;
  items: { name: string; url: string }[];
}) {
  const data = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    url,
    numberOfItems: items.length,
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      url: it.url,
    })),
  };
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: jsonLd(data) }}
    />
  );
}

export function PersonJsonLd({
  name,
  jobTitle,
  affiliation,
  url,
  description,
}: {
  name: string;
  jobTitle?: string;
  affiliation?: string;
  url: string;
  description?: string;
}) {
  const person: Record<string, unknown> = {
    "@type": "Person",
    "@id": `${url}#person`,
    name,
    url,
  };
  if (jobTitle) person.jobTitle = jobTitle;
  if (affiliation) {
    person.affiliation = { "@type": "Organization", name: affiliation };
    person.memberOf = { "@type": "Organization", name: affiliation };
  }
  // 구글이 인물 페이지로 읽는 형식(ProfilePage). 사람 자체는 mainEntity 로 건다.
  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    "@id": url,
    url,
    name: `${name} 기록`,
    inLanguage: "ko-KR",
    isPartOf: { "@id": `${SITE_URL}/#website` },
    mainEntity: person,
  };
  if (description) data.description = description;

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: jsonLd(data) }}
    />
  );
}

export function WebApplicationJsonLd({
  name,
  description,
  url,
}: {
  name: string;
  description: string;
  url: string;
}) {
  const data = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name,
    description,
    url,
    applicationCategory: "LifestyleApplication",
    operatingSystem: "Web",
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: "0", priceCurrency: "KRW" },
    inLanguage: "ko-KR",
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: jsonLd(data) }}
    />
  );
}

export function FaqPageJsonLd({
  items,
}: {
  items: { question: string; answer: string }[];
}) {
  const data = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: jsonLd(data) }}
    />
  );
}

export function DatasetJsonLd({
  name,
  description,
}: {
  name: string;
  description: string;
}) {
  const data = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name,
    description,
    creator: { "@type": "Organization", name: "술자리", url: "https://drinkplace.kr" },
    license: "https://drinkplace.kr/about",
    inLanguage: "ko-KR",
    isAccessibleForFree: true,
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: jsonLd(data) }}
    />
  );
}
