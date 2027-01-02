"use client";

import { GoogleAnalytics } from "@next/third-parties/google";
import { usePathname } from "next/navigation";
import { isPrivatePath } from "@/lib/saju/my-report";

/** 산 풀이의 주소에는 여는 열쇠가 들어 있다 — GA 는 주소를 통째로 보내므로 그 화면에서는 띄우지 않는다 */
export function PublicAnalytics({ gaId }: { gaId: string }) {
  return isPrivatePath(usePathname()) ? null : <GoogleAnalytics gaId={gaId} />;
}
