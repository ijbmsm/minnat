import { Nav } from "@/components/nav";
import { DatasetJsonLd } from "@/components/json-ld";
import { SCORED_CATEGORIES, ARCHIVE_CATEGORIES, CRIMINAL_STAGE_LABEL, CRIMINAL_STAGE_WEIGHT } from "@/lib/constants";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "방법론",
  description:
    "술자리의 점수 산출 방법론, 데이터 수집 기준, 신뢰도 게이트를 전체 공개합니다.",
  path: "/about",
  kicker: "방법론",
});

export default function AboutPage() {
  return (
    <>
      <DatasetJsonLd
        name="대한민국 정치인 공식 처분 데이터"
        description="검찰·법원·윤리위·감사원·팩트체크 기관의 공식 처분 기반 정치 기록 데이터. 진영 불문 동일 기준 적용."
      />
      <Nav />
      <main className="mx-auto max-w-[680px] px-5 pt-24 pb-24">
        <h1 className="mb-2 text-3xl font-bold">방법론</h1>
        <p className="mb-12 text-sm text-fg-2">
          술자리의 모든 룰은 공개합니다. 시비 들어오면 룰로 답합니다.
        </p>

        {/* 핵심 철학 */}
        <section className="mb-12">
          <h2 className="mb-4 text-xl font-bold text-white">핵심 철학</h2>
          <div className="space-y-3 text-sm leading-relaxed text-fg-2">
            <p className="font-medium text-white">
              &quot;우리는 점수 매기지 않는다. 사회·제도의 반응을 측정만 한다.&quot;
            </p>
            <p>
              검찰이 기소했다, 법원이 유죄를 선고했다, 감사원이 적발했다 —
              이런 공식 처분만 점수화합니다. 막말, 위선, 정책 호불호는
              원문을 보존하되 점수를 매기지 않습니다.
            </p>
            <p>
              정치인 개인을 종합 평가하지 않습니다. 기록과 사안 단위로만 다룹니다.
              판단은 사용자의 몫입니다.
            </p>
          </div>
        </section>

        {/* 점수 카테고리 */}
        <section className="mb-12">
          <h2 className="mb-4 text-xl font-bold text-white">점수 카테고리 (공식 처분)</h2>
          <div className="space-y-3">
            {SCORED_CATEGORIES.map((cat) => (
              <div key={cat.key} className="rounded-xl border border-line bg-card p-4">
                <p className="text-sm font-medium text-white">{cat.label}</p>
                <p className="text-xs text-fg-2">{cat.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Archive 카테고리 */}
        <section className="mb-12">
          <h2 className="mb-4 text-xl font-bold text-white">기록 카테고리 (점수 없음)</h2>
          <p className="mb-4 text-sm text-fg-2">
            원문과 맥락을 보존하되 점수를 매기지 않습니다. 판단은 사용자의 몫입니다.
          </p>
          <div className="space-y-2">
            {ARCHIVE_CATEGORIES.map((cat) => (
              <div key={cat.key} className="flex items-center justify-between rounded-lg border border-line px-4 py-2.5">
                <span className="text-sm text-fg-2">{cat.label}</span>
                <span className="text-xs text-fg-2">{cat.description}</span>
              </div>
            ))}
          </div>
        </section>

        {/* 형사 단계 가중치 */}
        <section className="mb-12">
          <h2 className="mb-4 text-xl font-bold text-white">사법 기록 단계별 가중치</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs text-fg-2">
                  <th className="pb-2 pr-4">단계</th>
                  <th className="pb-2 pr-4 text-right">가중치</th>
                  <th className="pb-2">처리</th>
                </tr>
              </thead>
              <tbody>
                {(Object.entries(CRIMINAL_STAGE_WEIGHT) as [string, number][]).map(([stage, weight]) => (
                  <tr key={stage} className="border-b border-line">
                    <td className="py-2.5 pr-4 text-fg-2">{CRIMINAL_STAGE_LABEL[stage as keyof typeof CRIMINAL_STAGE_LABEL]}</td>
                    <td className="py-2.5 pr-4 text-right tabular-nums text-fg-2">{weight}</td>
                    <td className="py-2.5 text-xs text-fg-2">
                      {weight === 0 ? "점수 0 (UI 숨김)" : weight === 10 && stage === "pardoned" ? "점수 유지 (죄 무효 X)" : "점수 반영"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 점수 공식 — 정치 첫 화면 "점수는 어떻게 매기나요?" 가 여기로 온다 */}
        <section id="formula" className="mb-12 scroll-mt-24">
          <h2 className="mb-4 text-xl font-bold text-white">점수 공식</h2>
          <div className="rounded-xl border border-line bg-card p-5">
            <div className="space-y-2 font-mono text-sm text-fg-2">
              <p>base = 보도량(×0.40) + 공식처리단계(×0.35) + 지속일수(×0.25)</p>
              <p>score = base × 진영다양도(0.7~1.3) × 직책가중치(0.5~1.2) × 시간감쇠</p>
            </div>
            <div className="mt-4 space-y-1.5 text-xs text-fg-2">
              <p>보도량: 보도 매체 수 (1~15+ → 0~1 정규화)</p>
              <p>공식처리: 형사 = 단계별 가중치, 기타 = 기본 5/10</p>
              <p>지속일수: 첫 보도~마지막 보도 일수 (1~20+ → 0~1)</p>
              <p>진영다양도: 좌+중+우 ×1.3 / 두 진영 ×1.0 / 단독 ×0.7</p>
              <p>직책: 대통령 ×1.2 / 의원 ×0.8 / 후보 ×0.5</p>
            </div>
          </div>
        </section>

        {/* 시간 감쇠 */}
        <section className="mb-12">
          <h2 className="mb-4 text-xl font-bold text-white">시간 감쇠 (뷰별)</h2>
          <div className="space-y-2 text-sm">
            {[
              { view: "최근 30일 (Hot)", formula: "score / (경과시간+2)^1.8" },
              { view: "1년 (Recent)", formula: "score × e^(-0.005t) — 반감기 140일" },
              { view: "5년 (Mid-term)", formula: "score × max(0.3, e^(-0.002t)) — 30% floor" },
              { view: "역대 (All-time)", formula: "무감쇠" },
            ].map((item) => (
              <div key={item.view} className="flex items-center justify-between rounded-lg border border-line px-4 py-2.5">
                <span className="text-fg-2">{item.view}</span>
                <span className="font-mono text-xs text-fg-2">{item.formula}</span>
              </div>
            ))}
          </div>
        </section>

        {/* 신뢰도 게이트 */}
        <section className="mb-12">
          <h2 className="mb-4 text-xl font-bold text-white">신뢰도 게이트</h2>
          <div className="space-y-3">
            {[
              { signal: "자기 진영 매체가 자기 진영 비판 + 다수 매체", level: "HIGH" },
              { signal: "좌+중+우 매체 다양 보도", level: "HIGH" },
              { signal: "본인 공식 시인·사과", level: "HIGH" },
              { signal: "공식 기관 처분 (검찰·법원·윤리위·감사원·선관위)", level: "HIGH" },
              { signal: "다중 매체 + 물증 (영상·녹취)", level: "HIGH" },
              { signal: "반대 진영 매체 단독 보도", level: "LOW — 보류" },
            ].map((item) => (
              <div key={item.signal} className="flex items-start gap-3 rounded-lg border border-line px-4 py-2.5">
                <span className={`mt-0.5 rounded px-1.5 py-0.5 text-tiny font-bold ${
                  item.level === "HIGH" ? "bg-green-500/10 text-green-400/80" : "bg-amber-500/10 text-amber-400/80"
                }`}>
                  {item.level.split(" ")[0]}
                </span>
                <span className="text-sm text-fg-2">{item.signal}</span>
              </div>
            ))}
          </div>
        </section>

        {/* 안 하는 것 */}
        <section className="mb-12">
          <h2 className="mb-4 text-xl font-bold text-white">명시적으로 안 하는 것</h2>
          <div className="space-y-1.5">
            {[
              "정치인 개인 종합 점수",
              "정치인 랭킹 (TOP 10 등)",
              '"X당이 더 나쁘다" 결론 문구',
              "막말·위선·정책 호불호 점수화",
              "표결 점수화 (의견은 점수 X)",
              "법안 통과 자체 가점",
              "추측·평가·단정 표현",
            ].map((item, i) => (
              <div key={i} className="flex items-center gap-2 text-sm">
                <span className="text-red-400/80">✕</span>
                <span className="text-fg-2">{item}</span>
              </div>
            ))}
          </div>
        </section>

        {/* 핵심 원칙 */}
        <section>
          <h2 className="mb-4 text-xl font-bold text-white">핵심 원칙</h2>
          <div className="space-y-2">
            {[
              "사회·제도의 반응 측정 — 우리가 판단하지 않는다",
              "출처 투명 — 모든 점수에 원문 링크",
              "방법론 공개 — 가중치, 공식, 룰 전체 Git 기록",
              "양쪽 동일 기준 — 동일 처분 동일 점수",
              "의석수 보정 — 총합 + 1인당 평균 병기",
              "편향 감사 — 주간 자동 + 분기 자문위 점검",
            ].map((principle, i) => (
              <div key={i} className="flex items-start gap-3 text-sm">
                <span className="mt-0.5 text-xs tabular-nums text-fg-2">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="text-fg-2">{principle}</span>
              </div>
            ))}
          </div>
        </section>

        {/* 방문 기록 — Microsoft Clarity 약관 4.4 는 수집 사실과 Microsoft 방침 링크를 알리라고 한다 */}
        <section id="privacy" className="mt-12 scroll-mt-20">
          <h2 className="mb-4 text-xl font-bold text-white">방문 기록</h2>
          <div className="space-y-3 text-sm leading-relaxed text-fg-2">
            <p>
              사이트를 고치는 데 쓰려고 방문 기록을 모읍니다. 어떤 화면을 몇 번 봤는지 세는 자체 집계에는
              IP·생년월일·이름을 넣지 않습니다. 이와 함께 Google Analytics 와 Microsoft Clarity 를 씁니다.
            </p>
            <p>
              Clarity 는 클릭·스크롤·화면 이동을 기록해 히트맵과 화면 재생을 만듭니다. 입력칸, 사주 화면 전체,
              마이페이지, 로그인, 게시판, 정치 투표·토론·댓글은 글자를 가린 채로 기록됩니다.
              이 데이터는 Microsoft 가 수집·처리하며, 자세한 내용은{" "}
              <a
                href="https://privacy.microsoft.com/privacystatement"
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-2"
              >
                Microsoft 개인정보처리방침
              </a>
              에 있습니다.
            </p>
          </div>
        </section>
      </main>
    </>
  );
}
