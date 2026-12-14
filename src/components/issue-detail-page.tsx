"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { Nav } from "./nav";
import { CreditSection } from "./credit-section";
import { NetScoreToggle } from "./net-score-toggle";
import type { Issue, IssueEvent, CreditEvent, Camp, EasyText, GlossaryEntry } from "@/types";
import { EasyBlock, GlossaryProvider, GlossText, useFirsts } from "./glossary";
import type { IssueFlow, FlowItem, IssueFigure } from "@/lib/data";
import { tokens, sameWord, type Relation } from "@/lib/relations";
import { CATEGORY_MAP, CAMP_COLORS, SOURCE_TIER_LABEL, CRIMINAL_STAGE_LABEL, CRIMINAL_STAGE_WEIGHT } from "@/lib/constants";
import { calculateIssueScore, calculateNetEventScore } from "@/lib/score";
import { splitParagraphs } from "@/lib/paragraphs";
import { FollowButton, CommentsSection, ReactionPoll, IssueReadTracker } from "./issue-engagement";
import type { IssueStoryLink } from "@/lib/stories";
import { track } from "@/lib/analytics";

interface IssueDetailPageProps {
  issue: Issue;
  event?: IssueEvent | null;
  credits?: CreditEvent[];
  /** 근거가 있는 앞뒤 기사·다른 쪽 반응. 없으면 null */
  flow?: IssueFlow | null;
  figures?: IssueFigure[];
  similarCasesSlot?: ReactNode;
  /** 이 기사가 들어 있는 사안 — 있으면 "처음부터 흐름 보기" 로 잇는다 */
  story?: IssueStoryLink | null;
  /** 쉽게 보기 (039) */
  easy?: EasyText | null;
  /** 이 기사 글에 나오는 낱말 풀이 */
  glossary?: GlossaryEntry[];
}

/**
 * 진영 토큰 — 스코어보드용 CAMP_COLORS 는 채도가 높아 본문 위 텍스트에 쓰면 눈이 아프다.
 * 상세 페이지는 읽는 화면이라 점/텍스트/배경/테두리를 따로 둔다.
 */
const CAMP_TOKENS: Record<Camp, { dot: string; text: string; bg: string; border: string }> = {
  blue: { dot: "#3b82f6", text: "#7aa7ff", bg: "rgba(59,130,246,.12)", border: "rgba(59,130,246,.28)" },
  red:  { dot: "#ef4444", text: "#ff8a8a", bg: "rgba(239,68,68,.12)",  border: "rgba(239,68,68,.28)"  },
};

// ── 공통 조각 ──

function SectionLabel({ children }: { children: ReactNode }) {
  return <p className="mb-5 text-[11px] font-bold tracking-[0.14em] text-[#6f6f6f]">{children}</p>;
}

function Chip({ children, color, bg, border }: { children: ReactNode; color: string; bg: string; border: string }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-[11px] py-[5px] text-xs font-semibold"
      style={{ color, backgroundColor: bg, border: `1px solid ${border}` }}
    >
      {children}
    </span>
  );
}

function Metric({ value, unit, label, color }: { value: string; unit?: string; label: string; color?: string }) {
  return (
    <div>
      <div className="flex items-baseline gap-1">
        <span className="text-[26px] font-bold tracking-[-0.02em] tabular-nums" style={{ color: color ?? "#ffffff" }}>
          {value}
        </span>
        {unit && <span className="text-[13px] font-medium text-[#8a8a8a]">{unit}</span>}
      </div>
      <p className="mt-[5px] text-xs text-[#6f6f6f]">{label}</p>
    </div>
  );
}

const shortDate = (iso: string) => {
  const d = new Date(iso);
  return `${d.getMonth() + 1}.${String(d.getDate()).padStart(2, "0")}`;
};

interface NextBranch { date: string; title: string; description?: string }

/** issue_clusters.next_branch (JSONB) — 크롤러가 넣기 전까지는 비어 있다 */
function parseNextBranch(raw: unknown): NextBranch | null {
  if (!raw || typeof raw !== "object") return null;
  const b = raw as Record<string, unknown>;
  const date = typeof b.date === "string" ? b.date : null;
  const title = typeof b.title === "string" ? b.title.trim() : "";
  if (!date || !title || Number.isNaN(new Date(date).getTime())) return null;
  return { date, title, description: typeof b.description === "string" ? b.description : undefined };
}

