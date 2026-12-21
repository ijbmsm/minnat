/** 단톡방 궁합 — 서버 전용 (service_role). */
import { createServiceClient } from '@/lib/supabase/service';
import { calcSajuServer } from '@/lib/saju/server';
import { analyzeChart } from '@/lib/saju/chart';
import { cleanName } from '@/lib/saju/chemi';
import { memberFacts, type GroupMember } from '@/lib/saju/group';
import type { CompatPerson } from '@/lib/saju/compat-server';
import type { Branch, Element, Stem } from '@/lib/saju/constants';
import { kstWallToUTC } from '@/lib/saju/kst-offset';
import { isMoonFacts, moonFacts, type MoonFacts } from '@/lib/saju/kundali';

export interface GroupView {
  token: string;
  title: string | null;
  expired: boolean;
  expiresAt: string;
  members: GroupMember[];
}

export async function loadGroup(token: string): Promise<GroupView | null> {
  if (!/^[A-Za-z0-9]{8,32}$/.test(token)) return null;
  const svc = createServiceClient();
  const { data: g } = await svc.from('saju_groups').select('id,token,title,expires_at').eq('token', token).maybeSingle();
  if (!g) return null;
  const cols = 'id,name,day_stem,day_branch,ratios,money,pals';
  const sel = (c: string) => svc.from('saju_group_members').select(c).eq('group_id', g.id).order('created_at', { ascending: true });
  let res = await sel(`${cols},moon`);
  // 055 마이그레이션 전 DB — moon 칸 없이 다시 읽는다 (쿤달리만 빠지고 방은 그대로 보인다)
  if (res.error && isMissingColumn(res.error)) res = await sel(cols);
  const rows = (res.data ?? []) as unknown as Record<string, unknown>[];
  const members: GroupMember[] = (rows ?? []).map((r) => ({
    id: r.id as string,
    name: r.name as string,
    stem: r.day_stem as Stem,
    branch: r.day_branch as Branch,
    ratios: r.ratios as Record<Element, number>,
    money: r.money as number,
    pals: r.pals as number,
    moon: isMoonFacts(r.moon) ? r.moon : null,
  }));
  return { token: g.token, title: g.title, expiresAt: g.expires_at, expired: new Date(g.expires_at).getTime() < Date.now(), members };
}

/** 생년월일로 계산 → 저장할 것만 남긴다. 생년월일은 여기서 버린다 */
export function computeMember(person: CompatPerson, name: string) {
  const fp = calcSajuServer(person.year, person.month, person.day, person.hour, person.sex, person.longitudeE, person.minute, person.dayBoundaryRule);
  const f = memberFacts(analyzeChart(fp));
  return {
    name: cleanName(name),
    day_stem: f.stem,
    day_branch: f.branch,
    ratios: f.ratios,
    money: f.money,
    pals: f.pals,
    moon: birthMoon(person),
  };
}

/**
 * 인도 쿤달리용 달자리 — 한국 시계 시각 기준. 시각을 모르면 그날 정오로 보고,
 * 그날 0시와 24시의 달자리가 다르면 sure=false 로 남긴다 (화면에 "시각 모르면 달라질 수 있어요").
 */
export function birthMoon(person: Pick<CompatPerson, 'year' | 'month' | 'day' | 'hour' | 'minute'>): MoonFacts {
  const { year: y, month: m, day: d } = person;
  if (person.hour != null) return moonFacts(kstWallToUTC(y, m, d, person.hour, person.minute ?? 0).utc.getTime());
  const next = new Date(Date.UTC(y, m - 1, d + 1));
  const start = kstWallToUTC(y, m, d, 0, 0).utc.getTime();
  const end = kstWallToUTC(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate(), 0, 0).utc.getTime();
  return moonFacts(kstWallToUTC(y, m, d, 12, 0).utc.getTime(), [start, end]);
}

function isMissingColumn(e: { code?: string; message?: string }): boolean {
  return e.code === '42703' || e.code === 'PGRST204' || /moon/.test(e.message ?? '');
}

type MemberRow = ReturnType<typeof computeMember> & { group_id: string; member_key: string };

/** 멤버 한 명 넣기. 055 마이그레이션 전 DB 면 moon 없이 다시 넣는다 */
export async function insertMember(svc: ReturnType<typeof createServiceClient>, row: MemberRow) {
  const first = await svc.from('saju_group_members').insert(row).select('id').single();
  if (!first.error || !isMissingColumn(first.error)) return first;
  const { moon: _moon, ...rest } = row;
  void _moon;
  return svc.from('saju_group_members').insert(rest).select('id').single();
}

export function newMemberKey(): string {
  const b = new Uint8Array(18);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}

export async function hashKey(key: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  return Array.from(new Uint8Array(buf), (x) => x.toString(16).padStart(2, '0')).join('');
}

/** 방 만들기 화면의 예시 방 — 지어낸 이름·생일 4명. 계산은 진짜 방과 똑같다 (저장 안 함).
 *  역할·동물이 겹치지 않고 1등·지뢰·인도식 1등이 다 갈리는 조합으로 골랐다 */
const EXAMPLE: Array<[string, number, number, number, number | null]> = [
  ['지수', 1992, 2, 17, 0],
  ['민호', 1993, 7, 21, 8],
  ['서연', 1994, 11, 9, 17],
  ['태현', 1991, 10, 24, 16],
];
export function exampleGroup(): GroupMember[] {
  return EXAMPLE.map(([name, year, month, day, hour], i) => {
    const r = computeMember({ year, month, day, hour, minute: 0, sex: 'male', longitudeE: 127, dayBoundaryRule: 'midnight' }, name);
    return { id: `ex${i}`, name: r.name, stem: r.day_stem, branch: r.day_branch, ratios: r.ratios, money: r.money, pals: r.pals, moon: r.moon };
  });
}
