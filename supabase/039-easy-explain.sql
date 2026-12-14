-- ==========================================================================
-- 039 — 쉽게 보기 · 용어 풀이 (정치를 몰라도 읽히게)
--
-- 크롤러 easy_explain.py 가 쓴다.
--   · storylines.easy : 사안 하나를 중학생도 읽게 푼 세 줄 — 한 줄로 · 왜 중요해 · 다음엔
--   · issues.easy     : 기사 한 건의 한 줄로 · 왜 중요해 (다음엔은 기사에 나온 경우만)
--   · glossary_terms  : 재가 · 청문보고서 같은 말의 뜻. 한 번 만들어 모든 화면이 같이 쓴다.
--     사이트는 화면 글에서 이 낱말을 찾아 눌러 볼 수 있게 표시한다.
--
-- 추가만 한다(기존 열·행을 바꾸지 않는다). 멱등. SQL Editor 에 통째로 붙여넣어 실행할 수 있다.
-- ==========================================================================

-- {"one_line", "why", "next", "next_kind": "scheduled|procedure|none", "terms": [...],
--  "model", "generated_at", "key"}  key = 이 글을 쓸 때 본 흐름의 지문 (흐름이 바뀌면 다시 쓴다)
ALTER TABLE storylines ADD COLUMN IF NOT EXISTS easy JSONB;

-- {"one_line", "why", "next", "terms": [...], "model", "generated_at"}
ALTER TABLE issues ADD COLUMN IF NOT EXISTS easy JSONB;

CREATE TABLE IF NOT EXISTS glossary_terms (
  term          TEXT PRIMARY KEY CHECK (char_length(term) BETWEEN 2 AND 30),
  -- 같은 뜻의 다른 표기 (예: 인사청문경과보고서 → 청문보고서)
  aliases       TEXT[] NOT NULL DEFAULT '{}',
  -- 한 줄 뜻 (눌렀을 때 먼저 보이는 말)
  short         TEXT NOT NULL,
  -- 두세 문장 풀이 — 왜 있는 제도인지, 보통 어떻게 흘러가는지
  detail        TEXT,
  kind          TEXT,
  model         TEXT,
  generated_at  TIMESTAMPTZ DEFAULT now(),
  -- 사람이 고치면 크롤러가 덮어쓰지 않는다
  locked        BOOLEAN NOT NULL DEFAULT false,
  hidden        BOOLEAN NOT NULL DEFAULT false,
  created_at    TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE glossary_terms ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "glossary_terms_public_read" ON glossary_terms;
CREATE POLICY "glossary_terms_public_read" ON glossary_terms FOR SELECT USING (hidden = false);
