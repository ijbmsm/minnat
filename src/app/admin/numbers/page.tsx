/**
 * 운영자용 주간 숫자 (2026-12-27 사용자: "주간 숫자 — 운영자 보는 화면 만들자").
 * 메일로 보낼 수단이 없어 화면 한 장으로 둔다. 운영자 계정(SAJU_ADMIN_USER_ID)만 열리고, 아니면 없는 주소처럼 보인다.
 * 세는 규칙은 lib/admin/weekly-numbers.ts 한 곳.
 */
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { Nav } from "@/components/nav";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { isAdmin } from "@/lib/saju/credits";
import { PRODUCTS, type ProductId } from "@/lib/saju/paywall/catalog";
import { GOAL_ORDERS, weekStartMs, weeklyNumbers } from "@/lib/admin/weekly-numbers";
import { FUNNEL_EVENTS, FUNNEL_STEPS, sourceFunnels, type FunnelEvent, type FunnelPurchase } from "@/lib/admin/source-funnel";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "주간 숫자", robots: { index: false, follow: false } };

const WEEKS = 8;
const PAGE = 1000;
const MAX_PAGES = 60;
/** 퍼널에 쓰는 이벤트만 읽는다 */
const EVENTS = [...new Set(["page_view", "saju_form_submit", "saju_result_view", "saju_lock_view", "saju_checkout_view", ...FUNNEL_EVENTS])];

async function loadEvents(sinceIso: string): Promise<{ rows: FunnelEvent[]; cut: boolean }> {
  const db = createServiceClient();
  const rows: FunnelEvent[] = [];
  for (let i = 0; i < MAX_PAGES; i++) {
    const { data, error } = await db.from("site_events")
      .select("event, path, visitor_id, source, referrer, country, device, props, created_at")
      .gte("created_at", sinceIso).in("event", EVENTS)
      .order("id", { ascending: true }).range(i * PAGE, i * PAGE + PAGE - 1);
    if (error) throw new Error(error.message);
    rows.push(...((data ?? []) as FunnelEvent[]));
    if (!data || data.length < PAGE) return { rows, cut: false };
  }
  return { rows, cut: true };
}

async function loadPurchases(): Promise<FunnelPurchase[]> {
  const { data, error } = await createServiceClient().from("saju_purchases")
    .select("provider, product, amount, status, paid_at, user_id, visitor_id").eq("status", "paid").limit(5000);
  if (error) throw new Error(error.message);
  return (data ?? []) as FunnelPurchase[];
}

const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;
const productName = (id: string) => (id in PRODUCTS ? PRODUCTS[id as ProductId].name : id);

