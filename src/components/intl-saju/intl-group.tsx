"use client";

/**
 * 단톡방 궁합 영어·일본어판. 방·API·계산은 한국어판(/saju/group)과 같다 — 같은 방을 어느 언어로 열어도 된다.
 * 다른 점: 출생 도시를 받아 그 도시 시계 → 같은 순간 한국 시계 + 도시 경도로 바꿔 보낸다 (intl/birth.ts 와 같은 길).
 * 판정 문장은 단계(CompatLevel)로 번역문을 다시 고른다.
 */
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { INK } from "@/lib/saju-ink";
import { track } from "@/lib/analytics";
import { animalPath } from "@/lib/saju/animals";
import { GROUP_MAX, GROUP_MIN, groupResult, type GroupMember, type GroupPair } from "@/lib/saju/group";
import type { GroupView } from "@/lib/saju/group-server";
import { drinkRoleOf } from "@/lib/saju/situations";
import { STEM_DATA } from "@/lib/saju/constants";
import { zonedWallToUTC, utcToKstWall } from "@/lib/saju/world-birth";
import type { GroupCreateResponse } from "@/app/api/saju/group/route";
import type { GroupJoinResponse } from "@/app/api/saju/group/[token]/route";
import { intlPath, type Lang } from "@/lib/saju/intl/locale";
import { INTL_CITIES, cityById, defaultCityId, isRealDate, INTL_REMEMBER_KEY, parseIntlBirth } from "@/lib/saju/intl/birth";
import { EL_COLOR } from "@/lib/saju/intl/names";
import {
  GROUP_COPY, LEVEL_INTL, LOW_LINE, PAIR_LINE, ROLE_INTL, kundaliLineIntl, nicknameIntl, payerWhy,
} from "@/lib/saju/intl/group-copy";
import { INTL_SANS, INTL_SERIF } from "./intl-shell";

/** 한국어판과 같은 열쇠 — 한 기기에서 들어간 방은 어느 언어로 열어도 내 자리로 알아본다 */
const MINE_KEY = "saju:groups";
interface Seat { memberId: string; memberKey: string }
type Mine = Record<string, Partial<Seat> & { added?: Seat[] }>;
function readMine(): Mine {
  try { return JSON.parse(localStorage.getItem(MINE_KEY) ?? "{}") as Mine; } catch { return {}; }
}
function saveMine(token: string, v: Seat | null) {
  try {
    const m = readMine();
    if (v) m[token] = { ...m[token], ...v };
    else if (m[token]?.added?.length) m[token] = { added: m[token].added };
    else delete m[token];
    localStorage.setItem(MINE_KEY, JSON.stringify(m));
  } catch { /* 저장 못 해도 결과는 보인다 */ }
}

interface Form { name: string; year: string; month: string; day: string; hour: string; cityId: string }

/** 도시 시계 → API 가 받는 한국 시계 + 경도. 친구 궁합은 성별을 안 본다 (한국어판과 같은 기본값) */
function toPerson(f: Form) {
  const y = Number(f.year), m = Number(f.month), d = Number(f.day);
  if (!Number.isInteger(y) || y < 1900 || y > 2100 || !isRealDate(y, m, d)) return null;
  const city = cityById(f.cityId) ?? cityById("seoul")!;
  const base = { sex: "male" as const, longitudeE: city.lon, dayBoundaryRule: "midnight" as const };
  if (f.hour === "") return { ...base, year: y, month: m, day: d, hour: null, minute: 0 };
  const k = utcToKstWall(zonedWallToUTC(city.tz, { year: y, month: m, day: d, hour: Number(f.hour), minute: 0 }));
  return { ...base, year: k.year, month: k.month, day: k.day, hour: k.hour, minute: k.minute };
}

const field = {
  width: "100%", boxSizing: "border-box" as const, border: `1px solid ${INK.cardLine}`, borderRadius: 10,
  background: INK.bg, outline: "none", color: INK.ink, fontFamily: INTL_SANS, fontSize: 16, padding: "12px", minHeight: 48,
};
const labelStyle = { display: "block", fontSize: 14, fontWeight: 600, color: INK.ink, margin: "14px 0 6px" };
const note = { fontSize: 13, color: INK.ink45, lineHeight: 1.6, margin: "8px 0 0" };
const section = { borderTop: `1px solid ${INK.hair}`, padding: "18px 0" };
const kicker = (color: string) => ({ fontSize: 13, fontWeight: 700, color, margin: 0 });
const button = {
  width: "100%", minHeight: 52, marginTop: 18, borderRadius: 12, border: "none", cursor: "pointer",
  background: INK.gold, color: INK.onGold, fontFamily: INTL_SANS, fontSize: 16, fontWeight: 700,
};
const linkButton = { padding: "8px 0", border: "none", background: "none", cursor: "pointer", fontFamily: INTL_SANS, fontSize: 14, color: INK.ink70, textDecoration: "underline" } as const;

