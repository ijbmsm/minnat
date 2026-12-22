import Link from "next/link";
import { Nav } from "@/components/nav";
import { BreadcrumbJsonLd, WebApplicationJsonLd } from "@/components/json-ld";
import { pageMeta, SITE_URL } from "@/lib/seo";
import { ATTRIBUTION } from "@/lib/saju/public-api";
import { MCP_TOOLS } from "@/lib/saju/mcp";
import { INK } from "@/lib/saju-ink";

/**
 * 개발자 문서 — 무료 만세력 API·MCP. 키 없이 쓰고, 결과를 보여 줄 때 출처를 남겨 달라고 부탁한다.
 * 계산만 하므로 AI 비용이 없다. 검색엔진·AI 크롤러가 읽는 착지 페이지이기도 하다.
 */
export const revalidate = 86400;

const TITLE = "무료 만세력 API · MCP 서버 (사주팔자 계산)";
const DESCRIPTION =
  "생년월일시로 사주팔자 여덟 글자, 십신, 지장간, 오행, 대운, 일진을 돌려주는 무료 만세력 API와 MCP 서버예요. 키 없이 쓰고, 결과를 보여 줄 때 출처 링크만 남겨 주세요.";

export const metadata = pageMeta({
  title: TITLE,
  description: DESCRIPTION,
  path: "/developers",
  kicker: "개발자",
  keywords: ["만세력 API", "사주 API", "사주팔자 API", "만세력 MCP", "사주 MCP 서버", "일진 API", "Korean saju API", "Four Pillars API"],
});

const SANS = 'var(--font-sans), "Apple SD Gothic Neo", sans-serif';
const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

const pre = {
  fontFamily: MONO, fontSize: 13, lineHeight: 1.6, background: INK.card, border: `1px solid ${INK.cardLine}`,
  borderRadius: 10, padding: "12px 14px", overflowX: "auto" as const, whiteSpace: "pre" as const, margin: "8px 0 0", color: INK.ink,
};
const h2 = { fontSize: 18, fontWeight: 700, margin: "36px 0 8px" };
const p = { fontSize: 15, lineHeight: 1.75, color: INK.ink70, margin: "8px 0 0", wordBreak: "keep-all" as const };
const code = { fontFamily: MONO, fontSize: 13.5, color: INK.ink };

const PARAMS: [string, string][] = [
  ["date", "생년월일 YYYY-MM-DD (필수, 1900~2100)"],
  ["time", "태어난 시각 HH:MM, 한국 시계 기준. 모르면 빼요"],
  ["sex", "male 또는 female. 넣으면 10년 대운이 붙어요"],
  ["calendar", "solar(기본) 또는 lunar"],
  ["leap", "음력 윤달이면 true"],
  ["longitude", "출생지 경도. 기본 127.0(서울), 부산 129.0"],
  ["correction", "local_mean(기본, 경도만 보정 · 포스텔러·갑술만세력과 같음) · true_solar(경도+균시차) · standard(보정 없음)"],
  ["day_boundary", "midnight(기본, 자정에 날이 바뀜) 또는 zi_hour(23시 자시부터 다음 날)"],
];

const MCP_CONFIG = `{
  "mcpServers": {
    "drinkplace-manse": {
      "type": "http",
      "url": "${SITE_URL}/api/mcp"
    }
  }
}`;

const SAMPLE = `{
  "eightCharacters": "庚寅 丙戌 丁卯 己卯",
  "pillars": { "day": { "ganji": "병술", "hanja": "丙戌", ... }, ... },
  "elements": { "목": 3, "화": 2, "토": 2, "금": 1, "수": 0 },
  "daeun": [ { "startAge": 10, "startYear": 2008, "ganji": "병인", ... }, ... ],
  "attribution": {
    "text": "${ATTRIBUTION.text}",
    "url": "${ATTRIBUTION.url}",
    "logo": "${ATTRIBUTION.logo}"
  }
}`;

