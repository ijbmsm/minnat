/**
 * "나는 ○○ 일주" 카드 — 남에게 보여주고 싶은 내 카드.
 *
 * 광고 문구("너는 무슨 일주야?")는 넣지 않는다. 카드 주인이 "나 이런 사람"이라고
 * 내밀 수 있는 것만 싣는다: 60갑자 색 동물 이름(붉은 개), 한 줄 성격, 키워드, 찰떡 궁합.
 *
 * 디자인 세 가지 (style):
 *   a — 동물 카드: 일지 동물 그림이 주인공. 오행 색 바탕. (기본)
 *   b — 도장 카드: 한지 바탕에 붉은 낙관. 글씨 위주로 차분하게.
 *   c — 신분증 카드: 사진 자리에 동물, 항목별로 적은 증명서 꼴.
 * 크기 두 가지 (fmt):
 *   og    — 1200×630. 카톡·링크 미리보기
 *   story — 1080×1350. 카드 이미지로 저장 (인스타·프로필에 올리기 좋은 세로)
 *
 * 문구는 전부 서버가 일주 두 글자로 만든다 (아무 글이나 이미지에 찍히지 않게).
 */
import type { IljuCard } from '@/lib/saju/ilju';

export type MeStyle = 'a' | 'b' | 'c';
export type MeFmt = 'og' | 'story';

/** 어두운 바탕에서 또렷한 오행 색 */
const BRIGHT: Record<string, string> = {
  목: '#6ee7a0', 화: '#ff8a7a', 토: '#ffd166', 금: '#ece7dd', 수: '#7cc0ff',
};
/** 어두운 바탕 깊은 색 (원판·그라데이션) */
const DEEP: Record<string, string> = {
  목: '#123d2a', 화: '#4a1712', 토: '#47350c', 금: '#34312c', 수: '#0f2c4a',
};
/** 한지 위에서 읽히는 먹 오행 색 */
const INKCOL: Record<string, string> = {
  목: '#2f7a4f', 화: '#b3372a', 토: '#9a6b12', 금: '#6b6458', 수: '#2b5c94',
};
const ELEM_WORD: Record<string, string> = { 목: '나무', 화: '불', 토: '흙', 금: '쇠', 수: '물' };
const ELEM_HANJA: Record<string, string> = { 목: '木', 화: '火', 토: '土', 금: '金', 수: '水' };

const CREAM = '#fbf5e6';
const MUTED = '#a89c84';
const BG = '#120e0a';

export interface MeCardInput {
  c: IljuCard;
  style: MeStyle;
  fmt: MeFmt;
  /** 일지 동물 SVG data URI (없으면 그림 없이 그린다) */
  animal: string | null;
  display: string; // 큰 글씨 글꼴 (신라문화체)
  body: string;    // 본문 글꼴
}

/** 카드에 쓰이는 모든 글자 — 본문 글꼴을 이 글자만 잘라 받는다 */
export function meCardText(c: IljuCard): string {
  return [
    c.pillar, c.hanja, c.nickname, c.vibe, c.keywords.join(''), c.match, c.strengthShort, c.weaknessShort,
    ELEM_WORD[c.element], ELEM_HANJA[c.element], c.animal, c.image,
    '일주 찰떡궁합 기운 잘하는 것 조심할 것 닮은 특기 약점 별명 증명서 타고난 의 日柱 No. / 60 갑자 번째 중 태어난 날의 두 글자로 본 나 drinkplace.kr # · “”() , 0123456789',
  ].join('');
}

/** 별명 글자 수에 맞춘 큰 글씨 크기 — "황금 원숭이"·"검은 호랑이"(6자)가 한 줄에 들어가게 */
function nickSize(c: IljuCard, base: number): number {
  return c.nickname.length > 4 ? Math.round(base * 0.8) : base;
}

export function renderMeCard(p: MeCardInput) {
  if (p.style === 'b') return p.fmt === 'story' ? sealStory(p) : sealOg(p);
  if (p.style === 'c') return p.fmt === 'story' ? idStory(p) : idOg(p);
  return p.fmt === 'story' ? animalStory(p) : animalOg(p);
}

// ───────────────────────── a. 동물 카드 ─────────────────────────

