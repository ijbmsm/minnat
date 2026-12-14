"use client";

import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { FlowDay } from "@/types";
import { buildQuiz, type OrderQuestion, type QuizItem, type WhoQuestion } from "@/lib/story-quiz";

/**
 * 흐름 퀴즈 — 흐름을 다 읽은 사람이 30초 안에 "제대로 이해했나" 확인하는 작은 놀이.
 * 문제는 이 사안의 흐름에서 기계적으로 만든다(AI 호출·저장 없음). 판단을 묻지 않고
 * 언제·누가만 묻는다. 틀린 문제는 그날 흐름으로 바로 데려간다.
 */

function dateLabel(date: string): string {
  const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(date);
  return m ? `${+m[1]}월 ${+m[2]}일` : date;
}

interface Props {
  days: FlowDay[];
  seed: string;
  onJump: (date: string) => void;
}

export function StoryQuiz({ days, seed, onJump }: Props) {
  const questions = useMemo(() => buildQuiz(days, seed), [days, seed]);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [results, setResults] = useState<{ ok: boolean; date: string }[]>([]);
  const reduce = useReducedMotion();
  const boxRef = useRef<HTMLElement>(null);

  if (questions.length === 0) return null;

  // 다음 문제로 넘어가며 카드가 짧아지면 문제 첫 줄이 화면 위로 사라질 수 있다 — 다시 보이게
  const keepInView = () =>
    requestAnimationFrame(() => {
      const el = boxRef.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top;
      if (top < 110) window.scrollBy({ top: top - 110, behavior: reduce ? "auto" : "smooth" });
    });

  const done = step >= questions.length;
  const score = results.filter((r) => r.ok).length;
  const missed = results.filter((r) => !r.ok);

  const finish = (ok: boolean, date: string) => {
    setResults((r) => [...r, { ok, date }]);
  };
  const next = () => {
    setStep((s) => s + 1);
    keepInView();
  };
  const restart = () => {
    setStep(0);
    setResults([]);
    keepInView();
  };

  return (
    <section ref={boxRef} className="mt-8 scroll-mt-28 overflow-hidden rounded-2xl border border-accent-line bg-card" aria-label="흐름 퀴즈">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex w-full items-center gap-3 px-5 py-4 text-left transition-colors hover:bg-raised"
        >
          <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent-soft text-small font-bold text-accent">
            Q
          </span>
          <span className="flex-1">
            <span className="block text-body font-semibold text-fg">흐름 퀴즈 {questions.length}문제</span>
            <span className="block text-meta text-fg-3">다 읽었다면 30초 안에 확인해 보세요</span>
          </span>
          <span aria-hidden className="text-fg-3">›</span>
        </button>
      ) : (
        <div className="px-5 py-5">
          <div className="flex items-center justify-between">
            <p className="m-0 text-caption font-bold tracking-[0.06em] text-accent">흐름 퀴즈</p>
            <div className="flex gap-1.5" aria-label={`${questions.length}문제 중 ${Math.min(step + 1, questions.length)}번째`}>
              {questions.map((_, i) => (
                <span
                  key={i}
                  aria-hidden
                  className="h-1.5 w-5 rounded-full transition-colors duration-300"
                  style={{
                    backgroundColor:
                      i < results.length ? (results[i].ok ? "var(--positive)" : "var(--danger)") : i === step ? "var(--accent)" : "var(--line-strong)",
                  }}
                />
              ))}
            </div>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={done ? "end" : step}
              initial={reduce ? false : { opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, x: -24 }}
              transition={{ duration: reduce ? 0 : 0.22, ease: "easeOut" }}
            >
              {done ? (
                <End score={score} total={questions.length} missed={missed.map((m) => m.date)} onJump={onJump} onRestart={restart} />
              ) : questions[step].kind === "order" ? (
                <OrderRound key={step} q={questions[step] as OrderQuestion} onAnswered={finish} onNext={next} last={step === questions.length - 1} />
              ) : (
                <WhoRound key={step} q={questions[step] as WhoQuestion} onAnswered={finish} onNext={next} last={step === questions.length - 1} />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      )}
    </section>
  );
}

function Line({ item, showWho = true }: { item: QuizItem; showWho?: boolean }) {
  return (
    <span className="block text-small leading-[1.6] text-fg-2 [text-wrap:pretty]">
      {showWho && <span className="font-semibold text-white">{item.who} </span>}
      {item.text}
    </span>
  );
}

function NextButton({ onClick, last }: { onClick: () => void; last: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-4 w-full rounded-xl bg-accent px-4 py-3 text-small font-bold text-canvas transition-opacity hover:opacity-90"
    >
      {last ? "결과 보기" : "다음 문제"}
    </button>
  );
}

