/**
 * POST /api/saju/reading
 *
 * 원국 풀이(종합·오늘·연애·직업)의 입구와 출구만 가진다.
 *   입구: 요청 검증 → 엔진(calcSajuServer → buildFactSheet) → 기능 스펙(features/) 으로 캐시 키·프롬프트
 *   처리: pipeline.runPaidReading (이미 본 풀이 → 크레딧 → 캐시 → LLM → 저장) — 궁합과 공용
 *   출구: ReadingResponse
 *
 * 캐시 키: saju:r:{version}:{tier}:{type}:{year.gz}-{month.gz}-{day.gz}-{hour.gz|'x'}:{대운첫칸} + 범위(:y연도 | :YYYYMMDD) + 고민 해시
 */

import { NextRequest, NextResponse } from 'next/server';
import { veilSections } from '@/lib/saju/paywall/catalog';
import { legacyReadingFor, readingOpenFor, savedKeyFor } from '@/lib/saju/paywall/entitle';
import { continueIfOwned } from '@/lib/saju/paywall/continue';
import { freeCount, isIncomplete, isTwoStage, mergeRest, previewMaxTokens, previewSuffix, restSuffix } from '@/lib/saju/paywall/two-stage';
import { z } from 'zod';
import { calcSajuServer, getSeolgiIndex } from '@/lib/saju/server';
import { buildFactSheet, FACTSHEET_VERSION, type SajuFactSheet } from '@/lib/saju/factsheet';
import { STEM_DATA } from '@/lib/saju/constants';
import { getSipshin, getBranchSipshin } from '@/lib/saju/sipshin';
import { createClient } from '@/lib/supabase/server';
import { callSajuLLM } from '@/lib/saju/llm';
import { cacheGet, cacheSet, cacheDel, rateLimitOk } from '@/lib/saju/cache';
import { createHash } from 'crypto';
import { createServiceClient } from '@/lib/supabase/service';
import { buildPrompt } from '@/lib/saju/prompt';
import { LOVE_STATUSES, NATAL_FEATURES, READING_TYPES, readingCacheKey, type ReadingType } from '@/lib/saju/features';
import { dayPillarOn } from '@/lib/saju/chart';
import { kstDate } from '@/lib/saju/time';
import { parseFittedSections, runPaidReading } from '@/lib/saju/pipeline';
import { chargeForReading, refundCredit, maybeRewardReferrer, isSajuFree, type ChargeVia } from '@/lib/saju/credits';
import { reserveLLMCall, releaseLLMCall, MonthlyCapError } from '@/lib/saju/spend';
import { generationLock, isGenerating } from '@/lib/saju/generating';
import { SAJU_ERROR } from '@/lib/saju/error-copy';

// 휴대폰이 연결을 끊어도 첫 풀이는 끝까지 써서 저장한다 (보통 30~60초)
// 종합 풀이(2.4.0)는 출력이 길어 2분을 넘길 수 있다 — Pro 플랜 상한 300초
export const maxDuration = 300;

// ── 요청 스키마 ──

const RequestSchema = z.object({
  year:        z.number().int().min(1880).max(2100),
  month:       z.number().int().min(1).max(12),
  day:         z.number().int().min(1).max(31),
  hour:             z.number().int().min(0).max(23).nullable(),
  minute:           z.number().int().min(0).max(59).default(0),
  dayBoundaryRule:  z.enum(['midnight', 'zi_hour']).default('midnight'),
  applyHapHwa:      z.boolean().default(false),
  sex:              z.enum(['male', 'female']),
  tier:        z.enum(['free', 'paid']).default('free'),
  type:        z.enum(READING_TYPES).default('full'),
  longitudeE:  z.number().min(-180).max(180).default(127.0),
  name:        z.string().max(20).optional(),
  concern:     z.string().max(200).optional(),
  // 연애운의 지금 상황 — 다른 풀이에서는 버린다
  loveStatus:  z.enum(LOVE_STATUSES).optional(),
  // "다시 풀이받기" — 캐시를 우회하고 새로 생성한다. 결과는 캐시에 덮어써서
  // 이후 일반 조회는 다시 동일하게(안정) 나온다. 일일 캡은 그대로 적용된다.
  refresh:     z.boolean().default(false),
  // 연결이 끊긴 뒤 "결과만 확인" — 새로 쓰지도, 크레딧을 쓰지도 않는다.
  // 휴대폰 브라우저가 30초 넘는 요청을 끊어도(Failed to fetch) 서버는 끝까지 써서 저장한다.
  // 화면은 이걸로 저장된 결과를 몇 초마다 확인해 이어서 보여 준다. since = 요청을 보낸 시각(ISO).
  // 유료 전환 전에 받아 둔 풀이를 두고 지금 기준으로 새로 받는다 (새 글은 손님과 같이 잠긴다)
  fresh:       z.boolean().default(false),
  peek:        z.boolean().default(false),
  since:       z.string().datetime().optional(),
});

