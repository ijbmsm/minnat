import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { threadsPostAt, threadsPostOn, threadsSlotsOnDay, ttiCardLines, THREADS_START } from '../threads-post';
import { TTI } from '../zodiac-year';

describe('스레드 자동 게시 글감', () => {
  const all = Array.from({ length: 72 }, (_, i) => threadsPostAt(i));

  it('72종이 전부 다르다 — 일주 60, 띠 12', () => {
    expect(new Set(all.map(p => p.text)).size).toBe(72);
    expect(all.filter(p => p.kind === 'ilju')).toHaveLength(60);
    expect(all.filter(p => p.kind === 'tti')).toHaveLength(12);
    // 일주 이름은 둘째 문단에 있다 (첫 줄은 버릇 한 줄)
    expect(new Set(all.filter(p => p.kind === 'ilju').map(p => /의 날에 태어나면 (?:[\u4e00-\u9fff]{2}\()?([가-힣]{2})\)?일주예요/.exec(p.text)?.[1])).size).toBe(60);
  });

  it('스레드 글자 한도(500) 안이고 링크는 우리 사이트 하나다', () => {
    for (const p of all) {
      expect(p.text.length).toBeLessThanOrEqual(500);
      expect(p.text.match(/https?:\/\/\S+/g)).toEqual([p.link]);
      expect(p.link.startsWith('https://drinkplace.kr/saju')).toBe(true);
      expect(p.link).toContain('from=threads');
    }
  });

  it('모든 글에 그림이 붙는다 — 띠 카드의 바탕 그림 12장은 저장소에 있다', () => {
    for (const p of all) expect(p.imageUrl.startsWith('https://drinkplace.kr/api/saju/og?')).toBe(true);
    const tti = all.filter(x => x.kind === 'tti');
    expect(new Set(tti.map(p => new URL(p.imageUrl).searchParams.get('animal'))).size).toBe(12);
    for (const p of tti) {
      expect(new URL(p.imageUrl).searchParams.get('variant')).toBe('tti');
      expect(existsSync(join(process.cwd(), 'public/saju/sumuk/tti-2027', `${new URL(p.imageUrl).searchParams.get('animal')}.jpg`))).toBe(true);
    }
  });

  // 2026-12-27 채점(agy 탈락): "내 달이 따로 나와요" 는 모호했고, 링크가 가던 띠 화면에는 생일 입력 칸이 없었다
  it('띠 글의 링크는 생일을 넣는 화면으로 가고, 끝 문장이 그 화면에서 되는 일을 말한다', () => {
    for (const p of all.filter(x => x.kind === 'tti')) {
      expect(p.link).toBe('https://drinkplace.kr/saju/2027?from=threads_tti');
      expect(p.text).toContain('생년월일을 넣으면 내 좋은 달이 따로 나와요.');
      expect(p.text).not.toContain('내 달이 따로');
      // 3회차 채점(둘 다 탈락): "같은 ○띠여도 달마다 흐름이 달라요" 는 앞뒤가 안 맞았다 — 다른 것은 달이 아니라 사람이다
      expect(p.text).toContain('사람마다 좋은 달이 달라요.');
      expect(p.text).not.toContain('달마다 흐름이 달라요');
    }
  });

  it('띠 카드 그림의 달은 글의 달과 같다', () => {
    for (const t of TTI) {
      const lines = ttiCardLines(t);
      const post = all.find(p => p.kind === 'tti' && p.imageUrl.includes(`animal=${t.slug}`))!;
      for (const m of lines.good.split(' · ')) expect(post.text).toContain(m);
      for (const m of lines.rough.split(' · ').filter(Boolean)) expect(post.text).toContain(m);
    }
  });

  it('띠 글 — 2028년 1월이 나오면 바로 다음 줄에 이유가 온다, "다음 해" 라고 쓰지 않는다', () => {
    for (const p of all.filter(x => x.kind === 'tti')) {
      expect(p.text).not.toContain('다음 해');
      const lines = p.text.split('\n');
      lines.forEach((l, i) => { if (/달은 .*2028년 1월/.test(l)) expect(lines[i + 1]).toContain('입춘 전이라'); });
      expect(p.text).toContain('2027년은 양의 해예요.');
    }
  });

  it('검토에서 뺀 말이 돌아오지 않는다', () => {
    for (const p of all) expect(p.text).not.toMatch(/깔고 앉아|손해를 끼치|자기관리|\{pair\}/);
  });

  it('이틀 연속 같은 천간이 나오지 않는다 (같은 성격 글이 이어지지 않게)', () => {
    const ilju = all.filter(p => p.kind === 'ilju').map(p => /의 날에 태어나면 (?:[\u4e00-\u9fff]{2}\()?([가-힣])[가-힣]\)?일주예요/.exec(p.text)?.[1]);
    expect(ilju.every(Boolean)).toBe(true);
    for (let i = 1; i < ilju.length; i++) expect(ilju[i]).not.toBe(ilju[i - 1]);
  });

  it('일주 글 — 첫 줄은 버릇 한 줄이고 이틀 연속 같지 않다, 넷 문단 + 링크', () => {
    const ilju = all.filter(p => p.kind === 'ilju');
    for (let i = 0; i < ilju.length; i++) {
      const paras = ilju[i].text.split('\n\n');
      expect(paras).toHaveLength(5);
      expect(paras[0]).not.toMatch(/일주/);
      expect(paras[0]).toMatch(/요\.$/);
      expect(paras[1]).toMatch(/^띠가 태어난 해의 이름이라면, 일주는 태어난 날의 이름이에요\. 예순 가지가 있고 누구나 그중 하나예요\. .+의 날에 태어나면 (..|..\(..\))일주예요\.$/);
      expect(paras[2]).toMatch(/^(..일주는|이 일주는) /);
      if (i) expect(paras[0]).not.toBe(ilju[i - 1].text.split('\n\n')[0]);
    }
  });

  it('일주 글의 맺음은 "내 일주" 로 넘어가게 쓴다 — 이미 그 일주인 사람에게만 하는 말을 쓰지 않는다', () => {
    for (const p of all.filter(x => x.kind === 'ilju')) {
      const end = p.text.split('\n\n')[3];
      expect(end).toMatch(/내 일주|내가 태어난 날의 이름|일주마다/);
      expect(end).not.toContain('같은 일주여도');
    }
  });

  it('실존 인물 이름을 넣지 않는다 (2026-12-27 사용자: "빼자. 위험")', async () => {
    const { celebsOfIlju } = await import('../ilju-celebs');
    for (const p of all.filter(x => x.kind === 'ilju')) {
      const pillar = /의 날에 태어나면 (?:[\u4e00-\u9fff]{2}\()?([가-힣]{2})\)?일주예요/.exec(p.text)![1];
      for (const c of celebsOfIlju(pillar).filter(x => x.name.length >= 2)) expect(p.text, `${pillar} ${c.name}`).not.toContain(c.name);
    }
  });

  it('말투 — "~면 돼요" 를 쓰지 않는다', () => {
    for (const p of all) expect(p.text).not.toMatch(/면 돼요/);
  });

  it('날짜로 고른다 — 첫날이 0번, 둘째 날이 1번(을축), 그 전날은 없다', () => {
    expect(threadsPostOn(THREADS_START)?.slot).toBe(0);
    expect(threadsPostOn('2026-12-27')?.slot).toBe(1);
    expect(threadsPostOn('2026-12-25')).toBeNull();
  });

  it('일주 글은 첫날부터 60갑자 순서로 하루 한 건 — 60일에 한 바퀴', () => {
    const texts: string[] = [];
    for (let d = 0; d < 60; d++) {
      const { noon, eve } = threadsSlotsOnDay(d);
      const ilju = [noon, eve].filter((x): x is number => x !== null).map(threadsPostAt).filter(p => p.kind === 'ilju');
      expect(ilju, `${d}일째`).toHaveLength(1);
      texts.push(ilju[0].text);
    }
    expect(new Set(texts).size).toBe(60);
    expect(threadsPostOn('2026-12-28', 'eve')?.text).toContain('병인일주예요');
  });

  it('A/B — 12-28 부터 열두 날은 띠 글과 일주 글을 같은 날 한 건씩, 시각을 날마다 맞바꾼다', () => {
    expect(threadsPostOn('2026-12-28', 'noon')?.text.split('\n')[0]).toBe('2027년 쥐띠, 잘 풀리는 달 셋과 조심할 달 하나');
    expect(threadsPostOn('2026-12-28', 'eve')?.kind).toBe('ilju');
    expect(threadsPostOn('2026-12-29', 'noon')?.kind).toBe('ilju');
    expect(threadsPostOn('2026-12-29', 'eve')?.kind).toBe('tti');
    const count = { noon: { ilju: 0, tti: 0 }, eve: { ilju: 0, tti: 0 } };
    const tti = new Set<string>();
    for (let d = 2; d < 14; d++) {
      const s = threadsSlotsOnDay(d);
      const noon = threadsPostAt(s.noon!), eve = threadsPostAt(s.eve!);
      expect(new Set([noon.kind, eve.kind]).size, `${d}일째`).toBe(2);
      count.noon[noon.kind]++; count.eve[eve.kind]++;
      tti.add((noon.kind === 'tti' ? noon : eve).text);
    }
    expect(count).toEqual({ noon: { ilju: 6, tti: 6 }, eve: { ilju: 6, tti: 6 } });
    expect(tti.size).toBe(12);
  });

  it('A/B 기간 밖에서는 저녁 한 건뿐이다 — 띠 글을 되풀이하지 않는다', () => {
    expect(threadsPostOn('2026-12-27', 'noon')).toBeNull();
    expect(threadsPostOn('2026-12-27', 'eve')?.slot).toBe(1);
    expect(threadsPostOn('2027-01-09', 'noon')).toBeNull();
    expect(threadsPostOn('2027-01-09', 'eve')?.kind).toBe('ilju');
    for (let d = 14; d < 200; d++) expect(threadsSlotsOnDay(d).noon, `${d}일째`).toBeNull();
  });

  it('壬申·丙申 일주는 한자를 앞에 적고 이름을 한 번만 쓴다 — 한글만으로는 다른 말로 읽힌다', () => {
    const ilju = all.filter(p => p.kind === 'ilju');
    const imsin = ilju.find(p => p.text.includes('壬申'))!, byeongsin = ilju.find(p => p.text.includes('丙申'))!;
    expect(imsin.text).toContain('壬申(임신)일주예요');
    expect(byeongsin.text).toContain('丙申(병신)일주예요');
    for (const [p, word] of [[imsin, '임신'], [byeongsin, '병신']] as const) {
      expect(p.text.split(word)).toHaveLength(2);           // 한 번만
      expect(p.text.split('\n\n')[2]).toMatch(/^이 일주는 /);
    }
    expect(ilju.filter(p => /[\u4e00-\u9fff]{2}\(/.test(p.text))).toHaveLength(2);
  });

  it('링크 표식으로 일주 글과 띠 글을 가른다', () => {
    for (const p of all) expect(p.link.endsWith(`from=threads_${p.kind}`), p.link).toBe(true);
  });
});
