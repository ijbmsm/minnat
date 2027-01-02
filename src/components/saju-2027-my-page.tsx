"use client";

/**
 * 산 새해 운세 한 권 (2027-01-02) — 결제하고 돌아오는 곳이자 나중에 다시 여는 곳. 주소만 있으면 어디서든 열린다 (lib/saju/my-report.ts).
 * 상태는 서버가 정하고 이 화면은 그대로 그린다. 막힌 상태마다 누를 것이 하나 있다.
 */
import { useEffect, useRef, useState } from "react";
import { HANJI, HANJI_TYPE, HanjiNote, HanjiWaiting, hanjiButton } from "./saju-hanji";
import { HanjiCtx } from "./saju-hanji-panel";
import { Report2027Book, Report2027Frame, Report2027Together } from "./saju-2027-report";
import { call } from "@/lib/saju/call";
import { myHref, type MyOwner } from "@/lib/saju/my-report";
import type { MyReply } from "@/lib/saju/my-report-server";
import { forgetOrder, listOrders, markPaid } from "@/lib/saju/my-orders";
import { viewHref } from "@/lib/saju/viewing";
import { loginHref } from "@/lib/login";
import { useConfirm } from "./saju-confirm";
import { track } from "@/lib/analytics";

const API = "/api/saju/2027-report/my";
const EVERY_MS = 4000;
/** 문자로 폰에서 결제하는 동안 기다리는 시간 */
const PENDING_TRIES = 150;
/** 글은 보통 1~2분 — 다시 쓰는 것까지 넉넉히 */
const WRITING_TRIES = 90;
const HELP = "help@drinkplace.kr";

type View = MyReply["state"] | "loading" | "offline" | "late" | "slow";

const STOP: Partial<Record<View, { title: string; desc: string; button: string; to: "buy" | "again" | "login" | "mail" }>> = {
  canceled: { title: "결제가 끝나지 않았어요", desc: "돈은 나가지 않았어요.", button: "새해 운세로 돌아가기", to: "buy" },
  refunded: { title: "환불된 풀이예요", desc: "다시 보려면 새로 결제해 주세요.", button: "새해 운세로 돌아가기", to: "buy" },
  late: { title: "아직 결제가 확인되지 않았어요", desc: `결제했다면 다시 확인해 주세요. 돈이 나갔는데 열리지 않으면 ${HELP} 로 알려 주세요.`, button: "다시 확인", to: "again" },
  slow: { title: "풀이를 쓰는 데 오래 걸리고 있어요", desc: "결제는 확인됐어요. 이 화면을 닫아도 계속 쓰고, 나중에 다시 오면 열려 있어요.", button: "다시 확인", to: "again" },
  failed: { title: "풀이를 쓰지 못했어요", desc: `결제는 확인됐어요. 아래 버튼을 누르면 풀이 주소가 적힌 메일이 열려요. ${HELP} 로 보내 주시면 풀이를 보내 드리거나 전액 돌려드려요.`, button: "메일 보내기", to: "mail" },
  offline: { title: "연결이 끊겼어요", desc: "인터넷 연결을 확인하고 다시 눌러 주세요. 산 풀이는 그대로 있어요.", button: "다시 열기", to: "again" },
  login: { title: "저장한 카카오 계정으로 로그인해 주세요", desc: "로그인하면 풀이가 바로 열려요.", button: "카카오로 로그인", to: "login" },
  missing: { title: "풀이를 찾지 못했어요", desc: `주소가 잘렸을 수 있어요. 받은 링크를 처음부터 끝까지 복사해 열어 주세요. 결제했는데 열리지 않으면 ${HELP} 로 알려 주세요.`, button: "새해 운세로 가기", to: "buy" },
};

