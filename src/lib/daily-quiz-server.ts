import { getStory, listStories } from "@/lib/stories";
import { DAILY_QUIZ_SIZE, pickDailyQuiz, storyOrder, type DailyQuestion, type QuizStory } from "@/lib/daily-quiz";

/** 문제를 뽑을 사안 후보 — 진행 중이고 근거 기사가 많은 위쪽 사안 (모르는 사안만 나오면 재미가 없다) */
const POOL = 40;
/** 흐름을 읽는 사안 수 상한 — 한 번 그릴 때 DB 조회가 늘지 않게 */
const MAX_READ = 12;
const BATCH = 4;

/** 그날의 퀴즈. 실패하면 빈 배열 — 화면은 '오늘은 쉬어요'를 보여 준다 */
export async function getDailyQuiz(date: string): Promise<DailyQuestion[]> {
  const all = await listStories().catch(() => []);
  const pool = storyOrder(all.filter((s) => s.article_count >= 3).slice(0, POOL), date);

  const read: QuizStory[] = [];
  for (let i = 0; i < Math.min(pool.length, MAX_READ); i += BATCH) {
    const batch = pool.slice(i, Math.min(i + BATCH, MAX_READ));
    const stories = await Promise.all(batch.map((s) => getStory(s.slug).catch(() => null)));
    for (const st of stories) if (st) read.push({ slug: st.slug, title: st.title, days: st.flow.days });
    // 문제 수보다 넉넉히 읽었으면 멈춘다 (사안마다 문제가 안 나올 수도 있어서 여유를 둔다)
    if (pickDailyQuiz(read, date).length >= DAILY_QUIZ_SIZE) break;
  }
  return pickDailyQuiz(read, date);
}
