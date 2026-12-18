// Revisão 10 · item 19 · a ponte nunca grava o agregador como instituição.
// Compila os módulos reais da Edge Function (como em ponte6.mjs), sem rede.
import { build } from "esbuild";
import assert from "node:assert/strict";
const raiz = "supabase/functions/puxar-banco/";
const { outputFiles } = await build({
  stdin: {
    contents: `export * from "./${raiz}carteira.ts";export * from "./${raiz}ponte.ts";export * from "./supabase/functions/_shared/bancos.js";`,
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
const { aplicarCarteira, puxar, DONO, reconhecerBanco } = await import(
  "data:text/javascript;base64," + Buffer.from(outputFiles[0].contents).toString("base64")
);
const hoje = "2026-12-18",
  agora = Date.parse(hoje + "T09:00:00Z");
const PLUGGY = /pluggy/i;

// Forma dos dados reais do dono (18/12, 06:00): banco = "MeuPluggy" em tudo.
const original = () => ({
  contas: [
    { id: "carga0031", nome: "Caixa · Poupança final 3605-0", banco: "MeuPluggy", instituicaoPonte: "MeuPluggy", ponteId: "pluggy-contas-cx", final: "36050", saldo: 350.21, atualizadoEm: "2026-12-18" },
    { id: "carga0032", nome: "Inter · Corrente final 4726-5", banco: "MeuPluggy", instituicaoPonte: "MeuPluggy", ponteId: "pluggy-contas-in", final: "47265", saldo: 0, atualizadoEm: "2026-12-18" },
    { id: "carga0033", nome: "Itaú", banco: "MeuPluggy", instituicaoPonte: "MeuPluggy", ponteId: "pluggy-contas-it", final: "1222", saldo: -20, atualizadoEm: "2026-12-18" },
    { id: "manual-digio", nome: "Digio Uber Conta", banco: "MeuPluggy", instituicaoPonte: "MeuPluggy", ponteId: "pluggy-contas-dg", final: "1234", saldo: 12, atualizadoEm: "2026-12-18" },
  ],
  cartoes: [
    { id: "manual", nome: "Inter Gold", banco: "MeuPluggy", instituicaoPonte: "MeuPluggy", ponteId: "pluggy-cartoes-cart", final: "2345", vencDia: 2, vencimento: "2027-01-02", fatura: 200, minimo: 32, limite: 2000, limiteDisponivel: 1200, pagoCiclo: "2026-12", atualizadoEm: "2026-12-18" },
  ],
  investimentos: [
    { id: "pluggy-investimentos-f1", nome: "Itaú · Reserva", banco: "MeuPluggy", instituicaoPonte: "MeuPluggy", ponteId: "pluggy-investimentos-f1", valor: 630.25, atualizadoEm: "2026-12-18" },
  ],
  apagados: [],
  lancamentos: [{ id: "preservado", valor: 77 }],
  settings: { metaMes: 12345 },
  inicioAvisosHForte: "2026-12-01",
});
const conta = (id, number, balance, subtype = "CHECKING_ACCOUNT", extra = {}) => ({ id, type: "BANK", subtype, number, balance, currencyCode: "BRL", ...extra });
const contas = {
  cx: conta("cx", "000.3605-0", 350.21, "SAVINGS_ACCOUNT"),
  in: conta("in", "004726-5", 0),
  it: conta("it", "1222", -20),
  dg: conta("dg", "1234", 12),
  cart: { id: "cart", type: "CREDIT", number: "**** 2345", balance: 414, currencyCode: "BRL", creditData: { balanceDueDate: "2027-01-02T00:00:00Z", minimumPayment: 12, creditLimit: 2000, availableCreditLimit: 1200 } },
};
const investimentos = { f1: { id: "f1", name: "Reserva", balance: 630.25, currencyCode: "BRL" } };
const movimentos = {
  cx: [{ id: "t-cx", date: "2026-12-17T15:00:00Z", type: "DEBIT", amount: -10, description: "COMPRA" }],
  dg: [{ id: "t-dg", date: "2026-12-17T15:00:00Z", type: "CREDIT", amount: 50, description: "TRANSFERENCIA" }],
  cart: [{ id: "t-cart", date: "2026-12-17T15:00:00Z", type: "DEBIT", amount: -5, description: "LOJA" }],
};
// Item por banco (como cadastrado em ponte_itens) ou um único item agregador.
const porBanco = [
  ["Caixa", ["cx"], []],
  ["Inter", ["in", "cart"], []],
  ["Itaú", ["it"], ["f1"]],
  ["Digio", ["dg"], []],
];
const formas = {
  "itens por banco": porBanco.map(([banco, c, i]) => ({ item: { user_id: DONO, item_id: "item-" + banco, banco }, contas: c, investimentos: i })),
  "um item agregador": [{ item: { user_id: DONO, item_id: "meu", banco: "MeuPluggy" }, contas: ["cx", "in", "it", "dg", "cart"], investimentos: ["f1"] }],
};
const conectores = {
  "MeuPluggy": (id) => ({ id, connector: { name: "MeuPluggy" } }),
  "Meu Pluggy": (id) => ({ id, connector: { name: "Meu Pluggy" } }),
  "desconhecido": (id) => ({ id, connector: { name: "Conector Genérico" } }),
  "indisponível": () => { throw Error("Pluggy GET /items falhou: 503"); },
  "de outro item": () => ({ id: "outro", connector: { name: "Caixa" } }),
};

function criarSb(registros, tx) {
  return {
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
          registros.atualizado_em = campos.atualizado_em + "#" + Math.random();
          return { data: { user_id: f.user_id } };
        },
        upsert(linhas, opts) {
          if (t === "compras_cartao") return { select: () => ({ data: linhas }) };
          assert.equal(t, "transacoes_banco");
          assert.equal(opts.ignoreDuplicates, true);
          const novos = linhas.filter((l) => !tx.has(l.id));
          for (const l of novos) tx.set(l.id, { ...l, estado: "pendente" });
          return { select: () => ({ data: novos }) };
        },
        in(_, ids) {
          return { data: ids.map((id) => tx.get(id)).filter((l) => l && l.user_id === f.user_id && l.estado === f.estado) };
        },
        then(ok) {
          if (t === "compras_cartao") return ok({ data: [], error: null });
          assert.equal(t, "transacoes_banco");
          if (campos) {
            const l = tx.get(f.id);
            if (l && l.user_id === f.user_id && l.estado === f.estado) Object.assign(l, campos);
            return ok({ error: null });
          }
          return ok({ data: [...tx.values()].filter((l) => l.user_id === f.user_id && l.account_id === f.account_id), error: null });
        },
      };
      return q;
    },
  };
}
function pluggy(forma, conector, extra = {}) {
  return async (path) => {
    const u = new URL(path, "https://exemplo.invalid"), p = (k) => u.searchParams.get(k);
    if (u.pathname.startsWith("/items/")) return conector(decodeURIComponent(u.pathname.slice(7)));
    const lote = forma.find((x) => x.item.item_id === p("itemId"));
    if (u.pathname === "/accounts") return { results: [...lote.contas.map((k) => structuredClone(contas[k])), ...(extra.contas?.[lote.item.item_id] ?? [])] };
    if (u.pathname === "/investments") return { results: [...lote.investimentos.map((k) => structuredClone(investimentos[k])), ...(extra.investimentos?.[lote.item.item_id] ?? [])] };
    if (u.pathname === "/bills") return { results: [{ totalAmount: 200, minimumPaymentAmount: 32, dueDate: "2027-01-02" }] };
    assert.equal(u.pathname, "/v2/transactions");
    return { results: structuredClone(movimentos[p("accountId")] ?? extra.movimentos?.[p("accountId")] ?? []) };
  };
}
// Tudo do estado, exceto a identificação corrigida e a data da consulta.
const valores = (e) =>
  JSON.stringify(e, (k, v) => (["banco", "instituicaoPonte", "atualizadoEm"].includes(k) ? undefined : v));
