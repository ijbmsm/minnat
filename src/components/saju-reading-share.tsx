"use client";

/**
 * 풀이 한 편 공유하기 (2026-12-22) — 받는 사람이 로그인 없이 여는 풀이 페이지(/saju/view/[id]) 링크,
 * 풀이 카드 이미지(스토리 9:16 · 저장 4:5), PDF 저장.
 *
 * 일주 카드 공유(saju-page ShareModal)와 다른 점: 저건 "나는 ○○ 일주" 한 장이고, 이건 내가 받은 풀이 글 자체다.
 * 카드·PDF 에는 일주 두 글자와 풀이 글만 들어간다. 링크로 여는 풀이 페이지에는 원국 여덟 글자가 보여서
 * 생일을 짐작할 수 있다 — 시트 안내 문구가 그 차이를 그대로 말한다.
 */
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { INK, mix } from "@/lib/saju-ink";
import { track } from "@/lib/analytics";
import { kakaoEnabled, preloadKakao, shareToKakao } from "@/lib/kakao";
import { SITE_URL } from "@/lib/seo";
import { canShareImageFile, fetchBlob, isInAppBrowser, shareBlob } from "@/lib/share-image";
import { READING_TYPE_LABEL, readingCardPath, readingFileName, readingPdfPath, readingViewPath } from "@/lib/saju/reading-share";

const SANS = "var(--font-sans), sans-serif";

