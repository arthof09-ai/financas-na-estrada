// Compila os módulos reais da Edge Function sem aceder à rede ou a segredos.
// Só os adaptadores de rede do Supabase e do Web Push são substituídos.
import { build } from "esbuild";
import assert from "node:assert/strict";
const raiz = "supabase/functions/puxar-banco/";
const { outputFiles } = await build({
  stdin: {
    contents: `export * from "./${raiz}carteira.ts";export * from "./${raiz}ponte.ts";import "./${raiz}index.ts"`,
    resolveDir: process.cwd(),
  },
  write: false,
  bundle: true,
  format: "esm",
  plugins: [
    {
      name: "isolado",
      setup(b) {
        b.onResolve({ filter: /^npm:/ }, (a) => ({
          path: a.path,
          namespace: "isolado",
        }));
        b.onLoad({ filter: /.*/, namespace: "isolado" }, () => ({
          contents: `export const createClient=()=>globalThis.sb;
      export default {setVapidDetails(){},sendNotification:(...args)=>globalThis.push(...args)}`,
        }));
      },
    },
  ],
});
let handler;
globalThis.Deno = {
  serve: (f) => (handler = f),
  env: { get: () => "somente-teste" },
};
const { aplicarCarteira, DONO, puxar } = await import(
  "data:text/javascript;base64," +
    Buffer.from(outputFiles[0].contents).toString("base64")
);
const hoje = "2026-12-16",
  agora = Date.parse(hoje + "T15:30:00Z");
const bancos = ["Caixa", "Inter", "Itaú", "Digio"];
const itens = bancos.map((banco) => ({ user_id: DONO, item_id: banco, banco }));
const conta = (id, number, balance, subtype = "CHECKING_ACCOUNT") => ({
  id,
  type: "BANK",
  subtype,
  number,
  balance,
  currencyCode: "BRL",
});
const poupanca = conta("cx", "000.3605-0", 350.21, "SAVINGS_ACCOUNT");
const corrente = conta("outro", "3605-0", 902);
const credito = {
  id: "cart",
  type: "CREDIT",
  number: "**** 2345",
  balance: 414,
  creditData: {
    balanceDueDate: "2027-01-02T00:00:00Z",
    minimumPayment: 12,
    creditLimit: 2000,
    availableCreditLimit: 1200,
  },
};
const original = {
  contas: [
    { id: "carga0031", nome: "Caixa Poupança", final: "3605-0", saldo: 5 },
    { id: "carga0032", nome: "Inter", saldo: 8 },
    { id: "carga0033", nome: "Itaú", saldo: 9 },
    { id: "manual-digio", nome: "Uber Conta", saldo: 2 },
  ],
  cartoes: [
    {
      id: "manual",
      nome: "Inter Gold",
      final: "2345",
      vencDia: 23,
      fatura: 42,
      pagoCiclo: "2026-12",
      minimo: 7,
    },
  ],
  investimentos: [{ id: "antigo", nome: "Fundo manual", valor: 600 }],
  apagados: ["pluggy-investimentos-fundo2"],
  lancamentos: [{ id: "preservado" }],
  settings: { metaMes: 12345 },
};
function tentar(contas, idx = 0) {
  const s = structuredClone(original),
    erros = [];
  aplicarCarteira(s, { ...itens[idx], contas, investimentos: [] }, hoje, erros);
  return { s, erros };
}
for (const opcoes of [
  [corrente],
  [poupanca, { ...poupanca, id: "ambigua" }],
  [{ ...poupanca, number: "12345" }],
]) {
  const { s, erros } = tentar(opcoes);
  assert.deepEqual(s.contas, original.contas);
  assert(erros.length);
}
for (const lista of [
  [corrente, poupanca],
  [poupanca, corrente],
])
  assert.equal(tentar(lista).s.contas[0].saldo, 350.21);
for (const c of [
  { ...credito, balance: null },
  { ...credito, creditData: {} },
])
  assert.deepEqual(tentar([c], 1).s.cartoes, original.cartoes);
assert.equal(tentar([credito], 1).s.cartoes[0].fatura, 414);
const registros = {
  estado: structuredClone(original),
  atualizado_em: "versao-1",
};
const tx = new Map();
const compras = new Map(); // revisão 11
let conflito = true,
  fase = 0;
