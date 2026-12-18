// Revisão 14 · DEFESA · testes do SQL num Postgres real, com a forma mínima
// do Supabase (tests/sql/supabase-minimo.sql). Cada teste corresponde a um
// achado do RELATORIO-ATAQUE-01 e foi visto a FALHAR sem supabase/revisao14-
// defesa.sql (node tests/revisao14-sql.mjs --sem-defesa) e a PASSAR com ele.
//
// Precisa de um Postgres local: PGHOST/PGPORT/PGUSER (ex.: o embedded-postgres).
// Sem PGHOST, o teste avisa e sai sem falhar, para a suíte correr em qualquer
// máquina; a saída com Postgres fica em TESTES-REVISAO-14.txt.
import fs from "node:fs";
import assert from "node:assert/strict";

if (!process.env.PGHOST) {
  console.log(
    "AVISO · revisao14-sql: sem PGHOST, testes de SQL não executados nesta máquina",
  );
  process.exit(0);
}
const { default: pg } = await import(process.env.PG_MODULO || "pg");
const semDefesa = process.argv.includes("--sem-defesa");
const base = `fne_r14_${process.pid}`;
const admin = new pg.Client({ database: "postgres" });
await admin.connect();
await admin.query(`drop database if exists ${base}`);
await admin.query(`create database ${base}`);
const db = new pg.Client({ database: base });
await db.connect();
const arquivos = [
  "tests/sql/supabase-minimo.sql",
  "supabase/fase2-schema.sql",
  "supabase/guardiao-estados.sql",
  "supabase/ponte-schema.sql",
  "supabase/build40.sql",
  "supabase/dono-resumo-atualizado.sql",
  "supabase/revisao11-compras.sql",
  ...(semDefesa ? [] : ["supabase/revisao14-defesa.sql"]),
];
for (const a of arquivos) await db.query(fs.readFileSync(a, "utf8"));

// O e-mail do dono vem do próprio aplicativo (não se repete no teste): o
// atacante usa-o com outro uuid para provar que e-mail não autoriza nada.
const EMAIL_DONO = fs
  .readFileSync("app.js", "utf8")
  .match(/const DONO_EMAIL = "([^"]+)"/)[1];
const DONO = "b4f52139-f517-45dc-94e3-178194f5e2c1";
const ATACANTE = "00000000-0000-4000-8000-00000000a7ac";
const OUTRO = "00000000-0000-4000-8000-0000000000b2";
await db.query(
  `insert into auth.users values ($1,$4),($2,$4),($3,'outro@example.org')`,
  [DONO, ATACANTE, OUTRO, EMAIL_DONO],
);

// Executa como o utilizador (papel authenticated e claims do JWT), em transação.
async function como(uid, email, sql, params = []) {
  await db.query("begin");
  try {
    await db.query(`select set_config('request.jwt.claims', $1, true)`, [
      JSON.stringify({ sub: uid, email, role: "authenticated" }),
    ]);
    await db.query("set local role authenticated");
    const r = await db.query(sql, params);
    await db.query("commit");
    return r;
  } catch (e) {
    await db.query("rollback");
    throw e;
  }
}
async function comoAnon(sql) {
  await db.query("begin");
  try {
    await db.query("set local role anon");
    const r = await db.query(sql);
    await db.query("commit");
    return r;
  } catch (e) {
    await db.query("rollback");
    throw e;
  }
}
const falhas = [];
async function teste(nome, fn) {
  try {
    await fn();
    console.log("OK · " + nome);
  } catch (e) {
    falhas.push(nome);
    console.log(
      "FALHA · " +
        nome +
        " · " +
        (e.message || e).split("\n").slice(0, 6).join(" "),
    );
  }
}
const estado = (lancs) => JSON.stringify({ settings: {}, lancamentos: lancs });
const L = (id, valor, data = "2026-12-01", fonte = "uber") => ({
  id,
  data,
  valor,
  fonte,
  estado: "confirmado",
});

