/** 단톡방 궁합 — 서버 전용 (service_role). */
import { createServiceClient } from '@/lib/supabase/service';
import { calcSajuServer } from '@/lib/saju/server';
import { analyzeChart } from '@/lib/saju/chart';
import { cleanName } from '@/lib/saju/chemi';
import { memberFacts, type GroupMember } from '@/lib/saju/group';
import type { CompatPerson } from '@/lib/saju/compat-server';
import type { Branch, Element, Stem } from '@/lib/saju/constants';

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
  const { data: rows } = await svc.from('saju_group_members')
    .select('id,name,day_stem,day_branch,ratios,money,pals')
    .eq('group_id', g.id).order('created_at', { ascending: true });
  const members: GroupMember[] = (rows ?? []).map((r) => ({
    id: r.id as string,
    name: r.name as string,
    stem: r.day_stem as Stem,
    branch: r.day_branch as Branch,
    ratios: r.ratios as Record<Element, number>,
    money: r.money as number,
    pals: r.pals as number,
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
  };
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
