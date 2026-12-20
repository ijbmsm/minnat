/**
 * GET /api/v1/ilju?ilju=갑자 — 60갑자 일주 설명 (고정 글, AI 아님).
 */
import { computeIlju } from '@/lib/saju/public-api';
import { jsonError, jsonOk, limitOrNull, preflight, searchParamsObject } from '@/lib/public-api-http';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const limited = await limitOrNull(req);
  if (limited) return limited;
  const p = computeIlju(searchParamsObject(req));
  if (!p.ok) return jsonError(p.error);
  return jsonOk(p.value);
}

export const OPTIONS = preflight;
