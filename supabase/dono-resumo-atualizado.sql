create or replace function public.dono_resumo(mes_ref text default null)
returns table (
  user_id           uuid,
  email             text,
  dias_trabalhados  integer,
  total_mes         numeric,
  por_fonte         jsonb,
  ultimo_lancamento date
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_mes text := coalesce(mes_ref, to_char((now() at time zone 'America/Recife'), 'YYYY-MM'));
begin
  if coalesce(auth.jwt() ->> 'email', '') <> 'arth.of.09@gmail.com' then
    raise exception 'sem permissao';
  end if;

  return query
  select
    e.user_id,
    u.email::text,
    coalesce(a.dias, 0),
    coalesce(a.total, 0),
    coalesce(a.fontes, '{}'::jsonb),
    a.ultimo
  from public.estados e
  join auth.users u on u.id = e.user_id
  left join lateral (
    select
      (select count(*)::integer from (select l ->> 'data'
         from jsonb_array_elements(coalesce(e.estado -> 'lancamentos', '[]'::jsonb)) as l
        where l ->> 'estado' = 'confirmado'
          and l ->> 'fonte' <> 'gasto'
          and l ->> 'fonte' <> 'ajuste'
          and left(l ->> 'data', 7) = v_mes
        group by l ->> 'data'
        having sum(round((l ->> 'valor')::numeric,2)) > 100) jornadas) as dias,
      (select coalesce(sum(case when l ->> 'fonte' = 'ajuste' then -(l ->> 'valor')::numeric else (l ->> 'valor')::numeric end), 0)
         from jsonb_array_elements(coalesce(e.estado -> 'lancamentos', '[]'::jsonb)) as l
        where l ->> 'estado' = 'confirmado'
          and l ->> 'fonte' <> 'gasto'
          and left(l ->> 'data', 7) = v_mes) as total,
      (select jsonb_object_agg(f.fonte, f.soma)
         from (select l ->> 'fonte' as fonte, sum((l ->> 'valor')::numeric) as soma
                 from jsonb_array_elements(coalesce(e.estado -> 'lancamentos', '[]'::jsonb)) as l
                where l ->> 'estado' = 'confirmado'
                  and l ->> 'fonte' <> 'gasto'
                  and l ->> 'fonte' <> 'ajuste'
                  and left(l ->> 'data', 7) = v_mes
                group by 1) as f) as fontes,
      (select max((l ->> 'data')::date)
         from jsonb_array_elements(coalesce(e.estado -> 'lancamentos', '[]'::jsonb)) as l) as ultimo
  ) as a on true;
end;
$$;

revoke all on function public.dono_resumo(text) from public;
grant execute on function public.dono_resumo(text) to authenticated;
