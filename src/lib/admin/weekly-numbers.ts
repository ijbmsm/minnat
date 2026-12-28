/**
 * 운영자용 주간 숫자 (2026-12-27) — 방문 → 입력 → 결과 → 잠금 → 결제 창 → 결제를 한 주씩 센다.
 * 재료는 이미 쌓이는 두 테이블: site_events(방문·행동, 개인정보 없음)와 saju_purchases(주문).
 * 여기는 세는 규칙만 있다 (IO 없음). 화면은 app/admin/numbers.
 *
 * 세는 규칙
 *  - 한 주 = 한국 시간 월요일 00:00 ~ 일요일 24:00.
 *  - 사람 수는 브라우저마다 만든 무작위 값(visitor_id)으로 센다. 값이 없는 줄은 세지 않는다.
 *  - 메타가 링크를 확인하러 여는 자동 접속은 사람으로 세지 않는다 (isAutoVisit). 뺀 수는 autoVisitors 로 돌려준다.
 *  - 결제 = status 'paid' 이고 provider 가 admin(운영자 0원 열기)·invite(초대 무료)가 아닌 주문. 날짜는 paid_at.
 *  - 사업자등록 기준 50건에서는 운영자 계정이 낸 진짜 결제도 뺀다. 지인은 여기서 가르지 못한다 (사용자가 이름을 보고 가른다).
 */

export interface EventRow {
  event: string;
  path: string | null;
  visitor_id: string | null;
  source: string | null;
  referrer: string | null;
  /** 접속한 나라 두 글자 (Vercel 이 붙인다). 로컬에서는 없다 */
  country?: string | null;
  created_at: string;
}

export interface PurchaseRow {
  provider: string;
  product: string;
  amount: number;
  status: string;
  paid_at: string | null;
  user_id: string | null;
}

export interface WeekRow {
  /** 그 주 월요일 (KST) 'YYYY-MM-DD' */
  start: string;
  /** '12.21~12.27' */
  label: string;
  visitors: number;
  sajuVisitors: number;
  formSubmit: number;
  resultView: number;
  lockView: number;
  checkoutView: number;
  paid: number;
  revenue: number;
}

export interface WeeklyNumbers {
  weeks: WeekRow[];
  /** 최근 4주 사주 방문자가 들어온 길 (많은 순, 여덟까지). formSubmit = 그중 같은 기간에 생일을 넣은 사람 */
  sources: Array<{ name: string; visitors: number; formSubmit: number }>;
  /** 사람으로 세지 않은 자동 접속 (여덟 주 동안, 브라우저 수) */
  autoVisitors: number;
  /** 지금까지의 결제 — 상품별 */
  products: Array<{ product: string; paid: number; revenue: number }>;
  totalPaid: number;
  totalRevenue: number;
  /** 그중 운영자 계정이 낸 결제 */
  operatorPaid: number;
  /** 50건 기준으로 세는 건수 = totalPaid - operatorPaid */
  countedForGoal: number;
}

export const GOAL_ORDERS = 50;
const KST = 9 * 3600_000;
const DAY = 86_400_000;
const NOT_SALES = new Set(['admin', 'invite']);

/** 그 순간이 속한 주의 월요일 00:00 (KST) 를 UTC ms 로 */
export function weekStartMs(at: Date | number): number {
  const k = new Date((typeof at === 'number' ? at : at.getTime()) + KST);
  const dow = (k.getUTCDay() + 6) % 7; // 월 0 … 일 6
  return Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate() - dow) - KST;
}

const ymd = (ms: number) => new Date(ms + KST).toISOString().slice(0, 10);
const md = (ms: number) => { const d = new Date(ms + KST); return `${d.getUTCMonth() + 1}.${d.getUTCDate()}`; };

/** 진짜 결제인가 — 운영자 0원 열기와 초대 무료는 뺀다 */
export function isSale(p: PurchaseRow): boolean {
  return p.status === 'paid' && !NOT_SALES.has(p.provider) && !!p.paid_at;
}

/** 방문자가 들어온 길의 이름 — 표식(?from=, utm_source)이 먼저, 없으면 참조 도메인, 그것도 없으면 직접 */
export function sourceName(e: Pick<EventRow, 'source' | 'referrer'>): string {
  return (e.source?.trim() || e.referrer?.trim() || '직접 들어옴').slice(0, 40);
}

/** 메타(스레드·인스타그램·페이스북)에 올린 링크의 표식 — 글 표식 threads_*, 광고 표식 meta_* */
const META_MARK = /^(threads|meta|instagram|ig|facebook|fb)(_|$)/;
const AUTO_MAX_MS = 10_000;

/**
 * 메타의 자동 접속인가 (2026-12-28) — 스레드에 글을 올리면 몇 초 안에 미국에서 두 번 열고 끝나는 방문이 글의 표식을 달고 찍힌다.
 * 사람이 아니라 메타가 링크를 확인하는 접속이다. 운영 기록 여섯 건이 전부 같은 모양이었다: 메타 표식 · 한국 밖 · 10초 안에 끝.
 * 셋이 모두 맞을 때만 뺀다. 나라를 모르는 줄이 하나라도 있으면 사람으로 둔다.
 * 한국 밖에서 링크를 눌렀다가 10초 안에 나간 사람도 같이 빠진다 — 그 방문은 어차피 읽지 않은 방문이다.
 */
