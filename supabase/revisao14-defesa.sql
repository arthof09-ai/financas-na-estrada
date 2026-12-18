-- REVISÃO 14 · DEFESA (RELATORIO-ATAQUE-01, achados V1, V3 e V8, mais a
-- revisão de privilégios da Parte 2). Aplicar ANTES do aplicativo e das
-- funções da revisão 14. Idempotente; não altera nenhuma linha de dados.
begin;

-- ---------------------------------------------------------------------------
-- V1 · o dono é identificado pelo UUID da conta (auth.uid()), nunca pelo
-- e-mail das claims. Um único ponto de verdade para todas as funções.
create or replace function public.eh_dono()
returns boolean language sql stable set search_path = '' as $$
  select coalesce(auth.uid() = 'b4f52139-f517-45dc-94e3-178194f5e2c1'::uuid, false)
$$;

-- V3 · leituras seguras do JSON que cada utilizador controla. Um valor
-- malformado vira nulo em vez de derrubar o relatório de todos.
create or replace function public.num_seguro(v text)
returns numeric language sql immutable set search_path = '' as $$
  select case when v ~ '^\s*-?\d{1,15}(\.\d{1,6})?\s*$' then v::numeric end
$$;
create or replace function public.dia_seguro(v text)
returns date language plpgsql immutable set search_path = '' as $$
begin
  if v ~ '^\d{4}-\d{2}-\d{2}$' then return v::date; end if;
  return null;
