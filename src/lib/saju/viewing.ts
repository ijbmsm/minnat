/**
 * 지금 보고 있는 결과 — 사주 화면이 결과를 되살리고 다른 화면으로 넘기는 한 곳 (2026-12-30).
 *
 * 규칙 셋
 *  1. 결과를 보고 있다는 사실은 주소에 둔다 (`?r=1`). 뒤로 오기·새로고침이 저절로 맞는다.
 *  2. 누구의 결과인지는 종류마다 저장 칸 하나(`saju:view:<종류>`, 이 탭에서만)에 통째로 둔다. 생일은 주소에 싣지 않는다.
 *  3. 다른 화면이나 로그인으로 넘길 때는 받을 종류의 칸에 쓰고 그 결과 주소로 보낸다.
 *     로그인하지 않고 뒤로 오면 그 주소를 연 적이 없으니 나중에 저절로 열리지 않는다.
 *
 * 예전에는 화면마다 따로 적고 따로 되살려서, 나가는 길이 늘 때마다 결과가 사라지거나 엉뚱한 화면이 저절로 열렸다.
 * 순수 함수 + 얇은 저장소 래퍼. 저장을 못 해도 화면은 입력 칸으로 돈다.
 */
import { isLoveStatus, type LoveStatus } from './features/love-status';
import { STEMS } from './constants';
import { loginHref } from '@/lib/login';

export interface ViewPerson {
  year: number; month: number; day: number;
  /** 모르면 null */
  hour: number | null; minute: number;
  sex: 'male' | 'female';
  longitudeE: number;
  dayBoundaryRule: 'midnight' | 'zi_hour';
  applyHapHwa: boolean;
  name?: string;
  concern?: string;
  /** 지금 연애 상황 */
  loveStatus?: LoveStatus;
}

/** 궁합 입력 칸 그대로 (saju-compat-ui 의 CompatPersonForm 과 같은 모양) */
export interface ViewForm {
  name: string; year: string; month: string; day: string; hour: string; minute: string;
  sex: '' | 'male' | 'female'; unknownHour: boolean;
}

export type ReadingKind = 'full' | 'love' | 'career' | 'today';

export interface Views {
  full: { person: ViewPerson };
  love: { person: ViewPerson };
  career: { person: ViewPerson };
  today: { person: ViewPerson; /** 해설을 열어 본 날(KST) — 그날 안에 돌아오면 열린 채로 둔다 */ openDay?: string; /** 로그인 없이 받은 해설 — 계정에 남지 않아 이 탭에만 둔다 */ kept?: KeptReading };
  /** teaser·dayStem 은 서버가 준 무료 결과 — 되살릴 때마다 서버에 다시 묻지 않으려고 같이 둔다 */
  report2027: { person: ViewPerson; situation: string | null; teaser?: unknown; dayStem?: string | null };
  compat: { a: ViewForm; b: ViewForm; relation: string; mode: 'both' | 'invite' };
  invite: { token: string; form: ViewForm };
  manse: { form: ManseForm };
  world: { form: ManseForm };
}

/** 만세력·나라마다의 입력 칸 그대로 — 음력·윤달·시각을 담는다 */
export interface ManseForm {
  year: string; month: string; day: string; calType: 'solar' | 'lunar'; isLeapMonth: boolean;
  /** 'HH:MM' */ time: string; unknownHour: boolean; sex: '' | 'male' | 'female';
}

/** 받은 해설 — 서버 응답 그대로에 받은 날을 붙인다 */
export interface KeptReading { day: string; data: { sections: { title: string; body: string; label?: string }[] } & Record<string, unknown> }
export type ViewKind = keyof Views;

/** 오늘 (한국 시간) 'YYYY-MM-DD' — 서버의 kstToday 와 같은 날 */
export function kstDay(now: Date = new Date()): string { return new Date(now.getTime() + 9 * 3600_000).toISOString().slice(0, 10); }

