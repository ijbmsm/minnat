import { listRadarIssues } from "@/lib/radar";

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

export const revalidate = 600;

export async function GET(): Promise<Response> {
  let issues: Awaited<ReturnType<typeof listRadarIssues>> = [];
  try {
    issues = await listRadarIssues(50);
  } catch {
    issues = [];
  }
  issues.sort((a, b) => b.first_seen_at.localeCompare(a.first_seen_at));
  const items = issues
    .map((i) => {
      const link = `https://drinkplace.kr/now/${i.slug}`;
      const desc = [i.explain.summary, ...i.explain.what.map((s) => s.text)].filter(Boolean).join(" ");
      return `
    <item>
      <title>${esc(i.explain.headline || i.title)}</title>
      <link>${link}</link>
      <description>${esc(desc)}</description>
      <category>${esc(i.section)}</category>
      <pubDate>${new Date(i.first_seen_at).toUTCString()}</pubDate>
      <guid isPermaLink="true">${link}</guid>
    </item>`;
    })
    .join("");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>술자리 — 지금 뜨는 이슈</title>
    <link>https://drinkplace.kr/now</link>
    <description>여러 곳에서 동시에 화제가 된 일을 기사로 확인해 무슨 일이고 왜 화제인지 정리합니다.</description>
    <language>ko</language>
    <atom:link href="https://drinkplace.kr/now/rss.xml" rel="self" type="application/rss+xml"/>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
    ${items}
  </channel>
</rss>`;
  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600",
    },
  });
}
