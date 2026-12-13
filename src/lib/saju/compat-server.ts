/**
 * 궁합 서버 공통 — /api/saju/compat 와 초대 수락 라우트가 같이 쓴다.
 * 계산(공통 엔진: calcSajuServer → analyzeChart → compareCharts) → 캐시 키 → 프롬프트 → 저장(양쪽 saju_readings, type='compat', partner JSONB).
 * 요청 처리 순서(크레딧·캐시·LLM)는 pipeline.ts 가 원국 풀이와 같이 쓴다.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { calcSajuServer } from '@/lib/saju/server';
import { FACTSHEET_VERSION } from '@/lib/saju/factsheet';
import { analyzeCompat, buildCompatPrompt, type CompatAnalysis, type CompatRelation } from '@/lib/saju/compat';
import { COMPAT_FEATURE, COMPAT_RELATIONS } from '@/lib/saju/features';
import { kstYear } from '@/lib/saju/time';
import { parseSections } from '@/lib/saju/pipeline';
import { STEM_DATA } from '@/lib/saju/constants';
import type { FourPillars } from '@/lib/saju/engine';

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
  cacheKey: string;
  system: string;
  user: string;
}

export const COMPAT_PROMPT_VERSION = COMPAT_FEATURE.promptVersion;

export function computeCompat(personA: CompatPerson, personB: CompatPerson, relation: CompatRelation, tier: 'free' | 'paid' = 'free'): CompatComputed {
  const fpA = calcSajuServer(personA.year, personA.month, personA.day, personA.hour, personA.sex, personA.longitudeE, personA.minute, personA.dayBoundaryRule);
  const fpB = calcSajuServer(personB.year, personB.month, personB.day, personB.hour, personB.sex, personB.longitudeE, personB.minute, personB.dayBoundaryRule);
  // 궁합에 필요한 건 일간·신강약·용신·세력 비율뿐 — 원국 분석(analyzeChart)만 돌리고 풀이용 팩트시트는 만들지 않는다.
  const { analysis, chartA, chartB } = analyzeCompat(fpA, fpB);
  const advA = chartA.advanced;
  const advB = chartB.advanced;

  const hA = fpA.hour ? String(fpA.hour.gz) : 'x';
  const hB = fpB.hour ? String(fpB.hour.gz) : 'x';
  const year = kstYear();
  // A/B 순서가 바뀌어도 같은 키 — 두 차트 문자열을 정렬해 붙인다 (초대: 양쪽이 같은 풀이를 본다)
  const sigA = `${fpA.year.gz}-${fpA.month.gz}-${fpA.day.gz}-${hA}`;
  const sigB = `${fpB.year.gz}-${fpB.month.gz}-${fpB.day.gz}-${hB}`;
  const [s1, s2] = [sigA, sigB].sort();
  const cacheKey = `saju:compat:${COMPAT_PROMPT_VERSION}:${relation}:${s1}:${s2}:y${year}`;

  const { system, user } = buildCompatPrompt({
    personA: { stem: fpA.day.stem, branch: fpA.day.branch, element: STEM_DATA[fpA.day.stem].element, bodyStrength: advA.bodyStrength, yongsin: advA.yongSin.yongsin },
    personB: { stem: fpB.day.stem, branch: fpB.day.branch, element: STEM_DATA[fpB.day.stem].element, bodyStrength: advB.bodyStrength, yongsin: advB.yongSin.yongsin },
    analysis,
    relation,
  });

  return { fpA, fpB, analysis, cacheKey, system, user };
}

/** saju_readings.partner — 상대 정보 (결정 ③: 저장하되 이름은 선택, 삭제 가능) */
export interface CompatPartner {
  name:  string | null;
  sex:   'male' | 'female';
  birth: { year: number; month: number; day: number; hour: number | null; minute: number; longitudeE: number };
  chart: FourPillars;
  day_stem: string;
  relation: CompatRelation;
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
}): Promise<string | null> {
  const { client, userId, self, fpSelf, partner, fpPartner, relation, cacheKey, sections } = args;
  const partnerJson: CompatPartner = {
    name: partner.name ?? null,
    sex: partner.sex,
    birth: { year: partner.year, month: partner.month, day: partner.day, hour: partner.hour, minute: partner.minute, longitudeE: partner.longitudeE },
    chart: fpPartner,
    day_stem: fpPartner.day.stem,
    relation,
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
