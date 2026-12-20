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
