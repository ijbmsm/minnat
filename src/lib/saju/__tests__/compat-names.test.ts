import { describe, it, expect } from 'vitest';
import { nameCompatText, nameCompatSections } from '../compat-names';
import { computeCompat } from '../compat-server';
import { fitSection, type FitNote } from '../writing-standard';

const p = (y: number, m: number, d: number, h: number | null, sex: 'male' | 'female') =>
  ({ year: y, month: m, day: d, hour: h, minute: 0, sex, longitudeE: 127.0, dayBoundaryRule: 'midnight' as const });

describe('궁합 글의 A·B 를 이름으로 (2026-12-24 — 이름을 넣었는데 글은 A·B 였다)', () => {
  it('받침에 맞춰 조사를 고친다', () => {
    expect(nameCompatText('A는 앞서 달리고 B는 굳히고 가요.', '하늘', '바다')).toBe('하늘은 앞서 달리고 바다는 굳히고 가요.');
    expect(nameCompatText('A가 먼저 말하면 B가 받아 줘요.', '바다', '하늘')).toBe('바다가 먼저 말하면 하늘이 받아 줘요.');
    expect(nameCompatText('A를 B와 견줘요. B로 기울어요.', '하늘', '준')).toBe('하늘을 준과 견줘요. 준으로 기울어요.');
    expect(nameCompatText('A로 기울어요.', '하늘', '준')).toBe('하늘로 기울어요.');
  });
  it('조사가 없거나 바뀌지 않는 조사는 이름만 바꾼다', () => {
    expect(nameCompatText('A에게 B는 쉼터예요. A의 추진력, B도 좋아요.', '하늘', '바다')).toBe('하늘에게 바다는 쉼터예요. 하늘의 추진력, 바다도 좋아요.');
  });
  it('"나" 는 주격에서 "내가" 가 된다', () => {
    expect(nameCompatText('A가 먼저 연락해 보세요. B는 기다려 보세요.', '나', '상대')).toBe('내가 먼저 연락해 보세요. 상대는 기다려 보세요.');
  });
  it('영어 낱말 속 글자는 건드리지 않는다', () => {
    expect(nameCompatText('MBTI 와 AB형 얘기는 A에게 맡겨요.', '하늘', '바다')).toBe('MBTI 와 AB형 얘기는 하늘에게 맡겨요.');
  });
  it('글의 A 가 누구인지 모르면(예전 저장분) 그대로 둔다 — 틀린 이름보다 A·B 가 낫다', () => {
    const secs = [{ title: 'A는 앞서 달려요', body: 'B는 기다려요.' }];
    expect(nameCompatSections(secs, undefined, '하늘', '바다')).toBe(secs);
  });
  it('글의 A 가 상대면 이름을 반대로 넣는다. 이름을 안 넣은 사람은 나·상대로 부른다', () => {
    const secs = [{ title: 'A는 앞서 달려요', body: 'B는 기다려요.' }];
    expect(nameCompatSections(secs, 'partner', '하늘', '바다')[0]).toEqual({ title: '바다는 앞서 달려요', body: '하늘은 기다려요.' });
    expect(nameCompatSections(secs, 'self', 'A', 'B')[0]).toEqual({ title: '나는 앞서 달려요', body: '상대는 기다려요.' });
  });
});

describe('궁합 글의 A 는 넣은 순서가 아니라 원국 순서로 정한다', () => {
  const x = p(1990, 5, 3, 10, 'female'), y = p(1992, 8, 21, null, 'male');
  it('순서를 바꿔 넣어도 AI 에 가는 글이 같다 — 같은 풀이를 양쪽이 같이 쓴다', () => {
    const a = computeCompat(x, y, 'lover'), b = computeCompat(y, x, 'lover');
    expect(a.user).toBe(b.user);
    expect(a.system).toBe(b.system);
    expect(a.cacheKey).toBe(b.cacheKey);
    expect(new Set([a.textA, b.textA])).toEqual(new Set(['a', 'b']));
  });
  it('서로에게 어떤 사람인지를 방향까지 적어 준다 (근거가 뒤집히던 것)', () => {
    const c = computeCompat(x, y, 'lover');
    expect(c.user).toContain('[서로에게 어떤 사람인지');
    expect(c.user).toMatch(/- A에게 B는 .+\n- B에게 A는 .+/);
  });
});

describe('해볼 것 검사 — 이유 문장 하나 때문에 칸 전체를 기본 문장으로 바꾸지 않는다', () => {
  const body = (todo: string) => `결론이에요.\n\n근거예요.\n\n${todo}`;
  it('할 일 문장 사이에 이유를 한 문장 붙여도 그대로 둔다', () => {
    const notes: FitNote[] = [];
    const todo = 'A는 첫 만남 뒤 사흘 안에 먼저 안부를 보내 보세요. B가 속도를 천천히 맞추는 쪽이라 먼저 신호를 줘야 편해져요. B는 반가운 마음을 짧은 답장으로라도 바로 표현하는 게 좋아요.';
    expect(fitSection({ label: '케미', title: '편한 사이', body: body(todo) }, notes).body.endsWith(todo)).toBe(true);
    expect(notes).toEqual([]);
  });
  // 3.0 (2026-12-25): 편에는 해볼 것이 없다 — 기본 문장으로 채우지 않는다. 세 문단은 결론·더 들여다보기·근거로 읽는다
  it('세 문단이면 그대로 두고 새 모양(lmr)으로 표시한다 — 기본 문장을 끼워 넣지 않는다', () => {
    const notes: FitNote[] = [];
    const out = fitSection({ label: '케미', title: '편한 사이', body: body('서로 편해져요.') }, notes);
    expect(out.shape).toBe('lmr');
    expect(out.body.endsWith('서로 편해져요.')).toBe(true);
    expect(notes).toEqual([]);
  });
  it('버릇대로 넷째 문단에 숙제를 붙여 오면 뗀다', () => {
    const notes: FitNote[] = [];
    const out = fitSection({ label: '케미', title: '편한 사이', body: `${body('근거 둘째예요.')}\n\nA는 먼저 연락해 보세요.` }, notes);
    expect(out.body).not.toContain('연락해 보세요');
    expect(out.body.split('\n\n')).toHaveLength(3);
    expect(notes.map(n => n.what)).toEqual(['편에 붙은 해볼 것 뗌']);
  });
});