export function Saju2027MyPage({ k, wantsSave, loggedIn }: { k: string; wantsSave: boolean; loggedIn: boolean }) {
  const [view, setView] = useState<View>("loading");
  const [book, setBook] = useState<MyReply | null>(null);
  const [round, setRound] = useState(0);
  const saveOnce = useRef(wantsSave && loggedIn);

  useEffect(() => {
    let alive = true;
    void (async () => {
      let waits = 0, cut = 0, was: View = "loading";
      while (alive) {
        const r = await call<MyReply>(API, { body: { k, ...(saveOnce.current ? { save: true } : {}) } });
        if (!alive) return;
        if (!r.ok) {
          // 잠깐 끊긴 것은 기다린다 — 결제 앱에서 막 돌아온 폰은 첫 요청이 자주 끊긴다
          if (++cut >= 4) { setView("offline"); return; }
          await new Promise(res => setTimeout(res, EVERY_MS));
          continue;
        }
        cut = 0;
        const s = r.data.state;
        if (s === "writing" || s === "ready") {
          if (markPaid(k)) track("saju_pay_success", { product: "report2027", reading: "page", via: "payapp", logged_in: loggedIn });
          // 저장하러 다녀온 표시는 주소에서 뗀다 — 이 주소를 그대로 보내도 받은 사람 계정에 저장되지 않게
          if (wantsSave) window.history.replaceState(window.history.state, "", myHref(k));
        }
        if (s === "ready") { saveOnce.current = false; setBook(r.data); setView("ready"); return; }
        if (s === "refunded" || s === "canceled") forgetOrder(k);
        if (s !== "pending" && s !== "writing") { setView(s); return; }
        if (s !== was) { was = s; waits = 0; }
        setView(s);
        if (++waits > (s === "pending" ? PENDING_TRIES : WRITING_TRIES)) { setView(s === "pending" ? "late" : "slow"); return; }
        await new Promise(res => setTimeout(res, EVERY_MS));
      }
    })();
    return () => { alive = false; };
  }, [k, round, loggedIn, wantsSave]);

  const go = (to: "buy" | "again" | "login" | "mail") => {
    if (to === "again") { setView("loading"); setRound(n => n + 1); return; }
    window.location.assign(to === "buy" ? viewHref("report2027") : to === "login" ? loginHref(myHref(k)) : `mailto:${HELP}?subject=${encodeURIComponent("새해 운세가 열리지 않아요")}&body=${encodeURIComponent(`풀이 주소: ${window.location.origin}${myHref(k)}`)}`);
  };

  if (view === "ready" && book?.data && book.text) {
    return (
      <HanjiCtx.Provider value={true}>
        <Report2027Book data={book.data} text={book.text} chart={book.chart}
          lead={<Keep k={k} owner={book.owner ?? "none"} loggedIn={loggedIn} asked={wantsSave} onSaved={o => setBook({ ...book, owner: o })} />}
          tail={<Report2027Together onPick={to => track("saju_report_together_click", { to })} />} />
      </HanjiCtx.Provider>
    );
  }

  const stop = STOP[view];
  return (
    <HanjiCtx.Provider value={true}>
      <Report2027Frame>
        <div style={{ maxWidth: 480, margin: "0 auto" }}>
          {view === "writing" ? (
            <div role="status">
              <HanjiWaiting title="결제가 확인됐어요" lines={["내 사주를 하나씩 읽고 있어요", "열두 달의 일·돈·연애 점수를 보고 있어요", "달마다 할 것을 적고 있어요"]}>
                <HanjiNote style={{ marginTop: 14 }}>1~2분쯤 걸려요. 나가려면 링크를 복사해 두세요. 나중에 열면 풀이가 나와요.</HanjiNote>
                <div style={{ marginTop: 16 }}><CopyLink k={k} /></div>
              </HanjiWaiting>
            </div>
          ) : stop ? (
            <div role="alert">
              <p style={{ ...HANJI_TYPE.title, margin: 0 }}>{stop.title}</p>
              <p style={{ ...HANJI_TYPE.body, margin: "12px 0 0" }}>{stop.desc}</p>
              <button type="button" onClick={() => go(stop.to)} style={{ ...hanjiButton(true), width: "100%", marginTop: 22 }}>{stop.button}</button>
            </div>
          ) : (
            <div role="status">
              <p style={{ ...HANJI_TYPE.title, margin: 0 }}>{view === "pending" ? "결제를 확인하고 있어요" : "풀이를 여는 중이에요"}</p>
              {view === "pending" && <>
                <p style={{ ...HANJI_TYPE.body, margin: "12px 0 0" }}>결제했다면 잠시만 기다려 주세요. 풀이가 이 화면에서 열려요.</p>
                {/* 문자로 결제 링크를 받는 것은 PC 결제 창뿐이다 */}
                <p className="max-lg:hidden" style={{ ...HANJI_TYPE.body, margin: "4px 0 0" }}>휴대폰 번호를 넣었다면 문자로 온 링크에서 결제해 주세요.</p>
                <button type="button" onClick={() => go("buy")} style={{ ...HANJI_TYPE.sub, minHeight: 44, marginTop: 18, padding: 0, border: "none", background: "transparent", cursor: "pointer", textDecoration: "underline", textUnderlineOffset: 3 }}>결제를 못 했다면 돌아가서 다시 하기</button>
              </>}
            </div>
          )}
        </div>
      </Report2027Frame>
    </HanjiCtx.Provider>
  );
}

