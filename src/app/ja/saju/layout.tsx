import { ClarityMask } from "@/components/clarity-mask";

// 생년월일이 보이는 영역이라 Clarity 녹화에서 가린다 (/saju 와 같다)
export default function MaskedLayout({ children }: { children: React.ReactNode }) {
  return <ClarityMask>{children}</ClarityMask>;
}
