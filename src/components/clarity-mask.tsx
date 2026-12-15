import { CLARITY_MASK } from "@/lib/clarity";

/** 이 아래 글자·숫자를 Clarity 녹화에서 가린다. 화면 배치에는 영향이 없다 (display: contents). */
export function ClarityMask({ children }: { children: React.ReactNode }) {
  return (
    <div {...CLARITY_MASK} className="contents">
      {children}
    </div>
  );
}
