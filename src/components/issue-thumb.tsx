/**
 * 이슈 글자 썸네일 — 사진 대신 "언제 · 무슨 일" 을 큰 글자로 보여 준다.
 * 기사 사진을 가져오지 않으므로 저작권 걱정이 없고, 색은 정당 점 하나만 쓴다.
 */
export function IssueThumb({
  label,
  date,
  dot,
  className = "",
}: {
  /** 크게 보일 말 — 사건 종류 ("법률 시행", "논란 발언" 등) */
  label: string;
  /** 기준 시각 (ISO) */
  date: string;
  /** 정당 색 */
  dot: string;
  className?: string;
}) {
  const d = new Date(date);
  const md = Number.isNaN(d.getTime())
    ? ""
    : new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric" })
        .formatToParts(d)
        .filter((p) => p.type === "month" || p.type === "day")
        .map((p) => p.value)
        .join(".");
  return (
    <span
      aria-hidden
      className={`flex shrink-0 flex-col justify-between rounded-2xl border border-line bg-fg/[0.03] p-3.5 ${className}`}
    >
      <span className="flex items-center justify-between text-tiny tabular-nums text-fg-3">
        {md}
        <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: dot }} />
      </span>
      <span className="break-keep text-[19px] font-bold leading-[1.25] tracking-[-0.02em] text-white md:text-[22px]">
        {label}
      </span>
    </span>
  );
}
