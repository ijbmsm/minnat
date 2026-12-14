import { describe, it, expect } from 'vitest';
import { canonicalMap, type DupRow } from '../duplicates';

const row = (id: string, title: string, created_at: string, actor_name: string | null = '한준호', summary = ''): DupRow =>
  ({ id, title, summary, created_at, actor_name });

describe('canonicalMap', () => {
  it('같은 인물의 거의 같은 제목은 먼저 올라온 이슈로 모은다', () => {
    const m = canonicalMap([
      row('b', "청와대 \"한준호 문자 상대, 청와대 관계자 아냐\"", '2026-12-13T10:05:00Z'),
      row('a', "청와대 '한준호 문자 상대 청와대 관계자 아냐'", '2026-12-13T09:00:00Z'),
    ]);
    expect(m.get('a')).toBe('a');
    expect(m.get('b')).toBe('a');
  });

  it('인물이 다르면 제목이 비슷해도 따로 둔다', () => {
    const m = canonicalMap([
      row('a', '강유정 청문보고서 채택', '2026-12-13T09:00:00Z', '강유정'),
      row('b', '한준호 청문보고서 채택', '2026-12-13T10:00:00Z', '한준호'),
    ]);
    expect(m.get('b')).toBe('b');
  });

  it('같은 인물이라도 다른 소식은 따로 둔다', () => {
    const m = canonicalMap([
      row('a', '청문회 앞두고 여야 공방', '2026-12-13T09:00:00Z'),
      row('b', '임명 두고 여야 공방 격화', '2026-12-13T10:00:00Z'),
    ]);
    expect(m.get('b')).toBe('b');
  });

  it('48시간이 지나면 같은 제목이어도 새 대표가 된다', () => {
    const m = canonicalMap([
      row('a', '이재명 대통령 G20 정상회의 출국', '2026-12-10T00:00:00Z'),
      row('b', '이재명 대통령 G20 정상회의 출국', '2026-12-13T00:00:00Z'),
    ]);
    expect(m.get('b')).toBe('b');
  });

  it('인물이 없으면 늘 대표다', () => {
    const m = canonicalMap([
      row('a', '같은 제목', '2026-12-13T09:00:00Z', null),
      row('b', '같은 제목', '2026-12-13T10:00:00Z', null),
    ]);
    expect(m.get('a')).toBe('a');
    expect(m.get('b')).toBe('b');
  });

  it('한자 약칭(李·與)을 한글과 같게 본다', () => {
    const m = canonicalMap([
      row('a', '이 대통령, 여당 지도부와 만찬', '2026-12-13T09:00:00Z', '이재명'),
      row('b', '李 대통령, 與 지도부와 만찬', '2026-12-13T09:30:00Z', '이재명'),
    ]);
    expect(m.get('b')).toBe('a');
  });
});