await como(
  DONO,
  EMAIL_DONO,
  "insert into public.estados(user_id, estado) values ($1, $2)",
  [DONO, estado([L("d1", 150)])],
);
await como(
  OUTRO,
  "outro@example.org",
  "insert into public.estados(user_id, estado) values ($1, $2)",
  [OUTRO, estado([L("o1", 120)])],
);

await teste(
  "V1 · e-mail do dono numa conta que não é a dele não lê o relatório de todos",
  async () => {
    for (const f of ["dono_resumo_v40", "dono_resumo"])
      await assert.rejects(
        como(ATACANTE, EMAIL_DONO, `select * from public.${f}('2026-12')`),
        /permiss/i,
        f,
      );
  },
);
await teste(
  "V1 · a conta do dono (UUID) continua a ler o relatório",
  async () => {
    const r = await como(
      DONO,
      EMAIL_DONO,
      "select user_id, total_mes from public.dono_resumo_v40('2026-12') order by user_id",
    );
    assert.equal(r.rows.length, 2);
  },
);
await teste(
  "V1 · fonte empresa (H.Forte) na confirmação só para o UUID do dono",
  async () => {
    await db.query(
      `insert into public.transacoes_banco(id,user_id,item_id,account_id,banco,data,valor,descricao,tipo) values ('hf1',$1,'i','a','Caixa','2026-12-01',500,'H FORTE','CREDIT')`,
      [ATACANTE],
    );
    await como(
      ATACANTE,
      EMAIL_DONO,
      "insert into public.estados(user_id, estado) values ($1, $2) on conflict do nothing",
      [ATACANTE, estado([])],
    ).catch(() => {});
    await assert.rejects(
      como(
        ATACANTE,
        EMAIL_DONO,
        "select public.confirmar_banco_v40('hf1','hforte','2026-12-01')",
      ),
      /indispon/i,
    );
  },
);

// V3: o atacante grava valores malformados no próprio estado.
await teste(
  "V3 · valor não numérico no estado de um utilizador não derruba o relatório do dono",
  async () => {
    await db.query("update public.estados set estado = $2 where user_id = $1", [
      OUTRO,
      estado([
        L("o1", 120),
        L("o2", "abc"),
        L("o3", "1e999999"),
        {
          id: "o4",
          data: "2026-13-45",
          valor: 10,
          fonte: "uber",
          estado: "confirmado",
        },
        {
          id: "o5",
          data: "2026-12-02",
          valor: 9,
          fonte: null,
          estado: "confirmado",
        },
      ]),
    ]);
    const r = await como(
      DONO,
      EMAIL_DONO,
      "select user_id, total_mes, ultimo_lancamento from public.dono_resumo_v40('2026-12') order by user_id",
    );
    const outro = r.rows.find((x) => x.user_id === OUTRO);
    assert.ok(outro, "o outro utilizador continua no relatório");
    // Só o lançamento válido conta (sem fonte não é ganho de nenhuma fonte).
    assert.equal(Number(outro.total_mes), 120, JSON.stringify(r.rows));
    const r2 = await como(
      DONO,
      EMAIL_DONO,
      "select user_id, total_mes from public.dono_resumo('2026-12')",
    );
    assert.equal(r2.rows.length, r.rows.length);
  },
);
await teste(
  "V3 · estado com forma inválida é recusado na escrita (lista virou objeto, estado não-objeto)",
  async () => {
    const novo = "00000000-0000-4000-8000-0000000000c3";
    await db.query("insert into auth.users values ($1, 'c@example.org')", [
      novo,
    ]);
    await assert.rejects(
      como(
        novo,
        "c@example.org",
        "insert into public.estados(user_id, estado) values ($1, $2)",
        [novo, JSON.stringify({ lancamentos: { a: 1 } })],
      ),
    );
    await assert.rejects(
      como(
        novo,
        "c@example.org",
        "insert into public.estados(user_id, estado) values ($1, '[1,2]')",
        [novo],
      ),
    );
    await assert.rejects(
      como(
        novo,
        "c@example.org",
        "insert into public.estados(user_id, estado) values ($1, $2)",
        [
          novo,
          JSON.stringify({ settings: {}, lixo: "x".repeat(11 * 1024 * 1024) }),
        ],
      ),
    );
    // E um estado normal continua a entrar.
    await como(
      novo,
      "c@example.org",
      "insert into public.estados(user_id, estado) values ($1, $2)",
      [novo, estado([L("c1", 50)])],
    );
  },
);

