"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { SplitScreen } from "./split-screen";
import { Nav } from "./nav";
import type { ScoreView } from "@/lib/score";
import type { ScoreResult } from "@/types";
import { CATEGORY_MAP, CAMP_COLORS, CRIMINAL_STAGE_LABEL } from "@/lib/constants";
import type { IssueEvent, CriminalStage, DisplayCamp } from "@/types";
import { createClient } from "@/lib/supabase/client";
import { stripLeadingActor } from "@/lib/actor-name";
import { ActorAvatar, CategoryIcon, CoverageDots } from "./politics-visual";

const EASE = [0.32, 0.72, 0, 1] as const;

interface HomePageProps {
  /**
   * 보기(view)별 점수 — 서버가 1000건으로 미리 계산해 숫자만 넘긴다.
   * 예전엔 1000건 전체를 클라이언트로 보내 여기서 계산했다(/politics 780KB).
   */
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

// ── 피드 아이템 (메인 리스트) ──

function FeedCard({ event, index }: { event: IssueEvent; index: number }) {
  const colors = CAMP_COLORS[event.camp];
  const config = CATEGORY_MAP[event.category];
  // 맨 위 한 건은 크게 — 목록이 한 줄짜리 글로만 늘어서지 않게 시선이 먼저 갈 곳을 만든다
  const featured = index === 0;
  const summary = stripLeadingActor(event.summary ?? '', event.actor_name) || config?.label;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.5, delay: index * 0.03, ease: EASE }}
    >
      <Link
        href={`/issues/${event.representative_issue_id}`}
        className="group relative block"
      >
        <div
          className={
            featured
              ? "mb-4 flex gap-5 rounded-3xl border p-6 transition-colors duration-300 md:p-7"
              : "flex gap-4 border-b border-line py-5 transition-colors duration-300 group-hover:bg-fg/[0.02]"
          }
          style={
            featured
              ? {
                  borderColor: `color-mix(in srgb, ${colors.primary} 28%, transparent)`,
                  backgroundImage: `radial-gradient(ellipse at 0% 0%, color-mix(in srgb, ${colors.primary} 14%, transparent) 0%, transparent 65%)`,
                }
              : undefined
          }
        >
          <ActorAvatar name={event.actor_name} color={colors.primary} category={event.category} size={featured ? 56 : 44} />

          <div className="min-w-0 flex-1">
            {/* 메타 라인 */}
            <div className="mb-1.5 flex flex-wrap items-center gap-2 text-caption">
              {event.actor_name ? (
                <span className={featured ? "text-body font-bold text-white" : "font-semibold text-white"}>{event.actor_name}</span>
              ) : null}
              <span className="font-medium" style={{ color: colors.primary }}>
                {colors.label}
              </span>
              <span className="ml-auto shrink-0 text-fg-3">{formatRelative(getRefDate(event))}</span>
            </div>

            {/* 요약 — 위에 이름을 따로 붙이므로 요약이 이름으로 시작하면 떼어낸다 */}
            <p
              className={
                featured
                  ? "line-clamp-3 text-lg font-semibold leading-[1.5] text-white md:text-xl"
                  : "line-clamp-2 text-body leading-relaxed text-fg-2 transition-colors duration-300 group-hover:text-white"
              }
            >
              {summary}
            </p>

            {/* 종류 · 단계 · 보도량 */}
            <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-tiny text-fg-3">
              {config && (
                <span
                  className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium"
                  style={{ background: `color-mix(in srgb, ${colors.primary} 12%, transparent)`, color: colors.primary }}
                >
                  <CategoryIcon category={event.category} size={12} />
                  {config.label}
                </span>
              )}
              {event.criminal_stage && (event.criminal_stage in CRIMINAL_STAGE_LABEL) && (
                <span className="rounded-full bg-red-500/10 px-2 py-0.5 font-medium text-red-500 dark:text-red-400">
                  {CRIMINAL_STAGE_LABEL[event.criminal_stage as CriminalStage]}
                </span>
              )}
              {event.coverage_count > 1 && <CoverageDots count={event.coverage_count} color={colors.primary} />}
              {event.headline_days > 1 && <span>{event.headline_days}일째</span>}
            </div>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}

