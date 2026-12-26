import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { veilSections } from '@/lib/saju/paywall/catalog';
import { isLegacyRow, readingOpenFor } from '@/lib/saju/paywall/entitle';
import type { ReadingSection } from '@/app/api/saju/reading/route';
import type { FourPillars } from '@/lib/saju/engine';
import type { CompatPartner } from '@/lib/saju/compat-server';

export interface SavedReading {
  id:             string;
  type:           string;
  birth_year:     number;
  birth_month:    number;
  birth_day:      number;
  birth_hour:     number | null;
  birth_minute:   number;
  birth_sex:      string;
  birth_longitude: number;
  birth_name:     string | null;
  concern:        string | null;
  cache_key?:     string | null;
  ai_sections:    ReadingSection[] | null;
  chart:          FourPillars | null;
  engine_version: string | null;
  partner:        CompatPartner | null;
  day_stem:       string | null;
  day_element:    string | null;
  created_at:     string;
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const { data, error } = await supabase
    .from('saju_readings')
    .select('id,type,birth_year,birth_month,birth_day,birth_hour,birth_minute,birth_sex,birth_longitude,birth_name,concern,cache_key,ai_sections,chart,engine_version,partner,day_stem,day_element,created_at')
    .eq('id', id)
    .eq('user_id', user.id)
    .single();

  if (error || !data) return NextResponse.json({ error: 'not found' }, { status: 404 });
  const row = data as SavedReading;
  // 저장된 풀이를 다시 열 때 — 유료 전환 전에 저장된 줄이면 전부, 그 뒤의 줄은 그 생일로 샀을 때만
  if (row.ai_sections?.length) {
    const open = isLegacyRow(row.created_at) || await readingOpenFor(user.id, row.type, {
      year: row.birth_year, month: row.birth_month, day: row.birth_day, hour: row.birth_hour, minute: row.birth_minute ?? 0,
      sex: row.birth_sex, longitudeE: row.birth_longitude ?? 127.0,
    }, row.partner?.birth ?? null);
    row.ai_sections = veilSections(row.type, row.ai_sections, open);
  }
  return NextResponse.json(row);
}

/** DELETE — 내 리딩 삭제. 궁합이면 상대 출생정보(partner)도 함께 사라진다 (결정 ③ 삭제 버튼). */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const { error } = await supabase.from('saju_readings').delete().eq('id', id).eq('user_id', user.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
