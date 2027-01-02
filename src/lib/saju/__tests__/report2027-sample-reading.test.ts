import { describe, expect, it } from 'vitest';
import { reportDataFor } from '../report2027-server';
import { validateReport } from '../report2027-prompt';
import { SAMPLE_BIRTH } from '../report2027-sample';
import { SAMPLE_PEEK_MONTH, SAMPLE_READING } from '../report2027-sample-reading';

describe('새해 운세 샘플 글 (실제로 받은 풀이)', () => {
  it('지금 계산값과 어긋나지 않는다 — 계산이 바뀌면 샘플도 다시 받는다', () => {
    const { dropped } = validateReport(SAMPLE_READING, reportDataFor({ ...SAMPLE_BIRTH, dayBoundaryRule: 'midnight' }));
    // 되풀이는 뺀다 — 처음 검사에서 채운 기본 문장이 서로 비슷한 것이라 계산과 상관없다
    expect(dropped.filter(d => !d.why.includes('되풀이'))).toEqual([]);
  });
  it('펼쳐 보이는 달이 있다', () => {
    expect(SAMPLE_READING.months.some(m => m.month === SAMPLE_PEEK_MONTH)).toBe(true);
  });
});
