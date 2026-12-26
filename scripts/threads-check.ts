/**
 * 스레드 자동 게시 점검 — 올라갈 72건이 실제로 올라갈 수 있는지 본다. 게시는 하지 않는다.
 *   npx tsx --env-file=.env.local scripts/threads-check.ts            # 글·그림·링크 (C2~C4)
 *   npx tsx --env-file=.env.local scripts/threads-check.ts --api      # + 토큰과 게시 전 단계까지 (C1·C5)
 * --api 는 THREADS_ACCESS_TOKEN 이 있어야 한다. 게시 전 단계(컨테이너)는 만들기만 하고 게시하지 않는다 — 어디에도 보이지 않는다.
 */
import { threadsPostAt } from '../src/lib/saju/threads-post';

const GRAPH = 'https://graph.threads.net';
const api = process.argv.includes('--api');
const fails: string[] = [];
const ok = (cond: boolean, msg: string) => { if (!cond) fails.push(msg); return cond; };

/** PNG·JPEG 머리에서 폭·높이만 읽는다 */
function sizeOf(buf: Uint8Array): { w: number; h: number; kind: string } | null {
  const v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  if (buf[0] === 0x89 && buf[1] === 0x50) return { w: v.getUint32(16), h: v.getUint32(20), kind: 'png' };
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) { i++; continue; }
      const m = buf[i + 1];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { w: v.getUint16(i + 7), h: v.getUint16(i + 5), kind: 'jpeg' };
      i += 2 + v.getUint16(i + 2);
    }
  }
  return null;
}

async function main() {
  const posts = Array.from({ length: 72 }, (_, i) => threadsPostAt(i));

  // C2 — 글
  for (const p of posts) {
    ok(p.text.length <= 500, `C2 ${p.slot}: ${p.text.length}자`);
    const links = p.text.match(/https?:\/\/\S+/g) ?? [];
    ok(links.length === 1 && links[0] === p.link, `C2 ${p.slot}: 링크 ${links.length}개`);
    ok(!!p.imageUrl, `C2 ${p.slot}: 그림 없음`);
  }
  ok(new Set(posts.map(p => p.text)).size === 72, 'C2: 같은 글이 있다');
  console.log(`C2 글 72건 — 가장 긴 글 ${Math.max(...posts.map(p => p.text.length))}자, 서로 다른 글 ${new Set(posts.map(p => p.text)).size}건`);

  // C3 — 그림 (운영 주소에서 실제로 받아 본다)
  let maxBytes = 0; const dims = new Map<string, number>();
  for (let i = 0; i < posts.length; i += 6) {
    await Promise.all(posts.slice(i, i + 6).map(async p => {
      try {
        const res = await fetch(p.imageUrl);
        const type = res.headers.get('content-type') ?? '';
        const buf = new Uint8Array(await res.arrayBuffer());
        const d = sizeOf(buf);
        maxBytes = Math.max(maxBytes, buf.length);
        if (!ok(res.status === 200, `C3 ${p.slot}: ${res.status}`)) return;
        ok(/image\/(png|jpeg)/.test(type), `C3 ${p.slot}: ${type}`);
        ok(buf.length <= 8 * 1024 * 1024, `C3 ${p.slot}: ${buf.length} bytes`);
        if (!ok(!!d, `C3 ${p.slot}: 그림 크기를 읽지 못함`)) return;
        // 스레드 한도(폭 320 이상·비율 10:1 이내)만 보면 다른 카드가 대신 나와도 통과한다 — 2026-12-27 채점 때 배포가 끝나기 전의 운영이
        // 띠 카드 대신 정사각 기본 카드(1080×1080)를 돌려줬는데 "전부 통과" 가 나왔다. 우리 카드의 크기(4:5)를 정확히 본다.
        ok(d!.w === 1080 && d!.h === 1350, `C3 ${p.slot} (${p.kind}): ${d!.w}x${d!.h} — 1080x1350 이어야 한다`);
        dims.set(`${d!.w}x${d!.h} ${d!.kind}`, (dims.get(`${d!.w}x${d!.h} ${d!.kind}`) ?? 0) + 1);
      } catch (e) { fails.push(`C3 ${p.slot}: ${String(e).slice(0, 80)}`); }
    }));
  }
  console.log(`C3 그림 72개 — ${[...dims].map(([k, n]) => `${k} ${n}장`).join(', ')}, 가장 큰 파일 ${(maxBytes / 1024).toFixed(0)}KB`);

  // C4 — 링크
  const links = [...new Set(posts.map(p => p.link))];
  for (const l of links) { const res = await fetch(l, { redirect: 'follow' }); ok(res.status === 200, `C4 ${l}: ${res.status}`); }
  console.log(`C4 링크 ${links.length}종 — ${links.map(l => l.replace('https://drinkplace.kr', '')).join(' , ').slice(0, 300)}`);

  if (api) {
    const token = process.env.THREADS_ACCESS_TOKEN?.trim();
    if (!ok(!!token, 'C1: THREADS_ACCESS_TOKEN 없음')) return done();
    // C1 — 토큰
    const me = await fetch(`${GRAPH}/v1.0/me?fields=id,username,name`, { headers: { Authorization: `Bearer ${token}` } });
    const who = await me.json().catch(() => ({})) as { username?: string; name?: string; error?: { message?: string } };
    ok(me.ok && who.username === 'drinkplace.saju', `C1: ${me.status} ${who.username ?? who.error?.message ?? ''}`);
    console.log(`C1 토큰 — ${me.status} @${who.username ?? '?'} (${who.name ?? ''})`);
    // C5 — 게시 전 단계까지만 (게시하지 않는다)
    for (const p of [posts.find(x => x.kind === 'ilju')!, posts.find(x => x.kind === 'tti')!]) {
      const res = await fetch(`${GRAPH}/v1.0/me/threads`, {
        method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ media_type: 'IMAGE', image_url: p.imageUrl, text: p.text }).toString(),
      });
      const d = await res.json().catch(() => ({})) as { id?: string; error?: { message?: string; error_user_msg?: string } };
      ok(res.ok && !!d.id, `C5 ${p.kind}: ${res.status} ${d.error?.error_user_msg ?? d.error?.message ?? ''}`);
      // 그림을 받아 처리했는지 — 상태가 ERROR 면 게시 때 실패한다
      let status = '?';
      if (d.id) {
        for (let i = 0; i < 6 && status !== 'FINISHED' && status !== 'ERROR'; i++) {
          await new Promise(r => setTimeout(r, 5000));
          const s = await fetch(`${GRAPH}/v1.0/${d.id}?fields=status,error_message`, { headers: { Authorization: `Bearer ${token}` } });
          const j = await s.json().catch(() => ({})) as { status?: string; error_message?: string };
          status = j.status ?? '?';
          if (status === 'ERROR') fails.push(`C5 ${p.kind}: 처리 오류 ${j.error_message ?? ''}`);
        }
        ok(status === 'FINISHED', `C5 ${p.kind}: 상태 ${status}`);
      }
      console.log(`C5 ${p.kind} 게시 전 단계 — ${res.status} ${d.id ? '만들어짐' : '실패'}, 처리 상태 ${status}`);
    }
  }
  done();
}
function done() {
  console.log(fails.length ? `\n탈락 ${fails.length}건\n${fails.slice(0, 20).join('\n')}` : '\n전부 통과');
  process.exit(fails.length ? 1 : 0);
}
main().catch(e => { console.error(String(e).slice(0, 300)); process.exit(1); });
