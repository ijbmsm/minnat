import Link from "next/link";
import { INK } from "@/lib/saju-ink";
import { COPY } from "@/lib/saju/intl/copy";
import { intlPath, LANG_META, type Lang } from "@/lib/saju/intl/locale";

/**
 * 영어·일본어 사주 화면의 틀 — 머리글·바닥글. 정치 메뉴와 정치 링크는 넣지 않는다.
 * 루트 <html lang="ko"> 는 사이트 전체가 공유하므로 여기서 감싸는 div 에 lang 을 단다.
 */
export const INTL_SANS = 'var(--font-geist-sans), "Hiragino Sans", "Yu Gothic", "Noto Sans JP", system-ui, sans-serif';
export const INTL_SERIF = '"Hiragino Mincho ProN", "Yu Mincho", var(--font-noto-serif-kr), serif';

export interface LangLinks {
  en: string;
  ja: string;
  /** 같은 내용의 한국어 화면이 있으면 */
  ko?: string;
}

export function IntlShell({ lang, links, children }: { lang: Lang; links: LangLinks; children: React.ReactNode }) {
  const c = COPY[lang];
  const nav = [
    { href: intlPath(lang), label: c.nav.reading },
    { href: intlPath(lang, "today"), label: c.nav.today },
    { href: intlPath(lang, "group"), label: c.nav.group },
    { href: intlPath(lang, "day-master"), label: c.nav.dayMasters },
  ];
  const langs: { code: string; label: string; href: string }[] = [
    { code: "en", label: "EN", href: links.en },
    { code: "ja", label: "日本語", href: links.ja },
    ...(links.ko ? [{ code: "ko", label: "한국어", href: links.ko }] : []),
  ];
  return (
    <div lang={LANG_META[lang].html} style={{ background: INK.bg, color: INK.ink, fontFamily: INTL_SANS, minHeight: "100dvh" }}>
      <header style={{ borderBottom: `1px solid ${INK.hair}` }}>
        <div style={{ maxWidth: 720, margin: "0 auto", padding: "0 16px", minHeight: 56, display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
          <Link href={intlPath(lang)} style={{ color: INK.ink, textDecoration: "none", fontFamily: INTL_SERIF, fontSize: 19, fontWeight: 700, marginRight: "auto" }}>
            {c.brand}
          </Link>
          <nav aria-label={c.brand} style={{ display: "flex", gap: 14, fontSize: 14 }}>
            {nav.map((n) => (
              <Link key={n.href} href={n.href} style={{ color: INK.ink70, textDecoration: "none", padding: "8px 0" }}>{n.label}</Link>
            ))}
          </nav>
          <nav aria-label={c.langSwitch} style={{ display: "flex", gap: 8, fontSize: 13 }}>
            {langs.map((l) => (
              <Link key={l.code} href={l.href} hrefLang={l.code} lang={l.code}
                aria-current={l.code === lang ? "page" : undefined}
                style={{ color: l.code === lang ? INK.gold : INK.ink45, textDecoration: "none", fontWeight: l.code === lang ? 700 : 400, padding: "8px 0" }}>
                {l.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <main style={{ maxWidth: 640, margin: "0 auto", padding: "24px 16px 56px" }}>{children}</main>
      <footer style={{ borderTop: `1px solid ${INK.hair}`, padding: "28px 16px 40px" }}>
        <div style={{ maxWidth: 640, margin: "0 auto", fontSize: 13, lineHeight: 1.7, color: INK.ink45 }}>
          <p style={{ margin: 0 }}>{c.footer}</p>
        </div>
      </footer>
    </div>
  );
}

/** 설명 글 문단 묶음 — 상자 없이 제목 + 문단 */
export function IntlProse({ title, paragraphs, id }: { title: string; paragraphs: string[]; id: string }) {
  return (
    <section aria-labelledby={id} style={{ marginTop: 40 }}>
      <h2 id={id} style={{ fontFamily: INTL_SERIF, fontSize: 21, fontWeight: 600, margin: "0 0 10px" }}>{title}</h2>
      {paragraphs.map((p) => (
        <p key={p} style={{ color: INK.ink70, fontSize: 15.5, lineHeight: 1.75, margin: "0 0 12px" }}>{p}</p>
      ))}
    </section>
  );
}

export function IntlFaq({ title, items }: { title: string; items: { question: string; answer: string }[] }) {
  return (
    <section aria-labelledby="intl-faq" style={{ marginTop: 40 }}>
      <h2 id="intl-faq" style={{ fontFamily: INTL_SERIF, fontSize: 21, fontWeight: 600, margin: "0 0 4px" }}>{title}</h2>
      <div style={{ borderTop: `1px solid ${INK.hair}` }}>
        {items.map((f) => (
          <details key={f.question} className="group" style={{ borderBottom: `1px solid ${INK.hair}` }}>
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 [&::-webkit-details-marker]:hidden"
              style={{ color: INK.ink, fontSize: 15.5, fontWeight: 500, padding: "14px 2px", minHeight: 48, boxSizing: "border-box" }}>
              {f.question}
              <span aria-hidden className="shrink-0 transition-transform group-open:rotate-45" style={{ color: INK.ink70, fontSize: 18, lineHeight: 1 }}>+</span>
            </summary>
            <p style={{ color: INK.ink70, fontSize: 15, lineHeight: 1.75, margin: 0, padding: "0 2px 16px" }}>{f.answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