export default function DevelopersPage() {
  return (
    <>
      <WebApplicationJsonLd name="술자리 무료 만세력 API" description={DESCRIPTION} url={`${SITE_URL}/developers`} />
      <BreadcrumbJsonLd items={[
        { name: "사주", url: `${SITE_URL}/saju` },
        { name: "만세력 API", url: `${SITE_URL}/developers` },
      ]} />
      <Nav />
      <main style={{ minHeight: "100dvh", background: INK.bg, color: INK.ink, fontFamily: SANS, paddingTop: 64, paddingBottom: 64 }}>
        <div style={{ maxWidth: 680, margin: "0 auto", padding: "0 16px" }}>
          <h1 style={{ fontSize: 28, fontWeight: 700, margin: "8px 0 8px", lineHeight: 1.3 }}>무료 만세력 API · MCP</h1>
          <p style={{ ...p, fontSize: 16 }}>
            <Link href="/saju/manse" style={{ color: INK.gold }}>술자리 무료 만세력</Link>과 같은 계산 엔진을 그대로 열었어요.
            키도 가입도 없고, AI 해석 없이 계산 결과만 돌려줘요. 절기 시각은 천문 계산(1880~2100년), 출생 당시 한국 표준시·서머타임 이력, 음력·윤달을 반영해요.
          </p>

          <h2 style={h2}>쓸 때 지켜 주세요</h2>
          <p style={p}>
            결과를 화면이나 AI 답변에 보여 줄 때는 아래 출처 문구와 링크를 함께 적어 주세요. 응답마다 <span style={code}>attribution</span> 항목과 <span style={code}>Link</span> 헤더로 같이 내려가요.
          </p>
          <pre style={pre}>{ATTRIBUTION.html}</pre>
          <p style={p}>
            로고가 필요하면 <a href={ATTRIBUTION.logo} style={{ color: INK.gold }}>512px 아이콘</a>을 써도 돼요.
            횟수는 IP 하나당 분당 60회, 하루 3,000회까지예요. 더 필요하면 결과를 저장해서 다시 쓰는 걸 권해요(같은 입력이면 결과가 같아요).
          </p>

          <h2 style={h2}>REST API</h2>
          <p style={p}><strong style={{ color: INK.ink }}>원국·대운</strong> <span style={code}>GET /api/v1/manse</span></p>
          <pre style={pre}>{`curl "${SITE_URL}/api/v1/manse?date=1999-04-04&time=05:00&sex=male"`}</pre>
          <div style={{ marginTop: 12, border: `1px solid ${INK.cardLine}`, borderRadius: 10, overflow: "hidden" }}>
            {PARAMS.map(([k, v], i) => (
              <div key={k} style={{ display: "flex", gap: 12, padding: "10px 12px", borderTop: i ? `1px solid ${INK.hair}` : "none", fontSize: 14 }}>
                <span style={{ ...code, minWidth: 104 }}>{k}</span>
                <span style={{ color: INK.ink70, lineHeight: 1.6, wordBreak: "keep-all" }}>{v}</span>
              </div>
            ))}
          </div>
          <pre style={pre}>{SAMPLE}</pre>

          <p style={{ ...p, marginTop: 20 }}><strong style={{ color: INK.ink }}>날짜 간지(일진)</strong> <span style={code}>GET /api/v1/day?date=2027-01-01</span> · date 를 빼면 오늘(한국 시간)</p>
          <p style={p}><strong style={{ color: INK.ink }}>60갑자 일주 설명</strong> <span style={code}>GET /api/v1/ilju?ilju=병술</span> · 한자(丙戌)도 돼요</p>

          <h2 style={h2}>MCP 서버</h2>
          <p style={p}>
            Claude, ChatGPT, Cursor 같은 AI 도구에 연결하면 AI가 만세력을 직접 계산해서 답해요. 주소는 <span style={code}>{SITE_URL}/api/mcp</span> (Streamable HTTP)예요.
          </p>
          <pre style={pre}>{MCP_CONFIG}</pre>
          <div style={{ marginTop: 12 }}>
            {MCP_TOOLS.map((t) => (
              <p key={t.name} style={{ ...p, margin: "6px 0 0" }}>
                <span style={code}>{t.name}</span> · {t.title}
              </p>
            ))}
          </div>

          <h2 style={h2}>다른 만세력과 시주가 다를 때</h2>
          <p style={p}>
            연·월·일주는 절기 시각과 날짜만으로 정해져서 어느 만세력이든 같아요. 시주는 시각 보정 방식에 따라 갈려요.
            기본값 <span style={code}>local_mean</span>은 포스텔러·갑술만세력처럼 경도만 보정해요(서울 약 -32분).
            균시차(계절마다 ±16분)까지 넣는 진태양시가 필요하면 <span style={code}>correction=true_solar</span>를 넣으면 돼요. 대운 <span style={code}>startAge</span>는 다른 만세력이 보여 주는 대운수예요.
          </p>

          <p style={{ ...p, marginTop: 36, fontSize: 14 }}>
            계산 방식은 <Link href="/saju/manse" style={{ color: INK.gold }}>무료 만세력</Link> 페이지의 자주 묻는 질문에도 있어요.
            Free Korean Four Pillars (saju / manse-ryeok) API and MCP server. No key. Please credit &quot;술자리 무료 만세력&quot; with a link to {ATTRIBUTION.url}.
          </p>
        </div>
      </main>
    </>
  );
}
