import Link from "next/link";
import { Nav } from "@/components/nav";
import { listStories } from "@/lib/stories";
import { memoTTL } from "@/lib/memo-ttl";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "페이지를 찾을 수 없습니다",
  robots: { index: false },
};

/**
 * 404 — 막다른 길이 아니게.
 * 지워지거나 합쳐진 기록 주소로 검색·공유를 타고 오는 사람이 있다(봇 방문의 61% 가 /issues).
 * 예전엔 '정치 사안 보러 가기' 버튼 하나뿐이었다. 찾던 걸 바로 다시 찾게 검색칸, 지금 진행 중인 사안,
 * 사주로 가는 길을 둔다 (2026-12-20 UX 점검).
 */
/**
 * 404 화면은 따로 열리지 않아도 페이지를 그릴 때마다 같이 그려진다(App Router 의 404 경계).
 * 그래서 사안 전체(약 0.7MB)를 기사 화면마다 받아 Supabase 전송량 한도를 넘겼다 (2026-12-23).
 * 추천할 3개만 서버 메모리에 1시간 둔다 — 추천 사안은 최대 1시간 늦게 바뀐다.
 */
const loadNotFoundStories = memoTTL(async () => {
  const all = await listStories().catch(() => null);
  if (!all || all.length === 0) return null;
  return all.filter((s) => s.status === "ongoing").slice(0, 3).map((s) => ({ slug: s.slug, title: s.title }));
}, 60 * 60 * 1000);

export default async function NotFound() {
  const stories = (await loadNotFoundStories()) ?? [];
  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-[560px] px-6 pb-24 pt-28">
        <p className="m-0 text-caption font-bold text-fg-3">404</p>
        <h1 className="m-0 mt-2 text-2xl font-bold text-fg">찾는 페이지가 없어요</h1>
        <p className="m-0 mt-2 text-body leading-[1.7] text-fg-2">
          주소가 바뀌었거나 같은 소식으로 합쳐진 기록일 수 있어요. 사람 이름이나 사건으로 찾아보세요.
        </p>

        <form action="/search" method="get" role="search" className="mt-6 flex gap-2">
          <label htmlFor="nf-q" className="sr-only">검색어</label>
          <input
            id="nf-q"
            name="q"
            type="search"
            placeholder="예) 한준호, 조희대 탄핵"
            className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-card px-4 text-body text-fg placeholder:text-fg-3"
          />
          <button type="submit" className="h-11 shrink-0 rounded-xl bg-fg px-4 text-meta font-semibold text-canvas">
            찾기
          </button>
        </form>

        {stories.length > 0 && (
          <section aria-labelledby="nf-stories" className="mt-10">
            <h2 id="nf-stories" className="m-0 text-meta font-bold text-fg-2">지금 진행 중인 사안</h2>
            <ul className="m-0 mt-2 list-none divide-y divide-line p-0">
              {stories.map((s) => (
                <li key={s.slug}>
                  <Link href={`/stories/${s.slug}`} className="block py-3 text-body font-semibold text-fg hover:underline">
                    {s.title}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-meta">
          <Link href="/politics" className="text-accent hover:underline">정치 첫 화면 →</Link>
          <Link href="/saju" className="text-accent hover:underline">무료 사주 보기 →</Link>
        </div>
      </main>
    </>
  );
}