// ── 사이드 피드 (진영별 요약) ──

function SideFeed({ camp, events }: { camp: "blue" | "red"; events: IssueEvent[] }) {
  const colors = CAMP_COLORS[camp];

  return (
    <div className="overflow-hidden rounded-2xl border border-line">
      {/* 정당 색 머리 — 어느 쪽 목록인지 글보다 색으로 먼저 */}
      <div
        className="flex items-center justify-between px-4 py-3"
        style={{ background: `color-mix(in srgb, ${colors.primary} 14%, transparent)`, boxShadow: `inset 0 -1px 0 color-mix(in srgb, ${colors.primary} 30%, transparent)` }}
      >
        <span className="flex items-center gap-2 text-sm font-bold text-white">
          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: colors.primary }} />
          {colors.label}
        </span>
        <span className="text-caption tabular-nums" style={{ color: colors.primary }}>
          최근 {events.length}건
        </span>
      </div>

      <div className="p-1.5">
        {events.map((event, i) => {
          const config = CATEGORY_MAP[event.category];
          return (
            <motion.div
              key={event.id}
              initial={{ opacity: 0, x: 6 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.35, delay: i * 0.03, ease: EASE }}
            >
              <Link
                href={`/issues/${event.representative_issue_id}`}
                className="group flex items-start gap-3 rounded-xl px-2.5 py-2.5 transition-colors duration-200 hover:bg-fg/[0.04]"
              >
                <span
                  className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-caption font-bold tabular-nums"
                  style={
                    i < 3
                      ? { background: colors.primary, color: "#fff" }
                      : { background: `color-mix(in srgb, ${colors.primary} 12%, transparent)`, color: colors.primary }
                  }
                >
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-meta leading-snug text-fg-2 transition-colors duration-200 group-hover:text-white">
                    {event.actor_name && (
                      <span className="font-semibold text-white">{event.actor_name} </span>
                    )}
                    {stripLeadingActor(event.summary ?? '', event.actor_name) || config?.label}
                  </p>
                  <span className="mt-1 flex items-center gap-1.5 text-tiny text-fg-3">
                    <CategoryIcon category={event.category} size={11} />
                    {config?.label} · {formatRelative(getRefDate(event))}
                  </span>
                </div>
              </Link>
            </motion.div>
          );
        })}
      </div>

      {events.length === 0 && (
        <p className="py-8 text-center text-caption text-fg-2">수집된 이슈 없음</p>
      )}
    </div>
  );
}

// ── 메인 ──

