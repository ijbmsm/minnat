/**
 * 임시 QA 라우트 (2026-12-15) — 실서비스에서 새 말투가 실제로 어떻게 나오는지 한 번 뽑아 보려고 둔다.
 * 토큰 해시가 맞을 때만 동작하고, 아무것도 저장하지 않는다. 확인이 끝나면 바로 지운다.
 */
import { createHash, timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { calcSajuServer } from '@/lib/saju/server';
import { buildFactSheet, FACTSHEET_VERSION } from '@/lib/saju/factsheet';
import { buildPrompt, TOKEN_BUDGET, type ReadingType } from '@/lib/saju/prompt';
import { callSajuLLM } from '@/lib/saju/llm';
import { parseSections } from '@/lib/saju/pipeline';

export const maxDuration = 300;

const TOKEN_SHA256 = 'e1041d32fe93ee6e61ca53f8d205ad5123672952c63d1413a69cecbcf831dbab';

function tokenOk(t: string | null): boolean {
  if (!t) return false;
  const a = createHash('sha256').update(t).digest();
  return timingSafeEqual(a, Buffer.from(TOKEN_SHA256, 'hex'));
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const q = req.nextUrl.searchParams;
  if (!tokenOk(req.headers.get('x-qa-token') ?? q.get('t'))) return NextResponse.json({ error: 'not found' }, { status: 404 });
  if (!process.env.ANTHROPIC_API_KEY) return NextResponse.json({ error: 'no key' }, { status: 503 });
  const type = (q.get('type') ?? 'love') as ReadingType;
  const sex = q.get('sex') === 'female' ? 'female' : 'male';
  const h = q.get('h');
  const fp = calcSajuServer(Number(q.get('y')), Number(q.get('m')), Number(q.get('d')), h === null || h === '' ? null : Number(h), sex, 127, Number(q.get('min') ?? 0), 'midnight');
  const fs = buildFactSheet(fp, 'free', type, { concern: q.get('concern') ?? undefined });
  const { system, user } = buildPrompt(fs, { tier: 'free', type, sex });
  const t0 = Date.now();
  const { text } = await callSajuLLM({ label: 'qa:' + type, system, user, maxTokens: Math.round(TOKEN_BUDGET[type].free * 1.45) });
  let sections: unknown = null;
  try { sections = parseSections(text); } catch (e) { sections = { parseError: String(e) }; }
  return NextResponse.json({ version: FACTSHEET_VERSION, ms: Date.now() - t0, sections });
}
