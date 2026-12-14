/**
 * 커뮤니티 반응 — 이 사안을 여러 공개 게시판에서 얼마나, 어떤 결로 이야기하나.
 *
 * 모든 커뮤니티를 같은 모양 카드로 같은 순서에 놓는다. 글 제목은 싣지 않고(약관),
 * 숫자·우리가 쓴 요약·원문 링크만. 성향은 판정 글 수와 함께, 표본이 작으면 숨긴다.
 */
import {
  COMMUNITY_EXCLUDED, COMMUNITY_ORDER, COMMUNITY_SOURCES, LEAN_MIN, STANCE_MIN, stanceSplit,
  type CommunityBlock, type CommunityLean, type CommunityReaction,
} from "@/lib/community-rules";

const GOV = "#5b7fbf";
const OPP = "#bf5b5b";
const MID = "#4a4a4f";

function shortDay(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("ko-KR", { month: "long", day: "numeric", timeZone: "Asia/Seoul" }).format(d);
}

function StanceBar({ gov, opp, neutral, n }: { gov: number; opp: number; neutral: number; n: number }) {
  const s = stanceSplit(gov, opp, neutral);
  if (!s) return null;
  return (
    <div className="mt-3">
      <div className="flex h-2 w-full overflow-hidden rounded-full bg-[#1c1c1f]" role="img"
        aria-label={`여권 우호 ${s.gov}%, 야권 우호 ${s.opp}%, 중립·판단 어려움 ${s.neutral}%`}>
        <span style={{ width: `${s.gov}%`, background: GOV }} />
        <span style={{ width: `${s.neutral}%`, background: MID }} />
        <span style={{ width: `${s.opp}%`, background: OPP }} />
      </div>
      <p className="m-0 mt-1.5 text-[12.5px] tabular-nums text-[#8f8f8f]">
        <span style={{ color: GOV }}>여권 우호 {s.gov}%</span>
        <span className="mx-1.5 text-[#3a3a3f]">·</span>
        중립·판단 어려움 {s.neutral}%
        <span className="mx-1.5 text-[#3a3a3f]">·</span>
        <span style={{ color: OPP }}>야권 우호 {s.opp}%</span>
        <span className="ml-1.5 text-[#5f5f5f]">(판정 글 {n}개)</span>
      </p>
    </div>
  );
}

function SourceCard({ r }: { r: CommunityReaction }) {
  const meta = COMMUNITY_SOURCES[r.source];
  return (
    <div className="rounded-2xl border border-[#1c1c1f] bg-[#0e0e10] px-5 py-4">
      <div className="flex items-baseline justify-between gap-3">
        <p className="m-0 text-[15px] font-bold text-white">
          {meta.name} <span className="font-normal text-[#6f6f6f]">{meta.board}</span>
        </p>
        <p className="m-0 shrink-0 text-[12.5px] tabular-nums text-[#8f8f8f]">
          관련 글 {r.post_count}개{r.comment_count > 0 ? ` · 댓글 ${r.comment_count}개` : ""}
        </p>
      </div>
      {r.summary && <p className="m-0 mt-2 text-[14.5px] leading-[1.7] text-[#c8c8c8] [text-wrap:pretty]">{r.summary}</p>}
      {r.show_stance ? (
        <StanceBar gov={r.pro_gov} opp={r.pro_opp} neutral={r.neutral} n={r.judged_count} />
      ) : (
        <p className="m-0 mt-2 text-[12.5px] text-[#5f5f5f]">
          {meta.ai ? `성향은 판정 글이 ${STANCE_MIN}개 이상일 때 보입니다.` : "이 사이트는 AI 처리를 막아 두어 글 수만 셉니다."}
        </p>
      )}
      {r.links.length > 0 && (
        <p className="m-0 mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[12.5px]">
          {r.links.map((l, i) => (
            <a key={l.url} href={l.url} target="_blank" rel="noopener nofollow ugc"
              className="text-[#7aa7ff] hover:underline">
              원문 {i + 1}{l.posted_at ? ` · ${shortDay(l.posted_at)}` : ""}
            </a>
          ))}
        </p>
      )}
    </div>
  );
}

