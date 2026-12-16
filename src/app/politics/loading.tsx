import { Nav } from "@/components/nav";

/**
 * 목록 페이지 전용 로딩 화면 — 정치 첫 화면과 같은 자리(처분 비율 판 + 제목 + 사안 3개 + 기록 목록)에 뼈대를 둔다.
 * 이 폴더에는 [id]/[slug] 같은 하위 동적 경로를 두지 말 것 —
 * loading.tsx 아래에서 notFound() 가 나면 상태 코드가 200 으로 굳어 소프트 404 가 된다.
 */
export default function Loading() {
  return (
    <>
      <Nav />
      <main className="mx-auto max-w-6xl px-4 pb-24 pt-[104px] md:px-8 md:pt-[120px]">
        {/* 맨 위 진영별 처분 비율 판 */}
        <div className="mb-12 h-[420px] animate-pulse rounded-[28px] bg-[#0c0c10] md:h-[460px]" />
        <div className="mb-2 h-8 w-44 animate-pulse rounded-lg bg-raised" />
        <div className="mb-5 h-4 w-60 animate-pulse rounded bg-card" />
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3 md:gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-36 animate-pulse rounded-2xl bg-card" />
          ))}
        </div>
        <div className="mt-14 space-y-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-20 animate-pulse rounded-xl bg-card" />
          ))}
        </div>
      </main>
    </>
  );
}