function MemberForm({ lang, withTitle, submit, busy, err, onSubmit }: {
  lang: Lang; withTitle?: boolean; submit: string; busy: boolean; err: string | null;
  onSubmit: (f: Form, title: string) => void;
}) {
  const c = GROUP_COPY[lang];
  const [f, setF] = useState<Form>({ name: "", year: "", month: "", day: "", hour: "", cityId: defaultCityId(lang) });
  const [title, setTitle] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  // 이 기기에 기억한 내 생일(사주 풀이에서 넣은 것)이 있으면 채운다
  useEffect(() => {
    try {
      const b = parseIntlBirth(localStorage.getItem(INTL_REMEMBER_KEY));
      if (b) { setF((s) => ({ ...s, year: String(b.year), month: String(b.month), day: String(b.day), hour: b.hour === null ? "" : String(b.hour), cityId: b.cityId })); return; }
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      setF((s) => ({ ...s, cityId: defaultCityId(lang, tz) }));
    } catch { /* ignore */ }
  }, [lang]);

  const cities = useMemo(() => [...INTL_CITIES].sort((a, b) =>
    (lang === "ja" ? Number(b.tz === "Asia/Tokyo") - Number(a.tz === "Asia/Tokyo") : 0) || a.name[lang].localeCompare(b.name[lang], lang)), [lang]);

  function go(e: React.FormEvent) {
    e.preventDefault();
    if (!f.name.trim()) return setMsg(c.errName);
    if (!toPerson(f)) return setMsg(c.errDate);
    setMsg(null);
    onSubmit(f, title);
  }
  const num = (k: "year" | "month" | "day", label: string, max: number, flex: string) => (
    <label style={{ flex }}>
      <span style={{ display: "block", fontSize: 12.5, color: INK.ink45, marginBottom: 4 }}>{label}</span>
      <input inputMode="numeric" value={f[k]} maxLength={max} onChange={(e) => setF({ ...f, [k]: e.target.value.replace(/\D/g, "").slice(0, max) })} style={field} />
    </label>
  );
  const dateWords = lang === "en" ? ["Year", "Month", "Day"] : ["年", "月", "日"];

  return (
    <form onSubmit={go}>
      {withTitle && (
        <>
          <label htmlFor="ig-title" style={{ ...labelStyle, marginTop: 0 }}>{c.roomName} <span style={{ fontWeight: 400, color: INK.ink45 }}>{c.optional}</span></label>
          <input id="ig-title" value={title} maxLength={10} placeholder={c.roomNameHint} onChange={(e) => setTitle(e.target.value)} style={field} />
        </>
      )}
      <label htmlFor="ig-name" style={withTitle ? labelStyle : { ...labelStyle, marginTop: 0 }}>{c.yourName}</label>
      <input id="ig-name" value={f.name} maxLength={10} placeholder={c.yourNameHint} onChange={(e) => setF({ ...f, name: e.target.value })} style={field} />
      <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
        {num("year", dateWords[0], 4, "1.4")}
        {num("month", dateWords[1], 2, "1")}
        {num("day", dateWords[2], 2, "1")}
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <div style={{ flex: 1 }}>
          <label htmlFor="ig-hour" style={labelStyle}>{c.time} <span style={{ fontWeight: 400, color: INK.ink45 }}>{c.optional}</span></label>
          <select id="ig-hour" value={f.hour} onChange={(e) => setF({ ...f, hour: e.target.value })} style={field}>
            <option value="">{c.timeUnknown}</option>
            {Array.from({ length: 24 }, (_, h) => <option key={h} value={String(h)}>{lang === "en" ? `around ${String(h).padStart(2, "0")}:00` : `${h}時ごろ`}</option>)}
          </select>
        </div>
        <div style={{ flex: 1.3 }}>
          <label htmlFor="ig-city" style={labelStyle}>{c.city}</label>
          <select id="ig-city" value={f.cityId} onChange={(e) => setF({ ...f, cityId: e.target.value })} style={field}>
            {cities.map((ct) => <option key={ct.id} value={ct.id}>{ct.name[lang]}</option>)}
          </select>
        </div>
      </div>
      <button type="submit" disabled={busy} style={{ ...button, opacity: busy ? 0.6 : 1 }}>{busy ? c.busy : submit}</button>
      {(msg || err) && <p role="alert" style={{ margin: "10px 0 0", fontSize: 14, color: "var(--sj-el-fire)" }}>{msg ?? err}</p>}
      <p style={note}>{c.privacy}</p>
    </form>
  );
}

