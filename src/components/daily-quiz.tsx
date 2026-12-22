"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { OrderRound, WhoRound } from "./story-quiz";
import type { OrderQuestion, WhoQuestion } from "@/lib/story-quiz";
import {
  DAILY_QUIZ_KEY, bestStreak, emptyState, parseState, recordPlay, shareText, streak,
  type DailyQuestion, type DailyQuizState,
} from "@/lib/daily-quiz";
import { track } from "@/lib/analytics";

/**
 * 오늘의 정치 퀴즈 화면. 문제는 서버가 그날 날짜로 뽑아 넘긴다(누구에게나 같은 문제).
 * 푼 결과와 연속 기록은 이 브라우저(localStorage)에만 둔다 — 로그인 없이 바로 푼다.
 * 한 번 풀면 그날은 결과 화면이 열린다(다시 풀어 점수를 바꾸면 비교가 의미 없다).
 */

const PAGE_URL = "https://drinkplace.kr/politics/quiz";

function load(): DailyQuizState {
  try {
    return parseState(localStorage.getItem(DAILY_QUIZ_KEY));
  } catch {
    return emptyState();
  }
}

function save(s: DailyQuizState) {
  try {
    localStorage.setItem(DAILY_QUIZ_KEY, JSON.stringify(s));
  } catch {
    /* 사생활 보호 모드 등 — 기록 없이도 푼다 */
  }
}

