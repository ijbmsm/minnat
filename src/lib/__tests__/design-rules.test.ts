import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * 디자인 규칙: 카드나 문단 왼쪽에 색 띠(굵은 왼쪽 테두리)를 두지 않는다.
 * 사용자 의견(2026-12-17) — "좌측 카드 border에 색상을 넣는 방식은 촌스럽고 AI스럽다."
 * 색은 내용으로 쓴다: 숫자·핵심어 색, 작은 점이나 라벨, 막대·비율, 옅은 배경색.
 * 1px 구분선은 칸 사이 경계와 세로 시간축(점선)에만 쓴다.
 * 사용자 의견(2026-12-17) — 답글 앞 1px 회색 선도 빼라. 답글은 들여쓰기와 '↳ 누구 말에 대한 반응' 라벨로 보인다.
 */
const SRC = join(__dirname, "..", "..");
const BANNED: RegExp[] = [
  /\bborder-l-(?:\[(?:[2-9]|\d{2,})px\]|[2-8](?![\w-]))/, // Tailwind border-l-2 … border-l-8, border-l-[3px]
  /borderLeftColor\s*:/,
  /borderLeft\s*:\s*[`'"]\s*(?:[2-9]|\d{2,})px/, // inline style 2px 이상
  /border-left\s*:\s*(?:[2-9]|\d{2,})px/, // CSS
  /\bborder-l\s+border-(?!dashed)/, // Tailwind 1px 왼쪽 실선 (답글 선 등). 시간축 점선만 허용
];

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === "__tests__") continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(tsx?|css)$/.test(name)) out.push(p);
  }
  return out;
}

describe("디자인 규칙", () => {
  it("왼쪽 색 띠 카드를 쓰지 않는다", () => {
    const hits: string[] = [];
    for (const file of walk(SRC)) {
      readFileSync(file, "utf8")
        .split("\n")
        .forEach((line, i) => {
          if (BANNED.some((re) => re.test(line))) hits.push(`${relative(SRC, file)}:${i + 1}  ${line.trim()}`);
        });
    }
    expect(hits).toEqual([]);
  });
});
