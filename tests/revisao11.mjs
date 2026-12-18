// Revisão 11 · a ponte guarda as compras do cartão item a item, sem descartar.
// Compila os módulos reais da Edge Function (como em ponte6.mjs), sem rede.
import { build } from "esbuild";
import assert from "node:assert/strict";
const raiz = "supabase/functions/puxar-banco/";
const { outputFiles } = await build({
  stdin: {
    contents: `export * from "./${raiz}ponte.ts";export * from "./${raiz}compras.ts";export { DONO } from "./${raiz}carteira.ts";`,
    resolveDir: process.cwd(),
  },
  write: false,
  bundle: true,
  format: "esm",
  plugins: [
    {
      name: "isolado",
      setup(b) {
        b.onResolve({ filter: /^npm:/ }, (a) => ({ path: a.path, namespace: "isolado" }));
        b.onLoad({ filter: /.*/, namespace: "isolado" }, () => ({ contents: "export default {}" }));
      },
    },
  ],
});
const { puxar, compraDaPluggy, dataEHora, DONO } = await import(
  "data:text/javascript;base64," + Buffer.from(outputFiles[0].contents).toString("base64")
);
const agora = Date.parse("2026-12-18T12:00:00Z");

// Data e hora: só quando o banco informa a hora.
assert.deepEqual(dataEHora("2026-12-15"), { data: "2026-12-15", hora: null });
assert.deepEqual(dataEHora("2026-12-15T00:00:00.000Z"), { data: "2026-12-15", hora: null });
assert.deepEqual(dataEHora("2026-12-15T03:00:00.000Z"), { data: "2026-12-15", hora: null });
assert.deepEqual(dataEHora("2026-12-15T17:42:10.000Z"), { data: "2026-12-15", hora: "14:42" });
assert.deepEqual(dataEHora("2026-12-16T01:30:00.000Z"), { data: "2026-12-15", hora: "22:30" });

// Forma real: categoria vazia, compra sem hora, parcela sem total, fatura.
const conta = { id: "cart", type: "CREDIT" };
const item = { user_id: DONO, item_id: "i-inter", banco: "Inter" };
const faturas = [{ id: "bill-12", dueDate: "2027-01-12T00:00:00.000Z" }];
const c = compraDaPluggy(
  {
    id: "t1",
    date: "2026-11-28T00:00:00.000Z",
    amount: 150,
    type: "DEBIT",
    status: "POSTED",
    description: "ELETRO CASA CENTRO RECIFE PE",
    category: null,
    creditCardMetadata: { installmentNumber: 2, billId: "bill-12" },
  },
  conta,
  item,
  faturas,
  agora,
);
assert.deepEqual(
  {
    data: c.data, hora: c.hora, valor: c.valor, categoria_banco: c.categoria_banco,
    parcela: c.parcela, total_parcelas: c.total_parcelas, valor_total: c.valor_total,
    fatura_id: c.fatura_id, fatura_vencimento: c.fatura_vencimento, account_id: c.account_id,
  },
  {
    data: "2026-11-28", hora: null, valor: 150, categoria_banco: null,
    parcela: 2, total_parcelas: null, valor_total: null,
    fatura_id: "bill-12", fatura_vencimento: "2027-01-12", account_id: "cart",
  },
);
// Pagamento vem como crédito com valor negativo: guardado com valor positivo.
const pag = compraDaPluggy({ id: "p", date: "2026-12-12", amount: -918, type: "CREDIT", description: "PAGAMENTO ON LINE", category: "Shopping" }, conta, item, [], agora);
assert.deepEqual([pag.valor, pag.tipo, pag.categoria_banco], [918, "CREDIT", "Shopping"]);
assert.equal(compraDaPluggy({ id: "x", date: "inválida", amount: 1 }, conta, item, [], agora), null);
assert.equal(compraDaPluggy({ date: "2026-12-01", amount: 1 }, conta, item, [], agora), null);
console.log("OK · compra da Pluggy na forma da tabela: sem hora, categoria vazia, parcela sem total, fatura e pagamento");