function Disk({ c, animal, size }: { c: IljuCard; animal: string | null; size: number }) {
  const col = BRIGHT[c.element];
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      width: size, height: size, borderRadius: size,
      background: `radial-gradient(circle at 50% 40%, ${DEEP[c.element]} 0%, ${BG} 78%)`,
      border: `5px solid ${col}`,
    }}>
      {animal
        ? <img src={animal} width={size * 0.66} height={size * 0.66} alt="" />
        : <span style={{ fontSize: size * 0.45, color: col }}>{c.branch}</span>}
    </div>
  );
}

function animalStory({ c, animal, display, body }: MeCardInput) {
  const col = BRIGHT[c.element];
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%', height: '100%',
      background: `radial-gradient(ellipse at 50% 22%, ${DEEP[c.element]} 0%, ${BG} 62%)`,
      fontFamily: body, color: CREAM, padding: '64px 72px 56px',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', fontSize: 30, color: MUTED }}>
        <span>{c.hanja} 日柱</span>
        <span>No.{c.cycleNo} / 60</span>
      </div>
      <div style={{ display: 'flex', marginTop: 34 }}>
        <Disk c={c} animal={animal} size={430} />
      </div>
      <span style={{ fontFamily: display, fontSize: nickSize(c, 150), color: col, lineHeight: 1.05, marginTop: 40, whiteSpace: 'nowrap' }}>{c.nickname}</span>
      <span style={{ fontSize: 40, color: CREAM, marginTop: 14, fontWeight: 700 }}>{c.pillar} 일주</span>
      <span style={{ fontSize: 44, lineHeight: 1.45, marginTop: 36, textAlign: 'center', wordBreak: 'keep-all', maxWidth: 860, fontWeight: 700 }}>
        {c.vibe}
      </span>
      <div style={{ display: 'flex', gap: 14, marginTop: 30 }}>
        {c.keywords.map((k) => (
          <span key={k} style={{ fontSize: 32, color: col, border: `2px solid ${col}88`, borderRadius: 100, padding: '8px 24px' }}>#{k}</span>
        ))}
      </div>
      <div style={{ display: 'flex', flex: 1 }} />
      <div style={{ display: 'flex', width: '100%', borderTop: '2px solid #ffffff1f', paddingTop: 26 }}>
        <Cell k="타고난 기운" v={`${ELEM_WORD[c.element]} ${ELEM_HANJA[c.element]}`} />
        <Cell k="찰떡 궁합" v={`${c.match} 일주`} mid />
        <Cell k="닮은 것" v={c.image} />
      </div>
      <span style={{ fontSize: 24, color: '#6f6657', marginTop: 26 }}>drinkplace.kr</span>
    </div>
  );
}

function Cell({ k, v, mid }: { k: string; v: string; mid?: boolean }) {
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1,
      borderLeft: mid ? '2px solid #ffffff1f' : 'none', borderRight: mid ? '2px solid #ffffff1f' : 'none',
    }}>
      <span style={{ fontSize: 26, color: MUTED }}>{k}</span>
      <span style={{ fontSize: 38, color: CREAM, marginTop: 6, fontWeight: 700 }}>{v}</span>
    </div>
  );
}

function animalOg({ c, animal, display, body }: MeCardInput) {
  const col = BRIGHT[c.element];
  return (
    <div style={{
      display: 'flex', width: '100%', height: '100%', alignItems: 'center',
      background: `radial-gradient(ellipse at 22% 50%, ${DEEP[c.element]} 0%, ${BG} 60%)`,
      fontFamily: body, color: CREAM, padding: '0 70px 0 64px',
    }}>
      <Disk c={c} animal={animal} size={410} />
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, marginLeft: 56 }}>
        <span style={{ fontSize: 30, color: MUTED }}>{c.pillar} 일주 · {c.hanja}</span>
        <span style={{ fontFamily: display, fontSize: nickSize(c, 132), color: col, lineHeight: 1.05, marginTop: 10, whiteSpace: 'nowrap' }}>{c.nickname}</span>
        <span style={{ fontSize: c.vibe.length > 26 ? 38 : 44, lineHeight: 1.4, marginTop: 24, wordBreak: 'keep-all', fontWeight: 700 }}>{c.vibe}</span>
        <div style={{ display: 'flex', gap: 12, marginTop: 28 }}>
          {c.keywords.map((k) => (
            <span key={k} style={{ fontSize: 30, color: col, border: `2px solid ${col}88`, borderRadius: 100, padding: '6px 20px' }}>#{k}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

// ───────────────────────── b. 도장 카드 ─────────────────────────

const HANJI = '#f3ead8';
const SUMI = '#1d1914';
const SEAL = '#b8322a';

function Seal({ c, size }: { c: IljuCard; size: number }) {
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      width: size, height: size * 1.55, background: SEAL, borderRadius: 14, transform: 'rotate(-3deg)',
    }}>
      <span style={{ fontSize: size * 0.62, color: HANJI, lineHeight: 1.08 }}>{c.hanja[0]}</span>
      <span style={{ fontSize: size * 0.62, color: HANJI, lineHeight: 1.08 }}>{c.hanja[1]}</span>
    </div>
  );
}

