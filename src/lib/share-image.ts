/**
 * 카드 이미지를 휴대폰 공유 창으로 넘긴다 (2026-12-20).
 *
 * 인스타·카톡 스토리는 웹에서 링크를 받아 주지 않고 사진만 받는다. 그래서 9:16 카드
 * 이미지(drinkplace.kr 이 찍혀 있음)를 파일로 공유 창에 넘기면, 고르는 앱 목록에
 * "Instagram 스토리"·카카오톡이 바로 뜬다. 파일 공유가 안 되는 기기(대부분 PC)는 내려받는다.
 */

export type ShareImageResult = 'shared' | 'saved' | 'cancelled' | 'failed';

/** 이 기기가 이미지 파일을 공유 창으로 넘길 수 있는지 (SSR 에서는 false) */
export function canShareImageFile(): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.canShare !== 'function' || typeof File === 'undefined') return false;
  try {
    return navigator.canShare({ files: [new File([new Uint8Array(1)], 'x.png', { type: 'image/png' })] });
  } catch {
    return false;
  }
}

function download(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // 일부 브라우저는 click 직후 바로 지우면 저장이 끊긴다
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** path 의 이미지를 받아 공유 창에 넘기고, 안 되면 내려받는다 */
export async function shareImage(path: string, filename: string, title: string): Promise<ShareImageResult> {
  let blob: Blob;
  try {
    const r = await fetch(path);
    if (!r.ok) return 'failed';
    blob = await r.blob();
  } catch {
    return 'failed';
  }
  const file = new File([blob], filename, { type: blob.type || 'image/png' });
  if (typeof navigator !== 'undefined' && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return 'shared';
    } catch (e) {
      // 사용자가 창을 닫음 — 내려받기로 넘어가지 않는다
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
      // 그 밖의 거절(권한·크기)은 저장으로
    }
  }
  download(blob, filename);
  return 'saved';
}

/**
 * 이미 받아 둔 파일을 공유 창으로 넘기고, 안 되면 내려받는다 (2026-12-22).
 * 휴대폰은 누른 직후에만 공유 창을 열어 준다 — 몇 초 걸리는 파일(PDF·스토리 카드)을 누른 뒤에 받으면
 * 공유 창이 거절돼 내려받기로 떨어진다. 그래서 시트를 열 때 미리 받아 두고(받은 Blob), 누르면 바로 이걸 부른다.
 */
export async function shareBlob(blob: Blob, filename: string, title: string, type: string): Promise<ShareImageResult> {
  const file = new File([blob], filename, { type: blob.type || type });
  if (typeof navigator !== 'undefined' && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return 'shared';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
    }
  }
  download(blob, filename);
  return 'saved';
}

/**
 * 공유 창만 시도한다 — 안 되면 내려받지 않고 'unsupported' 를 돌려준다 (2026-12-28).
 * 앱 안 브라우저(인스타·카톡)는 내려받기가 조용히 실패해서 shareBlob 의 내려받기 대안을 쓸 수 없다.
 * 기기에 따라 공유 창은 열리는 곳이 있어, 먼저 이걸 해 보고 안 되면 부르는 쪽이 다른 길(그림 펴기)로 간다.
 */
export async function tryShareBlob(blob: Blob, filename: string, title: string, type: string): Promise<'shared' | 'cancelled' | 'unsupported'> {
  if (typeof navigator === 'undefined' || typeof navigator.canShare !== 'function' || typeof navigator.share !== 'function') return 'unsupported';
  try {
    const file = new File([blob], filename, { type: blob.type || type });
    if (!navigator.canShare({ files: [file] })) return 'unsupported';
    await navigator.share({ files: [file], title });
    return 'shared';
  } catch (e) {
    return e instanceof DOMException && e.name === 'AbortError' ? 'cancelled' : 'unsupported';
  }
}

/** 파일 공유도 내려받기도 막힌 앱 안 브라우저(카톡·인스타 등) — 주소를 새 창으로 여는 수밖에 없다 */
export function isInAppBrowser(): boolean {
  return typeof navigator !== 'undefined' && /KAKAOTALK|Instagram|FBAN|FBAV|Line\//i.test(navigator.userAgent);
}

/** 주소의 파일을 받는다. 실패하면 null */
export async function fetchBlob(path: string): Promise<Blob | null> {
  try {
    const r = await fetch(path);
    return r.ok ? await r.blob() : null;
  } catch {
    return null;
  }
}
