/**
 * 공유 카드(/api/og/card)에 그릴 글자를 다듬는다.
 *
 * 카드 그리개(satori)는 넘겨준 글꼴에 없는 글자를 구글 글꼴에서 그때그때 받는데, 몇 글자는 400 으로 실패해
 * 그 글자가 빠진 채 그려진다. 12-25~30 런타임 오류는 두 글자뿐이었다 — 물결표 '∼'(U+223C)와 깨진 글자 '�'(U+FFFD).
 * - '∼'·'〜' 는 일본어판처럼 기본 글꼴로 그리는 카드에서 받기에 실패한다 → 키보드 물결표 '~' 로 바꾼다.
 * - '�' 는 주소의 깨진 인코딩이나, 글자 수로 자르다 이모지의 반쪽을 남길 때 생긴다 → 지우고, 코드 포인트 단위로 자른다.
 * - 줄바꿈 같은 제어 문자도 지운다 (카드에 보이지 않는 칸이 생긴다).
 */
const WAVE = /[\u223c\u301c\uff5e]/g;
const DROP = /[\ufffd\u0000-\u001f\u007f]/g;

export function cleanOgText(raw: string, max: number): string {
  const s = raw.normalize("NFC").replace(WAVE, "~").replace(DROP, "");
  const chars = Array.from(s);
  return (chars.length > max ? chars.slice(0, max) : chars).join("");
}
