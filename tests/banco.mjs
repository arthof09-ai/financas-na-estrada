// Executar com @electric-sql/pglite, em memória, a partir da raiz do projeto.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
const sql = async (s) => {
  try {
    return await db.exec(s);
  } catch (e) {
    console.error(e.message, e.where, e.detail);
    process.exit(1);
  }
};
const um = "00000000-0000-4000-a000-000000000001",
  dois = "00000000-0000-4000-a000-000000000002";
await sql(`create schema auth;create role authenticated;create role service_role;
create table auth.users(id uuid primary key,email text);
insert into auth.users values ('${um}','a@example.org'),('${dois}','b@example.org');
create function auth.uid() returns uuid language sql as $$select current_setting('app.uid')::uuid$$;
create function auth.jwt() returns jsonb language sql as $$select jsonb_build_object('email',current_setting('app.email'))$$;
grant usage on schema auth to authenticated;`);
for (const f of [
  "fase2-schema",
  "ponte-schema",
  "guardiao-estados",
  "build40",
]) {
  const src = readFileSync("supabase/" + f + ".sql", "utf8").split(
    "insert into public.ponte_itens",
  )[0];
  await sql(src);
}
await sql(`insert into public.transacoes_banco(id,user_id,item_id,account_id,banco,data,valor)
values('tx','${um}','1','1','Teste','2025-08-16',84.23);
set role authenticated; set app.uid='${um}';set app.email='a@example.org';
insert into estados values('${um}','{"settings":{"fontes":{"r_a":{"nome":"Frete"}}},"lancamentos":[{"id":"old","data":"2025-08-10","valor":12,"fonte":"uber","estado":"confirmado"}]}',now());
select confirmar_banco_v40('tx','r_a','2025-08-12');
select confirmar_banco_v40('tx','r_a','2025-08-12');
update estados set estado='{"settings":{},"lancamentos":[]}';`);
const query = async (q) => (await db.query(q)).rows;
const [row] = await query("select estado from estados");
assert.equal(row.estado.lancamentos.length, 2);
assert.equal(
  row.estado.lancamentos.find((x) => x.bancoTxId).data,
  "2025-08-12",
);
assert.equal(row.estado.settings.fontes.r_a.nome, "Frete");
await sql(`set app.uid='${dois}';`);
assert.deepEqual(await query("select * from estados"), []);
assert.deepEqual(await query("select * from transacoes_banco"), []);
await assert.rejects(query("select * from dono_resumo_v40()"));
await assert.rejects(
  query("select confirmar_banco_v40('tx','uber','2025-08-12')"),
);
await sql("set app.email='arth.of.09@gmail.com'");
const [r] = await query("select * from dono_resumo_v40('2025-08')");
assert.equal(+r.total_geral, 96.23);
assert.equal(r.por_fonte.Frete, 84.23);
await sql(`set app.uid='${um}';
update estados set estado=estado ||
 '{"anos":{"2024":{},"2025":{}},"settings":{"pluggyId":"antigo","pluggySecret":"teste",
 "ativas":{"r_a":true,"uber":true},"diasPorMes":{"2025-08":24,"2025-09":23}},
 "lancamentos":[{"id":"aj","data":"2025-08-11","valor":15,"fonte":"ajuste","deFonte":"uber","estado":"confirmado"}]}'::jsonb;
update estados set estado=estado #- '{settings,fontes,r_a}' #- '{settings,ativas,r_a}'
 #- '{settings,diasPorMes,2025-08}' #- '{anos,2024}';`);
const [{ estado }] = await query("select estado from estados");
assert.deepEqual(estado.anos, { 2025: {} });
assert.deepEqual(estado.settings, {
  fontes: {},
  ativas: { uber: true },
  diasPorMes: { "2025-09": 23 },
});
const [ajustado] = await query("select * from dono_resumo_v40('2025-08')");
assert.equal(+ajustado.total_mes, 81.23);
assert.equal(ajustado.por_fonte.Uber, 12);
console.log(
  "OK · remoções dos mapas, chaves antigas e ajuste sem ganho no dia",
);
console.log(
  "OK · RLS, confirmação repetida, data, guardião, fonte e resumo restrito",
);
const jornadas = JSON.parse(readFileSync("tests/jornadas.json", "utf8"));
let dias = 0;
for (const { data, valores, conta } of jornadas) {
  const linhas = valores.map((valor, i) => ({
    valor,
    fonte: i ? "uber" : "bolo",
  }));
  linhas.push(
    { valor: 300, fonte: "gasto" },
    { valor: 900, fonte: "uber", estado: "pendente" },
  );
  if (conta) linhas.push({ valor: 99, fonte: "ajuste" });
  const lancamentos = linhas.map((l, i) => ({
    id: data + i,
    data,
    estado: "confirmado",
    ...l,
  }));
  await db.query("update estados set estado=estado || $1::jsonb", [
    JSON.stringify({ lancamentos }),
  ]);
  dias += Number(conta);
  for (const rpc of ["dono_resumo", "dono_resumo_v40"]) {
    const [res] = await query(`select * from ${rpc}('2025-09')`);
    assert.equal(res.dias_trabalhados, dias, rpc + " " + data);
  }
}
console.log(
  "OK · 8 jornadas em dono_resumo e dono_resumo_v40 · corte estrito, gastos, ajustes e pendentes",
);
await db.close();