// V8: atualização direta de transacoes_banco.
await db.query(
  `insert into public.transacoes_banco(id,user_id,item_id,account_id,banco,data,valor,descricao,tipo) values
  ('t1',$1,'i','a','Inter','2026-12-01',42.5,'PIX','CREDIT'),('t2',$1,'i','a','Inter','2026-12-01',10,'X','DEBIT'),('t3',$1,'i','a','Inter','2026-12-01',7,'Y','DEBIT')`,
  [OUTRO],
);
await teste(
  "V8 · o utilizador não altera valor, data nem descrição do movimento",
  async () => {
    await assert.rejects(
      como(
        OUTRO,
        "",
        "update public.transacoes_banco set valor = 99999 where id = 't1'",
      ),
    );
    await assert.rejects(
      como(
        OUTRO,
        "",
        "update public.transacoes_banco set descricao = 'x', data = '2020-01-01' where id = 't1'",
      ),
    );
  },
);
await teste(
  "V8 · ignorar e confirmar (RPC e caminho antigo) continuam a funcionar, uma vez só",
  async () => {
    const ign = await como(
      OUTRO,
      "",
      "update public.transacoes_banco set estado = 'ignorada' where id = 't2' and estado = 'pendente' returning id",
    );
    assert.equal(ign.rowCount, 1);
    const c1 = await como(
      OUTRO,
      "",
      "select public.confirmar_banco_v40('t1','uber','2026-12-01') as id",
    );
    const c2 = await como(
      OUTRO,
      "",
      "select public.confirmar_banco_v40('t1','uber','2026-12-01') as id",
    );
    assert.equal(c1.rows[0].id, c2.rows[0].id, "idempotente");
    const legado = await como(
      OUTRO,
      "",
      "update public.transacoes_banco set estado='confirmada', lancamento_id='l-legado' where id='t3' and estado='pendente' returning lancamento_id",
    );
    assert.equal(legado.rows[0].lancamento_id, "l-legado");
    const est = await db.query(
      "select estado from public.estados where user_id = $1",
      [OUTRO],
    );
    assert.equal(
      est.rows[0].estado.lancamentos.filter((l) => l.bancoTxId === "t1").length,
      1,
    );
  },
);
await teste(
  "V8 · movimento já processado não volta a pendente nem troca de lançamento",
  async () => {
    await assert.rejects(
      como(
        OUTRO,
        "",
        "update public.transacoes_banco set estado = 'pendente' where id = 't2'",
      ),
    );
    await assert.rejects(
      como(
        OUTRO,
        "",
        "update public.transacoes_banco set lancamento_id = 'outro' where id = 't3'",
      ),
    );
  },
);

