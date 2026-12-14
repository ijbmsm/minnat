/**
 * 카카오톡 공유 — 카카오 JavaScript SDK 를 필요할 때만 한 번 불러온다.
 *
 * NEXT_PUBLIC_KAKAO_JS_KEY 가 없으면 아무것도 하지 않고, 공유 버튼도 숨는다(kakaoEnabled).
 * 키를 넣고 다시 배포하면 바로 켜진다. 카카오 개발자 앱의 플랫폼 → Web → 사이트 도메인에
 * https://drinkplace.kr 이 등록돼 있어야 공유가 열린다(없으면 카카오가 4011 오류를 띄운다).
 *
 * 공유 방식은 sendScrap — 넘긴 주소의 og:title·og:description·og:image 를 카카오가 읽어
 * 카드로 만든다. 이슈·사안·사주 페이지는 이미 og 이미지가 있으니 템플릿을 따로 만들 필요가 없다.
 */

const KEY = process.env.NEXT_PUBLIC_KAKAO_JS_KEY ?? "";
const SDK_URL = "https://t1.kakaocdn.net/kakao_js_sdk/2.7.4/kakao.min.js";

export const kakaoEnabled = KEY.length > 0;

interface KakaoSdk {
  isInitialized(): boolean;
  init(key: string): void;
  Share: { sendScrap(opts: { requestUrl: string }): void };
}

declare global {
  interface Window {
    Kakao?: KakaoSdk;
  }
}

let loading: Promise<KakaoSdk | null> | null = null;

function loadKakao(): Promise<KakaoSdk | null> {
  if (!kakaoEnabled || typeof window === "undefined") return Promise.resolve(null);
  if (loading) return loading;
  loading = new Promise((resolve) => {
    const ready = () => {
      const k = window.Kakao;
      if (!k) return resolve(null);
      if (!k.isInitialized()) k.init(KEY);
      resolve(k);
    };
    if (window.Kakao) return ready();
    const s = document.createElement("script");
    s.src = SDK_URL;
    s.async = true;
    s.crossOrigin = "anonymous";
    s.onload = ready;
    s.onerror = () => {
      loading = null; // 다음 누름에 다시 시도
      resolve(null);
    };
    document.head.appendChild(s);
  });
  return loading;
}

/** 버튼이 보이기 전에 미리 불러 두면 첫 누름이 빠르다 */
export function preloadKakao(): void {
  void loadKakao();
}

/** 카카오톡 공유 창을 연다. 실패하면 false (호출한 쪽이 링크 복사로 대신한다) */
export async function shareToKakao(url: string): Promise<boolean> {
  const k = await loadKakao();
  if (!k) return false;
  try {
    k.Share.sendScrap({ requestUrl: url });
    return true;
  } catch {
    return false;
  }
}
