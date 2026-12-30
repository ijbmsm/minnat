/**
 * Microsoft Clarity — 사람들이 어디서 멈추고 나가는지 보는 녹화·히트맵 (무료).
 *
 * 운영자·점검 브라우저(?notrack=1)와 로컬 서버는 녹화하지 않는다 (components/clarity-script.tsx).
 * NEXT_PUBLIC_CLARITY_PROJECT_ID 가 있을 때만 켠다. 값이 없거나 형식이 이상하면 스크립트를 넣지 않는다.
 *
 * 가리기 원칙 (약관 4.4: 정치적 견해 같은 민감 정보 전송 금지):
 * - 입력칸은 Clarity 가 모든 모드에서 늘 가린다.
 * - 사주 전체(/saju), 마이페이지, 로그인·가입, 게시판, 제보는 영역째 data-clarity-mask 로 가린다
 *   — 생년월일·이름·고민·풀이 글, 사용자가 쓴 의견이 들어 있다.
 * - 정치 투표·토론·댓글 블록도 가린다 — 누가 어느 쪽을 골랐는지가 정치적 견해다.
 * 새 화면에 개인정보나 의견이 보이면 그 영역에 CLARITY_MASK 를 펼쳐 넣는다.
 */
export const CLARITY_MASK = { "data-clarity-mask": "true" } as const;

/** Clarity 프로젝트 ID 는 영문 소문자·숫자 10자 안팎. 그 밖의 값은 스크립트에 넣지 않는다. */
export function clarityProjectId(raw: string | undefined): string | null {
  const id = raw?.trim();
  if (!id) return null;
  return /^[a-z0-9]{6,20}$/i.test(id) ? id : null;
}

/** Clarity 태그 주소 (clarity.microsoft.com → 설정 → 직접 설치) */
export function clarityTagSrc(id: string): string {
  return `https://www.clarity.ms/tag/${id}`;
}
