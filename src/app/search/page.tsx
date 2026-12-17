import Link from "next/link";
import { Nav } from "@/components/nav";
import { pageMeta } from "@/lib/seo";
import { CATEGORY_MAP, CAMP_COLORS } from "@/lib/constants";
import { MAX_QUERY, normalizeQuery, searchSite } from "@/lib/search";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ q?: string | string[] }> };

export async function generateMetadata({ searchParams }: Props) {
  const q = normalizeQuery(first((await searchParams).q));
  return pageMeta({
    title: q ? `“${q}” 검색` : "검색",
    description: "정치인·사안·처분 기록 검색",
    path: "/search",
    noindex: true,
  });
}

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

function tint(camp: string | null): string {
  if (camp === "blue") return CAMP_COLORS.blue.primary;
  if (camp === "red") return CAMP_COLORS.red.primary;
  return "var(--fg-3)";
}

/** "2026.12.14" (KST) */
function ymd(iso: string | null): string {
  if (!iso) return "";
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "";
  const d = new Date(t + 9 * 3_600_000);
  return `${d.getUTCFullYear()}.${String(d.getUTCMonth() + 1).padStart(2, "0")}.${String(d.getUTCDate()).padStart(2, "0")}`;
}

function Dot({ camp }: { camp: string | null }) {
  return <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: tint(camp) }} />;
}

function SectionHead({ id, title, count }: { id: string; title: string; count: number }) {
  return (
    <h2 id={id} className="m-0 flex items-baseline gap-2 px-1 text-lg font-bold tracking-[-0.01em] text-white">
      {title}
      <span className="text-meta font-normal tabular-nums text-fg-3">{count}</span>
    </h2>
  );
}

export default async function SearchPage({ searchParams }: Props) {
  const raw = first((await searchParams).q);
  const { q, politicians, stories, records } = await searchSite(raw);
  const total = politicians.length + stories.length + records.length;

  return (
    <>
      <Nav />
      <main className="mx-auto max-w-3xl px-4 pb-20 pt-24 md:px-8">
        <h1 className="sr-only">검색</h1>
        <form action="/search" method="get" role="search">
          <label htmlFor="q" className="sr-only">검색어</label>
          <input
            id="q"
            name="q"
            type="search"
            defaultValue={q}
            maxLength={MAX_QUERY}
            autoFocus={!q}
            autoComplete="off"
            enterKeyHint="search"
            placeholder="이름, 사건"
            className="w-full rounded-xl border border-line-strong bg-raised px-4 py-3 text-body text-white placeholder:text-fg-3 focus:border-white/40 focus:outline-none"
          />
        </form>

        {q && total === 0 && (
          <p className="mt-10 px-1 text-body text-fg-2">“{q}” 기록 없음</p>
        )}

        {politicians.length > 0 && (
          <section aria-labelledby="s-pol" className="mt-10">
            <SectionHead id="s-pol" title="정치인" count={politicians.length} />
            <ul className="m-0 mt-2 list-none divide-y divide-line p-0">
              {politicians.map((p) => (
                <li key={p.id}>
                  <Link href={`/politicians/${p.id}`} className="group flex items-center gap-2 px-1 py-3">
                    <Dot camp={p.camp} />
                    <span className="text-body font-semibold text-white group-hover:underline">{p.name}</span>
                    <span className="truncate text-caption text-fg-3">
                      {[p.party, p.position].filter(Boolean).join(" · ")}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {stories.length > 0 && (
          <section aria-labelledby="s-sto" className="mt-10">
            <SectionHead id="s-sto" title="사안" count={stories.length} />
            <ul className="m-0 mt-2 list-none divide-y divide-line p-0">
              {stories.map((s) => (
                <li key={s.slug}>
                  <Link href={`/stories/${s.slug}`} className="group block px-1 py-3">
                    <span className="block text-body font-semibold leading-[1.45] text-white group-hover:underline">{s.title}</span>
                    {s.status_label && (
                      <span className="mt-1 flex items-center gap-1.5 text-caption text-fg-3">
                        <Dot camp={s.camp} />
                        {s.status_label}
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {records.length > 0 && (
          <section aria-labelledby="s-rec" className="mt-10">
            <SectionHead id="s-rec" title="기록" count={records.length} />
            <ul className="m-0 mt-2 list-none divide-y divide-line p-0">
              {records.map((r) => (
                <li key={r.id}>
                  <Link href={`/issues/${r.id}`} className="group block px-1 py-3">
                    <span className="flex items-center gap-1.5 text-caption text-fg-3">
                      <Dot camp={r.camp} />
                      <span className={r.scored ? "font-semibold text-accent" : ""}>
                        {CATEGORY_MAP[r.category]?.label ?? "기록"}
                      </span>
                      {r.actor_name && <span className="truncate">· {r.actor_name}</span>}
                      {r.published_at && (
                        <time dateTime={r.published_at} className="shrink-0 tabular-nums">· {ymd(r.published_at)}</time>
                      )}
                    </span>
                    <span className="mt-1 block text-body leading-[1.45] text-white group-hover:underline">{r.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </>
  );
}
