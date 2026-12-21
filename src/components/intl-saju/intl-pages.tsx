/**
 * 영어·일본어 사주 페이지 본문 + 메타데이터. app/en/saju/*, app/ja/saju/* 는 이걸 언어만 바꿔 부른다.
 * 서버는 검색엔진이 읽을 글(설명·FAQ·오늘의 간지·일간 설명)을 그리고, 계산은 클라이언트가 한다.
 */
import Link from "next/link";
import type { Metadata } from "next";
import { INK } from "@/lib/saju-ink";
import { pageMeta, ogImageUrl, SITE_URL, jsonLd } from "@/lib/seo";
import { calcSajuServer } from "@/lib/saju/server";
import { STEMS, STEM_DATA, BRANCH_DATA, type Stem } from "@/lib/saju/constants";
import { COPY } from "@/lib/saju/intl/copy";
import { hreflang, intlPath, LANG_META, type Lang } from "@/lib/saju/intl/locale";
import { STEM_INTL, BRANCH_INTL, ELEMENT_INTL, STEM_SLUG, EL_COLOR } from "@/lib/saju/intl/names";
import { DAY_MASTER_INTL } from "@/lib/saju/intl/day-master";
import { IntlShell, IntlProse, IntlFaq, INTL_SERIF } from "./intl-shell";
import { IntlSajuApp } from "./intl-saju-app";
import { IntlTodayApp } from "./intl-today";
import { IntlGroupCreate, IntlGroupRoom } from "./intl-group";
import { notFound } from "next/navigation";
import { exampleGroup, loadGroup } from "@/lib/saju/group-server";
import { GROUP_MAX } from "@/lib/saju/group";
import { GROUP_COPY, EXAMPLE_NAMES } from "@/lib/saju/intl/group-copy";

/** 일본어 카드는 og 라우트가 기본 글꼴로 그린다 (신라문화체에 가나가 비어 있다) */
const OG_BRAND = "K-SAJU";
const OG_TITLE: Record<Lang, Record<"landing" | "today" | "dm", string>> = {
  en: { landing: "Free Korean Saju Reading", today: "Today's Korean Saju Fortune", dm: "The 10 Day Masters" },
  ja: { landing: "無料 韓国式四柱推命（サジュ）", today: "今日のサジュ運勢", dm: "日干10タイプ" },
};
const og = (title: string, kicker?: string) => ({ url: ogImageUrl(title, kicker, OG_BRAND), width: 1200, height: 630 });

function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(data) }} />;
}

const h1 = { fontFamily: INTL_SERIF, fontSize: 32, fontWeight: 600, lineHeight: 1.25, margin: "8px 0 10px" };
const lead = { color: INK.ink70, fontSize: 16.5, lineHeight: 1.75, margin: "0 0 24px" };

/* ── 입구 ── */

export function landingMetadata(lang: Lang): Metadata {
  const c = COPY[lang].landing;
  return pageMeta({
    title: c.metaTitle, description: c.description, keywords: c.keywords,
    path: intlPath(lang), languages: hreflang("", "/saju"), locale: LANG_META[lang].og, titleAbsolute: true,
    image: og(OG_TITLE[lang].landing, lang === "en" ? "Four Pillars" : "日本語"),
  });
}

