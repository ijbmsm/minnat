/**
 * 누가 어떤 풀이를 다 볼 수 있는지 — 서버 전용 (2026-12-24, 2026-12-27 고침).
 *
 * 새로 쓰는 풀이가 열리는 경우는 둘이다 (readingOpenFor).
 *   1) 그 계정이 그 생일로 그 상품을 샀다 (saju_purchases: status = paid, subject_hash 일치). 환불되면 다시 잠긴다.
 *      운영자 계정도 같다 — "운영자 계정으로 열기" 가 0원 주문을 남겨야 열린다 (api/pay/admin-open).
 *   2) 궁합만: 그 계정이 초대 링크로 본 첫 궁합 하나 (보낸 사람·받은 사람 각자 1회) — 사용자 결정 "초대 링크 궁합은 1회만 무료".
 * 유료 전환(PAID_SINCE) 전에 받아 둔 풀이는 "그 글" 이 계속 열려 있다 — 새로 쓰는 글까지 무료가 되지는 않는다.
 *   · 저장된 줄을 다시 열 때: 그 줄이 전환 전에 저장됐으면 전부 보인다 (isLegacyRow).
 *   · 풀이를 요청할 때: 지금 요청으로 저장된 글이 아직 없고 전환 전에 받아 둔 같은 종류의 글이 있으면, 새로 쓰지 않고 그 글을 바로 돌려준다 (legacyReadingFor).
 *   2026-12-27 사용자: "이전에 받았던 본문이면 그냥 바로 떠야지 왜 로딩을 하면서 다시 쓰고 있어?" — 예전에는 받은 적만 있으면
 *   버전·상황이 다른 새 글까지 결제 없이 전부 썼다 (무료 판정은 생일로, 저장분 찾기는 요청 키로 따로 봤기 때문).
 * 기준은 생일 하나(리포트 하나)다. 같은 계정이라도 다른 생일이면 다시 잠긴다. 궁합은 '나' 쪽 생일로 본다.
 * 확인하다 DB 가 실패하면 잠근 채로 둔다 — 산 사람은 다시 열면 되고, 반대로 틀리면 글이 샌다.
 */
import { createServiceClient } from '@/lib/supabase/service';
import { PRODUCT_FOR, SOLD_READINGS, isGated } from './catalog';
import { hoursOfSijin, subjectHash, subjectHashes } from './subject';

/** 유료 전환 시각. 이보다 먼저 저장된 풀이는 계속 열려 있다 */
export const PAID_SINCE = '2026-12-24T19:56:00+09:00';

export interface Subject {
  year: number; month: number; day: number; hour: number | null; minute: number;
  sex: string; longitudeE: number;
}
export interface PartnerBirth { year: number; month: number; day: number }

export async function readingOpenFor(userId: string | null | undefined, reading: string, self: Subject, partner?: PartnerBirth | null): Promise<boolean> {
  if (!isGated(reading) || !SOLD_READINGS.includes(reading)) return true;
  if (!userId) return false;
  try {
    const db = createServiceClient();
    const hashes = await subjectHashes(self);
    const { data: paid } = await db.from('saju_purchases').select('id')
      .eq('user_id', userId).eq('product', PRODUCT_FOR[reading]).eq('status', 'paid').in('subject_hash', hashes).limit(1);
    if (paid?.length) return true;

    if (reading === 'compat' && partner && await firstInviteCompat(db, userId, self, partner)) return true;

    return false;
  } catch (e) {
    console.warn('[saju entitle] 확인 실패 — 잠근 채로 둔다', String(e).slice(0, 120));
    return false;
  }
}

/** 그 줄이 유료 전환 전에 저장된 풀이인가 — 그런 줄은 다시 열 때 전부 보인다 */
export function isLegacyRow(createdAt: string | null | undefined): boolean {
  return !!createdAt && new Date(createdAt).getTime() < new Date(PAID_SINCE).getTime();
}

/**
 * 유료 전환 전에 그 계정이 그 생일로 받아 둔 같은 종류의 풀이 (가장 최근 것). 궁합은 같은 상대와 본 것만.
 * 지금 요청(cacheKey)으로 전환 뒤에 저장된 글이 이미 있으면 null — 새로 받기를 고른 사람에게 옛 글이 다시 뜨지 않게.
 */
