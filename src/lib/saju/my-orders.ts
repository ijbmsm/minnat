/**
 * 이 기기에서 산(사려던) 새해 운세 목록 — 로그인하지 않아도 같은 화면으로 다시 오면 산 풀이가 보이게 (2027-01-02).
 * 결제 창으로 가기 전에 적어 둔다. 결제만 하고 돌아오지 않은 사람도 다음에 오면 찾을 수 있다.
 * 없어져도 산 풀이의 주소나 계정으로 열린다. 저장을 못 해도 화면은 그대로 돈다.
 */
import { orderOfKey } from './my-report';

export interface MyOrder { k: string; /** subjectKey — 같은 생일인지 */ who: string; /** 목록에 보이는 이름 */ label: string; at: number; paid: boolean }
type Store = Pick<Storage, 'getItem' | 'setItem'>;

const KEY = 'saju:my-orders';
const MAX = 10;
/** 결제하지 않은 주문을 들고 있는 시간 — 문자로 온 결제 링크를 나중에 여는 사람까지 */
const PENDING_MS = 2 * 86400_000;

const store = (): Store | null => { try { return window.localStorage; } catch { return null; } };
const isOrder = (o: unknown): o is MyOrder => {
  const x = o as MyOrder;
  return !!x && typeof x === 'object' && !!orderOfKey(x.k) && typeof x.who === 'string' && typeof x.label === 'string' && typeof x.at === 'number' && typeof x.paid === 'boolean';
};

export function listOrders(s: Store | null = store(), now = Date.now()): MyOrder[] {
  try {
    const a: unknown = JSON.parse(s?.getItem(KEY) ?? '[]');
    return Array.isArray(a) ? a.filter(isOrder).filter(o => o.paid || now - o.at < PENDING_MS) : [];
  } catch { return []; }
}
function write(list: MyOrder[], s: Store | null): void {
  // 자리가 모자라면 안 산 것부터 버린다
  const keep = [...list].sort((a, b) => Number(b.paid) - Number(a.paid) || b.at - a.at).slice(0, MAX);
  try { s?.setItem(KEY, JSON.stringify(keep)); } catch { /* ignore */ }
}
export function rememberOrder(o: Omit<MyOrder, 'at' | 'paid'>, s: Store | null = store(), now = Date.now()): void {
  write([...listOrders(s, now).filter(x => x.k !== o.k), { ...o, at: now, paid: false }], s);
}
/** 결제된 것을 처음 알았으면 true — 결제 성공을 한 번만 센다 */
export function markPaid(k: string, s: Store | null = store()): boolean {
  const list = listOrders(s);
  const hit = list.find(o => o.k === k);
  if (!hit || hit.paid) return false;
  write(list.map(o => (o.k === k ? { ...o, paid: true } : o)), s);
  return true;
}
export function forgetOrder(k: string, s: Store | null = store()): void { write(listOrders(s).filter(o => o.k !== k), s); }
/** 이 생일로 이 기기에서 산 것 */
export function paidFor(who: string, s: Store | null = store()): MyOrder | null { return listOrders(s).filter(o => o.paid && o.who === who).sort((a, b) => b.at - a.at)[0] ?? null; }