export function DailyQuiz({ date, questions }: { date: string; questions: DailyQuestion[] }) {
  const [state, setState] = useState<DailyQuizState | null>(null);
  const [started, setStarted] = useState(false);
  const [step, setStep] = useState(0);
  const [marks, setMarks] = useState<boolean[]>([]);
  const reduce = useReducedMotion();
  const boxRef = useRef<HTMLElement>(null);

  useEffect(() => setState(load()), []);

  const played = state?.plays[date];
  const done = played !== undefined || (started && step >= questions.length);
  const finalMarks = played?.marks ?? marks;

  const keepInView = () =>
    requestAnimationFrame(() => {
      const el = boxRef.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top;
      if (top < 110) window.scrollBy({ top: top - 110, behavior: reduce ? "auto" : "smooth" });
    });

  const start = () => {
    setStarted(true);
    track("quiz_start", { date });
  };
  const answered = (ok: boolean) => setMarks((m) => [...m, ok]);
  const next = () => {
    const nextStep = step + 1;
    setStep(nextStep);
    if (nextStep >= questions.length && state) {
      const s = recordPlay(state, date, marks);
      save(s);
      setState(s);
      track("quiz_done", { date, score: marks.filter(Boolean).length, total: marks.length, streak: streak(s, date) });
    }
    keepInView();
  };

  if (questions.length === 0) {
    return (
      <p className="mt-8 rounded-2xl border border-line px-5 py-10 text-center text-small text-fg-3">
        오늘은 문제를 만들 만큼 흐름이 모인 사안이 없어요. 내일 다시 와 주세요.
      </p>
    );
  }

  const run = state ? streak(state, date) : 0;

  return (
    <section ref={boxRef} className="mt-8 scroll-mt-28 overflow-hidden rounded-2xl border border-line bg-card" aria-label="오늘의 정치 퀴즈">
      <div className="px-5 py-5">
        <div className="flex items-center justify-between">
          <p className="m-0 text-caption font-bold tracking-[0.06em] text-accent">
            {done ? "오늘 결과" : started ? `${Math.min(step + 1, questions.length)} / ${questions.length}` : `${questions.length}문제`}
          </p>
          <div className="flex gap-1.5" aria-hidden>
            {questions.map((_, i) => (
              <span
                key={i}
                className="h-1.5 w-5 rounded-full transition-colors duration-300"
                style={{
                  backgroundColor:
                    i < finalMarks.length
                      ? finalMarks[i] ? "var(--positive)" : "var(--danger)"
                      : started && i === step ? "var(--accent)" : "var(--line-strong)",
                }}
              />
            ))}
          </div>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={done ? "end" : started ? step : "intro"}
            initial={reduce ? false : { opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, x: -24 }}
            transition={{ duration: reduce ? 0 : 0.22, ease: "easeOut" }}
          >
            {state === null ? (
              // 이 기기에 저장된 결과를 읽기 전 — '오늘 퀴즈 풀기(비활성)'를 보였다가 결과로 바뀌며 깜빡였다 (2026-12-20 UX 점검)
              <div className="mt-3 h-[168px] animate-pulse rounded-xl bg-raised" aria-hidden />
            ) : done ? (
              <End date={date} marks={finalMarks} questions={questions} run={run} best={state ? bestStreak(state) : 0} />
            ) : !started ? (
              <Intro count={questions.length} run={run} loading={state === null} onStart={start} />
            ) : (
              <>
                {/* 사안 제목은 문제 중에 보이지 않는다 — 제목에 정답(인물 이름)이 들어 있는 경우가 많다. 결과 화면에서 보여 준다 */}
                {questions[step].q.kind === "order" ? (
                  <OrderRound key={step} q={questions[step].q as OrderQuestion} onAnswered={answered} onNext={next} last={step === questions.length - 1} />
                ) : (
                  <WhoRound key={step} q={questions[step].q as WhoQuestion} onAnswered={answered} onNext={next} last={step === questions.length - 1} />
                )}
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}

function Intro({ count, run, loading, onStart }: { count: number; run: number; loading: boolean; onStart: () => void }) {
  return (
    <div className="mt-3">
      <p className="m-0 text-body leading-[1.7] text-fg-2">
        요즘 사안에서 {count}문제. 누가 그랬는지, 무엇이 먼저였는지만 물어요. 1분이면 끝나요.
      </p>
      {run > 0 && (
        <p className="m-0 mt-2 text-small text-fg-2">
          <span className="font-bold tabular-nums text-accent">{run}일</span> 연속 참여 중. 오늘 풀면 이어져요.
        </p>
      )}
      <button
        type="button"
        onClick={onStart}
        disabled={loading}
        className="mt-4 w-full rounded-xl bg-accent px-4 py-3 text-small font-bold text-canvas transition-opacity hover:opacity-90 disabled:opacity-50"
      >
        오늘 퀴즈 풀기
      </button>
    </div>
  );
}

function End({ date, marks, questions, run, best }: { date: string; marks: boolean[]; questions: DailyQuestion[]; run: number; best: number }) {
  const [copied, setCopied] = useState(false);
  const score = marks.filter(Boolean).length;

  const share = async () => {
    const text = shareText(date, marks, run);
    track("quiz_share", { date, score });
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ text, url: PAGE_URL });
        return;
      }
    } catch {
      /* 취소했거나 막혔으면 복사로 */
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${PAGE_URL}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* 복사도 안 되면 조용히 둔다 */
    }
  };

  return (
    <div className="mt-3">
      <div className="text-center">
        <p className="m-0 text-headline font-extrabold tabular-nums text-fg">
          {score}
          <span className="text-title text-fg-3"> / {marks.length}</span>
        </p>
        <p className="m-0 mt-1 text-small text-fg-2">
          {/* 연속 기록이 쌓인다고만 말하고 숫자를 안 보여 줬다 — 1일째부터 보인다 */}
          <span className="font-bold tabular-nums text-accent">{Math.max(run, 1)}일</span> 연속 참여
          {best > run && <span className="text-fg-3"> · 최고 {best}일</span>}
          <span className="text-fg-3"> · 내일 새 문제가 나와요</span>
        </p>
      </div>

      <button
        type="button"
        onClick={share}
        className="mt-4 w-full rounded-xl bg-accent px-4 py-3 text-small font-bold text-canvas transition-opacity hover:opacity-90"
      >
        {copied ? "결과를 복사했어요" : "결과 공유하기"}
      </button>

      <p className="m-0 mt-6 text-caption font-bold tracking-[0.06em] text-fg-3">오늘 나온 사안</p>
      <ul className="m-0 mt-2 flex list-none flex-col gap-1.5 p-0">
        {questions.map((d, i) => (
          <li key={`${d.story.slug}-${i}`}>
            <Link
              href={`/stories/${d.story.slug}`}
              onClick={() => track("quiz_story_open", { slug: d.story.slug, ok: marks[i] ?? false })}
              className="flex items-center gap-3 rounded-xl border border-line px-3.5 py-3 text-left transition-colors hover:bg-raised"
            >
              <span
                aria-label={marks[i] ? "맞힘" : "틀림"}
                className="w-6 shrink-0 text-center text-small font-bold"
                style={{ color: marks[i] ? "var(--positive)" : "var(--danger)" }}
              >
                {marks[i] ? "○" : "×"}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-small text-fg-2">{d.story.title}</span>
                {/* 틀린 문제는 정답 한 줄 — '누가' 문제만. 순서 문제는 사안 흐름에서 본다 */}
                {!marks[i] && d.q.kind === "who" && (
                  <span className="mt-0.5 block truncate text-caption text-fg-3">정답: {(d.q as WhoQuestion).answer}</span>
                )}
              </span>
              <span aria-hidden className="text-fg-3">›</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
