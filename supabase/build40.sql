-- Aplicar após os três esquemas do build 39 em ambiente de homologação.
-- Nenhum registro de produção é necessário. O guardião continua ativo.
begin;
create or replace function public.revisao_estado_v40()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.atualizado_em := greatest(clock_timestamp(), old.atualizado_em + interval '1 microsecond');
  -- O guardião 39 já preserva os mapas omitidos por clientes antigos.
  -- Um mapa enviado é a versão completa, inclusive quando está vazio.
  -- Remover também credenciais antigas que o guardião possa ter recolocado.
  new.estado := new.estado #- '{settings,pluggyId}' #- '{settings,pluggySecret}';
  return new;
end $$;
drop trigger if exists trg_revisao_estado_v40 on public.estados;
create trigger trg_revisao_estado_v40 before update on public.estados
for each row execute function public.revisao_estado_v40();

-- A alteração na ponte e o crédito na diária são uma só transação sob RLS.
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
  if origem='hforte' and coalesce(auth.jwt()->>'email','')<>'arth.of.09@gmail.com' then
    raise exception 'Fonte indisponível';
  end if;
  if origem not in ('uber','f99','uber99','hforte','pirulito','bolo','outros','gasto')
    and not coalesce((s->'settings'->'fontes') ? origem,false) then
    raise exception 'Fonte não cadastrada';
  end if;
  select l->>'id' into existente from jsonb_array_elements(s->'lancamentos') l
    where l->>'bancoTxId'=transacao limit 1;
  if existente is null then
    update public.estados set estado=jsonb_set(s,'{lancamentos}',
      coalesce(s->'lancamentos','[]'::jsonb)||jsonb_build_array(jsonb_build_object(
      'id',ident,'data',dia,'hora','','valor',abs(t.valor),'fonte',origem,'estado','confirmado',
      'nota',left(t.descricao,80),'bancoTxId',transacao))) where user_id=auth.uid();
  else ident:=existente;
  end if;
  update public.transacoes_banco set estado='confirmada',lancamento_id=ident
    where id=transacao and user_id=auth.uid();
  return ident;
end $$;
revoke all on function public.confirmar_banco_v40(text,text,date) from public;
grant execute on function public.confirmar_banco_v40(text,text,date) to authenticated;

-- A versão anterior da RPC continua disponível para os clientes antigos.
create or replace function public.dono_resumo_v40(mes_ref text default null)
returns table(user_id uuid,email text,dias_trabalhados integer,total_mes numeric,
              por_fonte jsonb,ultimo_lancamento date,total_geral numeric)
language plpgsql security definer set search_path='' as $$
declare
 mes text:=coalesce(mes_ref,to_char((now() at time zone 'America/Recife')-interval '4 hours','YYYY-MM'));
begin
 if coalesce(auth.jwt()->>'email','')<>'arth.of.09@gmail.com' then raise exception 'Sem permissão'; end if;
 return query
 select e.user_id,u.email::text,a.dias,coalesce(a.soma,0),coalesce(a.fontes,'{}'::jsonb),
        a.ultimo,coalesce(a.geral,0)
 from public.estados e join auth.users u on u.id=e.user_id
 cross join lateral (
  with linhas as (
    select l->>'data' d,l->>'fonte' tipo,l->>'estado' status,
      case when l->>'fonte'='ajuste' then coalesce(l->>'deFonte','ajuste') else l->>'fonte' end fonte,
      (l->>'valor')::numeric * case when l->>'fonte'='ajuste' then -1 else 1 end valor
    from jsonb_array_elements(e.estado->'lancamentos') l
  ), ganhos as (select * from linhas where status='confirmado' and tipo<>'gasto'),
  atual as (select * from ganhos where left(d,7)=mes)
  select (select count(*)::integer from (
      select d from atual where tipo <> 'ajuste' and d is not null
      group by d having sum(round(valor,2)) > 100
    ) jornadas) dias,sum(valor) soma,
     (select max(d)::date from linhas) ultimo,
     (select sum(valor) from ganhos) geral,
     (select jsonb_object_agg(nome,v) from (
       select coalesce(e.estado->'settings'->'fontes'->fonte->>'nome',case fonte
         when 'f99' then '99' when 'uber99' then 'Uber/99' when 'hforte' then 'Empresa'
         when 'bolo' then coalesce(e.estado->'settings'->>'produtoNome','Produto')
         else initcap(fonte) end) nome,sum(saldo) v
       from (select d,fonte,sum(valor) saldo from atual
             where fonte <> 'ajuste' group by d,fonte having sum(valor)>0) dias_fonte
       group by fonte
     ) f) fontes
  from atual
 ) a;
end $$;
revoke all on function public.dono_resumo_v40(text) from public;
grant execute on function public.dono_resumo_v40(text) to authenticated;
commit;
