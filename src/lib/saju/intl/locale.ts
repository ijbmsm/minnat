/**
 * 해외용 사주 (영어·일본어) — 2026-12-21.
 *
 * 사주만 /en/saju, /ja/saju 로 따로 연다. 정치 메뉴·정치 페이지는 이 언어 화면에서 보이지 않는다.
 * 화면 문구와 풀이는 전부 고정 번역(이 폴더)이다. AI 풀이는 부르지 않는다 — 건당 비용이 나가서
 * 켜려면 따로 결정이 필요하다 (INTL_AI_READING 참고).
 */
export const INTL_LANGS = ['en', 'ja'] as const;
export type Lang = (typeof INTL_LANGS)[number];

export const isLang = (s: string): s is Lang => (INTL_LANGS as readonly string[]).includes(s);

/** <div lang> · og:locale · JSON-LD inLanguage */
export const LANG_META: Record<Lang, { html: string; og: string; label: string }> = {
  en: { html: 'en', og: 'en_US', label: 'English' },
  ja: { html: 'ja', og: 'ja_JP', label: '日本語' },
};

/** 영어·일본어로 AI 풀이를 만들지. 켜면 건당 Anthropic 비용 — 기본 꺼 둔다 */
export const INTL_AI_READING = false;

/** /en/saju + sub → "/en/saju/today" */
export function intlPath(lang: Lang, sub = ''): string {
  return `/${lang}/saju${sub ? `/${sub.replace(/^\//, '')}` : ''}`;
}

/**
 * hreflang 묶음. ko 경로가 없으면 en·ja 끼리만 잇는다.
 * x-default 는 영어 — 한국어·일본어가 아닌 사람에게 가장 읽힐 화면.
 */
export function hreflang(sub: string, koPath?: string): Record<string, string> {
  return {
    ...(koPath ? { ko: koPath } : {}),
    en: intlPath('en', sub),
    ja: intlPath('ja', sub),
    'x-default': intlPath('en', sub),
  };
}
