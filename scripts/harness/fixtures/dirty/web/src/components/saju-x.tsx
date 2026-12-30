export function bad(router: { push(u: string): void }) {
  sessionStorage.setItem('saju:mine', '1');
  router.push(`/auth/login?next=${encodeURIComponent('/saju/x')}`);
}
