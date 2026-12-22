-- 058: 사주 단품 결제 준비 (2026-12-22)
--
-- 실결제는 아직 꺼져 있다(결제 모드 off/fake). 이 파일은 두 가지를 깐다.
--   1) saju_purchases — 실결제를 열 때 쓸 구매 기록. 지금은 비어 있다.
--      카드 정보는 넣지 않는다(결제대행사가 가진다). 쓰기는 서버(service role)만, 공개 정책 없음.
--   2) saju_paywall_funnel — site_events 의 결제 흐름 기록을 상품·가격·변형별로 모은 표.
--      잠금 봄 → 열기 누름 → 결제 화면 → 결제 버튼 → 성공, 그리고 결제 화면에서 나간 이유.
--      ?paywall= 로 강제로 켠 점검 방문(forced=true)은 뺀다.

CREATE TABLE IF NOT EXISTS saju_purchases (
  id            BIGSERIAL   PRIMARY KEY,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  order_id      TEXT        NOT NULL UNIQUE,          -- 우리 쪽 주문 번호 (sj_<product>_...)
  provider      TEXT        NOT NULL,                 -- portone | ...
  provider_payment_id TEXT,
  product       TEXT        NOT NULL,                 -- full | love | career | compat | newyear | question
  amount        INTEGER     NOT NULL CHECK (amount >= 0),
  currency      TEXT        NOT NULL DEFAULT 'KRW',
  price_variant TEXT        NOT NULL DEFAULT 'base',  -- base | ab_low
  status        TEXT        NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','failed','cancelled','refunded')),
  user_id       UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  visitor_id    TEXT,
  subject_hash  TEXT,                                 -- 누구의 풀이인지(생일 등)의 해시. 원문은 넣지 않는다
  paid_at       TIMESTAMPTZ,
  refunded_at   TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_saju_purchases_user ON saju_purchases (user_id, product);
CREATE INDEX IF NOT EXISTS idx_saju_purchases_time ON saju_purchases (created_at DESC);

ALTER TABLE saju_purchases ENABLE ROW LEVEL SECURITY;

-- 결제 흐름 깔때기 (KST 일별 × 상품 × 가격 × 변형). security_invoker 라 anon 은 못 읽는다.
CREATE OR REPLACE VIEW saju_paywall_funnel WITH (security_invoker = true) AS
WITH e AS (
  SELECT
    (created_at AT TIME ZONE 'Asia/Seoul')::date AS day_kst,
    event,
    visitor_id,
    props->>'product'          AS product,
    CASE WHEN jsonb_typeof(props->'price') = 'number' THEN (props->>'price')::numeric::int END AS price,
    coalesce(props->>'variant', 'base') AS variant,
    coalesce(props->>'mode', 'off')     AS mode,
    props->>'reason'           AS reason,
    props->>'via'              AS via
  FROM site_events
  WHERE event IN ('saju_lock_view','saju_unlock_click','saju_checkout_view','saju_pay_click',
                  'saju_pay_success','saju_pay_fail','saju_checkout_exit','saju_exit_reason')
    AND coalesce(props->'forced' = 'true'::jsonb, false) = false
    AND props ? 'product'
)
SELECT
  day_kst, product, price, variant, mode,
  count(DISTINCT visitor_id) FILTER (WHERE event = 'saju_lock_view')     AS saw_lock,
  count(DISTINCT visitor_id) FILTER (WHERE event = 'saju_unlock_click')  AS clicked_unlock,
  count(DISTINCT visitor_id) FILTER (WHERE event = 'saju_checkout_view') AS saw_checkout,
  count(DISTINCT visitor_id) FILTER (WHERE event = 'saju_pay_click')     AS clicked_pay,
  count(DISTINCT visitor_id) FILTER (WHERE event = 'saju_pay_success')   AS paid,
  count(DISTINCT visitor_id) FILTER (WHERE event = 'saju_pay_fail')      AS pay_failed,
  count(DISTINCT visitor_id) FILTER (WHERE event = 'saju_checkout_exit' AND coalesce(via, 'close') <> 'hide') AS left_checkout,
  count(*) FILTER (WHERE event = 'saju_exit_reason' AND reason = 'price')  AS why_price,
  count(*) FILTER (WHERE event = 'saju_exit_reason' AND reason = 'trust')  AS why_trust,
  count(*) FILTER (WHERE event = 'saju_exit_reason' AND reason = 'enough') AS why_enough,
  count(*) FILTER (WHERE event = 'saju_exit_reason' AND reason = 'later')  AS why_later
FROM e
GROUP BY 1, 2, 3, 4, 5;

COMMENT ON VIEW saju_paywall_funnel IS '사주 결제 흐름 깔때기: 상품·가격·변형별 순방문자 수와 안 산 이유. 점검용 강제 방문(forced) 제외.';
