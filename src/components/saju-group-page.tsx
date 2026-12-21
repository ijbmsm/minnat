"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { INK } from "@/lib/saju-ink";
import { track } from "@/lib/analytics";
import { BirthDateInput } from "./saju-birth-input";
import { GoldButton, SANS, SERIF } from "./saju-compat-ui";
import { InviteShareActions } from "./saju-invite-share";
import { iljuCard } from "@/lib/saju/ilju";
import { animalPath } from "@/lib/saju/animals";
import { GROUP_ME_KEY, GROUP_MAX, GROUP_MIN, groupResult, groupTitle, type GroupMember, type GroupPair } from "@/lib/saju/group";
import type { GroupView } from "@/lib/saju/group-server";
import { drinkRoleTitle } from "@/lib/saju/situations";
import { CaptureMark } from "./saju-capture-mark";
import type { GroupCreateResponse } from "@/app/api/saju/group/route";
import type { GroupJoinResponse } from "@/app/api/saju/group/[token]/route";
import { kundaliLine } from "@/lib/saju/kundali";

/** 내가 들어간 방들 — 방 토큰 → 내 자리 id·열쇠, 내가 대신 넣은 친구 자리들. 자리를 뺄 때만 쓴다 */
const MINE_KEY = "saju:groups";

interface Seat { memberId: string; memberKey: string }
type Mine = Record<string, Partial<Seat> & { added?: Seat[] }>;
function readMine(): Mine {
  try { return JSON.parse(localStorage.getItem(MINE_KEY) ?? "{}") as Mine; } catch { return {}; }
}
function updateMine(token: string, fn: (v: Mine[string]) => Mine[string] | null) {
  try {
    const m = readMine();
    const next = fn(m[token] ?? {});
    if (next && (next.memberId || next.added?.length)) m[token] = next; else delete m[token];
    localStorage.setItem(MINE_KEY, JSON.stringify(m));
  } catch { /* 저장 못 해도 결과는 보인다 */ }
}
function saveMine(token: string, v: Seat | null) {
  updateMine(token, (cur) => (v ? { ...cur, ...v } : { added: cur.added }));
}

/** hour "" = 모름 */
interface Form { name: string; year: string; month: string; day: string; hour: string }
const EMPTY: Form = { name: "", year: "", month: "", day: "", hour: "" };

function toPerson(f: Form) {
  const y = parseInt(f.year, 10), m = parseInt(f.month, 10), d = parseInt(f.day, 10);
  if (!y || !m || !d) return null;
  // 친구 궁합은 성별을 안 본다 — 계산용 기본값. 시각은 인도식 36점(달자리)에만 크게 쓰이고, 몰라도 된다
  const hour = f.hour === "" ? null : parseInt(f.hour, 10);
  return { year: y, month: m, day: d, hour, minute: 0, sex: "male" as const, longitudeE: 127.0, dayBoundaryRule: "midnight" as const };
}

const field = {
  width: "100%", boxSizing: "border-box" as const, border: `1px solid ${INK.cardLine}`, borderRadius: 10,
  background: INK.bg, outline: "none", color: INK.ink, fontFamily: SANS, fontSize: 16, padding: "12px 12px",
};
const card = { border: `1px solid ${INK.cardLine}`, borderRadius: 14, background: INK.card, padding: "18px 16px" };
const label = { display: "block", fontFamily: SANS, fontSize: 14, fontWeight: 700, color: INK.ink, margin: "0 0 8px" };

