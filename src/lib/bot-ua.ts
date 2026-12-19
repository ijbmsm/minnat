// 검색·AI 봇 User-Agent 분류 — middleware 가 봇 방문을 bot_hits 에 남길 때 쓴다.
// 구체적인 이름을 먼저 둔다 (예: Google-InspectionTool 이 Googlebot 보다 먼저).
// UA 는 위조될 수 있으니 추세 확인용으로만 쓴다.

const BOTS: Array<[name: string, re: RegExp]> = [
  ["Google-InspectionTool", /Google-InspectionTool/i],
  ["GoogleOther", /GoogleOther/i],
  ["Google-Extended", /Google-Extended/i],
  ["Googlebot-Image", /Googlebot-Image/i],
  ["Googlebot", /Googlebot/i],
  ["Yeti", /\bYeti\b/i],
  ["Daum", /Daum(?:oa)?\b/i],
  ["bingbot", /bingbot/i],
  ["OAI-SearchBot", /OAI-SearchBot/i],
  ["ChatGPT-User", /ChatGPT-User/i],
  ["GPTBot", /GPTBot/i],
  ["Claude-SearchBot", /Claude-SearchBot/i],
  ["Claude-User", /Claude-User/i],
  ["ClaudeBot", /ClaudeBot/i],
  ["Perplexity-User", /Perplexity-User/i],
  ["PerplexityBot", /PerplexityBot/i],
  ["Applebot", /Applebot/i],
  ["DuckAssistBot", /DuckAssistBot/i],
  ["DuckDuckBot", /DuckDuckBot/i],
  ["meta-externalagent", /meta-externalagent/i],
  ["Amazonbot", /Amazonbot/i],
  ["CCBot", /CCBot/i],
  ["Bytespider", /Bytespider/i],
  ["YandexBot", /YandexBot/i],
];

/** 알려진 검색·AI 봇이면 이름, 아니면 null */
export function classifyBot(ua: string | null | undefined): string | null {
  if (!ua) return null;
  for (const [name, re] of BOTS) if (re.test(ua)) return name;
  return null;
}

/** 경로의 첫 조각 (빈 경로는 "home") */
export function pathSection(path: string): string {
  const seg = path.split("?")[0].split("/").filter(Boolean)[0];
  return seg ? seg.slice(0, 64) : "home";
}
