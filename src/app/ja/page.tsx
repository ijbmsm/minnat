import { permanentRedirect } from "next/navigation";

// 이 언어로는 사주만 연다
export default function Page() {
  permanentRedirect("/ja/saju");
}