/** 앞선 기사·이후 기사 사이 날짜 차이를 사람이 읽는 말로 */
function gapLabel(days: number): string {
  const d = Math.abs(days);
  const when = d === 0 ? "같은 날" : d < 31 ? `${d}일` : `${Math.round(d / 30)}달`;
  if (d === 0) return when;
  return days < 0 ? `${when} 전` : `${when} 뒤`;
}

/** 다음 분기점은 지금 기사와 겹치는 말이 있을 때만 — 클러스터가 엉뚱한 일을 섞어 와서 무관한 일정이 붙곤 했다 */
function branchFits(branch: NextBranch, issue: Issue): boolean {
  const cur = tokens(`${issue.title} ${issue.summary ?? ""}`, [issue.actor_name ?? ""]);
  const b = tokens(`${branch.title} ${branch.description ?? ""}`, [issue.actor_name ?? ""]);
  return b.some((w) => w.length >= 2 && cur.some((c) => sameWord(c, w)));
}

function FlowRow({ rel, side }: { rel: Relation<FlowItem>; side?: boolean }) {
  const it = rel.item;
  const camp = it.camp ? CAMP_TOKENS[it.camp] : null;
  return (
    <Link
      href={`/issues/${it.id}`}
      onClick={() => track("issue_next_click", { issue_id: it.id, to: side ? "other_side" : rel.kind })}
      className="block rounded-xl border border-[#1c1c1f] bg-[#0e0e10] px-5 py-4 transition-[background-color,border-color,transform] duration-150 hover:translate-x-[3px] hover:border-[#31313a] hover:bg-[#16161a]"
    >
      <div className="mb-2 flex flex-wrap items-center gap-2.5">
        <span className="text-xs font-semibold tabular-nums text-[#8a8a8a]">{shortDate(it.published_at)}</span>
        <span className="text-xs text-[#5f5f5f]">{gapLabel(rel.days)}</span>
        {it.actor_name && (
          <>
            <span aria-hidden className="h-[3px] w-[3px] rounded-full bg-[#3a3a3a]" />
            <span className="text-xs font-semibold" style={{ color: camp?.text ?? "#a0a0a0" }}>{it.actor_name}</span>
          </>
        )}
      </div>
      <p className="m-0 text-base font-semibold leading-[1.45] tracking-[-0.01em] text-[#d4d4d4]">{it.title}</p>
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#7d7d7d]">
        <span className="text-[#5f5f5f]">이어진 근거</span>
        {rel.judged ? (
          // 겹치는 말이 없어 판정으로 이은 연결 — 두 기사에서 그대로 옮긴 구절을 보여준다
          <span className="text-[#a8a8a8]">
            {rel.judged.relatedQuote ? `“${rel.judged.relatedQuote}”` : "내용으로 이어짐"}
          </span>
        ) : rel.shared.slice(0, 4).map((w) => (
          <span key={w} className="rounded-full border border-[#26262b] bg-[#131316] px-2 py-[2px] text-[#a8a8a8]">{w}</span>
        ))}
        {rel.copies.length > 0 && <span className="ml-1">· 같은 내용 보도 {rel.copies.length + 1}건</span>}
      </div>
    </Link>
  );
}

/**
 * 이 기사의 앞뒤 흐름.
 * 예전 "이슈 라인"(같은 인물·범주 묶음)과 "맞불 구도"(이름이 나온 기사)는 다른 일을 섞었다.
 * 지금은 제목·요약에 같은 말이 나오는 기록만 잇고, 그 말을 근거로 함께 보여준다.
 * 근거가 약하면 보여주지 않는다 — 틀린 연결보다 빈칸이 낫다.
 */