function LeanRow({ l }: { l: CommunityLean }) {
  const meta = COMMUNITY_SOURCES[l.source];
  return (
    <li className="py-2.5">
      <p className="m-0 text-[13.5px] text-[#c8c8c8]">{meta.name} {meta.board}</p>
      {l.show ? (
        <StanceBar gov={l.pro_gov} opp={l.pro_opp} neutral={l.neutral} n={l.n} />
      ) : (
        <p className="m-0 mt-1 text-[12.5px] text-[#5f5f5f]">아직 정치 글이 {LEAN_MIN}개가 안 돼 보이지 않습니다.</p>
      )}
    </li>
  );
}

export function StoryCommunity({ block }: { block: CommunityBlock }) {
  const shown = new Set(block.reactions.map((r) => r.source));
  const quiet = COMMUNITY_ORDER.filter((s) => !shown.has(s));
  return (
    <section className="mt-12">
      <h2 className="m-0 text-[17px] font-bold tracking-[-0.015em] text-white">커뮤니티 반응</h2>
      <p className="m-0 mt-1 text-[13px] leading-[1.7] text-[#6f6f6f]">
        공개 게시판 글 목록을 매시간 읽어 최근 30일 동안 이 사안을 다룬 글을 셉니다. 여론조사가 아니라 몇몇 게시판의 분위기입니다.
      </p>
      <div className="mt-4 flex flex-col gap-3">
        {block.reactions.map((r) => <SourceCard key={r.source} r={r} />)}
      </div>
      {quiet.length > 0 && (
        <p className="m-0 mt-3 text-[12.5px] text-[#5f5f5f]">
          {quiet.map((s) => `${COMMUNITY_SOURCES[s].name} ${COMMUNITY_SOURCES[s].board}`).join(", ")}: 최근 관련 글 없음
        </p>
      )}

      {block.leans.length > 0 && (
        <details className="mt-4 rounded-xl border border-[#1c1c1f] px-4 py-3">
          <summary className="cursor-pointer text-[13.5px] text-[#b9b9b9]">게시판별 최근 30일 정치 글 경향</summary>
          <ul className="m-0 mt-1 list-none divide-y divide-[#17171a] p-0">
            {block.leans.map((l) => <LeanRow key={l.source} l={l} />)}
          </ul>
          <p className="m-0 mt-2 text-[12px] leading-[1.7] text-[#5f5f5f]">
            사안과 관계없이 그 게시판의 정치 글 전체를 같은 방법으로 판정한 비율입니다. 게시판 이용자 전체의 생각이 아니라 글 제목의 결입니다.
          </p>
        </details>
      )}

      <details className="mt-2 rounded-xl border border-[#1c1c1f] px-4 py-3">
        <summary className="cursor-pointer text-[13.5px] text-[#b9b9b9]">어떻게 세나 · 빠진 곳</summary>
        <div className="mt-2 text-[12.5px] leading-[1.8] text-[#8f8f8f]">
          <p className="m-0">
            각 게시판 글 제목을 AI(Claude Haiku)가 읽고 이 사안 글인지, 그리고 지금 여권(이재명 정부·더불어민주당)과
            야권(국민의힘 등) 가운데 어느 쪽에 우호적인지 판정합니다. 비꼬는 글은 뜻으로 판단하고, 애매하면 중립으로 셉니다.
            요약은 제목을 옮기지 않고 새로 쓴 문장입니다. 글 제목과 글쓴이 정보는 싣지 않으며, 제목은 판정 뒤 30일 안에 지웁니다.
          </p>
          <p className="m-0 mt-2">
            수집이 허용된 곳만 모았기 때문에 전체 여론과 다를 수 있고, 특정 성향 이용자가 많은 커뮤니티가 빠져 있을 수 있습니다.
          </p>
          <ul className="m-0 mt-2 list-none p-0">
            {COMMUNITY_EXCLUDED.map((e) => (
              <li key={e.name}><span className="text-[#b9b9b9]">{e.name}</span> — {e.why}</li>
            ))}
          </ul>
        </div>
      </details>
    </section>
  );
}