function MemberForm({ withTitle, friend, button, busy, err, onSubmit }: {
  withTitle?: boolean; friend?: boolean; button: string; busy: boolean; err: string | null;
  onSubmit: (f: Form, title: string) => void;
}) {
  const [f, setF] = useState<Form>(EMPTY);
  const [title, setTitle] = useState("");
  const [tried, setTried] = useState(false);
  useEffect(() => {
    if (friend) return;
    try {
      const raw = sessionStorage.getItem(GROUP_ME_KEY);
      if (!raw) return;
      const b = JSON.parse(raw) as { year: number; month: number; day: number; name?: string };
      setF({ name: (b.name ?? "").slice(0, 10), year: String(b.year), month: String(b.month), day: String(b.day), hour: "" });
    } catch { /* ignore */ }
  }, [friend]);
  const ready = f.name.trim() !== "" && !!toPerson(f);
  return (
    <div style={card}>
      {withTitle && (
        <div style={{ marginBottom: 14 }}>
          <label htmlFor="g-title" style={label}>방 이름 <span style={{ fontWeight: 400, color: INK.ink45 }}>(없어도 돼요)</span></label>
          <input id="g-title" value={title} maxLength={10} placeholder="예) 고딩 동기들" onChange={e => setTitle(e.target.value)} style={field} />
        </div>
      )}
      <label htmlFor={friend ? "g-fname" : "g-name"} style={label}>{friend ? "친구 이름" : "내 이름"}</label>
      <input id={friend ? "g-fname" : "g-name"} value={f.name} maxLength={10} placeholder="단톡방에서 부르는 이름" onChange={e => setF({ ...f, name: e.target.value })} style={field} />
      <label htmlFor={friend ? "g-fbirth" : "g-birth"} style={{ ...label, marginTop: 14 }}>{friend ? "친구 생일 8자리" : "내 생일 8자리"}</label>
      <BirthDateInput id={friend ? "g-fbirth" : "g-birth"} year={f.year} month={f.month} day={f.day} minYear={1900} forceShowError={tried}
        inputStyle={{ ...field, fontSize: 18, padding: "14px 12px" }}
        onChange={p => setF(prev => ({ ...prev, ...p }))} />
      <label htmlFor={friend ? "g-fhour" : "g-hour"} style={{ ...label, marginTop: 14 }}>
        태어난 시각 <span style={{ fontWeight: 400, color: INK.ink45 }}>(몰라도 돼요)</span>
      </label>
      <select id={friend ? "g-fhour" : "g-hour"} value={f.hour} onChange={e => setF({ ...f, hour: e.target.value })} style={{ ...field, appearance: "auto" }}>
        <option value="">모름</option>
        {Array.from({ length: 24 }, (_, h) => <option key={h} value={String(h)}>{h}시 무렵</option>)}
      </select>
      <div style={{ marginTop: 16 }}>
        <GoldButton disabled={busy} onClick={() => { setTried(true); if (ready) { onSubmit(f, title); if (friend) { setF(EMPTY); setTried(false); } } }}>{busy ? "잠깐만요…" : button}</GoldButton>
      </div>
      {tried && !f.name.trim() && <p role="alert" style={{ margin: "10px 0 0", textAlign: "center", fontFamily: SANS, fontSize: 14, color: "#c0453a" }}>이름을 적어 주세요.</p>}
      {err && <p role="alert" style={{ margin: "10px 0 0", textAlign: "center", fontFamily: SANS, fontSize: 14, color: "#c0453a" }}>{err}</p>}
      <p style={{ margin: "10px 0 0", textAlign: "center", fontFamily: SANS, fontSize: 13, color: INK.ink45, wordBreak: "keep-all" }}>
        {friend ? "친구 생일도 계산에만 쓰고 저장 안 해요." : "로그인 없이 돼요. 생일은 계산에만 쓰고 저장 안 해요."}
      </p>
    </div>
  );
}

function Face({ m, size = 44 }: { m: GroupMember; size?: number }) {
  const c = iljuCard(m.stem, m.branch);
  return (
    <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: size, height: size, borderRadius: size,
      border: `2px solid var(--sj-el-${ELKEY[c.element]})`, background: INK.bg, flex: "0 0 auto" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={animalPath(m.branch)} alt="" width={size * 0.64} height={size * 0.64} />
    </span>
  );
}
const ELKEY: Record<string, string> = { 목: "wood", 화: "fire", 토: "earth", 금: "metal", 수: "water" };

/** 36점 표시 — 달자리가 확실하지 않으면 "약" */
function k36(p: GroupPair): string | null {
  if (!p.kundali) return null;
  return `${p.kundali.unsure ? "약 " : ""}${p.kundali.total}점`;
}

