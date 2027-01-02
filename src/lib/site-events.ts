/**
 * 1st-party 측정 — 서버·클라이언트가 같이 쓰는 이벤트 목록과 정규화.
 * 저장소: supabase/043-site-events.sql (site_events). 개인정보(IP·생년월일·이름)는 넣지 않는다.
 */

/** 받아 주는 이벤트. 여기 없는 이름은 버린다 — 아무나 아무 이름으로 쌓지 못하게. */
export const SITE_EVENTS = [
  'page_view',
  'signup',
  // 사주 퍼널
  'saju_form_start',
  'saju_form_submit',
  'saju_result_view',
  'saju_preview_view',
  'saju_login_prompt',
  'saju_reading_view',
  'saju_share_click',
  'saju_share_kakao',
  'saju_share_link',
  'saju_share_image',
  // 풀이 한 편을 PDF 로 저장·공유 (2026-12-22) — via: shared|saved
  'saju_share_pdf',
  // 첫 화면(/)의 사주 칸에서 어느 풀이로 들어갔나 (2026-12-22) — to: full|today|love|career|compat|welcome
  'saju_home_click',
  'saju_credit_zero',
  'saju_voice_upgrade',
  'saju_reading_resume',
  'saju_invite_create',
  'saju_invite_share',
  'saju_invite_accept',
  'saju_group_create',
  'saju_group_join',
  'saju_group_share',
  // 단톡방 궁합 방 만들기 화면에서 예시 결과를 펼쳤나 (2026-12-21)
  'saju_group_example',
  'saju_wrapped_make',
  'saju_wrapped_share',
  'saju_wrapped_save',
  'saju_manse_view',
  'saju_manse_to_reading',
  // 이 기기에 기억해 둔 생일 (2026-12-20) — 폼을 채웠나·지웠나·/saju 첫 화면에서 오늘의 사주로 바로 갔나
  'saju_remembered_prefill',
  'saju_today_card_flip',
  'saju_today_reading_open',
  'saju_remember_forget',
  'saju_welcome_back_click',
  // 흐름 탭 "중요한 날" 미리 보기 (2026-12-18) — 날짜를 골라 봤는지
  'saju_day_pick',
  // 흐름 탭 열두 달 위 '가장 좋은 달' 한 줄을 누름 (2026-12-20)
  'saju_best_month_tap',
  // 태어난 시각 대신 시간대(시진)로 골랐는지 (2026-12-20)
  'saju_sijin_pick',
  // 세계 운세 /saju/world (2026-12-21) — 결과를 봄(기억한 생일로 바로 열렸나) · 도시 비교 방식 바꿈 · 스토리 카드 공유
  'saju_world_view',
  'saju_world_mode',
  'saju_world_city',
  'saju_world_share',
  'saju_world_friend',
  // 영어·일본어 사주 /en/saju, /ja/saju (2026-12-21) — lang 파라미터로 언어를 나눈다
  'saju_intl_reading',
  'saju_intl_share',
  'saju_intl_today',
  // 사주 단품 결제 흐름 (2026-12-22) — 실결제 전 fake door. props: product·price·variant·mode
  // 잠금 구간을 봄 → 열기 누름 → 결제 화면 봄 → 결제 버튼 → 성공/실패, 결제 화면에서 그냥 나감 → 안 산 이유 한 번
  'saju_lock_view',
  'saju_unlock_click',
  'saju_report_sample_click',
  'saju_graph_card_save',
  'saju_paybox_view',
  'saju_exit_ask_view',
  'saju_today_from_report',
  'saju_report_together_click',
  'saju_legacy_fresh',
  'saju_checkout_view',
  'saju_pay_click',
  'saju_pay_success',
  'saju_pay_fail',
  'saju_checkout_exit',
  'saju_exit_reason',
  'ilju_view',
  'ilju_cta_click',
  // 일주 페이지에서 카드 이미지를 스토리로 올리거나 저장 (2026-12-20) — via: shared|saved
  'ilju_share',
  // 정치
  'issue_view',
  'issue_read_depth',
  'issue_reaction',
  'radar_poll',
  'issue_comment_focus',
  'issue_comment_submit',
  'issue_follow',
  'issue_login_prompt',
  'issue_next_click',
  'issue_share',
  'debate_vote',
  'debate_comment_submit',
  // 사안 화면 읽기 (2026-12-17) — 흐름까지 내려왔는지, 기사를 열었는지
  'story_view',
  'story_read_depth',
  'story_flow_reach',
  'story_article_open',
  // 사안 머리의 '다룬 매체' 막대를 눌러 매체 목록을 펼침 (2026-12-19)
  'story_coverage_open',
  // 로그인 없는 사안 이어 보기 (2026-12-20) — 누름 / 돌아와서 새 기사 표시를 봄 / 첫 화면 이어 보던 사안 블록 노출·클릭
  'story_follow',
  'story_return_new',
  'story_continue_view',
  'story_continue_open',
  // 오늘의 정치 퀴즈 /politics/quiz (2026-12-20) — 시작·끝(점수·연속 일수)·결과 공유·사안으로 넘어감
  'quiz_start',
  'quiz_done',
  'quiz_share',
  'quiz_story_open',
] as const;

