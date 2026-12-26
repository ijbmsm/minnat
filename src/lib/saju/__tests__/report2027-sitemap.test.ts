import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('2027 새해 운세는 검색 지도와 llms.txt 에 있다', () => {
  it('sitemap', () => {
    const s = readFileSync(join(process.cwd(), 'src/lib/sitemap-entries.ts'), 'utf8');
    expect(s).toContain('/saju/2027/report`');
    expect(s).toContain('/saju/2027/report/sample`');
  });
  it('llms.txt', () => {
    const s = readFileSync(join(process.cwd(), 'src/app/llms.txt/route.ts'), 'utf8');
    expect(s).toContain('[2027 새해 운세](${SITE_URL}/saju/2027/report)');
  });
});