function PairCard({ kicker, pair, ms, tone, extra }: { kicker: string; pair: GroupPair; ms: GroupMember[]; tone: string; extra?: React.ReactNode }) {
  const a = ms[pair.a], b = ms[pair.b];
  const k = k36(pair);
  return (
    <div style={{ ...card, padding: "18px 16px 16px" }}>
      <div style={{ display: "flex", alignItems: "baseline" }}>
        <div style={{ fontFamily: SANS, fontSize: 13, fontWeight: 700, color: tone }}>{kicker}</div>
        <CaptureMark style={{ marginLeft: "auto" }} />
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10 }}>
        <Face m={a} /><Face m={b} />
        <span style={{ fontFamily: SANS, fontSize: 18, fontWeight: 700, color: INK.ink, marginLeft: 4, wordBreak: "keep-all" }}>{a.name} · {b.name}</span>
        <span style={{ marginLeft: "auto", fontFamily: SANS, fontSize: 26, fontWeight: 800, color: tone, fontVariantNumeric: "tabular-nums" }}>{pair.pct}%</span>
      </div>
      <p style={{ margin: "10px 0 0", fontFamily: SERIF, fontSize: 17, fontWeight: 600, lineHeight: 1.5, color: INK.ink, wordBreak: "keep-all" }}>{pair.line}</p>
      {k && (
        <p style={{ margin: "8px 0 0", fontFamily: SANS, fontSize: 14, color: INK.ink70 }}>
          인도식 궁합 <b style={{ color: INK.ink, fontVariantNumeric: "tabular-nums" }}>{k}</b> <span style={{ color: INK.ink45 }}>/ 36</span>
        </p>
      )}
      {extra}
    </div>
  );
}

/** 제일 잘 맞는 둘 카드 안의 한 줄 — 인도식 1등이 같으면 같다고, 다르면 누군지 */
function IndiaBest({ r, ms }: { r: NonNullable<ReturnType<typeof groupResult>>; ms: GroupMember[] }) {
  const kb = r.kundaliBest;
  if (!kb?.kundali) return null;
  const same = kb.a === r.best.a && kb.b === r.best.b;
  return (
    <p style={{ margin: "6px 0 0", fontFamily: SANS, fontSize: 14, lineHeight: 1.55, color: INK.ink70, wordBreak: "keep-all" }}>
      {same
        ? "인도식으로 봐도 이 둘이 1등이에요. "
        : <>인도식 1등은 <b style={{ color: INK.ink }}>{ms[kb.a].name} · {ms[kb.b].name}</b> ({k36(kb)}). </>}
      {kundaliLine(kb.kundali.total)}
    </p>
  );
}

