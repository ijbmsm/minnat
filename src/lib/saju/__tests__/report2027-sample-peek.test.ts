import { describe, expect, it } from 'vitest';
import { samplePeek } from '@/components/saju-2027-sample-peek';
import { SAMPLE_TEXT } from '@/lib/saju/report2027-sample';

describe('결제 칸 샘플 한 단락', () => {
  it('고정 샘플의 일 분야 문장을 그대로 쓴다', () => {
    const p = samplePeek();
    expect(p.title).toBe(SAMPLE_TEXT.domains.career.title);
    expect(p.lines).toHaveLength(3);
    expect(p.lines[0]).toBe(SAMPLE_TEXT.domains.career.lines[0].t);
    expect(p.todo).toBe(SAMPLE_TEXT.domains.career.todo?.t);
  });
});
