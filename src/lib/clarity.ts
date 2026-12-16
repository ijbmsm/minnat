/**
 * Microsoft Clarity — 사람들이 어디서 멈추고 나가는지 보는 녹화·히트맵 (무료).
 *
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

/** Clarity 공식 설치 코드 (clarity.microsoft.com → 설정 → 직접 설치) */
export function clarityInitScript(id: string): string {
  return `(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script","${id}");`;
}