// Parte 2: privilégios.
await teste(
  "Privilégios · anon não lê nem escreve nenhuma tabela nem chama nenhuma RPC",
  async () => {
    for (const t of [
      "estados",
      "inscricoes_push",
      "transacoes_banco",
      "ponte_itens",
      "compras_cartao",
    ])
      await assert.rejects(
        comoAnon(`select 1 from public.${t} limit 1`),
        /permission/i,
        t,
      );
    await assert.rejects(
      comoAnon("select * from public.dono_resumo_v40()"),
      /permission/i,
    );
    await assert.rejects(
      comoAnon("select public.confirmar_banco_v40('x','uber','2026-12-01')"),
      /permission/i,
    );
    await assert.rejects(
      comoAnon(
        "select public.fundir_listas_guardiao('[]'::jsonb,'[]'::jsonb,'[]'::jsonb)",
      ),
      /permission/i,
    );
    await assert.rejects(
      comoAnon("select public.num_seguro('1')"),
      /permission/i,
    );
  },
);
await teste(
  "Privilégios · authenticated não lê ponte_itens, não apaga estado e não faz TRUNCATE",
  async () => {
    await assert.rejects(
      como(OUTRO, "", "select * from public.ponte_itens"),
      /permission/i,
    );
    await assert.rejects(
      como(OUTRO, "", "delete from public.estados where user_id = auth.uid()"),
      /permission/i,
    );
    for (const t of [
      "estados",
      "transacoes_banco",
      "compras_cartao",
      "inscricoes_push",
    ])
      await assert.rejects(
        como(OUTRO, "", `truncate public.${t}`),
        /permission/i,
        t,
      );
  },
);
await teste(
  "Privilégios · cada um continua a ler e gravar só o que é seu",
  async () => {
    const r = await como(OUTRO, "", "select user_id from public.estados");
    assert.deepEqual(
      r.rows.map((x) => x.user_id),
      [OUTRO],
    );
    await como(
      OUTRO,
      "",
      "update public.estados set estado = jsonb_set(estado, '{settings,metaMes}', '6000') where user_id = auth.uid()",
    );
    const t = await como(
      OUTRO,
      "",
      "select id from public.transacoes_banco order by id",
    );
    assert.deepEqual(
      t.rows.map((x) => x.id),
      ["t1", "t2", "t3"],
    );
    const alheio = await como(
      ATACANTE,
      EMAIL_DONO,
      "update public.estados set estado = '{}' where user_id = $1 returning 1",
      [OUTRO],
    );
    assert.equal(alheio.rowCount, 0);
  },
);

await teste(
  "Parte 2 · push só para serviços conhecidos; identificador do lançamento limitado",
  async () => {
    for (const ruim of [
      "http://fcm.googleapis.com/fcm/send/x",
      "https://169.254.169.254/latest/meta-data/",
      "https://fcm.googleapis.com.ataque.invalid/x",
      "https://ataque.invalid/https://fcm.googleapis.com/",
      "https://fcm.googleapis.com/" + "x".repeat(1100),
    ])
      await assert.rejects(
        como(
          OUTRO,
          "",
          "insert into public.inscricoes_push(user_id,endpoint,p256dh,auth) values (auth.uid(),$1,'k','a')",
          [ruim],
        ),
        /inscricoes_push_servico_v14/,
        ruim.slice(0, 60),
      );
    for (const bom of [
      "https://fcm.googleapis.com/fcm/send/abc:XYZ",
      "https://updates.push.services.mozilla.com/wpush/v2/abc",
      "https://web.push.apple.com/QAbc",
      "https://wns2-par02p.notify.windows.com/w/?token=abc",
    ])
      await como(
        OUTRO,
        "",
        "insert into public.inscricoes_push(user_id,endpoint,p256dh,auth) values (auth.uid(),$1,'k','a')",
        [bom],
      );
    await db.query(
      `insert into public.transacoes_banco(id,user_id,item_id,account_id,banco,data,valor,descricao,tipo) values ('t9',$1,'i','a','Inter','2026-12-01',3,'Z','DEBIT')`,
      [OUTRO],
    );
    await assert.rejects(
      como(
        OUTRO,
        "",
        "update public.transacoes_banco set estado='confirmada', lancamento_id=$1 where id='t9'",
        ["l".repeat(65)],
      ),
      /Identificador inválido/,
    );
  },
);

await db.end();
await admin.query(`drop database if exists ${base}`);
await admin.end();
if (falhas.length) {
  console.log(
    `${falhas.length} teste(s) falharam${semDefesa ? " (esperado sem a defesa)" : ""}`,
  );
  process.exit(semDefesa ? 0 : 1);
}
console.log("OK · SQL da revisão 14: V1, V3, V8 e privilégios");
