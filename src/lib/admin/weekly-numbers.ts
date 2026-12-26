/**
 * 운영자용 주간 숫자 (2026-12-27) — 방문 → 입력 → 결과 → 잠금 → 결제 창 → 결제를 한 주씩 센다.
 * 재료는 이미 쌓이는 두 테이블: site_events(방문·행동, 개인정보 없음)와 saju_purchases(주문).
 * 여기는 세는 규칙만 있다 (IO 없음). 화면은 app/admin/numbers.
 *
 * 세는 규칙
 *  - 한 주 = 한국 시간 월요일 00:00 ~ 일요일 24:00.
 *  - 사람 수는 브라우저마다 만든 무작위 값(visitor_id)으로 센다. 값이 없는 줄은 세지 않는다.
 *  - 결제 = status 'paid' 이고 provider 가 admin(운영자 0원 열기)·invite(초대 무료)가 아닌 주문. 날짜는 paid_at.
 *  - 사업자등록 기준 50건에서는 운영자 계정이 낸 진짜 결제도 뺀다. 지인은 여기서 가르지 못한다 (사용자가 이름을 보고 가른다).
 */

export interface EventRow {
  event: string;
  path: string | null;
  visitor_id: string | null;
  source: string | null;
  referrer: string | null;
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
  /** 최근 4주 사주 방문자가 들어온 길 (많은 순, 다섯까지) */
  sources: Array<{ name: string; visitors: number }>;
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

  for (const e of events) {
    if (!e.visitor_id) continue;
    const t = Date.parse(e.created_at);
    if (Number.isNaN(t)) continue;
    const b = buckets.get(weekStartMs(t));
    if (!b) continue;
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
    } else if (e.event === 'saju_form_submit') b.formSubmit.add(e.visitor_id);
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
    sources: [...bySource.entries()].map(([name, s]) => ({ name, visitors: s.size })).sort((a, b) => b.visitors - a.visitors || a.name.localeCompare(b.name)).slice(0, 5),
    products: [...byProduct.entries()].map(([product, v]) => ({ product, ...v })).sort((a, b) => b.paid - a.paid || a.product.localeCompare(b.product)),
    totalPaid, totalRevenue, operatorPaid, countedForGoal: totalPaid - operatorPaid,
  };
}