function Results({ ms }: { ms: GroupMember[] }) {
  const r = useMemo(() => groupResult(ms), [ms]);
  const [all, setAll] = useState(false);
  if (!r) return null;
  const payer = ms[r.payer.idx];
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <PairCard kicker="제일 잘 맞는 둘" pair={r.best} ms={ms} tone="var(--sj-gold)" extra={<IndiaBest r={r} ms={ms} />} />
      <PairCard kicker={r.landmine ? "지뢰 조합" : "제일 덜 맞는 둘"} pair={r.worst} ms={ms} tone={r.landmine ? "var(--sj-el-fire)" : "var(--sj-el-water)"} />
      <div style={card}>
        <div style={{ fontFamily: SANS, fontSize: 13, fontWeight: 700, color: "var(--sj-el-earth)" }}>오늘 술값</div>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 10 }}>
          <Face m={payer} />
          <span style={{ fontFamily: SANS, fontSize: 20, fontWeight: 800, color: INK.ink }}>{payer.name}</span>
        </div>
        <p style={{ margin: "10px 0 0", fontFamily: SANS, fontSize: 14, lineHeight: 1.6, color: INK.ink70, wordBreak: "keep-all" }}>{r.payer.why}</p>
      </div>
      <div style={{ ...card, padding: "16px 16px 6px" }}>
        <div style={{ display: "flex", alignItems: "baseline" }}>
          <div style={{ fontFamily: SANS, fontSize: 13, fontWeight: 700, color: "var(--sj-el-wood)" }}>동물 유형 · 술자리 역할</div>
          <CaptureMark style={{ marginLeft: "auto" }} />
        </div>
        {ms.map((m, i) => {
          const t = drinkRoleTitle(m);
          return (
            <div key={m.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 0", borderTop: i ? `1px solid ${INK.cardLine}` : "none" }}>
              <Face m={m} size={36} />
              <div style={{ flex: 1, minWidth: 0, fontFamily: SANS }}>
                <div style={{ fontSize: 15, fontWeight: 700, color: INK.ink }}>{m.name} <span style={{ fontWeight: 600, color: INK.ink70 }}>· {t.nickname}</span></div>
                <div style={{ fontSize: 13.5, lineHeight: 1.5, color: INK.ink70, marginTop: 1, wordBreak: "keep-all" }}>{t.line}</div>
              </div>
              <span style={{ fontFamily: SANS, fontSize: 14, fontWeight: 700, color: "var(--sj-gold)", whiteSpace: "nowrap" }}>{t.label}</span>
            </div>
          );
        })}
      </div>
      <button onClick={() => setAll(!all)} style={{ padding: "8px 0", border: "none", background: "none", cursor: "pointer", fontFamily: SANS, fontSize: 14, color: INK.ink70, textDecoration: "underline" }}>
        {all ? "접기" : `짝 ${r.pairs.length}개 전부 보기`}
      </button>
      {all && (
        <div style={{ ...card, padding: "6px 16px" }}>
          {r.pairs.map((p, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", padding: "10px 0", borderTop: i ? `1px solid ${INK.cardLine}` : "none", fontFamily: SANS }}>
              <span style={{ fontSize: 15, color: INK.ink }}>{ms[p.a].name} · {ms[p.b].name}</span>
              {k36(p) && <span style={{ marginLeft: "auto", fontSize: 13.5, color: INK.ink70, fontVariantNumeric: "tabular-nums" }}>{k36(p)}</span>}
              <span style={{ marginLeft: k36(p) ? 14 : "auto", minWidth: 44, textAlign: "right", fontSize: 15, fontWeight: 700, color: INK.ink, fontVariantNumeric: "tabular-nums" }}>{p.pct}%</span>
            </div>
          ))}
        </div>
      )}
      <p style={{ margin: 0, textAlign: "center", fontFamily: SANS, fontSize: 12.5, lineHeight: 1.6, color: INK.ink45, wordBreak: "keep-all" }}>
        %는 일주랑 오행으로 계산한 재미용 숫자예요. 1:1 케미 링크랑 같은 계산이에요.
        {r.pairs.some(p => p.kundali) && <><br />36점은 인도 쿤달리(아쉬타 쿠타) 방식이에요. 태어난 순간 달이 있던 자리로 8가지를 봐요. 원래 결혼 궁합이라 친구 사이엔 재미로 보면 돼요.</>}
        {r.pairs.some(p => p.kundali?.unsure) && <><br />&quot;약&quot;이 붙은 건 시각을 몰라서 정오로 계산한 점수예요. 달은 하루에 한 칸쯤 움직여서, 태어난 시각에 따라 점수가 바뀔 수 있어요. 시각을 넣고 들어오면 더 정확해요.</>}
        {r.pairs.some(p => !p.kundali) && <><br />36점이 없는 짝은 인도식 계산이 생기기 전에 들어온 사람이 있어서예요. 다시 들어오면 나와요.</>}
      </p>
    </div>
  );
}

