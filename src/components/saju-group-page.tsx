"use client";

/**
 * 단톡방 궁합 — 방 만들기, 방 주소로 들어온 화면, 결과.
 * 화면은 한지 디자인 (2026-12-24, docs/saju-hanji-spec.md): 먹색 머리 → 입력 → 계산 편들(표식 + 이름 → 한 줄 → 그림 → 설명).
 * 테두리 칸은 "제일 잘 맞는 둘" 하나뿐이다. 계산은 lib/saju/group.ts 그대로.
 */
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { track } from "@/lib/analytics";
import { BirthDateInput } from "./saju-birth-input";
import { GoldButton } from "./saju-compat-ui";
import { InviteShareActions } from "./saju-invite-share";
import { HanjiCtx } from "./saju-hanji-panel";
import { SijinChart, sijinIndex } from "./saju-sijin";
import {
  HANJI, HANJI_FRAME, HANJI_TYPE, SUMUK,
  HanjiChapter, HanjiDivider, HanjiMeter, HanjiNote, HanjiPage, HanjiPrice, HanjiTable,
  hanjiButton, hanjiField, hanjiFieldLabel, hanjiFold, tintedAnimal,
} from "./saju-hanji";
import { iljuCard } from "@/lib/saju/ilju";
import { GROUP_ME_KEY, GROUP_MAX, GROUP_MIN, groupResult, groupTitle, type GroupMember, type GroupPair } from "@/lib/saju/group";
import type { GroupView } from "@/lib/saju/group-server";
import { drinkRoleTitle } from "@/lib/saju/situations";
import { CaptureMark } from "./saju-capture-mark";
import type { GroupCreateResponse } from "@/app/api/saju/group/route";
import type { GroupJoinResponse } from "@/app/api/saju/group/[token]/route";
import { kundaliLine } from "@/lib/saju/kundali";

const Y = HANJI_TYPE;
/** 생일 칸 — BirthDateInput 이 틀렸을 때 border 를 통째로 바꾸므로, 아래 먹선은 테두리 대신 안쪽 그림자로 긋는다 (React 경고 방지) */
function birthField(): React.CSSProperties {
  const { borderBottom: _line, ...rest } = hanjiField();
  void _line;
  return { ...rest, boxShadow: `inset 0 -1px 0 ${HANJI.ruleStrong}` };
}
/** 틀린 입력 — 생일 칸(BirthDateInput)과 같은 색 */
const ERR = "var(--sj-el-fire)";

/** 내가 들어간 방들 — 방 토큰 → 내 자리 id·열쇠. added 는 예전 "친구 대신 넣기"로 넣은 자리 (지금은 빼기만 된다) */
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

/** hour "" = 모름. minute 는 시진 칸의 가운데 시각 (자시 밤은 23:45 라야 그 칸에 든다) */
interface Form { name: string; year: string; month: string; day: string; hour: string; minute: string }
const EMPTY: Form = { name: "", year: "", month: "", day: "", hour: "", minute: "" };

function toPerson(f: Form) {
  const y = parseInt(f.year, 10), m = parseInt(f.month, 10), d = parseInt(f.day, 10);
  if (!y || !m || !d) return null;
  // 친구 궁합은 성별을 안 본다 — 계산용 기본값. 시각은 인도식 36점(달자리)에만 크게 쓰이고, 몰라도 된다
  const hour = f.hour === "" ? null : parseInt(f.hour, 10);
  return { year: y, month: m, day: d, hour, minute: hour === null ? 0 : parseInt(f.minute, 10) || 0, sex: "male" as const, longitudeE: 127.0, dayBoundaryRule: "midnight" as const };
}

/** 편 하나 — 위에 붓 자국, 안은 여백으로만 */
function Part({ first = false, children }: { first?: boolean; children: React.ReactNode }) {
  return (
    <section style={{ paddingBottom: HANJI.sectionPad, minWidth: 0 }}>
      {!first && <HanjiDivider />}
      {children}
    </section>
  );
}