export function isAutoVisit(rows: Array<Pick<EventRow, 'source' | 'country' | 'created_at'>>): boolean {
  if (rows.length === 0) return false;
  if (!rows.some(r => META_MARK.test(r.source?.trim().toLowerCase() ?? ''))) return false;
  if (!rows.every(r => !!r.country && r.country !== 'KR')) return false;
  const ts = rows.map(r => Date.parse(r.created_at));
  return Math.max(...ts) - Math.min(...ts) < AUTO_MAX_MS;
}

/** 자동 접속으로 본 브라우저들 */
export function autoVisitorIds(events: EventRow[]): Set<string> {
  const by = new Map<string, EventRow[]>();
  for (const e of events) {
    if (!e.visitor_id || Number.isNaN(Date.parse(e.created_at))) continue;
    if (!by.has(e.visitor_id)) by.set(e.visitor_id, []);
    by.get(e.visitor_id)!.push(e);
  }
  const out = new Set<string>();
  for (const [id, rows] of by) if (isAutoVisit(rows)) out.add(id);
  return out;
}

export function weeklyNumbers(
  events: EventRow[], purchases: PurchaseRow[], now: Date, opts: { weeks?: number; adminIds?: string[] } = {},
): WeeklyNumbers {
  const n = opts.weeks ?? 8;
  const admins = new Set(opts.adminIds ?? []);
  const thisWeek = weekStartMs(now);
  const first = thisWeek - (n - 1) * 7 * DAY;

  type Bucket = { [K in 'visitors' | 'sajuVisitors' | 'formSubmit' | 'resultView' | 'lockView' | 'checkoutView']: Set<string> } & { paid: number; revenue: number };
  const buckets = new Map<number, Bucket>();
  for (let i = 0; i < n; i++) {
    buckets.set(first + i * 7 * DAY, {
      visitors: new Set(), sajuVisitors: new Set(), formSubmit: new Set(), resultView: new Set(), lockView: new Set(), checkoutView: new Set(), paid: 0, revenue: 0,
    });
  }

  const srcFrom = thisWeek - 3 * 7 * DAY;
  const bySource = new Map<string, Set<string>>();
  const submitted = new Set<string>();
  const inRange = events.filter(e => { const t = Date.parse(e.created_at); return !Number.isNaN(t) && buckets.has(weekStartMs(t)); });
  const auto = autoVisitorIds(inRange);

  for (const e of inRange) {
    if (!e.visitor_id || auto.has(e.visitor_id)) continue;
    const t = Date.parse(e.created_at);
    const b = buckets.get(weekStartMs(t))!;
    const saju = !!e.path && (e.path === '/saju' || e.path.startsWith('/saju/'));
    if (e.event === 'page_view') {
      b.visitors.add(e.visitor_id);
      if (saju) {
        b.sajuVisitors.add(e.visitor_id);
        if (t >= srcFrom) {
          const name = sourceName(e);
          if (!bySource.has(name)) bySource.set(name, new Set());
          bySource.get(name)!.add(e.visitor_id);
        }
      }
    } else if (e.event === 'saju_form_submit') {
      b.formSubmit.add(e.visitor_id);
      if (t >= srcFrom) submitted.add(e.visitor_id);
    }
    else if (e.event === 'saju_result_view') b.resultView.add(e.visitor_id);
    else if (e.event === 'saju_lock_view') b.lockView.add(e.visitor_id);
    else if (e.event === 'saju_checkout_view') b.checkoutView.add(e.visitor_id);
  }

  const byProduct = new Map<string, { paid: number; revenue: number }>();
  let totalPaid = 0, totalRevenue = 0, operatorPaid = 0;
  for (const p of purchases) {
    if (!isSale(p)) continue;
    totalPaid++; totalRevenue += p.amount;
    if (p.user_id && admins.has(p.user_id)) operatorPaid++;
    const pr = byProduct.get(p.product) ?? { paid: 0, revenue: 0 };
    pr.paid++; pr.revenue += p.amount; byProduct.set(p.product, pr);
    const b = buckets.get(weekStartMs(Date.parse(p.paid_at!)));
    if (b) { b.paid++; b.revenue += p.amount; }
  }

  const weeks: WeekRow[] = [...buckets.entries()].sort((a, b) => b[0] - a[0]).map(([ms, b]) => ({
    start: ymd(ms), label: `${md(ms)}~${md(ms + 6 * DAY)}`,
    visitors: b.visitors.size, sajuVisitors: b.sajuVisitors.size, formSubmit: b.formSubmit.size,
    resultView: b.resultView.size, lockView: b.lockView.size, checkoutView: b.checkoutView.size,
    paid: b.paid, revenue: b.revenue,
  }));

  return {
    weeks,
    sources: [...bySource.entries()]
      .map(([name, s]) => ({ name, visitors: s.size, formSubmit: [...s].filter(v => submitted.has(v)).length }))
      .sort((a, b) => b.visitors - a.visitors || a.name.localeCompare(b.name)).slice(0, 8),
    autoVisitors: auto.size,
    products: [...byProduct.entries()].map(([product, v]) => ({ product, ...v })).sort((a, b) => b.paid - a.paid || a.product.localeCompare(b.product)),
    totalPaid, totalRevenue, operatorPaid, countedForGoal: totalPaid - operatorPaid,
  };
}
