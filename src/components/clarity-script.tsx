import Script from "next/script";
import { clarityInitScript, clarityProjectId } from "@/lib/clarity";

const CLARITY_ID = clarityProjectId(process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID);

/** Clarity 프로젝트 ID 가 있을 때만 페이지가 다 그려진 뒤 불러온다. 첫 화면 속도에 끼어들지 않는다. */
export function ClarityScript() {
  if (!CLARITY_ID) return null;
  return (
    <Script id="ms-clarity" strategy="afterInteractive">
      {clarityInitScript(CLARITY_ID)}
    </Script>
  );
}
