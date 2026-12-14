import { createPublicClient } from "@/lib/supabase/public";

/**
 * 뉴스 사이트맵 — 최근 48시간 안에 올라온 이슈만 (구글 뉴스 사이트맵 규칙: 2일 이내, 1000건 이하).
 * 큰 sitemap.xml 은 5천 개가 넘어 검색엔진이 다시 읽는 주기가 길다. 새 기사만 담은 작은 지도를 따로 둬서
 * 크롤러가 오늘 올라온 기록을 빨리 찾게 한다. robots.txt 의 Sitemap 줄에 같이 적는다.
 */
export const revalidate = 900;

const SITE = "https://drinkplace.kr";
const WINDOW_MS = 48 * 60 * 60 * 1000;

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

type Row = { id: string; title: string | null; created_at: string };

export async function GET(): Promise<Response> {
  let rows: Row[] = [];
  try {
    const since = new Date(Date.now() - WINDOW_MS).toISOString();
    const { data, error } = await createPublicClient()
      .from("issues")
      .select("id, title, created_at")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(1000);
    if (error) throw error;
    rows = (data ?? []).filter((r) => r.title);
  } catch (e) {
    // 비어 있는 사이트맵도 유효하다 — 실패로 5xx 를 내면 검색엔진이 사이트맵 자체를 의심한다
    console.warn("news-sitemap: DB 조회 실패, 빈 목록 반환", e);
  }

  const urls = rows
    .map(
      (r) => `
  <url>
    <loc>${SITE}/issues/${r.id}</loc>
    <lastmod>${new Date(r.created_at).toISOString()}</lastmod>
    <news:news>
      <news:publication>
        <news:name>술자리</news:name>
        <news:language>ko</news:language>
      </news:publication>
      <news:publication_date>${new Date(r.created_at).toISOString()}</news:publication_date>
      <news:title>${escapeXml(r.title!)}</news:title>
    </news:news>
  </url>`,
    )
    .join("");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">${urls}
</urlset>
`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600",
    },
  });
}
