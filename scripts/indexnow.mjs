// IndexNow 알림 — 새로 올라오거나 바뀐 URL 을 Bing·네이버 등에 바로 알린다.
// GitHub Actions(indexnow.yml)가 하루 두 번 돌린다. 설치할 것 없음 (Node 20+ fetch).
// 보내는 건 news-sitemap 의 최근 48시간 기사뿐이다. news-sitemap 은 정본 주소만 담고,
// 구글 noindex(얇은 기사 30일 뒤)는 48시간 안 기사에 해당하지 않는다.
//
//   node scripts/indexnow.mjs            # 보낸다
//   node scripts/indexnow.mjs --dry-run  # 보낼 URL 만 출력
//   INDEXNOW_EXTRA="https://drinkplace.kr/saju/manse https://drinkplace.kr/saju" node scripts/indexnow.mjs
//     # 기사 말고 새로 만들거나 바꾼 페이지도 같이 보낸다 (workflow_dispatch 의 urls 입력)
//   node scripts/indexnow.mjs --extra-only  # INDEXNOW_EXTRA 만 보낸다 (배포 직후 바뀐 페이지, indexnow-deploy.yml)
//
// 키 파일: public/1e6f149cdf60476cfc74867a46b54418.txt (IndexNow 규칙상 공개 파일이다)

const HOST = "drinkplace.kr";
const KEY = "1e6f149cdf60476cfc74867a46b54418";
const KEY_LOCATION = `https://${HOST}/${KEY}.txt`;
// 네이버 서치어드바이저 IndexNow 와 Bing 에 각각 보낸다
const ENDPOINTS = [
  "https://searchadvisor.naver.com/indexnow",
  "https://www.bing.com/indexnow",
];

async function recentUrls() {
  const res = await fetch(`https://${HOST}/news-sitemap.xml`);
  if (!res.ok) throw new Error(`news-sitemap ${res.status}`);
  const xml = await res.text();
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
  return [...new Set(urls)].filter((u) => u.startsWith(`https://${HOST}/`)).slice(0, 10000);
}

/** 손으로 넣은 주소 — 이 사이트 https 주소만 받는다 */
function extraUrls() {
  return (process.env.INDEXNOW_EXTRA ?? "")
    .split(/[\s,]+/)
    .map((u) => u.trim())
    .filter((u) => u.startsWith(`https://${HOST}/`) || u === `https://${HOST}`);
}

async function main() {
  const dry = process.argv.includes("--dry-run");
  const extraOnly = process.argv.includes("--extra-only");
  const urls = [...new Set([...extraUrls(), ...(extraOnly ? [] : await recentUrls())])].slice(0, 10000);
  console.log(`URL ${urls.length}개`);
  if (dry || urls.length === 0) {
    urls.slice(0, 20).forEach((u) => console.log(u));
    return;
  }
  let failed = false;
  for (const ep of ENDPOINTS) {
    const r = await fetch(ep, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ host: HOST, key: KEY, keyLocation: KEY_LOCATION, urlList: urls }),
    });
    console.log(ep, r.status);
    if (r.status >= 400) failed = true;
  }
  if (failed) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
