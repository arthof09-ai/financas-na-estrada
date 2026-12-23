"use strict";
// Chaves dos PNGs de marcasBancarias. Tons fixos a partir dos ícones locais,
// separados por luminosidade. Para Itaú, o laranja de marca pedido pelo dono.
const coresInstituicoes = {
  inter: "#ff8000",
  itau: "#bf4900",
  bmg: "#e46726",
  maree: "#ff4700",
  cresol: "#eaa300",
  bradesco: "#a60350",
  santander: "#e40000",
  bradescard: "#e74591",
  bnb: "#851632",
  cora: "#ff5272",
  sicredi: "#146e37",
  picpay: "#14cf79",
  sicoob: "#afc900",
  stone: "#25b815",
  original: "#009557",
  amazonia: "#003c2d",
  sofisa: "#00a88f",
  midway: "#005655",
  caixa: "#148dce",
  digio: "#243e66",
  btg: "#195ab4",
  mercadopago: "#00bcff",
  neon: "#00efe4",
  pan: "#00a3b8",
  bv: "#3441d5",
  dock: "#04cdcd",
  agibank: "#0068ff",
  banrisul: "#389cff",
  banestes: "#004b8d",
  carrefour: "#5972aa",
  crefisa: "#006d94",
  daycoval: "#001c55",
  genial: "#00219e",
  mercantil: "#1526ff",
  safra: "#060638",
  nubank: "#820ad1",
  nuinvest: "#ad51ec",
  celcoin: "#806dfb",
  infinitepay: "#342451",
  bb: "#f5ed29",
  "99pay": "#ffcc00",
  pagbank: "#92cece",
  unicred: "#958146",
  xp: "#101010",
  c6: "#414141",
  brb: "#22232a",
  realize: "#888888",
  recargapay: "#49616c",
};
function corInstituicao(arquivo, nome) {
  if (arquivo) return coresInstituicoes[arquivo];
  if (!nome) return "#74858e";
  // Instituições manuais fora do catálogo não têm marca verificada.
  // Usar a mesma cor auxiliar para o mesmo nome em qualquer aparelho.
  let hash = 2166136261;
  for (const c of nome)
    hash = Math.imul(hash ^ c.codePointAt(0), 16777619) >>> 0;
  return `hsl(${hash % 360} 45% ${36 + ((hash >>> 9) % 24)}%)`;
}

function identidadeBanco(item, investimento = false) {
  // Em "Reserva · CDB XP", XP pode ser o emissor, não a corretora.
  const { nome, arquivo } = reconhecerBanco(item, investimento);
  const normalizado = nome
    .normalize("NFC")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
  const chave = arquivo ? "marca:" + arquivo : "manual:" + normalizado;
  const cor = corInstituicao(arquivo, normalizado);
  const iniciais = nome
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
  const icone = arquivo
    ? `<img class="marca banco" src="assets/bancos/${arquivo}.png" alt="">`
    : `<span class="marca banco" aria-hidden="true">${iniciais ? esc(iniciais) : ic("landmark")}</span>`;
  return { nome, arquivo, icone, chave, cor };
}
function seloBanco(item, rotulo) {
  const banco = identidadeBanco(item);
  if (!banco.nome) return "";
  rotulo = semAgregador(rotulo);
  // Preserva o identificador do extrato, inclusive quando vier só o COMPE.
  const nome =
    rotulo && !String(rotulo).toLowerCase().includes(banco.nome.toLowerCase())
      ? `${banco.nome} · ${rotulo}`
      : rotulo || banco.nome;
  return `<span class="selo-banco marca-cor" style="--cor-banco:${banco.cor}">${banco.icone}<span>${esc(nome)}</span></span>`;
}

// Movimento do banco: o rótulo gravado pela ponte vale se casar com o
// catálogo. Senão, a instituição da conta ou cartão ligado ao movimento.
// O nome do agregador nunca aparece; sem pista, o selo fica de fora.
function origemTx(tx) {
  const propria = reconhecerBanco({ banco: tx?.banco });
  if (propria.arquivo) return { item: { banco: tx.banco }, rotulo: tx.banco };
  const ids = tx?.account_id
    ? ["pluggy-contas-" + tx.account_id, "pluggy-cartoes-" + tx.account_id]
    : [];
  const conta = [...(S.contas || []), ...(S.cartoes || [])].find((c) =>
    ids.includes(c.ponteId),
  );
  if (conta && reconhecerBanco(conta).nome) return { item: conta };
  return { item: { banco: tx?.banco }, rotulo: tx?.banco };
}
function seloTx(tx) {
  const { item, rotulo } = origemTx(tx);
  return seloBanco(item, rotulo);
}
function arquivoTx(tx) {
  return reconhecerBanco(origemTx(tx).item).arquivo;
}
// Nome do cadastro (conta, cartão, investimento) sem o agregador. Sem sobra,
// a instituição identificada. Não confundir com nomeProduto(), o produto
// vendido (bolo de pote), em app.js: a revisão 10 usou o mesmo nome e a
// declaração posterior escondia a outra (corrigido na revisão 10.5).
function nomeCadastro(c, investimento = false) {
  return (
    semAgregador(c?.nome) ||
    reconhecerBanco(c || {}, investimento).nome ||
    "Sem nome"
  );
}