export function IntlLandingPage({ lang }: { lang: Lang }) {
  const c = COPY[lang];
  const url = `${SITE_URL}${intlPath(lang)}`;
  return (
    <IntlShell lang={lang} links={{ en: intlPath("en"), ja: intlPath("ja"), ko: "/saju" }}>
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "WebApplication", name: c.landing.title, description: c.landing.description,
        url, applicationCategory: "LifestyleApplication", operatingSystem: "Web", isAccessibleForFree: true,
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, inLanguage: LANG_META[lang].html,
      }} />
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "FAQPage", inLanguage: LANG_META[lang].html,
        mainEntity: c.faq.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })),
      }} />
      <p style={{ fontSize: 13, letterSpacing: "0.08em", color: INK.gold, margin: 0, textTransform: "uppercase" }}>{c.landing.kicker}</p>
      <h1 style={h1}>{c.landing.h1}</h1>
      <p style={lead}>{c.landing.lead}</p>
      <IntlSajuApp lang={lang} />
      <p style={{ marginTop: 28, fontSize: 15.5, lineHeight: 1.7, color: INK.ink70 }}>
        <Link href={intlPath(lang, "group")} style={{ color: INK.gold, fontWeight: 600 }}>{c.nav.group} →</Link>{" "}
        {GROUP_COPY[lang].description}
      </p>
      <IntlProse id="intl-why" title={c.landing.whyTitle} paragraphs={c.landing.why} />
      <DayMasterList lang={lang} heading={c.dm.indexTitle} />
      <IntlProse id="intl-how" title={c.landing.howTitle} paragraphs={c.landing.how} />
      <IntlFaq title={c.faqTitle} items={c.faq} />
    </IntlShell>
  );
}

/* ── 오늘 ── */

export function todayMetadata(lang: Lang): Metadata {
  const c = COPY[lang].today;
  return pageMeta({
    title: c.metaTitle, description: c.description, path: intlPath(lang, "today"),
    languages: hreflang("today", "/saju/today"), locale: LANG_META[lang].og, titleAbsolute: true,
    image: og(OG_TITLE[lang].today, lang === "en" ? "Daily" : "日本語"),
  });
}

