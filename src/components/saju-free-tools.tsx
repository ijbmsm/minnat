import Link from "next/link";
import { INK } from "@/lib/saju-ink";

/**
 * 사주 홈 "로그인 없이 바로" — 풀이 카드 밖의 무료 도구.
 * 위의 풀이 카드(남색 비단 + 금테 그림)와 한 벌로 보이게, 도구마다 같은 화풍의 작은 그림을 붙인다.
 * 그림은 금선으로 그린 SVG 라 이미지 파일·생성 비용이 없다.
 * 검색엔진이 따라갈 내부 링크이자 사이트링크 후보이기도 하다.
 */

export type FreeToolId = "manse" | "y2027" | "group" | "dogam" | "world";

export const FREE_TOOLS: { id: FreeToolId; href: string; name: string; desc: string }[] = [
  { id: "manse", href: "/saju/manse", name: "무료 만세력", desc: "여덟 글자·십신·대운을 표로" },
  { id: "y2027", href: "/saju/2027", name: "2027 신년운세", desc: "생일만 넣으면 카드 3장" },
  { id: "group", href: "/saju/group", name: "단톡방 궁합", desc: "3~8명 궁합을 한 번에" },
  { id: "dogam", href: "/saju/dogam", name: "오늘의 운 도감", desc: "하루 한 장 일진 카드" },
  { id: "world", href: "/saju/world", name: "나라마다 다른 나", desc: "별자리·베딕·마야력, 다른 나라에서 태어났다면" },
];

// 그림 위 색 — 풀이 카드와 같은 값 (테마와 상관없이 남색 비단)
const NAVY = "#121522";
const CREAM = "#f3ead6";
const GOLD = "#d8b46a";
const GOLD_SOFT = "rgba(216, 180, 106, 0.16)";
const FRAME = "rgba(216, 180, 106, 0.42)";
const FRAME_INNER = "rgba(216, 180, 106, 0.22)";
const SEAL = "#b8322a";
const HANJA = 'var(--font-noto-serif-kr), serif';

function Art({ id }: { id: FreeToolId }) {
  const common = { stroke: GOLD, strokeWidth: 1.4, strokeLinejoin: "round" as const };
  switch (id) {
    case "manse": {
      // 네 기둥 여덟 칸 — 만세력 표 그대로
      const top = ["丙", "甲", "己", "乙"];
      const bot = ["寅", "辰", "卯", "亥"];
      return (
        <g>
          {top.map((c, i) => (
            <g key={c}>
              <rect x={13 + i * 19} y={20} width={16} height={26} rx={2.5} fill={i === 1 ? "rgba(216,180,106,0.32)" : GOLD_SOFT} stroke={GOLD} strokeWidth={1.1} />
              <text x={21 + i * 19} y={38.5} textAnchor="middle" fontSize={13} fill={CREAM} fontFamily={HANJA}>{c}</text>
              <rect x={13 + i * 19} y={50} width={16} height={26} rx={2.5} fill={GOLD_SOFT} stroke={GOLD} strokeWidth={1.1} />
              <text x={21 + i * 19} y={68.5} textAnchor="middle" fontSize={13} fill={CREAM} fontFamily={HANJA}>{bot[i]}</text>
            </g>
          ))}
          <line x1={16} y1={85} x2={84} y2={85} stroke={GOLD} strokeWidth={1} strokeDasharray="2 3" opacity={0.7} />
        </g>
      );
    }
    case "y2027":
      // 부채꼴로 펼친 카드 석 장 — 가운데가 정미년(未)
      return (
        <g>
          {[-16, 16].map((r) => (
            <rect key={r} x={35} y={22} width={30} height={44} rx={4} fill={NAVY} {...common} strokeWidth={1.1} opacity={0.85} transform={`rotate(${r} 50 78)`} />
          ))}
          <rect x={35} y={20} width={30} height={44} rx={4} fill="#1b2033" {...common} />
          <rect x={38.5} y={23.5} width={23} height={37} rx={2.5} fill="none" stroke={FRAME_INNER} strokeWidth={1} />
          <text x={50} y={48} textAnchor="middle" fontSize={17} fill={GOLD} fontFamily={HANJA}>未</text>
          <text x={50} y={86} textAnchor="middle" fontSize={11} letterSpacing={1.5} fill={CREAM} fontFamily="var(--font-ibm-plex-mono), monospace">2027</text>
        </g>
      );
    case "group": {
      // 다섯 사람이 서로 이어진 별자리
      const pts = Array.from({ length: 5 }, (_, i) => {
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
        return [50 + 28 * Math.cos(a), 52 + 28 * Math.sin(a)] as const;
      });
      const lines: React.ReactNode[] = [];
      pts.forEach((p, i) => pts.forEach((q, j) => {
        if (j > i) lines.push(<line key={`${i}-${j}`} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke={GOLD} strokeWidth={0.9} opacity={j === i + 1 || (i === 0 && j === 4) ? 0.75 : 0.32} />);
      }));
      return (
        <g>
          {lines}
          {pts.map((p, i) => (
            <circle key={i} cx={p[0]} cy={p[1]} r={7.5} fill={i === 0 ? GOLD : NAVY} stroke={GOLD} strokeWidth={1.4} />
          ))}
          <circle cx={50} cy={52} r={3} fill={SEAL} />
        </g>
      );
    }
    case "dogam":
      // 도감 카드 — 실제 카드처럼 붉은 빗금 + 命
      return (
        <g>
          <rect x={33} y={20} width={38} height={56} rx={5} fill={NAVY} {...common} strokeWidth={1.1} opacity={0.8} transform="rotate(10 52 48)" />
          <rect x={29} y={18} width={38} height={58} rx={5} fill={CREAM} stroke={SEAL} strokeWidth={1.3} />
          <rect x={29} y={18} width={38} height={58} rx={5} fill="url(#sj-ft-stripe)" />
          <text x={48} y={54} textAnchor="middle" fontSize={22} fill={SEAL} fontFamily={HANJA}>命</text>
        </g>
      );
    case "world":
      // 지구 경선·위선과 별 하나
      return (
        <g>
          <circle cx={48} cy={54} r={28} fill="none" {...common} />
          <ellipse cx={48} cy={54} rx={12} ry={28} fill="none" {...common} strokeWidth={1} opacity={0.8} />
          <line x1={48} y1={26} x2={48} y2={82} stroke={GOLD} strokeWidth={1} opacity={0.8} />
          <path d="M22 44 Q48 50 74 44 M20 54 L76 54 M22 64 Q48 58 74 64" fill="none" {...common} strokeWidth={1} opacity={0.8} />
          <path d="M78 14 L80.5 21.5 L88 24 L80.5 26.5 L78 34 L75.5 26.5 L68 24 L75.5 21.5 Z" fill={GOLD} />
          <circle cx={66} cy={12} r={1.6} fill={CREAM} />
        </g>
      );
  }
}

