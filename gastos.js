/* ================= gestão de gastos dos cartões (revisão 11) =================
   Pedido do dono (17/12/2026): tocar no cartão abre a fatura item a item, com
   o histórico guardado; categorias nossas, corrigíveis por estabelecimento;
   gestão por cartão e geral; ele escolhe que cartões entram na gestão.
   As compras vêm da tabela compras_cartao, que a ponte só acrescenta ou
   atualiza. A categoria da Pluggy pode vir vazia: a categorização é nossa.
   Definições de cada utilizador ficam no estado dele:
     settings.categoriasLoja  { chaveDaLoja: idCategoria | "" (automática) }
     settings.foraDaGestao    { idDoCartao: true | false } */

let comprasCartao = null, // null: ainda não carregadas
  comprasEstado = "", // "" | "carregando" | "erro"
  comprasPedido = null;

const CATEGORIAS = [
  ["mercado", "Mercado", "#2f7d4f"],
  ["alimentacao", "Alimentação", "#d0691f"],
  ["combustivel", "Combustível", "#b13d31"],
  ["veiculo", "Veículo e pedágio", "#6b4fa3"],
  ["saude", "Saúde e farmácia", "#1f7f99"],
  ["compras", "Compras e lojas", "#b8457f"],
  ["casa", "Casa", "#8a6d3b"],
  ["assinaturas", "Assinaturas e serviços digitais", "#3a5fc4"],
  ["lazer", "Lazer", "#a8790f"],
  ["transporte", "Transporte", "#3f7f80"],
  ["educacao", "Educação", "#5b7c2a"],
  ["encargos", "Tarifas, juros e IOF", "#6b7280"],
  ["outros", "Outros", "#8b969c"],
];
const CATEGORIA = Object.fromEntries(
  CATEGORIAS.map(([id, nome, cor]) => [id, { id, nome, cor }]),
);
// Regras por palavra, na ordem: a primeira que casar decide.
const REGRAS_CATEGORIA = [
  [
    "encargos",
    /\b(iof|juros|encargos?|multa|mora|anuidade|tarifa|late payment|tax on financial)\b/,
  ],
  [
    "assinaturas",
    /(anthropic|claude|netflix|spotify|youtube|google one|google storage|icloud|apple com bill|itunes|disney|prime video|amazon prime|hbo|globoplay|deezer|chatgpt|openai|crunchyroll|paramount|canva|dropbox|streaming|assinatura)/,
  ],
  [
    "compras",
    /(mercadolivre|mercado livre|shopee|shein|aliexpress|amazon|magalu|magazine luiza|americanas|casas bahia|renner|riachuelo|centauro|netshoes|kabum)/,
  ],
  [
    "combustivel",
    /\b(posto|postos|combustiveis|combustivel|auto posto|shell|ipiranga|petrobras)\b/,
  ],
  [
    "veiculo",
    /(pedagio|concessionaria rota|rota do|rota dos|sem parar|conectcar|veloe|auto pecas|autopecas|oficina|pneus?\b|lava jato|estacionamento)/,
  ],
  [
    "saude",
    /(farmacia|drogaria|drogasil|pague menos|panvel|hospital|clinica|laboratorio|otica|odonto)/,
  ],
  [
    "alimentacao",
    /(restaurante|\brest\b|lanchonete|lanches?\b|burger|burguer|hamburg|pizz|padaria|panificadora|espetinho|ifood|99food|\bkfc\b|mc ?donald|\bbobs\b|subway|gelateria|sorvete|doceria|brownie|delicatessen|choparia|galeto|churrascaria|\bacai\b|cafeteria|marmita|gastronomia)/,
  ],
  [
    "mercado",
    /(atacarejo|atacadao|atacado|supermercado|supermerc|\bmercado\b|mercadinho|mercearia|hortifruti|varejao|mix mateus|assai|carrefour|bompreco|peixaria|acougue)/,
  ],
  ["lazer", /(cinema|cinepolis|cinemark|ingresso|teatro)/],
  ["educacao", /(kiwify|hotmart|udemy|\bcurso\b|escola|faculdade|livraria)/],
  ["casa", /(material de constru|home center|leroy|tok stok|moveis|eletrika)/],
  ["transporte", /\b(uber|cabify|metro|onibus)\b/],
];
// Categoria da Pluggy (quando vier) para a nossa.
const CATEGORIA_PLUGGY = [
  ["groceries|supermarket", "mercado"],
  ["eating out|restaurant|food delivery|bakery", "alimentacao"],
  ["gas station|fuel", "combustivel"],
  ["toll|automotive|vehicle|parking", "veiculo"],
  ["pharmacy|health|hospital|clinic|dentist|optometry", "saude"],
  ["shopping|clothing|electronics|kids and toys|pet", "compras"],
  ["houseware|home improvement|housing", "casa"],
  [
    "digital services|internet|streaming|software|telecommunication|gaming",
    "assinaturas",
  ],
  [
    "tax on financial|late payment|bank fee|interest|credit card fee|taxes",
    "encargos",
  ],
  ["cinema|theater|concert|entertainment|leisure|ticket", "lazer"],
  ["taxi|ride-hailing|transportation", "transporte"],
  ["course|education|school|universit", "educacao"],
];