// Ponte completa com Supabase e Pluggy simulados.
function criarSb(compras, tx, { semTabela = false } = {}) {
  const registros = { estado: { contas: [], cartoes: [], investimentos: [], apagados: [], inicioAvisosHForte: "2026-12-01" }, atualizado_em: "v1" };
  const consultas = [];
  return {
    registros,
    consultas,
    from(t) {
      const f = {};
      let campos;
      const q = {
        select: () => q,
        order: () => q,
        limit: () => q,
        eq(k, v) { f[k] = v; return q; },
        update(v) { campos = v; return q; },
        maybeSingle() {
          assert.equal(t, "estados");
          if (!campos) return { data: structuredClone(registros) };
          if (f.atualizado_em !== registros.atualizado_em) return { data: null };
          registros.estado = structuredClone(campos.estado);
          registros.atualizado_em = campos.atualizado_em + "#";
          return { data: { user_id: f.user_id } };
        },
        upsert(linhas, opts) {
          if (t === "compras_cartao") {
            assert.equal(opts.onConflict, "id");
            assert.equal(opts.ignoreDuplicates, undefined, "compras atualizam, não ignoram");
            for (const l of linhas) compras.set(l.id, { ...(compras.get(l.id) ?? { criado: true }), ...l });
            return { select: () => ({ data: linhas, error: null }) };
          }
          assert.equal(t, "transacoes_banco");
          const novos = linhas.filter((l) => !tx.has(l.id));
          for (const l of novos) tx.set(l.id, { ...l, estado: "pendente" });
          return { select: () => ({ data: novos }) };
        },
        in(_, ids) {
          return { data: ids.map((id) => tx.get(id)).filter((l) => l && l.estado === f.estado) };
        },
        then(ok) {
          if (t === "compras_cartao") {
            consultas.push({ ...f });
            if (semTabela) return ok({ data: null, error: { message: 'relation "compras_cartao" does not exist' } });
            return ok({ data: [...compras.values()].filter((l) => l.user_id === f.user_id && l.account_id === f.account_id), error: null });
          }
          assert.equal(t, "transacoes_banco");
          if (campos) return ok({ error: null });
          return ok({ data: [], error: null });
        },
      };
      return q;
    },
  };
}
function pluggy(movimentos, pedidos) {
  return async (path) => {
    const u = new URL(path, "https://exemplo.invalid");
    if (u.pathname.startsWith("/items/")) return { id: "i-inter", connector: { name: "Banco Inter" } };
    if (u.pathname === "/accounts") return { results: [{ id: "cart", type: "CREDIT", number: "**** 6607", balance: 300, creditData: { creditLimit: 2700, availableCreditLimit: 751.93 } }] };
    if (u.pathname === "/investments") return { results: [] };
    if (u.pathname === "/bills") return { results: [{ id: "bill-12", dueDate: "2027-01-12", totalAmount: 300 }] };
    assert.equal(u.pathname, "/v2/transactions");
    pedidos.push(u.searchParams.get("dateFrom"));
    const desde = u.searchParams.get("dateFrom");
    return { results: structuredClone(movimentos).filter((t) => t.date.slice(0, 10) >= desde) };
  };
}
const antiga = { id: "velha", date: "2026-03-10T00:00:00.000Z", amount: 80, type: "DEBIT", status: "POSTED", description: "SUPERMERCADO" };
const recente = { id: "nova", date: "2026-12-10T21:05:00.000Z", amount: 45.5, type: "DEBIT", status: "PENDING", description: "PADARIA", category: null };
const compras = new Map(),
  tx = new Map(),
  pedidos = [];
const sb = criarSb(compras, tx);
let r = await puxar(sb, pluggy([antiga, recente], pedidos), [item], async () => ({}), agora);
assert.deepEqual(r.erros, []);
assert.equal(pedidos[0], "2025-12-17", "primeira vez: todo o histórico que a Pluggy guardar (366 dias)");
assert.deepEqual([...compras.keys()].sort(), ["nova", "velha"]);
assert.equal(r.compras, 2);
// O extrato a confirmar continua só com os últimos 45 dias.
assert.deepEqual([...tx.keys()], ["nova"]);
assert.equal(compras.get("nova").hora, "18:05");
assert.equal(compras.get("velha").hora, null);
// Segunda puxada: a pendente virou lançada e a antiga já não vem da Pluggy.
recente.status = "POSTED";
recente.creditCardMetadata = { billId: "bill-12" };
pedidos.length = 0;
r = await puxar(sb, pluggy([recente], pedidos), [item], async () => ({}), agora);
assert.deepEqual(r.erros, []);
assert.equal(pedidos[0], "2026-09-19", "depois: 90 dias, para estado, parcelas e fatura");
assert.equal(compras.size, 2, "nada duplicado e nada apagado");
assert.deepEqual(
  [compras.get("nova").status, compras.get("nova").fatura_vencimento, compras.get("nova").criado],
  ["POSTED", "2027-01-12", true],
);
assert.equal(compras.get("velha").description, undefined);
assert.equal(compras.get("velha").descricao, "SUPERMERCADO");
console.log("OK · ponte: histórico inteiro na primeira vez, 90 dias depois, atualiza sem duplicar e nunca apaga; extrato fica em 45 dias");

// Servidor ainda sem a tabela: a ponte segue exatamente como na revisão 10.
{
  const c2 = new Map(), t2 = new Map(), p2 = [];
  const sb2 = criarSb(c2, t2, { semTabela: true });
  const r2 = await puxar(sb2, pluggy([antiga, recente], p2), [item], async () => ({}), agora);
  assert.deepEqual(r2.erros, []);
  assert.equal(p2[0], "2026-11-03", "sem tabela: janela de 45 dias, como antes");
  assert.equal(c2.size, 0);
  assert.equal(r2.compras, 0);
  assert.deepEqual([...t2.keys()], ["nova"]);
  console.log("OK · sem a tabela no servidor, a ponte continua como na revisão 10, sem erro");
}