function Face({ m, size = 40 }: { m: GroupMember; size?: number }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: size, height: size, borderRadius: size,
      border: `2px solid ${EL_COLOR[STEM_DATA[m.stem].element]}`, background: INK.bg, flex: "0 0 auto" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={animalPath(m.branch)} alt="" width={size * 0.64} height={size * 0.64} />
    </span>
  );
}

function k36(p: GroupPair, lang: Lang): string | null {
  if (!p.kundali) return null;
  const n = `${p.kundali.total}`;
  return p.kundali.unsure ? (lang === "en" ? `~${n}` : `約${n}`) : n;
}

function PairBlock({ lang, label, color, pair, ms, line, extra }: {
  lang: Lang; label: string; color: string; pair: GroupPair; ms: GroupMember[]; line: string; extra?: React.ReactNode;
}) {
  const c = GROUP_COPY[lang];
  const a = ms[pair.a], b = ms[pair.b];
  const k = k36(pair, lang);
  return (
    <div style={section}>
      <p style={kicker(color)}>{label}</p>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10 }}>
        <Face m={a} /><Face m={b} />
        <span style={{ fontSize: 17, fontWeight: 700, color: INK.ink, marginLeft: 4 }}>{a.name} · {b.name}</span>
        <span style={{ marginLeft: "auto", fontSize: 26, fontWeight: 800, color, fontVariantNumeric: "tabular-nums" }}>{pair.pct}%</span>
      </div>
      <p style={{ margin: "10px 0 0", fontFamily: INTL_SERIF, fontSize: 17, fontWeight: 600, lineHeight: 1.5, color: INK.ink }}>{line}</p>
      <p style={{ margin: "4px 0 0", fontSize: 13.5, color: INK.ink45 }}>{LEVEL_INTL[pair.level][lang]}</p>
      {k && (
        <p style={{ margin: "6px 0 0", fontSize: 14, color: INK.ink70 }}>
          {c.india} <b style={{ color: INK.ink, fontVariantNumeric: "tabular-nums" }}>{k}</b> <span style={{ color: INK.ink45 }}>/ 36</span>
        </p>
      )}
      {extra}
    </div>
  );
}