function sealStory({ c, display, body }: MeCardInput) {
  const ink = INKCOL[c.element];
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', width: '100%', height: '100%', background: HANJI,
      fontFamily: body, color: SUMI, padding: '84px 88px 64px',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, marginRight: 30 }}>
          <span style={{ fontSize: 34, color: '#7a6f5d' }}>{c.pillar} 일주</span>
          <span style={{ fontFamily: display, fontSize: nickSize(c, 168), color: ink, lineHeight: 1.05, marginTop: 18, whiteSpace: 'nowrap' }}>{c.nickname}</span>
        </div>
        <Seal c={c} size={150} />
      </div>
      <span style={{ fontSize: 60, lineHeight: 1.45, marginTop: 80, wordBreak: 'keep-all', fontWeight: 700 }}>{c.vibe}</span>
      <div style={{ display: 'flex', gap: 26, marginTop: 34 }}>
        {c.keywords.map((k) => <span key={k} style={{ fontSize: 38, color: ink, fontWeight: 700 }}>#{k}</span>)}
      </div>
      <div style={{ display: 'flex', flex: 1 }} />
      <div style={{ display: 'flex', flexDirection: 'column', borderTop: `3px solid ${SUMI}`, paddingTop: 10 }}>
        <Row k="잘하는 것" v={c.strengthShort} />
        <Row k="조심할 것" v={c.weaknessShort} />
        <Row k="찰떡 궁합" v={`${c.match} 일주`} last />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 34, fontSize: 26, color: '#8a7f6c' }}>
        <span>60갑자 {c.cycleNo}번째 · {ELEM_WORD[c.element]}의 기운</span>
        <span>drinkplace.kr</span>
      </div>
    </div>
  );
}

function Row({ k, v, last }: { k: string; v: string; last?: boolean }) {
  return (
    <div style={{ display: 'flex', alignItems: 'baseline', padding: '22px 0', borderBottom: last ? 'none' : '1px solid #1d191433' }}>
      <span style={{ width: 210, fontSize: 30, color: '#7a6f5d' }}>{k}</span>
      <span style={{ flex: 1, fontSize: 38, fontWeight: 700, wordBreak: 'keep-all' }}>{v}</span>
    </div>
  );
}

function sealOg({ c, display, body }: MeCardInput) {
  const ink = INKCOL[c.element];
  return (
    <div style={{
      display: 'flex', width: '100%', height: '100%', background: HANJI, alignItems: 'center',
      fontFamily: body, color: SUMI, padding: '0 80px',
    }}>
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
        <span style={{ fontSize: 32, color: '#7a6f5d' }}>{c.pillar} 일주</span>
        <span style={{ fontFamily: display, fontSize: nickSize(c, 150), color: ink, lineHeight: 1.05, marginTop: 12, whiteSpace: 'nowrap' }}>{c.nickname}</span>
        <span style={{ fontSize: 46, lineHeight: 1.4, marginTop: 30, wordBreak: 'keep-all', fontWeight: 700, maxWidth: 720 }}>{c.vibe}</span>
      </div>
      <div style={{ display: 'flex', marginLeft: 40 }}>
        <Seal c={c} size={190} />
      </div>
    </div>
  );
}

// ───────────────────────── c. 신분증 카드 ─────────────────────────