const PATHS: Record<Exclude<ViewKind, 'invite'>, string> = {
  full: '/saju/full', love: '/saju/love', career: '/saju/career', today: '/saju/today',
  report2027: '/saju/2027/report', compat: '/saju/compat', manse: '/saju/manse', world: '/saju/world',
};

// ── 주소 ──

/** 결과 화면의 주소 */
export function viewHref(kind: Exclude<ViewKind, 'invite'>): string {
  return `${PATHS[kind]}?r=1`;
}

/**
 * 주소가 결과를 가리키는가. order 는 결제하고 돌아온 주소다.
 * back=1 은 2026-12-30 전에 로그인하러 간 사람의 주소 — 2027-01-07 뒤에 지운다
 */
export function isShown(q: Pick<URLSearchParams, 'get'>): boolean {
  return q.get('r') === '1' || !!q.get('order') || q.get('back') === '1';
}

/** 지금 주소를 결과 주소(또는 입력 주소)로 바꾼 값. 결제 번호 같은 다른 값은 그대로 둔다 */
export function hrefWithShown(href: string, shown: boolean): string {
  const u = new URL(href, 'https://x.invalid');
  for (const k of ['back', 'go', 'r']) u.searchParams.delete(k);
  if (shown) u.searchParams.set('r', '1');
  return `${u.pathname}${u.search}${u.hash}`;
}

/** 결과를 되살릴 수 있게 로그인으로 보내는 주소 */
export function loginToView(kind: Exclude<ViewKind, 'invite'>): string {
  // 결제를 확인하던 중이었으면 주문 번호도 들고 간다 — 돌아와서 이어서 확인한다
  const order = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('order');
  return loginHref(viewHref(kind) + (order ? `&order=${encodeURIComponent(order)}` : ''));
}

// ── 모양 검사 (저장된 JSON 을 믿지 않는다) ──

const isObj = (o: unknown): o is Record<string, unknown> => !!o && typeof o === 'object' && !Array.isArray(o);
const isInt = (n: unknown, lo: number, hi: number): n is number => typeof n === 'number' && Number.isInteger(n) && n >= lo && n <= hi;
const text = (v: unknown, max: number): string | undefined => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined);

export function parsePerson(o: unknown): ViewPerson | null {
  if (!isObj(o)) return null;
  if (!isInt(o.year, 1900, 2100) || !isInt(o.month, 1, 12) || !isInt(o.day, 1, 31)) return null;
  const hour = o.hour ?? null;
  if (!(hour === null || isInt(hour, 0, 23))) return null;
  if (o.sex !== 'male' && o.sex !== 'female') return null;
  const lon = o.longitudeE ?? 127.0;
  if (typeof lon !== 'number' || !Number.isFinite(lon) || lon < -180 || lon > 180) return null;
  const name = text(o.name, 20), concern = text(o.concern, 500);
  return {
    year: o.year, month: o.month, day: o.day, hour, minute: isInt(o.minute, 0, 59) ? o.minute : 0,
    sex: o.sex, longitudeE: lon, dayBoundaryRule: o.dayBoundaryRule === 'zi_hour' ? 'zi_hour' : 'midnight', applyHapHwa: !!o.applyHapHwa,
    ...(name ? { name } : {}), ...(concern ? { concern } : {}),
    ...(isLoveStatus(o.loveStatus) ? { loveStatus: o.loveStatus } : {}),
  };
}

function parseForm(o: unknown): ViewForm | null {
  if (!isObj(o)) return null;
  const s = (k: string) => (typeof o[k] === 'string' ? (o[k] as string).slice(0, 40) : '');
  return {
    name: s('name'), year: s('year'), month: s('month'), day: s('day'), hour: s('hour'), minute: s('minute'),
    sex: o.sex === 'male' || o.sex === 'female' ? o.sex : '', unknownHour: !!o.unknownHour,
  };
}