export function SajuGroupPage({ group, example }: { group: GroupView | null; isNew?: boolean;
  /** 방 만들기 화면에서 보여 줄 예시 방 (지어낸 4명) */
  example?: GroupMember[] }) {
  const router = useRouter();
  const [showExample, setShowExample] = useState(false);
  /** 방금 뺀 자리 — 새로고침 응답이 한 박자 늦게 와도 바로 안 보이게 */
  const [gone, setGone] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [mine, setMine] = useState<Mine>({});
  const [adding, setAdding] = useState(false);
  useEffect(() => { setMine(readMine()); }, []);

  async function create(f: Form, title: string) {
    const person = toPerson(f);
    if (!person) return;
    setBusy(true); setErr(null);
    try {
      const res = await fetch("/api/saju/group", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: title.trim() || undefined, name: f.name.trim(), person }) });
      const data = await res.json() as GroupCreateResponse & { error?: string };
      if (!res.ok) { setErr(data.error ?? "다시 해 주세요."); return; }
      saveMine(data.token, { memberId: data.memberId, memberKey: data.memberKey });
      track("saju_group_create", {});
      router.push(data.path);
    } catch { setErr("네트워크가 끊겼어요. 다시 해 주세요."); }
    finally { setBusy(false); }
  }

  // ── 방 만들기 ──
  if (!group) {
    return (
      <Shell>
        <Head title="단톡방 궁합" sub={`${GROUP_MIN}명부터 ${GROUP_MAX}명까지. 제일 잘 맞는 둘, 인도식 36점 궁합, 지뢰 조합, 오늘 술값 낼 사람, 각자 동물 유형이 나와요.`} />
        <MemberForm withTitle button="방 만들기" busy={busy} err={err} onSubmit={create} />
        {example && example.length >= GROUP_MIN && (
          <>
            <button onClick={() => { setShowExample(!showExample); if (!showExample) track("saju_group_example", {}); }}
              style={{ display: "block", margin: "14px auto 0", padding: "8px 0", border: "none", background: "none", cursor: "pointer", fontFamily: SANS, fontSize: 14, color: INK.ink70, textDecoration: "underline" }}>
              {showExample ? "예시 접기" : "결과가 어떻게 나오는지 예시 보기"}
            </button>
            {showExample && (
              <div style={{ marginTop: 8 }}>
                <p style={{ margin: "0 0 10px", textAlign: "center", fontFamily: SANS, fontSize: 13, color: INK.ink45 }}>
                  지어낸 4명으로 만든 예시예요: {example.map(m => m.name).join(", ")}
                </p>
                <Results ms={example} />
              </div>
            )}
          </>
        )}
      </Shell>
    );
  }

  const token = group.token;
  group = { ...group, members: group.members.filter(m => !gone.has(m.id)) };
  const me = mine[token];
  const isMember = !!me?.memberId && group.members.some(m => m.id === me.memberId);
  const addedIds = new Set((me?.added ?? []).map(a => a.memberId));
  const full = group.members.length >= GROUP_MAX;
  const title = groupTitle(group.title);
  const shareText = `${title} 케미 보러 와. 생일만 넣으면 사주 궁합이랑 인도식 36점 궁합이 같이 나와`;

  async function join(f: Form) {
    const person = toPerson(f);
    if (!person) return;
    setBusy(true); setErr(null);
    try {
      const res = await fetch(`/api/saju/group/${token}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: f.name.trim(), person }) });
      const data = await res.json() as GroupJoinResponse & { error?: string };
      if (!res.ok) { setErr(data.error ?? "다시 해 주세요."); return; }
      saveMine(token, { memberId: data.memberId, memberKey: data.memberKey });
      setMine(readMine());
      track("saju_group_join", { n: group!.members.length + 1 });
      router.refresh();
    } catch { setErr("네트워크가 끊겼어요. 다시 해 주세요."); }
    finally { setBusy(false); }
  }

  /** 단톡방에 생일을 안 넣는 친구 몫을 대신 넣는다 — 열쇠는 내 브라우저에 둬서 나중에 뺄 수 있게 */
  async function addFriend(f: Form) {
    const person = toPerson(f);
    if (!person) return;
    setBusy(true); setErr(null);
    try {
      const res = await fetch(`/api/saju/group/${token}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: f.name.trim(), person }) });
      const data = await res.json() as GroupJoinResponse & { error?: string };
      if (!res.ok) { setErr(data.error ?? "다시 해 주세요."); return; }
      updateMine(token, (cur) => ({ ...cur, added: [...(cur.added ?? []), { memberId: data.memberId, memberKey: data.memberKey }] }));
      setMine(readMine());
      track("saju_group_join", { n: group!.members.length + 1, by: "friend" });
      setAdding(false);
      router.refresh();
    } catch { setErr("네트워크가 끊겼어요. 다시 해 주세요."); }
    finally { setBusy(false); }
  }

  async function remove(seat: Seat, mineSeat: boolean, who: string) {
    if (!confirm(mineSeat ? "이 방에서 내 자리를 뺄까요?" : `${who} 자리를 뺄까요?`)) return;
    const res = await fetch(`/api/saju/group/${token}`, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify(seat) });
    if (res.ok) {
      const done = await res.json().catch(() => ({})) as { closed?: boolean };
      setGone(prev => new Set(prev).add(seat.memberId));
      if (mineSeat) saveMine(token, null);
      else updateMine(token, (cur) => ({ ...cur, added: (cur.added ?? []).filter(a => a.memberId !== seat.memberId) }));
      setMine(readMine());
      // 마지막 사람이 나가면 방이 지워진다 — 새 방 만들기로
      if (done.closed) router.replace("/saju/group"); else router.refresh();
    }
  }

  return (
    <Shell>
      <Head title={`${title} 케미`} sub={`${group.members.length}/${GROUP_MAX}명 들어왔어요`} />

      {group.expired ? (
        <p style={{ ...card, margin: 0, fontFamily: SANS, fontSize: 15, color: INK.ink70, textAlign: "center" }}>끝난 방이에요. 새로 만들어서 다시 던져 보세요.</p>
      ) : null}

      <div style={{ ...card, display: "flex", flexWrap: "wrap", gap: 12, marginBottom: 12 }}>
        <div style={{ width: "100%", fontFamily: SANS, fontSize: 13, fontWeight: 700, color: INK.ink70 }}>들어온 사람 · 동물 유형</div>
        {group.members.map(m => (
          <div key={m.id} style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 76 }}>
            <Face m={m} size={48} />
            <span style={{ marginTop: 6, fontFamily: SANS, fontSize: 13, fontWeight: 600, color: INK.ink, maxWidth: 64, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.name}</span>
            <span style={{ fontFamily: SANS, fontSize: 11, color: INK.ink45, whiteSpace: "nowrap", maxWidth: 76, overflow: "hidden", textOverflow: "ellipsis" }}>{isMember && m.id === me!.memberId ? `나 · ${iljuCard(m.stem, m.branch).nickname}` : iljuCard(m.stem, m.branch).nickname}</span>
            {addedIds.has(m.id) && (
              <button onClick={() => remove(me!.added!.find(a => a.memberId === m.id)!, false, m.name)} style={{ marginTop: 2, padding: "2px 4px", border: "none", background: "none", cursor: "pointer", fontFamily: SANS, fontSize: 11, color: INK.ink45, textDecoration: "underline" }}>빼기</button>
            )}
          </div>
        ))}
      </div>

      {!isMember && !full && !group.expired && (
        <div style={{ marginBottom: 12 }}>
          <MemberForm button="나도 들어가기" busy={busy} err={err} onSubmit={(f) => join(f)} />
        </div>
      )}

      {isMember && !full && !group.expired && (
        adding
          ? <div style={{ marginBottom: 12 }}><MemberForm friend button="친구 넣기" busy={busy} err={err} onSubmit={(f) => addFriend(f)} /></div>
          : <button onClick={() => setAdding(true)} style={{ display: "block", width: "100%", margin: "0 0 12px", padding: "12px 0", borderRadius: 12, border: `1px dashed ${INK.cardLine}`, background: "none", cursor: "pointer", fontFamily: SANS, fontSize: 14, color: INK.ink70 }}>
              친구 생일 대신 넣기
            </button>
      )}

      {group.members.length < GROUP_MIN
        ? <p style={{ margin: "0 0 12px", textAlign: "center", fontFamily: SANS, fontSize: 15, color: INK.ink70 }}>{GROUP_MIN}명부터 결과가 나와요. {GROUP_MIN - group.members.length}명 더 들어오면 돼요.</p>
        : <div style={{ marginBottom: 12 }}><Results ms={group.members} /></div>}

      <div style={{ ...card, marginTop: 4 }}>
        <p style={{ margin: "0 0 12px", fontFamily: SANS, fontSize: 15, fontWeight: 700, color: INK.ink }}>단톡방에 링크 던지기</p>
        <InviteShareActions path={`/saju/group/${token}`} hookLine={shareText} text={shareText} title={`${title} 케미`} place="group" event="saju_group_share" />
      </div>

      {isMember && (
        <button onClick={() => remove({ memberId: me!.memberId!, memberKey: me!.memberKey! }, true, "")} style={{ display: "block", margin: "16px auto 0", padding: "6px 0", border: "none", background: "none", cursor: "pointer", fontFamily: SANS, fontSize: 13, color: INK.ink45, textDecoration: "underline" }}>
          내 자리 빼기
        </button>
      )}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main style={{ minHeight: "100dvh", background: INK.bg, color: INK.ink, fontFamily: SERIF, paddingTop: 56, paddingBottom: 48 }}>
      <div style={{ maxWidth: 480, margin: "0 auto", padding: "0 16px" }}>{children}</div>
    </main>
  );
}

function Head({ title, sub }: { title: string; sub: string }) {
  return (
    <div style={{ textAlign: "center", padding: "24px 0 16px" }}>
      <h1 style={{ margin: 0, fontSize: 26, fontWeight: 600, lineHeight: 1.4, wordBreak: "keep-all" }}>{title}</h1>
      <p style={{ margin: "6px 0 0", fontFamily: SANS, fontSize: 14, color: INK.ink70, wordBreak: "keep-all" }}>{sub}</p>
    </div>
  );
}
