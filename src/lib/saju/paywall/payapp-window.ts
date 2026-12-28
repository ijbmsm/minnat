/**
 * PC 에서는 페이앱 결제창을 작은 새 창으로 연다 (2026-12-28 사용자: "PC 에서 모바일처럼 전체 화면으로 나와서 좀 그러네").
 *
 * 페이앱 스크립트의 원래 방식이 새 창(PayAppWindow)이다. 우리는 폰·앱 안 브라우저에서 새 창이 막히기 쉬워 이 탭(_self)으로 바꿔 썼다.
 * PC 에서만 원래 방식으로 돌린다:
 *   1) 버튼을 누른 그 순간(주문을 만들기 전)에 창을 먼저 연다 — 주문을 만든 뒤에 열면 브라우저가 팝업으로 막는다.
 *   2) 결제요청이 끝나면 페이앱이 원래 화면(opener)을 redirecturl 로 보내고 새 창을 닫는다 (문서: redirect=opener 가 기본값).
 *      원래 화면은 이 탭 방식과 똑같이 ?order= 로 돌아와 결제 확인을 기다린다 — 돌아온 뒤의 길은 하나다.
 *   3) 창이 막히면(null) 이 탭 방식으로 간다.
 * 브라우저에서만 부른다.
 */
export const PAY_WINDOW = 'PayAppWindow';

/** 마우스를 쓰는 넓은 화면인가 — 폰·태블릿·앱 안 브라우저는 이 탭 방식 그대로 */
export function wantsPayPopup(w: Pick<Window, 'matchMedia' | 'innerWidth'> = window): boolean {
  try { return w.innerWidth >= 900 && w.matchMedia('(hover: hover) and (pointer: fine)').matches; }
  catch { return false; }
}

/** 누른 순간에 부른다 (await 앞). PC 가 아니거나 막히면 null */
export function openPayWindowEarly(): Window | null {
  if (!wantsPayPopup()) return null;
  try {
    const width = 480, height = 780;
    const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
    const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));
    const win = window.open('', PAY_WINDOW, `width=${width},height=${height},left=${left},top=${top},resizable=1,scrollbars=yes`);
    if (!win) return null;
    try {
      win.document.title = '결제';
      win.document.body.style.cssText = 'margin:0;display:grid;place-items:center;height:100vh;font:15px sans-serif;color:#57514a;background:#f3eee3';
      win.document.body.textContent = '결제 창을 여는 중이에요';
    } catch { /* 안내 글을 못 써도 결제에는 지장 없다 */ }
    return win;
  } catch { return null; }
}

/** 주문을 못 만들었거나 결제창을 열 필요가 없을 때 — 먼저 열어 둔 창을 닫는다 */
export function closePayWindow(win: Window | null): void {
  try { if (win && !win.closed) win.close(); } catch { /* ignore */ }
}

/** 결제창을 어디에 띄울지 정한다. 새 창이 살아 있으면 거기에, 아니면 이 탭에 */
export function aimPayApp(sdk: { setParam(k: string, v: string): void; setTarget(t: string): void }, win: Window | null): 'popup' | 'self' {
  if (win && !win.closed) {
    sdk.setParam('redirect', 'opener'); // 결제요청 뒤 원래 화면을 redirecturl 로 보내고 새 창은 닫힌다
    sdk.setTarget(PAY_WINDOW);
    return 'popup';
  }
  sdk.setTarget('_self');
  return 'self';
}
