export function bad(router: { push(u: string): void }) {
  sessionStorage.setItem('saju:mine', '1');
  if (!window.confirm('?')) return;
  void fetch('/api/saju/reading', { method: 'POST' });
  router.push(`/auth/login?next=${encodeURIComponent('/saju/x')}`);
}
