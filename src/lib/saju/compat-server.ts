/**
 * 궁합 서버 공통 — /api/saju/compat 와 초대 수락 라우트가 같이 쓴다.
 * 계산(공통 엔진: calcSajuServer → analyzeChart → compareCharts) → 캐시 키 → 프롬프트 → 저장(양쪽 saju_readings, type='compat', partner JSONB).
 * 요청 처리 순서(크레딧·캐시·LLM)는 pipeline.ts 가 원국 풀이와 같이 쓴다.
 */
import { chartTraits } from './chart-traits';
import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { calcSajuServer } from '@/lib/saju/server';
import { FACTSHEET_VERSION } from '@/lib/saju/factsheet';
import { analyzeCompat, buildCompatPrompt, type CompatAnalysis, type CompatRelation } from '@/lib/saju/compat';
import { COMPAT_FEATURE, COMPAT_RELATIONS } from '@/lib/saju/features';
import { parseSections } from '@/lib/saju/pipeline';
import { STEM_DATA } from '@/lib/saju/constants';
import type { FourPillars } from '@/lib/saju/engine';
import type { ChartFacts } from '@/lib/saju/chart';

export const PersonSchema = z.object({
  year:           z.number().int().min(1880).max(2100),
  month:          z.number().int().min(1).max(12),
  day:            z.number().int().min(1).max(31),
  hour:           z.number().int().min(0).max(23).nullable(),
  minute:         z.number().int().min(0).max(59).default(0),
  dayBoundaryRule: z.enum(['midnight', 'zi_hour']).default('midnight'),
  sex:            z.enum(['male', 'female']),
  longitudeE:     z.number().min(-180).max(180).default(127.0),
  name:           z.string().max(20).optional(),
});

export const RelationSchema = z.enum(COMPAT_RELATIONS).default('lover');

export const COMPAT_MAX_TOKENS = COMPAT_FEATURE.maxTokens;

/** 초대 토큰 — 12자 base62. */
export function newInviteToken(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, b => alphabet[b % alphabet.length]).join('');
}

export interface CompatPerson {
  year: number; month: number; day: number;
  hour: number | null; minute: number;
  dayBoundaryRule: 'midnight' | 'zi_hour';
  sex: 'male' | 'female';
  longitudeE: number;
  name?: string;
}

export interface CompatComputed {
  fpA: FourPillars;
  fpB: FourPillars;
  analysis: CompatAnalysis;
  /** 원국 분석 — 상황별 궁합·술자리 역할에 쓴다 (규칙 엔진만) */
  chartA: ChartFacts;
  chartB: ChartFacts;
  cacheKey: string;
  /** 같은 두 사람·같은 관계의 예전 키(옛 프롬프트 버전, 연도가 붙던 키)까지 찾는 LIKE 패턴 */
  seenPattern: string;
  system: string;
  user: string;
  /** 풀이 글의 'A' 가 누구인지 — 넘겨받은 personA('a') 인지 personB('b') 인지. 글은 늘 원국 순서상 앞사람을 A 로 쓴다 */
  textA: 'a' | 'b';
}

export const COMPAT_PROMPT_VERSION = COMPAT_FEATURE.promptVersion;

/** 궁합 캐시 키 — 연도 없음. s1 ≤ s2 로 정렬된 두 원국 서명. */
export function compatCacheKey(relation: CompatRelation, s1: string, s2: string): string {
  return `saju:compat:${COMPAT_PROMPT_VERSION}:${relation}:${s1}:${s2}`;
}

/** 프롬프트 버전·연도와 상관없이 같은 두 사람·같은 관계의 궁합 키를 찾는 LIKE 패턴. */
export function compatSeenPattern(relation: CompatRelation, s1: string, s2: string): string {
  return `saju:compat:%:${relation}:${s1}:${s2}%`;
}

/**
 * 이 사용자가 같은 두 사람·같은 관계의 궁합을 이미 봤는지.
 * exact: 지금 키로 저장된 풀이 (그대로 다시 보여준다)
 * earlier: 예전 키(옛 버전·옛 연도)로만 봤음 → 새 점수 기준으로 다시 쓰되 차감하지 않는다
 */
export interface SeenCompatRow { id: string; cache_key: string; ai_sections: CompatSectionLike[] | null; partner?: { score?: number } | null }