function parseManse(o: unknown): ManseForm | null {
  if (!isObj(o)) return null;
  const s = (k: string) => (typeof o[k] === 'string' ? (o[k] as string).slice(0, 10) : '');
  return {
    year: s('year'), month: s('month'), day: s('day'), calType: o.calType === 'lunar' ? 'lunar' : 'solar', isLeapMonth: !!o.isLeapMonth,
    time: /^\d{2}:\d{2}$/.test(s('time')) ? s('time') : '', unknownHour: !!o.unknownHour, sex: o.sex === 'male' || o.sex === 'female' ? o.sex : '',
  };
}

function isKept(o: unknown): o is KeptReading {
  return isObj(o) && typeof o.day === 'string' && isObj(o.data) && Array.isArray(o.data.cautions) && Array.isArray(o.data.sections) && o.data.sections.length > 0
    && o.data.sections.every(x => isObj(x) && typeof x.title === 'string' && typeof x.body === 'string');
}

/** 받아 둔 무료 결과 — 화면이 바로 그리는 값이라, 모양이 다르면(깨짐·배포로 바뀜) 버리고 서버에 다시 묻는다 */
function isTeaser(o: unknown): boolean {
  return isObj(o) && typeof o.score === 'number' && typeof o.phrase === 'string' && typeof o.worst === 'number'
    && Array.isArray(o.totals) && o.totals.length === 12 && o.totals.every(n => typeof n === 'number')
    && Array.isArray(o.best) && Array.isArray(o.lockedTitles) && Array.isArray(o.domainYear)
    && isObj(o.taste) && isObj(o.taste.scores) && isObj(o.low);
}

const RELATIONS = ['lover', 'spouse', 'friend', 'coworker', 'family'];

export function parseView<K extends ViewKind>(kind: K, raw: string | null): Views[K] | null {
  if (!raw) return null;
  let o: unknown;
  try { o = JSON.parse(raw); } catch { return null; }
  if (!isObj(o)) return null;
  const out = ((): Views[ViewKind] | null => {
    if (kind === 'compat') {
      const a = parseForm(o.a), b = parseForm(o.b);
      if (!a || !b) return null;
      return { a, b, relation: typeof o.relation === 'string' ? o.relation : RELATIONS[0], mode: o.mode === 'invite' ? 'invite' : 'both' };
    }
    if (kind === 'invite') {
      const form = parseForm(o.form);
      return form && typeof o.token === 'string' ? { token: o.token, form } : null;
    }
    if (kind === 'manse' || kind === 'world') { const form = parseManse(o.form); return form ? { form } : null; }
    const person = parsePerson(o.person);
    if (!person) return null;
    if (kind === 'today') return { person, ...(typeof o.openDay === 'string' ? { openDay: o.openDay } : {}), ...(isKept(o.kept) ? { kept: o.kept } : {}) };
    if (kind !== 'report2027') return { person };
    return {
      person, situation: typeof o.situation === 'string' ? o.situation : null,
      ...(isTeaser(o.teaser) ? { teaser: o.teaser } : {}),
      dayStem: (STEMS as readonly string[]).includes(o.dayStem as string) ? o.dayStem as string : null,
    };
  })();
  return out as Views[K] | null;
}

// ── 저장소 (브라우저에서만) ──

const keyOf = (kind: ViewKind) => `saju:view:${kind}`;
const DRAFT_KEY = 'saju:form';
const GROUP_ME_KEY = 'saju:group-me';

export function saveView<K extends ViewKind>(kind: K, view: Views[K]): void {
  try { sessionStorage.setItem(keyOf(kind), JSON.stringify(view)); } catch { /* 저장 못 해도 화면은 그대로 */ }
}

export function loadView<K extends ViewKind>(kind: K): Views[K] | null {
  try { return parseView(kind, sessionStorage.getItem(keyOf(kind))) ?? legacyView(kind); } catch { return null; }
}

export function clearView(kind: ViewKind): void {
  try { sessionStorage.removeItem(keyOf(kind)); } catch { /* ignore */ }
}

const samePerson = (a: ViewPerson, b: ViewPerson) => a.year === b.year && a.month === b.month && a.day === b.day && a.hour === b.hour && a.minute === b.minute && a.sex === b.sex && a.longitudeE === b.longitudeE;