exception when others then return null;
end $$;
create or replace function public.lista_segura(v jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(v) = 'array' then v else '[]'::jsonb end
$$;

-- V3 (escrita) · a forma mínima do estado é validada ao gravar: objeto, com
-- lancamentos em lista e settings em objeto, até 10 MB. NOT VALID: vale para
-- as escritas novas; as linhas existentes não são tocadas nem bloqueadas.
alter table public.estados drop constraint if exists estados_forma_v14;
alter table public.estados add constraint estados_forma_v14 check (
  jsonb_typeof(estado) = 'object'
  and coalesce(jsonb_typeof(estado -> 'lancamentos'), 'array') = 'array'
  and coalesce(jsonb_typeof(estado -> 'settings'), 'object') = 'object'
  and octet_length(estado::text) <= 10485760
) not valid;

-- ---------------------------------------------------------------------------
-- Relatório do dono (versão atual), com a guarda por UUID e leituras seguras.
create or replace function public.dono_resumo_v40(mes_ref text default null)
returns table(user_id uuid,email text,dias_trabalhados integer,total_mes numeric,
              por_fonte jsonb,ultimo_lancamento date,total_geral numeric)
language plpgsql security definer set search_path='' as $$
declare
 mes text:=coalesce(mes_ref,to_char((now() at time zone 'America/Recife')-interval '4 hours','YYYY-MM'));
begin
 if not public.eh_dono() then raise exception 'Sem permissão'; end if;
 return query
 select e.user_id,u.email::text,a.dias,coalesce(a.soma,0),coalesce(a.fontes,'{}'::jsonb),
        a.ultimo,coalesce(a.geral,0)
 from public.estados e join auth.users u on u.id=e.user_id
 cross join lateral (
  with linhas as (
    select l->>'data' d,l->>'fonte' tipo,l->>'estado' status,
      case when l->>'fonte'='ajuste' then coalesce(l->>'deFonte','ajuste') else l->>'fonte' end fonte,
      public.num_seguro(l->>'valor') * case when l->>'fonte'='ajuste' then -1 else 1 end valor
    from jsonb_array_elements(public.lista_segura(e.estado->'lancamentos')) l
  ), ganhos as (select * from linhas where status='confirmado' and tipo<>'gasto' and valor is not null),
  atual as (select * from ganhos where left(d,7)=mes)
  select (select count(*)::integer from (
      select d from atual where tipo <> 'ajuste' and d is not null
      group by d having sum(round(valor,2)) > 100
    ) jornadas) dias,sum(valor) soma,
     (select max(public.dia_seguro(d)) from linhas) ultimo,
     (select sum(valor) from ganhos) geral,
     (select jsonb_object_agg(nome,v) from (
       select coalesce(e.estado->'settings'->'fontes'->fonte->>'nome',case fonte
         when 'f99' then '99' when 'uber99' then 'Uber/99' when 'hforte' then 'Empresa'
         when 'bolo' then coalesce(e.estado->'settings'->>'produtoNome','Produto')
         else initcap(fonte) end) nome,sum(saldo) v
       from (select d,fonte,sum(valor) saldo from atual
             where fonte <> 'ajuste' and fonte is not null group by d,fonte having sum(valor)>0) dias_fonte
       group by fonte
     ) f where nome is not null) fontes
  from atual
 ) a;
end $$;
revoke all on function public.dono_resumo_v40(text) from public, anon;
grant execute on function public.dono_resumo_v40(text) to authenticated;

-- Relatório do dono (versão anterior, para clientes antigos), igual guarda.
create or replace function public.dono_resumo(mes_ref text default null)
returns table (user_id uuid, email text, dias_trabalhados integer, total_mes numeric,
               por_fonte jsonb, ultimo_lancamento date)
language plpgsql security definer set search_path = '' as $$
declare
  v_mes text := coalesce(mes_ref, to_char((now() at time zone 'America/Recife'), 'YYYY-MM'));
begin
  if not public.eh_dono() then raise exception 'sem permissao'; end if;
  return query
  select e.user_id, u.email::text, coalesce(a.dias, 0), coalesce(a.total, 0),
         coalesce(a.fontes, '{}'::jsonb), a.ultimo
  from public.estados e
  join auth.users u on u.id = e.user_id
  left join lateral (
    with l as (
      select x ->> 'data' as data, x ->> 'fonte' as fonte, x ->> 'estado' as estado,
             public.num_seguro(x ->> 'valor') as valor
      from jsonb_array_elements(public.lista_segura(e.estado -> 'lancamentos')) as x
    )
    select
      (select count(*)::integer from (select data from l
        where estado = 'confirmado' and fonte <> 'gasto' and fonte <> 'ajuste'
          and left(data, 7) = v_mes and valor is not null
        group by data having sum(round(valor, 2)) > 100) jornadas) as dias,
      (select coalesce(sum(case when fonte = 'ajuste' then -valor else valor end), 0) from l
        where estado = 'confirmado' and fonte <> 'gasto' and left(data, 7) = v_mes) as total,
      (select jsonb_object_agg(f.fonte, f.soma) from (
         select fonte, sum(valor) as soma from l
          where estado = 'confirmado' and fonte <> 'gasto' and fonte <> 'ajuste'
            and fonte is not null and left(data, 7) = v_mes and valor is not null
          group by 1) as f) as fontes,
      (select max(public.dia_seguro(data)) from l) as ultimo
  ) as a on true;
end $$;
revoke all on function public.dono_resumo(text) from public, anon;
grant execute on function public.dono_resumo(text) to authenticated;

-- Confirmação de movimento do banco: a fonte "empresa" (H.Forte) é só do
-- dono, agora pelo UUID; o resto da lógica fica igual à revisão 40.
create or replace function public.confirmar_banco_v40(transacao text, origem text, dia date)
returns text language plpgsql security invoker set search_path = '' as $$
declare
 t public.transacoes_banco%rowtype;
 s jsonb;
 ident text := gen_random_uuid()::text;
 existente text;
begin
  select * into strict t from public.transacoes_banco
   where user_id=auth.uid() and id=transacao for update;
  if t.estado='confirmada' then return t.lancamento_id; end if;
  if t.estado<>'pendente' or dia is null or dia>((now() at time zone 'America/Recife')-interval '4 hours')::date
     or origem is null or t.valor=0 or t.valor<>round(t.valor,2) then
    raise exception 'Confira a pendência, o valor e a data';
  end if;
  insert into public.estados(user_id,estado) values(auth.uid(),'{"settings":{},"lancamentos":[]}'::jsonb)
    on conflict(user_id) do nothing;
  select estado into strict s from public.estados where user_id=auth.uid() for update;
  if origem='hforte' and not public.eh_dono() then
    raise exception 'Fonte indisponível';
  end if;
  if origem not in ('uber','f99','uber99','hforte','pirulito','bolo','outros','gasto')
    and not coalesce((s->'settings'->'fontes') ? origem,false) then
    raise exception 'Fonte não cadastrada';
  end if;
  select l->>'id' into existente from jsonb_array_elements(public.lista_segura(s->'lancamentos')) l
    where l->>'bancoTxId'=transacao limit 1;
  if existente is null then
    update public.estados set estado=jsonb_set(s,'{lancamentos}',
      public.lista_segura(s->'lancamentos')||jsonb_build_array(jsonb_build_object(
      'id',ident,'data',dia,'hora','','valor',abs(t.valor),'fonte',origem,'estado','confirmado',
      'nota',left(t.descricao,80),'bancoTxId',transacao))) where user_id=auth.uid();
  else ident:=existente;
  end if;
  update public.transacoes_banco set estado='confirmada',lancamento_id=ident
    where id=transacao and user_id=auth.uid();
  return ident;
end $$;
revoke all on function public.confirmar_banco_v40(text,text,date) from public, anon;
grant execute on function public.confirmar_banco_v40(text,text,date) to authenticated;

-- ---------------------------------------------------------------------------
-- V8 · o utilizador só altera estado e lancamento_id das próprias linhas, e
-- só a partir de "pendente" (ignorar ou confirmar). Valor, data, descrição e
-- o resto ficam só para a ponte (service_role).
revoke update on public.transacoes_banco from authenticated;
grant update (estado, lancamento_id) on public.transacoes_banco to authenticated;
create or replace function public.transicao_banco_v14()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user in ('authenticated', 'anon') then
    if new.estado not in ('pendente', 'ignorada', 'confirmada') then
      raise exception 'Estado inválido';
    end if;
    if length(new.lancamento_id) > 64 then
      raise exception 'Identificador inválido';
    end if;
    if old.estado <> 'pendente' and (new.estado is distinct from old.estado
        or new.lancamento_id is distinct from old.lancamento_id) then
      raise exception 'Movimentação já processada';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists trg_transicao_banco_v14 on public.transacoes_banco;
create trigger trg_transicao_banco_v14 before update on public.transacoes_banco
for each row execute function public.transicao_banco_v14();

-- ---------------------------------------------------------------------------
-- Parte 2 · inscrições de push só para serviços de push conhecidos (as funções
-- agendadas fazem POST ao endpoint gravado: sem isto, qualquer sessão podia
-- apontá-las para um endereço arbitrário). NOT VALID: linhas existentes ficam.
alter table public.inscricoes_push drop constraint if exists inscricoes_push_servico_v14;
alter table public.inscricoes_push add constraint inscricoes_push_servico_v14 check (
  length(endpoint) <= 1024 and length(p256dh) <= 256 and length(auth) <= 256 and
  endpoint ~ '^https://(fcm\.googleapis\.com|android\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/'
) not valid;

-- ---------------------------------------------------------------------------
-- Parte 2 · privilégios. O Supabase concede tudo por omissão (incluindo
-- TRUNCATE, que ignora RLS) a anon e authenticated. O aplicativo só funciona
-- com sessão: anon não precisa de nada. authenticated fica com o mínimo de
-- cada tabela (justificativa de cada linha no RELATORIO-REVISAO-14.md).
revoke all on public.estados, public.inscricoes_push, public.transacoes_banco,
              public.ponte_itens, public.compras_cartao from anon;
revoke truncate, references, trigger on public.estados, public.inscricoes_push,
              public.transacoes_banco, public.ponte_itens, public.compras_cartao from authenticated;
revoke all on public.ponte_itens from authenticated;
revoke delete on public.estados from authenticated;   -- o app nunca apaga a linha
drop policy if exists "estados: apagar o meu" on public.estados;
grant select, insert, update on public.estados to authenticated;
grant select, insert, update, delete on public.inscricoes_push to authenticated;
grant select on public.transacoes_banco to authenticated;
grant select on public.compras_cartao to authenticated;

-- Funções: nada para anon. As auxiliares do guardião e as leituras seguras
-- correm dentro de gatilhos e RPCs do próprio utilizador.
revoke execute on all functions in schema public from anon;
revoke execute on function public.eh_dono(), public.num_seguro(text), public.dia_seguro(text),
  public.lista_segura(jsonb) from public;
grant execute on function public.eh_dono(), public.num_seguro(text), public.dia_seguro(text),
  public.lista_segura(jsonb) to authenticated, service_role;

-- As funções de fusão do guardião são puras, mas a concessão padrão a PUBLIC
-- deixava qualquer visitante chamá-las por /rpc com JSON gigante (gasto de
-- CPU sem sessão). Ficam só para quem grava estados (o gatilho chama-as com o
-- papel de quem grava).
revoke execute on function public.fundir_listas_guardiao(jsonb, jsonb, jsonb),
  public.fundir_chave_guardiao(jsonb, jsonb, text),
  public.fundir_recordes_guardiao(jsonb, jsonb) from public, anon;
grant execute on function public.fundir_listas_guardiao(jsonb, jsonb, jsonb),
  public.fundir_chave_guardiao(jsonb, jsonb, text),
  public.fundir_recordes_guardiao(jsonb, jsonb) to authenticated, service_role;

commit;