export async function legacyReadingFor<S = unknown>(userId: string | null | undefined, reading: string, self: Subject, cacheKey: string, partner?: PartnerBirth | null): Promise<{ id: string; sections: S[] } | null> {
  if (!userId || !isGated(reading) || !SOLD_READINGS.includes(reading)) return null;
  try {
    const db = createServiceClient();
    const { data: newer } = await db.from('saju_readings').select('id')
      .eq('user_id', userId).eq('cache_key', cacheKey).gte('created_at', PAID_SINCE).limit(1);
    if (newer?.length) return null;
    let q = db.from('saju_readings').select('id, partner, ai_sections')
      .eq('user_id', userId).eq('type', reading)
      .eq('birth_year', self.year).eq('birth_month', self.month).eq('birth_day', self.day).eq('birth_sex', self.sex)
      .lt('created_at', PAID_SINCE).order('created_at', { ascending: false }).limit(50);
    // 구매와 같은 기준(시진)으로 찾는다 — 분·경도는 보지 않는다 (paywall/subject.ts)
    q = self.hour === null ? q.is('birth_hour', null) : q.in('birth_hour', hoursOfSijin(self.hour));
    const { data } = await q;
    const rows = (data ?? []) as { id: string; partner: { birth?: PartnerBirth } | null; ai_sections: S[] | null }[];
    const hit = rows.find(r => {
      if (!r.ai_sections?.length) return false;
      if (reading !== 'compat') return true;
      const b = r.partner?.birth;
      return !!partner && !!b && b.year === partner.year && b.month === partner.month && b.day === partner.day;
    });
    return hit ? { id: hit.id, sections: hit.ai_sections! } : null;
  } catch (e) {
    console.warn('[saju entitle] 받아 둔 풀이 확인 실패', String(e).slice(0, 120));
    return null;
  }
}

/** 초대 궁합 1회 무료를 적어 두는 0원 주문 — 풀이 줄은 사용자가 지울 수 있어서 거기에 기대면 지운 뒤 무료가 되살아났다 (2026-12-27 플랜 6) */
export const INVITE_FREE_PRODUCT = 'compat_invite';
const partnerKey = (b: PartnerBirth) => `${b.year}-${b.month}-${b.day}`;

export interface InviteFreeRecord { subjectHash: string | null; partner: string | null }
export interface InviteFirstReading { self: Subject; partner: PartnerBirth }

/**
 * 이 궁합이 그 계정의 초대 무료 1회에 해당하는가.
 *   · 적어 둔 주문이 있으면 그 주문의 두 사람과 같을 때만.
 *   · 주문이 없으면(이 기록을 만들기 전에 본 계정) 남아 있는 가장 오래된 초대 궁합과 같을 때 — 그리고 그것을 주문으로 적어 둔다 (record).
 *   · 둘 다 없으면 아니다.
 */
export function inviteFreeDecision(a: {
  record: InviteFreeRecord | null; first: InviteFirstReading | null;
  selfHashes: string[]; partner: PartnerBirth; firstHashes?: string[];
}): { open: boolean; record: boolean } {
  if (a.record) return { open: !!a.record.subjectHash && a.selfHashes.includes(a.record.subjectHash) && a.record.partner === partnerKey(a.partner), record: false };
  if (!a.first) return { open: false, record: false };
  const sameSelf = (a.firstHashes ?? []).some(h => a.selfHashes.includes(h));
  return { open: sameSelf && partnerKey(a.first.partner) === partnerKey(a.partner), record: true };
}

async function inviteFreeRecord(db: ReturnType<typeof createServiceClient>, userId: string): Promise<InviteFreeRecord | null> {
  const { data } = await db.from('saju_purchases').select('subject_hash, provider_payment_id')
    .eq('user_id', userId).eq('product', INVITE_FREE_PRODUCT).eq('status', 'paid')
    .order('created_at', { ascending: true }).limit(1)
    .maybeSingle<{ subject_hash: string | null; provider_payment_id: string | null }>();
  return data ? { subjectHash: data.subject_hash, partner: data.provider_payment_id } : null;
}

async function firstInviteReading(db: ReturnType<typeof createServiceClient>, userId: string): Promise<InviteFirstReading | null> {
  const { data } = await db.from('saju_readings')
    .select('birth_year, birth_month, birth_day, birth_hour, birth_minute, birth_sex, birth_longitude, partner')
    .eq('user_id', userId).eq('type', 'compat').not('partner->>invite', 'is', null)
    .order('created_at', { ascending: true }).limit(1)
    .maybeSingle<{ birth_year: number; birth_month: number; birth_day: number; birth_hour: number | null; birth_minute: number | null; birth_sex: string; birth_longitude: number | null; partner: { birth?: PartnerBirth } | null }>();
  const b = data?.partner?.birth;
  if (!data || !b) return null;
  return {
    self: { year: data.birth_year, month: data.birth_month, day: data.birth_day, hour: data.birth_hour, minute: data.birth_minute ?? 0, sex: data.birth_sex, longitudeE: data.birth_longitude ?? 127 },
    partner: { year: b.year, month: b.month, day: b.day },
  };
}