/**
 * 같은 두 사람·같은 관계로 저장된 줄들 가운데 어느 글을 쓸지 (2026-12-27 플랜 6).
 *   · 지금 키로 저장된 줄이 있으면 그 글.
 *   · 없으면 예전 키(옛 지시문 버전)의 줄 중, 그때의 점수가 지금 점수와 같은 가장 최근 것 — 산 글이 버전이 올랐다고 바뀌지 않는다.
 *   · 점수가 다르거나(점수 기준이 바뀜) 점수가 안 적힌 옛 줄뿐이면 earlier — 새 기준으로 다시 쓰되 차감하지 않는다 (글과 화면의 점수가 어긋나지 않게).
 * rows 는 최근 것이 앞이다.
 */
export function pickSeenCompat(rows: SeenCompatRow[], cacheKey: string, score: number): { exact: { id: string; key: string; sections: CompatSectionLike[] } | null; earlier: boolean } {
  const usable = rows.filter(r => r.ai_sections?.length);
  const hit = usable.find(r => r.cache_key === cacheKey) ?? usable.find(r => typeof r.partner?.score === 'number' && r.partner.score === score);
  return {
    exact: hit ? { id: hit.id, key: hit.cache_key, sections: hit.ai_sections! } : null,
    earlier: !hit && usable.length > 0,
  };
}

export async function findSeenCompat(
  client: SupabaseClient, userId: string, cacheKey: string, seenPattern: string, score: number,
): Promise<{ exact: { id: string; key: string; sections: CompatSectionLike[] } | null; earlier: boolean }> {
  const { data } = await client
    .from('saju_readings').select('id, cache_key, ai_sections, partner')
    .eq('user_id', userId).eq('type', 'compat').like('cache_key', seenPattern)
    .not('ai_sections', 'is', null)
    .order('created_at', { ascending: false })
    .limit(20);
  return pickSeenCompat((data ?? []) as SeenCompatRow[], cacheKey, score);
}

export function computeCompat(personA: CompatPerson, personB: CompatPerson, relation: CompatRelation, tier: 'free' | 'paid' = 'free'): CompatComputed {
  const fpA = calcSajuServer(personA.year, personA.month, personA.day, personA.hour, personA.sex, personA.longitudeE, personA.minute, personA.dayBoundaryRule);
  const fpB = calcSajuServer(personB.year, personB.month, personB.day, personB.hour, personB.sex, personB.longitudeE, personB.minute, personB.dayBoundaryRule);
  // 궁합에 필요한 건 일간·신강약·용신·세력 비율뿐 — 원국 분석(analyzeChart)만 돌리고 풀이용 팩트시트는 만들지 않는다.
  // 점수는 관계 유형별 기준으로, 연인이면 각자의 성별로 배우자성까지 본다.
  const { analysis, chartA, chartB } = analyzeCompat(fpA, fpB, { relation, sexA: personA.sex, sexB: personB.sex });

  const hA = fpA.hour ? String(fpA.hour.gz) : 'x';
  const hB = fpB.hour ? String(fpB.hour.gz) : 'x';
  // A/B 순서가 바뀌어도 같은 키 — 두 차트 문자열을 정렬해 붙인다 (초대: 양쪽이 같은 풀이를 본다)
  // 궁합 풀이는 연도와 무관하므로 키에 연도를 넣지 않는다 — 해가 바뀌어도 같은 두 사람은 다시 무료.
  // (1.2 까지는 끝에 :y{연도} 가 붙었다. 그 키로 본 사람은 seenPattern 으로 찾아 무료 처리한다.)
  const sigA = `${fpA.year.gz}-${fpA.month.gz}-${fpA.day.gz}-${hA}`;
  const sigB = `${fpB.year.gz}-${fpB.month.gz}-${fpB.day.gz}-${hB}`;
  const [s1, s2] = [sigA, sigB].sort();
  const cacheKey = compatCacheKey(relation, s1, s2);
  const seenPattern = compatSeenPattern(relation, s1, s2);

  // 글의 A·B 는 넣은 순서가 아니라 원국 순서로 정한다 — 같은 두 사람의 풀이를 양쪽이 같이 쓰는데(캐시·초대),
  // 넣은 순서대로 쓰면 뒤에 본 사람에게는 A 와 B 가 뒤바뀐 글이 된다. 화면이 textA 를 보고 이름으로 바꾼다 (compat-names.ts)
  const swapped = sigA > sigB;
  const forText = swapped
    ? analyzeCompat(fpB, fpA, { relation, sexA: personB.sex, sexB: personA.sex })
    : { analysis, chartA, chartB };
  const side = (fp: FourPillars, c: ChartFacts) => ({
    stem: fp.day.stem, branch: fp.day.branch, element: STEM_DATA[fp.day.stem].element,
    bodyStrength: c.advanced.bodyStrength, yongsin: c.advanced.yongSin.yongsin,
    trait: (t => ({ line: t.line, keywords: t.keywords }))(chartTraits(fp.day.stem, c.advanced.strengths.ratios, c.advanced.bodyStrength, STEM_DATA[fp.day.stem].image)),
  });
  const { system, user } = buildCompatPrompt({
    personA: swapped ? side(fpB, chartB) : side(fpA, chartA),
    personB: swapped ? side(fpA, chartA) : side(fpB, chartB),
    analysis: forText.analysis,
    relation,
  });

  return { fpA, fpB, analysis, chartA, chartB, cacheKey, seenPattern, system, user, textA: swapped ? 'b' : 'a' };
}

