/**
 * 결제 모드 — 실제 돈은 아직 받지 않는다 (2026-12-22, 사업자등록·포트원 계약 전).
 *
 *   off   잠금 없음. 지금처럼 모든 풀이 무료 (운영 기본값)
 *   fake  잠금과 결제 화면을 보여 주고, 결제 버튼을 누르면 "아직 결제를 받지 않아요" 라고 솔직히
 *         말한 뒤 무료로 연다. 사람들이 어디서 멈추는지 재는 용도 (fake door)
 *   test  포트원 테스트 채널로 결제창까지 띄운다. 키가 없으면 fake 처럼 동작한다
 *   live  실결제. 이 코드에서는 켜지지 않는다 — 결제 확인(웹훅)·환불·구매 저장을 붙인 뒤에 연다
 *
 * NEXT_PUBLIC_SAJU_PAYWALL 로 정한다. 미리보기 점검용으로 주소에 ?paywall=fake|test|off 를 붙이면
 * 이 탭에서만 바뀐다 — 그렇게 본 기록은 forced=true 로 따로 표시된다.
 */
export type PaywallMode = 'off' | 'fake' | 'test' | 'live';

const MODES: readonly PaywallMode[] = ['off', 'fake', 'test', 'live'];

export function parseMode(v: string | null | undefined): PaywallMode | null {
  const s = (v ?? '').trim().toLowerCase();
  return (MODES as readonly string[]).includes(s) ? (s as PaywallMode) : null;
}

/** live 는 아직 막아 둔다 — 실수로 환경변수를 live 로 넣어도 fake 로 내려간다 */
export function safeMode(m: PaywallMode): PaywallMode {
  return m === 'live' ? 'fake' : m;
}

export function envMode(): PaywallMode {
  return safeMode(parseMode(process.env.NEXT_PUBLIC_SAJU_PAYWALL) ?? 'off');
}

/** 2027 정밀 풀이만 따로 여는 문 — 사이트 전체 모드가 off 여도 이 상품은 결제 화면을 보여 준다.
 *  끄려면 NEXT_PUBLIC_REPORT2027_DOOR=off (브라우저 훅 useReport2027Paywall 과 같은 값을 본다). */
export function report2027DoorOn(value: string | undefined = process.env.NEXT_PUBLIC_REPORT2027_DOOR): boolean {
  // NEXT_PUBLIC_ 값은 이렇게 글자 그대로 적어야 브라우저 번들에 들어간다
  return (value ?? '').trim() !== 'off';
}

export function abEnabled(): boolean {
  return (process.env.NEXT_PUBLIC_SAJU_PRICE_AB ?? '').trim() === '1';
}

const OVERRIDE_KEY = 'saju:paywall-mode';

/** 브라우저에서 — 주소의 ?paywall= 이 있으면 이 탭에 기억해 두고 그걸 쓴다 */
export function clientMode(search: string, store: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null): { mode: PaywallMode; forced: boolean } {
  try {
    const q = parseMode(new URLSearchParams(search).get('paywall'));
    if (q && store) store.setItem(OVERRIDE_KEY, q);
    const saved = q ?? parseMode(store?.getItem(OVERRIDE_KEY));
    if (saved) return { mode: safeMode(saved), forced: true };
  } catch { /* 사생활 모드 */ }
  return { mode: envMode(), forced: false };
}

/** 미리보기 점검용 가격 변형 강제 — ?price=low|base */
export function clientVariantOverride(search: string): 'base' | 'ab_low' | null {
  try {
    const v = new URLSearchParams(search).get('price');
    if (v === 'low') return 'ab_low';
    if (v === 'base') return 'base';
  } catch { /* ignore */ }
  return null;
}
