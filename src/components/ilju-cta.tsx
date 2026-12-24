"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { track } from "@/lib/analytics";
import { HANJI_TYPE, hanjiButton } from "@/components/saju-hanji";
import { iljuStoryPath, parseIlju } from "@/lib/saju/ilju";
import { canShareImageFile, shareImage } from "@/lib/share-image";

/** 링크를 버튼 모양으로 — 가운데 정렬 */
const asButton = (primary: boolean): React.CSSProperties => ({ ...hanjiButton(primary), display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none", whiteSpace: "normal", textAlign: "center" });

/**
 * 일주 카드 페이지의 행동 버튼 — 누른 수를 센다 (ilju_cta_click · ilju_share)
 *
 * 검색으로 "○○일주"를 찾아온 사람이 자기 일주 카드를 스토리에 올리면, 카드에 찍힌
 * drinkplace.kr 을 보고 친구가 들어온다. 광고 대신 결과물이 돌아다니게 하는 자리 (2026-12-20).
 */
export function IljuCta({ pillar }: { pillar: string }) {
  const [canFile, setCanFile] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => { track("ilju_view", { pillar }); }, [pillar]);
  useEffect(() => { setCanFile(canShareImageFile()); }, []);

  const p = parseIlju(pillar);

  async function story() {
    if (!p || busy) return;
    setBusy(true);
    setNote(null);
    const r = await shareImage(iljuStoryPath(p.stem, p.branch), `${pillar}일주-스토리.png`, `${pillar} 일주`);
    setBusy(false);
    if (r === "shared" || r === "saved") track("ilju_share", { pillar, via: r });
    if (r === "saved") setNote("이미지를 저장했어요. 스토리에 올려 보세요.");
    if (r === "failed") setNote("이미지를 못 만들었어요. 잠시 뒤 다시 눌러 주세요.");
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <Link href="/saju/full?from=ilju" onClick={() => track("ilju_cta_click", { pillar, to: "full" })} style={asButton(true)}>
        생일 넣고 내 일주 찾기
      </Link>
      <Link href="/saju/compat?mode=invite&from=ilju" onClick={() => track("ilju_cta_click", { pillar, to: "compat" })} style={asButton(false)}>
        친구랑 궁합 보기
      </Link>
      {p && (
        <button type="button" onClick={story} disabled={busy}
          style={{ ...asButton(false), cursor: busy ? "default" : "pointer", opacity: busy ? 0.6 : 1 }}>
          {busy ? "카드를 만들고 있어요" : canFile ? "내 일주라면 스토리에 카드 올리기" : "내 일주라면 스토리용 카드 저장"}
        </button>
      )}
      {note && (
        <p role="status" style={{ ...HANJI_TYPE.sub, margin: 0, textAlign: "center" }}>{note}</p>
      )}
    </div>
  );
}
