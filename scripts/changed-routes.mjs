// 배포된 커밋에서 바뀐 파일 → 다시 알릴 페이지 주소.
// IndexNow 는 "바뀐 주소만" 보내라고 하므로, 페이지 파일(src/app/**)이 바뀐 경로만 고른다.
// 공통 부품(src/components, src/lib)이나 layout 만 바뀐 배포는 고르지 않는다 (모든 쪽이 바뀐 셈이라 알림이 무의미).
//
//   node scripts/changed-routes.mjs <바뀐 파일...>   # 사이트맵에 있는 주소만 한 줄씩 출력

const HOST = "drinkplace.kr";
const PRIVATE = ["/api", "/admin", "/auth", "/mypage", "/report", "/board/write"];
// 동적 경로([x])는 사이트맵에서 그 앞부분으로 시작하는 주소로 펼치되, 이보다 많으면 건너뛴다 (기사 수천 건 등)
export const MAX_EXPAND = 100;

/** src/app 아래 바뀐 파일 → 경로 (예: "src/app/stories/(list)/one-sided/page.tsx" → "/stories/one-sided") */
export function routesFromChangedFiles(files) {
  const exact = new Set();
  const prefixes = new Set();
  for (const f of files) {
    const m = /^src\/app\/(.*)$/.exec(f.trim());
    if (!m) continue;
    const parts = m[1].split("/");
    const file = parts.pop();
    // 페이지 파일만 본다. route.ts(API·llms.txt)·robots.ts·layout(모든 쪽에 걸침)은 고르지 않는다
    if (!/^page\.(tsx|ts|jsx|js|mdx)$/.test(file)) continue;
    // 경로 묶음 (list) 은 주소에 안 나온다, _로 시작하는 폴더는 경로가 아니다
    const segs = parts.filter((s) => !/^\(.*\)$/.test(s));
    if (segs.some((s) => s.startsWith("_") || s.startsWith("@"))) continue;
    const dyn = segs.findIndex((s) => s.startsWith("["));
    const staticSegs = dyn === -1 ? segs : segs.slice(0, dyn);
    const path = "/" + staticSegs.join("/");
    if (PRIVATE.some((p) => path === p || path.startsWith(p + "/"))) continue;
    if (dyn === -1) exact.add(path === "/" ? "" : path);
    else prefixes.add(path === "/" ? "" : path);
  }
  return { exact: [...exact], prefixes: [...prefixes] };
}

/** 사이트맵에 실제로 있는 주소만 남긴다 (noindex·비공개 페이지를 알리지 않으려고) */
export function pickUrls({ exact, prefixes }, sitemapUrls) {
  const base = `https://${HOST}`;
  const inMap = new Set(sitemapUrls.map((u) => u.replace(/\/$/, "")));
  const out = new Set();
  for (const p of exact) if (inMap.has(base + p)) out.add(base + p);
  for (const p of prefixes) {
    const head = base + p + "/";
    const hits = [...inMap].filter((u) => u.startsWith(head));
    if (hits.length <= MAX_EXPAND) hits.forEach((u) => out.add(u));
  }
  return [...out].sort();
}

async function sitemapUrls() {
  const res = await fetch(`https://${HOST}/sitemap-core.xml`);
  if (!res.ok) throw new Error(`sitemap-core ${res.status}`);
  const xml = await res.text();
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => decodeURI(m[1].trim()));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const files = process.argv.slice(2);
  const routes = routesFromChangedFiles(files);
  if (routes.exact.length || routes.prefixes.length) {
    const urls = pickUrls(routes, await sitemapUrls());
    urls.forEach((u) => console.log(encodeURI(u)));
  }
}