// ── 응답 타입 ──

export interface ReadingSection {
  /** 고정 카테고리 라벨 (총평·기질·오행…). 구버전 저장분에는 없을 수 있다. */
  label?: string;
  /** 이 사람 원국에서 나온 후킹 한 줄 */
  title: string;
  body:  string;
  /** 문단을 읽는 법 — 'lmr'(결론·더 들여다보기·근거) · 'todos'(풀이 끝 해볼 것 세 줄). 없으면 예전 모양 (writing-standard.ts) */
  shape?: 'lmr' | 'todos';
  /** 사지 않아 잠긴 편 — 본문 없이 라벨과 제목만 내려간다 (paywall/entitle.ts) */
  locked?: boolean;
  /** 열려 있지만 아직 안 쓰인 편 (산 직후 이어 쓰는 중) — 화면은 잠금이 아니라 "쓰는 중" 으로 그리고 다시 묻는다 */
  pending?: boolean;
}

export interface TodayPillar {
  stem:          string;
  branch:        string;
  sipshinStem:   string;
  sipshinBranch: string;
}

export interface ReadingCredit {
  via:     ChargeVia;
  balance: number;
  /** 오늘의 사주 연속 일수 (today 경로에서만) */
  streak?: number;
  /** 이번 열람으로 7일 연속 보상이 지급됐으면 true */
  streakReward?: boolean;
  /** 무료 모드 — 화면에서 크레딧 문구를 숨긴다 */
  free?: boolean;
}

export interface ReadingResponse {
  cacheKey:     string;
  cached:       boolean;
  sections:     ReadingSection[];
  tier:         'free' | 'paid';
  cautions:     string[];
  todayPillar?: TodayPillar;
  readingId?:   string;
  credit?:      ReadingCredit;
  /** 유료 전환 전에 받아 둔 풀이를 그대로 돌려준 것 — 새로 쓰지 않았다 */
  legacy?:      boolean;
}


// ── LLM 호출 ──

async function callLLM(
  fs: SajuFactSheet,
  opts: { tier: 'free' | 'paid'; type: ReadingType; sex: 'male' | 'female'; todayPillar?: { stem: string; branch: string; sipshinStem: string; sipshinBranch: string } },
  /** 두 단계 쓰기 — user 메시지 끝에 붙일 지시와 그때의 출력 한도 (paywall/two-stage.ts) */
  stage?: { suffix: string; maxTokens?: number; label: string },
): Promise<string> {
  const { system, user } = buildPrompt(fs, opts);
  // 프롬프트는 "총 N토큰 이내"로 content 분량을 지시한다. max_tokens는 그보다
  // 작으면 JSON이 닫히기 전에 강제 절단되어 파싱이 깨진다(특히 5섹션 love/career).
  // 한국어는 글자당 토큰이 많으므로 지시 분량 위에 헤드룸을 둔다.
  const maxToks = stage?.maxTokens ?? Math.round(NATAL_FEATURES[opts.type].tokenBudget[opts.tier] * 1.45);
  const { text } = await callSajuLLM({ label: `reading:${opts.type}${stage ? `:${stage.label}` : ''}`, system, user: user + (stage?.suffix ?? ''), maxTokens: maxToks });
  return text;
}

// ── Route Handler ──