export function IntlGroupResults({ lang, ms }: { lang: Lang; ms: GroupMember[] }) {
  const c = GROUP_COPY[lang];
  const r = useMemo(() => groupResult(ms), [ms]);
  const [all, setAll] = useState(false);
  if (!r) return null;
  const payer = ms[r.payer.idx];
  const kb = r.kundaliBest;
  const sameTop = kb && kb.a === r.best.a && kb.b === r.best.b;
  return (
    <div>
      <PairBlock lang={lang} label={c.best} color="var(--sj-gold)" pair={r.best} ms={ms} line={PAIR_LINE[r.best.level][lang]}
        extra={kb?.kundali ? (
          <p style={{ margin: "6px 0 0", fontSize: 14, lineHeight: 1.55, color: INK.ink70 }}>
            {sameTop ? c.indiaSame : <>{c.indiaBest} <b style={{ color: INK.ink }}>{ms[kb.a].name} · {ms[kb.b].name}</b> ({k36(kb, lang)}). </>}
            {kundaliLineIntl(kb.kundali.total, lang)}
          </p>
        ) : null} />
      <PairBlock lang={lang} label={r.landmine ? c.landmine : c.worst} color={r.landmine ? "var(--sj-el-fire)" : "var(--sj-el-water)"}
        pair={r.worst} ms={ms} line={LOW_LINE[r.worst.level][lang]} />
      <div style={section}>
        <p style={kicker("var(--sj-el-earth)")}>{c.payer}</p>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 10 }}>
          <Face m={payer} />
          <span style={{ fontSize: 19, fontWeight: 800, color: INK.ink }}>{payer.name}</span>
        </div>
        <p style={{ margin: "8px 0 0", fontSize: 14, lineHeight: 1.6, color: INK.ink70 }}>{payerWhy(payer, lang)}</p>
      </div>
      <div style={section}>
        <p style={kicker("var(--sj-el-wood)")}>{c.roles}</p>
        <ul style={{ listStyle: "none", margin: "6px 0 0", padding: 0 }}>
          {ms.map((m) => {
            const role = ROLE_INTL[drinkRoleOf(m)];
            return (
              <li key={m.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 0" }}>
                <Face m={m} size={34} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 15, fontWeight: 700, color: INK.ink }}>{m.name} <span style={{ fontWeight: 600, color: INK.ink70 }}>· {nicknameIntl(m.stem, m.branch, lang)}</span></div>
                  <div style={{ fontSize: 13.5, lineHeight: 1.5, color: INK.ink70 }}>{role.line[lang]}</div>
                </div>
                <span style={{ fontSize: 14, fontWeight: 700, color: "var(--sj-gold)", whiteSpace: "nowrap" }}>{role.label[lang]}</span>
              </li>
            );
          })}
        </ul>
      </div>
      <div style={{ ...section, paddingTop: 10 }}>
        <button type="button" onClick={() => setAll(!all)} style={linkButton}>{all ? c.fold : c.allPairs(r.pairs.length)}</button>
        {all && (
          <ul style={{ listStyle: "none", margin: "6px 0 0", padding: 0 }}>
            {r.pairs.map((p, i) => (
              <li key={i} style={{ display: "flex", alignItems: "center", padding: "8px 0", borderTop: i ? `1px solid ${INK.hair}` : "none", fontSize: 15 }}>
                <span style={{ color: INK.ink }}>{ms[p.a].name} · {ms[p.b].name}</span>
                {k36(p, lang) && <span style={{ marginLeft: "auto", fontSize: 13.5, color: INK.ink70, fontVariantNumeric: "tabular-nums" }}>{k36(p, lang)}/36</span>}
                <span style={{ marginLeft: k36(p, lang) ? 14 : "auto", minWidth: 44, textAlign: "right", fontWeight: 700, color: INK.ink, fontVariantNumeric: "tabular-nums" }}>{p.pct}%</span>
              </li>
            ))}
          </ul>
        )}
        <p style={note}>
          {c.footnote}
          {r.pairs.some((p) => p.kundali) && <><br />{c.footnoteIndia}</>}
          {r.pairs.some((p) => p.kundali?.unsure) && <><br />{c.footnoteUnsure}</>}
        </p>
      </div>
    </div>
  );
}

function errorText(lang: Lang, status: number): string {
  const e = GROUP_COPY[lang].err;
  return e[status] ?? e[500];
}

/** 방 만들기 화면 */
export function IntlGroupCreate({ lang, example }: { lang: Lang; example: GroupMember[] }) {
  const c = GROUP_COPY[lang];
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [showEx, setShowEx] = useState(false);

  async function create(f: Form, title: string) {
    const person = toPerson(f);
    if (!person) return;
    setBusy(true); setErr(null);
    try {
      const res = await fetch("/api/saju/group", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title.trim() || undefined, name: f.name.trim(), person }) });
      if (!res.ok) { setErr(errorText(lang, res.status)); return; }
      const data = await res.json() as GroupCreateResponse;
      saveMine(data.token, { memberId: data.memberId, memberKey: data.memberKey });
      track("saju_group_create", { lang });
      router.push(intlPath(lang, `group/${data.token}`));
    } catch { setErr(c.errNet); }
    finally { setBusy(false); }
  }

  return (
    <div>
      <MemberForm lang={lang} withTitle submit={c.create} busy={busy} err={err} onSubmit={create} />
      {example.length >= GROUP_MIN && (
        <div style={{ marginTop: 18 }}>
          <button type="button" style={linkButton} onClick={() => { setShowEx(!showEx); if (!showEx) track("saju_group_example", { lang }); }}>
            {showEx ? c.hideExample : c.showExample}
          </button>
          {showEx && (
            <>
              <p style={note}>{c.exampleNote(example.map((m) => m.name).join(", "))}</p>
              <IntlGroupResults lang={lang} ms={example} />
            </>
          )}
        </div>
      )}
    </div>
  );
}

