"use client";

/**
 * 지금 뜨는 이슈 — 다 읽은 뒤 묻는 질문 하나. 누르면 다른 사람들의 선택이 열린다.
 * 로그인하지 않아도 된다. 표 저장이 안 되는 동안(042 미적용)은 질문만 보이고 누를 수 없다.
 */
import { useEffect, useState } from "react";
import { track } from "@/lib/analytics";
import type { RadarPollResponse } from "@/lib/radar-poll";

function pct(n: number, total: number): number {
  return total > 0 ? Math.round((n / total) * 100) : 0;
}

export function RadarPoll({ issueId, question, choices }: { issueId: string; question: string; choices: string[] }) {
  const [data, setData] = useState<RadarPollResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetch(`/api/now/${issueId}/poll`)
      .then((r) => r.json())
      .then((j: RadarPollResponse) => { if (alive) setData(j); })
      .catch(() => {});
    return () => { alive = false; };
  }, [issueId]);

  const vote = async (choice: number) => {
    if (busy || data?.available === false) return;
    setBusy(true); setError(null);
    try {
      const res = await fetch(`/api/now/${issueId}/poll`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ choice }),
      });
      const j = (await res.json()) as RadarPollResponse & { error?: string };
      if (!res.ok || !j.available) { setError(j.error ?? "저장하지 못했습니다"); return; }
      setData(j);
      track("radar_poll", { issue_id: issueId, choice, changed: data?.mine != null });
    } catch {
      setError("네트워크 오류. 다시 눌러 주세요");
    } finally {
      setBusy(false);
    }
  };

  const voted = data?.mine != null;

  return (
    <section className="mt-12 rounded-2xl border border-line bg-card px-5 py-5" aria-labelledby="radar-poll" data-clarity-mask="true">
      <p className="m-0 text-caption font-bold tracking-[0.06em] text-accent">어떻게 생각하세요?</p>
      <h2 id="radar-poll" className="m-0 mt-1.5 text-lead font-semibold leading-[1.5] tracking-[-0.01em] text-white">
        {question}
      </h2>
      <div className="mt-4 flex flex-col gap-2">
        {choices.map((c, i) => {
          const mine = data?.mine === i;
          const share = pct(data?.counts[i] ?? 0, data?.total ?? 0);
          return (
            <button
              key={c}
              type="button"
              onClick={() => vote(i)}
              disabled={busy || data?.available === false}
              aria-pressed={mine}
              className={
                "relative overflow-hidden rounded-xl border px-4 py-3 text-left text-body font-semibold transition-colors disabled:cursor-default " +
                (mine ? "border-fg text-white" : "border-line text-fg-2 hover:border-line-strong")
              }
            >
              {voted && <span aria-hidden className="absolute inset-y-0 left-0 bg-raised" style={{ width: `${share}%` }} />}
              <span className="relative flex items-baseline justify-between gap-3">
                <span>{c}</span>
                {voted && <span className="text-meta tabular-nums text-fg-3">{share}%</span>}
              </span>
            </button>
          );
        })}
      </div>
      <p className="m-0 mt-3 text-meta text-fg-3">
        {voted
          ? `${data!.total.toLocaleString()}명 참여 · 다시 누르면 바꿀 수 있어요`
          : "한 번 누르면 다른 사람들의 선택이 보여요. 로그인하지 않아도 돼요."}
      </p>
      {error && <p className="m-0 mt-2 text-meta text-danger">{error}</p>}
    </section>
  );
}