const esperado = { contas: ["Caixa", "Inter", "Itaú", "Digio"], cartoes: ["Inter"], investimentos: ["Itaú"] };
const arquivos = { Caixa: "caixa", Inter: "inter", "Itaú": "itau", Digio: "digio" };
function conferir(estado, rotulo) {
  for (const [grupo, bancos] of Object.entries(esperado))
    estado[grupo].forEach((x, i) => {
      if (i < bancos.length) {
        assert.equal(x.banco, bancos[i], rotulo + " · " + grupo + " " + x.id);
        assert.equal(reconhecerBanco(x, grupo === "investimentos").arquivo, arquivos[bancos[i]], rotulo + " · logo " + x.id);
      }
      for (const campo of ["banco", "instituicaoPonte", "nome"]) assert(!PLUGGY.test(x[campo] ?? ""), rotulo + " · " + campo + " " + x.id);
    });
}
let cenarios = 0;
for (const [nomeForma, forma] of Object.entries(formas))
  for (const [nomeConector, conector] of Object.entries(conectores)) {
    const registros = { estado: original(), atualizado_em: "v1" };
    const tx = new Map([
      // Movimento pendente gravado com o agregador antes da correção.
      ["t-cx", { id: "t-cx", user_id: DONO, item_id: "x", account_id: "cx", banco: "MeuPluggy", data: "2026-12-17", valor: -10, estado: "pendente" }],
    ]);
    const sb = criarSb(registros, tx);
    const antes = valores(registros.estado);
    for (let rodada = 1; rodada <= 3; rodada++) {
      const r = await puxar(sb, pluggy(forma, conector), forma.map((x) => x.item), async () => ({ enviados: 0, falhas: 0 }), agora);
      const rotulo = nomeForma + " · conector " + nomeConector + " · puxada " + rodada;
      assert.deepEqual(r.erros, [], rotulo);
      conferir(registros.estado, rotulo);
      assert.equal(valores(registros.estado), antes, rotulo + " · valores intactos");
      for (const l of tx.values()) assert(!PLUGGY.test(l.banco), rotulo + " · extrato " + l.id);
      assert.equal(tx.get("t-cx").banco, "Caixa", rotulo);
      assert.equal(tx.get("t-dg").banco, "Digio", rotulo);
      assert.equal(tx.get("t-dg").fonte_sugerida, "uber", rotulo + " · Uber Conta");
      assert.equal(tx.get("t-cart").banco, "Inter", rotulo);
      assert(!PLUGGY.test(JSON.stringify(r.porBanco)), rotulo);
      cenarios++;
    }
  }
