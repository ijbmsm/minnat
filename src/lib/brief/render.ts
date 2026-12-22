/**
 * 정치 브리핑 메일 본문 (HTML + 텍스트). 메일 프로그램이 CSS 파일을 못 읽으니 인라인 스타일만 쓴다.
 * 데이터는 모두 escape 한다 — 기사 제목·요약은 바깥에서 온 글이다.
 * 색은 숫자·라벨 글자에만 쓴다 (왼쪽 색 테두리 카드 금지, 사용자 디자인 규칙).
 */
import type { Brief } from "./build";

export interface RenderOpts {
  baseUrl: string;
  /** 있으면 열람 픽셀·클릭 기록 주소를 붙인다 (미리보기에는 없음) */
  sendId?: string;
  /** 있으면 키워드 수정·그만 받기·결제 의사 링크를 붙인다 */
  token?: string;
  /** 사이트 안 iframe 미리보기: 링크를 바깥 창에서 연다 */
  framed?: boolean;
}

export function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function issueHref(baseUrl: string, issueId: string, sendId?: string): string {
  const path = `/issues/${encodeURIComponent(issueId)}`;
  return sendId ? `${baseUrl}/api/brief/c/${encodeURIComponent(sendId)}?to=${encodeURIComponent(path)}` : `${baseUrl}${path}`;
}

export function dayLabel(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  const wd = ["일", "월", "화", "수", "목", "금", "토"][new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${m}월 ${d}일 (${wd})`;
}

export function briefSubject(brief: Brief): string {
  const hot = brief.groups.filter((g) => g.items.length > 0).map((g) => g.keyword);
  const head = `[술자리 브리핑] ${dayLabel(brief.day)}`;
  if (brief.total === 0) return `${head} 고른 키워드에 새 소식 없음`;
  return `${head} ${hot.slice(0, 3).join("·")}${hot.length > 3 ? ` 외 ${hot.length - 3}` : ""} 등 ${brief.total}건`;
}

const C = {
  ink: "#1d1d21",
  ink2: "#4a4a52",
  ink3: "#7a7a84",
  line: "#e6e6ea",
  accent: "#1f8a5f",
  bg: "#f6f6f8",
};

export function renderBriefHtml(brief: Brief, opts: RenderOpts): string {
  const { baseUrl, sendId, token } = opts;
  const groups = brief.groups
    .map((g) => {
      const head = `<tr><td style="padding:22px 0 6px;font-size:15px;font-weight:700;color:${C.ink}">${esc(g.keyword)}
        <span style="font-weight:600;color:${g.items.length ? C.accent : C.ink3};font-size:13px;margin-left:6px">${g.items.length ? `${g.items.length}건` : "새 소식 없음"}</span></td></tr>`;
      const rows = g.items
        .map(
          (it) => `<tr><td style="padding:10px 0;border-top:1px solid ${C.line}">
          <a href="${esc(issueHref(baseUrl, it.id, sendId))}" style="color:${C.ink};text-decoration:none;font-size:15px;font-weight:600;line-height:1.5">${esc(it.title)}</a>
          ${it.line ? `<div style="color:${C.ink2};font-size:14px;line-height:1.6;margin-top:3px">${esc(it.line)}</div>` : ""}
          <div style="color:${C.ink3};font-size:12px;margin-top:4px">${it.label ? `<span style="color:${C.accent};font-weight:600">${esc(it.label)}</span> · ` : ""}${it.sources}개 매체${it.sourceName ? ` · ${esc(it.sourceName)}` : ""}</div>
        </td></tr>`,
        )
        .join("");
      return head + rows;
    })
    .join("");

  const manage = token ? `${baseUrl}/brief/m/${encodeURIComponent(token)}` : `${baseUrl}/brief`;
  const footer = token
    ? `<p style="margin:0 0 8px">체험 기간에는 무료예요. 체험이 끝나도 계속 받고 싶으면 <a href="${esc(`${manage}?ask=pay`)}" style="color:${C.accent}">여기서 알려 주세요</a>.</p>
       <p style="margin:0"><a href="${esc(manage)}" style="color:${C.ink3}">키워드 바꾸기</a> · <a href="${esc(`${manage}?ask=stop`)}" style="color:${C.ink3}">그만 받기</a></p>`
    : `<p style="margin:0"><a href="${esc(manage)}" style="color:${C.accent}">무료 체험 신청하기</a></p>`;

  const pixel = sendId
    ? `<img src="${esc(`${baseUrl}/api/brief/o/${encodeURIComponent(sendId)}`)}" width="1" height="1" alt="" style="display:block;border:0;width:1px;height:1px" />`
    : "";

  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(briefSubject(brief))}</title>${opts.framed ? '<base target="_top">' : ""}</head>
<body style="margin:0;padding:0;background:${C.bg}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.bg}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:12px;font-family:-apple-system,'Apple SD Gothic Neo','Malgun Gothic',sans-serif">
<tr><td style="padding:24px 24px 4px">
  <div style="font-size:12px;color:${C.ink3}">술자리 정치 브리핑 · ${esc(dayLabel(brief.day))}</div>
  <div style="font-size:20px;font-weight:700;color:${C.ink};margin-top:6px">어제 7시부터 오늘 7시까지 <span style="color:${C.accent}">${brief.total}건</span></div>
  <div style="font-size:13px;color:${C.ink2};margin-top:6px;line-height:1.6">검증을 통과한 기사만 모았고, 기사마다 몇 개 매체가 다뤘는지 적었어요. 평가 없이 무슨 일이 있었는지만 적어요.</div>
</td></tr>
<tr><td style="padding:0 24px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${groups}</table></td></tr>
<tr><td style="padding:24px;font-size:13px;color:${C.ink3};line-height:1.7;border-top:1px solid ${C.line}">${footer}
  <p style="margin:12px 0 0;font-size:12px">술자리 · <a href="${esc(baseUrl)}" style="color:${C.ink3}">drinkplace.kr</a></p>
</td></tr>
</table></td></tr></table>${pixel}
</body></html>`;
}

export function renderBriefText(brief: Brief, opts: RenderOpts): string {
  const lines: string[] = [`술자리 정치 브리핑 · ${dayLabel(brief.day)}`, `어제 7시부터 오늘 7시까지 ${brief.total}건`, ""];
  for (const g of brief.groups) {
    lines.push(`■ ${g.keyword} (${g.items.length ? `${g.items.length}건` : "새 소식 없음"})`);
    for (const it of g.items) {
      lines.push(`- ${it.title}`);
      if (it.line) lines.push(`  ${it.line}`);
      lines.push(`  ${[it.label, `${it.sources}개 매체`, it.sourceName].filter(Boolean).join(" · ")}`);
      lines.push(`  ${issueHref(opts.baseUrl, it.id, opts.sendId)}`);
    }
    lines.push("");
  }
  if (opts.token) {
    const manage = `${opts.baseUrl}/brief/m/${opts.token}`;
    lines.push(`계속 받고 싶으면: ${manage}?ask=pay`, `키워드 바꾸기: ${manage}`, `그만 받기: ${manage}?ask=stop`);
  }
  return lines.join("\n");
}
