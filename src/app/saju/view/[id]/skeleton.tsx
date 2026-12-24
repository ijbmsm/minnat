// Suspense fallback (loading.tsx 아님 — loading.tsx 는 notFound() 를 200 으로 만든다) for /saju/view/[id] — public share page
import { HanjiNote, HanjiPage } from "@/components/saju-hanji";

/** 풀이를 불러오는 동안 — 결과 화면과 같은 먹색 머리와 한지 기둥만 먼저 보인다. 깜빡이는 뼈대는 쓰지 않는다 */
export default function Skeleton() {
  return (
    <HanjiPage as="div" kicker="四柱" title="사주 풀이">
      <HanjiNote>풀이를 불러오고 있어요.</HanjiNote>
    </HanjiPage>
  );
}
