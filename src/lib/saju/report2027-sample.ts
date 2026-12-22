/**
 * 2027 정밀 풀이 샘플 — 결제 전 "샘플 보기" 와 1:1 비교에 쓰는 고정 예시.
 *
 * 생일 1995-03-14 09:00 여 (서울). 아래 글은 report2027-prompt.ts 의 REPORT_SYSTEM 규칙대로 쓴 모범 답안이고,
 * 화면에 내기 전에 validateReport 로 같은 검사를 거친다 (근거 없는 문장은 여기서도 지워진다).
 * 프롬프트의 예시(examples)와는 다른 사람이라 예시를 베낀 글이 아니다.
 */
import type { Report2027Text } from './report2027-prompt';

/** 샘플을 쓸 때 고른 "지금 상황" — 화면에 같이 적는다 */
export const SAMPLE_SITUATION = 'office' as const;

export const SAMPLE_BIRTH = { year: 1995, month: 3, day: 14, hour: 9, minute: 0, sex: 'female' as const, longitudeE: 127.0 };

export const SAMPLE_TEXT: Report2027Text = {
  headline: { t: '상반기에 몰아서 보여 주는 해', b: ['Y.turn.up', 'M06.total.score'] },
  summary: [
    { t: '2027은 필요한 불 기운이 들어와서 59점, 보통보다 조금 나은 해야.', b: ['Y.total.0', 'Y.score'] },
    { t: '좋은 때가 5월·6월에 몰려 있고, 6월은 돈 80점으로 1년 중 정점이야.', b: ['M05.total.score', 'M06.total.score', 'M06.money.score'] },
    { t: '8월부터 10월까지는 부담스러운 쇠 기운이 커져서 벌이기보다 지키는 쪽이 맞아.', b: ['M08.total.0', 'M09.total.0', 'M10.total.0'] },
  ],
  domains: {
    career: {
      title: '만든 걸 보상으로 바꾸는 해',
      lines: [
        { t: '올해는 한 만큼 보상으로 돌아오는 기운이 들어와 있어.', b: ['Y.career.0'] },
        { t: '새 방식이나 따로 해 보는 시도에도 힘이 붙어서, 하던 일 옆에 작은 판을 하나 열기 좋아.', b: ['Y.career.1'] },
        { t: '일 점수는 5월 70, 6월 76으로 가장 높고, 9월은 49로 가장 낮아.', b: ['M05.career.score', 'M06.career.score', 'M09.career.score'] },
      ],
      todo: { t: '보여 줄 결과물은 6월 안에 내놓고, 9월엔 새 일보다 마무리만 잡는 게 좋아.', b: ['M06.career.score', 'M09.career.score'] },
    },
    money: {
      title: '꾸준한 돈에 아이디어 돈이 붙어',
      lines: [
        { t: '꾸준히 들어오는 돈 기운에, 아이디어가 수입이 되는 흐름까지 같이 있어.', b: ['Y.money.0', 'Y.money.1'] },
        { t: '돈 점수는 6월 80, 7월 69가 가장 높고 11월이 49로 제일 낮아.', b: ['M06.money.score', 'M07.money.score', 'M11.money.score'] },
      ],
      todo: { t: '6~7월에 들어온 돈은 11월 전까지 따로 묶어 두면 편해.', b: ['M06.money.score', 'M07.money.score', 'M11.money.score'] },
    },
    love: {
      title: '끌리는 건 많은데 말이 세지는 해',
      lines: [
        { t: '올해는 말이 날카로워져 다툼이 잦기 쉬운 기운이 바탕에 깔려 있어.', b: ['Y.love.0'] },
        { t: '6월엔 사람을 끄는 힘이 세져서 연애·관계 74점으로 가장 좋아.', b: ['M06.love.1', 'M06.love.score'] },
        { t: '10월은 42점으로 제일 낮고, 내 자리가 흔들려 이사나 관계 변화가 생기기 쉬워.', b: ['M10.love.score', 'M10.total.1'] },
      ],
      todo: { t: '새 사람은 6월에 만나 보고, 10월엔 큰 약속이나 이사 결정을 한 달 미뤄 봐.', b: ['M06.love.score', 'M10.total.1'] },
    },
  },
  months: [
    { month: 1, title: '자리 얘기가 나오는 달', line: { t: '1월은 부담스러운 쇠 기운이 커지지만, 자리·인정을 뜻하는 기운도 같이 와서 일이 57점으로 버틸 만해.', b: ['M01.career.0', 'M01.career.1', 'M01.career.score'] }, todo: { t: '1월엔 올해 맡고 싶은 역할을 윗사람한테 한 줄로 말해 두면 편해.', b: ['M01.career.1'] } },
    { month: 2, title: '움직이면 풀리는 달', line: { t: '2월은 필요한 나무 기운이 들어오고 이동·출장 기운이 있어서 일 59점이야.', b: ['M02.career.0', 'M02.career.1', 'M02.career.score'] }, todo: { t: '2월 출장이나 외근은 미루지 말고 먼저 손 들어 봐.', b: ['M02.career.1'] } },
    { month: 3, title: '사람은 끌고 돈은 새는 달', line: { t: '3월은 사람을 끄는 힘이 세지는데, 돈은 새거나 빌려줄 일이 생기기 쉬워.', b: ['M03.love.1', 'M03.money.0'] }, todo: { t: '3월엔 큰돈을 빌려주는 일은 4월 이후로 미루는 게 좋아.', b: ['M03.money.0', 'M04.money.score'] } },
    { month: 4, title: '판을 키울 기회', line: { t: '4월은 판을 키울 기회와 큰돈·부수입 기운이 같이 들어와 돈 59점이야.', b: ['M04.career.0', 'M04.money.0', 'M04.money.score'] }, todo: { t: '부업이나 외주 제안이 오면 4월엔 조건만 받아 두고 5월에 정하는 게 나아.', b: ['M04.money.0', 'M05.career.score'] } },
    { month: 5, title: '올해 제일 크게 오르는 달', line: { t: '5월은 전달보다 가장 크게 오르는 달이고, 새 방식·독립 시도에 힘이 붙어 일 70점이야.', b: ['Y.turn.up', 'M05.career.1', 'M05.career.score'] }, todo: { t: '미뤄 둔 새 프로젝트는 5월 첫 주에 시작해 봐.', b: ['M05.career.1'] } },
    { month: 6, title: '1년 중 정점', line: { t: '6월은 전체 71점으로 1년 중 가장 높고, 재주가 돈으로 이어져 돈이 80점이야.', b: ['M06.total.score', 'M06.money.1', 'M06.money.score'] }, todo: { t: '연봉 얘기나 발표처럼 큰 판은 6월에 몰아 잡는 게 좋아.', b: ['M06.money.1', 'M06.career.1'] } },
    { month: 7, title: '돈은 좋고 말은 조심', line: { t: '7월은 아이디어가 수입이 되는 흐름이라 돈 69점인데, 연애는 말이 날카로워져 49점이야.', b: ['M07.money.1', 'M07.money.score', 'M07.love.0', 'M07.love.score'] }, todo: { t: '7월엔 가까운 사람과 다툼이 생기면 그날 결론 내지 말고 하루 자고 얘기해 봐.', b: ['M07.love.0'] } },
    { month: 8, title: '무게가 실리는 달', line: { t: '8월은 부담스러운 쇠 기운이 커지는데 큰 책임이 붙는 일도 같이 들어와.', b: ['M08.career.0', 'M08.career.1'] }, todo: { t: '8월에 새로 맡는 일은 하나만 받고, 나머지는 9월 이후로 미루는 게 좋아.', b: ['M08.career.1', 'M09.career.score'] } },
    { month: 9, title: '일은 쉬고 사람은 가까워져', line: { t: '9월은 일이 49점으로 가장 낮지만, 가까운 사이와 손발이 맞아 연애·관계는 59점이야.', b: ['M09.career.score', 'M09.love.1', 'M09.love.score'] }, todo: { t: '휴가는 9월에 쓰고, 일보다 사람 쪽에 시간을 줘 봐.', b: ['M09.career.score', 'M09.love.1'] } },
    { month: 10, title: '자리가 흔들리는 달', line: { t: '10월은 전체 45점으로 1년 중 가장 낮고, 이사나 관계 변화가 생기기 쉬워.', b: ['M10.total.score', 'M10.total.1'] }, todo: { t: '10월에 계약 만료나 이사 일정이 걸리면 9월 안에 미리 정해 두면 편해.', b: ['M10.total.1', 'M09.total.score'] } },
    { month: 11, title: '돈보다 준비', line: { t: '11월은 돈보다 공부·준비에 마음이 가는 달이라 돈 49점, 일은 59점이야.', b: ['M11.money.1', 'M11.money.score', 'M11.career.score'] }, todo: { t: '11월엔 큰 지출보다 내년에 쓸 자격증이나 강의 하나를 골라 두는 게 좋아.', b: ['M11.money.1'] } },
    { month: 12, title: '가까운 사람과 맞는 달', line: { t: '12월은 가까운 사이와 손발이 맞고 사람을 끄는 힘이 세져서 연애·관계 58점이야.', b: ['M12.love.0', 'M12.love.1', 'M12.love.score'] }, todo: { t: '연말 약속은 넓게 잡기보다 고마운 사람 서너 명만 따로 만나 봐.', b: ['M12.love.0'] } },
  ],
  turns: [
    { t: '5월에 가장 크게 올라서 6월에 정점을 찍고, 7월에 가장 크게 꺾여.', b: ['Y.turn.up', 'M06.total.score', 'Y.turn.down'] },
    { t: '그래서 올해 승부는 5~6월이고, 7월부터는 거둔 걸 지키는 쪽으로 바꾸면 돼.', b: ['Y.turn.up', 'M06.total.score', 'Y.turn.down'] },
  ],
  decade: { t: '2022~2031년 10년 중 6번째 해라, 생각이 깊어지는 시기의 한가운데야.', b: ['D.now'] },
};