/** saju_readings.partner — 상대 정보 (결정 ③: 저장하되 이름은 선택, 삭제 가능) */
export interface CompatPartner {
  name:  string | null;
  sex:   'male' | 'female';
  birth: { year: number; month: number; day: number; hour: number | null; minute: number; longitudeE: number };
  chart: FourPillars;
  day_stem: string;
  relation: CompatRelation;
  /** 풀이 글의 'A' 가 나(self)인지 상대(partner)인지 — 화면이 이름으로 바꿀 때 쓴다. 없으면(예전 저장분) 모른다 */
  textA?: 'self' | 'partner';
  /** 초대 링크로 본 궁합이면 그 초대의 토큰 — 계정마다 첫 초대 궁합 하나는 풀이 전체가 무료다 (paywall/entitle.ts) */
  invite?: string;
  /** 글을 쓸 때의 궁합 점수 — 지시문 버전이 올라도 점수가 그대로면 이 글을 그대로 쓴다 (pickSeenCompat) */
  score?: number;
}

export interface CompatSectionLike { label?: string; title: string; body: string }

/**
 * 한 사람 관점의 궁합 리딩 저장. self 가 주체, partner 가 상대.
 * client 는 세션 클라이언트(본인) 또는 service 클라이언트(상대 행 작성 시).
 */
export async function saveCompatReading(args: {
  client: SupabaseClient;
  userId: string;
  self: CompatPerson; fpSelf: FourPillars;
  partner: CompatPerson; fpPartner: FourPillars;
  relation: CompatRelation;
  cacheKey: string;
  sections: CompatSectionLike[];
  /** 초대 링크로 본 궁합이면 그 토큰 */
  invite?: string;
  /** 풀이 글의 'A' 가 self 인지 partner 인지 */
  textA?: 'self' | 'partner';
  /** 글을 쓸 때의 궁합 점수 */
  score?: number;
}): Promise<string | null> {
  const { client, userId, self, fpSelf, partner, fpPartner, relation, cacheKey, sections } = args;
  // 같은 두 사람을 초대로 먼저 보고 나중에 직접 넣어 다시 보면 같은 행을 덮어쓴다 — 초대 표시는 지우지 않는다
  let invite = args.invite;
  if (!invite) {
    try {
      const { data: prev } = await client.from('saju_readings').select('partner').eq('user_id', userId).eq('cache_key', cacheKey)
        .maybeSingle<{ partner: CompatPartner | null }>();
      invite = prev?.partner?.invite;
    } catch { /* 없으면 없는 대로 */ }
  }
  const partnerJson: CompatPartner = {
    name: partner.name ?? null,
    sex: partner.sex,
    birth: { year: partner.year, month: partner.month, day: partner.day, hour: partner.hour, minute: partner.minute, longitudeE: partner.longitudeE },
    chart: fpPartner,
    day_stem: fpPartner.day.stem,
    relation,
    ...(invite ? { invite } : {}),
    ...(args.textA ? { textA: args.textA } : {}),
    ...(typeof args.score === 'number' ? { score: args.score } : {}),
  };
  try {
    const { data, error } = await client.from('saju_readings').upsert({
      user_id: userId,
      type: 'compat',
      birth_year: self.year, birth_month: self.month, birth_day: self.day,
      birth_hour: self.hour, birth_minute: self.minute,
      birth_sex: self.sex, birth_longitude: self.longitudeE,
      birth_name: self.name ?? null,
      cache_key: cacheKey,
      day_stem: fpSelf.day.stem,
      day_element: STEM_DATA[fpSelf.day.stem].element,
      chart: fpSelf,
      engine_version: FACTSHEET_VERSION,
      partner: partnerJson,
      ai_sections: sections,
      last_viewed_at: new Date().toISOString(),
    }, { onConflict: 'user_id,cache_key' }).select('id').single<{ id: string }>();
    if (error || !data) return null;
    return data.id;
  } catch { return null; }
}

/** 원국 풀이와 같은 파서 (pipeline.parseSections). 기존 import 경로용 별칭. */
export function parseCompatSections(raw: string): CompatSectionLike[] {
  return parseSections(raw);
}
