/**
 * 결제 요청·결과 모양 — 화면(CheckoutSheet)은 이것만 안다. 실제 결제는 상품 화면이 페이앱으로 넘긴다 (payapp.ts).
 * 가짜 결제 문과 포트원 테스트 어댑터는 2026-12-24 에 없앴다: 파는 것은 진짜로 받고, 안 파는 것은 잠그지 않는다.
 */
import type { ProductId } from './catalog';

export interface PayRequest {
  product: ProductId;
  name: string;
  amount: number;
  /** 우리 쪽 주문 번호 */
  orderId: string;
}

export type PayResult =
  | { kind: 'paid'; paymentId: string }
  | { kind: 'cancelled' }
  | { kind: 'failed'; reason: string };

/** 새해 운세는 주문 번호가 곧 산 풀이를 여는 주소라(my-report.ts) 추측할 수 없게 128비트로 만든다 */
export function newOrderId(product: ProductId): string {
  const a = new Uint8Array(product === 'report2027' ? 16 : 6);
  crypto.getRandomValues(a);
  return `sj_${product}_${Date.now().toString(36)}_${Array.from(a, b => b.toString(16).padStart(2, '0')).join('')}`;
}