export async function POST(req: NextRequest): Promise<NextResponse> {
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ error: SAJU_ERROR.notReady }, { status: 503 });
  }

  // 파싱 & 검증
  let body: z.infer<typeof RequestSchema>;
  try {
    body = RequestSchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: SAJU_ERROR.badRequest }, { status: 400 });
  }

  // Rate limiting — 캐시가 죽어 있으면 통과한다 (로그인·크레딧이 남용을 막는다).
  // peek 은 몇 초마다 오므로 따로 센다.
  {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? '127.0.0.1';
    const minute = Math.floor(Date.now() / 60_000);
    if (!await rateLimitOk(body.peek ? `saju:rl:peek:${ip}:${minute}` : `saju:rl:${ip}:${minute}`, body.peek ? 40 : 5, 70)) {
      return NextResponse.json(
        { error: SAJU_ERROR.tooMany },
        { status: 429 },
      );
    }
  }

  const { year, month, day, hour, minute, dayBoundaryRule, sex, tier, type, longitudeE, name, concern, applyHapHwa, refresh, fresh, peek, since } = body;
  const loveStatus = body.type === 'love' ? body.loveStatus : undefined;

  // AI 풀이는 로그인 필수 (원국 미리보기는 클라이언트 엔진이 담당).
  // 오늘의 사주만 로그인 없이 기기(IP)마다 하루 한 번 — 아래 anonToday 로 따로 간다 (2026-12-24 사용자 결정)
  const supabase = await createClient();
  const { data: { user: maybeUser } } = await supabase.auth.getUser();
  if (!maybeUser && (type !== 'today' || peek)) {
    return NextResponse.json({ error: SAJU_ERROR.login }, { status: 401 });
  }

  // 사주 계산 (서버, 파일시스템)
  let fp;
  try {
    fp = calcSajuServer(year, month, day, hour, sex, longitudeE, minute, dayBoundaryRule);
  } catch (err) {
    return NextResponse.json({ error: SAJU_ERROR.calc, detail: String(err instanceof Error ? err.message : err).slice(0, 120) }, { status: 500 });
  }

  // 팩트시트 — daysFromJie는 buildFactSheet가 fp.trace.birthUTC(canonical UTC)로 직접 계산
  const fs = buildFactSheet(fp, tier, type, { name, concern, loveStatus, applyHapHwa: applyHapHwa ?? false });

  const spec = NATAL_FEATURES[type];

  // 오늘의 사주: 일진 계산 (KST 오늘)
  let todayPillar: { stem: string; branch: string; sipshinStem: string; sipshinBranch: string } | undefined;
  if (spec.needsTodayPillar) {
    const { year: ty, month: tm, day: td } = kstDate();
    try {
      const { stem: ts, branch: tb } = dayPillarOn(getSeolgiIndex(), ty, tm, td);
      todayPillar = {
        stem: ts, branch: tb,
        sipshinStem:   getSipshin(fp.day.stem, ts) ?? ts,
        sipshinBranch: getBranchSipshin(fp.day.stem, tb) ?? tb,
      };
    } catch { /* 일진 계산 실패 시 무시 */ }
  }

  // 원국 키 + 범위(연도: 세운이 바뀌면 새 풀이 / 날짜: 오늘의 사주) + 고민(다르면 다른 해석)
  const requestKey = readingCacheKey(fs.meta.cacheKey, spec, { concern, loveStatus });
  const cacheTtl = spec.cache.ttlSeconds;

  if (!maybeUser) {
    return anonToday({ req, cacheKey: requestKey, cacheTtl, fs, tier, sex, todayPillar });
  }
  const authUser = maybeUser;
  // 저장된 글이 먼저다 — 지시문 버전만 다른 내 저장분이 있으면 그 줄로 이어 간다 (맛보기 제목 그대로 이어 쓰고, 산 글이 바뀌지 않는다)
  const cacheKey = refresh || fresh ? requestKey : await savedKeyFor(authUser.id, type, requestKey);

  // 잠긴 편은 본문을 빼고 내려 준다 — 샀거나(그 생일로) 유료 전환 전에 받아 둔 풀이면 전부
  const twoStage = isTwoStage(type);
  const open = await readingOpenFor(authUser.id, type, { year, month, day, hour, minute, sex, longitudeE });
  const veil = (secs: ReadingSection[]) => veilSections(type, secs, open);
  // 유료 전환 전에 받아 둔 풀이는 그 글을 바로 돌려준다 — 새로 쓰지 않는다 (새 글은 손님과 같이 잠긴다)
  if (!open && !fresh && !refresh) {
    const legacy = await legacyReadingFor<ReadingSection>(authUser.id, type, { year, month, day, hour, minute, sex, longitudeE }, cacheKey);
    if (legacy) {
      const response: ReadingResponse = {
        cacheKey, cached: true, sections: legacy.sections, tier, cautions: fs.cautions,
        readingId: legacy.id, legacy: true, credit: { via: 'seen', balance: -1, free: isSajuFree() },
      };
      return NextResponse.json(response);
    }
  }
  // 파는 풀이는 두 단계로 쓴다: 사지 않은 사람에게는 무료 편 본문 + 나머지 제목만, 나머지 본문은 산 뒤에
  const labels = spec.sections.map(x => x.label);
  const fullMax = Math.round(spec.tokenBudget[tier] * 1.45);
  const previewStage = twoStage && !open
    ? { label: 'preview', suffix: previewSuffix(type, labels), maxTokens: previewMaxTokens(fullMax, labels.length, freeCount(type, labels)) }
    : undefined;

  if (peek) {
    // 기기 시계가 조금 틀려도 놓치지 않게 since 를 2분 당긴다 (같은 키의 다른 풀이는 since 보다 훨씬 오래됐다)
    const after = since ? new Date(new Date(since).getTime() - 120_000).toISOString() : null;
    const { data } = await supabase
      .from('saju_readings')
      .select('id, ai_sections, last_viewed_at')
      .eq('user_id', authUser.id)
      .eq('cache_key', cacheKey)
      .maybeSingle<{ id: string; ai_sections: ReadingSection[] | null; last_viewed_at: string | null }>();
    const fresh = !!data?.ai_sections?.length
      && (!after || (data.last_viewed_at != null && new Date(data.last_viewed_at).getTime() >= new Date(after).getTime()));
    // generating: 지금 쓰는 중인지. 화면은 이게 true 인 동안 로딩을 이어서 보여 준다
    if (!fresh) {
      const generating = await isGenerating(supabase, authUser.id, cacheKey);
      return NextResponse.json({ pending: true, generating }, { status: 202 });
    }
    const response: ReadingResponse = {
      cacheKey, cached: true, sections: veil(data!.ai_sections!), tier, cautions: fs.cautions,
      ...(todayPillar ? { todayPillar } : {}),
      readingId: data!.id,
      credit: { via: 'seen', balance: -1, free: isSajuFree() },
    };
    return NextResponse.json(response);
  }

  const save = (sections?: ReadingSection[]) =>
    saveReading({ supabaseGetter: createClient, year, month, day, hour, minute, sex, longitudeE, name, concern, type, cacheKey, fp, sections });

  const result = await runPaidReading<ReadingSection, ReadingCredit>({
    refresh, cacheKey, cacheTtl,
    ...generationLock(supabase, cacheKey),
    cacheGet, cacheSet, cacheDel,
    loadSeen: () => loadSavedSections(cacheKey),
    onSeen: async (sections) => {
      console.info('[saju cache] db-fallback', cacheKey);
      await cacheSet(cacheKey, JSON.stringify(sections), cacheTtl);
      await save(sections);
    },
    seenCredit: () => ({ via: 'seen', balance: -1, free: isSajuFree() }),
    // 결정 ①②⑨: 계정당 1회 무료 → 日 매일 무료 → 획득 크레딧 → 402
    charge: async () => {
      // 산 풀이는 하루 새 풀이 상한에 세지 않는다 — 돈 내고 막히면 안 된다
      if (twoStage && open) return { ok: true, credit: { via: 'free', balance: -1, free: isSajuFree() }, refundable: false };
      const c = await chargeForReading({ supabase, userId: authUser.id, type, cacheKey, refresh });
      if (!c.ok) return c;
      const credit: ReadingCredit = { via: c.via, balance: c.balance, free: isSajuFree(), ...(c.streak !== undefined ? { streak: c.streak } : {}), ...(c.streakReward ? { streakReward: true } : {}) };
      return { ok: true, credit, refundable: c.via === 'credit', settle: c.settle };
    },
    creditMessage: SAJU_ERROR.creditReading,
    refund: () => refundCredit(authUser.id, cacheKey),
    reserveLLM: async () => {
      try { await reserveLLMCall(authUser.id, { paid: twoStage && open }); return 'ok'; }
      catch (err) { if (err instanceof MonthlyCapError) return 'cap'; throw err; }
    },
    releaseLLM: () => releaseLLMCall(authUser.id),
    callLLM: () => callLLM(fs, { tier, type, sex, todayPillar }, previewStage),
    parse: parseFittedSections(NATAL_FEATURES[type].sections.map(s => s.label), `reading:${type}`),
    save,
    rewardReferrer: () => { void maybeRewardReferrer(authUser.id); },
  });

  if (!result.ok) return NextResponse.json(result.body, { status: result.status });

  // 산 사람인데 맛보기만 쓰여 있으면(결제 직후, 또는 같은 원국의 맛보기가 캐시에 있던 경우) 나머지를 이어 쓴다.
  // 다른 요청이 이미 쓰고 있으면 덜 쓰인 그대로 돌려준다 — 화면이 "쓰는 중" 으로 그리고 몇 초 뒤 다시 묻는다 (paywall/continue.ts)
  let readingId = result.readingId;
  const cont = await continueIfOwned<ReadingSection>({
    reading: type, open, sections: result.sections, lock: generationLock(supabase, cacheKey),
    writeRest: async (secs) => {
      await reserveLLMCall(authUser.id, { paid: true });
      const todo = secs.filter(x => !x.body.trim()).map(x => x.label ?? '');
      const raw = await callLLM(fs, { tier, type, sex, todayPillar }, { label: 'rest', suffix: restSuffix(secs) });
      return mergeRest(secs, parseFittedSections(todo, `reading:${type}:rest`)(raw));
    },
    persist: async (secs) => {
      await cacheSet(cacheKey, JSON.stringify(secs), cacheTtl);
      readingId = (await save(secs)) ?? readingId;
    },
  });
  if (cont.state === 'failed') {
    if (cont.error instanceof MonthlyCapError) return NextResponse.json({ error: 'monthly_cap', message: '지금 풀이를 쓸 수 없어요. 결제는 그대로 남아 있으니 잠시 뒤 다시 열어 주세요.' }, { status: 503 });
    console.error(`[saju] 이어 쓰기 실패 ${cacheKey}: ${cont.error instanceof Error ? cont.error.message : cont.error}`);
    return NextResponse.json({ error: SAJU_ERROR.aiFailed, message: '나머지 풀이를 쓰다 멈췄어요. 결제는 그대로 남아 있으니 다시 열어 주세요.' }, { status: 502 });
  }
  const sections = cont.sections;

  const response: ReadingResponse = {
    cacheKey, cached: result.cached, sections: veil(sections), tier, cautions: fs.cautions,
    ...(todayPillar ? { todayPillar } : {}),
    ...(readingId ? { readingId } : {}),
    credit: result.credit,
  };
  return NextResponse.json(response);
}

