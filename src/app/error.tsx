"use client";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex min-h-[80dvh] flex-col items-center justify-center px-4">
      <h1 className="mb-2 text-5xl font-bold text-fg-2">오류</h1>
      <p className="mb-2 text-sm text-fg-2">
        페이지를 불러오는 중 문제가 발생했습니다.
      </p>
      <p className="mb-6 text-xs text-fg-2">{error.digest}</p>
      <button
        onClick={reset}
        className="rounded-lg border border-line px-5 py-2 text-sm text-fg-2 transition-colors hover:border-line-strong hover:text-white"
      >
        다시 시도
      </button>
    </main>
  );
}