const subs = ["ok", "temporario", "expirado"].map((endpoint) => ({
  endpoint,
  auth: "exemplo",
  p256dh: "exemplo",
}));
const envios = [];
globalThis.push = async ({ endpoint }, payload) => {
  assert.equal(JSON.parse(payload).avisos, true);
  if (endpoint === "expirado") throw { statusCode: 410 };
  if (endpoint === "temporario" && !fase) throw { statusCode: 503 };
  envios.push(endpoint);
};
const sb = (globalThis.sb = {
  from(t) {
    const filtros = {};
    let campos,
      apagar = false;
    return {
      select() {
        return this;
      },
      eq(k, v) {
        filtros[k] = v;
        return this;
      },
      update(v) {
        campos = v;
        return this;
      },
      // Revisão 11: compras do cartão (insere ou atualiza, nunca apaga).
      limit() {
        return this;
      },
      delete() {
        apagar = true;
        return this;
      },
      maybeSingle() {
        assert.equal(t, "estados");
        assert.equal(filtros.user_id, DONO);
        if (!campos) return { data: structuredClone(registros) };
        if (conflito) {
          registros.estado.lancamentos.push({ id: "chegou-durante-a-puxada" });
          registros.atualizado_em = "versao-2";
          conflito = false;
        }
        if (filtros.atualizado_em !== registros.atualizado_em)
          return { data: null };
        Object.assign(registros, structuredClone(campos));
        return { data: { user_id: DONO } };
      },
      upsert(linhas, opts) {
        if (t === "compras_cartao") {
          assert.equal(opts.onConflict, "id");
          assert.equal(opts.ignoreDuplicates, undefined);
          for (const l of linhas) compras.set(l.id, { ...compras.get(l.id), ...l });
          return { select: () => ({ data: linhas }) };
        }
        assert.equal(t, "transacoes_banco");
        assert.equal(opts.ignoreDuplicates, true);
        const dados = linhas.filter((l) => !tx.has(l.id));
        for (const l of dados) tx.set(l.id, l);
        return { select: () => ({ data: dados }) };
      },
      in(k, ids) {
        assert.equal(filtros.user_id, DONO);
        assert.equal(filtros.estado, "pendente");
        return { data: ids.map((id) => tx.get(id)) };
      },
      then(ok) {
        if (t === "ponte_itens") return ok({ data: itens });
        if (t === "compras_cartao")
          return ok({
            data: [...compras.values()].filter(
              (c) =>
                c.user_id === filtros.user_id &&
                c.account_id === filtros.account_id,
            ),
          });
        assert.equal(t, "inscricoes_push");
        assert.equal(filtros.user_id, DONO);
        if (apagar)
          subs.splice(
            subs.findIndex((s) => s.endpoint === filtros.endpoint),
            1,
          );
        return ok({ data: subs });
      },
    };
  },
});
const pagamento = {
  id: "pag",
  date: "2026-12-16T06:59:00Z",
  type: "CREDIT",
  amount: 120,
  description: "PIX H. FORTE",
  status: "POSTED",
};
async function pluggy(path) {
  const u = new URL(path, "https://exemplo.invalid"),
    param = (k) => u.searchParams.get(k);
  const item = param("itemId"),
    account = param("accountId");
  if (u.pathname.startsWith("/items/")) {
    const id = decodeURIComponent(u.pathname.slice(7));
    if (fase > 0) throw Error("conector indisponível");
    if (id === "Digio") return { id: "outro", connector: { name: "XP" } };
    return { id, connector: { name: id + " (Open Finance)" } };
  }
  if (u.pathname === "/accounts") {
    if (item === "Inter")
      return {
        results:
          param("page") === "1"
            ? [conta("inter", "004726-5", 0)]
            : [structuredClone(credito)],
        totalPages: 2,
      };
    return {
      results: [
        item === "Caixa"
          ? poupanca
          : item === "Itaú"
            ? conta("it", "1222", -20)
            : conta("digio", "1234", 12),
      ],
    };
  }
  if (u.pathname === "/investments")
    return {
      results:
        item === "Itaú"
          ? [
              {
                id: "fundo1",
                balance: 630.25,
                value: 7,
                amount: 700,
                name: "Reserva",
              },
              { id: "fundo2", balance: 66 },
              { id: "fundo3", balance: 12, currencyCode: "USD" },
            ]
          : [],
    };
  if (u.pathname === "/bills")
    return {
      results: [
        { totalAmount: 813, dueDate: "2026-11-02" },
        { totalAmount: 200, minimumPaymentAmount: 32, dueDate: "2027-01-02" },
      ],
    };
  assert.equal(u.pathname, "/v2/transactions");
  if (account === "cart") return { results: [{ ...pagamento, id: "estorno" }] };
  if (account !== "cx") return { results: [] };
  if (!param("after"))
    return {
      results: [
        pagamento,
        { ...pagamento, id: "debito", type: "DEBIT", amount: -1 },
        { ...pagamento, id: "historico", date: "2026-11-20T11:00:00Z" },
      ],
      next: "/v2/transactions?after=pagina2",
    };
  assert.equal(param("after"), "pagina2");
  return {
    results: [
      {
        ...pagamento,
        id: "pendente",
        status: fase >= 2 ? "POSTED" : "PENDING",
        amount: fase >= 2 ? 101 : 99,
      },
    ],
  };
}
globalThis.fetch = async (url) => {
  const u = new URL(url);
  assert.equal(u.hostname, "api.pluggy.ai");
  return Response.json(
    u.pathname === "/auth"
      ? { apiKey: "teste" }
      : await pluggy(u.pathname + u.search),
  );
};
const chamar = async () => {
  Date.now = () => agora + fase * 14400000;
  const resp = await handler(
    new Request("https://exemplo.invalid", {
      headers: { Authorization: "Bearer somente-teste" },
    }),
  );
  return resp.json();
};
assert.equal(
  (await handler(new Request("https://exemplo.invalid"))).status,
  401,
);
const r = await chamar();
assert.equal(r.novas, 4);
assert.equal(r.enviados, 1);
assert.equal(r.erros.length, 1);
assert.equal(subs.length, 2);
const estado = registros.estado;
assert.deepEqual(
  estado.contas.map((c) => c.saldo),
  [350.21, 0, -20, 12],
);
assert(estado.contas.every((c) => c.atualizadoEm === hoje));
assert.equal(estado.lancamentos.length, 2);
assert.equal(estado.settings.metaMes, 12345);
assert.equal(estado.investimentos.length, 2);
assert.equal(estado.investimentos[1].valor, 630.25);
assert.equal(estado.investimentos[1].instituicaoPonte, "Itaú (Open Finance)");
assert.equal(estado.cartoes[0].instituicaoPonte, "Inter (Open Finance)");
assert.equal(estado.contas[0].instituicaoPonte, "Caixa (Open Finance)");
assert.equal(estado.contas[3].instituicaoPonte, undefined);
assert.equal(estado.cartoes.length, 1);
const c = estado.cartoes[0];
assert.deepEqual(
  [
    c.id,
    c.fatura,
    c.vencimento,
    c.vencDia,
    c.minimo,
    c.limite,
    c.limiteDisponivel,
    c.pagoCiclo,
  ],
  ["manual", 200, "2027-01-02", 2, 32, 2000, 1200, "2026-12"],
);
assert.equal(tx.get("pag").data, "2026-12-15");
assert(!tx.has("pendente"));
assert.deepEqual(Object.keys(estado.avisosHForte).sort(), [
  "tx-pag",
  "tx-pendente",
]);
assert(estado.avisosHForte["tx-pendente"].aguardando);
fase++;
assert.equal((await chamar()).enviados, 1);
assert.deepEqual(envios, ["ok", "temporario"]);
registros.estado.avisosHForte["tx-pag"].visto = true;
fase++;
assert.equal((await chamar()).enviados, 2);
assert.equal(tx.get("pendente").valor, 101);
fase++;
assert.equal((await chamar()).enviados, 0);
assert.equal(registros.estado.investimentos.length, 2);
assert.equal(registros.estado.avisosHForte["tx-pag"].visto, true);
const falha = await puxar(
  sb,
  async (path) => {
    if (path.startsWith("/accounts?itemId=Caixa")) throw Error("inacessível");
    return pluggy(path);
  },
  itens,
  async () => {
    throw Error("push repetido");
  },
  agora,
);
assert.equal(falha.erros.length, 1);
assert.equal(
  registros.estado.investimentos[1].instituicaoPonte,
  "Itaú (Open Finance)",
);
console.log(
  "OK · conector Pluggy por item, identificação em três produtos, rejeição de outro item e preservação em falha",
);
assert.equal(registros.estado.contas[0].saldo, 350.21);
console.log(
  "OK · ponte isolada · quatro bancos, tipos e finais, paginação, falha parcial, CAS, fatura, investimentos e exclusões",
);
console.log(
  "OK · H.Forte · só crédito efetivado, 04h, histórico, push por inscrição, expiração, nova tentativa e deduplicação",
);