function OrderRound({ q, onAnswered, onNext, last }: { q: OrderQuestion; onAnswered: (ok: boolean, date: string) => void; onNext: () => void; last: boolean }) {
  const [picked, setPicked] = useState<string[]>([]);
  const reduce = useReducedMotion();
  const checked = picked.length === q.items.length;
  const ok = checked && picked.every((id, i) => id === q.answer[i]);
  const byId = new Map(q.items.map((it) => [it.id, it]));
  // 다 고르면 일어난 순서대로 다시 늘어놓아 정답을 보여 준다
  const shown = checked ? q.answer.map((id) => byId.get(id)!) : q.items;

  const tap = (id: string) => {
    if (checked) return;
    if (picked.includes(id)) {
      setPicked(picked.filter((p) => p !== id));
      return;
    }
    const nextPicked = [...picked, id];
    setPicked(nextPicked);
    if (nextPicked.length === q.items.length) {
      const right = nextPicked.every((p, i) => p === q.answer[i]);
      // 틀렸을 때 데려갈 날 — 처음 어긋난 자리의 정답 날
      const miss = nextPicked.findIndex((p, i) => p !== q.answer[i]);
      onAnswered(right, byId.get(q.answer[Math.max(0, miss)])!.date);
    }
  };

  return (
    <div className="mt-3">
      <p className="m-0 text-body font-bold leading-[1.5] text-fg">먼저 일어난 일부터 차례로 눌러 보세요</p>
      <p className="m-0 mt-1 text-meta text-fg-3">잘못 눌렀으면 한 번 더 누르면 빠집니다</p>
      <ol className="m-0 mt-3 flex list-none flex-col gap-2 p-0">
        {shown.map((it) => {
          const n = picked.indexOf(it.id);
          const rightPlace = checked && picked[q.answer.indexOf(it.id)] === it.id;
          return (
            <motion.li key={it.id} layout={!reduce} transition={{ duration: 0.3, ease: "easeOut" }}>
              <button
                type="button"
                onClick={() => tap(it.id)}
                disabled={checked}
                aria-pressed={n >= 0}
                className={`flex w-full items-start gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors ${
                  checked
                    ? rightPlace
                      ? "border-positive-line bg-[rgba(168,213,168,0.06)]"
                      : "border-[rgba(255,138,138,0.35)] bg-[rgba(255,138,138,0.05)]"
                    : n >= 0
                      ? "border-accent-line bg-accent-soft"
                      : "border-line hover:bg-raised"
                }`}
              >
                <span
                  aria-hidden
                  className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-caption font-bold tabular-nums ${
                    n >= 0 || checked ? "bg-accent text-canvas" : "border border-line-strong text-fg-4"
                  }`}
                >
                  {checked ? q.answer.indexOf(it.id) + 1 : n >= 0 ? n + 1 : ""}
                </span>
                <span className="min-w-0 flex-1">
                  <Line item={it} />
                  {checked && <span className="mt-0.5 block text-meta tabular-nums text-accent">{dateLabel(it.date)}</span>}
                </span>
              </button>
            </motion.li>
          );
        })}
      </ol>
      {checked && (
        <>
          <p className="m-0 mt-3 text-small font-semibold" style={{ color: ok ? "var(--positive)" : "var(--danger)" }} role="status">
            {ok ? "정확해요. 흐름을 제대로 따라왔어요." : "순서가 조금 달라요. 위가 실제로 일어난 순서예요."}
          </p>
          <NextButton onClick={onNext} last={last} />
        </>
      )}
    </div>
  );
}

function WhoRound({ q, onAnswered, onNext, last }: { q: WhoQuestion; onAnswered: (ok: boolean, date: string) => void; onNext: () => void; last: boolean }) {
  const [choice, setChoice] = useState<string | null>(null);
  const answered = choice !== null;
  const choose = (o: string) => {
    if (answered) return;
    setChoice(o);
    onAnswered(o === q.answer, q.item.date);
  };
  return (
    <div className="mt-3">
      <p className="m-0 text-body font-bold leading-[1.5] text-fg">누가 그랬을까요?</p>
      <div className="mt-3 rounded-xl border border-line bg-canvas px-4 py-3">
        <span className="block text-small leading-[1.6] text-fg-2">
          <span className="font-semibold text-accent">○○○</span> {q.item.text}
        </span>
      </div>
      <div className="mt-3 flex flex-col gap-2">
        {q.options.map((o) => {
          const isAnswer = o === q.answer;
          const isChoice = o === choice;
          return (
            <button
              key={o}
              type="button"
              onClick={() => choose(o)}
              disabled={answered}
              className={`rounded-xl border px-4 py-3 text-left text-small font-semibold transition-colors ${
                answered
                  ? isAnswer
                    ? "border-positive-line bg-[rgba(168,213,168,0.06)] text-positive"
                    : isChoice
                      ? "border-[rgba(255,138,138,0.35)] text-danger"
                      : "border-line text-fg-4"
                  : "border-line text-fg hover:bg-raised"
              }`}
            >
              {o}
            </button>
          );
        })}
      </div>
      {answered && (
        <>
          <p className="m-0 mt-3 text-small text-fg-2" role="status">
            <span className="font-semibold" style={{ color: choice === q.answer ? "var(--positive)" : "var(--danger)" }}>
              {choice === q.answer ? "맞아요." : "아니에요."}
            </span>{" "}
            정답은 {q.answer} · {dateLabel(q.item.date)}
          </p>
          <NextButton onClick={onNext} last={last} />
        </>
      )}
    </div>
  );
}

function End({ score, total, missed, onJump, onRestart }: { score: number; total: number; missed: string[]; onJump: (d: string) => void; onRestart: () => void }) {
  const all = score === total;
  const first = [...missed].sort()[0];
  return (
    <div className="mt-3 text-center">
      <p className="m-0 text-headline font-extrabold tabular-nums text-fg">
        {score}
        <span className="text-title text-fg-3"> / {total}</span>
      </p>
      <p className="m-0 mt-1 text-small text-fg-2">
        {all ? "이 사안의 흐름을 다 잡았어요." : "틀린 문제의 날을 다시 보면 흐름이 이어져요."}
      </p>
      <div className="mt-4 flex gap-2">
        {first && (
          <button
            type="button"
            onClick={() => onJump(first)}
            className="flex-1 rounded-xl bg-accent px-4 py-3 text-small font-bold text-canvas transition-opacity hover:opacity-90"
          >
            {dateLabel(first)} 흐름 보기
          </button>
        )}
        <button
          type="button"
          onClick={onRestart}
          className="flex-1 rounded-xl border border-line px-4 py-3 text-small font-semibold text-fg-2 transition-colors hover:bg-raised"
        >
          다시 풀기
        </button>
      </div>
    </div>
  );
}
