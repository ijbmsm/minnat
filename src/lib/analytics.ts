"use client";

import { sendGAEvent } from "@next/third-parties/google";

/** 사주 퍼널 이벤트 이름 — GA4 DebugView 에서 이 이름으로 필터한다. */
export type SajuEvent =
  | 'saju_form_start'
  | 'saju_form_submit'
  | 'saju_preview_view'
  | 'saju_login_prompt'
  | 'saju_reading_view'
  | 'saju_share_click'
  | 'saju_credit_zero'
  | 'saju_invite_create'
  | 'saju_invite_accept'
  | 'saju_bokchae_copy';

/**
 * 정치 쪽 참여 이벤트 — "들어왔다가 바로 나가는" 이유를 보려면 읽은 깊이와
 * 첫 참여(반응·댓글·팔로우)까지의 단계가 필요하다.
 */
export type PoliticsEvent =
  | 'issue_view'
  | 'issue_read_depth'
  | 'issue_reaction'
  | 'radar_poll'
  | 'issue_comment_focus'
  | 'issue_comment_submit'
  | 'issue_follow'
  | 'issue_login_prompt'
  | 'issue_next_click'
  | 'debate_vote'
  | 'debate_comment_submit';

export type AppEvent = SajuEvent | PoliticsEvent;

type Primitive = string | number | boolean;

/** 실패해도 UI 를 막지 않는다. GA 미설정(개발)에서는 no-op. */
export function track(event: AppEvent, params: Record<string, Primitive> = {}): void {
  try {
    if (typeof window === 'undefined') return;
    sendGAEvent('event', event, params);
  } catch { /* ignore */ }
}