function IssueFlowSection({ issue, flow, nextBranch }: { issue: Issue; flow: IssueFlow | null; nextBranch: NextBranch | null }) {
  const earlier = flow?.earlier ?? [];
  const later = flow?.later ?? [];
  const otherSide = flow?.otherSide ?? [];
  const branch = nextBranch && branchFits(nextBranch, issue) ? nextBranch : null;
  const hasLine = earlier.length + later.length > 0 || !!branch;

  if (!hasLine && otherSide.length === 0) {
    return (
      <section className="pt-16">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="m-0 text-sm text-[#7d7d7d]">이 일의 앞뒤 기록이 생기면 알려 드릴게요.</p>
          <FollowButton issueId={issue.id} />
        </div>
      </section>
    );
  }

  const dot = (top: number, color: string, current = false) => (
    <span
      aria-hidden
      className="absolute left-[-34px] h-[14px] w-[14px] rounded-full border-[3px] border-[#0a0a0a]"
      style={{ top, backgroundColor: color, boxShadow: current ? "0 0 0 5px rgba(232,232,232,.12)" : undefined }}
    />
  );

  return (
    <section className="pt-16">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <SectionLabel>앞뒤 흐름</SectionLabel>
          <h2 className="m-0 text-[22px] font-bold tracking-[-0.01em] text-white">이 일은 어디서 왔고 어디로 갔나</h2>
        </div>
        <FollowButton issueId={issue.id} />
      </div>

      {hasLine && (
        <ol className="relative mt-8 list-none pl-[34px]">
          <span aria-hidden className="absolute left-[6px] top-[14px] bottom-[24px] w-[2px] bg-[#232323]" />
          {earlier.map((r) => (
            <li key={r.item.id} className="relative pb-3">
              {dot(22, r.item.camp ? CAMP_TOKENS[r.item.camp].dot : "#555")}
              <FlowRow rel={r} />
            </li>
          ))}

          <li className="relative pb-3">
            {dot(24, CAMP_TOKENS[issue.camp].dot, true)}
            <div className="rounded-xl border border-[#3a3a44] bg-[#15151a] px-5 py-4">
              <div className="mb-2 flex flex-wrap items-center gap-2.5">
                <span className="text-xs font-semibold tabular-nums text-[#8a8a8a]">{shortDate(issue.published_at)}</span>
                <span className="rounded-full bg-[#e8e8e8] px-[9px] py-[3px] text-[11px] font-bold text-[#0a0a0a]">지금 보는 기사</span>
                {(flow?.sameReportCount ?? 0) > 0 && (
                  <span className="text-[11px] text-[#7d7d7d]">같은 내용 보도 {(flow?.sameReportCount ?? 0) + 1}건</span>
                )}
              </div>
              <p className="m-0 text-xl font-bold leading-[1.45] tracking-[-0.01em] text-white">{issue.title}</p>
            </div>
          </li>

          {later.map((r) => (
            <li key={r.item.id} className="relative pb-3">
              {dot(22, r.item.camp ? CAMP_TOKENS[r.item.camp].dot : "#555")}
              <FlowRow rel={r} />
            </li>
          ))}

          {/* 다음 분기점 — 날짜가 확정된 예정 일정 중 이 기사와 같은 말이 나오는 것만 */}
          {branch && (
            <li className="relative pb-3">
              <span
                aria-hidden
                className="absolute left-[-34px] top-[22px] h-[14px] w-[14px] rounded-full border-2 border-dashed border-[#3a3a3a] bg-[#0a0a0a]"
              />
              <div className="rounded-xl border border-dashed border-[#2a2a2a] px-5 py-4">
                <div className="mb-2 flex flex-wrap items-center gap-2.5">
                  <span className="text-xs font-semibold tabular-nums text-[#8a8a8a]">{shortDate(branch.date)}</span>
                  <span className="rounded-full border border-[rgba(211,162,74,.26)] bg-[rgba(211,162,74,.1)] px-[9px] py-[3px] text-[11px] font-bold text-[#d3a24a]">
                    다음 분기점
                  </span>
                </div>
                <p className="m-0 text-base font-semibold leading-[1.45] text-[#b9b9b9]">{branch.title}</p>
                {branch.description && (
                  <p className="mt-[7px] max-w-[58ch] text-sm leading-[1.65] text-[#7d7d7d]">{branch.description}</p>
                )}
              </div>
            </li>
          )}
        </ol>
      )}

      {otherSide.length > 0 && (
        <div className="mt-10">
          <p className="mb-3 text-[15px] font-bold text-[#e4e4e4]">다른 쪽 반응</p>
          <div className="flex flex-col gap-3">
            {otherSide.map((r) => <FlowRow key={r.item.id} rel={r} side />)}
          </div>
        </div>
      )}

      <p className="mt-5 text-xs leading-[1.7] text-[#5f5f5f]">
        제목·요약에 같은 말이 나오는 기록만 이었습니다. 근거가 약한 기록은 보여주지 않습니다. 입장을 요약하거나 우열을 매기지 않습니다.
      </p>
    </section>
  );
}