/** 캡처에 남는 출처 — 편 머리 오른쪽 끝 */
function Mark() {
  return <CaptureMark style={{ marginLeft: "auto" }} />;
}

/** 각자 자기 이름·생일만 넣는다. 남의 생일을 대신 넣는 흐름은 두지 않는다 (2026-12-21) */
function MemberForm({ withTitle, heading, button, busy, err, onSubmit }: {
  withTitle?: boolean; heading: string; button: string; busy: boolean; err: string | null;
  onSubmit: (f: Form, title: string) => void;
}) {
  const [f, setF] = useState<Form>(EMPTY);
  const [title, setTitle] = useState("");
  const [tried, setTried] = useState(false);
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(GROUP_ME_KEY);
      if (!raw) return;
      const b = JSON.parse(raw) as { year: number; month: number; day: number; name?: string };
      setF({ name: (b.name ?? "").slice(0, 10), year: String(b.year), month: String(b.month), day: String(b.day), hour: "", minute: "" });
    } catch { /* ignore */ }
  }, []);
  const ready = f.name.trim() !== "" && !!toPerson(f);
  const gap = { ...hanjiFieldLabel(), margin: "22px 0 6px" };
  return (
    <div>
      <h2 style={{ ...Y.head, margin: 0, display: "flex", alignItems: "center", gap: 8 }}>{heading}<HanjiPrice price={null} /></h2>
      <HanjiNote style={{ marginTop: 6 }}>
        {withTitle
          ? "방을 만들면 주소가 생겨요. 그 주소를 단톡방에 올리면 각자 들어와요."
          : "이름과 생일을 넣으면 이 방 사람들과의 궁합이 바로 나와요."}
      </HanjiNote>
      {withTitle && (
        <>
          <label htmlFor="g-title" style={gap}>방 이름 <span style={{ fontWeight: 400, color: HANJI.ink3 }}>· 선택</span></label>
          <input id="g-title" value={title} maxLength={10} placeholder="예) 고딩 동기들" onChange={e => setTitle(e.target.value)} style={hanjiField()} />
        </>
      )}
      <label htmlFor="g-name" style={gap}>내 이름</label>
      <input id="g-name" value={f.name} maxLength={10} placeholder="단톡방에서 부르는 이름" onChange={e => setF({ ...f, name: e.target.value })} style={hanjiField()} />
      <label htmlFor="g-birth" style={gap}>내 생일 8자리</label>
      <BirthDateInput id="g-birth" year={f.year} month={f.month} day={f.day} minYear={1900} forceShowError={tried}
        inputStyle={birthField()} onChange={p => setF(prev => ({ ...prev, ...p }))} />
      <p id="g-hour-label" style={{ ...gap, marginBottom: 8 }}>
        태어난 시간 <span style={{ fontWeight: 400, color: HANJI.ink3 }}>· 해당하는 때를 눌러 고르세요</span>
      </p>
      <SijinChart picked={sijinIndex(f.hour, f.minute)} unknown={f.hour === ""} labelledBy="g-hour-label" unknownNote="시간 없이 보기"
        onPick={(h, m) => setF(prev => ({ ...prev, hour: h, minute: m }))} onUnknown={() => setF(prev => ({ ...prev, hour: "", minute: "" }))} />
      <HanjiNote style={{ marginTop: 8 }}>시간을 넣으면 인도식 36점이 더 정확해요. 몰라도 결과는 나와요.</HanjiNote>
      <div style={{ marginTop: 22 }}>
        <GoldButton disabled={busy} onClick={() => { setTried(true); if (ready) { onSubmit(f, title); } }}>{busy ? "잠깐만요…" : button}</GoldButton>
      </div>
      {tried && !f.name.trim() && <p role="alert" style={{ ...Y.desc, margin: "10px 0 0", color: ERR }}>이름을 적어 주세요.</p>}
      {err && <p role="alert" style={{ ...Y.desc, margin: "10px 0 0", color: ERR }}>{err}</p>}
      <HanjiNote style={{ marginTop: 12 }}>
        로그인 없이 볼 수 있어요. 각자 자기 생일만 넣어요. 생일은 계산에만 쓰고 저장하지 않아요.
      </HanjiNote>
    </div>
  );
}

