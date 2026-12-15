"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ViewTabs } from "./view-tabs";
import type { ScoreView } from "@/lib/score";
import type { ScoreResult } from "@/types";
import { CATEGORY_MAP, CAMP_COLORS, CRIMINAL_STAGE_LABEL } from "@/lib/constants";
import type { IssueEvent, CriminalStage, DisplayCamp } from "@/types";
import { createClient } from "@/lib/supabase/client";
import { stripLeadingActor } from "@/lib/actor-name";
import { IssueThumb } from "./issue-thumb";

/**
 * 정치 첫 화면의 아래쪽 — 최근 기록 → 진영별 처분 비율.
 * 위쪽(진행 중인 사안)은 서버가 바로 그린다. 여기서도 등장 애니메이션을 쓰지 않는다:
 * 예전 스코어보드는 글자가 2.5~5.5초 뒤에 떠서 첫 화면이 비어 보였다 (UX 기준 원칙 1).
 */
interface PoliticsFeedProps {
  /** 보기(view)별 점수 — 서버가 1000건으로 미리 계산해 숫자만 넘긴다 */
  scores: Record<ScoreView, ScoreResult>;
  /** 피드에 실제로 그려지는 것만 — 최신 10건 + 진영별 최신 6건의 합집합 */
  events: IssueEvent[];
}

function getRefDate(e: IssueEvent): string {
  return e.last_reported_at || e.created_at;
}

function formatRelative(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "방금";
  if (mins < 60) return `${mins}분 전`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}시간 전`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}일 전`;
  return new Date(dateStr).toLocaleDateString("ko-KR", { month: "short", day: "numeric" });
}

// ── 최근 기록 (메인 리스트) ──

function FeedCard({ event, index }: { event: IssueEvent; index: number }) {
  const colors = CAMP_COLORS[event.camp];
  const config = CATEGORY_MAP[event.category];
  // 맨 위 한 건만 글자를 키운다 — 상자·색 배경 없이 크기와 굵기로만 위계를 만든다
  const featured = index === 0;
  const summary = stripLeadingActor(event.summary ?? "", event.actor_name) || config?.label;
  const stage =
    event.criminal_stage && event.criminal_stage in CRIMINAL_STAGE_LABEL
      ? CRIMINAL_STAGE_LABEL[event.criminal_stage as CriminalStage]
      : null;
  const facts = [
    stage,
    event.coverage_count > 1 ? `${event.coverage_count}개 매체` : null,
    event.headline_days > 1 ? `${event.headline_days}일째` : null,
  ].filter(Boolean);

  return (
    <Link href={`/issues/${event.representative_issue_id}`} className="group block border-b border-line py-5">
      {/* 누가 · 어느 당 · 무슨 일 · 언제 — 한 줄 */}
      <p className="mb-2 flex flex-wrap items-center gap-x-1.5 text-caption text-fg-3">
        {event.actor_name && <span className="font-semibold text-fg-2">{event.actor_name}</span>}
        <span aria-hidden className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: colors.primary }} />
        <span>{colors.label}</span>
        {config && <span>· {config.label}</span>}
        <span className="ml-auto tabular-nums">{formatRelative(getRefDate(event))}</span>
      </p>
      <div className={featured ? "flex items-start gap-5" : undefined}>
        <div className="min-w-0 flex-1">
          <p
            className={
              featured
                ? "line-clamp-3 text-[20px] font-bold leading-[1.45] tracking-[-0.01em] text-white group-hover:underline md:text-[22px]"
                : "line-clamp-2 text-[17px] font-semibold leading-[1.5] text-white group-hover:underline"
            }
          >
            {summary}
          </p>
          {facts.length > 0 && <p className="mt-2 text-caption text-fg-3">{facts.join(" · ")}</p>}
        </div>
        {featured && config && (
          <IssueThumb
            label={config.label}
            date={getRefDate(event)}
            dot={colors.primary}
            className="h-24 w-24 md:h-28 md:w-28"
          />
        )}
      </div>
    </Link>
  );
}

// ── 진영별 최근 기록 ──

