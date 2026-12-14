import { buildSitemapParts } from "@/lib/sitemap-entries";

/**
 * 핵심 사이트맵 — 첫 화면·목록·사안·정치인·사주 같은 착지 페이지만 (개별 이슈 기사 제외).
 * sitemap.xml 에도 같은 주소가 다 들어 있다. 이 지도는 서치 콘솔에서 따로 제출해
 * 중요한 페이지의 색인 현황을 이슈 수천 건과 섞지 않고 보기 위한 것이다.
 */
export const revalidate = 3600;

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET(): Promise<Response> {
  const { core } = await buildSitemapParts();
  const urls = core
    .map((e) => {
      const lastmod = e.lastModified
        ? `<lastmod>${new Date(e.lastModified).toISOString()}</lastmod>`
        : "";
      return `<url><loc>${escapeXml(e.url)}</loc>${lastmod}</url>`;
    })
    .join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