// Revisão 13 (item 21) · "Pagar no banco". Só bancos com o aplicativo
// conferido na loja (pacote Android) e o site oficial. A instituição vem da
// identificação de verdade do cartão (nunca do agregador); fora desta lista,
// ou sem instituição, o botão não aparece. A ferramenta de conexão só lê: o
// pagamento é sempre no aplicativo do banco, com a senha do dono. Nenhum
// atalho até a tela da fatura foi provado, por isso o botão abre o aplicativo
// (tela inicial, depois da senha) e, sem ele, o site do banco.
// Revisão 17 (item 34) · "dominio": endereço do banco que o próprio banco
// liga ao aplicativo no seu /.well-known/assetlinks.json (Android App Links,
// "handle_all_urls"), conferido em 19/12/2026: inter.co → br.com.intermedium,
// www.itau.com.br → com.itau, www.digio.com.br → br.com.digio. A Caixa não
// publica o ficheiro (erro 500 em www.caixa.gov.br): sem domínio conferido.
const APPS_PAGAMENTO = {
  caixa: {
    pacote: "br.gov.caixa.cartoes",
    app: "Cartões CAIXA",
    site: "https://www.caixa.gov.br/atendimento/aplicativos/app-cartoes/Paginas/default.aspx",
  },
  inter: {
    pacote: "br.com.intermedium",
    app: "Inter",
    site: "https://inter.co/",
    dominio: "inter.co",
  },
  itau: {
    pacote: "com.itau",
    app: "Itaú",
    site: "https://www.itau.com.br/",
    dominio: "www.itau.com.br",
  },
  digio: {
    pacote: "br.com.digio",
    app: "Digio",
    site: "https://www.digio.com.br/",
    dominio: "www.digio.com.br",
  },
};
// O atalho da revisão 13 (fica para o teste de comparação no telefone). O
// Chrome acrescenta a categoria BROWSABLE a todo intent vindo de uma página;
// a atividade de arranque (MAIN/LAUNCHER) dos aplicativos não a declara, por
// isso o intent nunca resolve e o Chrome segue sempre o browser_fallback_url.
function intentRevisao13(d) {
  return (
    "intent://#Intent;action=android.intent.action.MAIN;category=android.intent.category.LAUNCHER;package=" +
    d.pacote +
    ";S.browser_fallback_url=" +
    encodeURIComponent(d.site) +
    ";end"
  );
}
// Revisão 17: um intent que o Chrome aceita abrir — VIEW de um endereço
// https do banco, preso ao pacote do banco (nenhum outro aplicativo pode
// responder). Abre o aplicativo se ele trata esse endereço; senão, o site.
function intentAplicativo(d) {
  const host = d.dominio || new URL(d.site).host;
  return (
    "intent://" +
    host +
    "/#Intent;scheme=https;package=" +
    d.pacote +
    ";S.browser_fallback_url=" +
    encodeURIComponent(d.site) +
    ";end"
  );
}
function destinoPagamento(c, ua = navigator.userAgent) {
  const marca = identidadeBanco(c || {});
  const destino = marca.arquivo && APPS_PAGAMENTO[marca.arquivo];
  if (!destino) return null;
  // Android: abre o aplicativo do banco; sem ele, o navegador cai no site.
  const href = /Android/i.test(ua || "")
    ? intentAplicativo(destino)
    : destino.site;
  return {
    ...destino,
    banco: marca.nome,
    arquivo: marca.arquivo,
    href,
    android: href.startsWith("intent:"),
  };
}
function botaoPagarNoBanco(c) {
  const d = destinoPagamento(c);
  if (!d) return "";
  return `<a class="link pagar-banco" data-pagar-banco="${esc(c.id)}" href="${esc(d.href)}"${d.android ? "" : ' target="_blank" rel="noopener"'} aria-label="Pagar no banco: abrir ${d.android ? "o aplicativo" : "o site"} ${esc(d.banco)}">${ic("landmark", 15)} Pagar no banco</a>`;
}

function previaBanco(campo) {
  const previa = document.createElement("div");
  previa.className = "previa-banco";
  campo.after(previa);
  const atualizar = () => {
    previa.innerHTML = seloBanco({ banco: campo.value });
  };
  campo.addEventListener("input", atualizar);
  atualizar();
}

function composicaoPorBanco(contas, investimentos) {
  const mapa = new Map();
  function somar(item, investimento) {
    const banco = identidadeBanco(item, investimento);
    if (!mapa.has(banco.chave))
      mapa.set(banco.chave, { ...banco, contas: 0, investimentos: 0 });
    const grupo = mapa.get(banco.chave);
    if (investimento) grupo.investimentos += Number(item.valor) || 0;
    else grupo.contas += Number(item.saldo) || 0;
  }
  contas.forEach((item) => somar(item, false));
  investimentos.forEach((item) => somar(item, true));
  return [...mapa.values()]
    .map((b) => ({ ...b, valor: r2(b.contas + b.investimentos) }))
    .sort((a, b) => b.valor - a.valor || a.nome.localeCompare(b.nome, "pt-BR"));
}

