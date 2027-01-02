/**
 * 산 새해 운세의 주소 (2027-01-02) — 산 풀이마다 자기 주소가 있고, 그 주소만 있으면 어디서든 열린다.
 *
 * 예전에는 로그인한 계정 + 이 브라우저에 남은 생일이 둘 다 있어야 열렸다. 앱 안 브라우저에서 사고 사파리로 오거나 탭을 닫으면 갇혔다.
 * 주소의 열쇠는 주문 번호 자체다: 2027-01-02 부터 새해 운세 주문은 뒷자리가 무작위 128비트라 추측할 수 없다.
 * 그 전 주문(48비트)은 열쇠로 쓰지 않는다 — 산 계정으로 로그인해야 열린다.
 * 여기는 순수 함수만 (서버는 my-report-server.ts, 이 기기의 목록은 my-orders.ts).
 */
const PREFIX = 'sj_report2027_';
const KEY_RE = /^([a-z0-9]{6,12})-([0-9a-f]{12}|[0-9a-f]{32})$/;

export const MY_PATH = '/saju/2027/my';

export function keyOfOrder(orderId: string): string | null {
  if (!orderId.startsWith(PREFIX)) return null;
  const k = orderId.slice(PREFIX.length).replace('_', '-');
  return KEY_RE.test(k) ? k : null;
}
export function orderOfKey(k: unknown): string | null {
  const m = typeof k === 'string' ? KEY_RE.exec(k) : null;
  return m ? `${PREFIX}${m[1]}_${m[2]}` : null;
}
/** 주소를 아는 것만으로 열리는 열쇠인가 */
export function opensAlone(k: string): boolean { return (KEY_RE.exec(k)?.[2].length ?? 0) === 32; }

export function myHref(k: string, save = false): string { return `${MY_PATH}?k=${k}${save ? '&save=1' : ''}`; }

/** 주소에 열쇠가 든 화면 — 바깥 측정 도구(GA·Clarity)가 주소를 통째로 가져가서 여기서는 띄우지 않는다 */
export function isPrivatePath(path: string | null | undefined): boolean { return !!path && path.startsWith(MY_PATH); }

/**
 * pending 결제 확인 전 · writing 쓰는 중 · ready 다 씀 · canceled 취소 · refunded 환불
 * failed 여러 번 써도 안 됨 · login 산 계정으로 로그인해야 함 · missing 없는 주소
 */
export type MyState = 'pending' | 'writing' | 'ready' | 'canceled' | 'refunded' | 'failed' | 'login' | 'missing';
/** none 아직 아무 계정에도 없음 · mine 지금 계정에 있음 · other 다른 계정에 있음 */
export type MyOwner = 'none' | 'mine' | 'other';
