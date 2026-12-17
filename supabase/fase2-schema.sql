-- =====================================================================
-- Finanças na Estrada — FASE 2 — esquema Supabase
-- Correr no SQL Editor do projecto Supabase, DEPOIS de activar o login
-- Google em Authentication → Providers (as contas só existem depois do
-- primeiro login; as tabelas podem ser criadas antes, sem problema).
-- =====================================================================

-- ---------- 1. Estado completo de cada usuário (a nuvem guarda o mesmo
-- ---------- JSON que a v1 guarda no aparelho; uma linha por usuário)
create table if not exists public.estados (
  user_id       uuid primary key references auth.users (id) on delete cascade,
  estado        jsonb not null,
  atualizado_em timestamptz not null default now()
);

alter table public.estados enable row level security;

-- Cada usuário só lê/escreve a PRÓPRIA linha. Sem excepções.
drop policy if exists "estados: ler o meu"      on public.estados;
drop policy if exists "estados: criar o meu"    on public.estados;
drop policy if exists "estados: actualizar o meu" on public.estados;
drop policy if exists "estados: apagar o meu"   on public.estados;

create policy "estados: ler o meu"
  on public.estados for select
  using (user_id = auth.uid());

create policy "estados: criar o meu"
  on public.estados for insert
  with check (user_id = auth.uid());

create policy "estados: actualizar o meu"
  on public.estados for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "estados: apagar o meu"
  on public.estados for delete
  using (user_id = auth.uid());

-- ---------- 2. Inscrições de notificações (Web Push) ----------
create table if not exists public.inscricoes_push (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  endpoint   text not null unique,
  p256dh     text not null,
  auth       text not null,
  criado_em  timestamptz not null default now()
);

alter table public.inscricoes_push enable row level security;

drop policy if exists "push: ler as minhas"       on public.inscricoes_push;
drop policy if exists "push: criar as minhas"     on public.inscricoes_push;
drop policy if exists "push: actualizar as minhas" on public.inscricoes_push;
drop policy if exists "push: apagar as minhas"    on public.inscricoes_push;

create policy "push: ler as minhas"
  on public.inscricoes_push for select
  using (user_id = auth.uid());

create policy "push: criar as minhas"
  on public.inscricoes_push for insert
  with check (user_id = auth.uid());

create policy "push: actualizar as minhas"
  on public.inscricoes_push for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "push: apagar as minhas"
  on public.inscricoes_push for delete
  using (user_id = auth.uid());

-- ---------- 2b. Privilégios (GRANT) — OBRIGATÓRIO ----------
-- Tabelas criadas por SQL puro NÃO recebem os privilégios automáticos
-- que o Supabase dá às tabelas criadas pelo painel. Sem estes GRANTs,
-- o papel "authenticated" recebe erro 42501 (permission denied) ANTES
-- de as políticas RLS serem avaliadas — foi o que aconteceu a
-- 2026-11-28: o app lia "conta vazia" com os dados todos na base.
-- Corrigido ao vivo nessa data e acrescentado aqui para nunca repetir.
grant select, insert, update, delete on public.estados to authenticated;
grant select, insert, update, delete on public.inscricoes_push to authenticated;
-- 2c. O MESMO problema, no papel da função de avisos (medido 2026-11-29):
-- o "service_role" também NÃO recebe os privilégios automáticos nestas
-- tabelas — a função avisos-diarios devolvia 500 "permission denied for
-- table estados" com tudo o resto certo. A função LÊ as duas tabelas e
-- APAGA inscrições mortas em inscricoes_push; não escreve em estados.
grant select on public.estados to service_role;
grant select, delete on public.inscricoes_push to service_role;

-- ---------- 3. Resumo do DONO (aba do desenvolvedor) ----------
-- SECURITY DEFINER: é a ÚNICA porta que lê dados de todos, e só abre
-- se o e-mail da sessão for o do dono. Qualquer outro usuário que
-- chame a função recebe erro — nem os números agregados lhe chegam.
-- Os agregados seguem as regras da casa: só lançamentos confirmados,
-- sem gastos. Dia trabalhado exige mais de R$ 100 confirmados antes dos ajustes.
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

-- =====================================================================
-- 4. AGENDAMENTO DO AVISO DIÁRIO (correr SÓ depois de a Edge Function
--    "avisos-diarios" estar publicada — ver o relatório da fase 2).
--    11:00 UTC = 08:00 em America/Recife (sem horário de verão).
--    Substituir <PROJECT_REF> e <SERVICE_ROLE_KEY> pelos valores do
--    projecto (a service role key fica SÓ aqui, dentro da base — nunca
--    no repositório; este bloco com os valores reais NÃO se commita).
-- =====================================================================
-- create extension if not exists pg_cron;
-- create extension if not exists pg_net;
--
-- select cron.schedule(
--   'avisos-diarios-8h-recife',
--   '0 11 * * *',
--   $$
--   select net.http_post(
--     url     := 'https://<PROJECT_REF>.supabase.co/functions/v1/avisos-diarios',
--     headers := jsonb_build_object(
--                  'Content-Type', 'application/json',
--                  'Authorization', 'Bearer <SERVICE_ROLE_KEY>'),
--     body    := '{}'::jsonb
--   );
--   $$
-- );
