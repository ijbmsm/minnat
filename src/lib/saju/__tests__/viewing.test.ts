import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearViews, hrefWithShown, isShown, loadDraft, loadView, loginToView, openToday, todayState, parsePerson, parseView, saveDraft, saveView, viewHref, type ViewForm, type ViewPerson } from '../viewing';

const P: ViewPerson = { year: 2001, month: 1, day: 1, hour: null, minute: 0, sex: 'female', longitudeE: 127, dayBoundaryRule: 'midnight', applyHapHwa: false, loveStatus: 'married', concern: '이직' };
const F: ViewForm = { name: '', year: '2001', month: '1', day: '1', hour: '', minute: '', sex: 'female', unknownHour: true };

function memory() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } };
}
beforeEach(() => { vi.stubGlobal('sessionStorage', memory()); });

describe('결과 주소', () => {
  it('r·order 만 결과다. 아무 표시가 없으면 입력 화면', () => {
    expect(isShown(new URLSearchParams('r=1'))).toBe(true);
    expect(isShown(new URLSearchParams('order=x'))).toBe(true);
    expect(isShown(new URLSearchParams(''))).toBe(false);
    expect(isShown(new URLSearchParams('from=meta_graph'))).toBe(false);
  });
  it('광고 표식과 주문 번호는 남기고 결과 표시만 바꾼다', () => {
    expect(hrefWithShown('https://a.kr/saju/2027/report?from=meta_graph&back=1', true)).toBe('/saju/2027/report?from=meta_graph&r=1');
    expect(hrefWithShown('https://a.kr/saju/compat?r=1&order=q', false)).toBe('/saju/compat?order=q');
  });
  it('로그인 주소가 결과 주소를 들고 간다', () => {
    expect(decodeURIComponent(loginToView('love'))).toBe(`/auth/login?next=${viewHref('love')}`);
  });
});

describe('저장 칸', () => {
  it('상황과 고민까지 통째로 돌아온다', () => {
    saveView('love', { person: P });
    expect(loadView('love')?.person).toEqual(P);
  });
  it('다른 종류의 칸은 비어 있다 — 넘기지 않은 화면은 열리지 않는다', () => {
    saveView('today', { person: P });
    expect(loadView('love')).toBeNull();
  });
  it('깨진 값·이상한 생일은 null', () => {
    expect(parseView('love', '{')).toBeNull();
    expect(parseView('love', JSON.stringify({ person: { ...P, month: 13 } }))).toBeNull();
    expect(parsePerson({ ...P, sex: 'x' })).toBeNull();
    expect(parseView('invite', JSON.stringify({ form: F }))).toBeNull();
    const bad = parseView('report2027', JSON.stringify({ person: P, teaser: { score: 1, totals: [1] }, dayStem: 'x' }));
    expect(bad?.person).toEqual(P);
    expect([bad?.teaser, bad?.dayStem]).toEqual([undefined, null]);
  });
  it('저장소가 막혀 있어도 던지지 않는다', () => {
    const no = () => { throw new Error('blocked'); };
    vi.stubGlobal('sessionStorage', { getItem: no, setItem: no, removeItem: no });
    expect(() => { saveView('today', { person: P }); clearViews(); saveDraft({}); }).not.toThrow();
    expect(loadView('today')).toBeNull();
    expect(loadDraft()).toBeNull();
  });
  it('예전 화면에서 결제하러 떠난 사람의 값도 읽는다', () => {
    sessionStorage.setItem('saju:report2027:pending', JSON.stringify({ ...P, loveStatus: undefined }));
    sessionStorage.setItem('saju:report2027:love', 'married');
    expect(loadView('report2027')?.person.loveStatus).toBe('married');
    sessionStorage.setItem('saju:compat-form', JSON.stringify({ a: F, b: F, relation: 'friend', resume: true }));
    expect(loadView('compat')?.relation).toBe('friend');
  });
  it('생일을 지우면 전부 지워진다', () => {
    saveView('compat', { a: F, b: F, relation: 'lover', mode: 'both' }); saveView('today', { person: P }); saveDraft({ year: '2001' });
    clearViews();
    expect([loadView('compat'), loadView('today'), loadDraft()]).toEqual([null, null, null]);
  });
});

describe('오늘의 해설', () => {
  const day1 = new Date('2026-12-30T14:00:00Z'), day2 = new Date('2026-12-30T15:30:00Z'); // 한국 시간 23시 / 다음 날 0시 반
  const data = { cautions: [], sections: [{ title: '제목', body: '본문' }] };
  it('그날 안에는 열린 채로, 받은 글도 그대로', () => {
    openToday(P, data, day1);
    expect(todayState(P, day1)).toEqual({ open: true, kept: data });
    openToday(P, undefined, day1); // 다시 열어도 받은 글을 지우지 않는다
    expect(todayState(P, day1).kept).toEqual(data);
  });
  it('한국 날짜가 바뀌거나 다른 사람이면 닫힌다', () => {
    openToday(P, data, day1);
    expect(todayState(P, day2)).toEqual({ open: false, kept: null });
    expect(todayState({ ...P, year: 1999 }, day1).open).toBe(false);
  });
  it('저절로 열린 재방문은 해설을 열지 않는다', () => {
    saveView('today', { person: P });
    expect(todayState(P).open).toBe(false);
  });
  it('음력 입력이 통째로 돌아온다', () => {
    const form = { year: '2001', month: '4', day: '1', calType: 'lunar' as const, isLeapMonth: true, time: '08:30', unknownHour: false, sex: 'male' as const };
    saveView('manse', { form });
    expect(loadView('manse')?.form).toEqual(form);
  });
});
