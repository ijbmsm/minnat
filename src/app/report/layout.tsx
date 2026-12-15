import { ClarityMask } from "@/components/clarity-mask";

// 생년월일·이름·로그인 정보·사용자가 쓴 글이 보이는 영역이라 Clarity 녹화에서 통째로 가린다
export default function MaskedLayout({ children }: { children: React.ReactNode }) {
  return <ClarityMask>{children}</ClarityMask>;
}