{
  const investimentos = [{ id: "1", name: "CDB", balance: 500 }];
  function simular(nome, banco, produtos = investimentos, extra = {}) {
    const estado = {
        investimentos: [{ id: "manual", nome, banco, valor: 300, ...extra }],
      },
      erros = [];
    aplicarCarteira(
      estado,
      { ...itens[0], contas: [], investimentos: produtos },
      hoje,
      erros,
    );
    return { lista: estado.investimentos, erros };
  }
  const distinto = simular("Caixa · CDB", "Inter");
  assert.deepEqual(
    distinto.lista.map((i) => [i.banco, i.valor]),
    [
      ["Inter", 300],
      ["Caixa", 500],
    ],
  );
  for (const [nome, banco] of [
    ["CDB", "Caixa"],
    ["Caixa · CDB", ""],
  ]) {
    const { lista } = simular(nome, banco);
    assert.equal(lista.length, 1);
    assert.equal(lista[0].valor, 500);
    assert.equal(lista[0].id, "manual");
  }
  const removido = simular("Caixa · CDB", "", investimentos, {
    semBancoManual: true,
    bank: "Caixa",
  });
  assert.equal(removido.lista[0].valor, 300);
  assert(!removido.lista[0].ponteId);
  const legado = simular("CDB", "", investimentos, {
    bank: { name: "Caixa" },
    bankName: "Inter",
  });
  assert.deepEqual(
    legado.lista.map((i) => i.valor),
    [500],
  );
  const ambiguo = simular("CDB", "Caixa", [
    ...investimentos,
    { id: "2", name: "CDB", balance: 400 },
  ]);
  assert(ambiguo.erros.length);
  assert.deepEqual(
    ambiguo.lista.map((i) => i.valor),
    [300],
  );
  console.log(
    "OK · investimentos por instituição, vínculo único, legado e homônimos",
  );
}