/** 남색 비단 + 금테 액자 안의 작은 그림 */
export function FreeToolArt({ id, size = 72 }: { id: FreeToolId; size?: number }) {
  return (
    <span aria-hidden style={{
      position: "relative", display: "block", width: size, height: size, flexShrink: 0,
      /* saju-ui: 그림 — 도구 아이콘 그림 (남색 비단 액자) */
      borderRadius: 12, overflow: "hidden", background: `radial-gradient(120% 90% at 50% 0%, #1c2236 0%, ${NAVY} 70%)`,
      border: `1px solid ${FRAME}`,
    }}>
      <svg viewBox="0 0 100 100" width={size} height={size} style={{ display: "block" }}>
        <defs>
          <pattern id="sj-ft-stripe" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="3" height="6" fill="rgba(184, 50, 42, 0.16)" />
          </pattern>
        </defs>
        <Art id={id} />
      </svg>
      <span style={{ position: "absolute", inset: 4, borderRadius: 8, border: `1px solid ${FRAME_INNER}`, pointerEvents: "none" }} />
    </span>
  );
}

const SANS = 'var(--font-sans), "Apple SD Gothic Neo", sans-serif';
const SERIF = 'var(--font-noto-serif-kr), serif';

/** "로그인 없이 바로" 목록 — 세로로 한 줄씩. columns 2 면 넓은 화면에서 두 줄로 (최근 본 풀이가 없을 때) */
export function SajuFreeTools({ columns = 1, small = false }: { columns?: 1 | 2; small?: boolean }) {
  const art = small ? 60 : 72;
  return (
    <section aria-labelledby="saju-free-tools">
      <div style={{
        display: "flex", alignItems: "center", minHeight: 44, boxSizing: "border-box",
        padding: "0 4px 4px", borderBottom: `1px solid ${INK.hair}`, marginBottom: 12,
      }}>
        <h2 id="saju-free-tools" style={{ fontFamily: SANS, fontSize: 16, fontWeight: 700, color: INK.ink, margin: 0 }}>
          로그인 없이 바로
        </h2>
      </div>
      <ul style={{
        listStyle: "none", margin: 0, padding: 0, display: "grid",
        gridTemplateColumns: columns === 2 ? "repeat(2, minmax(0, 1fr))" : "minmax(0, 1fr)",
        gap: small ? 8 : 10,
      }}>
        {FREE_TOOLS.map((t) => (
          <li key={t.href}>
            <Link href={t.href} className="sj-tool-row" style={{
              display: "flex", alignItems: "center", gap: small ? 12 : 16,
              padding: small ? 8 : 10, paddingRight: small ? 12 : 16,
              border: `1px solid ${INK.hair}`, borderRadius: 12, textDecoration: "none", minHeight: 48,
            }}>
              <FreeToolArt id={t.id} size={art} />
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontFamily: SERIF, color: INK.ink, fontSize: small ? 16 : 17, fontWeight: 600, lineHeight: 1.35 }}>{t.name}</span>
                <span style={{ display: "block", fontFamily: SANS, color: INK.ink70, fontSize: 13.5, lineHeight: 1.45, marginTop: 3, wordBreak: "keep-all" }}>{t.desc}</span>
              </span>
              <span aria-hidden style={{ color: INK.ink45, fontSize: 18, flexShrink: 0 }}>›</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
