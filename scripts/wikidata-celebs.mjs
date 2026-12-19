#!/usr/bin/env node
/**
 * 일주 페이지 "이 일주로 태어난 사람들" 데이터 — Wikidata(CC0)에서 한 번 내려받아 정적 JSON 으로 둔다.
 * 실행 시 API 비용 0, 화면은 이 파일만 읽는다.
 *
 * 고르는 기준
 * - 대한민국 국적(P27=Q884) 사람, 직업이 연예·스포츠·문화 쪽(아래 OCC) 중 하나
 * - 정치인·공직자 제외: 직업 정치인(Q82955)이거나 직위(P39)가 있으면 뺀다 (사주와 정치를 섞지 않는다)
 * - 세상을 떠난 사람(P570)·유죄 판결 기록(P1399)이 있는 사람 제외 — 가벼운 재미 화면에 고인·사건을 올리지 않는다
 * - 생일이 '일' 단위까지 확정(precision 11), 1900년 이후, 만 18세 이상
 * - 한국어 이름(label ko)이 있는 사람만, 위키 문서 수(sitelinks) 많은 순으로 상위 LIMIT 명
 *
 * 컨테이너에서는 query.wikidata.org 가 막혀 있어 GitHub Actions(wikidata-celebs.yml)에서 돈다.
 * 사용: node scripts/wikidata-celebs.mjs [출력경로]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const OUT = process.argv[2] ?? 'src/lib/saju/data/ilju-celebs.json';
const LIMIT = 1500;

// 직업 Q-id → 화면에 쓸 짧은 한국어 이름
const OCC = {
  Q33999: '배우', Q10800557: '배우', Q10798782: '배우',
  Q177220: '가수', Q2252262: '래퍼', Q488205: '가수', Q639669: '음악가', Q36834: '작곡가',
  Q245068: '코미디언', Q947873: '방송인', Q4610556: '모델', Q5716684: '댄서', Q17125263: '유튜버',
  Q2526255: '영화감독', Q6625963: '소설가', Q36180: '작가', Q49757: '시인', Q1028181: '화가',
  Q937857: '축구 선수', Q10871364: '야구 선수', Q3665646: '농구 선수', Q15117302: '배구 선수',
  Q13219587: '피겨 선수', Q11303721: '골프 선수', Q10843402: '수영 선수', Q13141064: '배드민턴 선수',
  Q10833314: '테니스 선수', Q13381753: '쇼트트랙 선수', Q13382519: '탁구 선수', Q11338576: '복서',
  Q13381863: '양궁 선수', Q2066131: '운동선수', Q4009406: '스프린터', Q12840545: '태권도 선수',
  Q10866633: '스피드스케이팅 선수', Q18574233: '프로게이머', Q1930187: '기자',
};

/** 대표 직업 순서 — 앞에 있을수록 먼저 보인다 */
const PRIORITY = ['가수', '래퍼', '배우', '코미디언', '방송인', '소설가', '영화감독', '작가', '시인', '화가',
  '축구 선수', '야구 선수', '농구 선수', '배구 선수', '피겨 선수', '골프 선수', '수영 선수', '배드민턴 선수', '테니스 선수',
  '쇼트트랙 선수', '스피드스케이팅 선수', '탁구 선수', '양궁 선수', '태권도 선수', '복서', '스프린터', '프로게이머',
  '작곡가', '모델', '유튜버', '댄서', '기자', '음악가', '운동선수'];

const ADULT_BEFORE = (() => {
  const d = new Date();
  d.setUTCFullYear(d.getUTCFullYear() - 18);
  return d.toISOString().slice(0, 10);
})();

const query = `
SELECT ?p ?name ?born ?occ ?links WHERE {
  hint:Query hint:optimizer "None".
  ?p wdt:P27 wd:Q884.
  ?p wikibase:sitelinks ?links. FILTER(?links >= 8)
  ?p wdt:P31 wd:Q5.
  ?p wdt:P106 ?occ. VALUES ?occ { ${Object.keys(OCC).map((q) => `wd:${q}`).join(' ')} }
  ?p p:P569/psv:P569 ?bv. ?bv wikibase:timePrecision 11; wikibase:timeValue ?born.
  FILTER(?born >= "1900-01-01T00:00:00Z"^^xsd:dateTime && ?born < "${ADULT_BEFORE}T00:00:00Z"^^xsd:dateTime)
  FILTER NOT EXISTS { ?p wdt:P106 wd:Q82955 }
  FILTER NOT EXISTS { ?p wdt:P39 ?pos }
  ?p rdfs:label ?name. FILTER(LANG(?name) = "ko")
}`;

