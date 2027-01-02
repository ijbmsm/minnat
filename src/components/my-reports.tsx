import { createServiceClient } from "@/lib/supabase/service";
import { keyOfOrder, myHref } from "@/lib/saju/my-report";

/** 계정에 있는 산 새해 운세 목록 (서버). 생일은 주문에 없어서 태어난 날의 일주와 산 날로 가른다 */
export async function MyReports({ userId }: { userId: string }) {
  const { data, error } = await createServiceClient().from("saju_purchases")
    .select("order_id, paid_at, stem:report->ctx->chart->pillars->day->>stem, branch:report->ctx->chart->pillars->day->>branch")
    .eq("user_id", userId).eq("product", "report2027").eq("status", "paid").order("paid_at", { ascending: false }).limit(30);
  if (error) console.error("[mypage] 산 새해 운세를 읽지 못함", error.message);
  const rows = ((data ?? []) as { order_id: string; paid_at: string | null; stem: string | null; branch: string | null }[])
    .map(r => ({ ...r, k: keyOfOrder(r.order_id) })).filter((r): r is typeof r & { k: string } => !!r.k);
  if (!rows.length) return null;
  return (
    <section>
      <p className="mb-3 text-sm font-medium text-white">산 새해 운세</p>
      <ul className="divide-y divide-line border-y border-line">
        {rows.map(r => (
          <li key={r.k}>
            {/* 주소에 열쇠가 있어 새로 연다 (public-analytics) */}
            <a href={myHref(r.k)} className="flex min-h-12 items-center justify-between gap-4 py-3 text-sm text-fg hover:text-white">
              <span>2027 새해 운세{r.stem && r.branch ? ` · ${r.stem}${r.branch}일주` : ""}</span>
              <span className="text-xs text-fg-3">{r.paid_at ? new Date(r.paid_at).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" }) : ""}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