/** 방 화면 */
export function IntlGroupRoom({ lang, group }: { lang: Lang; group: GroupView }) {
  const c = GROUP_COPY[lang];
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [mine, setMine] = useState<Mine>({});
  const [gone, setGone] = useState<Set<string>>(new Set());
  const [copied, setCopied] = useState(false);
  useEffect(() => { setMine(readMine()); }, []);

  const token = group.token;
  const members = group.members.filter((m) => !gone.has(m.id));
  const me = mine[token];
  const isMember = !!me?.memberId && members.some((m) => m.id === me.memberId);
  const full = members.length >= GROUP_MAX;
  const title = group.title?.trim() || c.defaultRoom;
  const roomUrl = () => `${window.location.origin}${intlPath(lang, `group/${token}`)}`;

  async function join(f: Form) {
    const person = toPerson(f);
    if (!person) return;
    setBusy(true); setErr(null);
    try {
      const res = await fetch(`/api/saju/group/${token}`, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: f.name.trim(), person }) });
      if (!res.ok) { setErr(errorText(lang, res.status)); return; }
      const data = await res.json() as GroupJoinResponse;
      saveMine(token, { memberId: data.memberId, memberKey: data.memberKey });
      setMine(readMine());
      track("saju_group_join", { n: members.length + 1, lang });
      router.refresh();
    } catch { setErr(c.errNet); }
    finally { setBusy(false); }
  }

  async function leave() {
    if (!me?.memberId || !me.memberKey || !confirm(c.leaveConfirm)) return;
    const res = await fetch(`/api/saju/group/${token}`, { method: "DELETE", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ memberId: me.memberId, memberKey: me.memberKey }) });
    if (!res.ok) return;
    const done = await res.json().catch(() => ({})) as { closed?: boolean };
    setGone((s) => new Set(s).add(me.memberId!));
    saveMine(token, null);
    setMine(readMine());
    if (done.closed) router.replace(intlPath(lang, "group")); else router.refresh();
  }

  async function share() {
    const text = c.shareText(title);
    track("saju_group_share", { via: "share", place: "group", lang });
    try {
      if (navigator.share) { await navigator.share({ text, url: roomUrl() }); return; }
      await navigator.clipboard.writeText(`${text} ${roomUrl()}`);
      setCopied(true); setTimeout(() => setCopied(false), 1800);
    } catch { /* 취소 */ }
  }
  async function copy() {
    track("saju_group_share", { via: "copy", place: "group", lang });
    try { await navigator.clipboard.writeText(roomUrl()); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* ignore */ }
  }

  return (
    <div>
      <h1 style={{ fontFamily: INTL_SERIF, fontSize: 28, fontWeight: 600, margin: "8px 0 4px" }}>{c.roomTitle(title)}</h1>
      <p style={{ margin: "0 0 16px", fontSize: 14, color: INK.ink70 }}>{c.members(members.length, GROUP_MAX)}</p>
      {group.expired && <p style={{ ...note, fontSize: 15, color: INK.ink70 }}>{c.expired}</p>}

      <div style={section}>
        <p style={kicker(INK.ink70)}>{c.inRoom}</p>
        <ul style={{ listStyle: "none", margin: "10px 0 0", padding: 0, display: "flex", flexWrap: "wrap", gap: 12 }}>
          {members.map((m) => (
            <li key={m.id} style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 80 }}>
              <Face m={m} size={46} />
              <span style={{ marginTop: 6, fontSize: 13, fontWeight: 600, color: INK.ink, maxWidth: 76, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.name}</span>
              <span style={{ fontSize: 11.5, color: INK.ink45, maxWidth: 80, textAlign: "center" }}>
                {isMember && m.id === me!.memberId ? `${c.me} · ` : ""}{nicknameIntl(m.stem, m.branch, lang)}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {!isMember && !full && !group.expired && (
        <div style={section}>
          <MemberForm lang={lang} submit={c.join} busy={busy} err={err} onSubmit={(f) => join(f)} />
        </div>
      )}

      {members.length < GROUP_MIN
        ? <p style={{ ...section, margin: 0, fontSize: 15, color: INK.ink70 }}>{c.needMore(GROUP_MIN - members.length)}</p>
        : <IntlGroupResults lang={lang} ms={members} />}

      <div style={section}>
        <p style={{ margin: "0 0 10px", fontSize: 15, fontWeight: 700, color: INK.ink }}>{c.share}</p>
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" onClick={share} style={{ ...button, marginTop: 0, flex: 1 }}>{c.shareBtn}</button>
          <button type="button" onClick={copy} style={{ ...button, marginTop: 0, flex: 1, background: "transparent", color: INK.gold, border: `1px solid ${INK.gold}` }}>
            {copied ? c.copied : c.copy}
          </button>
        </div>
      </div>

      {isMember && <button type="button" onClick={leave} style={{ ...linkButton, color: INK.ink45, fontSize: 13 }}>{c.leave}</button>}
    </div>
  );
}