const CAMP_OPTIONS: { value: DisplayCamp; label: string; desc: string; color: string }[] = [
  { value: "red",  label: "국민의힘",     desc: "보수",        color: CAMP_COLORS.red.primary },
  { value: "blue", label: "민주당",       desc: "진보",        color: CAMP_COLORS.blue.primary },
  { value: "free", label: "무관",         desc: "중립 / 기타", color: "rgb(var(--fg-max-rgb) / 0.5)" },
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
        onClick={e => e.stopPropagation()}
        className="w-full max-w-md rounded-t-3xl border-t border-line bg-card px-6 pt-6 pb-10"
      >
        <div className="mx-auto mb-5 h-1 w-10 rounded-full bg-white/15" />
        <p className="mb-1 text-lg font-bold text-white">정치 성향을 알려주세요</p>
        <p className="mb-6 text-sm text-fg-3">진영별 스코어 색상에 반영됩니다. 언제든 바꿀 수 있어요.</p>

        <div className="grid grid-cols-3 gap-2 mb-5">
          {CAMP_OPTIONS.map(opt => (
            <button key={opt.value} onClick={() => setSelected(opt.value)}
              className={`rounded-2xl border py-4 text-center transition-all ${
                selected === opt.value
                  ? "border-line-strong bg-raised"
                  : "border-line bg-card hover:border-line-strong"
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
        <button onClick={dismiss} className="mt-3 w-full py-2 text-xs text-fg-3 hover:text-fg-3 transition-colors">
          나중에 선택하기
        </button>
      </motion.div>
    </motion.div>
  );
}

export function HomePage({ scores, events }: HomePageProps) {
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
    (a, b) => new Date(getRefDate(b)).getTime() - new Date(getRefDate(a)).getTime()
  );

  // 메인 피드: 최신 10건
  const mainFeed = sorted.slice(0, 10);
  // 사이드: 진영별 최신 6건
  const blueSide = sorted.filter((e) => e.camp === "blue").slice(0, 6);
  const redSide = sorted.filter((e) => e.camp === "red").slice(0, 6);

  return (
    <>
      <Nav />
      <AnimatePresence>
        {campModal && (
          <CampSetupModal
            userId={campModal.userId}
            onDone={() => setCampModal(null)}
          />
        )}
      </AnimatePresence>
      <main>
        {/* 스코어보드가 화면 전체를 차지해서 기사 피드가 첫 화면에 안 보인다 —
            바닥에 피드로 내려가는 버튼을 띄워 "읽을 게 있다" 는 걸 먼저 알린다 */}
        <div className="relative">
          <SplitScreen score={score} view={view} onViewChange={setView} />
          {mainFeed.length > 0 && (
            <a
              href="#feed"
              className="absolute bottom-6 left-1/2 z-10 -translate-x-1/2 rounded-full border border-line-strong bg-canvas/85 px-4 py-2 text-meta font-medium text-fg backdrop-blur transition-colors hover:text-white"
            >
              최신 이슈 {mainFeed.length}건 보기 ↓
            </a>
          )}
        </div>

        {/* ── 뉴스 피드 ── */}
        <section id="feed" className="mx-auto max-w-6xl scroll-mt-24 px-5 py-24 md:px-8">
          {/* 섹션 헤더 */}
          <motion.div
            className="mb-12 flex items-end justify-between"
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, ease: EASE }}
          >
            <div>
              <span className="mb-2 inline-block rounded-full bg-card px-3 py-1 text-tiny font-medium tracking-[0.02em] text-fg-2 uppercase">
                이슈 피드
              </span>
              <h2 className="text-3xl font-bold tracking-tight text-white">최신 이슈</h2>
            </div>
            <Link
              href="/issues"
              className="text-sm text-fg-2 transition-colors hover:text-white"
            >
              전체 보기 &rarr;
            </Link>
          </motion.div>

          {/* 2열: 메인 피드(좌) + 사이드(우) */}
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
            {/* 메인 피드 — 8칸 */}
            <div className="lg:col-span-8">
              {mainFeed.map((event, i) => (
                <FeedCard key={event.id} event={event} index={i} />
              ))}

              {mainFeed.length === 0 && (
                <div className="py-20 text-center text-sm text-fg-2">
                  수집된 이슈가 없습니다
                </div>
              )}
            </div>

            {/* 사이드바 — 4칸 */}
            <aside className="lg:col-span-4">
              <div className="sticky top-20 space-y-5">
                <SideFeed camp="blue" events={blueSide} />
                <SideFeed camp="red" events={redSide} />

                {/* 하단 링크 */}
                <div className="space-y-2 pt-4 border-t border-line">
                  <Link href="/board" className="block text-sm text-fg-2 transition-colors hover:text-white">
                    게시판 &rarr;
                  </Link>
                  <Link href="/report" className="block text-sm text-fg-2 transition-colors hover:text-white">
                    누락 기록 제보 &rarr;
                  </Link>
                  <Link href="/politicians" className="block text-sm text-fg-2 transition-colors hover:text-white">
                    정치인 &rarr;
                  </Link>
                </div>
              </div>
            </aside>
          </div>
        </section>

        <footer className="border-t border-line py-16 text-center">
          <p className="text-xs tracking-[0.02em] text-fg-2">술자리 — 사회·제도의 반응을 측정합니다</p>
          <p className="mt-2 text-caption text-fg-2">모든 점수의 근거는 투명하게 공개됩니다</p>
        </footer>
      </main>
    </>
  );
}
