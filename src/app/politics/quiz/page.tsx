import Link from "next/link";
import { Nav } from "@/components/nav";
import { BreadcrumbJsonLd } from "@/components/json-ld";
import { DailyQuiz } from "@/components/daily-quiz";
import { getDailyQuiz } from "@/lib/daily-quiz-server";
import { kstDate } from "@/lib/daily-quiz";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "오늘의 정치 퀴즈",
  description:
    "요즘 정치 사안에서 매일 5문제. 누가 그랬는지, 무엇이 먼저였는지만 묻습니다. 로그인 없이 1분이면 끝나고, 결과를 공유해 친구와 비교할 수 있어요.",
  path: "/politics/quiz",
  kicker: "정치",
});

// 문제는 한국 날짜로 바뀐다. 자정 직후 최대 10분은 전날 문제가 보일 수 있다
export const revalidate = 600;

function dateLabel(date: string): string {
  const [, m, d] = date.split("-");
  return `${+m}월 ${+d}일`;
}

export default async function Page() {
  const date = kstDate();
  const questions = await getDailyQuiz(date);

  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: "술자리", url: "https://drinkplace.kr" },
          { name: "정치", url: "https://drinkplace.kr/politics" },
          { name: "오늘의 정치 퀴즈", url: "https://drinkplace.kr/politics/quiz" },
        ]}
      />
      <Nav />
      <main className="min-h-screen bg-canvas px-5 pb-28 text-fg">
        <div className="mx-auto w-full max-w-[560px] pt-28">
          <p className="m-0 text-meta text-fg-3">
            <Link href="/politics" className="hover:text-fg-2">정치</Link> · {dateLabel(date)}
          </p>
          <h1 className="m-0 mt-2 text-[32px] font-extrabold tracking-[-0.025em] text-white">오늘의 정치 퀴즈</h1>
          <p className="mt-3 text-body leading-[1.8] text-fg-2">
            문제는 사안의 날짜별 흐름에서 그대로 뽑아요. 누가 옳은지는 묻지 않아요. 오늘 문제는 누구에게나 같아요.
          </p>
          <DailyQuiz date={date} questions={questions} />
        </div>
      </main>
    </>
  );
}