async function writeInviteFree(db: ReturnType<typeof createServiceClient>, userId: string, first: InviteFirstReading): Promise<void> {
  const rand = Array.from(crypto.getRandomValues(new Uint8Array(6)), b => b.toString(16).padStart(2, '0')).join('');
  await db.from('saju_purchases').insert({
    order_id: `sj_invite_${Date.now().toString(36)}_${rand}`, provider: 'invite', product: INVITE_FREE_PRODUCT, amount: 0, price_variant: 'base',
    status: 'paid', paid_at: new Date().toISOString(), user_id: userId,
    subject_hash: await subjectHash(first.self), provider_payment_id: partnerKey(first.partner),
  });
}

/** 초대 궁합을 저장한 뒤에 부른다 — 이 계정의 무료 1회가 아직 안 적혀 있으면 가장 오래된 초대 궁합으로 적는다 */
export async function recordInviteFree(userId: string | null | undefined): Promise<void> {
  if (!userId) return;
  try {
    const db = createServiceClient();
    if (await inviteFreeRecord(db, userId)) return;
    const first = await firstInviteReading(db, userId);
    if (first) await writeInviteFree(db, userId, first);
  } catch (e) { console.warn('[saju entitle] 초대 무료 기록 실패', String(e).slice(0, 120)); }
}

/** 이 궁합이 그 계정이 초대 링크로 본 첫 궁합인가 — 적어 둔 0원 주문으로 본다 (없으면 남아 있는 가장 오래된 초대 궁합으로 보고 적어 둔다) */
async function firstInviteCompat(db: ReturnType<typeof createServiceClient>, userId: string, self: Subject, partner: PartnerBirth): Promise<boolean> {
  const record = await inviteFreeRecord(db, userId);
  const first = record ? null : await firstInviteReading(db, userId);
  const d = inviteFreeDecision({
    record, first, partner, selfHashes: await subjectHashes(self),
    firstHashes: first ? await subjectHashes(first.self) : undefined,
  });
  if (d.record && first) { try { await writeInviteFree(db, userId, first); } catch { /* 다음에 다시 적는다 */ } }
  return d.open;
}

/**
 * 초대를 수락해 지금 쓰려는 궁합이 그 계정에게 전부 열릴 것인가 — 쓰기 전에 어느 단계로 쓸지 정하려고 본다.
 * 이미 열려 있거나(샀거나 무료 1회로 본 그 궁합), 아직 초대 무료를 쓴 적이 없으면(이번이 첫 번째) 열린다.
 */
export async function inviteCompatWillOpen(userId: string | null | undefined, self: Subject, partner: PartnerBirth): Promise<boolean> {
  if (!userId) return false;
  if (await readingOpenFor(userId, 'compat', self, partner)) return true;
  try {
    const db = createServiceClient();
    if (await inviteFreeRecord(db, userId)) return false;
    return !(await firstInviteReading(db, userId));
  } catch { return false; }
}

/**
 * 저장된 글이 먼저다 (2026-12-27 플랜 5 W3) — 지시문 버전만 다른 내 저장분이 있으면 그 줄의 키를 돌려준다.
 * 예전에는 저장분을 버전이 든 요청 키로만 찾아서, 버전이 오르면 산 풀이도 1분 로딩 뒤 다른 글로 바뀌었고
 * 맛보기 제목을 보고 샀는데 다른 제목의 글이 왔다. 같은 생일·같은 해·같은 상황·같은 고민이면 저장된 글을 그대로 쓴다.
 * (궁합은 findSeenCompat 가 같은 일을 한다.) 유료 전환 전 줄은 키 모양이 달라 여기서 잡히지 않는다 — legacyReadingFor 가 맡는다.
 */
export async function savedKeyFor(userId: string | null | undefined, reading: string, requestKey: string): Promise<string> {
  if (!userId || !isGated(reading)) return requestKey;
  const m = /^(saju:r:)[^:]+(:.*)$/.exec(requestKey);
  if (!m) return requestKey;
  const pattern = `${m[1]}%${m[2].replace(/[\\%_]/g, c => `\\${c}`)}`;
  try {
    const { data } = await createServiceClient().from('saju_readings').select('cache_key')
      .eq('user_id', userId).eq('type', reading).like('cache_key', pattern).not('ai_sections', 'is', null)
      .order('created_at', { ascending: false }).limit(10);
    const keys = ((data ?? []) as { cache_key: string }[]).map(r => r.cache_key);
    return keys.includes(requestKey) ? requestKey : (keys[0] ?? requestKey);
  } catch { return requestKey; }
}
