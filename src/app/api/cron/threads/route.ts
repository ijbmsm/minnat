/**
 * GET /api/cron/threads?time=noon|eve — 스레드에 글을 올린다 (vercel.json crons: 낮 12:30 · 저녁 20:00 KST).
 *   그 칸에 올릴 글이 없는 날은 건너뛴다 (낮 칸은 A/B 기간에만 글이 있다 — threads-post.ts threadsSlotsOnDay).
 *   Authorization: Bearer CRON_SECRET 이 맞아야 돈다 (Vercel 크론이 붙여 준다). 값이 없으면 아무도 못 부른다.
 *   THREADS_POSTING=on 일 때만 실제로 올린다 — 꺼져 있으면 올릴 글만 돌려준다 (미리보기).
 *   ?dry=1 은 켜져 있어도 올리지 않는다. ?date=YYYY-MM-DD 는 미리보기에서만 듣는다. time 이 없으면 지금 시각으로 고른다(16시 전이면 낮).
 * 토큰: 처음에는 THREADS_ACCESS_TOKEN(60일짜리)을 쓰고, 7일마다 갱신해 app_kv 에 둔다 — 한 번 넣으면 계속 돈다.
 * 같은 날 같은 칸에 두 번 올리지 않는다 (app_kv 에 그날·그 칸 표시).
 */
import { NextRequest, NextResponse } from 'next/server';
import { kvGet, kvSet } from '@/lib/pg-kv';
import { kstDateKey } from '@/lib/saju/time';
import { threadsPostOn, type ThreadsTime } from '@/lib/saju/threads-post';

export const maxDuration = 120;

const GRAPH = 'https://graph.threads.net';
const TOKEN_KEY = 'threads:token';
const REFRESH_AFTER_MS = 7 * 86400_000;

function kstHour(): number {
  return new Date(Date.now() + 9 * 3600_000).getUTCHours();
}

function kstToday(): string {
  const k = kstDateKey(); // YYYYMMDD
  return `${k.slice(0, 4)}-${k.slice(4, 6)}-${k.slice(6, 8)}`;
}

/** 저장해 둔 토큰(없으면 환경변수) — 7일이 지났으면 갱신해 다시 저장한다. 갱신에 실패해도 쓰던 토큰으로 계속 간다 */
async function accessToken(): Promise<string | null> {
  let saved: { token: string; at: number } | null = null;
  try { const raw = await kvGet(TOKEN_KEY); if (raw) saved = JSON.parse(raw); } catch { /* 환경변수로 */ }
  const token = saved?.token ?? process.env.THREADS_ACCESS_TOKEN?.trim() ?? null;
  if (!token) return null;
  if (saved && Date.now() - saved.at < REFRESH_AFTER_MS) return token;
  try {
    const res = await fetch(`${GRAPH}/refresh_access_token?grant_type=th_refresh_token&access_token=${encodeURIComponent(token)}`);
    const d = await res.json() as { access_token?: string };
    if (res.ok && d.access_token) { await kvSet(TOKEN_KEY, JSON.stringify({ token: d.access_token, at: Date.now() })); return d.access_token; }
    console.warn('[threads] 토큰 갱신 실패', res.status);
  } catch (e) { console.warn('[threads] 토큰 갱신 실패', String(e).slice(0, 120)); }
  // 처음 넣은 토큰은 24시간이 지나야 갱신된다 — 그때까지는 그대로 쓴다. 다음 날 다시 갱신을 시도한다
  return token;
}

async function graphPost(path: string, token: string, params: Record<string, string>): Promise<{ id?: string; error?: unknown; status: number }> {
  const res = await fetch(`${GRAPH}/v1.0/${path}`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params).toString(),
  });
  const d = await res.json().catch(() => ({})) as { id?: string; error?: unknown };
  return { ...d, status: res.status };
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const q = req.nextUrl.searchParams;
  const live = process.env.THREADS_POSTING === 'on' && q.get('dry') !== '1';
  const date = live ? kstToday() : (q.get('date') ?? kstToday());
  const asked = q.get('time');
  const time: ThreadsTime = asked === 'noon' || asked === 'eve' ? asked : (kstHour() < 16 ? 'noon' : 'eve');
  const post = threadsPostOn(date, time);
  if (!post) return NextResponse.json({ skipped: 'nothing_for_slot', date, time });
  if (!live) return NextResponse.json({ dry: true, date, time, post });

  const doneKey = `threads:posted:${date}:${time}`;
  // 저녁 칸은 예전 표시(날짜만)도 본다 — 하루 한 건이던 때 올린 날에 다시 올리지 않게
  if (await kvGet(doneKey) || (time === 'eve' && await kvGet(`threads:posted:${date}`))) return NextResponse.json({ skipped: 'already_posted', date, time });
  const token = await accessToken();
  if (!token) { console.error('[threads] 토큰 없음'); return NextResponse.json({ error: 'no_token' }, { status: 503 }); }

  const container = await graphPost('me/threads', token, post.imageUrl
    ? { media_type: 'IMAGE', image_url: post.imageUrl, text: post.text }
    : { media_type: 'TEXT', text: post.text, link_attachment: post.link });
  if (!container.id) { console.error('[threads] 글 만들기 실패', container.status, JSON.stringify(container.error ?? '').slice(0, 300)); return NextResponse.json({ error: 'container', status: container.status }, { status: 502 }); }

  // 문서: 올리기 전에 30초쯤 기다린다 (그림을 받아 처리할 시간)
  await new Promise(r => setTimeout(r, post.imageUrl ? 30_000 : 5_000));
  const published = await graphPost('me/threads_publish', token, { creation_id: container.id });
  if (!published.id) { console.error('[threads] 게시 실패', published.status, JSON.stringify(published.error ?? '').slice(0, 300)); return NextResponse.json({ error: 'publish', status: published.status }, { status: 502 }); }

  await kvSet(doneKey, published.id, 3 * 86400);
  console.info(`[threads] 게시 ${date} ${time} slot=${post.slot} ${post.kind} id=${published.id}`);
  return NextResponse.json({ ok: true, date, time, slot: post.slot, id: published.id });
}