/** 다시 볼 길을 남기는 칸 — 풀이 맨 위. 누르지 않아도 풀이는 그대로 아래에 있다 */
function Keep({ k, owner, loggedIn, asked, onSaved }: { k: string; owner: MyOwner; loggedIn: boolean; /** 저장하러 로그인하고 막 돌아왔다 */ asked: boolean; onSaved: (o: MyOwner) => void }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const line = { ...HANJI_TYPE.sub, margin: "0 0 32px" } as const;

  const save = async () => {
    if (!loggedIn) { window.location.assign(loginHref(myHref(k, true))); return; }
    setBusy(true);
    const r = await call<MyReply>(API, { body: { k, save: true } });
    setBusy(false);
    if (!r.ok) { setMsg("저장하지 못했어요. 다시 눌러 주세요."); return; }
    onSaved(r.data.owner ?? "none");
  };

  if (owner === "mine") {
    return <p role="status" style={line}>내 계정에 저장했어요. <a href="/mypage" style={{ color: HANJI.ink2, textDecoration: "underline", textUnderlineOffset: 3 }}>마이페이지</a>에서 다시 볼 수 있어요.</p>;
  }
  if (owner === "other") return asked ? <p role="status" style={line}>다른 계정에 저장된 풀이예요. 이 링크로는 계속 볼 수 있어요.</p> : null;
  return (
    <section aria-label="다시 보기" style={{ margin: "0 0 44px", padding: "18px 18px 16px", background: HANJI.paperLight }}>
      <p style={{ ...HANJI_TYPE.head, margin: 0 }}>나중에 다시 보려면</p>
      <div style={{ display: "grid", gap: 8, marginTop: 12 }}>
        <button type="button" disabled={busy} onClick={save} style={hanjiButton(true)}>{busy ? "저장하는 중" : loggedIn ? "내 계정에 저장" : "카카오 로그인하고 저장"}</button>
        {msg && <HanjiNote><span role="alert">{msg}</span></HanjiNote>}
        <CopyLink k={k} />
      </div>
    </section>
  );
}

function CopyLink({ k }: { k: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [plain, setPlain] = useState<string | null>(null);
  const copy = async () => {
    const url = `${window.location.origin}${myHref(k)}`;
    try { await navigator.clipboard.writeText(url); setMsg("링크를 복사했어요. 이 링크를 아는 사람은 풀이를 볼 수 있어요."); }
    catch { setPlain(url); setMsg("아래 링크를 길게 눌러 복사해 주세요."); }
  };
  return (
    <div>
      <button type="button" onClick={copy} style={{ ...hanjiButton(false), width: "100%" }}>링크 복사</button>
      {msg && <HanjiNote style={{ marginTop: 8 }}><span role="status">{msg}</span></HanjiNote>}
      {plain && <p style={{ ...HANJI_TYPE.sub, margin: "6px 0 0", userSelect: "all", WebkitUserSelect: "all", overflowWrap: "anywhere" }}>{plain}</p>}
    </div>
  );
}

/** 이 기기에서 산 풀이 — 새해 운세 입력 화면 맨 위. 결제만 하고 돌아오지 않은 주문은 서버에 물어 결제됐을 때만 보인다 */
export function MyOrdersHere() {
  const [list, setList] = useState<{ k: string; label: string }[]>([]);
  const [ask, confirmNode] = useConfirm();
  const remove = async (k: string) => {
    if (!await ask({ title: "이 기기에서 숨길까요?", desc: "산 풀이는 없어지지 않아요. 계정에 저장하지 않았다면 복사해 둔 링크로만 다시 볼 수 있어요.", yes: "숨기기" })) return;
    forgetOrder(k); setList(l => l.filter(o => o.k !== k));
  };
  useEffect(() => {
    let alive = true;
    const all = listOrders();
    setList(all.filter(o => o.paid));
    void (async () => {
      for (const o of all.filter(x => !x.paid).slice(0, 3)) {
        const r = await call<MyReply>(API, { body: { k: o.k } });
        if (!alive) return;
        if (!r.ok) continue;
        if (r.data.state === "writing" || r.data.state === "ready" || r.data.state === "failed") {
          if (markPaid(o.k)) track("saju_pay_success", { product: "report2027", reading: "page", via: "payapp_later" });
          setList(l => [...l, o]);
        } else if (r.data.state !== "pending") forgetOrder(o.k);
      }
    })();
    return () => { alive = false; };
  }, []);
  if (!list.length) return null;
  return (
    <section aria-label="산 새해 운세" style={{ margin: "0 0 30px", padding: "16px 18px", background: HANJI.paperLight }}>
      <p style={{ ...HANJI_TYPE.head, margin: 0 }}>이미 산 새해 운세</p>
      {list.map(o => (
        <div key={o.k} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginTop: 10 }}>
          <span style={{ ...HANJI_TYPE.desc }}>{o.label}</span>
          <span style={{ display: "flex", alignItems: "center", gap: 6, flex: "none" }}>
            <button type="button" onClick={() => void remove(o.k)} aria-label={`${o.label} 이 기기에서 숨기기`} style={{ ...HANJI_TYPE.sub, minWidth: 44, minHeight: 44, border: "none", background: "transparent", cursor: "pointer" }}>숨기기</button>
            <a href={myHref(o.k)} style={{ ...hanjiButton(false), minHeight: 44, display: "inline-flex", alignItems: "center", textDecoration: "none" }}>보기</a>
          </span>
        </div>
      ))}
      {confirmNode}
    </section>
  );
}