/** 등장 정치인 — politicians 에 있는 사람만 링크를 건다. */
function FigureSection({ figures }: { figures: IssueFigure[] }) {
  return (
    <section style={{ paddingTop: 52 }}>
      <SectionLabel>등장 정치인</SectionLabel>
      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
        {figures.map((f) => {
          const token = CAMP_TOKENS[f.camp];
          const inner = (
            <>
              <span
                aria-hidden
                className="flex h-9 w-9 flex-none items-center justify-center rounded-full text-sm font-bold"
                style={{ backgroundColor: token.bg, color: token.text }}
              >
                {f.name.slice(0, 1)}
              </span>
              <span className="min-w-0">
                <span className="flex flex-wrap items-baseline gap-2">
                  <span className="text-[15px] font-bold text-[#eaeaea]">{f.name}</span>
                  <span className="text-[11px] font-semibold" style={{ color: token.text }}>
                    {f.partyName ?? CAMP_COLORS[f.camp].label}
                  </span>
                  {f.position && <span className="text-[11px] text-[#6f6f6f]">{f.position}</span>}
                  {f.isSubject && (
                    <span className="rounded-full bg-[#1c1c1f] px-2 py-[2px] text-[10px] font-bold text-[#a8a8a8]">
                      이 기사의 주체
                    </span>
                  )}
                </span>
                <span className="mt-[3px] block truncate text-[13px] leading-[1.5] text-[#858585]">{f.roleLine}</span>
                <span className="mt-1.5 block text-xs text-[#5f5f5f]">
                  {f.totalRecords > 0 ? `전체 기록 ${f.totalRecords}건` : "기록 집계 없음"}
                  {f.id === null && " · 정치인 DB 미등록"}
                </span>
              </span>
            </>
          );
          const cls =
            "flex items-center gap-3.5 rounded-xl border border-[#1c1c1f] bg-[#0e0e0e] px-5 py-[18px]";
          return f.id ? (
            <Link
              key={f.name}
              href={`/politicians/${f.id}`}
              className={cls + " transition-colors hover:border-[#2a2a30] hover:bg-[#141418]"}
            >
              {inner}
            </Link>
          ) : (
            <div key={f.name} className={cls}>{inner}</div>
          );
        })}
      </div>
    </section>
  );
}

