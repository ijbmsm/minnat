/**
 * 누가 어떤 풀이를 다 볼 수 있는지 — 서버 전용 (2026-12-24).
 *
 * 열리는 경우는 둘뿐이다.
 *   1) 그 계정이 그 생일로 그 상품을 샀다 (saju_purchases: status = paid, subject_hash 일치). 환불되면 다시 잠긴다.
 *   2) 유료 전환(PAID_SINCE) 전에 그 계정이 그 생일로 그 풀이를 이미 받아 뒀다 — 사용자 결정 "이미 받아 둔 건 계속 열어 둬".
 * 기준은 생일 하나(리포트 하나)다. 같은 계정이라도 다른 생일이면 다시 잠긴다. 궁합은 '나' 쪽 생일로 본다.
 * 확인하다 DB 가 실패하면 잠근 채로 둔다 — 산 사람은 다시 열면 되고, 반대로 틀리면 글이 샌다.
 */
import { createServiceClient } from '@/lib/supabase/service';
import { PRODUCT_FOR, SOLD_READINGS, isGated } from './catalog';
import { subjectHash } from './payapp';

/** 유료 전환 시각. 이보다 먼저 저장된 풀이는 계속 열려 있다 */
export const PAID_SINCE = '2026-12-25T00:00:00+09:00';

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
    const hash = await subjectHash(self);
    const { data: paid } = await db.from('saju_purchases').select('id')
      .eq('user_id', userId).eq('product', PRODUCT_FOR[reading]).eq('status', 'paid').eq('subject_hash', hash).limit(1);
    if (paid?.length) return true;

    let q = db.from('saju_readings').select('id, partner')
      .eq('user_id', userId).eq('type', reading)
      .eq('birth_year', self.year).eq('birth_month', self.month).eq('birth_day', self.day).eq('birth_sex', self.sex)
      .lt('created_at', PAID_SINCE).limit(50);
    q = self.hour === null ? q.is('birth_hour', null) : q.eq('birth_hour', self.hour);
    const { data: old } = await q;
    if (!old?.length) return false;
    if (reading !== 'compat') return true;
    // 궁합은 같은 상대와 본 것만 — 상대가 바뀌면 다른 풀이다
    if (!partner) return false;
    return (old as { partner: { birth?: PartnerBirth } | null }[]).some(r => {
      const b = r.partner?.birth;
      return !!b && b.year === partner.year && b.month === partner.month && b.day === partner.day;
    });
  } catch (e) {
    console.warn('[saju entitle] 확인 실패 — 잠근 채로 둔다', String(e).slice(0, 120));
    return false;
  }
}