console.log(`OK · forma real (banco=MeuPluggy, 4 nomes reais) · ${cenarios} puxadas · 2 formas × 5 conectores × 3 rodadas · bancos, logos, extrato, Uber Conta e valores intactos`);

// Saldo novo continua a entrar: só a identificação foi corrigida.
{
  const registros = { estado: original(), atualizado_em: "v1" };
  const sb = criarSb(registros, new Map());
  const forma = formas["um item agregador"];
  const mudado = { ...contas.cx };
  contas.cx = { ...mudado, balance: 400.5 };
  await puxar(sb, pluggy(forma, conectores.MeuPluggy), forma.map((x) => x.item), async () => ({}), agora);
  contas.cx = mudado;
  assert.equal(registros.estado.contas[0].saldo, 400.5);
  assert.equal(registros.estado.contas[0].banco, "Caixa");
  assert.equal(registros.estado.contas[1].saldo, 0);
  console.log("OK · saldo atualizado pela ponte com a instituição certa");
}

// Lote misto: produtos novos separados pela instituição informada no produto.
// O emissor no nome do investimento nunca decide a custódia.
{
  const registros = { estado: original(), atualizado_em: "v1" };
  const tx = new Map();
  const sb = criarSb(registros, tx);
  const forma = formas["um item agregador"];
  const extra = {
    contas: { meu: [conta("nu1", "998877-1", 90, "CHECKING_ACCOUNT", { institution: { name: "Nu Pagamentos S.A." } }), conta("sem", "5555", 7)] },
    investimentos: { meu: [{ id: "cdb", name: "CDB XP", balance: 300, currencyCode: "BRL", institution: { name: "Banco Inter S.A.", number: "077" } }] },
    movimentos: { nu1: [{ id: "t-nu", date: "2026-12-17T15:00:00Z", type: "DEBIT", amount: -3, description: "X" }], sem: [{ id: "t-sem", date: "2026-12-17T15:00:00Z", type: "DEBIT", amount: -1, description: "Y" }] },
  };
  const r = await puxar(sb, pluggy(forma, conectores.MeuPluggy, extra), forma.map((x) => x.item), async () => ({}), agora);
  const e = registros.estado;
  const nu = e.contas.find((c) => c.ponteId === "pluggy-contas-nu1");
  assert.deepEqual([nu.banco, nu.nome, nu.saldo], ["Nubank", "Nubank · 88771", 90]);
  const cdb = e.investimentos.find((i) => i.ponteId === "pluggy-investimentos-cdb");
  assert.deepEqual([cdb.banco, cdb.nome, cdb.valor], ["Inter", "Inter · CDB XP", 300]);
  // Sem pista num lote com vários bancos: não herda o banco do item nem o agregador.
  assert(!e.contas.some((c) => c.ponteId === "pluggy-contas-sem"));
  assert.equal(r.erros.length, 1);
  assert(!PLUGGY.test(r.erros[0]));
  assert.equal(tx.get("t-nu").banco, "Nubank");
  assert.equal(tx.get("t-sem").banco, "");
  conferir(e, "lote misto");
  console.log("OK · lote com vários bancos separado por produto, custódia pela instituição e nada herdado do agregador");
}