export function ReadingShareSheet({ readingId, type, pillar, version, mine, hasConcern = false, onClose }: {
  readingId: string;
  type: string;
  /** 일주 두 글자 (병술) — 파일 이름에만 쓴다 */
  pillar: string;
  version?: string;
  /** 내 풀이를 보내는 사람인가 (공유받은 화면에서는 저장만) */
  mine: boolean;
  /** 고민을 적고 받은 풀이 — 첫 섹션이 고민에 답하며 시작한다 */
  hasConcern?: boolean;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState<"image" | "pdf" | null>(null);
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [canFile, setCanFile] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  // 휴대폰 공유 창은 누른 직후에만 열린다 — 카드·PDF 를 시트가 열릴 때 미리 받아 둔다
  const ready = useRef<{ image?: Promise<Blob | null>; pdf?: Promise<Blob | null> }>({});
  const got = useRef<{ image?: Blob | null; pdf?: Blob | null }>({});

  const typeLabel = READING_TYPE_LABEL[type] ?? "사주 풀이";
  const props = { type, mine };
  const link = (from: string) => `${SITE_URL}${readingViewPath(readingId)}?from=${from}`;
  const imageFmt = canFile ? "tall" : "story";

  useEffect(() => {
    const file = canShareImageFile();
    setCanFile(file);
    preloadKakao();
    closeRef.current?.focus();
    if (file && !isInAppBrowser()) {
      ready.current.image = fetchBlob(readingCardPath(readingId, "tall", version)).then((b) => (got.current.image = b));
      ready.current.pdf = fetchBlob(readingPdfPath(readingId, version)).then((b) => (got.current.pdf = b));
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readingId, version]);

  async function kakao() {
    track("saju_share_kakao", { ...props, what: "reading" });
    if (!(await shareToKakao(link("kakao")))) await sendLink();
  }

  async function sendLink() {
    track("saju_share_link", { ...props, what: "reading" });
    const url = link("link");
    try {
      if (navigator.share) {
        await navigator.share({ title: `내 ${typeLabel} 풀이`, url });
      } else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch { /* 닫음 */ }
  }

  /** 받아 둔 파일이 있으면 누른 자리에서 바로 공유 창, 없으면 받고 나서(공유 창이 거절되면 내려받기) */
  async function deliver(kind: "image" | "pdf", path: string, filename: string, title: string, mime: string) {
    const now = got.current[kind];
    const blob = now ?? (ready.current[kind] ? await ready.current[kind] : null) ?? await fetchBlob(path);
    if (!blob) return "failed" as const;
    return shareBlob(blob, filename, title, mime);
  }

  async function saveImage() {
    setBusy("image"); setFailed(null);
    try {
      const path = readingCardPath(readingId, imageFmt, version);
      if (isInAppBrowser()) {
        // 카톡 안 브라우저는 파일을 못 받는다 — 그림을 새 창으로 열어 꾹 눌러 저장하게
        if (!window.open(path, "_blank")) window.location.href = path;
        track("saju_share_image", { ...props, what: "reading", via: "opened", fmt: imageFmt });
        return;
      }
      const r = await deliver("image", path, readingFileName(pillar, type, "png"), `${typeLabel} 카드`, "image/png");
      if (r === "shared" || r === "saved") track("saju_share_image", { ...props, what: "reading", via: r, fmt: imageFmt });
      if (r === "failed") setFailed("카드를 만들지 못했어요. 잠시 뒤에 다시 해 주세요.");
    } finally { setBusy(null); }
  }

  async function savePdf() {
    setBusy("pdf"); setFailed(null);
    try {
      if (isInAppBrowser()) {
        // 서버가 inline 으로 보내니 PDF 보기 화면이 뜨고, 거기서 저장할 수 있다
        const path = readingPdfPath(readingId, version);
        if (!window.open(path, "_blank")) window.location.href = path;
        track("saju_share_pdf", { ...props, via: "opened" });
        return;
      }
      const r = await deliver("pdf", readingPdfPath(readingId, version), readingFileName(pillar, type, "pdf"), `${typeLabel} 풀이`, "application/pdf");
      if (r === "shared" || r === "saved") track("saju_share_pdf", { ...props, via: r });
      if (r === "failed") setFailed("PDF를 만들지 못했어요. 잠시 뒤에 다시 해 주세요.");
    } finally { setBusy(null); }
  }

  const btn: React.CSSProperties = { width: "100%", minHeight: 50, borderRadius: 12, cursor: "pointer", fontFamily: SANS, fontSize: 15, fontWeight: 600 };
  const quiet: React.CSSProperties = { ...btn, border: `1px solid ${INK.cardLine}`, background: "transparent", color: INK.ink };
  const note: React.CSSProperties = { margin: 0, fontFamily: SANS, fontSize: 13, lineHeight: 1.6, color: INK.ink45, wordBreak: "keep-all" };

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      onClick={onClose}
      style={{ position: "fixed", inset: 0, zIndex: 50, display: "flex", alignItems: "center", justifyContent: "center", padding: 16,
        background: "rgb(0 0 0 / 0.6)", backdropFilter: "blur(4px)" }}
    >
      <motion.div
        role="dialog" aria-modal="true" aria-label={mine ? "풀이 공유하기" : "풀이 저장하기"}
        initial={{ opacity: 0, scale: 0.96, y: 8 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }}
        transition={{ duration: 0.2 }}
        onClick={(e) => e.stopPropagation()}
        style={{ width: "100%", maxWidth: 400, maxHeight: "calc(100dvh - 32px)", overflowY: "auto", borderRadius: 18,
          background: INK.bgRaise, border: `1px solid ${INK.cardLine}`, padding: "14px 16px 16px",
          boxShadow: `0 20px 50px ${mix(INK.ink, 0x30)}` }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
          <p style={{ margin: 0, fontFamily: SANS, fontSize: 17, fontWeight: 700, color: INK.ink }}>
            {mine ? `${typeLabel} 풀이 공유하기` : `${typeLabel} 풀이 저장하기`}
          </p>
          <button ref={closeRef} onClick={onClose} aria-label="닫기"
            style={{ width: 44, height: 44, marginRight: -10, border: "none", background: "transparent", color: INK.ink45, fontSize: 24, lineHeight: 1, cursor: "pointer" }}>×</button>
        </div>

        {/* 저장·스토리에 올라갈 카드 */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={readingCardPath(readingId, "story", version)} alt={`${typeLabel} 풀이 카드`}
          style={{ display: "block", margin: "0 auto 12px", maxWidth: "100%", height: "min(400px, 46dvh)", aspectRatio: "1080 / 1350",
            objectFit: "cover", borderRadius: 12, border: `1px solid ${INK.cardLine}`, background: "#0a0807" }} />

        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={saveImage} disabled={busy !== null}
              style={mine ? { ...btn, border: "none", background: INK.gold, color: INK.onGold, opacity: busy === "image" ? 0.6 : 1 } : { ...quiet, opacity: busy === "image" ? 0.6 : 1 }}>
              {busy === "image" ? "카드 만드는 중…" : canFile ? "스토리에 올리기" : "카드 이미지 저장"}
            </button>
            <button onClick={savePdf} disabled={busy !== null} style={{ ...quiet, opacity: busy === "pdf" ? 0.6 : 1 }}>
              {busy === "pdf" ? "PDF 만드는 중…" : "PDF로 저장"}
            </button>
          </div>
          <p style={{ ...note, textAlign: "center", margin: "0 0 6px" }}>카드와 PDF에는 일주 두 글자와 풀이 글만 들어가요.</p>
          {mine && kakaoEnabled && (
            <button onClick={kakao} style={{ ...btn, border: "none", background: "#FEE500", color: "#191919" }}>
              카카오톡으로 풀이 링크 보내기
            </button>
          )}
          {mine && (
            <button onClick={sendLink} style={quiet}>
              {copied ? "링크를 복사했어요" : "풀이 링크 보내기"}
            </button>
          )}
        </div>
        <div role="status" style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 4, textAlign: "center" }}>
          {failed && <p style={{ ...note, color: "var(--sj-el-fire)" }}>{failed}</p>}
          {mine && (
            <p style={note}>
              링크를 받은 사람은 로그인 없이 풀이 전체와 원국 여덟 글자를 봐요. 여덟 글자로 생일을 짐작할 수 있어요.
            </p>
          )}
          {mine && hasConcern && (
            <p style={note}>적어 둔 고민에 대한 답이 풀이 앞부분에 들어 있어요. 고민 글 자체는 보이지 않아요.</p>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