function percentualBanco(fracao) {
  if (fracao > 0 && fracao < 0.001) return "&lt;0,1%";
  if (fracao < 1 && fracao > 0.999) return "&gt;99,9%";
  return (
    (fracao * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "%"
  );
}
function graficoBancos(bancos, total) {
  if (!bancos.length) return "";
  const negativo = bancos.some((b) => b.valor < 0);
  const soma = r2(bancos.reduce((t, b) => t + b.valor, 0));
  const mostrar = total > 0 && !negativo && soma === total;
  const semOrigem = bancos.some((b) => !b.nome);
  const unidade = semOrigem
    ? ["grupo", "grupos"]
    : ["instituição", "instituições"];
  const positivos = bancos.filter((b) => b.valor > 0).length;
  let inicio = 0;
  const fatias = mostrar
    ? bancos
        .map((b, i) => {
          if (!b.valor) return "";
          const tamanho = (b.valor / total) * 100;
          // A folga só serve para separar tons vizinhos, sem engolir saldos pequenos.
          const folga = positivos > 1 ? Math.min(0.55, tamanho * 0.06) : 0;
          const fatia = `<circle data-fatia="${i}" cx="60" cy="60" r="49" pathLength="100"
      stroke="${b.cor}" stroke-dasharray="${tamanho - folga} 100" stroke-dashoffset="${-(inicio + folga / 2)}">
      <title>${esc(b.nome) || "Sem instituição"} · ${fmt(b.valor)}</title></circle>`;
          inicio += tamanho;
          return fatia;
        })
        .join("")
    : "";
  const rotulo = negativo
    ? "Há saldo negativo. Os valores líquidos aparecem sem percentuais."
    : total === 0
      ? "Sem saldo para dividir entre as instituições."
      : "Valores com frações de centavo. Confira os saldos de origem.";
  return `<section class="grupo por-banco" aria-labelledby="titulo-bancos">
    <h2 id="titulo-bancos">${ic("landmark")} Por instituição</h2>
    <div class="distribuicao">
    ${
      mostrar
        ? `<div class="anel-carteira">
      <svg aria-hidden="true" viewBox="0 0 120 120"><g transform="rotate(-90 60 60)">${fatias}</g></svg>
      <div class="miolo" aria-hidden="true"><strong>${bancos.length}</strong>${unidade[bancos.length === 1 ? 0 : 1]}</div>
    </div>`
        : `<small class="explica-saldos">${rotulo}</small>`
    }
    <div class="legenda-bancos">${bancos
      .map(
        (
          b,
          i,
        ) => `<button type="button" class="chave-banco" data-banco-indice="${i}" style="--cor-banco:${b.cor}" aria-pressed="false" aria-controls="dados-instituicao">
        <span class="marca-cor">${b.icone}<span class="nome-legenda">${esc(b.nome) || "Sem instituição"}</span></span>
        <span class="numeros-banco"><b>${fmt(b.valor)}</b>${mostrar ? `<span>${percentualBanco(b.valor / total)}</span>` : ""}</span>
      </button>`,
      )
      .join("")}
    <div id="dados-instituicao" aria-live="polite">Toque numa instituição para ver a composição.</div>
    </div></div>
    </section>`;
}

function ligarGrafico(el, bancos) {
  const grafico = $(".por-banco", el);
  if (!grafico) return;
  const miolo = $(".miolo", grafico);
  const detalhes = $("#dados-instituicao", grafico);
  const inicial = miolo?.innerHTML;
  const dica = detalhes.innerHTML;
  let atual = null;
  function escolher(indice) {
    atual = indice === atual ? null : indice;
    const b = bancos[atual];
    for (const botao of $$("[data-banco-indice]", grafico))
      botao.setAttribute(
        "aria-pressed",
        String(+botao.dataset.bancoIndice === atual),
      );
    for (const fatia of $$("[data-fatia]", grafico))
      fatia.classList.toggle("atenuada", !!b && +fatia.dataset.fatia !== atual);
    if (miolo)
      miolo.innerHTML = b
        ? `${b.icone}<b>${esc(b.nome) || "Sem instituição"}</b>`
        : inicial;
    // A abertura acompanha o par escolhido, mesmo com muitas instituições.
    detalhes.style.gridRow = b ? String(Math.floor(atual / 2) + 2) : "";
    detalhes.innerHTML = b
      ? `<strong>${esc(b.nome) || "Sem instituição"}</strong><div class="abertura-banco"><span>Nas contas<b>${fmt(r2(b.contas))}</b></span><span>Investimentos<b>${fmt(r2(b.investimentos))}</b></span></div>`
      : dica;
  }
  for (const botao of $$("[data-banco-indice]", grafico))
    botao.onclick = () => escolher(+botao.dataset.bancoIndice);
  for (const fatia of $$("[data-fatia]", grafico))
    fatia.onclick = () => escolher(+fatia.dataset.fatia);
}