export type SiteEvent = (typeof SITE_EVENTS)[number];

const ALLOWED = new Set<string>(SITE_EVENTS);
export function isSiteEvent(e: unknown): e is SiteEvent {
  return typeof e === 'string' && ALLOWED.has(e);
}

/** 미리보기 크롤러·봇은 세지 않는다 */
const BOT_UA = /bot|crawl|spider|slurp|facebookexternalhit|kakaotalk-scrap|preview|headless|lighthouse|vercel-screenshot|python-requests|curl|wget/i;
export function isBotUA(ua: string | null): boolean {
  return !ua || BOT_UA.test(ua);
}

/**
 * 어느 앱 안 브라우저에서 열렸는지 — UA 원문은 남기지 않고 짧은 이름만.
 * 12-27~28 m.facebook.com 방문을 사람/메타 확인 브라우저로 가르지 못했고, 12-28 인스타그램 유입은
 * 참조 도메인으로만 알았다. 한국 공유는 카카오톡이 많아 공유 흐름을 고칠 때 이 칸이 바탕이 된다.
 * 순서가 중요하다 — 인스타그램 UA 에도 FBAV 가 들어 있다.
 */
const IN_APP: [RegExp, string][] = [
  [/Instagram/i, "instagram"],
  [/Barcelona/i, "threads"],
  [/FBAN|FBAV|FB_IAB|FB4A/i, "facebook"],
  [/KAKAOTALK/i, "kakaotalk"],
  [/NAVER\(inapp|NAVER\/|Whale\/.*NAVER/i, "naver"],
  [/DaumApps/i, "daum"],
  [/\bLine\//, "line"],
  [/everytimeApp/i, "everytime"],
  [/Twitter|TwitterAndroid/i, "x"],
];
export function inAppOf(ua: string | null): string | null {
  if (!ua) return null;
  for (const [re, name] of IN_APP) if (re.test(ua)) return name;
  return null;
}

export function deviceOf(ua: string | null): 'mobile' | 'desktop' {
  return ua && /Mobi|Android|iPhone|iPad/i.test(ua) ? 'mobile' : 'desktop';
}

/** 참조 URL → 도메인만. 자기 사이트면 null */
export function referrerHost(ref: string | null | undefined, selfHost?: string | null): string | null {
  if (!ref) return null;
  try {
    const h = new URL(ref).hostname.replace(/^www\./, '');
    if (selfHost && h === selfHost.replace(/^www\./, '')) return null;
    return h.slice(0, 80) || null;
  } catch {
    return null;
  }
}

/** 경로는 쿼리 없이, 길이 제한 */
export function cleanPath(p: unknown): string | null {
  if (typeof p !== 'string' || !p.startsWith('/')) return null;
  return p.split('?')[0].split('#')[0].slice(0, 200);
}

type Primitive = string | number | boolean;

/** props: 원시값만, 키 10개, 문자열 80자 */
export function cleanProps(raw: unknown): Record<string, Primitive> {
  const out: Record<string, Primitive> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>).slice(0, 10)) {
    if (!/^[a-z_]{1,30}$/.test(k)) continue;
    if (typeof v === 'string') out[k] = v.slice(0, 80);
    else if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
    else if (typeof v === 'boolean') out[k] = v;
  }
  return out;
}

export function cleanId(v: unknown): string | null {
  return typeof v === 'string' && /^[A-Za-z0-9_-]{6,40}$/.test(v) ? v : null;
}