/** 일주 동물 — 일간 오행 색으로 물들인 수묵 그림 */
function Animal({ m, size }: { m: GroupMember; size: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={tintedAnimal(m.stem, m.branch)} alt="" width={size} height={size} loading="lazy" style={{ display: "block", width: size, height: size, flex: "none" }} />
  );
}

/** 동물 그림 아래 이름과 일주 별명 */
function Figure({ m, size = 92 }: { m: GroupMember; size?: number }) {
  return (
    <div style={{ width: size, minWidth: 0, textAlign: "center" }}>
      <Animal m={m} size={size} />
      <div style={{ ...Y.desc, fontWeight: 700, color: HANJI.ink, marginTop: 4, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.name}</div>
      <div style={{ ...Y.tail, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{iljuCard(m.stem, m.branch).nickname}</div>
    </div>
  );
}

/** 36점 표시 — 달자리가 확실하지 않으면 "약" */
function k36(p: GroupPair): string | null {
  if (!p.kundali) return null;
  return `${p.kundali.unsure ? "약 " : ""}${p.kundali.total}점`;
}

/** 두 사람 한 짝 — 표식 + 이름 → 두 사람 → 그림과 % → 한 줄 → 인도식 */
function PairBlock({ mark, title, pair, ms, extra }: { mark: string; title: string; pair: GroupPair; ms: GroupMember[]; extra?: React.ReactNode }) {
  const a = ms[pair.a], b = ms[pair.b];
  const k = k36(pair);
  return (
    <>
      <div style={{ display: "flex", alignItems: "center" }}>
        <HanjiChapter mark={mark} title={title} />
        <Mark />
      </div>
      <h3 style={{ ...Y.title, margin: "18px 0 0", overflowWrap: "anywhere" }}>{a.name} · {b.name}</h3>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", alignItems: "end", gap: 12, marginTop: 20 }}>
        <div style={{ display: "flex", gap: 8, minWidth: 0 }}>
          <Figure m={a} /><Figure m={b} />
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ ...Y.tail }}>사주 궁합</div>
          <div style={{ fontFamily: HANJI.serif, fontSize: 46, fontWeight: 700, lineHeight: 1.1, color: HANJI.ink, fontVariantNumeric: "tabular-nums" }}>
            {pair.pct}<span style={{ fontSize: 22 }}>%</span>
          </div>
        </div>
      </div>
      <div style={{ marginTop: 14 }}><HanjiMeter value={pair.pct} /></div>
      <p style={{ ...Y.body, margin: "22px 0 0", color: HANJI.ink }}>{pair.line}</p>
      {k && (
        <p style={{ ...Y.desc, margin: "10px 0 0" }}>
          인도식 궁합 <b style={{ color: HANJI.ink, fontVariantNumeric: "tabular-nums" }}>{k}</b> <span style={{ color: HANJI.ink3 }}>/ 36</span>
        </p>
      )}
      {extra}
    </>
  );
}

/** 제일 잘 맞는 둘 칸 안의 한 줄 — 인도식 1등이 같으면 같다고, 다르면 누군지 */
function IndiaBest({ r, ms }: { r: NonNullable<ReturnType<typeof groupResult>>; ms: GroupMember[] }) {
  const kb = r.kundaliBest;
  if (!kb?.kundali) return null;
  const same = kb.a === r.best.a && kb.b === r.best.b;
  return (
    <p style={{ ...Y.desc, margin: "6px 0 0" }}>
      {same
        ? "인도식으로 따져도 이 둘이 1등이에요. "
        : <>인도식 1등은 <b style={{ color: HANJI.ink }}>{ms[kb.a].name} · {ms[kb.b].name}</b> ({k36(kb)}). </>}
      {kundaliLine(kb.kundali.total)}
    </p>
  );
}

function Results({ ms }: { ms: GroupMember[] }) {
  const r = useMemo(() => groupResult(ms), [ms]);
  const [all, setAll] = useState(false);
  if (!r) return null;
  const payer = ms[r.payer.idx];
  const cols = "minmax(0, 1fr) 76px 56px";
  return (
    <>
      {/* 이 화면에서 하나뿐인 테두리 칸 */}
      <Part>
        <div style={HANJI_FRAME}>
          <PairBlock mark="相生" title="제일 잘 맞는 둘" pair={r.best} ms={ms} extra={<IndiaBest r={r} ms={ms} />} />
        </div>
      </Part>

      <Part>
        <PairBlock mark={r.landmine ? "相沖" : "相違"} title={r.landmine ? "지뢰 조합" : "제일 덜 맞는 둘"} pair={r.worst} ms={ms} />
      </Part>

      <Part>
        <HanjiChapter mark="酒價" title="오늘 술값" />
        <div style={{ display: "grid", gridTemplateColumns: "auto minmax(0, 1fr)", alignItems: "center", gap: 16, marginTop: 18 }}>
          <Animal m={payer} size={92} />
          <div style={{ minWidth: 0 }}>
            <h3 style={{ ...Y.title, margin: 0, overflowWrap: "anywhere" }}>{payer.name}</h3>
            <p style={{ ...Y.desc, margin: "8px 0 0" }}>{r.payer.why}</p>
          </div>
        </div>
      </Part>

      <Part>
        <div style={{ display: "flex", alignItems: "center" }}>
          <HanjiChapter mark="酒席" title="동물 유형 · 술자리 역할" />
          <Mark />
        </div>
        <div style={{ marginTop: 14 }}>
          {ms.map((m) => {
            const t = drinkRoleTitle(m);
            return (
              <div key={m.id} style={{ display: "grid", gridTemplateColumns: "auto minmax(0, 1fr)", alignItems: "center", gap: 14, padding: "10px 0" }}>
                <Animal m={m} size={60} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", columnGap: 8 }}>
                    <span style={{ ...Y.strong, fontWeight: 700 }}>{m.name}</span>
                    <span style={Y.tail}>{t.nickname}</span>
                    <span style={{ ...Y.desc, marginLeft: "auto", fontWeight: 700, color: HANJI.ink }}>{t.label}</span>
                  </div>
                  <div style={{ ...Y.desc, marginTop: 2 }}>{t.line}</div>
                </div>
              </div>
            );
          })}
        </div>
      </Part>

      <Part>
        <HanjiChapter mark="總覽" title="모든 짝 점수" />
        <button type="button" aria-expanded={all} onClick={() => setAll(!all)} style={{ ...hanjiFold(), marginTop: 8 }}>
          {all ? "접기 ▴" : `짝 ${r.pairs.length}개 전부 보기 ▾`}
        </button>
        {all && (
          <HanjiTable style={{ marginTop: 6 }}>
            <div style={{ ...Y.tail, display: "grid", gridTemplateColumns: cols, padding: "8px 0", textAlign: "right" }}>
              <span style={{ textAlign: "left" }}>짝</span><span>인도식 36점</span><span>사주</span>
            </div>
            {r.pairs.map((p, i) => (
              <div key={i} style={{ display: "grid", gridTemplateColumns: cols, alignItems: "baseline", padding: "11px 0", borderTop: `1px solid ${HANJI.rule}`, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                <span style={{ ...Y.desc, color: HANJI.ink, textAlign: "left", overflowWrap: "anywhere" }}>{ms[p.a].name} · {ms[p.b].name}</span>
                <span style={Y.sub}>{k36(p) ?? ""}</span>
                <span style={{ ...Y.strong, fontWeight: 700 }}>{p.pct}%</span>
              </div>
            ))}
          </HanjiTable>
        )}
        <div style={{ marginTop: 18, display: "grid", gap: 8 }}>
          <HanjiNote>
            %는 태어난 날의 기둥(일주)과 나무·불·흙·쇠·물 다섯 기운(오행)이 얼마나 잘 맞는지로 낸 재미용 숫자예요. 1:1 케미 링크와 같은 계산이에요.
          </HanjiNote>
          {r.pairs.some(p => p.kundali) && (
            <HanjiNote>
              36점은 인도에서 결혼 궁합 볼 때 쓰는 방식(쿤달리, 아쉬타 쿠타)이에요. 태어난 순간 달이 있던 자리로 여덟 가지를 따져요. 친구 사이엔 재미로 보는 점수예요.
            </HanjiNote>
          )}
          {r.pairs.some(p => p.kundali?.unsure) && (
            <HanjiNote>
              &quot;약&quot;이 붙은 건 시각을 몰라서 정오로 계산한 점수예요. 달은 하루에 한 칸쯤 움직여서, 태어난 시각에 따라 점수가 바뀔 수 있어요. 시각을 넣고 들어오면 더 정확해요.
            </HanjiNote>
          )}
          {r.pairs.some(p => !p.kundali) && (
            <HanjiNote>36점이 없는 짝은 인도식 계산이 생기기 전에 들어온 사람이 있어서예요. 다시 들어오면 나와요.</HanjiNote>
          )}
        </div>
      </Part>
    </>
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
  useEffect(() => { setMine(readMine()); }, []);

  async function create(f: Form, title: string) {
    const person = toPerson(f);
    if (!person) return;
    setBusy(true); setErr(null);
    try {
      const res = await fetch("/api/saju/group", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: title.trim() || undefined, name: f.name.trim(), person }) });
      const data = await res.json() as GroupCreateResponse & { error?: string };
      if (!res.ok) { setErr(data.error ?? "잠깐 문제가 생겼어요. 다시 눌러 주세요."); return; }
      saveMine(data.token, { memberId: data.memberId, memberKey: data.memberKey });
      track("saju_group_create", {});
      router.push(data.path);
    } catch { setErr("인터넷 연결이 잠깐 끊겼어요. 다시 눌러 주세요."); }
    finally { setBusy(false); }
  }

  // ── 방 만들기 ──
  if (!group) {
    return (
      <Shell title="단톡방 궁합" kicker="團體宮合 · 여럿이 보는 궁합"
        sub={`${GROUP_MIN}명부터 ${GROUP_MAX}명까지 들어올 수 있어요. 제일 잘 맞는 둘, 인도식 36점 궁합, 지뢰 조합, 오늘 술값 낼 사람, 각자 동물 유형이 나와요.`}>
        <Part first>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`${SUMUK}/art-tea.webp`} alt="" width={480} height={480} style={{ display: "block", width: 168, height: "auto", margin: "0 auto 10px" }} />
          <MemberForm withTitle heading="방 만들기" button="방 만들기" busy={busy} err={err} onSubmit={create} />
        </Part>
        {example && example.length >= GROUP_MIN && (
          <>
            <Part>
              <HanjiChapter mark="例示" title="결과 예시" />
              <HanjiNote style={{ marginTop: 10 }}>지어낸 4명으로 만든 예시예요: {example.map(m => m.name).join(", ")}</HanjiNote>
              <button type="button" aria-expanded={showExample} onClick={() => { setShowExample(!showExample); if (!showExample) track("saju_group_example", {}); }}
                style={{ ...hanjiButton(false), width: "100%", marginTop: 14, whiteSpace: "normal" }}>
                {showExample ? "예시 접기" : "결과가 어떻게 나오는지 예시 보기"}
              </button>
            </Part>
            {showExample && <Results ms={example} />}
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
      if (!res.ok) { setErr(data.error ?? "잠깐 문제가 생겼어요. 다시 눌러 주세요."); return; }
      saveMine(token, { memberId: data.memberId, memberKey: data.memberKey });
      setMine(readMine());
      track("saju_group_join", { n: group!.members.length + 1 });
      router.refresh();
    } catch { setErr("인터넷 연결이 잠깐 끊겼어요. 다시 눌러 주세요."); }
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

  const n = group.members.length;
  const canJoin = !isMember && !full && !group.expired;
  const textLink = { ...Y.sub, minHeight: 44, padding: 0, border: "none", background: "none", cursor: "pointer", textDecoration: "underline", textUnderlineOffset: 3 } as const;

  return (
    <Shell title={`${title} 케미`} kicker="團體宮合 · 단톡방 궁합" sub={`${n}/${GROUP_MAX}명 들어왔어요`}>
      {group.expired && (
        <Part first>
          <p style={{ ...Y.body, margin: 0, color: HANJI.ink }}>끝난 방이에요. 새로 만들어서 다시 던져 보세요.</p>
          <Link href="/saju/group" style={{ ...hanjiButton(false), display: "inline-flex", alignItems: "center", marginTop: 16, textDecoration: "none" }}>새 방 만들기</Link>
        </Part>
      )}

      <Part first={!group.expired}>
        <HanjiChapter mark="同席" title="들어온 사람 · 동물 유형" />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(78px, 1fr))", gap: "18px 6px", marginTop: 20 }}>
          {group.members.map(m => {
            const nick = iljuCard(m.stem, m.branch).nickname;
            return (
              <div key={m.id} style={{ display: "flex", flexDirection: "column", alignItems: "center", minWidth: 0 }}>
                <Animal m={m} size={72} />
                <span style={{ ...Y.desc, fontWeight: 700, color: HANJI.ink, marginTop: 4, maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.name}</span>
                <span style={{ ...Y.tail, maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{isMember && m.id === me!.memberId ? `나 · ${nick}` : nick}</span>
                {addedIds.has(m.id) && (
                  <button type="button" onClick={() => remove(me!.added!.find(a => a.memberId === m.id)!, false, m.name)} style={{ ...textLink, ...Y.tail, minHeight: 32 }}>빼기</button>
                )}
              </div>
            );
          })}
        </div>
        {n < GROUP_MIN && (
          <p style={{ ...Y.strong, margin: "24px 0 0" }}>{GROUP_MIN}명부터 결과가 나와요. {GROUP_MIN - n}명만 더 들어오면 결과가 열려요.</p>
        )}
        {full && !isMember && !group.expired && (
          <HanjiNote style={{ marginTop: 20 }}>{GROUP_MAX}명이 다 차서 더 들어올 수 없어요. 결과는 그대로 볼 수 있어요.</HanjiNote>
        )}
      </Part>

      {canJoin && (
        <Part>
          <MemberForm heading="나도 들어가기" button="나도 들어가기" busy={busy} err={err} onSubmit={(f) => join(f)} />
        </Part>
      )}

      {n >= GROUP_MIN && <Results ms={group.members} />}

      <Part>
        <HanjiChapter mark="招待" title="단톡방에 링크 던지기" />
        <HanjiNote style={{ margin: "10px 0 16px" }}>이 주소로 들어온 사람은 자기 생일만 넣어요. 한 명 들어올 때마다 결과가 새로 계산돼요.</HanjiNote>
        <InviteShareActions path={`/saju/group/${token}`} hookLine={shareText} text={shareText} title={`${title} 케미`} place="group" event="saju_group_share" quiet={canJoin} />
        {isMember && (
          <div style={{ textAlign: "center", marginTop: 14 }}>
            <button type="button" onClick={() => remove({ memberId: me!.memberId!, memberKey: me!.memberKey! }, true, "")} style={textLink}>내 자리 빼기</button>
          </div>
        )}
      </Part>
    </Shell>
  );
}

/** 바깥 틀 — 먹색 머리 + 한지 기둥(읽는 폭 720). 옛 공용 부품(GoldButton)이 한지 모양으로 그려지게 HanjiCtx 를 켠다 */
function Shell({ title, kicker, sub, children }: { title: string; kicker: string; sub: string; children: React.ReactNode }) {
  return (
    <HanjiCtx.Provider value={true}>
      <HanjiPage title={title} kicker={kicker} sub={sub}>{children}</HanjiPage>
    </HanjiCtx.Provider>
  );
}
