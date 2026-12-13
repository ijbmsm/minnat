import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export interface SajuHistoryItem {
  id:             string;
  type:           'full' | 'today' | 'love' | 'career' | 'compat';
  partner_name:   string | null;
  birth_year:     number;
  birth_month:    number;
  birth_day:      number;
  birth_hour:     number | null;
  birth_minute:   number | null;
  birth_sex:      string;
  birth_longitude: number;
  birth_name:     string | null;
  concern:        string | null;
  cache_key:      string;
  day_stem:       string | null;
  day_element:    string | null;
  last_viewed_at: string;
  created_at:     string;
}

/** GET ?limit=&offset= — 마이페이지는 더 보기로 넘겨 본다 (limit 최대 100). */
export async function GET(req: Request): Promise<NextResponse> {
  const sp = new URL(req.url).searchParams;
  const limit = Math.min(Math.max(Number(sp.get('limit')) || 20, 1), 100);
  const offset = Math.max(Number(sp.get('offset')) || 0, 0);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const { data, error } = await supabase
    .from('saju_readings')
    .select('id,type,birth_year,birth_month,birth_day,birth_hour,birth_minute,birth_sex,birth_longitude,birth_name,concern,cache_key,day_stem,day_element,last_viewed_at,created_at,partner')
    .eq('user_id', user.id)
    .order('last_viewed_at', { ascending: false })
    .range(offset, offset + limit);   // 한 개 더 받아서 다음 쪽이 있는지 본다

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const rows = (data ?? []) as unknown[];
  const hasMore = rows.length > limit;
  const items: SajuHistoryItem[] = (rows.slice(0, limit) as Array<Omit<SajuHistoryItem, 'partner_name'> & { partner: { name?: string | null } | null }>).map(row => {
    const { partner, ...rest } = row;
    return { ...rest, partner_name: partner?.name ?? null };
  });
  return NextResponse.json({ items, hasMore }, { headers: { 'Cache-Control': 'no-store' } });
}
