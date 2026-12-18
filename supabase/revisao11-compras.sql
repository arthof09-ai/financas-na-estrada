-- REVISÃO 11 · compras dos cartões, item a item (gestão de gastos).
-- Aplicar ANTES de implantar a função puxar-banco da revisão 11.
-- Idempotente: pode correr outra vez sem estragar nada.
--
-- Regras:
--  - Uma linha por transação de cartão na Pluggy (id da Pluggy, nunca duplica).
--  - A ponte só insere ou atualiza (mudança de estado, fatura, parcela).
--    Nada é apagado: compra recebida nunca é descartada; o histórico só cresce.
--  - Cada utilizador só lê as próprias linhas. Categoria corrigida e cartões
--    fora da gestão são definições de cada um e ficam no estado dele
--    (settings.categoriasLoja e settings.foraDaGestao), não aqui.

create table if not exists public.compras_cartao (
  id text primary key,                 -- id da transação na Pluggy
  user_id uuid not null references auth.users(id) on delete cascade,
  item_id text not null,
  account_id text not null,            -- cartão: id da conta CREDIT na Pluggy
  data date not null,                  -- data informada pelo banco (Recife)
  hora text,                           -- HH:MM só quando o banco informa a hora
  valor numeric not null,              -- sempre positivo; o sentido está em tipo
  tipo text not null default '',       -- DEBIT: compra ou encargo · CREDIT: pagamento, estorno, cashback
  status text not null default '',     -- PENDING | POSTED
  descricao text not null default '',
  comerciante text,
  categoria_banco text,                -- categoria da Pluggy; pode vir vazia
  parcela integer,                     -- número da parcela, quando o banco informa
  total_parcelas integer,              -- total de parcelas, quando o banco informa
  valor_total numeric,                 -- valor total da compra parcelada, quando informado
  data_compra date,                    -- data original da compra parcelada, quando informada
  fatura_id text,                      -- fatura (bill) da Pluggy, quando informada
  fatura_vencimento date,              -- vencimento dessa fatura, quando conhecido
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists idx_cc_user_data on public.compras_cartao(user_id, data desc);
create index if not exists idx_cc_user_conta on public.compras_cartao(user_id, account_id);

alter table public.compras_cartao enable row level security;
drop policy if exists "cc dono le" on public.compras_cartao;
create policy "cc dono le" on public.compras_cartao
  for select using (auth.uid() = user_id);

-- GRANTs (lição de 28/11: RLS sem GRANT = app lê "conta vazia").
-- O aplicativo só lê. Escrita só pela função da ponte (service_role).
-- O Supabase concede tudo por omissão em tabelas novas: retirar primeiro.
-- Ninguém apaga compras, nem a função da ponte.
revoke all on public.compras_cartao from anon, authenticated, service_role;
grant select on public.compras_cartao to authenticated;
grant select, insert, update on public.compras_cartao to service_role;
