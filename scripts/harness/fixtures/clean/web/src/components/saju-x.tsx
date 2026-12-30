// sessionStorage.setItem('주석은 위반이 아니다', '1') · /auth/login?next=
const SHARE_INVITE_KEY = 'saju:share-invite';
export function good(router: { push(u: string): void }, loginToView: (k: string) => string) {
  sessionStorage.setItem(SHARE_INVITE_KEY, '1');
  router.push(loginToView('love'));
}