export default async function NumbersPage() {
  const { data: { user } } = await (await createClient()).auth.getUser();
  if (!user) redirect("/auth/login?next=/admin/numbers");
  if (!isAdmin(user.id)) notFound();

  const now = new Date();
  const since = new Date(weekStartMs(now) - (WEEKS - 1) * 7 * 86_400_000).toISOString();
  const [{ rows, cut }, purchases] = await Promise.all([loadEvents(since), loadPurchases()]);
  const adminIds = (process.env.SAJU_ADMIN_USER_ID ?? "").split(",").map(s => s.trim()).filter(Boolean);
  const r = weeklyNumbers(rows, purchases, now, { weeks: WEEKS, adminIds });
  // 표식을 달고 온 길(광고·게시물)마다의 흐름 — 최근 4주
  const funnels = sourceFunnels(rows, purchases, { sinceMs: weekStartMs(now) - 3 * 7 * 86_400_000 });

  const cols: Array<[string, (w: (typeof r.weeks)[number]) => string]> = [
    ["방문자", w => String(w.visitors)],
    ["사주 방문자", w => String(w.sajuVisitors)],
    ["입력 제출", w => String(w.formSubmit)],
    ["결과 봄", w => String(w.resultView)],
    ["잠금 봄", w => String(w.lockView)],
    ["결제 창", w => String(w.checkoutView)],
    ["결제", w => String(w.paid)],
    ["매출", w => won(w.revenue)],
  ];

  return (
    <>
      <Nav />
      <main className="min-h-dvh pt-14 pb-24">
        <div className="mx-auto max-w-[860px] space-y-10 px-5 pt-8">
          <header>
            <h1 className="text-xl font-medium text-white">주간 숫자</h1>
            <p className="mt-2 text-sm leading-relaxed text-fg-3">
              한국 시간으로 월요일부터 일요일까지를 한 주로 셌어요. 맨 윗줄이 이번 주예요.
              운영자 계정으로 연 0원 주문과 초대 궁합 무료는 결제에서 뺐어요.
            </p>
          </header>

          <section aria-label="사업자등록 기준">
            <p className="text-sm text-fg-3">사업자등록 기준 {GOAL_ORDERS}건까지</p>
            <p className="mt-1 text-3xl font-medium text-white tabular-nums">
              {r.countedForGoal}<span className="text-base text-fg-3"> / {GOAL_ORDERS}건</span>
            </p>
            <p className="mt-2 text-sm leading-relaxed text-fg-3">
              지금까지 결제 {r.totalPaid}건, {won(r.totalRevenue)}이에요.
              {r.operatorPaid > 0 ? ` 그중 운영자 계정으로 낸 ${r.operatorPaid}건은 위 숫자에서 뺐어요.` : ""}
              {" "}지인 결제는 여기서 가르지 못해서 그대로 들어 있어요.
            </p>
          </section>

          <section aria-label="주마다 본 숫자">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-sm tabular-nums">
                <thead>
                  <tr className="border-b border-line text-left text-fg-3">
                    <th className="py-2 pr-3 font-normal">주</th>
                    {cols.map(([h]) => <th key={h} className="px-2 py-2 text-right font-normal">{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {r.weeks.map((w, i) => (
                    <tr key={w.start} className={`border-b border-line ${i === 0 ? "text-white" : "text-fg"}`}>
                      <th scope="row" className="py-2.5 pr-3 text-left font-normal whitespace-nowrap">{w.label}{i === 0 ? " · 이번 주" : ""}</th>
                      {cols.map(([h, f]) => <td key={h} className="px-2 py-2.5 text-right">{f(w)}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-fg-3">
              사람 수는 브라우저마다 한 명으로 세요. 방문자는 사이트 전체, 사주 방문자부터 결제 창까지는 사주 화면만 본 숫자예요.
              내 방문이 섞이지 않게 하려면 쓰는 브라우저에서 주소 끝에 ?notrack=1 을 붙여 한 번 열어 주세요.
              {r.autoVisitors > 0 ? ` 스레드·광고에 링크를 올리면 메타가 확인하려고 여는 자동 접속 ${r.autoVisitors}건은 사람이 아니라서 뺐어요.` : ""}
              {cut ? " 기록이 많아 앞쪽 일부만 읽었어요. 오래된 주의 숫자가 실제보다 적을 수 있어요." : ""}
            </p>
          </section>

          <section aria-label="광고·게시물로 온 사람의 흐름">
            <h2 className="text-sm font-medium text-white">광고·게시물로 온 사람의 흐름 · 최근 4주</h2>
            <p className="mt-2 text-xs leading-relaxed text-fg-3">
              주소에 표식(?from=)을 달고 들어온 사람만 길마다 따로 셌어요. 각 칸은 그 일을 한 번이라도 한 사람 수이고, 앞 단계를 거친 사람만 뒤 단계에 들어가요.
              입력 시작과 보기 누름은 2026년 12월 28일부터 기록해요.
            </p>
            {funnels.length === 0 ? <p className="mt-3 text-sm text-fg-3">아직 표식을 달고 온 사람이 없어요.</p> : (
              <>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[760px] border-collapse text-sm tabular-nums">
                    <thead>
                      <tr className="border-b border-line text-left text-fg-3">
                        <th className="py-2 pr-3 font-normal">들어온 길</th>
                        {FUNNEL_STEPS.map(st => <th key={st.key} className="px-2 py-2 text-right font-normal whitespace-nowrap">{st.label}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {funnels.map(f => (
                        <tr key={f.source} className="border-b border-line text-fg">
                          <th scope="row" className="py-2.5 pr-3 text-left font-normal whitespace-nowrap">{f.source}</th>
                          {f.steps.map((n, i) => (
                            <td key={FUNNEL_STEPS[i].key} className="px-2 py-2.5 text-right">
                              {n}
                              {i > 0 && f.steps[0] > 0 && n > 0 ? <span className="ml-1 text-xs text-fg-3">{Math.round((n / f.steps[0]) * 100)}%</span> : null}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <ul className="mt-3 space-y-1 text-xs leading-relaxed text-fg-3">
                  {funnels.map(f => (
                    <li key={f.source}>
                      <span className="text-fg">{f.source}</span>
                      {" — "}
                      {f.worst
                        ? `가장 많이 빠진 곳은 ${f.worst.from} → ${f.worst.to} (${f.worst.of}명 중 ${f.worst.lost}명).`
                        : "아직 사람이 적어서 어디서 빠지는지 말하기 일러요 (앞 단계 10명부터 말해요)."}
                      {` 폰 ${f.mobile}명 · PC ${f.steps[0] - f.mobile}명.`}
                      {f.loginPrompt > 0 ? ` 결제 버튼을 누르고 로그인으로 넘어간 사람 ${f.loginPrompt}명.` : ""}
                      {f.payboxView > 0 ? ` 결제 칸까지 내려가 본 사람 ${f.payboxView}명.` : ""}
                      {f.todayGo > 0 ? ` 오늘의 사주로 넘어간 사람 ${f.todayGo}명.` : ""}
                      {f.cardSave > 0 ? ` 그래프 카드를 저장한 사람 ${f.cardSave}명.` : ""}
                      {f.stuck.birth + f.stuck.sex > 0 ? ` 보기를 눌렀는데 못 넘어간 사람: 생일 칸 ${f.stuck.birth}명, 성별 칸 ${f.stuck.sex}명.` : ""}
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-xs leading-relaxed text-fg-3">
                  %는 들어온 사람 가운데 그 단계까지 간 비율이에요. 광고 관리자의 링크 클릭 수와 여기 "들어옴" 을 견주면 누르고도 화면이 뜨기 전에 나간 사람을 알 수 있어요.
                </p>
              </>
            )}
          </section>

          <section aria-label="들어온 길" className="grid gap-10 sm:grid-cols-2">
            <div>
              <h2 className="text-sm font-medium text-white">사주 방문자가 들어온 길 · 최근 4주</h2>
              {r.sources.length === 0 ? <p className="mt-3 text-sm text-fg-3">아직 기록이 없어요.</p> : (
                <ul className="mt-3 space-y-1.5 text-sm">
                  {r.sources.map(s => (
                    <li key={s.name} className="flex justify-between gap-4 border-b border-line py-1.5 text-fg">
                      <span className="truncate">{s.name}</span>
                      <span className="tabular-nums whitespace-nowrap">{s.visitors}명{s.formSubmit > 0 ? ` · 생일 입력 ${s.formSubmit}명` : ""}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <h2 className="text-sm font-medium text-white">상품마다 팔린 건수 · 지금까지</h2>
              {r.products.length === 0 ? <p className="mt-3 text-sm text-fg-3">아직 결제가 없어요.</p> : (
                <ul className="mt-3 space-y-1.5 text-sm">
                  {r.products.map(p => (
                    <li key={p.product} className="flex justify-between gap-4 border-b border-line py-1.5 text-fg">
                      <span className="truncate">{productName(p.product)}</span><span className="tabular-nums">{p.paid}건 · {won(p.revenue)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