// ── 로그인 없는 오늘의 사주 ──
/**
 * 로그인 없이 기기(IP)마다 하루 한 번 (2026-12-24 사용자 결정).
 * 왜: 방문자가 하루 한 자릿수인데 첫 무료 글 앞에 로그인을 세워 두면 결제 창까지 오는 사람이 없다 (사용자 비평 "로그인까지 시키고 몇 줄뿐", agy 회의).
 * 막는 것: ① 하루 한 번을 셀 수 없으면(supabase/061 미적용·오류) 열지 않는다 — 로그인으로 돌린다. ② 월 호출 상한(spend.ts)은 그대로 건다.
 * 저장하지 않는다 (계정이 없다). 같은 원국·같은 날은 공용 캐시에서 나가고 횟수에 세지 않는다. 두 번째부터는 401 → 화면이 로그인 안내를 띄운다.
 */
async function anonToday(a: {
  req: NextRequest; cacheKey: string; cacheTtl?: number; fs: SajuFactSheet; tier: 'free' | 'paid'; sex: 'male' | 'female';
  todayPillar?: TodayPillar;
}): Promise<NextResponse> {
  const respond = (sections: ReadingSection[], cached: boolean) => NextResponse.json({
    cacheKey: a.cacheKey, cached, sections, tier: a.tier, cautions: a.fs.cautions,
    ...(a.todayPillar ? { todayPillar: a.todayPillar } : {}),
    credit: { via: 'free', balance: -1, free: true },
  } satisfies ReadingResponse);

  const hit = await cacheGet(a.cacheKey);
  if (hit) {
    try { const secs = JSON.parse(hit) as ReadingSection[]; if (secs.length) return respond(secs, true); } catch { /* 깨진 캐시는 새로 쓴다 */ }
  }
  const ip = a.req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? '127.0.0.1';
  const who = createHash('sha256').update(`saju-anon:${ip}`).digest('hex').slice(0, 32);
  const { year: ky, month: km, day: kd } = kstDate();
  const day = `${ky}-${String(km).padStart(2, '0')}-${String(kd).padStart(2, '0')}`;
  // 횟수는 Postgres 에서 센다 (supabase/061). 세지 못하면(칸이 없음·오류) 닫는다 — 열어 두면 누구든 계속 새로 쓰게 된다
  let ok: boolean | null = null;
  try {
    const { data, error } = await createServiceClient().rpc('saju_anon_take', { p_day: day, p_who: who, p_limit: 1 });
    if (error) console.warn('[saju] 로그인 없는 오늘의 사주 — 횟수를 셀 수 없어 닫는다:', error.message);
    else ok = data === true;
  } catch (err) { console.warn('[saju] 로그인 없는 오늘의 사주 — 횟수를 셀 수 없어 닫는다:', String(err).slice(0, 120)); }
  if (ok !== true) return NextResponse.json({ error: SAJU_ERROR.login, reason: ok === false ? 'anon_used' : 'anon_closed' }, { status: 401 });
  const giveBack = async () => { try { await createServiceClient().rpc('saju_anon_giveback', { p_day: day, p_who: who }); } catch { /* 못 돌려줘도 내일 다시 열린다 */ } };
  try { await reserveLLMCall(null); }
  catch (err) {
    await giveBack();
    if (err instanceof MonthlyCapError) return NextResponse.json({ error: 'monthly_cap', message: '이번 달 준비된 풀이가 다 나갔어요. 다음 달 1일에 다시 열려요.' }, { status: 503 });
    throw err;
  }
  try {
    const raw = await callLLM(a.fs, { tier: a.tier, type: 'today', sex: a.sex, todayPillar: a.todayPillar });
    const sections = parseFittedSections(NATAL_FEATURES.today.sections.map(x => x.label), 'reading:today:anon')(raw);
    await cacheSet(a.cacheKey, JSON.stringify(sections), a.cacheTtl);
    return respond(sections, false);
  } catch (err) {
    await releaseLLMCall(null);
    await giveBack();
    console.error(`[saju] 로그인 없는 오늘의 사주 실패: ${err instanceof Error ? err.message : err}`);
    return NextResponse.json({ error: SAJU_ERROR.aiFailed }, { status: 502 });
  }
}

