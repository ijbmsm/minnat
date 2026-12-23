"use client";

import { useEffect, useState } from "react";
import { ReadingSectionCard, ReadingActions, NextReadings, ReadingToc, SajuUICtx } from "@/components/saju-page";
import { luckyFor } from "@/lib/saju/lucky";
import type { RichData } from "@/components/saju-rich";
import type { ReadingSection } from "@/app/api/saju/reading/route";
import { INK } from "@/lib/saju-ink";

const LABELS = ["총평", "기질", "오행", "강점", "약점", "관계", "일과 돈", "올해", "내년", "인생 흐름", "처방"];
const FILLER = "점검용 예시 문단이에요. 실제 화면에서는 이 사람 원국으로 쓴 풀이가 여기에 들어가요. 문단 길이를 실제 풀이와 비슷하게 맞추려고 문장을 몇 개 더 이어 붙였어요. 목차가 읽는 위치를 따라가는지 보려고 칸마다 높이를 둬요.";

/** 처방 섹션 예시 — 실제 풀이와 같은 모양(본문 / 근거 / 해볼 것 + 색·숫자·방향·오늘 할 것 한 줄) */
const REMEDY = [
  "지금 사주는 불과 흙이 많고 물이 적어요. 생각이 빨리 달아오르고, 한 번 정하면 쉽게 내려놓지 못하는 쪽으로 기울기 쉬워요.",
  "물은 식히고 흘려보내는 기운이라, 일정 사이에 숨 돌릴 틈을 두는 것만으로도 균형이 맞춰져요.",
  "자기 전에 오늘 한 일을 세 줄로 적어 보는 습관도 좋아. 2028년에 물 기운이 들어오기 전에 습관을 만들어 두면 흐름을 훨씬 잘 탈 수 있어.",
  "색: 검정 · 숫자: 1, 6 · 방향: 북쪽 · 오늘 할 것: 차가운 물 한 잔 마시고 20분 걸으면서 머릿속 고민을 소리 내어 말해 보기",
].join("\n\n");

const SECTIONS: ReadingSection[] = LABELS.map((label, i) => ({
  label,
  title: i === LABELS.length - 1 ? "(예시) 물 기운을 곁에 두면 흐름이 풀려요" : `(예시) ${label} 풀이 제목`,
  body: i === LABELS.length - 1 ? REMEDY : `${FILLER}\n\n${FILLER}`,
}) as ReadingSection);

/** 풀이 끝부분 점검 — 실제 결과 화면과 같은 컴포넌트를 같은 배치로 그린다 */
export function ReadingTailDemo() {
  const [m, setM] = useState(false);
  useEffect(() => {
    const q = window.matchMedia("(max-width: 899px)");
    const on = () => setM(q.matches);
    on();
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  const rich = { lucky: luckyFor("수") } as unknown as RichData;
  // 행운 카드(처방)만 그린다 — 다른 칸의 근거 그림은 원국 전체가 있어야 해서 이 화면에선 뺀다
  const cards = SECTIONS.map((s, i) => <ReadingSectionCard key={i} section={s} index={i} rich={s.label === "처방" ? rich : null} />);
  return (
    <SajuUICtx.Provider value={{ m, openDetail: () => {} }}>
      <main style={{ background: INK.bg, minHeight: "100dvh", padding: m ? "76px 14px 80px" : "96px 24px 80px" }}>
        <div style={{ maxWidth: 1100, margin: "0 auto", ["--sj-accent" as string]: "var(--sj-el-water)" }}>
          {m
            ? <div style={{ display: "flex", flexDirection: "column", gap: 12 }}><ReadingToc sections={SECTIONS} />{cards}</div>
            : <div style={{ display: "grid", gridTemplateColumns: "340px minmax(0, 1fr)", gap: 24, alignItems: "start" }}>
                <aside style={{ position: "sticky", top: 84 }}><ReadingToc sections={SECTIONS} vertical /></aside>
                <div style={{ display: "flex", flexDirection: "column", gap: 12, minWidth: 0 }}>{cards}</div>
              </div>}
          <ReadingActions showTop onShareReading={() => {}} onRefresh={() => {}} refreshCosts={false} />
          <NextReadings type="full" />
        </div>
      </main>
    </SajuUICtx.Provider>
  );
}
