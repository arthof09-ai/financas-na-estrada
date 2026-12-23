"use strict";
const ic = (n, size = 20) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24"><use href="assets/icons.svg#${n}"/></svg>`;
const padroes = {
  uber: "Uber",
  f99: "99",
  uber99: "Uber/99",
  hforte: "Empresa",
  pirulito: "Pirulito",
  get bolo() {
    return nomeProdutoTitulo();
  },
  outros: "Outros",
  gasto: "Gasto",
  ajuste: "Tirar do dia",
  pix: "Pix recebido",
  contafixa: "Conta fixa mensal",
};
const simbolos = {
  uber: "car-front",
  f99: "car-front",
  uber99: "car-front",
  hforte: "building-2",
  pirulito: "candy",
  bolo: "cake-slice",
  outros: "package",
  gasto: "receipt-text",
  ajuste: "minus",
  pix: "banknote",
  contafixa: "calendar-days",
};
const fonteValida = (f) =>
  typeof f === "string" &&
  /^[a-zA-Z0-9_-]+$/.test(f) &&
  !(f in Object.prototype);
const FONTES = new Proxy(
  {},
  {
    get: (_, f) => ({
      nome: padroes[f] || S.settings.fontes?.[f]?.nome || f,
      icone: simbolos[f] || "store",
    }),
  },
);
function catalogo() {
  return [
    ...new Set([
      ...Object.keys(padroes).slice(0, 7),
      ...Object.keys(S.settings.fontes || {}),
      ...indice().fontes,
    ]),
  ].filter((f) => fonteValida(f) && (f !== "hforte" || souDono()));
}
// Revisão 18 (item 37) · fontes que se podem ESCOLHER para criar ou mudar
// um lançamento. Uber/99 (uber99) é a fonte legada de antes da separação: só
// existe nos lançamentos antigos e continua a ler-se no histórico e nos
// recordes, mas não se oferece para lançamentos novos.
function fontesNovas() {
  return catalogo().filter((f) => f !== "uber99");
}
// Num lançamento antigo que já é Uber/99, o valor atual fica no seletor (para
// guardar a edição não trocar a fonte às escondidas), marcado como legado.
function opcoesFonte(atual) {
  const lista = fontesNovas();
  if (atual === "uber99" && catalogo().includes("uber99")) lista.push("uber99");
  return lista;
}
function nomeOpcaoFonte(f) {
  return FONTES[f].nome + (f === "uber99" ? " (antes da separação)" : "");
}
function fontesVisiveis() {
  return catalogo().filter(
    (f) =>
      f !== "uber99" &&
      (f === "bolo"
        ? S.settings.produtoAtivo
        : (S.settings.ativas?.[f] ??
          (souDono() ||
            indice().fontes.has(f) ||
            ["uber", "f99", "outros"].includes(f)))),
  );
}
function ativarFonte(f, valor) {
  if (f === "bolo") S.settings.produtoAtivo = valor;
  else (S.settings.ativas ??= {})[f] = valor;
}
function marcaFonte(f) {
  return `<span class="marca ${f}">${f === "uber" ? "Uber" : f === "f99" ? "99" : ic(FONTES[f].icone)}</span>`;
}
function formFonte(f) {
  abrirModal(`<h3>${f ? "Renomear fonte" : "Nova fonte de renda"}</h3>
 <div class="campo"><label>Nome da fonte</label><input id="novaFonte" maxlength="38" value="${f ? esc(FONTES[f].nome) : ""}" placeholder="Ex. Corridas particulares"></div>
 <div class="modal-botoes"><button class="btn sec" id="voltaFonte">Voltar</button><button class="btn" id="salvaFonte">Salvar</button></div>`);
  $("#novaFonte").focus();
  $("#voltaFonte").onclick = fecharModal;
  $("#salvaFonte").onclick = () => {
    const nome = $("#novaFonte").value.trim();
    const igual = (n) =>
      nome.localeCompare(n, "pt-BR", { sensitivity: "base" }) === 0;
    if (
      !nome ||
      [
        ...catalogo()
          .filter((x) => x !== f)
          .map((x) => FONTES[x].nome),
        ...Object.values(padroes),
        "Gastos",
      ].some(igual)
    )
      return toast("Use um nome diferente das fontes existentes.");
    const id = f || "r_" + uid();
    (S.settings.fontes ??= {})[id] = { nome };
    if (!f) ativarFonte(id, true);
    guardar();
    fecharModal();
    if ($("#folha.aberto")) folhaFontes();
    render();
    toast("Fonte salva");
  };
}
function perfilFontes() {
  return `${DEMO ? `<div class="grupo"><h2>Modo de teste</h2><p>Dados fictícios salvos neste navegador. Use apenas exemplos.</p><div class="seg perfis-demo">${["Completo", "Semanal", "Só Uber", "Carteira real"].map((n, i) => `<button data-demo="${i}" class="${i === perfilDemo ? "sel" : ""}">${n}</button>`).join("")}</div><button class="link" id="resetDemo">Restaurar exemplos deste perfil</button></div>` : ""}
 <div class="grupo"><h2>Fontes de renda<button class="acao link" data-nova>${ic("plus", 17)} Nova fonte</button></h2>
 <p class="pequeno">Escolha o que aparece ao lançar. O histórico continua disponível quando você oculta uma fonte.</p>
 ${catalogo()
   .filter((f) => f !== "uber99")
   .map(
     (
       f,
     ) => `<div class="linha"><label class="flex">${marcaFonte(f)} ${esc(FONTES[f].nome)}</label>
 <span class="flex">${S.settings.fontes?.[f] ? `<button class="icon" aria-label="Renomear" data-renomear="${f}">${ic("pencil", 17)}</button>` : ""}<input class="toggle" aria-label="Mostrar ${esc(FONTES[f].nome)}" type="checkbox" data-ativa="${f}" ${fontesVisiveis().includes(f) ? "checked" : ""}></span></div>`,
   )
   .join("")}</div>`;
}
function ligarPerfil() {
  $$("[data-ativa]").forEach(
    (el) =>
      (el.onchange = () => {
        const f = el.dataset.ativa;
        if (!el.checked && fontesVisiveis().length === 1) {
          el.checked = true;
          return toast("Mantenha ao menos uma fonte ativa.");
        }
        ativarFonte(f, el.checked);
        $("#pProdutoAtivo").checked = S.settings.produtoAtivo;
        guardar();
      }),
  );
  $$("[data-renomear]").forEach(
    (el) => (el.onclick = () => formFonte(el.dataset.renomear)),
  );
  if (DEMO) {
    $$("[data-demo]").forEach(
      (el) =>
        (el.onclick = () => {
          localStorage.setItem("perfilDemo", el.dataset.demo);
          location.reload();
        }),
    );
    $("#resetDemo").onclick = () =>
      confirmar(
        "Restaurar exemplos?",
        "Isso apaga apenas as mudanças de teste deste perfil.",
        "Restaurar",
        () => {
          localStorage.removeItem(CHAVE);
          location.reload();
        },
      );
  }
}
function desligarVenda(l) {
  if (!l.vendaId) return;
  registarApagado(l.vendaId);
  S.vendasBolo = S.vendasBolo.filter((v) => v.id !== l.vendaId);
  delete l.vendaId;
}
function atualizarVenda(l) {
  if (l.fonte !== "bolo") return desligarVenda(l);
  const v = S.vendasBolo.find((v) => v.id === l.vendaId);
  if (v) Object.assign(v, { data: l.data, valor: l.valor });
}
let cacheDados = null;
// A contagem usa o bruto confirmado da jornada em centavos, antes de
// retiradas e gastos. Os valores financeiros continuam integrais.
const CORTE_DIA_CENTAVOS = 10000;
// Em importações antigas pode haver frações de centavo. Deslocar a
// vírgula decimal antes de arredondar evita 1.005 * 100 = 100.499...
// e reproduz round(numeric, 2) do PostgreSQL, inclusive para negativos.
function centavosDaJornada(valor) {
  const bruto = Math.abs(valor);
  const produto = bruto * 100;
  if (Number.isInteger(produto)) return Math.sign(valor) * produto;
  const [mantissa, expoente = "0"] = String(bruto).split("e");
  return (
    Math.sign(valor) *
    Math.round(Number(mantissa + "e" + (Number(expoente) + 2)))
  );
}
function indice() {
  if (cacheDados?.estado === S) return cacheDados;
  const dias = new Map(),
    meses = new Map(),
    fontes = new Set();
  for (const l of S.lancamentos) {
    if (!dias.has(l.data))
      dias.set(l.data, {
        lista: [],
        fontes: {},
        entrou: 0,
        saiu: 0,
        brutoCentavos: 0,
      });
    const d = dias.get(l.data),
      m = mesDe(l.data);
    if (!meses.has(m)) meses.set(m, { dias: new Set(), fontes: {} });
    d.lista.push(l);
    if (l.estado !== "confirmado") continue;
    const centavos = centavosDaJornada(l.valor);
    if (l.fonte === "gasto") {
      d.saiu = r2(d.saiu + centavos / 100);
      continue;
    }
    const ajuste = l.fonte === "ajuste",
      f = ajuste ? l.deFonte : l.fonte,
      valor = (ajuste ? -centavos : centavos) / 100;
    d.entrou = r2(d.entrou + valor);
    if (!ajuste) d.brutoCentavos += centavos;
    if (f) {
      fontes.add(f);
      d.fontes[f] = r2((d.fontes[f] || 0) + valor);
    }
  }
  // O ajuste inteiro já foi deduzido da diária. Na repartição, uma
  // fonte esgotada não gera débito em outro dia do mesmo mês.
  for (const [data, d] of dias) {
    const mes = meses.get(mesDe(data));
    if (d.brutoCentavos > 0) mes.temGanhos = true;
    if (d.brutoCentavos > CORTE_DIA_CENTAVOS) mes.dias.add(data);
    for (const [f, v] of Object.entries(d.fontes)) {
      if (v <= 0) delete d.fontes[f];
      else mes.fontes[f] = r2((mes.fontes[f] || 0) + v);
    }
  }
  return (cacheDados = { estado: S, dias, meses, fontes });
}
const lancDia = (dia) => indice().dias.get(dia)?.lista || [];
const totalDiaFonte = (dia) => indice().dias.get(dia)?.fontes || {};
const totalMesFonte = (mes) => indice().meses.get(mes)?.fontes || {};
function somaDia(dia) {
  const { entrou = 0, saiu = 0 } = indice().dias.get(dia) || {};
  return { entrou, saiu, sobrou: r2(entrou - saiu) };
}
function ganhoMesAte(mes, antes) {
  let t = 0;
  for (let i = 1; i <= 31; i++) {
    const d = mes + "-" + pad(i);
    if (antes && d >= antes) break;
    t = r2(t + somaDia(d).entrou);
  }
  return t;
}
function diaTrabalhado(dia) {
  return indice().meses.get(mesDe(dia))?.dias.has(dia) ?? false;
}
function diasTrabalhadosMes(mes, antes) {
  return [...(indice().meses.get(mes)?.dias || [])].filter(
    (d) => !antes || d < antes,
  ).length;
}
const filtro = { busca: "", fonte: "", mes: "", limite: 12 };
function filtrarExtrato() {
  return S.lancamentos.filter(
    (l) =>
      (!filtro.mes || mesDe(l.data) === filtro.mes) &&
      (!filtro.fonte || [l.fonte, l.deFonte].includes(filtro.fonte)) &&
      [l.nota, FONTES[l.fonte].nome, fmt(l.valor), dataCurta(l.data)]
        .join(" ")
        .toLowerCase()
        .includes(filtro.busca.toLowerCase()),
  );
}
function controlesExtrato(n) {
  return `<h2>Histórico de lançamentos</h2><div class="busca campo"><input type="search" aria-label="Buscar no histórico" placeholder="Buscar nota, valor ou data" id="busca" value="${esc(filtro.busca)}"><select aria-label="Filtrar fonte" id="fFonte"><option value="">Todas as fontes</option>${[...catalogo(), "gasto", "ajuste"].map((f) => `<option value="${f}" ${filtro.fonte === f ? "selected" : ""}>${esc(FONTES[f].nome)}</option>`).join("")}</select>
 <input type="month" aria-label="Mês" id="fMes" value="${filtro.mes}"></div><div class="flex"><span class="pequeno">${n === 1 ? "1 dia com lançamentos" : n + " dias com lançamentos"}</span> <button class="link" id="limpa">Limpar filtros</button></div>`;
}
function ligarExtrato(n) {
  const atualizarFiltro = () => {
    filtro.limite = 12;
    render();
  };
  $("#fFonte").onchange = (e) => {
    filtro.fonte = e.target.value;
    atualizarFiltro();
  };
  $("#fMes").onchange = (e) => {
    filtro.mes = e.target.value;
    atualizarFiltro();
  };
  $("#busca").oninput = (e) => {
    filtro.busca = e.target.value;
    const pos = e.target.selectionStart;
    atualizarFiltro();
    $("#busca").focus({ preventScroll: true });
    $("#busca").setSelectionRange(pos, pos);
  };
  $("#limpa").onclick = () => {
    Object.assign(filtro, { busca: "", mes: "", fonte: "" });
    atualizarFiltro();
  };
  if (n > filtro.limite) {
    $("#busca")
      .closest(".grupo")
      .insertAdjacentHTML(
        "beforeend",
        '<button class="btn sec" id="maisDias">Mostrar mais dias</button>',
      );
    $("#maisDias").onclick = () => {
      filtro.limite += 30;
      render();
    };
  }
}
function linhaLancamento(l) {
  const negativo = ["ajuste", "gasto"].includes(l.fonte);
  const desc = [
    l.hora,
    l.deFonte ? "De " + FONTES[l.deFonte].nome : "",
    l.nota,
    l.estado === "pendente" ? "Pendente" : "",
  ]
    .filter(Boolean)
    .join(" · ");
  return `<button class="linha tocavel" data-lanc="${esc(l.id)}">${marcaFonte(l.fonte)}<span>${esc(FONTES[l.fonte].nome)}<small>${esc(desc)}</small></span><b class="${negativo ? "valor-neg" : "valor-pos"}">${negativo ? "−" : "+"} ${fmt(l.valor)}</b>${ic("chevron-right", 16)}</button>`;
}
// No limite do mês cada semana contribui só com a sua parte.
function semanasDoMes(mes, importado, aberta) {
  const fim = diasNoMes(mes),
    hoje = hojeISO();
  const blocos = [];
  for (let primeiro = 1; primeiro <= fim;) {
    const inicio = mes + "-" + pad(primeiro);
    const ultimo = Math.min(
      fim,
      primeiro + 6 - diffDias(segundaDe(inicio), inicio),
    );
    const expandida = aberta === inicio;
    let subtotal = 0,
      linhas = "";
    for (let i = primeiro; i <= ultimo; i++) {
      const data = mes + "-" + pad(i);
      const valor = somaDia(data).entrou;
      subtotal = r2(subtotal + valor);
      if (expandida) {
        const inf = S.dias[data] || {};
        const movimento = !!(lancDia(data).length || inf.km || inf.horas);
        const futuro = data > hoje && !movimento;
        const rotulo = rotuloDia(data).split(" · ")[0].replace("-feira", "");
        linhas += `<button class="linha dia-semana${data === hoje ? " dia-atual" : ""}" data-cal="dia:${data}" ${futuro ? "disabled" : ""}>
          <time datetime="${data}">${pad(i)}</time>
          <span>${rotulo}<small>${[inf.km ? esc(inf.km.toLocaleString("pt-BR")) + " km" : "", inf.horas ? fmtHoras(+inf.horas) : ""].filter(Boolean).join(" · ")}</small></span>
          <b>${valor || lancDia(data).length ? fmt(valor) : "—"}</b>${ic("chevron-right", 15)}
        </button>`;
      }
    }
    const intervalo =
      primeiro === ultimo ? "Dia " + primeiro : primeiro + " a " + ultimo;
    blocos.push(
      `<div class="bloco-semana"><button class="linha abre-semana" aria-expanded="${expandida}" data-cal="semana:${inicio}">
        <span class="icone-semana" aria-hidden="true">${ic("calendar-days", 18)}</span>
        <b>${intervalo}</b><span class="valor-pos">${importado ? "Sem detalhe" : fmt(subtotal)}</span>
        ${ic(expandida ? "chevron-down" : "chevron-right", 18)}
      </button>${expandida ? `<div class="dias-da-semana">${linhas}</div>` : ""}</div>`,
    );
    primeiro = ultimo + 1;
  }
  return `<div class="grupo semanas-mes" id="mes-semanas"><h2>${ic("layers")} Semanas do mês</h2><small class="instrucao-semana">Toque numa semana para ver os dias.${importado ? " O total importado não tem divisão por semana." : ""}</small>${blocos.join("")}</div>`;
}
function gradeMes(mes) {
  const inicio = mes + "-01";
  return `<div class="grupo" id="mes-grade"><h2>${ic("calendar-days")} Grade do mês<button class="link acao" data-atalho="mes-resumo">Resumo ${ic("chevron-down", 15)}</button></h2><div class="gradeMes">${["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((t) => `<b>${t}</b>`).join("")}${Array.from(
    { length: diasNoMes(mes) },
    (_, i) => {
      const d = mes + "-" + pad(i + 1);
      return `<button class="${d === hojeISO() ? "agora" : lancDia(d).length ? "mov" : ""}" ${!i ? `style="grid-column:${diffDias(segundaDe(d), d) + 1}"` : ""} aria-label="${rotuloDia(d)}" data-cal="dia:${d}" ${d > hojeISO() ? "disabled" : ""}>${i + 1}</button>`;
    },
  ).join("")}</div></div>`;
}
function folhaFontes() {
  const op = (f) =>
    `<button class="fonte-btn" data-f="${f}">${marcaFonte(f)}${f === "bolo" ? "Vendi · " : ""}${esc(FONTES[f].nome)}</button>`;
  abrirFolha(`<h3>Novo lançamento</h3><p>${rotuloDia(diaDaFolha())}</p>
 <div class="grade-fontes">${fontesVisiveis().map(op).join("")}<button class="fonte-btn" data-nova>${ic("plus")} Nova fonte</button></div>
 <button class="link" data-lote>${ic("layers")} Lançar vários ganhos</button>
 <div class="grade-fontes">${["pix", "gasto", "ajuste", "contafixa"].map(op).join("")}</div>
 <p class="pequeno">Gasto reduz o saldo. Tirar do dia também reduz o ganho e o progresso das metas.</p>
 <button class="btn sec full" data-fechar>Fechar o dia</button>`);
}
function abrirLote() {
  const dia = diaDaFolha();
  abrirFolha(`<h3>Ganhos por fonte</h3><p>${rotuloDia(dia)}</p>
 <p class="pequeno">Preencha apenas o que quer adicionar aos ganhos já registrados.</p>
 ${fontesVisiveis()
   .map(
     (f) =>
       `<div class="campo"><label>${esc(FONTES[f].nome)} · já entrou ${fmt(totalDiaFonte(dia)[f] || 0)}</label><input data-lote-f="${f}" type="number" min="0" step="0.01" inputmode="decimal" placeholder="0,00"></div>`,
   )
   .join("")}
 <button id="salvaLote" class="btn full">Adicionar ganhos</button>`);
  const valores = () =>
    $$("[data-lote-f]")
      .filter((i) => +i.value > 0)
      .map((i) => ({
        id: uid(),
        data: dia,
        hora: dia === hojeISO() ? agoraHora() : "",
        fonte: i.dataset.loteF,
        valor: +i.value,
        nota: "Total por fonte",
        estado: "confirmado",
      }));
  $("#folha").oninput = () => {
    if ($("#salvaLote"))
      $("#salvaLote").textContent =
        "Adicionar " + fmt(valores().reduce((t, l) => t + l.valor, 0));
  };
  $("#salvaLote").onclick = () => {
    const ls = valores();
    if (!ls.length) return toast("Preencha algum valor");
    const salvar = () => {
      S.lancamentos.push(...ls);
      guardar();
      fecharFolha();
      render();
      toast("Ganhos registrados");
    };
    if (ls.some((l) => pareceDuplicado(dia, l.fonte, l.valor)))
      confirmar(
        "Valores repetidos",
        "Um ganho igual já existe neste dia. Somar todos os valores mesmo assim?",
        "Somar",
        salvar,
      );
    else salvar();
  };
}
const secoes = {
  hoje: ["Hoje", "house", renderHoje],
  lancamentos: ["Lançamentos", "receipt-text", renderLancamentos],
  calendario: ["Calendário", "calendar-days", renderCalendario],
  contas: ["Contas", "wallet", renderContas],
  gastos: ["Gastos", "credit-card", renderGastos],
  metas: ["Metas", "target", renderMetas],
  recordes: ["Recordes", "trophy", renderMetas],
  perfil: ["Perfil", "user-round", renderPerfil],
  dev: ["Desenvolvedor", "settings-2", renderDev],
};
let SECOES_ATIVAS = [],
  diaCorrente = hojeISO();
