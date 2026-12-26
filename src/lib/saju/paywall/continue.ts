/**
 * 산 사람의 덜 쓰인 풀이를 이어 쓴다 — 풀이·궁합·초대 수락이 같이 쓰는 한 곳 (2026-12-27, 플랜 5 W2).
 *
 * 예전에는 같은 코드가 풀이 라우트와 궁합 라우트에 두 벌 있었고 초대 수락에는 없었다. 그리고 "쓰는 중" 표시 밖에서 돌아서
 *   · 결제 직후 연결이 끊긴 화면이 맛보기를 완성본으로 받아 잠금 화면을 다시 그렸고
 *   · 그 사이 새로고침하면 나머지를 두 번 썼고
 *   · 초대 화면에서 결제해도 그 화면에서는 계속 잠겨 있었다.
 * 이제 이어 쓰는 동안 "쓰는 중" 표시를 걸고, 다른 요청이 이미 쓰고 있으면 기다리라고 답한다 (화면이 몇 초마다 다시 묻는다).
 */
import type { GatedReading } from './catalog';
import { isIncomplete, isTwoStage, type StageSection } from './two-stage';

export type ContinueResult<S> =
  | { state: 'complete'; sections: S[]; wrote: boolean }
  /** 다른 요청이 지금 나머지를 쓰고 있다 — 덜 쓰인 그대로 돌려준다 (열린 사람에게는 pending 으로 보인다) */
  | { state: 'writing'; sections: S[] }
  | { state: 'failed'; sections: S[]; error: unknown };

export async function continueIfOwned<S extends StageSection>(a: {
  reading: GatedReading | string;
  /** 이 사람에게 전부 열리는 풀이인가 (샀거나 첫 초대 궁합) */
  open: boolean;
  sections: S[];
  lock: { claim(): Promise<boolean>; release(): Promise<void> };
  /** 나머지를 써서 합친 전편을 돌려준다. 편이 모자라면 null */
  writeRest: (sections: S[]) => Promise<S[] | null>;
  /** 다 쓴 글을 캐시·DB 에 남긴다 */
  persist: (sections: S[]) => Promise<void>;
}): Promise<ContinueResult<S>> {
  if (!a.open || !isTwoStage(a.reading) || !isIncomplete(a.reading, a.sections)) return { state: 'complete', sections: a.sections, wrote: false };
  if (!(await a.lock.claim())) return { state: 'writing', sections: a.sections };
  try {
    const merged = await a.writeRest(a.sections);
    if (!merged) throw new Error('이어 쓴 편이 모자람');
    await a.persist(merged);
    return { state: 'complete', sections: merged, wrote: true };
  } catch (error) {
    return { state: 'failed', sections: a.sections, error };
  } finally {
    await a.lock.release();
  }
}
