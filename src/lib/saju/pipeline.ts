/**
 * 풀이 요청 처리 흐름 — 원국 풀이(/api/saju/reading)·궁합(/api/saju/compat)·초대 수락이 같이 쓴다.
 *
 *   ① 이미 본 풀이(내 DB) → 크레딧 없이 그대로
 *   ② 크레딧 판정 (일일 한도 429 / 잔액 0 402)
 *   ③ Redis 캐시 (다른 사람이 같은 차트를 이미 풀었으면 LLM 없이)
 *   ④ 월 비용 킬스위치 → LLM → 파싱 → 캐시 저장
 *   ⑤ DB 저장 + 추천인 보상
 *
 * IO 는 전부 deps 로 받는다(순수 오케스트레이션). 그래서 라우트는 "입구(요청 파싱·계산)" 와
 * "출구(응답 모양)" 만 갖고, 순서·환불·킬스위치 규칙은 여기 한 곳에만 있다.
 * 반환값은 NextResponse 가 아니라 { status, body } 라서 테스트에서 그대로 비교할 수 있다.
 */
import { parseJsonArrayLoose } from './json-repair';
import { polishCopy } from './copy-rules';
import { fitSections, type SectionShape } from './writing-standard';
import { SAJU_ERROR } from './error-copy';

export interface ParsedSection { label?: string; title: string; body: string; /** 문단을 읽는 법 (writing-standard.ts SectionShape) — 없으면 예전 모양 */ shape?: SectionShape }

/** LLM 이 준 섹션 원형 — 필드가 문자열이 아닐 수 있어 String() 으로 정규화한다 */
interface RawSection { label?: string | number | null; title?: string | number | null; body?: string | number | null }

/**
 * LLM 응답(JSON 배열 문자열) → 섹션 배열. 원국 풀이와 궁합이 같은 형식을 쓴다.
 * 코드블록 제거 → 본문 속 날 줄바꿈 이스케이프 → 절단 복구까지 parseJsonArrayLoose 가 한다.
 * label 은 선택 필드다. LLM 이 대괄호를 떼지 않고 보내는 경우가 있어 벗겨둔다.
 */
export function parseSections(raw: string): ParsedSection[] {
  const parsed = parseJsonArrayLoose<RawSection>(raw);
  if (!Array.isArray(parsed)) throw new Error('LLM이 배열을 반환하지 않음');
  const sections = parsed
    .map((s: RawSection) => {
      const label = String(s?.label ?? '').replace(/^\[|\]$/g, '').trim();
      return {
        ...(label ? { label } : {}),
        // 뜻이 안 바뀌게 고칠 수 있는 말("저점 매수", "인생 최고점", "기운이 붙어")은 저장 전에 고친다 (copy-rules.ts)
        title: polishCopy(String(s?.title ?? '')),
        body:  polishCopy(String(s?.body  ?? '')),
      };
    })
    .filter(s => s.title || s.body);
  if (sections.length === 0) throw new Error('파싱된 섹션 없음');
  return sections;
}

/**
 * 파싱 + 칸 기준 맞추기 (writing-standard.ts). 칸 하나가 이상해도 풀이 전체를 버리지 않는다.
 * 저장된 원문(캐시)도 다시 읽을 때 같은 기준으로 맞춰진다.
 */
export function parseFittedSections(labels: string[], logLabel: string): (raw: string) => ParsedSection[] {
  return (raw: string) => {
    const { sections, notes } = fitSections(parseSections(raw), labels);
    if (notes.length) console.info(`[saju fit] ${logLabel} ${notes.map(n => `${n.label}:${n.what}`).join(' / ').slice(0, 400)}`);
    if (sections.length === 0) throw new Error('파싱된 섹션 없음');
    return sections;
  };
}

export type PipelineError = { ok: false; status: number; body: Record<string, unknown> };

const MONTHLY_CAP_BODY = { error: 'monthly_cap', message: '이번 달 준비된 풀이가 다 나갔어요. 다음 달 1일에 다시 열려요.' };
/** 같은 풀이를 이미 쓰고 있다 — 화면은 저장된 결과를 기다린다 (409: 예전 화면은 "다시 시도" 로 떨어진다) */
export const GENERATING_BODY = { error: 'generating', message: '지금 이 풀이를 쓰고 있어요. 끝나면 바로 보여 드릴게요.' };
const DAILY_LIMIT_BODY = { error: 'daily_limit', message: '오늘은 새 풀이를 많이 보셨어요. 내일 다시 열려요. 이미 보신 풀이는 지금도 다시 볼 수 있어요.' };

// ── ③④: 캐시 → LLM ──

export interface GenerateDeps<S> {
  cacheKey: string;
  /** Redis TTL. 없으면 영구. */
  cacheTtl?: number;
  /** false 면 Redis 를 건너뛰고 새로 생성 ("다시 풀이받기") */
  useCache: boolean;
  cacheGet(key: string): Promise<string | null>;
  cacheSet(key: string, value: string, ttl?: number): Promise<void>;
  cacheDel(key: string): Promise<void>;
  /** 월 비용 킬스위치. 한도에 걸리면 'cap', 그 밖의 오류는 throw. */
  reserveLLM(): Promise<'ok' | 'cap'>;
  releaseLLM(): Promise<void>;
  callLLM(): Promise<string>;
  parse(raw: string): S[];
  /** 생성이 실패해 사용자가 결과를 못 받을 때 — 크레딧 되돌리기 등 */
  onFail?(): Promise<void>;
}