function SideFeed({ camp, events }: { camp: "blue" | "red"; events: IssueEvent[] }) {
  const colors = CAMP_COLORS[camp];

  return (
    <div>
      <p className="mb-1 flex items-center gap-2 border-b border-line pb-2.5 text-sm font-bold text-white">
        <span aria-hidden className="h-2 w-2 rounded-full" style={{ backgroundColor: colors.primary }} />
        {colors.label}
      </p>
      <ol className="m-0 list-none p-0">
        {events.map((event, i) => {
          const config = CATEGORY_MAP[event.category];
          return (
            <li key={event.id}>
              <Link href={`/issues/${event.representative_issue_id}`} className="group flex items-baseline gap-3 py-2.5">
                <span className="w-4 shrink-0 text-meta font-semibold tabular-nums text-fg-3">{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-meta leading-snug text-fg-2 group-hover:text-white">
                    {event.actor_name && <span className="font-semibold text-white">{event.actor_name} </span>}
                    {stripLeadingActor(event.summary ?? "", event.actor_name) || config?.label}
                  </span>
                  <span className="mt-0.5 block text-tiny text-fg-3">
                    {config?.label} · {formatRelative(getRefDate(event))}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>

      {events.length === 0 && <p className="py-8 text-center text-caption text-fg-2">아직 기록이 없습니다</p>}
    </div>
  );
}

// ── 진영별 처분 비율 (예전 스코어보드) — 맨 아래, 근거 목록을 본 다음에 ──

function CampRatio({ score, view, onViewChange }: { score: ScoreResult; view: ScoreView; onViewChange: (v: ScoreView) => void }) {
  return (
    <section aria-labelledby="ratio-title" className="rounded-2xl border border-line bg-card px-5 py-6 md:px-8">
      <h2 id="ratio-title" className="m-0 text-lg font-bold tracking-[-0.01em] text-white">진영별 처분 비율</h2>
      <p className="m-0 mt-1.5 text-meta leading-relaxed text-fg-3">
        기소·판결·징계 같은 공식 처분만 셉니다. 비율이 높을수록 그 진영 쪽 처분 점수가 큽니다.
      </p>

      <div className="mt-5 flex items-end justify-between gap-4">
        {(["blue", "red"] as const).map((c) => {
          const pct = c === "blue" ? score.bluePct : score.redPct;
          const count = c === "blue" ? score.blueCount : score.redCount;
          const per = c === "blue" ? score.bluePerCapita : score.redPerCapita;
          return (
            <div key={c} className={c === "red" ? "text-right" : undefined}>
              <p className="m-0 text-meta text-fg-2">{CAMP_COLORS[c].label}</p>
              <p className="m-0 mt-1 text-4xl font-bold tabular-nums leading-none md:text-5xl" style={{ color: CAMP_COLORS[c].primary }}>
                {pct}
                <span className="ml-0.5 text-lg font-normal text-fg-3">%</span>
              </p>
              <p className="m-0 mt-2 text-caption tabular-nums text-fg-3">
                처분 {count}건 · 건당 {per.toFixed(1)}점
              </p>
            </div>
          );
        })}
      </div>

      <div aria-hidden className="mt-4 flex h-1.5 gap-0.5 overflow-hidden rounded-full">
        <span className="h-full" style={{ flexGrow: score.bluePct, backgroundColor: CAMP_COLORS.blue.primary }} />
        <span className="h-full" style={{ flexGrow: score.redPct, backgroundColor: CAMP_COLORS.red.primary }} />
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <ViewTabs current={view} onChange={onViewChange} />
        <Link href="/about" className="text-meta text-fg-2 transition-colors hover:text-white">
          점수는 어떻게 매기나요? →
        </Link>
      </div>
    </section>
  );
}

// ── 정당 선택 (로그인 후 한 번) ──

const CAMP_OPTIONS: { value: DisplayCamp; label: string; desc: string; color: string }[] = [
  { value: "red", label: "국민의힘", desc: "보수", color: CAMP_COLORS.red.primary },
  { value: "blue", label: "민주당", desc: "진보", color: CAMP_COLORS.blue.primary },
  { value: "free", label: "무관", desc: "중립 / 기타", color: "rgb(var(--fg-max-rgb) / 0.5)" },
];

function CampSetupModal({ userId, onDone }: { userId: string; onDone: () => void }) {
  const [selected, setSelected] = useState<DisplayCamp | null>(null);
  const [loading, setLoading] = useState(false);

  async function save() {
    if (!selected) return;
    setLoading(true);
    await createClient().from("user_profiles").update({ display_camp: selected }).eq("id", userId);
    localStorage.setItem(`campSetupDone_${userId}`, "1");
    onDone();
  }

  function dismiss() {
    localStorage.setItem(`campSetupDone_${userId}`, "1");
    onDone();
  }

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm pb-safe"
      onClick={dismiss}
    >
      <motion.div
        initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }}
        transition={{ type: "spring", damping: 28, stiffness: 300 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-3xl border-t border-line bg-card px-6 pt-6 pb-10"
      >
        <div className="mx-auto mb-5 h-1 w-10 rounded-full bg-white/15" />
        <p className="mb-1 text-lg font-bold text-white">정치 성향을 알려주세요</p>
        <p className="mb-6 text-sm text-fg-3">진영별 비율 색상에 반영됩니다. 언제든 바꿀 수 있어요.</p>

        <div className="grid grid-cols-3 gap-2 mb-5">
          {CAMP_OPTIONS.map((opt) => (
            <button key={opt.value} onClick={() => setSelected(opt.value)}
              className={`rounded-2xl border py-4 text-center transition-all ${
                selected === opt.value ? "border-line-strong bg-raised" : "border-line bg-card hover:border-line-strong"
              }`}>
              <p className="text-sm font-semibold" style={{ color: opt.color }}>{opt.label}</p>
              <p className="mt-0.5 text-caption text-fg-3">{opt.desc}</p>
            </button>
          ))}
        </div>

        <button onClick={save} disabled={!selected || loading}
          className="w-full rounded-xl bg-raised border border-white/[0.10] py-3 text-sm font-semibold text-white hover:bg-white/12 transition-all disabled:opacity-30">
          {loading ? "저장 중..." : "선택 완료"}
        </button>
        <button onClick={dismiss} className="mt-3 w-full py-2 text-xs text-fg-3 transition-colors">
          나중에 선택하기
        </button>
      </motion.div>
    </motion.div>
  );
}

// ── 메인 ──

export function PoliticsFeed({ scores, events }: PoliticsFeedProps) {
  const [view, setView] = useState<ScoreView>("recent");
  const [campModal, setCampModal] = useState<{ userId: string } | null>(null);
  const score = scores[view];

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return;
      if (localStorage.getItem(`campSetupDone_${user.id}`)) return;
      const { data: profile } = await supabase
        .from("user_profiles").select("display_camp").eq("id", user.id).single();
      // 프로필 없거나 camp 미선택(free 기본값) 상태면 모달
      if (!profile || profile.display_camp === "free") {
        setCampModal({ userId: user.id });
      } else {
        localStorage.setItem(`campSetupDone_${user.id}`, "1");
      }
    });
  }, []);

  const sorted = [...events].sort(
    (a, b) => new Date(getRefDate(b)).getTime() - new Date(getRefDate(a)).getTime(),
  );
  const mainFeed = sorted.slice(0, 10);
  const blueSide = sorted.filter((e) => e.camp === "blue").slice(0, 6);
  const redSide = sorted.filter((e) => e.camp === "red").slice(0, 6);

  return (
    <>
      <AnimatePresence>
        {campModal && <CampSetupModal userId={campModal.userId} onDone={() => setCampModal(null)} />}
      </AnimatePresence>

      <section id="feed" aria-labelledby="feed-title" className="mt-14 scroll-mt-28">
        <div className="mb-2 flex items-end justify-between gap-4">
          <div>
            <h2 id="feed-title" className="m-0 text-xl font-bold tracking-[-0.015em] text-white">최근 기록</h2>
            <p className="m-0 mt-1 text-meta text-fg-3">처분·발언·정책 같은 하나하나의 기록. 오래 이어지는 건 위의 사안으로 묶입니다.</p>
          </div>
          <Link href="/issues" className="shrink-0 text-meta text-fg-2 transition-colors hover:text-white">
            전체 기록 →
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-8">
            {mainFeed.map((event, i) => (
              <FeedCard key={event.id} event={event} index={i} />
            ))}
            {mainFeed.length === 0 && (
              <div className="py-20 text-center text-sm text-fg-2">아직 기록이 없습니다</div>
            )}
          </div>

          <aside className="lg:col-span-4">
            <div className="space-y-10 lg:sticky lg:top-28">
              <SideFeed camp="blue" events={blueSide} />
              <SideFeed camp="red" events={redSide} />
            </div>
          </aside>
        </div>
      </section>

      <div className="mt-16">
        <CampRatio score={score} view={view} onViewChange={setView} />
      </div>

      <div className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-meta">
        <Link href="/board" className="text-fg-2 transition-colors hover:text-white">게시판 →</Link>
        <Link href="/report" className="text-fg-2 transition-colors hover:text-white">빠진 기록 제보 →</Link>
        <Link href="/explore" className="text-fg-2 transition-colors hover:text-white">기록 탐색 →</Link>
      </div>
    </>
  );
}
