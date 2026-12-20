/**
 * GET /api/v1/day — 날짜의 간지(일진). date 를 빼면 오늘(한국 시간).
 * 예: /api/v1/day?date=2027-01-01
 */
import { getSeolgiIndex } from '@/lib/saju/server';
import { computeDay, parseDayInput } from '@/lib/saju/public-api';
import { jsonError, jsonOk, limitOrNull, preflight, searchParamsObject } from '@/lib/public-api-http';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const limited = await limitOrNull(req);
  if (limited) return limited;
  const raw = searchParamsObject(req);
  const p = parseDayInput(raw);
  if (!p.ok) return jsonError(p.error);
  // 오늘 날짜는 자정에 바뀌므로 짧게, 특정 날짜는 길게 캐시한다
  return jsonOk(computeDay(getSeolgiIndex(), p.value), raw.date ? 86400 : 600);
}

export const OPTIONS = preflight;