/** 캐시에 있으면 캐시, 없으면 LLM. 성공하면 LLM 원문을 캐시에 넣는다. */
export async function generateSections<S>(d: GenerateDeps<S>): Promise<{ ok: true; sections: S[]; cached: boolean } | PipelineError> {
  if (d.useCache) {
    const hit = await d.cacheGet(d.cacheKey);
    if (hit) {
      try {
        return { ok: true, sections: d.parse(hit), cached: true };
      } catch {
        // 캐시 손상 → 재생성
        await d.cacheDel(d.cacheKey);
      }
    }
  }

  let reserved: 'ok' | 'cap';
  try {
    reserved = await d.reserveLLM();
  } catch (err) {
    await d.onFail?.();
    throw err;
  }
  if (reserved === 'cap') {
    await d.onFail?.();
    return { ok: false, status: 503, body: MONTHLY_CAP_BODY };
  }

  let raw: string;
  try {
    raw = await d.callLLM();
  } catch (err) {
    await d.releaseLLM();
    await d.onFail?.();
    console.error(`[saju] AI 호출 실패: ${err instanceof Error ? err.message : err}`);
    return { ok: false, status: 502, body: { error: SAJU_ERROR.aiFailed } };
  }

  let sections: S[];
  try {
    sections = d.parse(raw);
  } catch {
    await d.onFail?.();
    console.error(`[saju] AI 응답 파싱 실패: ${raw.slice(0, 200)}`);
    return { ok: false, status: 502, body: { error: SAJU_ERROR.aiFailed } };
  }

  await d.cacheSet(d.cacheKey, raw, d.cacheTtl);
  return { ok: true, sections, cached: false };
}

// ── ①~⑤: 크레딧을 쓰는 풀이 전체 ──

export type ChargeResult<C> =
  | { ok: true; credit: C; /** 실제로 크레딧을 깎았는지 — 실패 시 이때만 되돌린다 */ refundable: boolean;
      /** 풀이가 나온 뒤에 부른다 (하루에 받은 편 수 +1). 실패하면 부르지 않는다 */ settle?: () => Promise<void> }
  | { ok: false; reason?: 'daily_limit'; balance: number; earn: unknown };

export interface PaidReadingDeps<S, C> extends Omit<GenerateDeps<S>, 'useCache' | 'onFail'> {
  refresh: boolean;
  /** ① 내 DB 의 같은 풀이 */
  loadSeen(): Promise<{ id: string; sections: S[] } | null>;
  /** ① 에서 찾았을 때 할 일 (Redis 되채우기 등) */
  onSeen(sections: S[]): Promise<void>;
  seenCredit(): C;
  /** ② */
  charge(): Promise<ChargeResult<C>>;
  /** ② 잔액 0 일 때 안내 문구 — 기능마다 다르다 (궁합은 초대 링크를 권한다) */
  creditMessage: string;
  refund(): Promise<void>;
  /** ⑤ */
  save(sections: S[]): Promise<string | null>;
  rewardReferrer(): void;
  /**
   * 같은 풀이(user+cacheKey)를 쓰기 시작한다고 표시. 이미 누가 쓰고 있으면 false.
   * 새로고침·재진입 후 다시 누른 요청이 AI 를 두 번 부르지 않게 한다. 오류가 나면 true 로(막지 않는다).
   */
  claim?(): Promise<boolean>;
  /** 저장(또는 실패)이 끝나면 표시를 지운다 */
  release?(): Promise<void>;
}

export type PaidReadingResult<S, C> =
  | { ok: true; sections: S[]; cached: boolean; readingId: string | null; credit: C }
  | PipelineError;

export async function runPaidReading<S, C>(d: PaidReadingDeps<S, C>): Promise<PaidReadingResult<S, C>> {
  // ① 이미 본 것 = 무료 재열람
  if (!d.refresh) {
    const seen = await d.loadSeen();
    if (seen) {
      await d.onSeen(seen.sections);
      return { ok: true, sections: seen.sections, cached: true, readingId: seen.id, credit: d.seenCredit() };
    }
  }

  // 같은 풀이를 이미 쓰는 중이면 새로 쓰지 않는다 (크레딧도 깎지 않는다)
  if (d.claim && !(await d.claim())) {
    return { ok: false, status: 409, body: GENERATING_BODY };
  }
  try {
    return await chargeGenerateSave(d);
  } finally {
    await d.release?.();
  }
}

async function chargeGenerateSave<S, C>(d: PaidReadingDeps<S, C>): Promise<PaidReadingResult<S, C>> {
  // ② 크레딧
  const charge = await d.charge();
  if (!charge.ok && charge.reason === 'daily_limit') {
    return { ok: false, status: 429, body: DAILY_LIMIT_BODY };
  }
  if (!charge.ok) {
    return { ok: false, status: 402, body: { error: 'credit', message: d.creditMessage, balance: charge.balance, earn: charge.earn } };
  }
  // 크레딧을 실제로 깎은 경우만 되돌린다. 일일 무료는 되돌리지 않는다
  // (되돌리면 같은 날 무한 재시도가 가능해진다 — 실패는 캐시 미스이므로 재시도 비용이 곧 LLM 비용).
  const refundable = charge.refundable;

  // ③④
  const gen = await generateSections<S>({
    ...d,
    useCache: !d.refresh,
    onFail: async () => { if (refundable) await d.refund(); },
  });
  if (!gen.ok) return gen;

  // 풀이가 나왔다 — 이제야 하루에 받은 편 수에 센다 (실패한 시도는 세지 않는다)
  await charge.settle?.();

  // ⑤
  const readingId = await d.save(gen.sections);
  d.rewardReferrer();
  return { ok: true, sections: gen.sections, cached: gen.cached, readingId, credit: charge.credit };
}
