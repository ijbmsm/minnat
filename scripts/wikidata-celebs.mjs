#!/usr/bin/env node
/**
 * 일주 페이지 "이 일주로 태어난 사람들" 데이터 — Wikidata(CC0)에서 한 번 내려받아 정적 JSON 으로 둔다.
 * 실행 시 API 비용 0, 화면은 이 파일만 읽는다.
 *
 * 고르는 기준
 * - 대한민국 국적(P27=Q884)만 가진 사람(다른 국적이 함께 적힌 사람은 뺀다 — 외국 선수가 잘못 섞여 들어오는 걸 막음), 직업이 연예·스포츠·문화 쪽(아래 OCC) 중 하나
 * - 정치인·공직자 제외: 직업 정치인(Q82955)이거나 직위(P39)가 있으면 뺀다 (사주와 정치를 섞지 않는다)
 * - 세상을 떠난 사람(P570)·유죄 판결 기록(P1399)이 있는 사람 제외 — 가벼운 재미 화면에 고인·사건을 올리지 않는다
 * - 생일이 '일' 단위까지 확정(precision 11)이고 값이 하나뿐, 만 18세 이상
 * - 한국어 이름(label ko)이 있는 사람만, 위키 문서 수(sitelinks) 많은 순으로 상위 LIMIT 명
 *
 * 쿼리 서비스는 60초가 넘으면 끊는다 → 후보 찾기는 직업별로 가볍게, 나머지(이름·생일 정밀도·제외 조건)는
 * 후보 id 를 300개씩 묶어 따로 묻는다.
 * 컨테이너에서는 query.wikidata.org 가 막혀 있어 GitHub Actions(wikidata-celebs.yml)에서 돈다.
 * 사용: node scripts/wikidata-celebs.mjs [출력경로]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const OUT = process.argv[2] ?? 'src/lib/saju/data/ilju-celebs.json';
const LIMIT = 1500;
const MIN_LINKS = 8;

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

const qid = (uri) => uri.split('/').pop();

async function run(query, label) {
  // 쿼리 서비스가 가끔 502·500·429 를 준다 → 네 번까지 기다렸다 다시
  for (let i = 0; i < 4; i++) {
    const res = await fetch('https://query.wikidata.org/sparql', {
      method: 'POST',
      headers: {
        Accept: 'application/sparql-results+json',
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'drinkplace-ilju-celebs/1.0 (https://drinkplace.kr; build script)',
      },
      body: new URLSearchParams({ query }).toString(),
    });
    const text = await res.text();
    if (res.ok) {
      try {
        // 이름 label 에 제어 문자가 섞여 오는 일이 있다 → 공백으로 바꿔 읽는다
        return JSON.parse(text.replace(/[\u0000-\u001f]/g, ' ')).results.bindings;
      } catch (e) {
        // 시간 초과로 응답이 중간에 끊기면 JSON 이 깨진 채 200 으로 온다
        console.error(`[${label}] JSON 깨짐 (시도 ${i + 1}, ${text.length}자)`, String(e).slice(0, 120));
      }
    } else {
      console.error(`[${label}] 응답 ${res.status} (시도 ${i + 1})`, text.slice(0, 120).replace(/\s+/g, ' '));
    }
    await new Promise((r) => setTimeout(r, 15000 * (i + 1)));
  }
  throw new Error(`[${label}] 네 번 다 실패`);
}

// 1) 후보: 직업별로 국적·문서 수만 (가장 가벼운 형태)
const cand = new Map(); // id → { links, jobs:Set }
for (const occ of Object.keys(OCC)) {
  const rows = await run(`SELECT ?p ?links WHERE {
    ?p wdt:P106 wd:${occ}; wdt:P27 wd:Q884; wikibase:sitelinks ?links.
    FILTER(?links >= ${MIN_LINKS})
  }`, `후보 ${occ}`);
  for (const b of rows) {
    const id = qid(b.p.value);
    const c = cand.get(id) ?? { links: Number(b.links.value), jobs: new Set() };
    c.jobs.add(OCC[occ]);
    cand.set(id, c);
  }
}
console.log(`후보 ${cand.size}명`);

// 2) 후보마다 이름·생일·제외 조건을 300명씩 묶어서
const info = new Map(); // id → { name, born:Set, excluded }
const ids = [...cand.keys()];
for (let i = 0; i < ids.length; i += 300) {
  const values = ids.slice(i, i + 300).map((q) => `wd:${q}`).join(' ');
  const label = `세부 ${i}`;
  const names = await run(`SELECT ?p ?name WHERE { VALUES ?p { ${values} } ?p wdt:P31 wd:Q5; rdfs:label ?name. FILTER(LANG(?name) = "ko") }`, label + ' 이름');
  for (const b of names) info.set(qid(b.p.value), { name: b.name.value.trim(), born: new Set(), excluded: false });
  const births = await run(`SELECT ?p ?born WHERE { VALUES ?p { ${values} } ?p p:P569/psv:P569 ?v. ?v wikibase:timePrecision 11; wikibase:timeValue ?born. }`, label + ' 생일');
  for (const b of births) info.get(qid(b.p.value))?.born.add(b.born.value.slice(0, 10));
  const ex = await run(`SELECT DISTINCT ?p WHERE { VALUES ?p { ${values} }
    { ?p wdt:P570 ?d } UNION { ?p wdt:P1399 ?c } UNION { ?p wdt:P39 ?pos } UNION { ?p wdt:P106 wd:Q82955 }
    UNION { ?p wdt:P27 ?other. FILTER(?other != wd:Q884) } }`, label + ' 제외');
  for (const b of ex) { const x = info.get(qid(b.p.value)); if (x) x.excluded = true; }
}

const rank = (j) => { const i = PRIORITY.indexOf(j); return i < 0 ? 99 : i; };
const dropped = { noName: 0, born: 0, excluded: 0 };
const people = [];
for (const [id, c] of cand) {
  const x = info.get(id);
  if (!x) { dropped.noName++; continue; }
  const name = x.name.replace(/\s*\(.*\)\s*$/, ''); // 동명이인 구분 괄호는 화면에 어색하다
  if (!/[가-힣]/.test(name)) { dropped.noName++; continue; }
  if (x.excluded) { dropped.excluded++; continue; }
  // 생일 값이 둘 이상이면(출처 충돌) 어느 일주인지 모른다 → 뺀다
  if (x.born.size !== 1) { dropped.born++; continue; }
  const born = [...x.born][0];
  if (born < '1900-01-01' || born >= ADULT_BEFORE) { dropped.born++; continue; }
  const jobs = [...c.jobs].sort((a, b) => rank(a) - rank(b));
  people.push({ id, name, born, job: jobs.slice(0, 2).join('·'), links: c.links });
}
people.sort((a, b) => b.links - a.links || a.name.localeCompare(b.name, 'ko'));

const out = {
  source: 'Wikidata (CC0) — https://www.wikidata.org',
  fetchedAt: new Date().toISOString().slice(0, 10),
  rule: '대한민국 국적만, 연예·스포츠·문화 직업, 정치인·공직자·고인·유죄 판결 기록 제외, 생일 일 단위 확정, 만 18세 이상',
  people: people.slice(0, LIMIT),
};
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(out, null, 0) + '\n');
console.log(`후보 ${cand.size} → 남음 ${people.length}, 저장 ${out.people.length} · 뺌 ${JSON.stringify(dropped)} → ${OUT}`);
