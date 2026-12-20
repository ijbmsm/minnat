/**
 * GET /api/v1/manse — 공개 만세력 API (무료, 키 없음, AI 없음).
 * 예: /api/v1/manse?date=1999-04-04&time=05:00&sex=male
 * 문서: /developers. 응답마다 출처(attribution)가 들어 있다.
 */
import { getSeolgiIndex } from '@/lib/saju/server';
import { computeManse, parseManseInput } from '@/lib/saju/public-api';
import { jsonError, jsonOk, limitOrNull, preflight, searchParamsObject } from '@/lib/public-api-http';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const limited = await limitOrNull(req);
  if (limited) return limited;
  const p = parseManseInput(searchParamsObject(req));
  if (!p.ok) return jsonError(p.error);
  try {
    return jsonOk(computeManse(getSeolgiIndex(), p.value));
  } catch {
    return jsonError('이 날짜는 계산할 수 없어요. 음력이면 윤달 여부를 확인해 주세요. (cannot compute this date)', 422);
  }
}

export const OPTIONS = preflight;
