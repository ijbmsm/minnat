/**
 * 궁합(compat) 기능 스펙 — 두 사람 원국을 엔진에서 각각 계산한 뒤 compareCharts 결과를 읽는다.
 * 직접 입력 궁합(/api/saju/compat)과 초대 수락 궁합이 같은 스펙·같은 캐시 키를 쓴다.
 *
 * 섹션 지시문·관계별 페르소나는 프롬프트에 그대로 들어간다.
 * 바꾸면 COMPAT_FEATURE.promptVersion 을 올려서 캐시를 갈라야 한다.
 */
import type { SectionSpec } from './types';
import { closingInstruction } from '../voice';
import { CLOSING_LABEL } from '../writing-standard';

/** 2026-12-24: 부부(spouse)를 넣었다 — "연인·친구·동료·가족이라 부부는 어느 쪽인지 고민하게 된다" (사용자 비평 3차). 점수식은 연인과 같고 글의 초점만 다르다 */
export type CompatRelation = 'lover' | 'spouse' | 'friend' | 'coworker' | 'family';

export const COMPAT_RELATIONS = ['lover', 'spouse', 'friend', 'coworker', 'family'] as const satisfies readonly CompatRelation[];

export interface CompatFeatureSpec {
  type: 'compat';
  ui: { title: string; sub: string };
  /** 캐시 키에 들어가는 프롬프트 버전 */
  promptVersion: string;
  maxTokens: number;
  relations: Record<CompatRelation, { label: string; persona: string }>;
  sections: SectionSpec[];
}

export const COMPAT_FEATURE: CompatFeatureSpec = {
  type: 'compat',
  ui: { title: '궁합', sub: '두 사람의 일간·일지·오행으로 보는 관계' },
  promptVersion: '3.1', // 3.1 (2026-12-27): 지시문은 그대로, 두 사람의 성향 한 줄에 들어가는 지지 십신이 본기 기준으로 바뀜. 3.0 (2026-12-25, 플랜 P2): 편은 결론·더 들여다보기·근거 세 칸, 해볼 것은 풀이 끝 한 편에 세 가지로, 관계에 부부. 2.5 (2026-12-24): 십신 관계 근거는 영향 편에서만, 연인 궁합의 해볼 것은 같이 지내는 장면으로. 2.4 (2026-12-24): 편마다 4문단(더 들여다보기), 결론 첫 문장은 판정. 2.3 (2026-12-24): 두 사람의 성향 한 줄을 넘긴다(다른 풀이와 성격이 뒤집히던 것), 가장 큰 고비는 하나, 지시문 예시 정리(voice.ts). 2.2 (2026-12-24): 글의 A 는 늘 원국 순서상 앞사람(화면이 이름으로 바꾼다), 서로에게 어떤 사람인지를 방향까지 적어 준다 — 근거가 뒤집히던 것. 2.1 (2026-12-23): "~면 돼요" 말끝 금지. 2.0 (2026-12-23): 사주 글 기준 한 벌(writing-standard.ts) — 칸 길이·제목 모양·해볼 것 말끝·점수 숫자 금지·확신 세 단계·나쁜 얘기 뒤 대처. 1.9 (2026-12-23): 해요체, 근거에서만 용어 쉬운 뜻 먼저, im-not-ai 번역투 규칙. 1.8: 1.8 (2026-12-22): 과장·투자 비유·밈 금지, "기운" 되풀이 제한 (voice.ts ← copy-rules.ts). 1.7: 1.7 (2026-12-22): 성향은 일간 이미지 하나로 단정하지 않기 (voice.ts ③). 1.6: 1.6 (2026-12-16): 공감 문장 섹션당 한두 개, 나머지는 이 차트에 묶기 (voice.ts). 1.5 (2026-12-15): 시기는 20년 안쪽·비유 앞뒤 확인 규칙 추가. 1.4: voice.ts 공통 말투로
  maxTokens: 7200, // 2026-12-24: 편마다 4문단(더 들여다보기 추가)
  relations: {
    lover:    { label: '연인', persona: '두 사람의 사주 데이터를 보고 연애·결혼 궁합을 분석해줘.' },
    spouse:   { label: '부부', persona: '두 사람은 결혼한 부부야. 두 사람의 사주 데이터를 보고 같이 사는 사이의 궁합을 분석해줘. 사귀기 전·고백·썸 얘기는 쓰지 마. 케미 편은 첫인상 대신 한집에서 같이 있을 때 편한 정도를, 나머지 편은 생활 리듬·돈 관리·집안일·양쪽 집안·대화 방식을 중심으로. 헤어지라는 쪽이 아니라 오래 같이 사는 법을 말해.' },
    friend:   { label: '친구', persona: '두 사람의 사주 데이터를 보고 친구로서의 궁합을 분석해줘. 연애·결혼 언급 금지. 같이 놀 때·힘들 때·오래 갈 때 어떤지.' },
    coworker: { label: '동료', persona: '두 사람의 사주 데이터를 보고 일로 만난 사이(동료·상사·파트너)의 궁합을 분석해줘. 연애 언급 금지. 협업 방식·역할 분담·의사결정 충돌 중심.' },
    family:   { label: '가족', persona: '두 사람의 사주 데이터를 보고 가족(부모·자녀·형제) 사이의 궁합을 분석해줘. 연애 언급 금지. 기대·거리감·대화 방식 중심.' },
  },
  sections: [
    { label: '케미', subtitle: '첫인상과 기본 에너지 호환',
      instruction: '처음 만났을 때 서로 어떻게 느끼는지, 같이 있을 때 편한지 (일간·일지 관계 기준).' },
    { label: '속도', subtitle: '일과 감정의 리듬 차이',
      instruction: '두 사람의 리듬 차이 — 결정 속도, 감정 표현 속도, 일 처리 방식이 어디서 엇갈리는지.' },
    { label: '갈등', subtitle: '부딪히는 상황과 푸는 법',
      instruction: '마찰이 생기기 쉬운 구체적 상황과 그때 각자 할 수 있는 것.' },
    { label: '영향', subtitle: '서로를 어떻게 바꾸는지',
      instruction: 'A가 B를 어떻게 바꾸는지, B가 A에게 어떤 사람인지 (십신 관계 기준, 1문단은 쉬운 말로).' },
    { label: '시너지', subtitle: '함께하면 잘 되는 영역',
      instruction: '둘이 서로 모자란 걸 채워 줘서 잘 되는 일. 이 조합이 실제로 뭘 잘 해내는지.' },
    { label: '오래가려면', subtitle: '장기적으로 지켜야 할 규칙',
      instruction: '이 관계가 길어질 때 지치는 지점과, 그걸 막기 위해 미리 정해 둘 약속 1가지.' },
    { label: CLOSING_LABEL, subtitle: '둘이 해볼 것', instruction: closingInstruction('two') },
  ],
};
