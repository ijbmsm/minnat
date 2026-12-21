/**
 * 영어·일본어 사주 페이지 사이트맵 항목. 각 주소에 hreflang 짝(ko·en·ja·x-default)을 붙인다.
 */
import type { MetadataRoute } from 'next';
import { hreflang, intlPath, INTL_LANGS } from './locale';
import { STEM_SLUG } from './names';

type Entry = MetadataRoute.Sitemap[number];

const abs = (base: string, langs: Record<string, string>) =>
  Object.fromEntries(Object.entries(langs).map(([k, v]) => [k, `${base}${v}`]));

export function intlSitemapEntries(base: string): Entry[] {
  const pages: { sub: string; ko?: string; freq: Entry['changeFrequency']; priority: number }[] = [
    { sub: '', ko: '/saju', freq: 'weekly', priority: 0.8 },
    { sub: 'today', ko: '/saju/today', freq: 'daily', priority: 0.7 },
    { sub: 'group', ko: '/saju/group', freq: 'monthly', priority: 0.6 },
    { sub: 'day-master', freq: 'monthly', priority: 0.6 },
    ...Object.values(STEM_SLUG).map((s) => ({ sub: `day-master/${s}`, freq: 'monthly' as const, priority: 0.6 })),
  ];
  return pages.flatMap((p) =>
    INTL_LANGS.map((lang): Entry => ({
      url: `${base}${intlPath(lang, p.sub)}`,
      changeFrequency: p.freq,
      priority: p.priority,
      alternates: { languages: abs(base, hreflang(p.sub, p.ko)) },
    })),
  );
}

/** 한국어 사주 주소에 붙일 영어·일본어 짝 */
export function koAlternates(base: string, koPath: '/saju' | '/saju/today' | '/saju/group'): Entry['alternates'] {
  return { languages: abs(base, hreflang(koPath.replace(/^\/saju\/?/, ''), koPath)) };
}
