/**
 * 짧은 DB 오류(문장 타임아웃 등)에 한두 번 다시 묻고, 그래도 안 되면 던진다.
 *
 * 왜 던지나: ISR 페이지(revalidate)는 데이터 함수가 빈 배열을 돌려주면 그 빈 화면을
 * 다음 재생성 때까지 그대로 캐시한다. 던지면 Next 가 마지막으로 성공한 화면을 계속 보여준다.
 * 2026-12-15 /issues·/politicians 에서 getEvents 가 3초 타임아웃으로 [] 를 돌려준 일이 있었다.
 */
export interface QueryResult<T> {
  data: T | null;
  error: { message: string } | null;
}

export async function queryWithRetry<T>(
  label: string,
  run: () => PromiseLike<QueryResult<T>>,
  opts: { tries?: number; delayMs?: number; sleep?: (ms: number) => Promise<void> } = {},
): Promise<T> {
  const tries = Math.max(1, opts.tries ?? 3);
  const delayMs = opts.delayMs ?? 400;
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));

  let lastMessage = "unknown error";
  for (let i = 0; i < tries; i++) {
    const { data, error } = await run();
    if (!error) return data as T;
    lastMessage = error.message;
    console.error(`[data] ${label} error (try ${i + 1}/${tries}):`, error.message);
    if (i < tries - 1) await sleep(delayMs * (i + 1));
  }
  throw new Error(`[data] ${label} failed: ${lastMessage}`);
}
