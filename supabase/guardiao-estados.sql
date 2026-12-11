-- ============================================================
-- GUARDIAO DE ESTADOS (v39, 10/12/2026)
-- A raiz do desastre de 10/12/2026: uma copia velha do app, ao
-- sincronizar, ESCREVEU o estado local inteiro por cima da nuvem
-- e apagou lancamentos tres vezes na mesma noite. A fusao do
-- cliente (v36) nao basta: um cliente velho ou avariado nao a faz.
--
-- Este guardiao vive no BANCO: em qualquer UPDATE a public.estados,
-- o estado novo e FUNDIDO com o que ja la esta antes de gravar:
--  - listas (lancamentos, pix, vendasBolo, contas, cartoes,
--    compromissos, investimentos): uniao por id, o novo vence;
--  - historico (por mes), anoExtra (por ano), recordesBase
--    (por escopo|tipo): uniao pela chave, o novo vence;
--  - mapas (dias, horasMes, kmMes) e settings: uniao por chave,
--    o novo vence;
--  - um id so desaparece se vier na lista "apagados" do estado
--    novo (e assim que o app apaga de verdade).
-- Resultado: NENHUM cliente, de nenhuma versao, consegue apagar
-- dados da nuvem ao sobrescrever. Apagar exige intencao (tumulo).
-- ============================================================

create or replace function public.fundir_listas_guardiao(a jsonb, n jsonb, apag jsonb)
returns jsonb language sql immutable as $$
  select coalesce(jsonb_agg(item), '[]'::jsonb)
  from (
    select distinct on (id) item
    from (
      select 0 as prio, e->>'id' as id, e as item
        from jsonb_array_elements(case when jsonb_typeof(a)='array' then a else '[]'::jsonb end) e
      union all
      select 1, e->>'id', e
        from jsonb_array_elements(case when jsonb_typeof(n)='array' then n else '[]'::jsonb end) e
    ) t
    where id is not null
      and not (case when jsonb_typeof(apag)='array' then apag else '[]'::jsonb end @> jsonb_build_array(id))
    order by id, prio desc
  ) u;
$$;

create or replace function public.fundir_chave_guardiao(a jsonb, n jsonb, chave text)
returns jsonb language sql immutable as $$
  select coalesce(jsonb_agg(item), '[]'::jsonb)
  from (
    select distinct on (k) item
    from (
      select 0 as prio, e->>chave as k, e as item
        from jsonb_array_elements(case when jsonb_typeof(a)='array' then a else '[]'::jsonb end) e
      union all
      select 1, e->>chave, e
        from jsonb_array_elements(case when jsonb_typeof(n)='array' then n else '[]'::jsonb end) e
    ) t
    where k is not null
    order by k, prio desc
  ) u;
$$;

create or replace function public.fundir_recordes_guardiao(a jsonb, n jsonb)
returns jsonb language sql immutable as $$
  select coalesce(jsonb_agg(item), '[]'::jsonb)
  from (
    select distinct on (k) item
    from (
      select 0 as prio, coalesce(e->>'escopo','') || '|' || coalesce(e->>'tipo','') as k, e as item
        from jsonb_array_elements(case when jsonb_typeof(a)='array' then a else '[]'::jsonb end) e
      union all
      select 1, coalesce(e->>'escopo','') || '|' || coalesce(e->>'tipo',''), e
        from jsonb_array_elements(case when jsonb_typeof(n)='array' then n else '[]'::jsonb end) e
    ) t
    order by k, prio desc
  ) u;
$$;

create or replace function public.guardiao_estados()
returns trigger language plpgsql as $$
declare
  a jsonb := old.estado;
  n jsonb := new.estado;
  apag jsonb;
  s jsonb;
  campo text;
begin
  if a is null or n is null then return new; end if;

  select coalesce(jsonb_agg(distinct x), '[]'::jsonb) into apag from (
    select jsonb_array_elements_text(case when jsonb_typeof(n->'apagados')='array' then n->'apagados' else '[]'::jsonb end) x
    union
    select jsonb_array_elements_text(case when jsonb_typeof(a->'apagados')='array' then a->'apagados' else '[]'::jsonb end) x
  ) q;

  s := a || n;
  s := jsonb_set(s, '{settings}',
       coalesce(case when jsonb_typeof(a->'settings')='object' then a->'settings' end, '{}'::jsonb)
       || coalesce(case when jsonb_typeof(n->'settings')='object' then n->'settings' end, '{}'::jsonb));
  foreach campo in array array['lancamentos','pix','vendasBolo','contas','cartoes','compromissos','investimentos'] loop
    s := jsonb_set(s, array[campo], public.fundir_listas_guardiao(a->campo, n->campo, apag));
  end loop;
  s := jsonb_set(s, '{historico}', public.fundir_chave_guardiao(a->'historico', n->'historico', 'mes'));
  s := jsonb_set(s, '{anoExtra}', public.fundir_chave_guardiao(a->'anoExtra', n->'anoExtra', 'ano'));
  s := jsonb_set(s, '{recordesBase}', public.fundir_recordes_guardiao(a->'recordesBase', n->'recordesBase'));
  s := jsonb_set(s, '{dias}',  coalesce(case when jsonb_typeof(a->'dias')='object'  then a->'dias'  end, '{}'::jsonb) || coalesce(case when jsonb_typeof(n->'dias')='object'  then n->'dias'  end, '{}'::jsonb));
  s := jsonb_set(s, '{horasMes}', coalesce(case when jsonb_typeof(a->'horasMes')='object' then a->'horasMes' end, '{}'::jsonb) || coalesce(case when jsonb_typeof(n->'horasMes')='object' then n->'horasMes' end, '{}'::jsonb));
  s := jsonb_set(s, '{kmMes}', coalesce(case when jsonb_typeof(a->'kmMes')='object' then a->'kmMes' end, '{}'::jsonb) || coalesce(case when jsonb_typeof(n->'kmMes')='object' then n->'kmMes' end, '{}'::jsonb));
  s := jsonb_set(s, '{apagados}', apag);

  new.estado := s;
  return new;
end $$;

drop trigger if exists trg_guardiao_estados on public.estados;
create trigger trg_guardiao_estados
  before update on public.estados
  for each row execute function public.guardiao_estados();