/** 오늘 이 사람의 해설을 이미 열었는가, 받아 둔 글이 있는가 (날이 바뀌면 둘 다 없다) */
export function todayState(person: ViewPerson, now: Date = new Date()): { open: boolean; kept: KeptReading['data'] | null } {
  const v = loadView('today');
  if (!v || !samePerson(v.person, person)) return { open: false, kept: null };
  const day = kstDay(now);
  return { open: v.openDay === day, kept: v.kept?.day === day ? v.kept.data : null };
}
/** 해설을 연다고 적어 둔다. 받은 글이 있으면 같이 남긴다 */
export function openToday(person: ViewPerson, kept?: KeptReading['data'], now: Date = new Date()): void {
  const day = kstDay(now);
  const old = todayState(person, now).kept;
  const data = kept ?? old;
  saveView('today', { person, openDay: day, ...(data ? { kept: { day, data } } : {}) });
}

/** 2026-12-30 전에 결제하러 떠난 사람이 돌아왔을 때만 쓴다 — 2027-01-07 뒤에 지운다 */
function legacyView<K extends ViewKind>(kind: K): Views[K] | null {
  const get = (k: string) => sessionStorage.getItem(k);
  if (kind === 'report2027') {
    const p = get('saju:report2027:pending');
    if (!p) return null;
    const love = get('saju:report2027:love');
    return parseView(kind, JSON.stringify({ person: { ...JSON.parse(p), ...(love ? { loveStatus: love } : {}) }, situation: get('saju:report2027:situation') }));
  }
  if (kind === 'compat') return parseView(kind, get('saju:compat-form'));
  if (kind === 'invite') return parseView(kind, get('saju:invite-form'));
  return null;
}

/** 종합·연애·직업·오늘의 입력 칸에 치던 값 (고급 설정까지 그대로) */
export function saveDraft(form: object): void {
  try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify(form)); } catch { /* ignore */ }
}
export function loadDraft(): Record<string, unknown> | null {
  try { const o: unknown = JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? 'null'); return isObj(o) ? o : null; } catch { return null; }
}

/** 단톡방 궁합의 내 칸에 채워 둘 이름·생일 (시간·성별은 넘기지 않는다) */
export interface GroupMe { year: number; month: number; day: number; name?: string }
export function saveGroupMe(me: GroupMe): void {
  try { sessionStorage.setItem(GROUP_ME_KEY, JSON.stringify({ year: me.year, month: me.month, day: me.day, name: me.name })); } catch { /* ignore */ }
}
export function loadGroupMe(): GroupMe | null {
  try {
    const o: unknown = JSON.parse(sessionStorage.getItem(GROUP_ME_KEY) ?? 'null');
    if (!isObj(o) || !isInt(o.year, 1900, 2100) || !isInt(o.month, 1, 12) || !isInt(o.day, 1, 31)) return null;
    return { year: o.year, month: o.month, day: o.day, name: text(o.name, 20) };
  } catch { return null; }
}

/** 생일 지우기를 누르면 이 탭에 남은 것도 같이 지운다 */
export function clearViews(): void {
  for (const k of [...Object.keys(PATHS), 'invite'] as ViewKind[]) clearView(k);
  try { for (const k of [DRAFT_KEY, GROUP_ME_KEY, 'saju:report2027:pending', 'saju:compat-form', 'saju:invite-form']) sessionStorage.removeItem(k); } catch { /* ignore */ }
}

/**
 * 지금 주소만 바꾼다 (화면을 다시 부르지 않는다).
 * push: 입력 화면이 결과 화면으로 바뀔 때 — 뒤로 가면 입력으로. replace: 같은 화면에 결과가 붙을 때(새해 운세).
 */
export function markShown(how: 'push' | 'replace', shown = true): void {
  try {
    const next = hrefWithShown(window.location.href, shown);
    if (next === window.location.pathname + window.location.search + window.location.hash) return;
    if (how === 'push') window.history.pushState(null, '', next); else window.history.replaceState(null, '', next);
  } catch { /* ignore */ }
}