async function run(query) {
  // 쿼리 서비스가 가끔 502·429 를 준다 → 세 번까지 기다렸다 다시
  for (let i = 0; i < 3; i++) {
    const res = await fetch('https://query.wikidata.org/sparql', {
      method: 'POST',
      headers: {
        Accept: 'application/sparql-results+json',
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'drinkplace-ilju-celebs/1.0 (https://drinkplace.kr; build script)',
      },
      body: new URLSearchParams({ query }).toString(),
    });
    // 이름 label 에 제어 문자가 섞여 오는 일이 있어 JSON.parse 가 깨진다 → 공백으로 바꿔 읽는다
    const text = await res.text();
    if (res.ok) {
      try {
        return JSON.parse(text.replace(/[\u0000-\u001f]/g, ' '));
      } catch (e) {
        // 시간 초과로 응답이 중간에 끊기면 JSON 이 깨진 채 200 으로 온다
        console.error(`JSON 깨짐 (시도 ${i + 1}, ${text.length}자):`, String(e).slice(0, 200), '| 끝:', text.slice(-200).replace(/\s+/g, ' '));
      }
    } else {
      console.error(`Wikidata 응답 ${res.status} (시도 ${i + 1})`, text.slice(0, 300));
    }
    await new Promise((r) => setTimeout(r, 20000 * (i + 1)));
  }
  process.exit(1);
}
const json = await run(query);

/** @type {Map<string, {id:string,name:string,born:string,jobs:Set<string>,links:number}>} */
const byId = new Map();
for (const b of json.results.bindings) {
  const id = b.p.value.split('/').pop();
  const born = b.born.value.slice(0, 10);
  const job = OCC[b.occ.value.split('/').pop()];
  const links = Number(b.links.value);
  const name = b.name.value.trim();
  // 이름에 괄호·쉼표가 있으면 동명이인 구분용이라 화면에 어색하다 → 괄호 앞만
  const clean = name.replace(/\s*\(.*\)\s*$/, '');
  if (!/[가-힣]/.test(clean)) continue; // 한글 이름이 아닌 label 은 뺀다
  const cur = byId.get(id);
  if (cur) { cur.jobs.add(job); continue; }
  byId.set(id, { id, name: clean, born, jobs: new Set([job]), links });
}

// 같은 사람이 생일 값을 두 개 가진 경우(출처 충돌) Wikidata 가 줄을 두 번 준다 → 첫 값만. 그런 사람은 아예 뺀다.
const bornCount = new Map();
for (const b of json.results.bindings) {
  const id = b.p.value.split('/').pop();
  const set = bornCount.get(id) ?? new Set();
  set.add(b.born.value.slice(0, 10));
  bornCount.set(id, set);
}

// 고인(P570)·유죄 판결 기록(P1399)은 큰 쿼리에 넣으면 시간 초과(500) → 후보 id 만 따로 묻는다
const excluded = new Set();
const ids = [...byId.keys()];
for (let i = 0; i < ids.length; i += 400) {
  const batch = ids.slice(i, i + 400).map((q) => `wd:${q}`).join(' ');
  const r = await run(`SELECT DISTINCT ?p WHERE { VALUES ?p { ${batch} } { ?p wdt:P570 ?d } UNION { ?p wdt:P1399 ?c } }`);
  for (const b of r.results.bindings) excluded.add(b.p.value.split('/').pop());
}
console.log(`excluded(고인·유죄)=${excluded.size}`);

const people = [...byId.values()]
  .filter((p) => (bornCount.get(p.id)?.size ?? 1) === 1 && !excluded.has(p.id))
  .sort((a, b) => b.links - a.links || a.name.localeCompare(b.name, 'ko'))
  .slice(0, LIMIT)
  .map((p) => {
    // 직업이 여럿이면 대표 직업 순서(PRIORITY)로 두 개까지: 아이유 → '가수·배우'
    const rank = (j) => { const i = PRIORITY.indexOf(j); return i < 0 ? 99 : i; };
    const jobs = [...p.jobs].sort((a, b) => rank(a) - rank(b));
    return { id: p.id, name: p.name, born: p.born, job: jobs.slice(0, 2).join('·'), links: p.links };
  });

const out = {
  source: 'Wikidata (CC0) — https://www.wikidata.org',
  fetchedAt: new Date().toISOString().slice(0, 10),
  rule: '대한민국 국적, 연예·스포츠·문화 직업, 정치인·공직자·고인·유죄 판결 기록 제외, 생일 일 단위 확정, 만 18세 이상',
  people,
};
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(out, null, 0) + '\n');
console.log(`rows=${json.results.bindings.length} people=${people.length} → ${OUT}`);
