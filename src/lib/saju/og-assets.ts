/**
 * 카드·PDF 그림에 넣을 글꼴·바탕 그림을 받아 온다 — 서버 전용 (node·edge 둘 다).
 * /api/saju/og 의 같은 이름 함수와 같은 방식이다. 실패하면 null 을 돌려주고, 부르는 쪽은 기본 글꼴·단색으로 그린다.
 */

/** 신라문화체(붓글씨) — public 에서. 보호가 걸린 프리뷰 주소면 HTML 이 와서 null */
export async function loadShilla(base: string): Promise<ArrayBuffer | null> {
  try {
    const r = await fetch(new URL('/fonts/ShillaCulture-Bold.otf', base));
    const type = r.headers.get('content-type') ?? '';
    if (!r.ok || type.includes('text/html')) return null;
    return await r.arrayBuffer();
  } catch {
    return null;
  }
}

/** Google Fonts 에서 이 글자들만 잘라 받는다 (text= 서브셋) */
export async function loadGoogleFont(family: string, text: string, weight = 700): Promise<ArrayBuffer | null> {
  const uniq = Array.from(new Set(Array.from(text))).join('');
  if (!uniq) return null;
  try {
    const css = await fetch(
      `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}:wght@${weight}&text=${encodeURIComponent(uniq)}`,
    ).then((r) => (r.ok ? r.text() : ''));
    const src = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
    if (!src) return null;
    const r = await fetch(src);
    return r.ok ? await r.arrayBuffer() : null;
  } catch {
    return null;
  }
}

function toBase64(buf: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(bin);
}

/** public 의 그림을 data URI 로 */
export async function loadImage(base: string, path: string): Promise<string | null> {
  try {
    const r = await fetch(new URL(path, base));
    const type = r.headers.get('content-type') ?? '';
    if (!r.ok || !type.startsWith('image/')) return null;
    return `data:${type};base64,${toBase64(new Uint8Array(await r.arrayBuffer()))}`;
  } catch {
    return null;
  }
}

type Weight = 400 | 500 | 600 | 700;
export interface OgFont { name: string; data: ArrayBuffer; weight: Weight; style: 'normal' }

export function fontEntry(name: string, data: ArrayBuffer | null, weight: Weight): OgFont[] {
  return data ? [{ name, data, weight, style: 'normal' }] : [];
}

/** public 의 파일을 바이트로 (PDF 에 그림을 그대로 넣을 때) */
export async function loadBytes(base: string, path: string): Promise<Uint8Array | null> {
  try {
    const r = await fetch(new URL(path, base));
    const type = r.headers.get('content-type') ?? '';
    if (!r.ok || type.includes('text/html')) return null;
    return new Uint8Array(await r.arrayBuffer());
  } catch {
    return null;
  }
}
