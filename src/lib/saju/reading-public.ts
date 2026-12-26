/**
 * 공개 공유용 리딩 로더 — 서버 전용.
 * 출생정보는 절대 밖으로 내보내지 않는다. chart 가 없는 옛 row 는 서버에서 계산해 채운다.
 */
import { createServiceClient } from '@/lib/supabase/service';
import { calcSajuServer } from '@/lib/saju/server';
import { FACTSHEET_VERSION } from '@/lib/saju/factsheet';
import type { FourPillars } from '@/lib/saju/engine';
import { publicChart } from '@/lib/saju/public-chart';
import { veilSections } from '@/lib/saju/paywall/catalog';
import { isLegacyRow, readingOpenFor, type PartnerBirth } from '@/lib/saju/paywall/entitle';

export interface PublicReading {
  id:             string;
  type:           string;
  chart:          FourPillars;
  engine_version: string;
  ai_sections:    { title: string; body: string }[] | null;
  day_stem:       string | null;
  day_element:    string | null;
  created_at:     string;
  /** 고민을 적고 받은 풀이인가 — 고민 글은 내보내지 않는다. 풀이 첫 섹션이 고민에 답하며 시작해서 미리보기 카드에선 뺀다 */
  has_concern:    boolean;
  /** 주인이 사지 않아 빠진 편 수 — 공유 화면·카드·PDF 에는 열린 편만 나간다 */
  locked_count:   number;
}

interface Row {
  id: string; type: string; user_id: string | null; partner: { birth?: PartnerBirth } | null;
  chart: FourPillars | null; engine_version: string | null;
  ai_sections: { title: string; body: string }[] | null;
  day_stem: string | null; day_element: string | null; created_at: string;
  birth_year: number; birth_month: number; birth_day: number;
  birth_hour: number | null; birth_minute: number | null;
  birth_sex: 'male' | 'female'; birth_longitude: number | null;
  concern: string | null;
}

export async function loadPublicReading(id: string): Promise<PublicReading | null> {
  const { data, error } = await createServiceClient()
    .from('saju_readings')
    .select('id,type,user_id,partner,chart,engine_version,ai_sections,day_stem,day_element,created_at,birth_year,birth_month,birth_day,birth_hour,birth_minute,birth_sex,birth_longitude,concern')
    .eq('id', id)
    .single<Row>();
  if (error || !data) return null;

  let chart = data.chart;
  let engineVersion = data.engine_version;
  if (!chart) {
    // 016 이전 row — 서버에서 계산 (출생정보는 여기서만 쓰고 응답에 넣지 않는다)
    try {
      chart = calcSajuServer(
        data.birth_year, data.birth_month, data.birth_day, data.birth_hour,
        data.birth_sex, data.birth_longitude ?? 127.0, data.birth_minute ?? 0, 'midnight',
      );
      engineVersion = FACTSHEET_VERSION;
    } catch {
      return null;
    }
  }

  // 공유 화면·카드·PDF 는 주인이 볼 수 있는 만큼만 — 사지 않은 풀이의 잠긴 편은 여기서 빠진다
  let sections = data.ai_sections;
  let lockedCount = 0;
  if (sections?.length) {
    const open = isLegacyRow(data.created_at) || await readingOpenFor(data.user_id, data.type, {
      year: data.birth_year, month: data.birth_month, day: data.birth_day, hour: data.birth_hour, minute: data.birth_minute ?? 0,
      sex: data.birth_sex, longitudeE: data.birth_longitude ?? 127.0,
    }, data.partner?.birth ?? null);
    const veiled = veilSections(data.type, sections, open);
    sections = veiled.filter(x => !(x as { locked?: boolean }).locked);
    lockedCount = veiled.length - sections.length;
  }

  return {
    id: data.id, type: data.type,
    // 출생 순간을 되짚을 수 있는 trace 값은 지우고 보낸다 (public-chart.ts)
    chart: publicChart(chart), engine_version: engineVersion ?? FACTSHEET_VERSION,
    ai_sections: sections,
    locked_count: lockedCount,
    day_stem: data.day_stem, day_element: data.day_element,
    created_at: data.created_at,
    has_concern: !!data.concern?.trim(),
  };
}