// Banco conhecido do item completa um item de um banco só.
{
  const estado = { contas: [] }, erros = [];
  aplicarCarteira(estado, { user_id: "cliente", item_id: "i", banco: "Caixa", instituicaoPonte: "MeuPluggy", contas: [conta("novo", "4321", 15)], investimentos: [] }, hoje, erros);
  assert.deepEqual([estado.contas[0].banco, estado.contas[0].nome, estado.contas[0].instituicaoPonte], ["Caixa", "Caixa · 4321", undefined]);
  assert.deepEqual(erros, []);
  console.log("OK · banco do item usado só quando o lote não traz outra instituição");
}

// Consulta ao conector falhou: o rótulo antigo só vale se casar com o catálogo.
{
  const base = (instituicaoPonte, nome) => ({
    contas: [{ id: "c", nome, banco: "MeuPluggy", instituicaoPonte, ponteId: "pluggy-contas-x", saldo: 1 }],
  });
  const lote = { user_id: "cliente", item_id: "i", banco: "MeuPluggy", contas: [conta("x", "1", 2)], investimentos: [] };
  let estado = base("Caixa Econômica Federal", "Conta");
  aplicarCarteira(estado, lote, hoje, []);
  assert.deepEqual([estado.contas[0].banco, estado.contas[0].instituicaoPonte, estado.contas[0].saldo], ["Caixa", "Caixa Econômica Federal", 2]);
  estado = base("MeuPluggy", "Conta");
  const erros = [];
  aplicarCarteira(estado, lote, hoje, erros);
  // Sem pista válida: o saldo segue a ponte, a identificação não é inventada.
  assert.deepEqual([estado.contas[0].banco, estado.contas[0].saldo], ["MeuPluggy", 2]);
  assert.equal(reconhecerBanco(estado.contas[0]).nome, "");
  assert.deepEqual(erros, []);
  // Nome antigo com o agregador é limpo quando a instituição é conhecida.
  estado = { contas: [{ id: "c", nome: "MeuPluggy · 12345", banco: "MeuPluggy", ponteId: "pluggy-contas-x", saldo: 1 }] };
  aplicarCarteira(estado, { ...lote, banco: "Inter" }, hoje, []);
  assert.deepEqual([estado.contas[0].nome, estado.contas[0].banco], ["Inter · 12345", "Inter"]);
  console.log("OK · conector indisponível sem reaproveitar rótulo inválido e nome antigo limpo");
}

// Conta excluída no app: a instituição dos movimentos novos é preservada pelo
// rótulo válido já gravado nos movimentos dela; o agregador nunca volta.
{
  const registros = { estado: { ...original(), apagados: ["pluggy-contas-zz"] }, atualizado_em: "v1" };
  const tx = new Map([
    ["velho", { id: "velho", user_id: DONO, account_id: "zz", banco: "Caixa", estado: "confirmada" }],
    ["velho2", { id: "velho2", user_id: DONO, account_id: "yy", banco: "MeuPluggy", estado: "confirmada" }],
  ]);
  const sb = criarSb(registros, tx);
  const forma = formas["um item agregador"];
  const extra = {
    contas: { meu: [conta("zz", "7777", 5), conta("yy", "8888", 6)] },
    movimentos: { zz: [{ id: "t-zz", date: "2026-12-17T15:00:00Z", type: "DEBIT", amount: -2, description: "Z" }], yy: [{ id: "t-yy", date: "2026-12-17T15:00:00Z", type: "DEBIT", amount: -2, description: "Y" }] },
  };
  await puxar(sb, pluggy(forma, conectores["indisponível"], extra), forma.map((x) => x.item), async () => ({}), agora);
  assert.equal(tx.get("t-zz").banco, "Caixa");
  assert.equal(tx.get("t-yy").banco, "");
  assert(!registros.estado.contas.some((c) => c.ponteId === "pluggy-contas-zz"));
  console.log("OK · conta excluída preserva a instituição dos movimentos sem reaproveitar o agregador");
}