// ── DB 폴백: 로그인 유저의 동일 cacheKey 풀이 ──
async function loadSavedSections(cacheKey: string): Promise<{ id: string; sections: ReadingSection[] } | null> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;
    const { data } = await supabase
      .from('saju_readings')
      .select('id, ai_sections')
      .eq('user_id', user.id)
      .eq('cache_key', cacheKey)
      .maybeSingle<{ id: string; ai_sections: ReadingSection[] | null }>();
    if (!data?.ai_sections || data.ai_sections.length === 0) return null;
    return { id: data.id, sections: data.ai_sections };
  } catch { return null; }
}

// ── DB 저장 헬퍼 ──
async function saveReading(args: {
  supabaseGetter: typeof createClient;
  year: number; month: number; day: number; hour: number | null; minute: number;
  sex: string; longitudeE: number; name?: string; concern?: string;
  type: string; cacheKey: string;
  fp: ReturnType<typeof calcSajuServer>;
  sections?: ReadingSection[];
}): Promise<string | null> {
  const { supabaseGetter, year, month, day, hour, minute, sex, longitudeE, name, concern, type, cacheKey, fp, sections } = args;
  try {
    const supabase = await supabaseGetter();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;
    const { data, error } = await supabase.from('saju_readings').upsert({
      user_id:        user.id,
      type,
      birth_year:     year,
      birth_month:    month,
      birth_day:      day,
      birth_hour:     hour,
      birth_minute:   minute,
      birth_sex:      sex,
      birth_longitude: longitudeE,
      birth_name:     name ?? null,
      concern:        concern ?? null,
      cache_key:      cacheKey,
      day_stem:       fp.day.stem,
      day_element:    STEM_DATA[fp.day.stem].element,
      last_viewed_at: new Date().toISOString(),
      chart:          fp,
      engine_version: FACTSHEET_VERSION,
      ...(sections ? { ai_sections: sections } : {}),
    }, { onConflict: 'user_id,cache_key' }).select('id').single();
    if (error || !data) return null;
    return (data as { id: string }).id;
  } catch { return null; }
}