function idFields(c: IljuCard): [string, string][] {
  return [
    ['일주', `${c.pillar} (${c.hanja})`],
    ['타고난 기운', `${ELEM_WORD[c.element]}의 기운 ${ELEM_HANJA[c.element]}`],
    ['특기', c.strengthShort],
    ['약점', c.weaknessShort],
    ['찰떡 궁합', `${c.match} 일주`],
  ];
}

function Photo({ c, animal, w }: { c: IljuCard; animal: string | null; w: number }) {
  const col = BRIGHT[c.element];
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'center', width: w, height: w * 1.25,
      background: DEEP[c.element], border: `4px solid ${col}`, borderRadius: 18,
    }}>
      {animal ? <img src={animal} width={w * 0.78} height={w * 0.78} alt="" /> : <span style={{ fontSize: w * 0.5, color: col }}>{c.branch}</span>}
    </div>
  );
}

function idStory({ c, animal, display, body }: MeCardInput) {
  const col = BRIGHT[c.element];
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', width: '100%', height: '100%', background: BG,
      fontFamily: body, color: CREAM, padding: '72px 64px 56px',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <span style={{ fontFamily: display, fontSize: 64, color: col }}>일주 증명서</span>
        <span style={{ fontSize: 30, color: MUTED }}>60갑자 중 {c.cycleNo}번째</span>
      </div>
      <span style={{ fontSize: 26, color: MUTED, marginTop: 6 }}>태어난 날의 두 글자(일주)로 본 나</span>
      <div style={{ display: 'flex', marginTop: 40, alignItems: 'flex-end' }}>
        <Photo c={c} animal={animal} w={320} />
        <div style={{ display: 'flex', flexDirection: 'column', marginLeft: 44, flex: 1 }}>
          <span style={{ fontSize: 30, color: MUTED }}>별명</span>
          <span style={{ fontFamily: display, fontSize: nickSize(c, 118), color: col, lineHeight: 1.05, marginTop: 8, whiteSpace: 'nowrap' }}>{c.nickname}</span>
        </div>
      </div>
      <span style={{ fontSize: 42, lineHeight: 1.45, marginTop: 40, marginBottom: 30, wordBreak: 'keep-all', fontWeight: 700 }}>“{c.vibe}”</span>
      <div style={{ display: 'flex', flex: 1 }} />
      <div style={{ display: 'flex', flexDirection: 'column', background: '#ffffff0d', borderRadius: 20, padding: '10px 34px' }}>
        {idFields(c).map(([k, v], i, arr) => (
          <div key={k} style={{ display: 'flex', alignItems: 'baseline', padding: '16px 0', borderBottom: i === arr.length - 1 ? 'none' : '1px solid #ffffff1a' }}>
            <span style={{ width: 230, fontSize: 28, color: MUTED }}>{k}</span>
            <span style={{ flex: 1, fontSize: 34, fontWeight: 700, wordBreak: 'keep-all' }}>{v}</span>
          </div>
        ))}
      </div>
      <span style={{ fontSize: 24, color: '#6f6657', marginTop: 24, alignSelf: 'center' }}>drinkplace.kr</span>
    </div>
  );
}

function idOg({ c, animal, display, body }: MeCardInput) {
  const col = BRIGHT[c.element];
  return (
    <div style={{
      display: 'flex', width: '100%', height: '100%', background: BG, alignItems: 'center',
      fontFamily: body, color: CREAM, padding: '0 64px',
    }}>
      <Photo c={c} animal={animal} w={360} />
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, marginLeft: 52 }}>
        <span style={{ fontSize: 28, color: MUTED }}>일주 증명서 · 태어난 날로 본 나</span>
        <span style={{ fontFamily: display, fontSize: nickSize(c, 110), color: col, lineHeight: 1.05, marginTop: 8, whiteSpace: 'nowrap' }}>{c.nickname}</span>
        <div style={{ display: 'flex', flexDirection: 'column', marginTop: 22 }}>
          {idFields(c).filter(([k]) => k !== '타고난 기운').map(([k, v]) => (
            <div key={k} style={{ display: 'flex', alignItems: 'baseline', padding: '7px 0' }}>
              <span style={{ width: 170, fontSize: 28, color: MUTED }}>{k}</span>
              <span style={{ flex: 1, fontSize: 34, fontWeight: 700 }}>{v}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