function todayKST() {
  const d = new Date(Date.now() + 9 * 3600_000);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

export function IntlTodayPage({ lang }: { lang: Lang }) {
  const c = COPY[lang];
  const t = todayKST();
  const p = calcSajuServer(t.year, t.month, t.day, 12, "male", 127.0, 0, "midnight").day;
  const el = STEM_DATA[p.stem].element;
  return (
    <IntlShell lang={lang} links={{ en: intlPath("en", "today"), ja: intlPath("ja", "today"), ko: "/saju/today" }}>
      <h1 style={h1}>{c.today.h1}</h1>
      <p style={lead}>{c.today.lead}</p>
      <section aria-labelledby="intl-pillar-day" style={{ borderTop: `1px solid ${INK.hair}`, borderBottom: `1px solid ${INK.hair}`, padding: "18px 0", marginBottom: 28 }}>
        <h2 id="intl-pillar-day" style={{ fontSize: 14, fontWeight: 600, color: INK.ink45, margin: "0 0 6px" }}>
          {c.today.pillarOfDay} · {t.year}-{String(t.month).padStart(2, "0")}-{String(t.day).padStart(2, "0")} (KST)
        </h2>
        <p style={{ fontFamily: INTL_SERIF, fontSize: 36, fontWeight: 600, margin: 0, color: EL_COLOR[el] }}>
          {STEM_DATA[p.stem].hanja}{BRANCH_DATA[p.branch].hanja}
        </p>
        <p style={{ color: INK.ink70, fontSize: 15.5, lineHeight: 1.7, margin: "4px 0 0" }}>
          {lang === "en"
            ? `${STEM_INTL[p.stem].name.en} · ${BRANCH_INTL[p.branch].animal.en}. ${c.today.general} ${ELEMENT_INTL[el].name.en.toLowerCase()}: ${ELEMENT_INTL[el].gist.en}.`
            : `${STEM_INTL[p.stem].name.ja}・${BRANCH_INTL[p.branch].animal.ja}。${c.today.general}：${ELEMENT_INTL[el].gist.ja}。`}
        </p>
      </section>
      <IntlTodayApp lang={lang} />
    </IntlShell>
  );
}

/* ── 일간 10종 ── */

function DayMasterList({ lang, heading, exclude }: { lang: Lang; heading: string; exclude?: Stem }) {
  return (
    <section aria-labelledby="intl-dm-list" style={{ marginTop: 40 }}>
      <h2 id="intl-dm-list" style={{ fontFamily: INTL_SERIF, fontSize: 21, fontWeight: 600, margin: "0 0 8px" }}>{heading}</h2>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, borderTop: `1px solid ${INK.hair}` }}>
        {STEMS.filter((s) => s !== exclude).map((s) => (
          <li key={s} style={{ borderBottom: `1px solid ${INK.hair}` }}>
            <Link href={intlPath(lang, `day-master/${STEM_SLUG[s]}`)} style={{ display: "flex", gap: 14, alignItems: "baseline", padding: "12px 2px", textDecoration: "none", minHeight: 48, boxSizing: "border-box" }}>
              <span style={{ fontFamily: INTL_SERIF, fontSize: 22, fontWeight: 600, color: EL_COLOR[STEM_DATA[s].element], width: 28 }}>{STEM_DATA[s].hanja}</span>
              <span>
                <span style={{ display: "block", color: INK.ink, fontSize: 15.5, fontWeight: 600 }}>{DAY_MASTER_INTL[s][lang].title}</span>
                <span style={{ display: "block", color: INK.ink70, fontSize: 14 }}>{DAY_MASTER_INTL[s][lang].oneLine}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function dayMasterIndexMetadata(lang: Lang): Metadata {
  const c = COPY[lang].dm;
  return pageMeta({
    title: c.indexTitle, description: c.indexLead, path: intlPath(lang, "day-master"),
    languages: hreflang("day-master"), locale: LANG_META[lang].og, titleAbsolute: true,
    image: og(OG_TITLE[lang].dm, lang === "en" ? "Korean Saju" : "日本語"),
  });
}

export function IntlDayMasterIndex({ lang }: { lang: Lang }) {
  const c = COPY[lang].dm;
  return (
    <IntlShell lang={lang} links={{ en: intlPath("en", "day-master"), ja: intlPath("ja", "day-master") }}>
      <h1 style={h1}>{c.indexTitle}</h1>
      <p style={lead}>{c.indexLead}</p>
      <DayMasterList lang={lang} heading={c.indexTitle} />
      <p style={{ marginTop: 28 }}><Link href={intlPath(lang)} style={{ color: INK.gold, fontSize: 16 }}>{c.cta} →</Link></p>
    </IntlShell>
  );
}

export function dayMasterMetadata(lang: Lang, stem: Stem): Metadata {
  const c = COPY[lang].dm;
  const d = DAY_MASTER_INTL[stem][lang];
  const name = STEM_INTL[stem].name[lang];
  const sub = `day-master/${STEM_SLUG[stem]}`;
  return pageMeta({
    title: c.metaTitle(name), description: c.description(name, d.oneLine), path: intlPath(lang, sub),
    languages: hreflang(sub), locale: LANG_META[lang].og, titleAbsolute: true, type: "article",
    image: og(lang === "en" ? `${STEM_INTL[stem].name.en} Day Master` : `日干 ${STEM_INTL[stem].name.ja}`, lang === "en" ? "Korean Saju" : "日本語"),
  });
}

export function IntlDayMasterPage({ lang, stem }: { lang: Lang; stem: Stem }) {
  const c = COPY[lang].dm;
  const d = DAY_MASTER_INTL[stem][lang];
  const el = STEM_DATA[stem].element;
  const sub = `day-master/${STEM_SLUG[stem]}`;
  const parts: [string, string][] = [[c.strengths, d.strengths], [c.watchOut, d.watchOut], [c.work, d.work], [c.love, d.love]];
  return (
    <IntlShell lang={lang} links={{ en: intlPath("en", sub), ja: intlPath("ja", sub) }}>
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "Article", headline: c.h1(d.title), description: d.oneLine,
        inLanguage: LANG_META[lang].html, url: `${SITE_URL}${intlPath(lang, sub)}`,
        publisher: { "@type": "Organization", name: "drinkplace.kr", url: SITE_URL },
      }} />
      <p style={{ fontFamily: INTL_SERIF, fontSize: 56, fontWeight: 600, margin: 0, lineHeight: 1, color: EL_COLOR[el] }}>{STEM_DATA[stem].hanja}</p>
      <h1 style={h1}>{c.h1(d.title)}</h1>
      <p style={{ ...lead, color: INK.ink, marginBottom: 12 }}>{d.oneLine}</p>
      <p style={lead}>{d.nature}</p>
      <dl style={{ margin: 0, borderTop: `1px solid ${INK.hair}` }}>
        {parts.map(([k, v]) => (
          <div key={k} style={{ padding: "14px 0", borderBottom: `1px solid ${INK.hair}` }}>
            <dt style={{ fontSize: 14, fontWeight: 600, color: INK.ink45, margin: "0 0 4px" }}>{k}</dt>
            <dd style={{ margin: 0, color: INK.ink, fontSize: 15.5, lineHeight: 1.7 }}>{v}</dd>
          </div>
        ))}
      </dl>
      <p style={{ color: INK.ink70, fontSize: 15.5, lineHeight: 1.75, margin: "18px 0 0" }}>{d.kdrama}</p>
      <p style={{ color: INK.ink70, fontSize: 14.5, lineHeight: 1.7, margin: "14px 0 0" }}>
        {STEM_DATA[stem].hanja} · {STEM_INTL[stem].roman} ({lang === "en" ? "Korean" : "韓国語読み"}) · {ELEMENT_INTL[el].name[lang]} · {STEM_INTL[stem].image[lang]}
      </p>
      <p style={{ marginTop: 28 }}><Link href={intlPath(lang)} style={{ color: INK.gold, fontSize: 16 }}>{c.cta} →</Link></p>
      <DayMasterList lang={lang} heading={c.others} exclude={stem} />
    </IntlShell>
  );
}

/* ── 단톡방 궁합 (Group chemistry) ── */

export function groupMetadata(lang: Lang): Metadata {
  const c = GROUP_COPY[lang];
  return pageMeta({
    title: c.metaTitle, description: c.description, path: intlPath(lang, "group"),
    languages: hreflang("group", "/saju/group"), locale: LANG_META[lang].og, titleAbsolute: true,
    image: og(lang === "en" ? "Group Chemistry for Friends" : "グループ相性", lang === "en" ? "Korean Saju" : "日本語"),
  });
}

export function IntlGroupPage({ lang }: { lang: Lang }) {
  const c = GROUP_COPY[lang];
  const names = EXAMPLE_NAMES[lang];
  const example = exampleGroup().map((m, i) => ({ ...m, name: names[i] ?? m.name }));
  return (
    <IntlShell lang={lang} links={{ en: intlPath("en", "group"), ja: intlPath("ja", "group"), ko: "/saju/group" }}>
      <h1 style={h1}>{c.title}</h1>
      <p style={lead}>{c.lead}</p>
      <IntlGroupCreate lang={lang} example={example} />
      <IntlProse id="intl-group-about" title={c.title} paragraphs={c.about} />
    </IntlShell>
  );
}

export async function groupRoomMetadata(lang: Lang, token: string): Promise<Metadata> {
  const c = GROUP_COPY[lang];
  const g = await loadGroup(token);
  const title = g ? c.roomTitle(g.title?.trim() || c.defaultRoom) : c.title;
  const description = g ? `${c.members(g.members.length, GROUP_MAX)} · ${c.description}` : c.description;
  const url = `${SITE_URL}${intlPath(lang, `group/${token}`)}`;
  const image = og(lang === "en" ? "Who matches best? ██%" : "いちばん相性がいい二人は？", lang === "en" ? "Group Chemistry" : "日本語");
  return {
    title: { absolute: title }, description, robots: { index: false, follow: false },
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: LANG_META[lang].og, images: [{ ...image, alt: title }] },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  };
}

export async function IntlGroupRoomPage({ lang, token }: { lang: Lang; token: string }) {
  const g = await loadGroup(token);
  if (!g) notFound();
  return (
    <IntlShell lang={lang} links={{ en: intlPath("en", `group/${token}`), ja: intlPath("ja", `group/${token}`), ko: `/saju/group/${token}` }}>
      <IntlGroupRoom lang={lang} group={g} />
    </IntlShell>
  );
}
