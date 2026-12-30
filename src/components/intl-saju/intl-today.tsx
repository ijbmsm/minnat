"use client";

/**
 * 영어·일본어 오늘의 운 — 기기에 기억한 생일이 있으면 그 사람 일간 기준으로, 없으면 폼.
 * 날짜는 그 사람 기기의 오늘(현지 달력)이다. 고정 풀이만 쓴다 (AI 없음).
 */
import { loadSeolgi } from "@/lib/saju/seolgi-client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { INK } from "@/lib/saju-ink";
import { track } from "@/lib/analytics";
import { STEM_DATA, BRANCH_DATA } from "@/lib/saju/constants";
import type { Lang } from "@/lib/saju/intl/locale";
import { intlPath } from "@/lib/saju/intl/locale";
import { COPY } from "@/lib/saju/intl/copy";
import { STEM_INTL, BRANCH_INTL, TEN_GOD_INTL, STEM_SLUG, EL_COLOR, shortName } from "@/lib/saju/intl/names";
import { DAY_MASTER_INTL } from "@/lib/saju/intl/day-master";
import { intlToday, RELATION_TEXT, type IntlToday } from "@/lib/saju/intl/reading";
import { calcIntlSaju, INTL_REMEMBER_KEY, type IntlBirth } from "@/lib/saju/intl/birth";
import type { Stem } from "@/lib/saju/constants";
import { IntlBirthForm, loadIntlBirth, localToday } from "./intl-saju-app";
import { INTL_SERIF } from "./intl-shell";

const body = { color: INK.ink70, fontSize: 15.5, lineHeight: 1.75, margin: "0 0 10px" };

export function IntlTodayApp({ lang }: { lang: Lang }) {
  const c = COPY[lang].today;
  const [state, setState] = useState<{ dm: Stem; t: IntlToday } | null>(null);
  const [ready, setReady] = useState(false);

  async function show(b: IntlBirth, source: "form" | "remembered") {
    const index = await loadSeolgi();
    const fp = calcIntlSaju(index, b);
    setState({ dm: fp.day.stem, t: intlToday(index, fp.day.stem, fp.day.branch, localToday()) });
    track("saju_intl_today", { lang, source });
  }

  useEffect(() => {
    const saved = loadIntlBirth();
    if (saved) void show(saved, "remembered").finally(() => setReady(true));
    else setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!ready) return null;
  if (!state) {
    return (
      <div>
        <p style={body}>{c.needBirth}</p>
        <IntlBirthForm lang={lang} initial={null} onDone={(b) => {
          try { window.localStorage.setItem(INTL_REMEMBER_KEY, JSON.stringify(b)); } catch { /* ignore */ }
          void show(b, "form");
        }} />
      </div>
    );
  }

  const { dm, t } = state;
  const god = TEN_GOD_INTL[t.tenGod];
  return (
    <section aria-labelledby="intl-today-you" style={{ marginTop: 8 }}>
      <h2 id="intl-today-you" style={{ fontFamily: INTL_SERIF, fontSize: 20, fontWeight: 600, margin: "0 0 6px" }}>
        {c.yourDay} · {t.date.year}-{String(t.date.month).padStart(2, "0")}-{String(t.date.day).padStart(2, "0")}
      </h2>
      <p style={{ fontSize: 14, color: INK.ink45, margin: "0 0 12px" }}>
        <span style={{ color: EL_COLOR[STEM_DATA[dm].element], fontWeight: 600 }}>{STEM_DATA[dm].hanja} {shortName(STEM_INTL[dm].name[lang], lang)}</span>
        {" × "}
        <span style={{ fontFamily: INTL_SERIF, color: INK.ink }}>{STEM_DATA[t.pillar.stem].hanja}{BRANCH_DATA[t.pillar.branch].hanja}</span>
        {" "}({shortName(STEM_INTL[t.pillar.stem].name[lang], lang)} · {BRANCH_INTL[t.pillar.branch].animal[lang]})
      </p>
      <p style={{ fontFamily: INTL_SERIF, fontSize: 22, fontWeight: 600, margin: "0 0 6px" }}>
        {god.name[lang]} <span style={{ fontSize: 14, fontWeight: 400, color: INK.ink45 }}>{god.classic[lang]}</span>
      </p>
      <p style={{ ...body, color: INK.ink }}>{god.gist[lang]}</p>
      <p style={body}>{god.theme[lang]}</p>
      {t.relation && <p style={body}>{RELATION_TEXT[t.relation][lang]}</p>}
      <p style={{ ...body, marginTop: 16 }}>
        <Link href={intlPath(lang, `day-master/${STEM_SLUG[dm]}`)} style={{ color: INK.gold }}>{DAY_MASTER_INTL[dm][lang].title} →</Link>
      </p>
    </section>
  );
}
