-- PONTE DO BANCO (Pluggy -> Finanças na Estrada) — esquema
-- Aplicado no projeto Supabase financas-na-estrada (29/11/2026).
-- transacoes_banco: transações puxadas da Pluggy, à espera de confirmação do dono.
-- ponte_itens: quais itens da Pluggy pertencem a qual utilizador.
-- Idempotente: pode correr outra vez sem estragar nada.

create table if not exists public.transacoes_banco (
  id text primary key,               -- id da transação na Pluggy (nunca duplica)
  user_id uuid not null references auth.users(id) on delete cascade,
  item_id text not null,
  account_id text not null,
  banco text not null,               -- Caixa, Inter, Itaú, Digio
  data date not null,
  valor numeric not null,            -- com sinal: entrou +, saiu -
  descricao text not null default '',
  tipo text not null default '',     -- CREDIT / DEBIT (Pluggy)
  fonte_sugerida text not null default 'outros',
  estado text not null default 'pendente',  -- pendente | confirmada | ignorada
  lancamento_id text,                -- lançamento criado no app ao confirmar
  criado_em timestamptz not null default now()
);
create index if not exists idx_tb_user_estado on public.transacoes_banco(user_id, estado, data desc);

alter table public.transacoes_banco enable row level security;
drop policy if exists "tb dono le" on public.transacoes_banco;
create policy "tb dono le" on public.transacoes_banco
  for select using (auth.uid() = user_id);
drop policy if exists "tb dono atualiza" on public.transacoes_banco;
create policy "tb dono atualiza" on public.transacoes_banco
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- GRANTs (a lição de 28/11: RLS sem GRANT = app lê "conta vazia")
grant select, update on public.transacoes_banco to authenticated;
grant select, insert, update, delete on public.transacoes_banco to service_role;

create table if not exists public.ponte_itens (
  item_id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  banco text not null
);
alter table public.ponte_itens enable row level security;
grant select, insert, update, delete on public.ponte_itens to service_role;

-- Revisão 14 (V2): os itens reais do dono NÃO ficam no repositório.
-- Cadastrar cada ligação pelo painel/console do Supabase, uma linha por banco:
--   insert into public.ponte_itens (item_id, user_id, banco)
--   values ('<item_id da Pluggy>', '<uuid do utilizador>', '<Banco>')
--   on conflict (item_id) do nothing;
-- As linhas que já existem no banco não são tocadas por este arquivo.