// Um rótulo antigo em ponte_itens não pode decidir o vínculo contra
// o conector retornado pela Pluggy, nem após uma indisponibilidade.
for (const [banco, instituicaoPonte, correto] of [
  ["XP", "Caixa Econômica Federal", "Caixa"],
  ["Caixa", "Banco XP S.A.", "XP Investimentos"],
]) {
  const estado = {
    investimentos: [
      { id: "outro", nome: "CDB", banco, valor: 1500 },
      { id: "certo", nome: "CDB", banco: correto, valor: 100 },
    ],
    cartoes: [
      { id: "cartao-outro", nome: "Gold", banco, final: "2345", fatura: 17 },
    ],
  };
  const lote = {
    user_id: "cliente",
    item_id: "conector",
    banco,
    instituicaoPonte,
    contas: [credito],
    investimentos: [{ id: "reserva", name: "CDB", balance: 300 }],
  };
  const erros = [];
  aplicarCarteira(estado, lote, hoje, erros);
  assert.deepEqual(
    estado.investimentos.map((i) => i.valor),
    [1500, 300],
  );
  assert.equal(estado.investimentos[1].banco, correto);
  assert.equal(estado.investimentos[0].ponteId, undefined);
  assert.equal(estado.cartoes[0].fatura, 17);
  assert.equal(estado.cartoes[1].banco, correto);
  aplicarCarteira(
    estado,
    {
      ...lote,
      instituicaoPonte: undefined,
      investimentos: [{ id: "reserva", name: "CDB", balance: 301 }],
    },
    hoje,
    erros,
  );
  assert.deepEqual(
    estado.investimentos.map((i) => i.valor),
    [1500, 301],
  );
  assert.equal(estado.investimentos[1].banco, correto);
  assert.deepEqual(erros, []);
}
console.log(
  "OK · produto e cartão homônimos na XP e Caixa, rótulo divergente e conector indisponível",
);
{
  const estado = {
    investimentos: [{ id: "manual", nome: "Reserva · CDB XP", valor: 1520 }],
  };
  aplicarCarteira(
    estado,
    {
      user_id: "cliente",
      item_id: "xp",
      banco: "XP",
      contas: [],
      investimentos: [{ id: "novo", name: "CDB XP", balance: 310 }],
    },
    hoje,
    [],
  );
  assert.deepEqual(
    estado.investimentos.map((i) => i.valor),
    [1520, 310],
  );
  assert(!estado.investimentos[0].ponteId);
  console.log(
    "OK · o emissor no nome do produto não autoriza vínculo com o banco",
  );
}