/** AI 분석 — 기본 접힘. 신뢰 정보(출처·교차검증)는 헤더로 빼고 여기엔 판단 과정만 둔다. */
function AiAnalysisBlock({ issue, crossNames }: { issue: Issue; crossNames: string[] }) {
  const [open, setOpen] = useState(false);
  const ai = issue.ai_analysis;
  if (!ai) return null;
  const pct = Math.round(ai.confidence * 100);

  return (
    <section className="pt-11">
      <div className="overflow-hidden rounded-[14px] border border-[#1e1e1e] bg-[#0e0e0e]">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="ai-analysis-body"
          className="flex w-full items-center gap-3 px-[22px] py-[18px] text-left transition-colors hover:bg-[#131313]"
        >
          <span className="text-xs font-bold text-[#a8a8a8]">AI 분석</span>
          <span className="text-xs text-[#6f6f6f]">
            분류 신뢰도 {pct}% · 판단 근거{crossNames.length > 0 ? " · 교차검증" : ""}
          </span>
          <span className="ml-auto shrink-0 text-xs text-[#6f6f6f]">{open ? "접기 —" : "펼치기 +"}</span>
        </button>

        {open && (
          <div id="ai-analysis-body" className="border-t border-[#1a1a1a] px-[22px] pt-1 pb-6">
            <div className="my-[22px] flex items-center gap-3.5">
              <span className="h-[3px] flex-1 overflow-hidden rounded-full bg-[#1c1c1c]">
                <span className="block h-full rounded-full bg-[#4ade80]" style={{ width: `${pct}%` }} />
              </span>
              <span className="text-[13px] tabular-nums text-[#b9b9b9]">{pct}%</span>
            </div>

            <div className="grid gap-6 [grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr))]">
              <div>
                <p className="mb-[7px] text-xs text-[#6f6f6f]">판단 근거</p>
                <p className="m-0 text-sm leading-[1.7] text-[#c4c4c4]">{ai.reasoning}</p>
              </div>
              <div>
                <p className="mb-[7px] text-xs text-[#6f6f6f]">진영 판단</p>
                <p className="m-0 text-sm leading-[1.7] text-[#c4c4c4]">{ai.camp_reasoning}</p>
              </div>
            </div>

            {ai.evidence_sentence && (
              <p className="mt-[22px] border-l-2 border-[#2a2a2a] pl-4 text-sm italic leading-[1.75] text-[#9a9a9a]">
                &ldquo;{ai.evidence_sentence}&rdquo;
              </p>
            )}

            <p className="mt-[22px] text-[13px] leading-[1.7] text-[#6f6f6f]">
              {crossNames.length > 0 && <>교차검증 매체: {crossNames.join(" · ")}. </>}
              분류와 진영 판단은 자동 분석 결과입니다.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

// ── 페이지 ──

export function IssueDetailPage({ glossary = [], ...props }: IssueDetailPageProps) {
  return (
    <GlossaryProvider glossary={glossary}>
      <IssueDetailInner {...props} />
    </GlossaryProvider>
  );
}

function LeadParagraphs({ paragraphs }: { paragraphs: string[] }) {
  const firsts = useFirsts(paragraphs);
  return (
    <>
      {paragraphs.map((p, i) => (
        <p
          key={i}
          className="m-0 leading-[1.75] text-[#dcdcdc]"
          style={{ fontSize: "clamp(18px, 2.1vw, 23px)", textWrap: "pretty" }}
        >
          <GlossText text={p} only={firsts[i]} />
        </p>
      ))}
    </>
  );
}

function IssueDetailInner({ issue, event, credits = [], flow = null, figures = [], similarCasesSlot, story = null, easy = null }: Omit<IssueDetailPageProps, "glossary">) {
  const [scoreMode, setScoreMode] = useState<"gross" | "net">("net");

  const config = CATEGORY_MAP[issue.category];
  const camp = CAMP_TOKENS[issue.camp];
  const isArchive = config?.isArchive ?? false;
  const isScored = config?.isScored ?? false;

  const netScoreData = event
    ? calculateNetEventScore(event, credits)
    : { grossScore: calculateIssueScore(issue), creditRatio: 0, netScore: calculateIssueScore(issue) };
  const score = scoreMode === "net" ? netScoreData.netScore : netScoreData.grossScore;
  const hasCredits = credits.length > 0;

  const coverageCount = event?.coverage_count ?? issue.coverage_count;
  const headlineDays = event?.headline_days ?? issue.headline_days;
  const posWeight = event?.position_weight ?? issue.position_weight;
  const criminalStage = event?.criminal_stage ?? issue.criminal_stage;
  const crossSources = event?.cross_verified_sources ?? issue.cross_verified_sources;
  const crossNames = crossSources.map((s) => s.name);

  const publishedDate = new Date(issue.published_at).toLocaleDateString("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const leadParagraphs = splitParagraphs(issue.summary);

  const scoreRows: [string, string][] = [
    ["보도 매체", `${coverageCount}개`],
    ...(criminalStage
      ? ([["형사 단계", `${CRIMINAL_STAGE_LABEL[criminalStage]} (${CRIMINAL_STAGE_WEIGHT[criminalStage]}/10)`]] as [string, string][])
      : []),
    ["지속일수", `${headlineDays}일`],
    ["직책 가중치", `×${posWeight}`],
  ];

  return (
    <>
      <Nav />
      <IssueReadTracker issueId={issue.id} category={issue.category} />

      <main className="min-h-screen bg-[#0a0a0a] px-6 pb-[120px] text-[#e8e8e8]">
        <div className="mx-auto w-full max-w-[880px]">

          {/* 뒤로 */}
          <div className="pt-28">
            <Link href="/issues" className="text-[13px] text-[#8a8a8a] transition-colors hover:text-white">
              ← 타임라인
            </Link>
          </div>

          {/* 헤더 */}
          <header className="border-b border-[#1e1e1e] pt-14 pb-11">
            <div className="mb-[22px] flex flex-wrap gap-2">
              <Chip color={camp.text} bg={camp.bg} border={camp.border}>
                <span aria-hidden className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: camp.dot }} />
                {CAMP_COLORS[issue.camp].label}
              </Chip>
              <Chip color="#a8a8a8" bg="#151515" border="#242424">
                {config?.label}
              </Chip>
              {isArchive && (
                <Chip color="#d3a24a" bg="rgba(211,162,74,.1)" border="rgba(211,162,74,.26)">
                  점수 없음 · 기록
                </Chip>
              )}
              {criminalStage && (
                <Chip color="#ff8a8a" bg="rgba(239,68,68,.12)" border="rgba(239,68,68,.28)">
                  {CRIMINAL_STAGE_LABEL[criminalStage]}
                </Chip>
              )}
            </div>

            <h1
              className="m-0 font-extrabold leading-[1.22] tracking-[-0.02em] text-white"
              style={{ fontSize: "clamp(30px, 4.4vw, 50px)", textWrap: "pretty" }}
            >
              {issue.title}
            </h1>

            {/* 출처·교차검증은 접힌 블록에 숨기지 않는다 — 신뢰 정보라 제목 바로 아래 둔다 */}
            <div className="mt-[26px] flex flex-wrap items-center gap-[18px] text-[13px] text-[#7d7d7d]">
              {issue.actor_name && <span className="font-semibold text-[#b9b9b9]">{issue.actor_name}</span>}
              <span>{publishedDate}</span>
              <span>
                {issue.source_name} <span className="text-[#5f5f5f]">({SOURCE_TIER_LABEL[issue.source_tier]})</span>
                {crossNames.length > 0 && ` · 교차검증 ${crossNames.length}곳`}
              </span>
              <a
                href={issue.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#7aa7ff] transition-opacity hover:opacity-80"
              >
                원문 보기 ↗
              </a>
              <a href="#comments" className="text-[#b9b9b9] transition-colors hover:text-white">
                의견 보기 ↓
              </a>
            </div>

            {/* 지표 */}
            <div className="mt-[34px] flex flex-wrap gap-9">
              <Metric value={String(coverageCount)} unit="개 매체" label="이 기사를 보도" />
              <Metric value={String(headlineDays)} unit="일" label="이슈 라인 지속" />
              {event && event.issue_count > 1 && (
                <Metric value={String(event.issue_count)} unit="건" label="묶인 보도" />
              )}
              {isScored && score > 0 && (
                <div>
                  <div className="flex items-baseline gap-1">
                    <span
                      className="text-[26px] font-bold tracking-[-0.02em] tabular-nums"
                      style={{ color: CAMP_COLORS[issue.camp].glow }}
                    >
                      {score.toFixed(1)}
                    </span>
                    <span className="text-[13px] font-medium text-[#8a8a8a]">/100</span>
                    {hasCredits && scoreMode === "net" && (
                      <span className="text-[13px] font-medium text-emerald-400/60">
                        ↓{Math.round(netScoreData.creditRatio * 100)}%
                      </span>
                    )}
                  </div>
                  <p className="mt-[5px] text-xs text-[#6f6f6f]">
                    {hasCredits && scoreMode === "net" ? "감경 후 점수" : "가중 점수"}
                  </p>
                </div>
              )}
            </div>

            {isScored && hasCredits && (
              <div className="mt-4">
                <NetScoreToggle mode={scoreMode} onChange={setScoreMode} />
              </div>
            )}
          </header>

          {/* 쉽게 보기 — 정치를 몰라도 이 기사가 무슨 말인지 */}
          {easy && (
            <div className="max-w-[640px] pt-10">
              <EasyBlock easy={easy} />
            </div>
          )}

          {/* 무슨 일이 있었나 */}
          {leadParagraphs.length > 0 && (
            <section style={{ paddingTop: 52, paddingBottom: 8 }}>
              <SectionLabel>무슨 일이 있었나</SectionLabel>
              <div className="space-y-5">
                <LeadParagraphs paragraphs={leadParagraphs} />
              </div>
            </section>
          )}

          {/* 사안으로 잇기 — 기사 한 건만 보고는 앞뒤 맥락을 몰라 나가기 쉽다 */}
          {story && (
            <Link
              href={`/stories/${story.slug}`}
              onClick={() => track("issue_next_click", { issue_id: issue.id, to: "story", slug: story.slug })}
              className="mt-10 block rounded-[14px] border border-[#2a2a2e] bg-[#111113] px-5 py-4 transition-colors hover:border-[#3a3a3e]"
            >
              <p className="m-0 text-[12px] font-semibold text-[#d3a24a]">
                {story.status === "closed" ? "끝난 사안" : "진행 중인 사안"} · 처음부터 흐름 보기 →
              </p>
              <p className="m-0 mt-1.5 text-[17px] font-bold leading-snug text-white">{story.title}</p>
              {story.blurb && <p className="m-0 mt-1 text-[14px] leading-relaxed text-[#9a9a9a] line-clamp-2">{story.blurb}</p>}
            </Link>
          )}

          {/* 반응 한 표 — 다 읽기 전에 나가는 사람이 많아서 본문 바로 다음에 둔다 */}
          <ReactionPoll issueId={issue.id} />

          {/* 앞뒤 흐름 + 다른 쪽 반응 — 근거(겹치는 말)가 있는 연결만 */}
          <IssueFlowSection
            issue={issue}
            flow={flow}
            nextBranch={event ? parseNextBranch((event as { next_branch?: unknown }).next_branch) : null}
          />

          {/* 등장 정치인 */}
          {figures.length > 1 && <FigureSection figures={figures} />}

          {/* 댓글 — 예전엔 맨 아래(유사 사건 뒤)라 거의 아무도 닿지 못했다 */}
          <CommentsSection issueId={issue.id} />

          {/* 점수 근거 */}
          {isScored && (
            <section style={{ paddingTop: 52 }}>
              <SectionLabel>점수 근거</SectionLabel>
              <div className="rounded-[14px] border border-[#1e1e1e] bg-[#0e0e0e] px-[22px] py-5">
                <p className="mb-5 text-[13px] leading-[1.7] text-[#6f6f6f]">
                  base = 보도량(×0.40) + 공식처리(×0.35) + 지속일수(×0.25) → ×다양도 ×직책 ×시간감쇠
                  {event && event.issue_count > 1 && ` · ${event.issue_count}개 보도를 묶은 사건 단위로 산출`}
                </p>
                <dl className="grid gap-x-9 [grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr))]">
                  {scoreRows.map(([k, v]) => (
                    <div key={k} className="flex justify-between border-b border-[#18181b] py-3">
                      <dt className="text-[13px] text-[#8a8a8a]">{k}</dt>
                      <dd className="m-0 text-[13px] tabular-nums text-[#d4d4d4]">{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              {hasCredits && (
                <div className="mt-3">
                  <CreditSection credits={credits} netScore={netScoreData} campColor={CAMP_COLORS[issue.camp].glow} />
                </div>
              )}
            </section>
          )}

          {/* 기록 안내 — 점수를 매기지 않는 카테고리의 편집 원칙 */}
          {isArchive && (
            <section style={{ paddingTop: 52 }}>
              <p className="m-0 border-l-2 border-[rgba(211,162,74,.4)] pl-4 text-[15px] leading-[1.75] text-[#9a9a9a]">
                공식 처분이 아닌 기록입니다. 점수를 매기지 않고 원문과 맥락만 보존하며, 판단은 읽는 사람의 몫입니다.
              </p>
            </section>
          )}

          {/* AI 분석 */}
          <AiAnalysisBlock issue={issue} crossNames={crossNames} />

          {/* 같은 카테고리 사건 */}
          {similarCasesSlot && <section style={{ paddingTop: 52 }}>{similarCasesSlot}</section>}

        </div>
      </main>
    </>
  );
}
