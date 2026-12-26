/**
 * 페이앱(PayApp) 연동 — 사업자등록 없는 개인 판매자도 쓸 수 있는 결제 (2026-12-22 조사).
 *
 * 공식 문서(docs.payapp.kr) 기준 흐름:
 *   1) 브라우저가 payapp-lite.js 로 결제창을 연다 (userid·goodname·price·feedbackurl·var1=우리 주문번호·returnurl).
 *   2) 결제 상태가 바뀌면 페이앱이 feedbackurl 로 POST 한다. 상품은 여기서만 연다 (returnurl 은 화면 이동일 뿐).
 *      검증: userid·linkkey·linkval 이 우리 설정과 같은지, price 가 주문 금액과 같은지. 응답은 본문 SUCCESS.
 *      같은 통보가 여러 번 올 수 있어 주문번호(var1)·mul_no 로 한 번만 처리한다.
 *   3) pay_state: 1 요청 · 4 결제완료 · 8/32 요청취소(예제 주석엔 16/31도 있어 같이 받는다) · 9/64 승인취소 · 10 결제대기 · 70/71 부분취소.
 *   4) 결제창: 이 탭(setTarget _self)에서 연다. 통보 재전송은 checkretry=y (5분 간격 최대 10번). 2026-12-23 문서 대조.
 *
 * 계정 정보는 환경변수로만 받는다 (서버: PAYAPP_USERID·PAYAPP_LINKKEY·PAYAPP_LINKVAL, 브라우저: NEXT_PUBLIC_PAYAPP_USERID).
 * 값이 없으면 configured() 가 false 라 결제 버튼은 fake door 로 남는다.
 * 순수 함수만 둔다 (DB·네트워크는 라우트에서).
 */
export const PAYAPP_SCRIPT = 'https://lite.payapp.kr/public/api/v2/payapp-lite.js';

export interface PayAppServerConfig { userid: string; linkkey: string; linkval: string }

export function payappServerConfig(env: Record<string, string | undefined> = process.env): PayAppServerConfig | null {
  const userid = (env.PAYAPP_USERID ?? '').trim();
  const linkkey = (env.PAYAPP_LINKKEY ?? '').trim();
  const linkval = (env.PAYAPP_LINKVAL ?? '').trim();
  return userid && linkkey && linkval ? { userid, linkkey, linkval } : null;
}

export type PayAppState = 'requested' | 'paid' | 'waiting' | 'cancelled' | 'refunded' | 'partial_refund' | 'unknown';

export function payappState(code: string | number | null | undefined): PayAppState {
  switch (Number(code)) {
    case 1: return 'requested';
    case 4: return 'paid';
    case 10: return 'waiting';
    case 8: case 16: case 31: case 32: return 'cancelled';
    case 9: case 64: return 'refunded';
    case 70: case 71: return 'partial_refund';
    default: return 'unknown';
  }
}

export interface FeedbackCheck { ok: boolean; reason?: string; orderId?: string; state?: PayAppState; mulNo?: string }

/** 통보 한 건 검증. order 는 var1 로 찾은 우리 주문 (없으면 null). */
export function checkFeedback(
  form: Record<string, string>,
  cfg: PayAppServerConfig,
  order: { amount: number } | null,
): FeedbackCheck {
  if (form.userid !== cfg.userid) return { ok: false, reason: 'userid' };
  if (form.linkkey !== cfg.linkkey || form.linkval !== cfg.linkval) return { ok: false, reason: 'link' };
  const orderId = form.var1 ?? '';
  if (!/^sj_(report2027|full|duo|compat)_[a-z0-9]+_[0-9a-f]{12}$/.test(orderId)) return { ok: false, reason: 'order_id' };
  if (!order) return { ok: false, reason: 'no_order', orderId };
  if (Number(form.price) !== order.amount) return { ok: false, reason: 'price', orderId };
  return { ok: true, orderId, state: payappState(form.pay_state), mulNo: (form.mul_no ?? '').slice(0, 40) };
}

/** 누구의 풀이인지 — 생일 원문 대신 해시만 주문에 남긴다 */
export async function subjectHash(p: { year: number; month: number; day: number; hour: number | null; minute: number; sex: string; longitudeE: number }): Promise<string> {
  const s = [p.year, p.month, p.day, p.hour ?? 'x', p.minute, p.sex, p.longitudeE.toFixed(2)].join('|');
  const salt = process.env.SAJU_SUBJECT_SALT ?? 'drinkplace-2027';
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}|${s}`));
  return Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
}
