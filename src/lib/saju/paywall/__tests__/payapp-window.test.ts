import { describe, it, expect, vi } from 'vitest';
import { PAY_WINDOW, aimPayApp, closePayWindow, wantsPayPopup } from '../payapp-window';

const screen = (innerWidth: number, fine: boolean) => ({ innerWidth, matchMedia: () => ({ matches: fine }) as MediaQueryList });

describe('PC 에서만 결제창을 작은 새 창으로', () => {
  it('마우스를 쓰는 넓은 화면만 새 창 — 폰·태블릿·좁은 창은 이 탭', () => {
    expect(wantsPayPopup(screen(1440, true))).toBe(true);
    expect(wantsPayPopup(screen(390, false))).toBe(false);   // 폰
    expect(wantsPayPopup(screen(1024, false))).toBe(false);  // 태블릿(터치)
    expect(wantsPayPopup(screen(700, true))).toBe(false);    // PC 의 좁은 창
    expect(wantsPayPopup({ innerWidth: 1440, matchMedia: () => { throw new Error('x'); } })).toBe(false);
  });

  it('새 창이 살아 있으면 거기에 띄우고 원래 화면을 돌려보내게 한다', () => {
    const sdk = { setParam: vi.fn(), setTarget: vi.fn() };
    expect(aimPayApp(sdk, { closed: false } as Window)).toBe('popup');
    expect(sdk.setTarget).toHaveBeenCalledWith(PAY_WINDOW);
    expect(sdk.setParam).toHaveBeenCalledWith('redirect', 'opener');
  });

  it('새 창이 없거나(막힘) 닫혔으면 이 탭에서 — redirect 는 서버가 준 값(self) 그대로', () => {
    for (const win of [null, { closed: true } as Window]) {
      const sdk = { setParam: vi.fn(), setTarget: vi.fn() };
      expect(aimPayApp(sdk, win)).toBe('self');
      expect(sdk.setTarget).toHaveBeenCalledWith('_self');
      expect(sdk.setParam).not.toHaveBeenCalled();
    }
  });

  it('먼저 열어 둔 창을 닫는다. 없거나 이미 닫혔으면 아무 일도 없다', () => {
    const close = vi.fn();
    closePayWindow({ closed: false, close } as unknown as Window);
    expect(close).toHaveBeenCalledTimes(1);
    closePayWindow({ closed: true, close } as unknown as Window);
    closePayWindow(null);
    expect(close).toHaveBeenCalledTimes(1);
  });
});