function textoSimples(v) {
  return String(v ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[•*]+/g, " ")
    .replace(/[^a-z0-9/&.]+/g, " ")
    .replace(/\./g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
// "PG *ART EM PECAS A01/03", "LOJA PARC 02/10", "LOJA 2 DE 10".
const PARCELA_NA_DESCRICAO =
  /(?:\bparc(?:ela)?\.?\s*)?(?:^|[\s*a-z])0?(\d{1,2})\s*(?:\/|\bde\b)\s*0?(\d{1,2})\s*$/i;
function parcelaDe(c) {
  const n = Number(c.parcela),
    t = Number(c.total_parcelas);
  if (Number.isInteger(n) && n > 0)
    return { n, total: Number.isInteger(t) && t >= n ? t : null };
  const m = String(c.descricao || "").match(PARCELA_NA_DESCRICAO);
  if (!m) return null;
  const pn = +m[1],
    pt = +m[2];
  return pn >= 1 && pt >= 2 && pn <= pt && pt <= 48
    ? { n: pn, total: pt }
    : null;
}
function semParcela(desc) {
  return String(desc || "")
    .replace(PARCELA_NA_DESCRICAO, "")
    .trim();
}
const SIGLAS_LOJA = new Set(
  "ac al ap am ba ce df es go ma mt ms mg pa pb pr pe pi rj rn rs ro rr sc sp se to bra br ltda sa".split(
    " ",
  ),
);
const LIGACOES_LOJA = new Set(["da", "de", "do", "das", "dos", "e"]);
function nomeLoja(c) {
  const base = (c.comerciante || semParcela(c.descricao) || "Sem descrição")
    .replace(/\s+/g, " ")
    .trim();
  // Texto todo em maiúsculas vira capitalizado, sem inventar palavras:
  // siglas de estado e país ficam em maiúsculas, ligações em minúsculas.
  if (base !== base.toUpperCase()) return base;
  return base
    .toLowerCase()
    .split(" ")
    .map((w, i) =>
      SIGLAS_LOJA.has(w)
        ? w.toUpperCase()
        : i && LIGACOES_LOJA.has(w)
          ? w
          : w.replace(
              /^([^a-zà-ú]*)([a-zà-ú])/,
              (_, a, b) => a + b.toUpperCase(),
            ),
    )
    .join(" ");
}
function chaveLoja(c) {
  return (
    textoSimples(c.comerciante || semParcela(c.descricao)).replace(
      /[^a-z0-9]/g,
      "",
    ) || "sem-descricao"
  );
}
// Pagamento da fatura, estorno, cashback e o saldo da fatura anterior não são
// gasto: aparecem na fatura, mas ficam fora das contas da gestão.
function motivoNaoGasto(c) {
  if (c.tipo === "CREDIT") return "Pagamento ou crédito";
  if (
    /total da fatura anterior|saldo da fatura anterior|saldo anterior/.test(
      textoSimples(c.descricao),
    )
  )
    return "Saldo da fatura anterior";
  return "";
}
function categoriaAutomatica(c) {
  const texto = textoSimples((c.comerciante || "") + " " + c.descricao);
  for (const [id, regra] of REGRAS_CATEGORIA) if (regra.test(texto)) return id;
  const banco = textoSimples(c.categoria_banco);
  if (banco)
    for (const [padrao, id] of CATEGORIA_PLUGGY)
      if (new RegExp(padrao).test(banco)) return id;
  return "outros";
}
function correcoesCategoria() {
  const m = S.settings?.categoriasLoja;
  return m && typeof m === "object" && !Array.isArray(m) ? m : {};
}
function categoriaDe(c) {
  const sua = correcoesCategoria()[chaveLoja(c)];
  if (typeof sua === "string" && CATEGORIA[sua]) return { id: sua, sua: true };
  return { id: categoriaAutomatica(c), sua: false };
}
function somaMeses(mes, n) {
  const [y, m] = mes.split("-").map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return d.getFullYear() + "-" + pad(d.getMonth() + 1);
}
// Mês em que o gasto conta. Parcela futura conta no mês dela: quando o banco
// manda as parcelas com a data da compra, a parcela n conta n-1 meses depois.
function competencia(c) {
  const mes = c.data.slice(0, 7);
  const p = parcelaDe(c);
  if (p && p.n > 1 && (!c.data_compra || c.data_compra === c.data))
    return somaMeses(mes, p.n - 1);
  return mes;
}
function cartaoDaCompra(c) {
  return S.cartoes.find((k) => k.ponteId === "pluggy-cartoes-" + c.account_id);
}
function contaIdDoCartao(k) {
  return k?.ponteId?.startsWith("pluggy-cartoes-")
    ? k.ponteId.slice("pluggy-cartoes-".length)
    : null;
}
function naGestao(k) {
  const m = S.settings?.foraDaGestao;
  return !(m && typeof m === "object" && m[k.id] === true);
}
// Compras válidas, sem a pendente que já virou lançada (mesmo cartão, valor e
// loja, até 10 dias). Nada é apagado: só não conta duas vezes.
function comprasValidas() {
  const lista = (comprasCartao || []).filter(
    (c) =>
      c &&
      typeof c.id === "string" &&
      diaValido(c.data) &&
      Number.isFinite(+c.valor),
  );
  const lancadas = lista.filter((c) => c.status !== "PENDING");
  const usadas = new Set();
  const repetidas = new Set();
  for (const p of lista.filter((c) => c.status === "PENDING")) {
    const gemea = lancadas.find(
      (q) =>
        !usadas.has(q.id) &&
        q.account_id === p.account_id &&
        q.tipo === p.tipo &&
        Math.abs(+q.valor - +p.valor) < 0.005 &&
        chaveLoja(q) === chaveLoja(p) &&
        Math.abs(diffDias(p.data, q.data)) <= 10,
    );
    if (gemea) {
      usadas.add(gemea.id);
      repetidas.add(p.id);
    }
  }
  return lista
    .filter((c) => !repetidas.has(c.id))
    .map((c) => ({
      ...c,
      valor: Math.abs(+c.valor),
      mes: competencia(c),
      categoria: categoriaDe(c),
      naoGasto: motivoNaoGasto(c),
      cartao: cartaoDaCompra(c),
      loja: chaveLoja(c),
      nomeLoja: nomeLoja(c),
      parcelaInfo: parcelaDe(c),
    }));
}
// Assinaturas: uma cobrança por mês, sem parcelas, fora de tarifas e encargos;
// serviço digital em 2 meses ou mais com valor estável (até 25%), ou qualquer
// outro tipo em 3 meses ou mais com o mesmo valor. Repetidos: 3 meses ou mais,
// ou 4 compras ou mais, que não sejam assinatura.
function recorrencias(gastos) {
  const grupos = new Map();
  // Parcelas de uma compra não são gasto que se repete.
  for (const c of gastos) {
    if (c.parcelaInfo) continue;
    if (!grupos.has(c.loja)) grupos.set(c.loja, []);
    grupos.get(c.loja).push(c);
  }
  const assinaturas = [],
    repetidos = [];
  for (const itens of grupos.values()) {
    const meses = new Set(itens.map((c) => c.mes));
    const porMes = Math.max(
      ...[...meses].map((m) => itens.filter((c) => c.mes === m).length),
    );
    const valores = itens.map((c) => c.valor).filter((v) => v > 0);
    const estavel =
      valores.length && Math.max(...valores) <= 1.25 * Math.min(...valores);
    const ultimo = itens.reduce((a, c) => (c.data > a.data ? c : a));
    const resumo = {
      loja: ultimo.loja,
      nome: ultimo.nomeLoja,
      categoria: ultimo.categoria.id,
      vezes: itens.length,
      meses: meses.size,
      total: r2(itens.reduce((a, c) => a + c.valor, 0)),
      ultimo: ultimo.data,
      valor: ultimo.valor,
    };
    // Serviço digital: 2 meses bastam. Outro tipo (academia, seguro): 3 meses
    // com o mesmo valor. Tarifas e encargos (anuidade, IOF) não entram.
    const mesmoValor =
      valores.length && Math.max(...valores) <= 1.01 * Math.min(...valores);
    if (
      porMes === 1 &&
      resumo.categoria !== "encargos" &&
      ((resumo.categoria === "assinaturas" && meses.size >= 2 && estavel) ||
        (meses.size >= 3 && mesmoValor))
    )
      assinaturas.push(resumo);
    else if (meses.size >= 3 || itens.length >= 4) repetidos.push(resumo);
  }
  assinaturas.sort((a, b) => b.valor - a.valor);
  repetidos.sort((a, b) => b.total - a.total);
  return { assinaturas, repetidos };
}

async function carregarCompras(forcar) {
  if (comprasPedido && !forcar) return comprasPedido;
  comprasEstado = "carregando";
  comprasPedido = (async () => {
    try {
      if (DEMO) comprasCartao = comprasDemo();
      else {
        if (!sb || !sessao) throw Error("sem sessão");
        const todas = [];
        for (let de = 0; de < 20000; de += 1000) {
          const { data, error } = await sb
            .from("compras_cartao")
            .select(
              "id,account_id,data,hora,valor,tipo,status,descricao,comerciante,categoria_banco,parcela,total_parcelas,valor_total,data_compra,fatura_id,fatura_vencimento",
            )
            .order("data", { ascending: false })
            .order("id", { ascending: true })
            .range(de, de + 999);
          if (error) throw error;
          todas.push(...(data || []));
          if (!data || data.length < 1000) break;
        }
        comprasCartao = todas;
      }
      comprasEstado = "";
    } catch (e) {
      comprasEstado = "erro";
      if (!comprasCartao) comprasCartao = null;
    }
    comprasPedido = null;
    if (UI.secao === "gastos") render();
  })();
  return comprasPedido;
}

function irParaGastos(idCartao) {
  UI.gastos = {
    ...(UI.gastos || {}),
    cartao: idCartao || null,
    categoria: null,
  };
  irPara("gastos");
}
function estadoGastos() {
  const g = (UI.gastos = UI.gastos || {});
  if (g.cartao && !S.cartoes.some((k) => k.id === g.cartao)) g.cartao = null;
  if (!mesValido(g.mes)) g.mes = mesDe(hojeISO());
  if (g.categoria && !CATEGORIA[g.categoria]) g.categoria = null;
  return g;
}
function chipCategoria(c) {
  const cat = CATEGORIA[c.categoria.id];
  return `<button type="button" class="chip-categoria" data-corrigir="${esc(c.id)}" style="--cor-cat:${cat.cor}" aria-label="Categoria: ${esc(cat.nome)}. Corrigir">${esc(cat.nome)}${c.categoria.sua ? " · sua" : ""}</button>`;
}
function linhaCompra(c, mostrarCartao) {
  const p = c.parcelaInfo;
  const detalhes = [
    dataCurta(c.data) + (c.hora ? " · " + esc(c.hora) : ""),
    p ? "Parcela " + p.n + (p.total ? "/" + p.total : "") : "",
    c.status === "PENDING" ? "Pendente no banco" : "",
    mostrarCartao && c.cartao ? esc(nomeCadastro(c.cartao)) : "",
  ].filter(Boolean);
  return `<li class="compra${c.naoGasto ? " nao-gasto" : ""}">
    <div class="compra-texto"><strong>${esc(c.nomeLoja)}</strong><small>${detalhes.join(" · ")}</small>
    ${c.naoGasto ? `<small class="fora">${esc(c.naoGasto)} · não conta como gasto</small>` : chipCategoria(c)}</div>
    <b class="${c.naoGasto ? "valor-pos" : ""}">${c.naoGasto && c.tipo === "CREDIT" ? "−" : ""}${fmt(c.valor)}</b>
  </li>`;
}
function barrasCategorias(gastos, total, selecionada) {
  const por = new Map();
  for (const c of gastos)
    por.set(c.categoria.id, r2((por.get(c.categoria.id) || 0) + c.valor));
  const linhas = [...por].sort((a, b) => b[1] - a[1]);
  if (!linhas.length) return "";
  return `<div class="barras-cat">${linhas
    .map(([id, v]) => {
      const cat = CATEGORIA[id];
      const pct = total > 0 ? Math.round((100 * v) / total) : 0;
      return `<button type="button" class="barra-cat" data-categoria="${id}" aria-pressed="${selecionada === id}" style="--cor-cat:${cat.cor};--pct:${Math.max(pct, 2)}%">
        <span class="rotulo-cat"><i></i>${esc(cat.nome)}</span><b>${fmt(v)}</b><small>${pct}%</small><span class="trilho"><span></span></span></button>`;
    })
    .join("")}</div>`;
}
function topLojas(gastos) {
  const por = new Map();
  for (const c of gastos) {
    const a = por.get(c.loja) || { nome: c.nomeLoja, total: 0, vezes: 0 };
    a.total = r2(a.total + c.valor);
    a.vezes++;
    por.set(c.loja, a);
  }
  return [...por.values()].sort((a, b) => b.total - a.total).slice(0, 8);
}
function blocoRecorrencias({ assinaturas, repetidos }, hoje) {
  const recente = (r) => diffDias(r.ultimo, hoje) <= 45;
  return `<section class="grupo">
    <h2>${ic("clock-3")} Assinaturas</h2>
    ${
      assinaturas.length
        ? `<ul class="lista-simples">${assinaturas
            .map(
              (r) =>
                `<li><span><strong>${esc(r.nome)}</strong><small>${r.meses} meses · última em ${dataCurta(r.ultimo)}${recente(r) ? "" : " · sem cobrança recente"}</small></span><b>${fmt(r.valor)}<small>por mês</small></b></li>`,
            )
            .join("")}</ul>`
        : `<p class="pequeno">Nenhuma cobrança mensal repetida com o mesmo valor apareceu ainda.</p>`
    }
  </section>
  <section class="grupo">
    <h2>${ic("layers")} Gastos que se repetem</h2>
    ${
      repetidos.length
        ? `<ul class="lista-simples">${repetidos
            .slice(0, 10)
            .map(
              (r) =>
                `<li><span><strong>${esc(r.nome)}</strong><small>${r.vezes} compras em ${r.meses} ${r.meses === 1 ? "mês" : "meses"} · média ${fmt(r.total / r.vezes)}</small></span><b>${fmt(r.total)}</b></li>`,
            )
            .join(
              "",
            )}</ul><small class="instrucao">Total somado em todo o histórico guardado.</small>`
        : `<p class="pequeno">Ainda não há compras que se repetem no histórico guardado.</p>`
    }
  </section>`;
}
function logoCartao(k) {
  const id = identidadeBanco(k);
  return id.nome
    ? `<span class="marca-cor" style="--cor-banco:${id.cor}">${id.icone}</span>`
    : ic("credit-card", 17);
}
function interruptorGestao(k) {
  const dentro = naGestao(k);
  return `<button type="button" class="interruptor" role="switch" aria-checked="${dentro}" data-gestao="${esc(k.id)}">
    <span class="trilho-switch"><span></span></span><span>${dentro ? "Entra na gestão geral" : "Fora da gestão geral"}</span></button>`;
}
function inicioHistorico(compras) {
  return compras.reduce((a, c) => (!a || c.data < a ? c.data : a), "");
}

function renderGastos() {
  const el = $("#tela-gastos");
  const g = estadoGastos();
  const hoje = hojeISO();
  if (comprasCartao === null && comprasEstado !== "erro" && !comprasPedido)
    carregarCompras();
  const cartao = g.cartao ? S.cartoes.find((k) => k.id === g.cartao) : null;
  const seletor = `<div class="seletor-cartoes" role="group" aria-label="Escolher cartão">
    <button type="button" data-ver-cartao="" aria-pressed="${!cartao}">${ic("layers", 17)}Todos</button>
    ${S.cartoes
      .map(
        (k) =>
          `<button type="button" data-ver-cartao="${esc(k.id)}" aria-pressed="${cartao?.id === k.id}">${logoCartao(k)}<span>${esc(nomeCadastro(k))}</span>${naGestao(k) ? "" : "<small>fora da gestão</small>"}</button>`,
      )
      .join("")}
  </div>`;
  if (!S.cartoes.length) {
    el.innerHTML = `<section class="grupo">${estadoInicial("credit-card", "Nenhum cartão", "Cadastre ou ligue um cartão para ver a fatura item a item.", "Ver contas", 'data-go="contas"')}</section>`;
    return;
  }
  let corpo;
  if (comprasCartao === null)
    corpo =
      comprasEstado === "erro"
        ? `<section class="grupo"><p>Não foi possível carregar as compras agora.</p><button class="btn peq sec" id="recarregarCompras">Tentar de novo</button></section>`
        : `<section class="grupo"><p class="pequeno" role="status">A carregar as compras dos cartões…</p></section>`;
  else corpo = cartao ? corpoCartao(cartao, g, hoje) : corpoGeral(g, hoje);
  el.innerHTML = seletor + corpo;
  // O cartão escolhido fica à vista na faixa de cartões.
  const faixa = $(".seletor-cartoes", el),
    escolhido = $('[aria-pressed="true"]', faixa);
  if (faixa && escolhido)
    faixa.scrollLeft = Math.max(
      0,
      escolhido.offsetLeft - faixa.offsetLeft - 16,
    );
  ligarGastos(el, g);
}
function navegacaoMes(g, meses) {
  const i = meses.indexOf(g.mes);
  return `<div class="navega-mes">
    <button type="button" data-mes-gastos="${esc(meses[i + 1] || "")}" aria-label="Mês anterior" ${i + 1 < meses.length ? "" : "disabled"}>${ic("chevron-left", 18)}</button>
    <strong>${nomeMes(g.mes)}</strong>
    <button type="button" data-mes-gastos="${esc(meses[i - 1] || "")}" aria-label="Próximo mês" ${i > 0 ? "" : "disabled"}>${ic("chevron-right", 18)}</button>
  </div>`;
}
function mesesDisponiveis(compras, g) {
  const atual = mesDe(hojeISO());
  const todos = new Set([atual, g.mes, ...compras.map((c) => c.mes)]);
  const ordenados = [...todos].sort().reverse();
  // Sem buracos: do mês mais recente ao mais antigo guardado.
  const lista = [];
  for (
    let m = ordenados[0];
    m >= ordenados[ordenados.length - 1];
    m = somaMeses(m, -1)
  )
    lista.push(m);
  return lista;
}
function resumoMes(gastos, anterior, rotulo) {
  const total = r2(gastos.reduce((a, c) => a + c.valor, 0));
  const totAnt = r2(anterior.reduce((a, c) => a + c.valor, 0));
  const dif = r2(total - totAnt);
  return {
    total,
    html: `<div class="resumo-gastos"><span>${esc(rotulo)}</span><strong>${fmt(total)}</strong>
      <small>${gastos.length} ${gastos.length === 1 ? "compra" : "compras"}${anterior.length ? ` · mês anterior ${fmt(totAnt)} (${dif > 0 ? "+" : dif < 0 ? "−" : ""}${fmt(Math.abs(dif))})` : ""}</small></div>`,
  };
}
function listaDoMes(itens, g, mostrarCartao) {
  const filtrados = g.categoria
    ? itens.filter((c) => !c.naoGasto && c.categoria.id === g.categoria)
    : itens;
  const ordenados = [...filtrados].sort(
    (a, b) =>
      b.data.localeCompare(a.data) ||
      String(b.hora || "").localeCompare(String(a.hora || "")) ||
      a.id.localeCompare(b.id),
  );
  return `${g.categoria ? `<p class="pequeno">Mostrando só <b>${esc(CATEGORIA[g.categoria].nome)}</b>. <button class="link" data-categoria="${g.categoria}">Ver todas</button></p>` : ""}
    ${ordenados.length ? `<ul class="lista-compras">${ordenados.map((c) => linhaCompra(c, mostrarCartao)).join("")}</ul>` : `<p class="pequeno">Nenhuma compra neste mês.</p>`}`;
}
function corpoCartao(k, g, hoje) {
  const conta = contaIdDoCartao(k);
  const todas = comprasValidas().filter((c) => conta && c.account_id === conta);
  const meses = mesesDisponiveis(todas, g);
  const doMes = todas.filter((c) => c.mes === g.mes);
  const gastos = doMes.filter((c) => !c.naoGasto);
  const anteriores = todas.filter(
    (c) => !c.naoGasto && c.mes === somaMeses(g.mes, -1),
  );
  const res = resumoMes(gastos, anteriores, "Gastos do mês neste cartão");
  const inicio = inicioHistorico(todas);
  return `<section class="grupo cartao-gastos">
    <h2>${cabecalhoBanco(k, "Cartão")}</h2>
    <div class="cartao-resumo"><span>Fatura do mês</span><b>${fmt(k.fatura)}</b><small>${esc(textoVencimento(vencimentoCartao(k, hoje)))}</small></div>
    ${botaoPagarNoBanco(k)}
    <details class="detalhes-cartao" open><summary>${ic("chevron-right", 16)}Detalhes do cartão<small>comprometido, mínimo e explicações</small></summary>${detalhesCartao(k, vencimentoCartao(k, hoje))}</details>
    ${interruptorGestao(k)}
    ${
      !conta
        ? `<p class="pequeno">Este cartão foi cadastrado à mão. As compras item a item chegam só dos cartões ligados ao banco. A fatura e os avisos continuam em Contas.</p>`
        : `<p class="pequeno">${inicio ? `Histórico guardado desde <b>${dataCurta(inicio)}</b>, a compra mais antiga que o banco entregou. Daqui para a frente, toda compra que chegar fica guardada, também depois de a fatura fechar.` : "Ainda não chegou nenhuma compra deste cartão. Elas aparecem aqui depois da próxima atualização do banco."}</p>`
    }
  </section>
  ${
    conta
      ? `<section class="grupo">
    ${navegacaoMes(g, meses)}
    ${res.html}
    ${barrasCategorias(gastos, res.total, g.categoria)}
    <h3 class="sub">Fatura item a item</h3>
    ${listaDoMes(doMes, g, false)}
  </section>
  ${blocoLojas(gastos)}
  ${blocoRecorrencias(recorrencias(todas.filter((c) => !c.naoGasto)), hoje)}`
      : ""
  }`;
}
function blocoLojas(gastos) {
  const lojas = topLojas(gastos);
  return lojas.length
    ? `<section class="grupo"><h2>${ic("store")} Onde mais gastou no mês</h2><ul class="lista-simples">${lojas
        .map(
          (l) =>
            `<li><span><strong>${esc(l.nome)}</strong><small>${l.vezes} ${l.vezes === 1 ? "compra" : "compras"}</small></span><b>${fmt(l.total)}</b></li>`,
        )
        .join("")}</ul></section>`
    : "";
}
function corpoGeral(g, hoje) {
  const dentro = S.cartoes.filter(naGestao);
  const ids = new Set(dentro.map(contaIdDoCartao).filter(Boolean));
  const todas = comprasValidas().filter((c) => ids.has(c.account_id));
  const meses = mesesDisponiveis(todas, g);
  const doMes = todas.filter((c) => c.mes === g.mes);
  const gastos = doMes.filter((c) => !c.naoGasto);
  const anteriores = todas.filter(
    (c) => !c.naoGasto && c.mes === somaMeses(g.mes, -1),
  );
  const res = resumoMes(
    gastos,
    anteriores,
    "Gastos do mês nos cartões da gestão",
  );
  const historico = S.cartoes
    .map((k) => {
      const conta = contaIdDoCartao(k);
      const ini = conta
        ? inicioHistorico(
            comprasValidas().filter((c) => c.account_id === conta),
          )
        : "";
      return `<li><span class="quem">${logoCartao(k)}<span><strong>${esc(nomeCadastro(k))}</strong><small>${!conta ? "Cadastrado à mão · sem compras do banco" : ini ? "Guardado desde " + dataCurta(ini) : "Nenhuma compra recebida ainda"}</small></span></span>${interruptorGestao(k)}</li>`;
    })
    .join("");
  return `<section class="grupo">
    ${navegacaoMes(g, meses)}
    ${res.html}
    ${dentro.length ? "" : `<p class="pequeno">Nenhum cartão está na gestão geral. Inclua um cartão abaixo.</p>`}
    ${barrasCategorias(gastos, res.total, g.categoria)}
  </section>
  ${blocoLojas(gastos)}
  ${blocoRecorrencias(recorrencias(todas.filter((c) => !c.naoGasto)), hoje)}
  <section class="grupo">
    <h2>${ic("credit-card")} Cartões na gestão</h2>
    <p class="pequeno">Escolha que cartões entram nas contas da gestão geral. Um cartão fora da gestão continua em Contas, com a fatura e os avisos, e a gestão dele continua ao tocar nele.</p>
    <ul class="lista-gestao">${historico}</ul>
  </section>
  <section class="grupo">
    <h2>${ic("receipt-text")} Compras do mês</h2>
    ${listaDoMes(doMes, g, true)}
  </section>`;
}
function ligarGastos(el, g) {
  $("#recarregarCompras", el)?.addEventListener("click", () => {
    carregarCompras(true);
    render();
  });
  $$("[data-ver-cartao]", el).forEach(
    (b) =>
      (b.onclick = () => {
        g.cartao = b.dataset.verCartao || null;
        g.categoria = null;
        render();
      }),
  );
  $$("[data-mes-gastos]", el).forEach(
    (b) =>
      (b.onclick = () => {
        if (!mesValido(b.dataset.mesGastos)) return;
        g.mes = b.dataset.mesGastos;
        g.categoria = null;
        render();
      }),
  );
  $$("[data-categoria]", el).forEach(
    (b) =>
      (b.onclick = () => {
        g.categoria =
          g.categoria === b.dataset.categoria ? null : b.dataset.categoria;
        render();
      }),
  );
  $$("[data-gestao]", el).forEach(
    (b) =>
      (b.onclick = () => {
        const k = S.cartoes.find((x) => x.id === b.dataset.gestao);
        if (!k) return;
        const dentro = naGestao(k);
        S.settings.foraDaGestao = {
          ...(objeto(S.settings.foraDaGestao) ? S.settings.foraDaGestao : {}),
          [k.id]: dentro,
        };
        guardar();
        toast(
          dentro
            ? `${nomeCadastro(k)} saiu da gestão geral. O cartão continua em Contas.`
            : `${nomeCadastro(k)} voltou para a gestão geral.`,
        );
        render();
      }),
  );
  $$("[data-corrigir]", el).forEach(
    (b) => (b.onclick = () => corrigirCategoria(b.dataset.corrigir)),
  );
}
function corrigirCategoria(id) {
  const c = comprasValidas().find((x) => x.id === id);
  if (!c) return;
  const auto = categoriaAutomatica(c);
  const atual = c.categoria;
  abrirModal(
    `<h3>Categoria de ${esc(c.nomeLoja)}</h3>
    <p>Vale para todas as compras deste estabelecimento, as que já estão guardadas e as que vierem.</p>
    <div class="opcoes-cat">
      <button type="button" class="opcao-cat" data-cat="" aria-pressed="${!atual.sua}">Automática <small>(${esc(CATEGORIA[auto].nome)})</small></button>
      ${CATEGORIAS.map(
        ([cid, nome, cor]) =>
          `<button type="button" class="opcao-cat" data-cat="${cid}" style="--cor-cat:${cor}" aria-pressed="${atual.sua && atual.id === cid}"><i></i>${esc(nome)}</button>`,
      ).join("")}
    </div>
    <div class="modal-botoes"><button class="btn sec" id="catVoltar">Voltar</button></div>`,
    true,
  );
  $("#catVoltar").onclick = fecharModal;
  $$("#modal [data-cat]").forEach(
    (b) =>
      (b.onclick = () => {
        S.settings.categoriasLoja = {
          ...correcoesCategoria(),
          [c.loja]: b.dataset.cat,
        };
        guardar();
        fecharModal();
        // Sem filtro, para a compra corrigida continuar à vista.
        if (UI.gastos) UI.gastos.categoria = null;
        toast(
          b.dataset.cat
            ? `${c.nomeLoja}: ${CATEGORIA[b.dataset.cat].nome}.`
            : `${c.nomeLoja} voltou à categoria automática.`,
        );
        render();
      }),
  );
}
