-- 056: 정치 브리핑 메일 무료 체험 (2026-12-21)
-- 고른 정치인·정당·법안·위원회 키워드가 어제 어떻게 됐는지 매일 아침 메일로 보낸다.
-- 수익 실험 1 (월 4.9만 원 구독 가설). 개인정보는 이메일만 받는다. 서비스 키 전용 (정책 없음).

create table if not exists public.brief_subscribers (
  id            uuid primary key default gen_random_uuid(),
  email         text not null,
  keywords      text[] not null default '{}',
  role          text,                         -- 대관 / 홍보 / 보좌진 / 기자 / 기타
  status        text not null default 'pending'
                check (status in ('pending', 'trial', 'unsubscribed')),
  token         text not null unique,         -- 확인·키워드 수정·구독 해지 링크용 (추측 불가)
  source        text,                         -- ?src= 값 (1:1 연락 구분용)
  wants_pay     boolean not null default false,
  wants_pay_at  timestamptz,
  consent_at    timestamptz not null,           -- 개인정보 수집·이용 동의 시각 (신청 화면 체크)
  created_at    timestamptz not null default now(),
  confirmed_at  timestamptz,
  unsubscribed_at timestamptz,
  last_sent_on  date
);
create unique index if not exists brief_subscribers_email_uq on public.brief_subscribers (lower(email));
alter table public.brief_subscribers enable row level security;

create table if not exists public.brief_sends (
  id             uuid primary key default gen_random_uuid(),
  subscriber_id  uuid not null references public.brief_subscribers(id) on delete cascade,
  sent_on        date not null,               -- KST 기준 보낸 날
  items          integer not null default 0,
  provider_id    text,
  opened_at      timestamptz,
  first_click_at timestamptz,
  clicks         integer not null default 0,
  created_at     timestamptz not null default now(),
  unique (subscriber_id, sent_on)
);
alter table public.brief_sends enable row level security;

comment on table public.brief_subscribers is '정치 브리핑 체험 신청자. 서비스 키 전용. 수익 실험 1 (2026-12-21). 그만 받은 지 30일, 확인 안 한 지 30일 지나면 /api/brief/send 가 지운다';
comment on table public.brief_sends is '정치 브리핑 보낸 기록·열람·클릭. 서비스 키 전용';
