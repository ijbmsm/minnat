/**
 * 공개 API(/api/v1/*)·MCP(/api/mcp) 공용 HTTP 처리 — CORS, 횟수 제한, 출처 헤더.
 * 계산만 하므로 AI 비용은 없다. 횟수 제한은 서버 부하와 긁어 가기를 막는 용도다.
 */
import { NextResponse } from 'next/server';
import { createLimiter, checkRateLimit } from './ratelimit';
import { ATTRIBUTION } from './saju/public-api';

/** IP 하나당 분당 60회, 하루 3,000회 */
const minuteLimiter = createLimiter('pubapi:m', 60, '1 m');
const dayLimiter = createLimiter('pubapi:d', 3000, '1 d');

export const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version',
  'Access-Control-Expose-Headers': 'Link, X-Attribution, Retry-After',
};

/** 응답 헤더로도 출처를 싣는다 — 본문을 버려도 남게 */
export const ATTRIBUTION_HEADERS: Record<string, string> = {
  Link: `<${ATTRIBUTION.url}>; rel="author"; title="${encodeURIComponent(ATTRIBUTION.name)}", <${ATTRIBUTION.docs}>; rel="help"`,
  'X-Attribution': ATTRIBUTION.url,
};

export function clientIp(req: Request): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0].trim() || req.headers.get('x-real-ip') || 'anon';
}

/** 제한에 걸리면 429 응답을, 아니면 null 을 돌려준다 */
export async function limitOrNull(req: Request): Promise<NextResponse | null> {
  const ip = clientIp(req);
  const [m, d] = await Promise.all([checkRateLimit(minuteLimiter, ip), checkRateLimit(dayLimiter, ip)]);
  if (m.allowed && d.allowed) return null;
  return NextResponse.json(
    { error: '요청이 너무 많아요. 잠시 뒤 다시 해 주세요. (rate limited: 60/min, 3000/day per IP)', attribution: ATTRIBUTION },
    { status: 429, headers: { ...CORS_HEADERS, ...ATTRIBUTION_HEADERS, 'Retry-After': m.allowed ? '3600' : '60' } },
  );
}

export function jsonOk(body: unknown, cacheSeconds = 86400): NextResponse {
  return NextResponse.json(body, {
    headers: {
      ...CORS_HEADERS,
      ...ATTRIBUTION_HEADERS,
      'Cache-Control': `public, s-maxage=${cacheSeconds}, stale-while-revalidate=${cacheSeconds}`,
    },
  });
}

export function jsonError(error: string, status = 400): NextResponse {
  return NextResponse.json(
    { error, docs: ATTRIBUTION.docs, attribution: ATTRIBUTION },
    { status, headers: { ...CORS_HEADERS, ...ATTRIBUTION_HEADERS } },
  );
}

export function preflight(): NextResponse {
  return new NextResponse(null, { status: 204, headers: { ...CORS_HEADERS, 'Access-Control-Max-Age': '86400' } });
}

export function searchParamsObject(req: Request): Record<string, string> {
  return Object.fromEntries(new URL(req.url).searchParams.entries());
}