function nav(id) {
  const [titulo, icone] = secoes[id];
  return `<button data-go="${id}" ${UI.secao === id ? 'aria-current="page"' : ""}>${ic(icone, 21)}${titulo}</button>`;
}
function navegarDia(dia) {
  UI.dia = dia;
  irPara("hoje");
}
function irPara(secao) {
  if (!SECOES_ATIVAS.some((s) => s.id === secao)) return;
  const trocou = UI.secao !== secao;
  UI.secao = secao;
  render();
  window.scrollTo(0, 0);
  // Revisão 19: só ao mudar de tela. Mudar o dia ou o mês abre direto.
  if (trocou) animarTroca();
}
function render() {
  avisarRecuperacao();
  $("#avisoLegado").hidden = !avisoMigracao && !S.revisaoLegado?.length;
  $("#avisoLegado").textContent =
    avisoMigracao ||
    (S.revisaoLegado?.length
      ? `${S.revisaoLegado.length} dados antigos precisam de revisão. Os originais estão no backup em Perfil e ficaram fora dos cálculos.`
      : "");
  const isoladas =
    S.revisaoLegado?.filter(
      (r) =>
        r?.campo === "conciliacao" && Array.isArray(r.original?.lancamentos),
    ) || [];
  if (isoladas.length) {
    const aviso = $("#avisoLegado");
    aviso.textContent =
      "Uma classificação concorrente foi separada para evitar crédito duplicado. A classificação já sincronizada foi mantida.";
    const b = document.createElement("button");
    b.className = "btn peq";
    b.textContent = "Conferir";
    b.onclick = () =>
      abrirModal(
        `<h3>Classificações separadas</h3><p>Estas alterações ficaram separadas dos totais. Confira os lançamentos antes de fazer alterações.</p>${isoladas
          .flatMap((r) => [
            ...r.original.lancamentos,
            ...(Array.isArray(r.original.exclusoes)
              ? r.original.exclusoes
              : []
            ).map((x) => ({ ...x, exclusao: true })),
          ])
          .filter((l) => objeto(l))
          .map(
            (l) =>
              `<div class="linha"><span>${l.exclusao ? "Exclusão suspensa · " : ""}${esc(l.data)} · ${esc(FONTES[l.fonte].nome)}</span><b>${fmt(l.valor)}</b></div>`,
          )
          .join(
            "",
          )}<button class="btn" data-go="lancamentos">Ver extrato</button>`,
      );
    aviso.append(b);
  }
  const sec = UI.secao,
    dia = UI.dia,
    hoje = hojeISO(),
    home = sec === "hoje";
  const nome =
    sessao.user.user_metadata?.full_name ||
    // Revisão 15: uma conta Apple pode chegar sem e-mail; não pode quebrar.
    (sessao.user.email || "").split("@")[0] ||
    "Motorista";
  const pend =
    pagamentosEmpresa().length +
    avisosVencimento().length +
    bancoPendentes.length +
    S.pix.length;
  $("#menuSecoes").innerHTML = SECOES_ATIVAS.map((s) => nav(s.id)).join("");
  $("#sideFooter").innerHTML =
    `<button class="flex" data-go="perfil">${ic(DEMO ? "layers" : pendente ? "cloud-off" : "cloud-check")}${DEMO ? "Modo de teste" : pendente ? "Sincronização pendente" : ultimaSyncOk ? "Sincronizado" : "Conectando…"}</button>
 <button class="usuario" data-go="perfil"><b>${esc(nome[0].toUpperCase())}</b><span>${esc(nome)}<small>${DEMO ? "Dados fictícios" : "Minha conta"}</small></span>${ic("chevron-right", 17)}</button>`;
  const acao = `<button class="btn novo" data-mais aria-label="Novo lançamento">${ic("plus", 22)}<span>Novo lançamento</span></button>`;
  $(".barra-baixo").innerHTML =
    nav("hoje") +
    nav("lancamentos").replace("Lançamentos", "Extrato") +
    acao +
    nav("contas") +
    `<button data-menu>${ic("menu")}Mais</button>`;
  const data = new Date(dia + "T12:00:00").toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  $("#headTitle").innerHTML =
    `<h1>${home && dia !== hoje ? "Diária" : secoes[sec][0]}</h1>${
      home
        ? `<div class="navega">
 <button data-dia="${somaDias(dia, -1)}" aria-label="Dia anterior">${ic("chevron-left", 18)}</button>
 <button data-mes="${mesDe(dia)}">${ic("calendar-days", 17)}${data}${dia.slice(0, 4) !== hoje.slice(0, 4) ? " de " + dia.slice(0, 4) : ""}</button>
 <button data-dia="${somaDias(dia, 1)}" aria-label="Próximo dia" ${dia >= hoje ? "disabled" : ""}>${ic("chevron-right", 18)}</button></div>`
        : ""
    }`;
  $("#headActions").innerHTML =
    `${DEMO ? '<button class="teste" data-go="perfil">Modo de teste</button>' : ""}<button class="icon" id="avisos" aria-label="Avisos">${ic("bell", 22)}${pend ? "<i></i>" : ""}</button>${acao}`;
  $("#avisos").onclick = () => {
    abrirModal(
      `<h3>Avisos</h3>${pendencias() || estadoInicial("circle-check", "Tudo em dia", "Os próximos vencimentos e Pix pendentes aparecem aqui.", "Ver contas", `data-go="contas"`)}`,
      true,
    );
  };
  $$("section.tela").forEach((el) =>
    el.classList.toggle("ativa", el.id === "tela-" + sec),
  );
  secoes[sec][2]();
  acessibilidade($("#tela-" + sec));
  guardarLugar();
  registrarNavegacao();
}
function estadoInicial(icone, titulo, orientacao, acao, atributos) {
  return `<div class="vazio"><span class="simboloVazio">${ic(icone, 24)}</span><div><strong>${esc(titulo)}</strong><p>${esc(orientacao)}</p><button class="link" ${atributos}>${esc(acao)} ${ic("chevron-right", 16)}</button></div></div>`;
}
function pendencias() {
  const avisos = avisosVencimento();
  const pix = S.pix.filter((p) => p.restante > 0);
  return `${pagamentosEmpresa()
    .map(
      ([id, a]) =>
        `<div class="linha aviso-item"><span>Você já viu que chegou <b>${fmt(a.valor)}</b> da <b>H.Forte</b> em ${dataCurta(a.data)}?<small>Confira o movimento no extrato.</small></span><button class="btn peq sec" data-visto="${esc(id)}">Já vi</button></div>`,
    )
    .join("")}
 ${bancoErro || bancoPendentes.length ? `<button data-go="lancamentos" class="linha pend">${ic("landmark")}<span>${bancoErro ? "Verificar banco" : "Do banco · " + bancoPendentes.length + " a confirmar"}</span>${ic("chevron-right")}</button>` : ""}
 ${pix.length ? `<button data-go="lancamentos" class="linha pend">${ic("banknote")}<span>Pix a classificar · ${fmt(pix.reduce((t, p) => t + p.restante, 0))}</span>${ic("chevron-right")}</button>` : ""}
 ${avisos.map((a) => `<div class="linha aviso-item"><span>${a.html}</span><button class="btn peq sec" data-pago="${a.acao.tipo}:${esc(a.acao.id)}">${a.acao.rotulo}</button></div>`).join("")}`.trim();
}
function pagarAviso(ref) {
  const [tipo, ...rest] = ref.split(":"),
    cartao = tipo === "cartao";
  const c = (cartao ? S.cartoes : S.compromissos).find(
    (c) => c.id === rest.join(":"),
  );
  if (!c) return;
  const v = cartao
    ? vencimentoCartao(c, hojeISO())
    : vencimentoCompromisso(c, hojeISO());
  if (!v.pago && !v.futura && !v.semCobranca) {
    c.pagoCiclo = v.ciclo;
    guardar();
    toast("Pagamento ou recebimento registrado");
  }
  fecharModal();
  render();
}
// A cota começa com a dívida da semana ANTES de hoje. Descontar a diária
// uma segunda vez encolheria a meta a cada lançamento. O mês tem ritmo próprio.
function prazosMeta(dia = hojeISO()) {
  const mes = mesDe(dia),
    seg = segundaDe(dia),
    passado = diffDias(seg, dia);
  const ganhoHoje = somaDia(dia).entrou,
    plano = planoDoMes(mes, dia);
  const p = paramsMeta(dia, ganhoMesAte(mes, dia), ganhoHoje);
  const m = calcMeta(p);
  const ef = extraFolgaDaSemana(seg, dia, true);
  const folgas =
    plano.modo === "semana"
      ? S.settings.folgasSemana.length
      : S.settings.folgasPorSemana;
  const previstos = Math.max(1, 7 - folgas);
  let trabalhados = 0;
  for (let i = 0; i < passado; i++)
    if (diaTrabalhado(somaDias(seg, i)) && !ef.extraDatas.has(somaDias(seg, i)))
      trabalhados++;
  const extraHoje = ef.extraDatas.has(dia);
  const restantes = Math.max(
    0,
    Math.min(7 - passado - Number(extraHoje), previstos - trabalhados),
  );
  const hojeConta = ef.extraDatas.has(dia) ? 0 : ganhoHoje;
  const antes = r2(ef.totalConta - hojeConta);
  const faltaSemana = Math.max(0, r2(m.semanal - ef.totalConta));
  const faltaInicial = Math.max(0, r2(m.semanal - antes));
  // Em folga sem jornada disponível, sinalizamos o saldo para recuperar.
  const alvoHoje = faltaInicial
    ? Math.max(0.01, r2(faltaInicial / Math.max(1, restantes)))
    : 0;
  const faltaHoje = Math.min(
    faltaSemana,
    Math.max(0, r2(alvoHoje - hojeConta)),
  );
  const esperadoSemana = r2(
    (m.semanal *
      Math.min(previstos, previstos - restantes + Number(!extraHoje))) /
      previstos,
  );
  const saldoSemana = r2(ef.totalConta - esperadoSemana);
  return {
    ...m,
    ef,
    previstos,
    trabalhados,
    restantes,
    hojeConta,
    ganhoHoje,
    alvoHoje,
    faltaHoje,
    faltaSemana,
    antes,
    saldoSemana,
    saldoHoje: r2(hojeConta - alvoHoje),
    extraHoje,
  };
}
function situacaoMeta(saldo) {
  return saldo === 0
    ? "No ritmo"
    : (saldo > 0 ? "Adiantado em " : "Atrasado em ") + fmt(Math.abs(saldo));
}
function linhasMetas(m) {
  const { ef, faltaSemana, faltaHoje, restantes } = m;
  const dias =
    restantes === 1 ? "1 dia de trabalho" : restantes + " dias de trabalho";
  const distribuicao = restantes
    ? `${dias} até domingo${m.extraHoje ? ", sem contar o extra de hoje" : ", incluindo hoje"}.`
    : "Sem dias de trabalho disponíveis no plano. O valor é o saldo da semana, caso trabalhe na folga.";
  const explicacao = `Antes de hoje, contavam ${fmt(m.antes)} para a semana. ${m.trabalhados} de ${m.previstos} dias de trabalho já usados. ${distribuicao} A cota divide o que faltava ao começar a jornada. Os ganhos de hoje abatem essa cota uma vez. A diária do plano é ${fmt(m.diaria)}.`;
  const resumoSem = `Meta de ${fmt(m.semanal)}, proporcional a sete dias do mês. ${distribuicao} ${restantes && faltaSemana ? "A média do saldo atual é " + fmt(faltaSemana / restantes) + " por dia." : ""} O extra de folga fica fora desta conta.`;
  const resumoMes = `Meta de ${fmt(S.settings.metaMes)}. Para diluir o saldo até o fim do mês, faltam em média ${fmt(m.espalhadoMes)} por dia de calendário, incluindo hoje. Para recuperar o ritmo do mês hoje, faltam ${fmt(m.faltaRitmo)}.`;
  function linha(nome, estado, exp, feito, total, detalhe) {
    const pct = Math.min(100, Math.max(0, (100 * feito) / total));
    return `<button class="objetivo" data-info="${esc(exp)}" data-titulo="${nome}">
    <span class="entre"><b>${nome}</b><span>${estado}</span></span>
    <span class="barra"><i style="width:${pct}%"></i></span>
    <small class="entre"><span>${fmt(feito)} de ${fmt(total)}</span><b>${Math.floor(pct)}%</b></small>
    <small class="ritmo">${detalhe}</small></button>`;
  }
  const hoje = m.extraHoje
    ? `<button class="objetivo" data-info="${esc(resumoSem)}" data-titulo="Extra de folga">
    <span class="entre"><b>Hoje · Extra</b><span>${fmt(m.ganhoHoje)}</span></span>
    <small class="ritmo">${!faltaSemana ? "Semana coberta" : restantes ? "Próxima jornada · " + fmt(m.alvoHoje) : "Faltam " + fmt(faltaSemana) + " na semana"}</small>
    <small class="ritmo">Conta no mês. O extra pode mudar até domingo.</small></button>`
    : m.alvoHoje > 0
      ? linha(
          "Hoje",
          faltaHoje ? "Faltam " + fmt(faltaHoje) : "Cota feita",
          explicacao,
          m.hojeConta,
          m.alvoHoje,
          (restantes
            ? situacaoMeta(m.saldoHoje)
            : "Cota de trabalho esgotada") +
            (!faltaHoje && faltaSemana
              ? " · Faltam " + fmt(faltaSemana) + " na semana"
              : ""),
        )
      : `<button class="objetivo" data-info="${esc(resumoSem)}" data-titulo="Hoje"><span class="entre"><b>Hoje</b><span>${faltaSemana ? "Recuperar " + fmt(faltaSemana) : "Semana coberta"}</span></span><small class="ritmo">Ganhos de hoje · ${fmt(m.ganhoHoje)}</small></button>`;
  return (
    hoje +
    linha(
      "Semana",
      faltaSemana ? "Faltam " + fmt(faltaSemana) : "Semana alcançada",
      resumoSem,
      ef.totalConta,
      m.semanal,
      situacaoMeta(m.saldoSemana),
    ) +
    linha(
      "Mês",
      m.faltaMes ? "Faltam " + fmt(m.faltaMes) : "Mês alcançado",
      resumoMes,
      m.ganhoMes,
      S.settings.metaMes,
      situacaoMeta(m.saldoMes),
    ) +
    `<div class="referencias"><span>Diária do plano <b>${fmt(m.diaria)}</b></span>
    <span>Para recuperar o ritmo do mês hoje <b>${m.faltaRitmo ? fmt(m.faltaRitmo) : "Em dia"}</b></span></div>` +
    (ef.ligado
      ? `<button class="link" data-titulo="Extra de folga" data-info="${ef.qtdExtra === 1 ? "1 dia extra" : ef.qtdExtra + " dias extras"} nesta semana. O extra fica no dia e no mês. O cálculo da semana pode mudar até domingo.">${ic("star")} Extra de folga · ${fmt(ef.totalExtra)}</button>`
      : "")
  );
}
function metasHoje() {
  const dia = hojeISO(),
    alvo = S.settings.metaMes;
  const top = `<h2>${ic("target", 22)} ${UI.dia === dia ? "Suas metas" : "Metas atuais"}<button class="link acao" data-go="metas">Detalhes ${ic("chevron-right", 16)}</button></h2>`;
  if (!alvo)
    return (
      top +
      '<p>Defina seu plano para acompanhar o dia, a semana e o mês.</p><button data-go="metas" class="btn">Definir meta</button>'
    );
  return top + linhasMetas(prazosMeta(dia));
}
function semana(dia) {
  const seg = segundaDe(dia),
    ef = extraFolgaDaSemana(seg);
  let km = 0,
    horas = 0;
  const fontes = {};
  const dias = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map(
    (nome, i) => {
      const d = somaDias(seg, i),
        info = S.dias[d] || {};
      km += +info.km || 0;
      horas += +info.horas || 0;
      for (const [f, v] of Object.entries(totalDiaFonte(d)))
        fontes[f] = r2((fontes[f] || 0) + v);
      return { nome, d, info, g: somaDia(d).entrou };
    },
  );
  const trabalhados = dias.filter(({ d }) => diaTrabalhado(d)).length;
  const maior = Math.max(1, ...dias.map((x) => x.g));
  const rk = detalheMesDados(mesDe(dia));
  const metaSemana = r2((S.settings.metaMes * 7) / diasNoMes(mesDe(dia)));
  const ateHoje = extraFolgaDaSemana(seg, hojeISO(), true);
  return `<h2>${ic("chart-column", 22)} Semana <span class="acao pequeno">${dataCurta(seg).slice(0, 5)} a ${dataCurta(dias[6].d).slice(0, 5)}</span></h2>
 <strong class="semtotal">${fmt(ef.totalSemana)}</strong>
 <div class="grafico">${dias.map(({ d, nome, g }) => `<button aria-label="${nome} ${fmt(g)}" title="${fmt(g)}" data-dia="${d}" class="${d === dia ? "selecionado" : ""}" ${d > hojeISO() ? "disabled" : ""}><span><i style="height:${Math.max(2, (100 * g) / maior)}%"></i></span>${nome}${ef.extraDatas.has(d) ? "*" : ""}</button>`).join("")}</div>
 <details><summary>Detalhes da semana</summary>
 ${metaSemana > 0 ? `<p class="pequeno">Meta de ${fmt(metaSemana)} · faltam ${fmt(Math.max(0, r2(metaSemana - ateHoje.totalConta)))}</p>` : ""}
 <div class="scroll"><table class="semana"><thead><tr><th>Dia</th><th>Ganhos</th><th>Km</th><th>Horas</th></tr></thead><tbody>
 ${dias.map(({ d, nome, g, info }) => `<tr><td>${nome} ${dataCurta(d).slice(0, 5)}${ef.extraDatas.has(d) ? "*" : ""}</td><td>${fmt(g)}</td><td>${info.km || "—"}</td><td>${info.horas ? fmtHoras(info.horas) : "—"}</td></tr>`).join("")}</tbody>
 <tfoot><tr><td>Total</td><td>${fmt(ef.totalSemana)}</td><td>${r2(km) || "—"}</td><td>${fmtHoras(horas)}</td></tr></tfoot></table></div>
 <div class="linha media-dia"><span>Média por dia<small>${trabalhados === 1 ? "1 dia trabalhado" : trabalhados + " dias trabalhados"}</small></span><b>${trabalhados ? fmt(ef.totalSemana / trabalhados) : "—"}</b></div>
 ${catalogo()
   .filter((f) => fontes[f])
   .map(
     (f) =>
       `<div class="linha">${esc(FONTES[f].nome)}<b>${fmt(fontes[f])}</b></div>`,
   )
   .join("")}
 ${ef.ligado ? `<p>* Extra de folga · ${fmt(ateHoje.totalExtra)}. Para a meta semanal contam ${fmt(ateHoje.totalConta)}.</p>` : ""}
 <div class="linha"><span>R$/km da semana<small>Km anotados nos dias</small></span><b>${km > 0 ? fmt(ef.totalSemana / km) : "—"}</b></div>
 <button class="link" data-mes="${mesDe(dia)}">R$/km do mês · ${rk.km ? fmt(rk.total / rk.km) : "informar contador"}</button></details>`;
}
function renderHoje() {
  const dia = UI.dia,
    { entrou, saiu, sobrou } = somaDia(dia),
    por = totalDiaFonte(dia),
    lista = lancDia(dia);
  const ativas = fontesVisiveis();
  const fontes = catalogo().filter(
    (f) => f !== "gasto" && (por[f] !== undefined || ativas.includes(f)),
  );
  const soma = Object.values(por).reduce((a, b) => a + b, 0);
  const avisos = pendencias();
  const venda = S.vendasBolo.filter(
    (v) => v.data === dia && v.estado === "aguardando",
  );
  const horaOrdem = (h) => (h ? horaMin(h) : -1);
  $("#tela-hoje").innerHTML = `
 <div class="hero"><div class="rotulo">${dia === hojeISO() ? "Ganhos do dia" : `Ganhos de <time datetime="${dia}">${dia.split("-").reverse().join("/")}</time>`}</div>
 <strong>${fmt(entrou)}</strong>
 <div class="balanco"><div>${ic("arrow-up-right", 17)} Gastos<b>${fmt(saiu)}</b></div><div>${ic("wallet", 16)} Sobrou<b>${fmt(sobrou)}</b></div></div>
 ${dia !== hojeISO() ? `<button class="btn voltar-hoje" data-go="hoje">${ic("calendar-days", 18)} Voltar para hoje</button>` : ""}
 </div>
 <div class="grupo metas">${metasHoje()}</div>
 <div class="grupo fontes"><h2>${ic("layers", 22)} Diária<button class="link acao" data-go="perfil">Gerenciar</button></h2>
 <div class="lista-fontes${fontes.length + 1 > 4 ? " duas" : ""}">
 ${[...fontes, "gasto"]
   .map((f) => {
     const gasto = f === "gasto";
     const valor = gasto ? saiu : por[f] || 0;
     const nome = gasto
       ? "Gastos"
       : esc(FONTES[f].nome) +
         (/^gastos$/i.test(FONTES[f].nome) ? " · renda" : "");
     const detalhe =
       f === "bolo" && por[f]
         ? sufixoBolo(dia, dia, por[f]).replace(" · ", "")
         : "";
     return `<div class="linha renda${gasto ? " despesas" : ""}${Math.abs(valor) >= 10000 ? " valor-longo" : ""}">${marcaFonte(f)}<span class="titulo-fonte">${nome}</span>
   <b>${fmt(valor)}</b>
   ${gasto || ativas.includes(f) ? `<button class="somar" aria-label="${gasto ? "Lançar gasto" : "Lançar em " + nome}" data-f="${f}">${ic(gasto ? "minus" : "plus", 18)}</button>` : ""}
   ${detalhe ? `<small>${detalhe}</small>` : ""}</div>`;
   })
   .join("")}
 </div>
 ${r2(entrou - soma) ? `<div class="linha">Ajustes fora da repartição <b>${fmt(entrou - soma)}</b></div>` : ""}
 ${venda.length ? `<button class="link" data-go="lancamentos">Aguardando Pix · ${fmt(venda.reduce((s, v) => s + v.valor, 0))}</button>` : ""}
 <div class="acoesDia"><button class="link" data-lote>${ic("plus", 18)} Várias fontes</button><button class="link" data-fechar>${ic("flag", 17)} Fechar o dia</button></div></div>
 <div class="grupo semanaCard">${semana(dia)}</div>
 ${avisos ? `<div class="grupo avisosDia"><h2>${ic("bell")} Avisos</h2>${avisos}</div>` : ""}
 <div class="grupo historicoDia"><h2>${ic("receipt-text")} Lançamentos<button class="link acao" data-go="lancamentos">Ver todos</button></h2>
 ${
   lista.length
     ? [...lista]
         .sort((a, b) => horaOrdem(b.hora) - horaOrdem(a.hora))
         .map(linhaLancamento)
         .join("")
     : estadoInicial(
         "route",
         "Dia sem lançamentos",
         "Registre o primeiro ganho ou gasto desta jornada.",
         "Novo lançamento",
         "data-mais",
       )
 }</div>`;
  const painel = $("#tela-hoje");
  for (const grupo of [
    [".hero", ".fontes", ".historicoDia"],
    [".metas", ".semanaCard", ".avisosDia"],
  ]) {
    const coluna = document.createElement("div");
    coluna.className = "coluna";
    for (const sel of grupo) {
      const card = $(sel, painel);
      if (card) coluna.append(card);
    }
    painel.append(coluna);
  }
  ligarCliquesLancamentos(painel);
}
