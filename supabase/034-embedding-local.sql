-- 034: 임베딩을 OpenAI(1536차원)에서 무료 로컬 모델(768차원)로 옮긴다
--
-- 왜: OpenAI 크레딧이 0 이 되자 크롤러의 임베딩이 전부 429 로 실패했고,
-- 중복 판정 Stage 2 와 "비슷한 사례"가 함께 꺼졌다 (2026-12-14).
-- 크롤러가 이제 sentence-transformers/paraphrase-multilingual-mpnet-base-v2 를
-- GitHub Actions 안에서 직접 돌린다 (비용 0). 표본 평가: 같은 사건 판별 AUC 0.999,
-- OpenAI 0.971 보다 높다. 근거는 minnat-crawler 의 embedding_eval.py.
--
-- 기존 embedding(halfvec 1536) 컬럼은 지우지 않는다. 되돌릴 때 필요하다.
-- 새 컬럼은 크롤러의 backfill-embeddings 워크플로가 채운다.

alter table public.issue_clusters
  add column if not exists embedding_local halfvec(768);

comment on column public.issue_clusters.embedding_local is
  'paraphrase-multilingual-mpnet-base-v2 임베딩 (L2 정규화, 768차원). 크롤러가 씀.';

create or replace function public.match_similar_events(
  query_event_id uuid,
  match_count integer default 5,
  similarity_threshold double precision default 0.5
)
returns table(
  id uuid,
  representative_issue_id uuid,
  actor_name text,
  category text,
  camp text,
  summary text,
  weighted_score numeric,
  criminal_stage text,
  first_reported_at timestamptz,
  similarity double precision
)
language plpgsql
stable
set search_path = public, extensions
as $function$
declare
  q_embedding halfvec(768);
  q_category text;
begin
  if match_count < 1 or match_count > 20 then
    raise exception 'match_count must be between 1 and 20';
  end if;
  if similarity_threshold < 0 or similarity_threshold > 1 then
    raise exception 'similarity_threshold must be between 0 and 1';
  end if;

  select ic.embedding_local, ic.category into q_embedding, q_category
  from issue_clusters ic where ic.id = query_event_id;

  if q_embedding is null then return; end if;

  -- 영벡터면 모든 거리가 NaN 이다 (022 참고)
  if (q_embedding <=> q_embedding) <> 0 then return; end if;

  return query
  select
    ic.id,
    ic.representative_issue_id,
    ic.actor_name,
    ic.category,
    ic.camp::text,
    ic.summary,
    ic.weighted_score,
    ic.criminal_stage::text,
    ic.first_reported_at,
    (
      case when ic.category = q_category then 0.4 else 0.0 end
      + (1 - (ic.embedding_local <=> q_embedding)::float) * 0.6
    )::float as similarity
  from issue_clusters ic
  where ic.id != query_event_id
    and ic.embedding_local is not null
    and (ic.embedding_local <=> ic.embedding_local) = 0
    and (ic.embedding_local <=> q_embedding)::float8 <> 'NaN'::float8
    and (1 - (ic.embedding_local <=> q_embedding)::float) >= similarity_threshold
  order by similarity desc
  limit match_count;
end;
$function$;
