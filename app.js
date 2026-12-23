"use strict";
// Revisão 14 (V5): sem cabeçalhos HTTP no GitHub Pages, frame-ancestors não
// vale; dentro da moldura de outro site o aplicativo não se mostra
// (clickjacking) e tenta abrir-se fora dela.
if (window.top !== window.self) {
  document.documentElement.style.display = "none";
  try {
    window.top.location.replace(window.self.location.href);
  } catch {}
}
/* ================= utilidades ================= */
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const BRL = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});
const fmt = (v) => BRL.format(Number.isFinite(+v) ? +v : 0);
const fmtKm = (v) =>
  v == null
    ? "—"
    : (Math.round(v * 100) / 100).toLocaleString("pt-BR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
const r2 = (v) => {
  const x = Math.round(v * 100) / 100;
  return x === 0 ? 0 : x;
}; /* x===0 apaga o "-0,00" (visto pelo Mestre, 30/11/2026) */
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
function pad(n) {
  return String(n).padStart(2, "0");
}
/* REGRA DO DONO (30/11/2026): o dia do app vira às 04:00, não à meia-noite.
   Quem trabalha na pernoite (até às 2h/3h) ainda está no dia anterior;
   o dia seguinte só começa a contar a partir das 04:00. */
function hojeISO() {
  const d = new Date();
  if (d.getHours() < 4) d.setDate(d.getDate() - 1);
  return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
}
function agoraHora() {
  const d = new Date();
  return pad(d.getHours()) + ":" + pad(d.getMinutes());
}
function mesDe(dia) {
  return dia.slice(0, 7);
}
function diasNoMes(mes) {
  const [y, m] = mes.split("-").map(Number);
  return new Date(y, m, 0).getDate();
}
function somaDias(dia, n) {
  const [y, m, d] = dia.split("-").map(Number);
  const dt = new Date(y, m - 1, d + n);
  return (
    dt.getFullYear() + "-" + pad(dt.getMonth() + 1) + "-" + pad(dt.getDate())
  );
}
function diffDias(a, b) {
  const [y1, m1, d1] = a.split("-").map(Number);
  const [y2, m2, d2] = b.split("-").map(Number);
  return Math.round(
    (Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000,
  );
}
function segundaDe(dia) {
  const [y, m, d] = dia.split("-").map(Number);
  const wd = new Date(y, m - 1, d).getDay();
  return somaDias(dia, wd === 0 ? -6 : 1 - wd);
}
function dataCurta(dia) {
  if (!dia) return "";
  const [y, m, d] = dia.split("-").map(Number);
  return pad(d) + "/" + pad(m) + "/" + String(y).slice(2);
}
function nomeMes(mes) {
  const [y, m] = mes.split("-").map(Number);
  const s = new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
  }).format(new Date(y, m - 1, 15));
  return s.charAt(0).toUpperCase() + s.slice(1);
}
function rotuloDia(dia) {
  if (dia === hojeISO()) return "Hoje · " + dataCurta(dia);
  if (dia === somaDias(hojeISO(), -1)) return "Ontem · " + dataCurta(dia);
  const [y, m, d] = dia.split("-").map(Number);
  const s = new Intl.DateTimeFormat("pt-BR", { weekday: "long" }).format(
    new Date(y, m - 1, d),
  );
  return s.charAt(0).toUpperCase() + s.slice(1) + " · " + dataCurta(dia);
}

/* ================= fontes ================= */

/* produto personalizável (fase 2): a categoria interna continua "bolo";
   só os rótulos seguem o nome que o usuário cadastrou no Perfil */
function nomeProduto() {
  const n = ((S.settings && S.settings.produtoNome) || "").trim();
  return n || "bolo de pote";
}
function nomeProdutoTitulo() {
  const n = nomeProduto();
  return n.charAt(0).toUpperCase() + n.slice(1);
}

/* ================= núcleo de cálculo (regras da casa) ================= */
// === CORE INICIO ===
function totalBolo(qtd, base, acrescimoUnit) {
  return r2(qtd * (base + acrescimoUnit));
}
function rsPorKm(total, km) {
  if (!km || km <= 0) return null;
  return r2(total / km);
}
function divisaoValida(restante, partes) {
  const soma = r2(partes.reduce((a, b) => a + b, 0));
  return partes.every((v) => v > 0) && soma > 0 && soma <= r2(restante) + 1e-9;
}
/* Conta os dias de trabalho de um mês no modo "folgas na semana".
   REGRA DO MESTRE (29/11/2026, correção à v8): o que conta é QUANTAS
   folgas por semana — tantas quantos os dias marcados —, não os dias
   exatos. Se numa semana ele trabalhar nos dias marcados, folga noutros
   dois: a semana tem sempre o mesmo número de folgas. Conta-se semana
   a semana (seg–dom); a semana cortada pelo mês vale a sua parte.
   folgas: os dias marcados (só a QUANTIDADE é usada).
   ateDia: conta só até esse dia do mês (para o ritmo); sem ele, o mês todo. */
function contarDiasPlano(mes, folgas, ateDia) {
  const qtd = (folgas || []).length;
  const [y, m] = mes.split("-").map(Number);
  const dm = diasNoMes(mes);
  const fim = ateDia ? Math.min(ateDia, dm) : dm;
  if (qtd === 0) return fim;
  const porSemana = {};
  for (let d = 1; d <= fim; d++) {
    const seg = d - ((new Date(y, m - 1, d).getDay() + 6) % 7); // dia (relativo) da segunda desta semana
    porSemana[seg] = (porSemana[seg] || 0) + 1;
  }
  let fol = 0;
  for (const s in porSemana) fol += (qtd * porSemana[s]) / 7;
  return Math.max(0, fim - Math.round(fol));
}
/* Meta viva: quanto falta HOJE — no ritmo (voltar hoje) ou espalhado pelos dias restantes. */
function calcMeta(p) {
  const dp = Math.max(1, p.diasPlanejados);
  const diaria = p.meta / dp;
  const dm = diasNoMes(mesDe(p.hoje));
  const semanal = (p.meta / dm) * 7;
  const diaDoMes = Number(p.hoje.slice(8, 10));
  /* No modo "semana" o chamador já contou os dias de plano que passaram
     (contagem exata pelo calendário); sem isso, reparte o plano pelo mês. */
  const planejadosAteHoje =
    typeof p.planejadosAteHoje === "number"
      ? Math.min(dp, Math.max(0, p.planejadosAteHoje))
      : Math.min(dp, Math.ceil((dp * diaDoMes) / dm));
  const alvoRitmo = Math.max(
    0,
    diaria * planejadosAteHoje - p.ganhoMesAteOntem,
  );
  const diasRestantes = Math.max(1, dp - p.diasTrabalhadosAntesHoje);
  const alvoEspalhado = Math.max(
    0,
    (p.meta - p.ganhoMesAteOntem) / diasRestantes,
  );
  /* Diluir VERDADEIRO (v7, palavra do Mestre em 29/11/2026): dividir pelo
     que falta no CALENDÁRIO, não pelos dias de trabalho do plano — o plano
     pode prometer dias que o mês já não tem (a v6 dizia "10 dias" a 29/11,
     com o mês a acabar a 30/11). faltaMes é o que falta para a meta do mês
     contando o que já entrou hoje; espalhadoMes é a média por dia de
     calendário até ao fim do mês (hoje incluído). */
  const saldoMes = r2(
    p.ganhoMesAteOntem + p.ganhoHoje - r2(diaria * planejadosAteHoje),
  );
  const faltaMes = Math.max(0, p.meta - (p.ganhoMesAteOntem + p.ganhoHoje));
  const diasAteFimDoMes = dm - diaDoMes + 1;
  const espalhadoMes = faltaMes > 0 ? r2(faltaMes / diasAteFimDoMes) : 0;
  return {
    diaria: r2(diaria),
    semanal: p.meta > 0 ? Math.max(0.01, r2(semanal)) : 0,
    saldoMes,
    alvoRitmo: r2(alvoRitmo),
    alvoEspalhado: r2(alvoEspalhado),
    faltaRitmo: Math.max(0, -saldoMes),
    faltaEspalhado: r2(Math.max(0, alvoEspalhado - p.ganhoHoje)),
    diasRestantes,
    ganhoMes: r2(p.ganhoMesAteOntem + p.ganhoHoje),
    faltaMes: r2(faltaMes),
    diasAteFimDoMes,
    espalhadoMes,
  };
}
/* Próximo vencimento mensal: devolve data, ciclo (YYYY-MM), dias que faltam e estado. */
function proximoVencimento(diaVenc, hoje, pagoCiclo) {
  const mes = mesDe(hoje);
  const diaEste = Math.min(diaVenc, diasNoMes(mes));
  const dueEste = mes + "-" + pad(diaEste);
  if (pagoCiclo === mes) {
    const prox = mesDe(somaDias(mes + "-01", 32));
    const due = prox + "-" + pad(Math.min(diaVenc, diasNoMes(prox)));
    return {
      due,
      ciclo: prox,
      dias: diffDias(hoje, due),
      pago: true,
      estado: "ok",
    };
  }
  if (hoje <= dueEste) {
    const dias = diffDias(hoje, dueEste);
    return {
      due: dueEste,
      ciclo: mes,
      dias,
      pago: false,
      estado: dias === 0 ? "hoje" : dias <= 5 ? "perto" : "ok",
    };
  }
  return {
    due: dueEste,
    ciclo: mes,
    dias: -diffDias(dueEste, hoje),
    pago: false,
    estado: "atrasado",
  };
}
/* Diferença em meses entre dois ciclos "AAAA-MM" (b − a). */
function diffMeses(a, b) {
  const [y1, m1] = a.split("-").map(Number);
  const [y2, m2] = b.split("-").map(Number);
  return (y2 - y1) * 12 + (m2 - m1);
}
/* Vencimento de um compromisso, com parcelas quando existirem (v9).
   Parcelado: { parcelasTotal, inicioCiclo } — a parcela de um ciclo é
   diffMeses(inicioCiclo, ciclo) + 1. Antes do início, a 1.ª parcela é o
   próximo vencimento, sem atraso nenhum (a Casa só começa em dez/2026 —
   a v8 cobrava novembro, que não existe). Depois da última paga:
   quitado, não vence nem avisa mais. Sem parcelas: igual a sempre. */
function vencimentoCompromisso(c, hoje) {
  const v = proximoVencimento(c.vencDia, hoje, c.pagoCiclo);
  const total = c.parcelasTotal || 0,
    ini = c.inicioCiclo || null;
  if (!total || !ini)
    return { ...v, parcela: null, total: 0, quitado: false, futura: false };
  const parcDe = (ciclo) => diffMeses(ini, ciclo) + 1;
  if (c.pagoCiclo && parcDe(c.pagoCiclo) >= total && parcDe(v.ciclo) > total)
    return {
      due: null,
      ciclo: v.ciclo,
      dias: null,
      pago: true,
      estado: "quitado",
      parcela: total,
      total,
      quitado: true,
      futura: false,
    };
  if (v.ciclo < ini) {
    const due = ini + "-" + pad(Math.min(c.vencDia, diasNoMes(ini)));
    const dias = diffDias(hoje, due);
    return {
      due,
      ciclo: ini,
      dias,
      pago: false,
      estado: dias === 0 ? "hoje" : dias <= 5 ? "perto" : "ok",
      parcela: 1,
      total,
      quitado: false,
      futura: true,
    };
  }
  return {
    ...v,
    parcela: Math.min(total, parcDe(v.ciclo)),
    total,
    quitado: false,
    futura: false,
  };
}
/* Total das contas fixas de despesa por mês (pedido do Mestre, 30/11/2026):
   "atual" = as que já correm; as que ainda vão começar entram à parte, com nomes. */
function totaisFixas(lista, hoje) {
  let atual = 0,
    somaFuturas = 0;
  const futuras = [];
  for (const c of lista) {
    if (c.tipo === "receita") continue;
    const v = vencimentoCompromisso(c, hoje);
    if (v.quitado) continue;
    if (v.futura) {
      futuras.push(c.nome);
      somaFuturas += c.valor;
    } else atual += c.valor;
  }
  return { atual: r2(atual), futuras, comFuturas: r2(atual + somaFuturas) };
}
/* Recordes ao vivo a partir dos totais diários por fonte.
   linhas: [{data, fonte, total}] só de ganhos CONFIRMADOS.
   boloExtra: [{data, total}] vendas de bolo a aguardar Pix — contam SÓ para o recorde do bolo.
   kmMeses: {'YYYY-MM': km} · mesesFechados: [{mes,total,km}] · diasKm: {'YYYY-MM-DD': km} */
function calcRecordes(linhas, boloExtra, kmMeses, mesesFechados) {
  const vazio = () => ({
    porFonte: {},
    diaria: null,
    semana: null,
    mes: null,
    perKm: null,
  });
  const geral = vazio();
  const porAno = {};
  const alvo = (ano) => (porAno[ano] ??= vazio());
  const max = (cur, valor, ref, extra) =>
    !cur || valor > cur.valor ? { valor: r2(valor), ref, extra: !!extra } : cur;
  const diaFonte = {},
    diaTotal = {},
    semana = {},
    mes = {};
  for (const l of linhas) {
    if (l.fonte === "gasto") continue;
    if (l.fonte !== "ajuste") {
      const k = l.data + "|" + l.fonte;
      diaFonte[k] = (diaFonte[k] || 0) + l.total;
    }
    diaTotal[l.data] = (diaTotal[l.data] || 0) + l.total;
    const s = segundaDe(l.data);
    semana[s] = (semana[s] || 0) + l.total;
    const m = mesDe(l.data);
    mes[m] = (mes[m] || 0) + l.total;
  }
  const diaBoloRec = {};
  for (const k in diaFonte) {
    const [d, f] = k.split("|");
    if (f === "bolo") diaBoloRec[d] = diaFonte[k];
  }
  const boloComExtra = new Set();
  for (const e of boloExtra || []) {
    diaBoloRec[e.data] = (diaBoloRec[e.data] || 0) + e.total;
    boloComExtra.add(e.data);
  }
  for (const k in diaFonte) {
    const [d, f] = k.split("|");
    const ano = d.slice(0, 4);
    if (f === "bolo") continue; // bolo usa a série com extras
    for (const R of [geral, alvo(ano)])
      R.porFonte[f] = max(R.porFonte[f], diaFonte[k], d);
  }
  for (const d in diaBoloRec) {
    const ano = d.slice(0, 4);
    for (const R of [geral, alvo(ano)])
      R.porFonte.bolo = max(
        R.porFonte.bolo,
        diaBoloRec[d],
        d,
        boloComExtra.has(d),
      );
  }
  for (const d in diaTotal) {
    const ano = d.slice(0, 4);
    for (const R of [geral, alvo(ano)])
      R.diaria = max(R.diaria, diaTotal[d], d);
  }
  for (const s in semana) {
    const ano = s.slice(0, 4);
    for (const R of [geral, alvo(ano)]) R.semana = max(R.semana, semana[s], s);
  }
  // Um mês apenas com ajustes ainda aceita o histórico. As retiradas
  // permanecem nos cálculos diários e semanais.
  const mesTotal = Object.assign({}, mes);
  const detalhados = new Set(
    linhas
      .filter((l) => l.fonte !== "ajuste" && l.fonte !== "gasto" && l.total > 0)
      .map((l) => mesDe(l.data)),
  );
  const kmMesRec = Object.assign({}, kmMeses || {});
  for (const mf of mesesFechados || []) {
    if (
      !detalhados.has(mf.mes) &&
      mes[mf.mes] <= 0 &&
      mesTotal[mf.mes] === mes[mf.mes]
    )
      delete mesTotal[mf.mes];
    if (mesTotal[mf.mes] === undefined) {
      mesTotal[mf.mes] = mf.total;
      if (!kmMesRec[mf.mes] && mf.km) kmMesRec[mf.mes] = mf.km;
    }
  }
  for (const m in mesTotal) {
    const ano = m.slice(0, 4);
    for (const R of [geral, alvo(ano)]) {
      R.mes = max(R.mes, mesTotal[m], m);
      const rk = rsPorKm(mesTotal[m], kmMesRec[m]);
      if (rk !== null) R.perKm = max(R.perKm, rk, m);
    }
  }
  return { geral, porAno };
}
/* Junta recordes guardados (base importada) com os calculados: vale o maior; a base nunca se apaga. */
function juntarRecordes(base, calc) {
  const tiposFonte = {
    diaria_uber: "uber99",
    diaria_bolo: "bolo",
    diaria_empresa: "hforte",
    diaria_pirulito: "pirulito",
  };
  const out = {
    geral: JSON.parse(JSON.stringify(calc.geral)),
    porAno: JSON.parse(JSON.stringify(calc.porAno)),
  };
  const pega = (escopo) =>
    escopo === "geral"
      ? out.geral
      : (out.porAno[escopo] ??= {
          porFonte: {},
          diaria: null,
          semana: null,
          mes: null,
          perKm: null,
        });
  for (const b of base || []) {
    const R = pega(b.escopo);
    const cand = { valor: b.valor, ref: b.rotulo || "", guardado: true };
    const maior = (cur, c) => (!cur || c.valor > cur.valor ? c : cur);
    if (tiposFonte[b.tipo])
      R.porFonte[tiposFonte[b.tipo]] = maior(
        R.porFonte[tiposFonte[b.tipo]],
        cand,
      );
    else if (b.tipo === "diaria_total") R.diaria = maior(R.diaria, cand);
    else if (b.tipo === "semana") R.semana = maior(R.semana, cand);
    else if (b.tipo === "mes") R.mes = maior(R.mes, cand);
    else if (b.tipo === "per_km") R.perKm = maior(R.perKm, cand);
  }
  return out;
}
// === CORE FIM ===

/* ================= estado ================= */
const LEGADO = "financasNaEstrada.v1";
let CHAVE;
function estadoVazio() {
  return {
    settings: {
      metaMes: 0,
      diasPlanejados: 24,
      modoPlano: "mes",
      folgasSemana: [],
      diasPorMes: {},
      testeExtraFolga: false,
      folgasPorSemana: 2,
      precoBolo: 10,
      custoBolo: 0,
      bancoBolo: "",
      produtoNome: "bolo de pote",
      produtoAtivo: false,
    },
    lancamentos: [], // {id, data, hora, fonte, valor, nota, estado:'confirmado'|'pendente', vendaId?, pixId?}
    pix: [], // {id, data, hora, valor, restante, nota}
    vendasBolo: [], // {id, data, hora, qtd, acrescimo, valor, pagamento:'dinheiro'|'pix', estado:'confirmada'|'aguardando'|'casada'}
    dias: {}, // 'YYYY-MM-DD' -> {km, horas}
    horasMes: {}, // 'YYYY-MM' -> horas do contador mensal (v34)
    kmMes: {}, // 'YYYY-MM' -> km do contador mensal
    contas: [], // {id, nome, saldo, atualizadoEm}
    cartoes: [], // {id, nome, final, vencDia, fatura, pagoCiclo}
    compromissos: [], // {id, nome, valor, vencDia, tipo:'despesa'|'receita', pagoCiclo}
    investimentos: [], // {id, nome, valor, atualizadoEm}
    historico: [], // {mes:'YYYY-MM', total, km, dias}
    anoExtra: [], // [{ano:'YYYY', total, km, dias, rotulo}] blocos de ano importados sem separação por mês (v35)
    anos: {}, // {'2025': {total, km, dias}}
    recordesBase: [], // {escopo:'geral'|'2025'..., tipo, valor, rotulo}
    apagados: [], // ids apagados neste ou noutro aparelho (v36): a fusão nunca os traz de volta
  };
}
let S = estadoVazio();

/* Teste do EXTRA DE FOLGA (v22+v23, desenho do Mestre em 01/12/2026):
   o ganho dos dias extra NAO conta na meta da semana; no dia e no mes tudo
   continua como sempre. Desligado (testeExtraFolga=false), nada muda.
   Durante a semana o extra e provisorio: um descanso a mais ate domingo
   pode desfaze-lo (a conta fecha no domingo).
   - Folga FIXA (modoPlano "semana", dias marcados): o extra e o dia de
     folga marcado que ele trabalhou (caso do padrasto: folga sab/dom/seg,
     trabalha ter-sex). Se ele descansou num dia de trabalho, a folga
     mudou para esse dia e cobre um dia de folga trabalhado; sobrando
     mais de um, ficam extra os de menor ganho.
   - Folga por COTA (modo "mes"): folgasPorSemana e so um numero; dias
     trabalhados alem do plano (7 - folgas) sao extra, os de menor ganho. */
function extraFolgaDaSemana(segunda, hojeRef, somenteAteRef = false) {
  const ligado = !!S.settings.testeExtraFolga;
  const ref = hojeRef || hojeISO();
  const dias = [];
  for (let i = 0; i < 7; i++) {
    const d = somaDias(segunda, i);
    dias.push({
      data: d,
      ganho: somenteAteRef && d > ref ? 0 : r2(somaDia(d).entrou),
    });
  }
  const totalSemana = r2(dias.reduce((t, x) => t + x.ganho, 0));
  /* Decisão expressa do dono (16/12/2026): o teste do extra de folga mantém
     a regra original dele (dia com qualquer ganho conta; descanso é o dia
     sem ganho). O corte de mais de R$ 100 vale para o resto do aplicativo,
     NÃO para este teste. */
  const trabalhados = dias.filter((x) => x.ganho > 0);
  const porMenor = (a, b) => a.ganho - b.ganho || (a.data < b.data ? -1 : 1);
  let extras = [];
  const marcadas = Array.isArray(S.settings.folgasSemana)
    ? S.settings.folgasSemana
    : [];
  if (ligado && S.settings.modoPlano === "semana" && marcadas.length) {
    const wd = (iso) => {
      const [y, m, d] = iso.split("-").map(Number);
      return new Date(y, m - 1, d).getDay();
    };
    const trabMarcados = trabalhados.filter((x) =>
      marcadas.includes(wd(x.data)),
    );
    /* So conta como descanso o dia que JA passou: dia futuro ainda nao e
       folga tirada (a meio da semana, senao, os dias por trabalhar
       apagavam o extra antes da semana fechar). */
    const descansosFora = dias.filter(
      (x) => x.data < ref && x.ganho <= 0 && !marcadas.includes(wd(x.data)),
    ).length;
    const qtd = Math.max(0, trabMarcados.length - descansosFora);
    extras = [...trabMarcados].sort(porMenor).slice(0, qtd);
  } else if (ligado) {
    const f = parseInt(S.settings.folgasPorSemana);
    const folgas = Math.min(6, Math.max(0, isNaN(f) ? 2 : f));
    const qtd = Math.max(0, trabalhados.length - (7 - folgas));
    extras = [...trabalhados].sort(porMenor).slice(0, qtd);
  }
  const totalExtra = r2(extras.reduce((t, x) => t + x.ganho, 0));
  return {
    ligado,
    qtdExtra: extras.length,
    extras,
    extraDatas: new Set(extras.map((x) => x.data)),
    totalSemana,
    totalExtra,
    totalConta: r2(totalSemana - totalExtra),
  };
}
/* O plano de dias de trabalho de um mês, do jeito que o Mestre escolheu
   (decisão dele, 29/11/2026: as DUAS opções existem e ele escolhe):
   "semana" = folga nos dias da semana marcados, o app conta sozinho;
   "mes" = o número dito para aquele mês (ou o número geral). */
function planoDoMes(mes, diaRef) {
  const st = S.settings;
  if (st.modoPlano === "semana") {
    const folgas = Array.isArray(st.folgasSemana) ? st.folgasSemana : [];
    const diaDoMes = diaRef ? Number(diaRef.slice(8, 10)) : null;
    return {
      dias: Math.max(1, contarDiasPlano(mes, folgas, null)),
      ateHoje: contarDiasPlano(mes, folgas, diaDoMes),
      modo: "semana",
    };
  }
  const dp = (st.diasPorMes && st.diasPorMes[mes]) || st.diasPlanejados || 24;
  return { dias: Math.max(1, dp), ateHoje: null, modo: "mes" };
}
/* Monta os parâmetros da meta viva para um dia, já com o plano do mês. */
function paramsMeta(diaRef, ganhoAte, ganhoH) {
  const mes = mesDe(diaRef);
  const plano = planoDoMes(mes, diaRef);
  return {
    meta: S.settings.metaMes,
    diasPlanejados: plano.dias,
    planejadosAteHoje: plano.ateHoje,
    hoje: diaRef,
    ganhoMesAteOntem: ganhoAte,
    ganhoHoje: ganhoH,
    diasTrabalhadosAntesHoje: diasTrabalhadosMes(mes, diaRef),
  };
}

function recordesAtuais() {
  const porDia = [];
  for (const [data, d] of indice().dias) {
    let soma = 0;
    for (const [fonte, total] of Object.entries(d.fontes)) {
      porDia.push({ data, fonte, total });
      soma = r2(soma + total);
    }
    const diferenca = r2(d.entrou - soma);
    if (diferenca) porDia.push({ data, fonte: "ajuste", total: diferenca });
  }
  const boloExtra = S.vendasBolo
    .filter((v) => v.estado === "aguardando")
    .map((v) => ({ data: v.data, total: v.valor }));

  const fechados = S.historico.filter((h) => detalheMesDados(h.mes).importado);
  const calc = calcRecordes(porDia, boloExtra, S.kmMes, fechados);
  return juntarRecordes(S.recordesBase, calc);
}
/* ================= importação / exportação ================= */
function mapearFonteExport(categoria, source) {
  const c = (categoria || "") + " " + (source || "");
  if (/uber|99/i.test(c)) return "uber99";
  if (/forte|empresa/i.test(c)) return "hforte";
  if (/pirulito/i.test(c)) return "pirulito";
  if (/bolo/i.test(c)) return "bolo";
  return "outros";
}
function importarJSON(obj) {
  if (
    obj &&
    Array.isArray(obj.lancamentos) &&
    obj.settings &&
    !obj.transactions
  ) {
    S = normalizar(obj);
    guardar();
    return "backup";
  }
  if (!obj || !Array.isArray(obj.transactions))
    throw new Error("formato não reconhecido");
  const N = estadoVazio();
  const st = obj.settings || {};
  N.settings.metaMes = st.monthlyGoal ?? 0;
  N.settings.diasPlanejados = st.plannedWorkDays ?? 24;
  N.settings.precoBolo = st.cakePrice ?? 10;
  N.settings.bancoBolo = st.cakeBank || "";
  for (const t of obj.transactions) {
    const fonte =
      t.kind === "saida" || t.kind === "gasto"
        ? "gasto"
        : mapearFonteExport(t.category, t.source);
    N.lancamentos.push({
      id: uid() + Math.random().toString(36).slice(2, 5),
      data: t.date,
      hora: "",
      fonte,
      valor:
        numeroLegado(t.amount) === null
          ? t.amount
          : Math.abs(numeroLegado(t.amount)),
      nota: t.note || "",
      estado: t.status === "pendente" ? "pendente" : "confirmado",
    });
  }
  for (const b of obj.bankAccounts || [])
    N.contas.push({
      id: uid(),
      banco: bancoInformado(b),
      nome: bancoInformado(b) + (b.label ? " · " + b.label : ""),
      saldo: b.balance ?? 0,
      atualizadoEm: b.updatedAt || "",
    });
  for (const c of obj.creditCards || [])
    N.cartoes.push({
      id: uid(),
      banco: bancoInformado(c),
      nome: c.name || "Cartão",
      final: c.last4 || "",
      vencDia: +c.dueDay || 1,
      fatura: c.invoiceAmount ?? 0,
      pagoCiclo: c.paidThisCycle ? c.lastPaidMonth || null : null,
    });
  for (const f of obj.fixedItems || []) {
    let pagoCiclo = null;
    if (f.paidThisCycle && f.nextDueDate) {
      const ant = mesDe(somaDias(f.nextDueDate, -20));
      pagoCiclo = ant;
    }
    N.compromissos.push({
      id: uid(),
      nome: f.name || "Compromisso",
      valor: f.amount ?? 0,
      vencDia: +f.dueDay || 1,
      tipo: f.kind === "receita" ? "receita" : "despesa",
      pagoCiclo,
    });
  }
  for (const i of obj.investments || [])
    N.investimentos.push({
      id: uid(),
      banco: bancoInformado(i),
      nome: i.name || "Investimento",
      valor: i.amount ?? 0,
      atualizadoEm: i.updatedAt || "",
    });
  for (const h of obj.historyMonths || []) {
    if (h.month === 0) {
      N.anos[String(h.year)] = { total: h.total, km: h.km, dias: h.daysWorked };
      continue;
    }
    const mes = h.year + "-" + pad(h.month);
    if (h.total == null) {
      if (h.km) N.kmMes[mes] = h.km;
      continue;
    }
    N.historico.push({
      mes,
      total: h.total ?? 0,
      km: h.km || 0,
      dias: h.daysWorked || 0,
    });
  }
  for (const r of obj.records || []) {
    const m = String(r.kind || "").match(/^(?:(\d{4}):)?(.+)$/);
    if (!m) continue;
    N.recordesBase.push({
      escopo: m[1] || "geral",
      tipo: m[2],
      valor: r.amount ?? 0,
      rotulo: r.label || "",
    });
  }
  S = normalizar(N);
  guardar();
  return "exportacao";
}
function exportarBackup() {
  const blob = new Blob([JSON.stringify(semSegredos(S), null, 2)], {
    type: "application/json",
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "financas-na-estrada-backup-" + hojeISO() + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast("Backup guardado");
}

/* ================= interface: base ================= */

const UI = {
  secao: "hoje",
  dia: hojeISO(),
  cal: { nivel: "anos", ano: null, mes: null },
};
function guardarLugar() {
  if (!CHAVE || limpando) return;
  try {
    localStorage.setItem(
      CHAVE + ".lugar",
      JSON.stringify({
        secao: UI.secao,
        dia: UI.dia,
        cal: UI.cal,
        acompanha: UI.dia === diaCorrente,
      }),
    );
  } catch (e) {}
}
function restaurarLugar() {
  try {
    const p = JSON.parse(localStorage.getItem(CHAVE + ".lugar") || "null");
    if (!p) return;
    if (p.secao && SECOES_ATIVAS.some((x) => x.id === p.secao))
      UI.secao = p.secao;
    if (!p.acompanha && diaValido(p.dia) && p.dia <= hojeISO()) UI.dia = p.dia;
    if (p.cal?.nivel === "mes" && mesValido(p.cal.mes)) {
      UI.cal = { nivel: "mes", ano: p.cal.mes.slice(0, 4), mes: p.cal.mes };
      if (diaValido(p.cal.semana) && mesDe(p.cal.semana) === p.cal.mes)
        UI.cal.semana = p.cal.semana;
    } else if (p.cal?.nivel === "ano" && anoValido(p.cal.ano))
      UI.cal = { nivel: "ano", ano: String(p.cal.ano), mes: null };
    else UI.cal = { nivel: "anos", ano: null, mes: null };
  } catch (e) {}
}
window.addEventListener("pagehide", guardarLugar);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) guardarLugar();
});
let toastTimer = null;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("visivel");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("visivel"), 3400);
}

/* ---------- modal genérico ---------- */
// Revisão 19: as janelas entram com uma máscara curta. As de uso frequente
// (direto = true) e todas as folhas do + abrem prontas, sem efeito de entrada.
function abrirModal(html, direto = false) {
  $("#modal").innerHTML = html;
  $("#modal").classList.toggle("direto", direto);
  $("#modal").classList.add("aberto");
  $("#fundoModal").classList.add("aberto");
  prepararDialogo($("#modal"));
}
function fecharModal() {
  $("#modal").classList.remove("aberto");
  $("#modal").replaceChildren();
  $("#fundoModal").classList.remove("aberto");
  registrarNavegacao();
}
function confirmar(titulo, texto, rotuloBtn, aoConfirmar) {
  abrirModal(
    `<h3>${esc(titulo)}</h3><p>${esc(texto)}</p>
    <div class="modal-botoes"><button class="btn sec" id="mCanc">Voltar</button>
    <button class="btn perigo" id="mConf">${esc(rotuloBtn || "Confirmar")}</button></div>`,
    true,
  );
  $("#mCanc").onclick = fecharModal;
  $("#mConf").onclick = () => {
    fecharModal();
    aoConfirmar();
  };
}
function avisoSimples(titulo, texto) {
  abrirModal(
    `<h3>${esc(titulo)}</h3><p>${texto}</p><div class="modal-botoes"><button class="btn" id="mOk">Entendi</button></div>`,
  );
  $("#mOk").onclick = fecharModal;
}
// O reconhecimento é independente da conciliação. Não gera um lançamento.
function pagamentosEmpresa() {
  if (!souDono()) return [];
  return Object.entries(S.avisosHForte || {}).filter(
    ([id, a]) =>
      id.startsWith("tx-") && diaValido(a?.data) && a.valor > 0 && !a.visto,
  );
}
function vencimentoCartao(c, hoje) {
  if (c.ponteId && c.fatura <= 0)
    return {
      semCobranca: true,
      credito: c.fatura < 0,
      estado: "ok",
      pago: false,
    };
  if (!diaValido(c.vencimento))
    return proximoVencimento(c.vencDia, hoje, c.pagoCiclo);
  const ciclo = mesDe(c.vencimento);
  if (c.pagoCiclo === ciclo)
    return {
      pago: true,
      ciclo,
      due: c.vencimento,
      faturaPaga: true,
      estado: "ok",
      dias: diffDias(hoje, c.vencimento),
    };
  const dias = diffDias(hoje, c.vencimento);
  return {
    due: c.vencimento,
    ciclo,
    dias,
    pago: false,
    estado: dias < 0 ? "atrasado" : !dias ? "hoje" : dias <= 5 ? "perto" : "ok",
  };
}
/* ---------- avisos de vencimento ---------- */
function avisosVencimento() {
  const hoje = hojeISO();
  const out = [];
  for (const c of S.cartoes) {
    const v = vencimentoCartao(c, hoje);
    if (v.semCobranca || v.pago || v.futura) continue;
    const acao = { tipo: "cartao", id: c.id, rotulo: "Já paguei" };
    if (v.estado === "atrasado")
      out.push({
        nivel: "vermelho",
        acao,
        html: `${seloBanco(c)}A fatura do <b>${esc(nomeCadastro(c))}${c.final ? " final " + esc(c.final) : ""}</b> venceu dia ${dataCurta(v.due)} (${fmt(c.fatura)}).`,
      });
    else if (v.estado === "hoje")
      out.push({
        nivel: "vermelho",
        acao,
        html: `${seloBanco(c)}A fatura do <b>${esc(nomeCadastro(c))}${c.final ? " final " + esc(c.final) : ""}</b> vence <b>HOJE</b> (${fmt(c.fatura)}).`,
      });
    else if (v.estado === "perto")
      out.push({
        nivel: "amarelo",
        acao,
        html: `${seloBanco(c)}A fatura do <b>${esc(nomeCadastro(c))}${c.final ? " final " + esc(c.final) : ""}</b> vence em <b>${v.dias} dia${v.dias === 1 ? "" : "s"}</b> (${fmt(c.fatura)}).`,
      });
  }
  for (const c of S.compromissos) {
    const v = vencimentoCompromisso(c, hoje);
    if (v.pago || v.futura) continue;
    const nome = esc(c.nome);
    const parc = v.parcela
      ? ` · parcela <b>${v.parcela} de ${v.total}</b>`
      : "";
    const acao = {
      tipo: "comp",
      id: c.id,
      rotulo: c.tipo === "receita" ? "Já recebi" : "Já paguei",
    };
    if (v.estado === "atrasado")
      out.push({
        nivel: "vermelho",
        acao,
        html: `<b>${nome}</b> (${fmt(c.valor)})${parc} venceu dia ${dataCurta(v.due)}.`,
      });
    else if (v.estado === "hoje")
      out.push({
        nivel: "vermelho",
        acao,
        html: `<b>${nome}</b> (${fmt(c.valor)})${parc} vence <b>HOJE</b>.`,
      });
    else if (v.estado === "perto")
      out.push({
        nivel: "amarelo",
        acao,
        html: `<b>${nome}</b> (${fmt(c.valor)})${parc} vence em <b>${v.dias} dia${v.dias === 1 ? "" : "s"}</b>.`,
      });
  }
  return out;
}
/* ================= tela HOJE ================= */

function ligarCliquesLancamentos(raiz) {
  $$("[data-lanc]", raiz).forEach(
    (el) => (el.onclick = () => editarLancamento(el.dataset.lanc)),
  );
}

/* ================= casamento bolo x Pix ================= */
function tentarCasamento(venda) {
  /* procura um Pix "A confirmar" do mesmo dia, valor >= venda, hora próxima (±2h) */
  const cand = S.pix
    .filter((p) => p.restante + 1e-9 >= venda.valor && p.data === venda.data)
    .sort(
      (a, b) =>
        Math.abs(horaMin(a.hora) - horaMin(venda.hora)) -
        Math.abs(horaMin(b.hora) - horaMin(venda.hora)),
    );
  if (!cand.length) return false;
  const p = cand[0];
  if (Math.abs(horaMin(p.hora) - horaMin(venda.hora)) > 120) return false;
  aplicarPartePix(
    p,
    "bolo",
    venda.valor,
    `${nomeProdutoTitulo()} — casou com a venda das ${venda.hora} (${venda.qtd} un.)`,
  );
  S.lancamentos.at(-1).vendaId = venda.id;
  venda.estado = "casada";
  guardar();
  toast(
    `Venda de ${nomeProduto()} das ${venda.hora} casou com o Pix de ${fmt(p.valor)}!`,
  );
  return true;
}
function horaMin(h) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(h)) return 12 * 60;
  const [a, b] = h.split(":").map(Number);
  return a * 60 + b;
}
function tentarCasamentoParaPix(p) {
  const vendas = S.vendasBolo
    .filter(
      (v) =>
        v.estado === "aguardando" &&
        v.data === p.data &&
        v.valor <= p.restante + 1e-9,
    )
    .sort(
      (a, b) =>
        Math.abs(horaMin(a.hora) - horaMin(p.hora)) -
        Math.abs(horaMin(b.hora) - horaMin(p.hora)),
    );
  for (const v of vendas) {
    if (p.restante < v.valor - 1e-9) break;
    if (Math.abs(horaMin(v.hora) - horaMin(p.hora)) > 120) continue;
    aplicarPartePix(
      p,
      "bolo",
      v.valor,
      `${nomeProdutoTitulo()} — casou com a venda das ${v.hora} (${v.qtd} un.)`,
    );
    S.lancamentos.at(-1).vendaId = v.id;
    v.estado = "casada";
    toast(
      `O Pix das ${p.hora} casou com a venda de ${nomeProduto()} das ${v.hora}!`,
    );
  }
  guardar();
}
function aplicarPartePix(p, fonte, valor, nota) {
  valor = r2(valor);
  S.lancamentos.push({
    id: uid(),
    data: p.data,
    hora: p.hora,
    fonte,
    valor,
    nota: nota || "",
    estado: "confirmado",
    pixId: p.id,
  });
  p.restante = r2(p.restante - valor);
  if (p.restante <= 0.009) {
    p.restante = 0;
    registarApagado(p.id);
    S.pix = S.pix.filter((x) => x.id !== p.id);
  }
}
/* ================= tela LANÇAMENTOS ================= */
function renderLancamentos() {
  const pixPend = S.pix
    .filter((p) => p.restante > 0.009)
    .slice()
    .sort(
      (a, b) =>
        b.data.localeCompare(a.data) || horaMin(b.hora) - horaMin(a.hora),
    );
  const vendasAguard = S.vendasBolo
    .filter((v) => v.estado === "aguardando")
    .slice()
    .sort(
      (a, b) =>
        b.data.localeCompare(a.data) || horaMin(b.hora) - horaMin(a.hora),
    );
  const porDia = {};
  for (const l of filtrarExtrato()) (porDia[l.data] ??= []).push(l);
  const diasOrd = Object.keys(porDia).sort().reverse();
  const anosOrd = Object.keys(S.anos).sort().reverse();
  const bancoGrupo =
    (bancoErro
      ? `<div class="aviso">Banco indisponível. <button class="btn peq" data-retry>Tentar de novo</button></div>`
      : "") +
    (bancoPendentes.length
      ? `<div class="grupo">
    <h2>Do banco — a confirmar (${bancoPendentes.length})</h2>
    <div class="pequeno">O banco mandou estas movimentações. Confira a fonte e toque em <b>Confirmar</b> — só aí entram nas suas contas. O que não for seu, toque em <b>Ignorar</b>.</div>
    ${bancoPendentes
      .map(
        (tx) => `
      <div class="linha" style="align-items:flex-start">
        <span><b>${tx.tipo === "DEBIT" ? "−" : "+"} ${fmt(Math.abs(Number(tx.valor) || 0))}</b><br>
        <span class="pequeno">${seloTx(tx)} ${dataCurta(tx.data)}<br>${esc(tx.descricao || "")}</span></span>
        <span style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;align-items:center">
          <input type="date" aria-label="Data da corrida" data-dia-tx="${esc(tx.id)}" value="${esc(tx.data)}"><select aria-label="Fonte sugerida" data-fonte-tx="${esc(tx.id)}">${fontesBanco(
            tx,
          )
            .map(
              (f) =>
                `<option value="${f}"${f === fontePadraoTx(tx) ? " selected" : ""}>${esc(FONTES[f].nome)}</option>`,
            )
            .join("")}</select>
          <button class="btn peq" data-conf-tx="${esc(tx.id)}">Confirmar</button>
          <button class="btn peq sec" data-ign-tx="${esc(tx.id)}">Ignorar</button>
        </span>
      </div>`,
      )
      .join("")}
  </div>`
      : "");
  $("#tela-lancamentos").innerHTML = `
  ${bancoGrupo}
  <div class="grupo">
    <h2>A confirmar (Pix)</h2>
    ${
      pixPend.length
        ? pixPend
            .map(
              (p) => `
      <div class="linha" style="align-items:flex-start">
        <span><b>${fmt(p.restante)}</b>${p.restante < p.valor ? ` <span class="pequeno">(de ${fmt(p.valor)})</span>` : ""}<br>
        <span class="pequeno">${rotuloDia(p.data)} · ${esc(p.hora || "")}${p.nota ? " · " + esc(p.nota) : ""}</span></span>
        <span style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">
          <button class="btn peq" data-classif="${p.id}">Classificar</button>
          <button class="btn peq sec" data-dividir="${p.id}">Dividir</button>
        </span>
      </div>`,
            )
            .join("")
        : estadoInicial(
            "banknote",
            "Pix em dia",
            "Registre os pagamentos que ainda precisa identificar.",
            "Anotar Pix",
            `data-f="pix"`,
          )
    }
  </div>
  ${
    vendasAguard.length
      ? `<div class="grupo">
    <h2>Vendas de ${esc(nomeProduto())} a aguardar o Pix</h2>
    ${vendasAguard
      .map(
        (v) => `<div class="linha">
      <span><b>${fmt(v.valor)}</b> · ${v.qtd} un.<br><span class="pequeno">${rotuloDia(v.data)} · ${esc(v.hora)}</span></span>
      <button class="btn peq sec" data-bolo-chegou="${v.id}">O Pix caiu</button></div>`,
      )
      .join("")}
    <div class="pequeno">Estas vendas ainda <b>não</b> contam na diária — só quando o Pix cair. Para o <b>recorde do produto</b>, já contam. </div>
  </div>`
      : ""
  }
  <div class="grupo">
    ${controlesExtrato(diasOrd.length)}
    ${
      diasOrd.length
        ? diasOrd
            .slice(0, filtro.limite)
            .map(
              (d) => `
      <div class="pequeno" style="margin-top:10px;font-weight:700">${rotuloDia(d)} — sobrou ${fmt(somaDia(d).sobrou)}</div>
      ${porDia[d]
        .slice()
        .sort((a, b) => (horaMin(b.hora) || 0) - (horaMin(a.hora) || 0))
        .map(linhaLancamento)
        .join("")}`,
            )
            .join("")
        : filtro.busca || filtro.fonte || filtro.mes
          ? estadoInicial(
              "search",
              "Sem resultados",
              "Tente outra data, descrição ou fonte.",
              "Limpar filtros",
              `data-acionar="limpa"`,
            )
          : estadoInicial(
              "receipt-text",
              "Extrato vazio",
              "Seus ganhos e gastos vão aparecer aqui.",
              "Novo lançamento",
              "data-mais",
            )
    }
  </div>
  <div class="grupo">
    <h2>Meses fechados</h2>
    ${
      S.historico.length || anosOrd.length
        ? `
      ${anosOrd
        .map(
          (
            a,
          ) => `<div class="linha"><span><b>Ano de ${a}</b></span><span class="valor-pos">${fmt(S.anos[a].total)}</span></div>
        <div class="pequeno">${(S.anos[a].km || 0).toLocaleString("pt-BR")} km · ${S.anos[a].dias || "—"} dias · média ${S.anos[a].dias ? fmt(S.anos[a].total / S.anos[a].dias) + "/dia" : "—"}</div>`,
        )
        .join("")}
      ${S.historico
        .slice()
        .sort((a, b) => b.mes.localeCompare(a.mes))
        .map((h) => {
          const d = detalheMesDados(h.mes);
          const rk = rsPorKm(d.total, d.km);
          return `<div class="linha"><span>${nomeMes(h.mes)}</span><span class="valor-pos">${fmt(h.total)}</span></div>
        <div class="pequeno">${d.importado ? "" : "Referência importada acima. Mês detalhado · " + fmt(d.total) + " · "}${d.km ? d.km.toLocaleString("pt-BR") + " km" : "Sem km mensal"} · ${d.dias || "—"} dias trabalhados · R$/km ${rk == null ? "—" : "R$ " + fmtKm(rk)}</div>`;
        })
        .join("")}`
        : estadoInicial(
            "calendar-days",
            "Sem meses importados",
            "Traga os totais de meses anteriores a partir de um arquivo.",
            "Importar histórico",
            `data-acionar="inputImport"`,
          )
    }
  </div>`;
  ligarExtrato(diasOrd.length);
  $$("[data-conf-tx]").forEach(
    (b) => (b.onclick = () => confirmarTxBanco(b.dataset.confTx, b)),
  );
  $$("[data-ign-tx]").forEach(
    (b) => (b.onclick = () => ignorarTxBanco(b.dataset.ignTx, b)),
  );
  $$("[data-classif]").forEach(
    (b) => (b.onclick = () => classificarPix(b.dataset.classif)),
  );
  $$("[data-dividir]").forEach(
    (b) => (b.onclick = () => dividirPix(b.dataset.dividir)),
  );
  $$("[data-bolo-chegou]").forEach(
    (b) => (b.onclick = () => boloPixChegou(b.dataset.boloChegou)),
  );
  ligarCliquesLancamentos($("#tela-lancamentos"));
}
function classificarPix(id) {
  const p = S.pix.find((x) => x.id === id);
  if (!p) return;
  abrirModal(
    `<h3>Classificar Pix de ${fmt(p.restante)}</h3>
    <p class="pequeno">${rotuloDia(p.data)} · ${esc(p.hora || "")}${p.nota ? " · " + esc(p.nota) : ""}<br>De onde veio este dinheiro?</p>
    <div class="grade-fontes">
      ${fontesNovas()
        .map(
          (f) =>
            `<button class="fonte-btn" data-f="${f}">${esc(FONTES[f].nome)}</button>`,
        )
        .join("")}
      <button class="fonte-btn" data-f="gasto">Foi um gasto<small>dinheiro que saiu</small></button>
    </div>
    <div class="modal-botoes"><button class="btn sec" id="mCanc">Voltar</button></div>`,
    true,
  );
  $("#mCanc").onclick = fecharModal;
  $$("#modal [data-f]").forEach(
    (b) =>
      (b.onclick = () => {
        const f = b.dataset.f;
        aplicarPartePix(p, f, p.restante, p.nota || "");

        guardar();
        fecharModal();
        toast("Pix classificado");
        render();
      }),
  );
}
function dividirPix(id) {
  const p = S.pix.find((x) => x.id === id);
  if (!p) return;
  const linhas = fontesNovas()
    .map(
      (f) => `
    <div class="campo"><label>${esc(FONTES[f].nome)} (R$)</label>
    <input type="number" inputmode="decimal" min="0" step="0.01" data-parte="${f}" placeholder="0,00"></div>`,
    )
    .join("");
  abrirModal(
    `<h3>Dividir Pix de ${fmt(p.restante)}</h3>
    <p class="pequeno">Escreva quanto foi de cada fonte. A soma não pode passar do Pix. O que sobrar continua aqui para classificar depois.</p>
    ${linhas}
    <p class="medio" id="divSoma">Soma: ${fmt(0)} de ${fmt(p.restante)}</p>
    <div class="modal-botoes"><button class="btn sec" id="mCanc">Voltar</button><button class="btn" id="mDiv">Dividir</button></div>`,
    true,
  );
  const inputs = $$("#modal [data-parte]");
  const atualiza = () => {
    const s = r2(
      inputs.reduce(
        (a, i) => a + (parseFloat(i.value.replace(",", ".")) || 0),
        0,
      ),
    );
    $("#divSoma").textContent = `Soma: ${fmt(s)} de ${fmt(p.restante)}`;
    $("#divSoma").style.color = s > p.restante + 1e-9 ? "var(--vermelho)" : "";
  };
  inputs.forEach((i) => (i.oninput = atualiza));
  atualiza();
  $("#mCanc").onclick = fecharModal;
  $("#mDiv").onclick = () => {
    const partes = inputs
      .map((i) => ({
        f: i.dataset.parte,
        v: parseFloat(i.value.replace(",", ".")) || 0,
      }))
      .filter((x) => x.v > 0);
    if (!partes.length) {
      toast("Escreva pelo menos um valor");
      return;
    }
    if (
      !divisaoValida(
        p.restante,
        partes.map((x) => x.v),
      )
    ) {
      toast("A soma passou do valor do Pix");
      return;
    }
    for (const x of partes) aplicarPartePix(p, x.f, x.v, p.nota || "");
    guardar();
    fecharModal();
    toast("Pix dividido");
    render();
  };
}
function boloPixChegou(vendaId) {
  const v = S.vendasBolo.find((x) => x.id === vendaId);
  if (!v) return;
  confirmar(
    `O Pix do ${nomeProduto()} caiu?`,
    `Confirmar a venda de ${fmt(v.valor)} (${v.qtd} un., ${rotuloDia(v.data)} às ${v.hora}) como recebida? Ela entra na diária desse dia.`,
    "Confirmar",
    () => {
      S.lancamentos.push({
        id: uid(),
        data: v.data,
        hora: v.hora,
        fonte: "bolo",
        valor: v.valor,
        nota: `${nomeProdutoTitulo()} — ${v.qtd} un. (Pix confirmado por você)`,
        estado: "confirmado",
        vendaId: v.id,
      });
      v.estado = "casada";
      guardar();
      toast("Venda confirmada");
      render();
    },
  );
}
// Enquanto existe saldo pendente, manter classificados + restante = valor original.
function corrigirPartePix(l, novoValor) {
  if (!l.pixId) return true;
  const p = S.pix.find((x) => x.id === l.pixId);
  if (!p) return true;
  const novo = r2(p.restante + l.valor - novoValor);
  if (novo < 0 || novo > p.valor) {
    toast("O novo valor ultrapassa o saldo disponível neste Pix.");
    return false;
  }
  p.restante = novo;
  if (!novo) {
    registarApagado(p.id);
    S.pix = S.pix.filter((x) => x.id !== p.id);
  }
  return true;
}
function editarLancamento(id) {
  const l = S.lancamentos.find((x) => x.id === id);
  if (!l) return;
  const f = FONTES[l.fonte] || FONTES.outros;
  abrirModal(
    `<h3>${esc(f.nome)}</h3>
    <div class="campo"><label>Valor (R$)</label><input id="eValor" type="number" inputmode="decimal" enterkeyhint="done" min="0" step="0.01" value="${l.valor}"></div>
    <div class="campo"><label>Data</label><input id="eData" type="date" value="${l.data}"></div>
    ${
      l.fonte !== "gasto" &&
      l.fonte !== "ajuste" &&
      catalogo().includes(l.fonte)
        ? `<div class="campo"><label>Fonte</label><select id="eFonte">${opcoesFonte(
            l.fonte,
          )
            .map(
              (x) =>
                `<option value="${x}" ${x === l.fonte ? "selected" : ""}>${esc(nomeOpcaoFonte(x))}</option>`,
            )
            .join("")}</select></div>`
        : ""
    }
    ${
      l.fonte === "ajuste"
        ? `<div class="campo"><label>Tirar de onde?</label><select id="eDeFonte"><option value="">Não importa a fonte</option>${opcoesFonte(
            l.deFonte,
          )
            .map(
              (x) =>
                `<option value="${x}" ${x === l.deFonte ? "selected" : ""}>${esc(nomeOpcaoFonte(x))}</option>`,
            )
            .join("")}</select></div>`
        : ""
    }
    <div class="campo"><label>Nota</label><input id="eNota" type="text" maxlength="200" value="${esc(l.nota || "")}"></div>
    <div class="modal-botoes"><button class="btn perigo" id="eApagar">Apagar</button><button class="btn sec" id="eCanc">Voltar</button><button class="btn" id="eSalvar">Salvar</button></div>`,
    true,
  );
  $("#eCanc").onclick = fecharModal;
  $("#eSalvar").onclick = () => {
    const v = parseFloat($("#eValor").value.replace(",", "."));
    if (!(v > 0)) {
      toast("Valor inválido");
      return;
    }
    if (!corrigirPartePix(l, r2(v))) return;
    l.valor = r2(v);
    l.data = $("#eData").value || l.data;
    l.nota = $("#eNota").value.slice(0, 200);
    const ef = $("#eFonte");
    if (ef) l.fonte = ef.value;
    const edf = $("#eDeFonte");
    if (edf) {
      if (edf.value) l.deFonte = edf.value;
      else l.deFonte = null;
    }
    atualizarVenda(l);
    guardar();
    fecharModal();
    toast("Lançamento atualizado");
    render();
  };
  $("#eApagar").onclick = () =>
    confirmar(
      "Apagar lançamento?",
      `${f.nome} de ${fmt(l.valor)} (${rotuloDia(l.data)}) será apagado.`,
      "Apagar",
      () => {
        if (!corrigirPartePix(l, 0)) return;
        desligarVenda(l);
        registarApagado(id);
        S.lancamentos = S.lancamentos.filter((x) => x.id !== id);
        guardar();
        toast("Apagado");
        render();
      },
    );
}

/* ================= tela CONTAS ================= */
function textoVencimento(v) {
  if (v.semCobranca) return v.credito ? "Saldo credor" : "Sem valor a pagar";
  if (v.faturaPaga)
    return "Fatura de " + dataCurta(v.due) + " paga · aguardando próximo ciclo";
  const parc = v.parcela ? ` · parcela ${v.parcela} de ${v.total}` : "";
  if (v.quitado) return `Quitado — as ${v.total} parcelas foram pagas`;
  if (v.futura) return `Começa ${dataCurta(v.due)}${parc}`;
  if (v.pago)
    return `Pago neste ciclo · próximo vence ${dataCurta(v.due)} (faltam ${v.dias} dias)${parc}`;
  if (v.estado === "atrasado")
    return `Venceu ${dataCurta(v.due)} (há ${-v.dias} dias)${parc}`;
  if (v.estado === "hoje") return `Vence HOJE (${dataCurta(v.due)})${parc}`;
  if (v.estado === "perto")
    return `Vence em ${v.dias} dias (${dataCurta(v.due)})${parc}`;
  return `Vence ${dataCurta(v.due)} (faltam ${v.dias} dias)${parc}`;
}
// Instituição mostrada no formulário. Num produto da ponte cujo campo
// gravado não identifica o banco (por exemplo, só o agregador), vale a
// instituição reconhecida no próprio cadastro. Nunca o agregador.
function bancoExibido(c) {
  return bancoInformado(c) || (c.ponteId ? reconhecerBanco(c).nome : "");
}
function campoBanco(c) {
  const banco = bancoExibido(c);
  return `<div class="campo"><label for="fBanco">Instituição${c.ponteId && banco ? " · banco conectado" : ""}</label>
    <input id="fBanco" type="text" maxlength="80" list="bancos" value="${esc(banco)}" placeholder="Digite ou escolha o banco" ${c.ponteId && banco ? "readonly" : ""}>
    <datalist id="bancos">${marcasBancarias.map(([, nome]) => `<option value="${esc(nome)}"></option>`).join("")}</datalist></div>`;
}
function edicaoBanco(c) {
  const banco = $("#fBanco").value.trim();
  return (c.ponteId && bancoExibido(c)) || banco === bancoExibido(c)
    ? {}
    : { banco, semBancoManual: !banco };
}
// Editar identificação não confirma que o saldo antigo ainda é o de hoje.
// Salvar o formulário manual sem mudanças continua a reconfirmar o valor.
function dataDoValor(c, nome, antes, depois) {
  if (
    antes === depois &&
    (c.ponteId ||
      nome !== c.nome ||
      $("#fBanco").value.trim() !== bancoExibido(c))
  )
    return {};
  return { atualizadoEm: hojeISO() };
}
function cabecalhoBanco(c, produto) {
  const { nome, icone, cor } = identidadeBanco(c, produto === "Produto");
  const visivel = semAgregador(c.nome);
  const detalhe = visivel !== nome ? esc(visivel) : "";
  const descricao =
    detalhe && produto !== "Produto"
      ? detalhe
      : produto + (detalhe ? " · " + detalhe : "");
  return `<span class="identidade marca-cor" style="--cor-banco:${cor}">${icone}<span class="dados-banco">
    <span class="instituicao">${esc(nome) || (produto === "Cartão" ? "Instituição não informada" : "Informar instituição")}</span>
    <small>${descricao}${produto === "Cartão" && c.final ? " · final " + esc(c.final) : ""}</small>
  </span></span>`;
}
function linhaPatrimonio(c, tipo) {
  const inv = tipo === "inv",
    valor = inv ? c.valor : c.saldo;
  return `<button type="button" class="patrimonio" data-${tipo}="${esc(c.id)}">
   ${cabecalhoBanco(c, inv ? "Produto" : "Conta")}
   <b class="${valor < 0 ? "valor-neg" : "valor-pos"}">${fmt(valor)}</b>
   <span class="rodape-banco"><small>${c.atualizadoEm ? "Atualizado em " + esc(dataCurta(c.atualizadoEm)) : "Sem data"}</small>${ic("pencil", 15)}</span>
  </button>`;
}
function acoesCobranca(c, v, cartao) {
  const tipo = cartao ? "cartao" : "comp";
  const semPagamento = cartao ? v.semCobranca : v.futura;
  return `<span class="acoes-cartao">
    ${cartao ? `<button class="link" data-gastos-cartao="${esc(c.id)}">${ic("receipt-text", 15)} Ver gastos</button>${botaoPagarNoBanco(c)}` : ""}
    <button class="link" data-edit-${tipo}="${esc(c.id)}">${ic("pencil", 15)} Editar</button>
    ${v.pago || semPagamento ? "" : `<button class="btn peq" data-paga-${tipo}="${esc(c.id)}">${ic("circle-check", 16)} Marcar como ${!cartao && c.tipo === "receita" ? "recebido" : "paga"}</button>`}
  </span>`;
}
// Revisão 12 (item 18): na cara do cartão só o essencial — fatura do mês,
// vencimento e situação; desde a 12.1 também limite e disponível, numa linha
// secundária. Comprometido, mínimo, as explicações e a data da atualização
// ficam nos detalhes.
function vencimentoDoCartao(c, v) {
  if (diaValido(c.vencimento)) return dataCurta(c.vencimento);
  if (v.due) return dataCurta(v.due);
  return c.vencDia ? "todo dia " + pad(c.vencDia) : "";
}
function detalhesCartao(c, v) {
  const num = (k) => Number.isFinite(c[k]);
  const linhas = [];
  const linha = (rotulo, valor, explica, classe = "") =>
    linhas.push(
      `<div class="det-linha ${classe}"><span>${rotulo}</span><b>${valor}</b>${explica ? `<small>${explica}</small>` : ""}</div>`,
    );
  linha(
    "Fatura do mês",
    fmt(c.fatura),
    "O valor desta fatura, cobrado no vencimento. Não inclui as parcelas que caem nos meses seguintes.",
  );
  const venc = vencimentoDoCartao(c, v);
  if (venc) linha("Vencimento", esc(venc), "");
  if (num("limite")) linha("Limite", fmt(c.limite), "");
  if (num("limiteDisponivel"))
    linha(
      "Disponível",
      fmt(c.limiteDisponivel),
      "O banco já desconta do disponível tudo o que está comprometido: a fatura do mês e as parcelas futuras.",
    );
  if (num("limite") && num("limiteDisponivel")) {
    const comprometido = r2(c.limite - c.limiteDisponivel);
    const futuro = r2(comprometido - (+c.fatura || 0));
    linha(
      "Comprometido",
      fmt(comprometido),
      futuro > 0.004
        ? `Limite menos disponível. Além da fatura do mês, ${fmt(futuro)} são parcelas e compras dos meses seguintes.`
        : "Limite menos disponível.",
      "comprometido",
    );
  }
  if (num("minimo"))
    linha(
      "Pagamento mínimo",
      fmt(c.minimo),
      c.minimo === 0 ? "O banco não pede pagamento mínimo nesta fatura." : "",
    );
  if (!num("limite") && !num("limiteDisponivel") && !num("minimo"))
    linha(
      "Limite e disponível",
      "—",
      c.ponteId
        ? "O banco ainda não informou o limite deste cartão."
        : "Cartão cadastrado à mão: limite e disponível aparecem quando forem informados em Editar.",
    );
  return `<div class="detalhes-lista limites">${linhas.join("")}</div>
    ${c.atualizadoEm ? `<small class="atualizacao">Atualizado em ${esc(dataCurta(c.atualizadoEm))}</small>` : ""}`;
}
// Revisão 12.1 (palavra do dono): limite total e disponível também na cara do
// cartão, numa linha secundária. Sem limite conhecido, a linha não aparece.
function limitesNaCara(c) {
  const itens = [
    ["limite", "Limite"],
    ["limiteDisponivel", "Disponível"],
  ].filter(([k]) => Number.isFinite(c[k]));
  return itens.length
    ? `<div class="limites-cara">${itens.map(([k, t]) => `<span>${t} <b>${fmt(c[k])}</b></span>`).join("")}</div>`
    : "";
}
function cartaoCredito(c, hoje) {
  const v = vencimentoCartao(c, hoje);
  const aberto = UI.cartoesAbertos?.has(c.id);
  return `<article class="cartao-banco">
    <div class="plastico" role="button" tabindex="0" data-gastos-cartao="${esc(c.id)}" aria-label="${esc(nomeCadastro(c))}: ver a fatura item a item e os gastos">
     ${cabecalhoBanco(c, "Cartão")}
     <div class="fatura"><span>Fatura do mês</span><b>${fmt(c.fatura)}</b></div>
     <div class="situacao ${v.pago ? "paga" : v.estado}">${ic(v.pago ? "circle-check" : "calendar-days", 16)}<span>${textoVencimento(v)}${v.semCobranca && diaValido(c.vencimento) ? " · Vencimento " + dataCurta(c.vencimento) : ""}</span></div>
     ${limitesNaCara(c)}
    </div>
    <details class="detalhes-cartao" data-detalhes-cartao="${esc(c.id)}"${aberto ? " open" : ""}>
      <summary>${ic("chevron-right", 16)}Detalhes do cartão<small>comprometido, mínimo e explicações</small></summary>
      ${detalhesCartao(c, v)}
    </details>
    ${acoesCobranca(c, v, true)}
  </article>`;
}
function linhaFixa(c, hoje) {
  const v = vencimentoCompromisso(c, hoje);
  return `<article class="fixa">
   <div class="prazo ${v.pago ? "paga" : v.estado}"><small>Dia</small><b>${pad(c.vencDia)}</b></div>
   <div><strong>${esc(c.nome)}</strong><small>${c.tipo === "receita" ? "Receita" : "Despesa"} mensal</small></div>
   <b class="${c.tipo === "receita" ? "valor-pos" : ""}">${fmt(c.valor)}</b>
   <small class="estado-fixa">${textoVencimento(v)}</small>
   ${acoesCobranca(c, v, false)}</article>`;
}
function atalhos(secoes) {
  return `<div class="atalhos-tela">${secoes.map(([id, icone, nome]) => `<button type="button" data-atalho="${id}">${ic(icone, 19)}${nome}</button>`).join("")}</div>`;
}
function ligarAtalhos(el) {
  $$("[data-atalho]", el).forEach(
    (b) =>
      (b.onclick = () => {
        const alvo = $("#" + b.dataset.atalho, el);
        alvo.tabIndex = -1;
        alvo.focus({ preventScroll: true });
        alvo.scrollIntoView({ block: "start" });
      }),
  );
}
function renderContas() {
  const hoje = hojeISO();
  const tFixas = totaisFixas(S.compromissos, hoje);
  const totContas = r2(S.contas.reduce((a, c) => a + (+c.saldo || 0), 0));
  const totInv = r2(S.investimentos.reduce((a, c) => a + (+c.valor || 0), 0));
  const total = r2(totContas + totInv);
  const bancos = composicaoPorBanco(S.contas, S.investimentos);
  const percentual =
    total > 0 && totContas >= 0 && totInv >= 0
      ? (100 * totContas) / total
      : null;
  const el = $("#tela-contas");
  el.innerHTML = `
  <div class="carteira-capa">
    <div class="soma-carteira"><div><h2>${ic("wallet")} Carteira total</h2><strong>${fmt(total)}</strong></div>
    </div>
    ${percentual !== null ? `<div class="barra-tipos" aria-hidden="true" style="--contas:${percentual}%"></div>` : ""}
    <div class="composicao"><span>Nas contas<b>${fmt(totContas)}</b></span><span>Investimentos<b>${fmt(totInv)}</b></span></div>
  </div>
  ${atalhos([
    ["carteira-saldos", "landmark", "Saldos"],
    ["carteira-invest", "trending-up", "Aplicações"],
    ["carteira-cartoes", "credit-card", "Cartões"],
    ["carteira-fixas", "calendar-days", "Fixas"],
  ])}
  ${graficoBancos(bancos, total)}
  <div class="painel-contas">
  <div class="coluna">
  <section class="grupo" id="carteira-saldos">
   <h2>${ic("landmark")} Contas e saldos<button class="link acao" id="addConta">+ Conta</button></h2>
   ${S.contas.length ? `<div class="ativos">${S.contas.map((c) => linhaPatrimonio(c, "conta")).join("")}</div><small class="instrucao">Toque numa conta para atualizar o saldo.</small>` : estadoInicial("landmark", "Onde está seu dinheiro?", "Adicione a primeira conta com o saldo de hoje.", "Cadastrar conta", 'data-acionar="addConta"')}
  </section>
  <section class="grupo" id="carteira-invest">
   <h2>${ic("trending-up")} Investimentos<button class="link acao" id="addInv">+ Investimento</button></h2>
   ${S.investimentos.length ? `<div class="ativos">${S.investimentos.map((c) => linhaPatrimonio(c, "inv")).join("")}</div>` : estadoInicial("trending-up", "Sua primeira reserva", "Registre o valor que já tem aplicado.", "Adicionar investimento", 'data-acionar="addInv"')}
  </section>
  </div>
  <div class="coluna">
  <section class="grupo" id="carteira-cartoes">
    <h2>${ic("credit-card")} Cartões<button class="link acao" id="addCartao">+ Cartão</button></h2>
    ${S.cartoes.length ? `<button type="button" class="linha pend" data-gastos-cartao="">${ic("chart-column")}<span>Gestão de gastos dos cartões</span>${ic("chevron-right")}</button>` : ""}
    ${S.cartoes.length ? S.cartoes.map((c) => cartaoCredito(c, hoje)).join("") : estadoInicial("credit-card", "Nenhum cartão", "Acompanhe a fatura e receba avisos antes do vencimento.", "Cadastrar cartão", 'data-acionar="addCartao"')}
  </section>
  <section class="grupo" id="carteira-fixas">
    <h2>${ic("calendar-days")} Contas fixas do mês<button class="link acao" id="addComp">+ Conta fixa</button></h2>
    ${S.compromissos.length ? `<div class="total-fixas"><span>Total das suas contas fixas</span><b>${fmt(tFixas.atual)} por mês</b></div>${tFixas.futuras.length ? `<p class="pequeno">Com as que ainda vão começar (${tFixas.futuras.map(esc).join(", ")}): <b>${fmt(tFixas.comFuturas)} por mês</b>.</p>` : ""}${S.compromissos.map((c) => linhaFixa(c, hoje)).join("")}` : estadoInicial("calendar-days", "Sem compromissos fixos", "Inclua despesas, recebimentos mensais ou parcelas.", "Adicionar conta fixa", 'data-acionar="addComp"')}
    <small class="instrucao">Os avisos começam até <b>5 dias antes</b> do vencimento, dentro do ciclo atual. Os cartões avisam do mesmo jeito.</small>
  </section>
  </div></div>`;
  ligarAtalhos(el);
  ligarGrafico(el, bancos);
  $("#addConta").onclick = () => formConta(null);
  $$("[data-conta]").forEach(
    (el) => (el.onclick = () => formConta(el.dataset.conta)),
  );
  $("#addCartao").onclick = () => formCartao(null);
  // Detalhes abertos continuam abertos quando a tela se redesenha.
  $$("[data-detalhes-cartao]", el).forEach(
    (d) =>
      (d.ontoggle = () => {
        UI.cartoesAbertos = UI.cartoesAbertos || new Set();
        UI.cartoesAbertos[d.open ? "add" : "delete"](d.dataset.detalhesCartao);
      }),
  );
  // Revisão 11: tocar no cartão abre a fatura item a item e a gestão dele.
  $$("[data-gastos-cartao]", el).forEach((b) => {
    b.onclick = () => irParaGastos(b.dataset.gastosCartao);
    if (!b.matches("button"))
      b.onkeydown = (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          irParaGastos(b.dataset.gastosCartao);
        }
      };
  });
  $$("[data-edit-cartao]").forEach(
    (b) => (b.onclick = () => formCartao(b.dataset.editCartao)),
  );
  $$("[data-paga-cartao]").forEach(
    (b) =>
      (b.onclick = () => {
        const c = S.cartoes.find((x) => x.id === b.dataset.pagaCartao);
        const v = vencimentoCartao(c, hojeISO());
        if (v.semCobranca) return;
        c.pagoCiclo = v.ciclo;
        guardar();
        toast("Cartão marcado como pago.");
        render();
      }),
  );
  $("#addInv").onclick = () => formInv(null);
  $$("[data-inv]").forEach(
    (el) => (el.onclick = () => formInv(el.dataset.inv)),
  );
  $("#addComp").onclick = () => formComp(null);
  $$("[data-edit-comp]").forEach(
    (b) => (b.onclick = () => formComp(b.dataset.editComp)),
  );
  $$("[data-paga-comp]").forEach(
    (b) =>
      (b.onclick = () => {
        const c = S.compromissos.find((x) => x.id === b.dataset.pagaComp);
        c.pagoCiclo = vencimentoCompromisso(c, hojeISO()).ciclo;
        guardar();
        toast(
          c.tipo === "receita" ? "Recebimento registrado." : "Conta fixa paga.",
        );
        render();
      }),
  );
}
function botoesForm(idPrefixo, existe) {
  return `<div class="modal-botoes">${existe ? `<button class="btn perigo" id="${idPrefixo}Apagar">Apagar</button>` : ""}<button class="btn sec" id="${idPrefixo}Canc">Voltar</button><button class="btn" id="${idPrefixo}Salvar">Salvar</button></div>`;
}
function formConta(id) {
  const c = id ? S.contas.find((x) => x.id === id) : { nome: "", saldo: 0 };
  abrirModal(`<h3>${id ? "Editar conta" : "Nova conta"}</h3>
    <div class="campo"><label>Nome (ex.: Caixa · Poupança final 3605-0)</label><input id="fNome" type="text" maxlength="60" value="${esc(c.nome ? nomeCadastro(c) : "")}"></div>
    ${campoBanco(c)}
    <div class="campo"><label>Saldo (R$)</label><input id="fSaldo" type="number" inputmode="decimal" step="0.01" value="${c.saldo ?? ""}"></div>
    ${botoesForm("f", !!id)}`);
  previaBanco($("#fBanco"));
  $("#fCanc").onclick = fecharModal;
  $("#fSalvar").onclick = () => {
    const nome = $("#fNome").value.trim();
    if (!nome) {
      toast("Dê um nome à conta");
      return;
    }
    const saldo =
      parseFloat(($("#fSaldo").value || "0").replace(",", ".")) || 0;
    if (id) {
      Object.assign(c, {
        ...edicaoBanco(c),
        nome,
        saldo: r2(saldo),
        ...dataDoValor(c, nome, c.saldo, r2(saldo)),
      });
    } else
      S.contas.push({
        id: uid(),
        nome,
        ...edicaoBanco(c),
        saldo: r2(saldo),
        atualizadoEm: hojeISO(),
      });
    guardar();
    fecharModal();
    render();
  };
  if (id)
    $("#fApagar").onclick = () =>
      confirmar(
        "Apagar conta?",
        `A conta "${nomeCadastro(c)}" será apagada (o dinheiro lançado no dia a dia não muda).`,
        "Apagar",
        () => {
          registarApagado(id);
          S.contas = S.contas.filter((x) => x.id !== id);
          guardar();
          render();
        },
      );
}
function formCartao(id) {
  const c = id
    ? S.cartoes.find((x) => x.id === id)
    : { nome: "", final: "", vencDia: 10, fatura: 0 };
  abrirModal(`<h3>${id ? "Editar cartão" : "Novo cartão"}</h3>
    <div class="campo"><label>Nome (ex.: Caixa Visa Gold)</label><input id="fNome" type="text" maxlength="60" value="${esc(c.nome ? nomeCadastro(c) : "")}"></div>
    ${campoBanco(c)}
    <div class="campo"><label>Final do cartão (4 números)</label><input id="fFinal" type="text" inputmode="numeric" maxlength="4" value="${esc(c.final)}"></div>
    <div class="campo"><label>Dia do vencimento da fatura</label><input id="fVenc" type="number" min="1" max="31" value="${c.vencDia}"></div>
    <div class="campo"><label>Valor da fatura atual (R$)</label><input id="fFat" type="number" inputmode="decimal" step="0.01" value="${c.fatura ?? ""}"></div>
    ${botoesForm("f", !!id)}`);
  previaBanco($("#fBanco"));
  $("#fCanc").onclick = fecharModal;
  $("#fSalvar").onclick = () => {
    const nome = $("#fNome").value.trim();
    if (!nome) {
      toast("Dê um nome ao cartão");
      return;
    }
    const dados = {
      nome,
      ...edicaoBanco(c),
      final: $("#fFinal").value.trim(),
      vencDia: Math.min(31, Math.max(1, parseInt($("#fVenc").value) || 1)),
      fatura: r2(parseFloat(($("#fFat").value || "0").replace(",", ".")) || 0),
    };
    if (id && c.vencDia !== dados.vencDia) delete c.vencimento;
    if (id) Object.assign(c, dados);
    else S.cartoes.push(Object.assign({ id: uid(), pagoCiclo: null }, dados));
    guardar();
    fecharModal();
    render();
  };
  if (id)
    $("#fApagar").onclick = () =>
      confirmar(
        "Apagar cartão?",
        `O cartão "${nomeCadastro(c)}" será apagado.`,
        "Apagar",
        () => {
          registarApagado(id);
          S.cartoes = S.cartoes.filter((x) => x.id !== id);
          guardar();
          render();
        },
      );
}
function formInv(id) {
  const c = id
    ? S.investimentos.find((x) => x.id === id)
    : { nome: "", valor: 0 };
  abrirModal(`<h3>${id ? "Editar investimento" : "Novo investimento"}</h3>
    <div class="campo"><label>Nome (ex.: CDB Inter)</label><input id="fNome" type="text" maxlength="60" value="${esc(c.nome ? nomeCadastro(c, true) : "")}"></div>
    ${campoBanco(c)}
    <div class="campo"><label>Valor (R$)</label><input id="fValor" type="number" inputmode="decimal" step="0.01" value="${c.valor ?? ""}"></div>
    ${botoesForm("f", !!id)}`);
  previaBanco($("#fBanco"));
  $("#fCanc").onclick = fecharModal;
  $("#fSalvar").onclick = () => {
    const nome = $("#fNome").value.trim();
    if (!nome) {
      toast("Dê um nome");
      return;
    }
    const valor = r2(
      parseFloat(($("#fValor").value || "0").replace(",", ".")) || 0,
    );
    if (id)
      Object.assign(c, {
        ...edicaoBanco(c),
        nome,
        valor: valor,
        ...dataDoValor(c, nome, c.valor, valor),
      });
    else
      S.investimentos.push({
        id: uid(),
        ...edicaoBanco(c),
        nome,
        valor,
        atualizadoEm: hojeISO(),
      });
    guardar();
    fecharModal();
    render();
  };
  if (id)
    $("#fApagar").onclick = () =>
      confirmar(
        "Apagar investimento?",
        `"${nomeCadastro(c, true)}" será apagado.`,
        "Apagar",
        () => {
          registarApagado(id);
          S.investimentos = S.investimentos.filter((x) => x.id !== id);
          guardar();
          render();
        },
      );
}
function formComp(id) {
  const c = id
    ? S.compromissos.find((x) => x.id === id)
    : { nome: "", valor: 0, vencDia: 20, tipo: "despesa" };
  abrirModal(`<h3>${id ? "Editar conta fixa" : "Nova conta fixa do mês"}</h3>
    <div class="campo"><label>Nome (ex.: Casa, Internet, Água, Luz, Parcela do carro, BPC)</label><input id="fNome" type="text" maxlength="60" value="${esc(c.nome)}"></div>
    <div class="campo"><label>Valor (R$)</label><input id="fValor" type="number" inputmode="decimal" step="0.01" value="${c.valor ?? ""}"></div>
    <div class="campo"><label>Vence todo dia</label><input id="fVenc" type="number" min="1" max="31" value="${c.vencDia}"></div>
    <div class="campo"><label>Tipo</label><select id="fTipo"><option value="despesa" ${c.tipo !== "receita" ? "selected" : ""}>Despesa mensal</option><option value="receita" ${c.tipo === "receita" ? "selected" : ""}>Recebimento (eu recebo todo mês)</option></select></div>
    <p class="pequeno">A tela Hoje mostra os vencimentos do ciclo atual com até cinco dias de antecedência.</p>
    <div class="campo"><label>Total de parcelas (só se for parcelado; vazio = todo mês, sem fim)</label><input id="fParcelas" type="number" inputmode="numeric" min="1" max="360" value="${c.parcelasTotal ?? ""}"></div>
    <div class="campo"><label>Mês da primeira parcela</label><input id="fInicio" type="month" maxlength="7" placeholder="2026-12" value="${esc(c.inicioCiclo || "")}"></div>
    ${botoesForm("f", !!id)}`);
  $("#fCanc").onclick = fecharModal;
  $("#fSalvar").onclick = () => {
    const nome = $("#fNome").value.trim();
    if (!nome) {
      toast("Dê um nome");
      return;
    }
    const dados = {
      nome,
      valor: r2(parseFloat(($("#fValor").value || "0").replace(",", ".")) || 0),
      vencDia: Math.min(31, Math.max(1, parseInt($("#fVenc").value) || 1)),
      tipo: $("#fTipo").value,
    };
    const parc = parseInt($("#fParcelas").value) || 0;
    const ini = $("#fInicio").value.trim();
    if ((parc && !/^\d{4}-(0[1-9]|1[0-2])$/.test(ini)) || (!parc && ini))
      return toast("Informe o número de parcelas e o mês inicial válido");
    dados.parcelasTotal = parc > 0 ? parc : null;
    dados.inicioCiclo = parc > 0 && /^\d{4}-\d{2}$/.test(ini) ? ini : null;
    if (id) Object.assign(c, dados);
    else
      S.compromissos.push(Object.assign({ id: uid(), pagoCiclo: null }, dados));
    guardar();
    fecharModal();
    render();
  };
  if (id)
    $("#fApagar").onclick = () =>
      confirmar(
        "Apagar conta fixa?",
        `"${c.nome}" será apagada.`,
        "Apagar",
        () => {
          registarApagado(id);
          S.compromissos = S.compromissos.filter((x) => x.id !== id);
          guardar();
          render();
        },
      );
}

/* ================= CALENDÁRIO e totais (v34, pedido do Mestre 04/12/2026) =================
   Ano -> mês -> dia, tudo por fonte. As horas do mês vêm do total do contador
   (S.horasMes) quando ele o fornece; sem ele, somam-se as horas dos dias
   (S.dias). A quantidade de bolos vem das vendas confirmadas/casadas e o
   livre = bruto - quantidade x custo (settings.custoBolo, no Perfil). */
function horasEntre(de, ate) {
  let t = 0;
  for (const d in S.dias || {})
    if (d >= de && d <= ate && S.dias[d] && S.dias[d].horas)
      t += +S.dias[d].horas || 0;
  return r2(t);
}
function horasMesEfetivo(mes) {
  const v = (S.horasMes || {})[mes];
  return v > 0 ? v : horasEntre(mes + "-01", mes + "-31");
}
function fmtHoras(h) {
  if (!h || h <= 0) return "0h";
  const v = r2(h);
  return (Number.isInteger(v) ? String(v) : String(v).replace(".", ",")) + "h";
}
function boloQtdEntre(de, ate) {
  let q = 0;
  for (const v of S.vendasBolo || [])
    if (
      v.data >= de &&
      v.data <= ate &&
      (v.estado === "confirmada" || v.estado === "casada")
    )
      q += v.qtd || 0;
  return q;
}
function boloLivre(bruto, qtd) {
  const c = +(S.settings.custoBolo || 0);
  return c > 0 && qtd > 0 ? r2(bruto - qtd * c) : null;
}
function sufixoBolo(de, ate, bruto) {
  const q = boloQtdEntre(de, ate);
  if (!q) return "";
  const lv = boloLivre(bruto, q);
  return " · " + q + " un." + (lv != null ? " · livre " + fmt(lv) : "");
}
function detalheMesDados(mes) {
  const g = ganhoMesAte(mes, null);
  const fontes = totalMesFonte(mes);
  const temLanc = !!indice().meses.get(mes)?.temGanhos;
  const h = (S.historico || []).find((x) => x.mes === mes);
  return {
    temGanhos: temLanc,
    total: temLanc ? g : h ? h.total || 0 : 0,
    fontes,
    original: h,
    dias: temLanc ? diasTrabalhadosMes(mes, null) : h ? h.dias || 0 : 0,
    km: S.kmMes[mes] || (!temLanc && h?.km) || 0,
    horas: horasMesEfetivo(mes),
    importado: !temLanc && h ? h : null,
    temDados:
      indice().meses.has(mes) ||
      Object.keys(S.dias).some((k) => mesDe(k) === mes) ||
      !!h ||
      !!(S.kmMes || {})[mes] ||
      !!(S.horasMes || {})[mes],
  };
}
function resumoAno(ano) {
  let total = 0,
    dias = 0,
    km = 0,
    horas = 0,
    hist = 0;
  const fontes = {};
  const extras = [];
  let possuiMes = false;
  for (let m = 1; m <= 12; m++) {
    const d = detalheMesDados(ano + "-" + String(m).padStart(2, "0"));
    if (d.temGanhos || d.importado) possuiMes = true;
    total = r2(total + d.total);
    dias += d.dias;
    km += d.km || 0;
    horas = r2(horas + d.horas);
    if (d.importado) hist = r2(hist + d.total);
    else
      for (const f in d.fontes) fontes[f] = r2((fontes[f] || 0) + d.fontes[f]);
  }
  for (const x of S.anoExtra || [])
    if (x.ano === ano) {
      total = r2(total + (x.total || 0));
      dias += x.dias || 0;
      km += x.km || 0;
      extras.push(x);
    }
  const anual = S.anos[ano];
  if (anual && !possuiMes && !extras.length) {
    total = anual.total;
    dias = anual.dias || 0;
    km = anual.km || 0;
    hist = total;
  }
  return { total, dias, km, horas, fontes, hist, extras };
}
function anosComDados() {
  const anos = new Set(Object.keys(S.anos));
  for (const l of S.lancamentos) anos.add((l.data || "").slice(0, 4));
  for (const h of S.historico || []) anos.add((h.mes || "").slice(0, 4));
  for (const x of S.anoExtra || []) anos.add(x.ano || "");
  for (const m in S.kmMes || {}) anos.add(m.slice(0, 4));
  for (const m in S.horasMes || {}) anos.add(m.slice(0, 4));
  for (const d in S.dias || {}) anos.add(d.slice(0, 4));
  anos.add(hojeISO().slice(0, 4));
  return [...anos]
    .filter((a) => /^\d{4}$/.test(a))
    .sort()
    .reverse();
}
function renderCalendario() {
  const el = $("#tela-calendario");
  const cal = UI.cal;
  const mesesNomes = [
    "Janeiro",
    "Fevereiro",
    "Março",
    "Abril",
    "Maio",
    "Junho",
    "Julho",
    "Agosto",
    "Setembro",
    "Outubro",
    "Novembro",
    "Dezembro",
  ];
  const linhasFontes = (fontes) =>
    catalogo()
      .filter((f) => fontes[f] && (f !== "hforte" || souDono()))
      .map(
        (f) =>
          `<div class="linha"><span>${esc(FONTES[f].nome)}</span><span class="valor-pos">${fmt(fontes[f])}</span></div>`,
      )
      .join("");
  if (cal.nivel === "ano" && cal.ano) {
    const a = cal.ano,
      r = resumoAno(a);
    const qtdAno = boloQtdEntre(a + "-01-01", a + "-12-31");
    const lvAno = boloLivre(r.fontes.bolo || 0, qtdAno);
    let meses = "";
    for (let m = 12; m >= 1; m--) {
      const mes = a + "-" + String(m).padStart(2, "0");
      const d = detalheMesDados(mes);
      if (!d.temDados && mes > mesDe(hojeISO())) continue;
      meses += `<button class="jornada" data-cal="mes:${mes}"><span class="data-jornada">${mesesNomes[m - 1]}${ic("chevron-right", 16)}</span><strong>${fmt(d.total)}</strong><small>${d.dias} dias trabalhados${d.km ? " · " + esc(d.km.toLocaleString("pt-BR")) + " km" : ""}${d.horas ? " · " + fmtHoras(d.horas) : ""}</small></button>`;
    }
    el.innerHTML = `
  <div class="grupo">
    <button class="btn sec peq" data-cal="voltar">‹ Todos os anos</button>
    <h2 style="margin-top:10px">${a}</h2>
    <div class="linha"><span>Ganhou no ano</span><span class="valor-pos"><b>${fmt(r.total)}</b></span></div>
    ${linhasFontes(r.fontes)}
    ${r.hist ? `<div class="linha"><span>Histórico importado (sem separação por fonte)</span><span class="valor-pos">${fmt(r.hist)}</span></div>` : ""}
    ${(r.extras || []).map((x) => `<div class="linha"><span>${esc(x.rotulo || "Período importado da folha antiga")}</span><span class="valor-pos">${fmt(x.total || 0)}</span></div>`).join("")}
    <div class="linha"><span>Dias trabalhados</span><b>${r.dias}</b></div>
    <div class="linha"><span>Média por dia trabalhado</span><b>${r.dias ? fmt(r.total / r.dias) : "—"}</b></div>
    ${
      r.km
        ? `<div class="linha"><span>Km no ano</span><b>${r.km.toLocaleString("pt-BR")}</b></div>
`
        : ""
    }
    <div class="linha"><span>R$/km do ano<small>Km registrados no ano</small></span><b>${r.km > 0 ? fmt(r.total / r.km) : "—"}</b></div>
    ${r.horas ? `<div class="linha"><span>Horas trabalhadas</span><b>${fmtHoras(r.horas)}</b></div><div class="linha"><span>Média de horas por dia trabalhado</span><b>${r.dias ? fmtHoras(r2(r.horas / r.dias)) : "—"}</b></div><div class="linha"><span>Ganho por hora</span><b>${fmt(r.total / r.horas)}/h</b></div>` : ""}
    ${qtdAno ? `<div class="linha"><span>${esc(nomeProdutoTitulo())} vendidos no ano</span><b>${qtdAno} un.</b></div>` : ""}
    ${lvAno != null ? `<div class="linha"><span>Livre do ${esc(nomeProduto())} no ano</span><span class="valor-pos"><b>${fmt(lvAno)}</b></span></div>` : ""}
  </div>
  ${S.anos[a] ? `<div class="grupo">Referência anual importada · ${fmt(S.anos[a].total)}<p class="pequeno">Quando há meses detalhados, o total anual acima usa esses meses e períodos complementares.</p></div>` : ""}<div class="pequeno" style="margin:10px 2px 6px">Toque num mês para ver o detalhe dele:</div>
  <div class="grade-jornadas grade-ano">${meses}</div>`;
  } else if (cal.nivel === "mes" && cal.mes) {
    const mes = cal.mes,
      d = detalheMesDados(mes);
    const anoM = mes.slice(0, 4);
    const qtdMes = boloQtdEntre(mes + "-01", mes + "-31");
    const lvMes = boloLivre(d.fontes.bolo || 0, qtdMes);
    const temRegistros = Array.from(
      { length: diasNoMes(mes) },
      (_, i) => mes + "-" + pad(i + 1),
    ).some(
      (dia) => lancDia(dia).length || S.dias[dia]?.km || S.dias[dia]?.horas,
    );
    el.innerHTML = `
    <div class="capa-mes">
      <button class="ano-voltar" data-cal="voltar">${ic("chevron-left", 16)} ${anoM}</button>
      <h2>${nomeMes(mes)}</h2><small>${d.importado ? "Total importado" : "Ganhou no mês"}</small><strong>${fmt(d.total)}</strong>
      <div class="metricas-mes"><div>Dias trabalhados<b>${d.dias}</b></div>
      <div>Média por dia trabalhado<b>${d.dias ? fmt(d.total / d.dias) : "—"}</b></div></div>
    </div>
    <div class="dupla-mes">
     ${gradeMes(mes)}
     ${semanasDoMes(mes, d.importado, cal.semana)}
    </div>
    ${temRegistros ? "" : estadoInicial("calendar-days", "Sem registros diários", "Escolha uma data na grade para abrir a jornada.", "Escolher dia", "data-grade")}
    <section id="mes-resumo" class="grupo resumo-mes">
    <h2>${ic("gauge")} Resumo de ${nomeMes(mes)}</h2>
    ${linhasFontes(d.fontes)}
    ${d.original && !d.importado ? `<p class="pequeno">Total importado de referência · ${fmt(d.original.total)}. O total acima considera os lançamentos detalhados deste mês.</p>` : ""}
    ${d.importado ? `<div class="pequeno">Mês importado da sua folha antiga: total, km e dias guardados. A separação por fonte existe nos lançamentos feitos no app.</div>` : ""}
    <div class="campo"><label>Km do mês (contador do painel)</label><div style="display:flex;gap:8px"><input id="calKm" type="number" inputmode="numeric" min="0" step="1" value="${(S.kmMes || {})[mes] || ""}" placeholder="Ex.: 3500"><button class="btn" id="calKmSalvar">Salvar</button></div></div>
    <div class="campo"><label>Horas do mês (contador do painel)</label><div style="display:flex;gap:8px"><input id="calHoras" type="number" inputmode="decimal" min="0" step="0.5" value="${(S.horasMes || {})[mes] || ""}" placeholder="Ex.: 152"><button class="btn" id="calHorasSalvar">Salvar</button></div></div>
    ${d.km ? `<div class="linha"><span>R$/km do mês</span><b>R$ ${fmtKm(d.total / d.km)}</b></div>` : ""}
    ${d.horas ? `<div class="linha"><span>Horas trabalhadas</span><b>${fmtHoras(d.horas)}</b></div><div class="linha"><span>Média de horas por dia trabalhado</span><b>${d.dias ? fmtHoras(r2(d.horas / d.dias)) : "—"}</b></div><div class="linha"><span>Ganho por hora</span><b>${fmt(d.total / d.horas)}/h</b></div>` : ""}
    ${qtdMes ? `<div class="linha"><span>${esc(nomeProdutoTitulo())} vendidos</span><b>${qtdMes} un.</b></div>` : ""}
    ${lvMes != null ? `<div class="linha"><span>Livre do ${esc(nomeProduto())} no mês</span><span class="valor-pos"><b>${fmt(lvMes)}</b></span></div>` : ""}
  </section>`;
    ligarAtalhos(el);
    const bk = $("#calKmSalvar");
    if (bk)
      bk.onclick = () => {
        const v = parseFloat(($("#calKm").value || "0").replace(",", ".")) || 0;
        if (v > 0) S.kmMes[mes] = v;
        else S.kmMes[mes] = 0;
        guardar();
        toast("Km do mês guardado");
        render();
      };
    const bh = $("#calHorasSalvar");
    if (bh)
      bh.onclick = () => {
        const v =
          parseFloat(($("#calHoras").value || "0").replace(",", ".")) || 0;
        if (v > 0) S.horasMes[mes] = v;
        else S.horasMes[mes] = 0;
        guardar();
        toast("Horas do mês guardadas");
        render();
      };
  } else {
    const anos = anosComDados();
    el.innerHTML =
      `<div class="grupo"><h2>Calendário</h2><div class="pequeno">Toque num ano para ver quanto fez em cada fonte; dentro do ano, toque num mês; dentro do mês, escolha a semana ou toque num dia da grade.</div></div>` +
      anos
        .map((a) => {
          const r = resumoAno(a);
          return `<button class="grupo ano-cal" data-cal="ano:${a}"><span>${ic("calendar-days")} ${a} ${ic("chevron-right", 18)}</span><strong>${fmt(r.total)}</strong><small>${r.dias} dias trabalhados${r.km ? " · " + esc(r.km.toLocaleString("pt-BR")) + " km" : ""}${r.horas ? " · " + fmtHoras(r.horas) : ""}</small></button>`;
        })
        .join("");
  }
  $$("#tela-calendario [data-cal]").forEach(
    (b) =>
      (b.onclick = () => {
        const v = b.dataset.cal;
        if (v === "voltar") {
          if (UI.cal.nivel === "mes")
            UI.cal = { nivel: "ano", ano: UI.cal.ano, mes: null };
          else {
            UI.cal.nivel = "anos";
            UI.cal.ano = null;
          }
          render();
          window.scrollTo(0, 0);
          return;
        }
        const par = v.split(":"),
          tipo = par[0],
          val = par[1];
        if (tipo === "ano") UI.cal = { nivel: "ano", ano: val, mes: null };
        else if (tipo === "mes")
          UI.cal = { nivel: "mes", ano: val.slice(0, 4), mes: val };
        else if (tipo === "semana") {
          UI.cal.semana = UI.cal.semana === val ? null : val;
          render();
          const resumo = $("[data-cal='semana:" + val + "']");
          resumo.focus({ preventScroll: true });
          resumo.scrollIntoView({ block: UI.cal.semana ? "start" : "nearest" });
          return;
        } else if (tipo === "dia") {
          UI.dia = val;
          irPara("hoje");
          return;
        }
        render();
        window.scrollTo(0, 0);
      }),
  );
}

/* ================= tela METAS ================= */
function blocoRecorde(titulo, R) {
  if (!R) return "";
  const fontesRec = catalogo().map((f) => [
    f,
    `Diária · ${esc(FONTES[f].nome)}${f === "uber99" ? " (antes da separação)" : ""}`,
  ]);
  if (
    !fontesRec.some(([f]) => R.porFonte[f]) &&
    !R.diaria &&
    !R.semana &&
    !R.mes &&
    !R.perKm
  )
    return "";
  let h = `<h2 style="margin-top:14px">${titulo}</h2>`;
  for (const [f, nome] of fontesRec) {
    const r = R.porFonte[f];
    if (!r) continue;
    h += `<div class="linha"><span>${nome}${r.extra ? ' <span class="chip">inclui venda a aguardar Pix</span>' : ""}<br><span class="pequeno">${r.guardado ? esc(r.ref) : dataCurta(r.ref)}</span></span><span class="valor-pos">${fmt(r.valor)}</span></div>`;
  }
  if (R.diaria)
    h += `<div class="linha"><span>Diária total<br><span class="pequeno">${R.diaria.guardado ? esc(R.diaria.ref) : dataCurta(R.diaria.ref)}</span></span><span class="valor-pos">${fmt(R.diaria.valor)}</span></div>`;
  if (R.semana)
    h += `<div class="linha"><span>Semana<br><span class="pequeno">${R.semana.guardado ? esc(R.semana.ref) : "semana de " + dataCurta(R.semana.ref)}</span></span><span class="valor-pos">${fmt(R.semana.valor)}</span></div>`;
  if (R.mes)
    h += `<div class="linha"><span>Mês<br><span class="pequeno">${R.mes.guardado ? esc(R.mes.ref) : nomeMes(R.mes.ref)}</span></span><span class="valor-pos">${fmt(R.mes.valor)}</span></div>`;
  if (R.perKm)
    h += `<div class="linha"><span>R$/km do mês<br><span class="pequeno">${R.perKm.guardado ? esc(R.perKm.ref) : nomeMes(R.perKm.ref)}</span></span><span class="valor-pos">R$ ${fmtKm(R.perKm.valor)}</span></div>`;
  return h;
}
function renderMetas() {
  const hoje = hojeISO(),
    mes = mesDe(hoje);
  const ganho = detalheMesDados(mes).total;
  const diasTrab = detalheMesDados(mes).dias;
  const kmMesVal = detalheMesDados(mes).km;
  const rkMes = rsPorKm(ganho, kmMesVal);
  const horasMesVal = horasMesEfetivo(mes);
  const fontesMes = totalMesFonte(mes);
  const rec = recordesAtuais();
  const anosRec = Object.keys(rec.porAno).sort().reverse();
  const meta = S.settings.metaMes > 0 ? prazosMeta(hoje) : null;
  const planoMetas = planoDoMes(mes, hoje);
  $("#tela-metas").innerHTML = `
  <div class="grupo">
    <h2>${ic("target")} Seu plano <span class="acao"><button class="btn peq" id="editMeta">Editar meta</button></span></h2>
    ${
      S.settings.metaMes > 0
        ? `
      ${linhasMetas(meta)}
      <div class="linha"><span>Como conta os dias</span><b>${planoMetas.modo === "semana" ? "Folgas na semana" : "Dias no mês"}</b></div>
      <div class="linha"><span>Dias de trabalho neste mês</span><b>${planoMetas.dias}</b></div>
      <div class="linha"><span>Jornadas restantes na semana<small>Incluindo hoje, se houver cota</small></span><b>${meta.restantes}</b></div>
      <div class="linha"><span>Para diluir até o fim do mês<small>Por dia de calendário, incluindo hoje</small></span><b>${fmt(meta.espalhadoMes)}</b></div>`
        : estadoInicial(
            "target",
            "Quanto quer ganhar?",
            "Defina seu objetivo e os dias de trabalho para calcular a meta diária.",
            "Definir meta",
            `data-acionar="editMeta"`,
          )
    }
  </div>
  <div class="grupo">
    <h2>${ic("chart-column")} Resumo do mês</h2>
    <div class="linha"><span>Ganhou no mês</span><span class="valor-pos">${fmt(ganho)}</span></div>
    ${
      catalogo().filter((f) => fontesMes[f] && (f !== "hforte" || souDono()))
        .length
        ? `<div class="pequeno" style="margin-top:8px">De onde veio no mês</div>` +
          catalogo()
            .filter((f) => fontesMes[f] && (f !== "hforte" || souDono()))
            .map(
              (f) =>
                `<div class="linha"><span>${esc(FONTES[f].nome)}${f === "bolo" ? sufixoBolo(mes + "-01", mes + "-31", fontesMes[f]) : ""}</span><span class="valor-pos">${fmt(fontesMes[f])}</span></div>`,
            )
            .join("")
        : ""
    }
    <div class="linha"><span>Dias trabalhados</span><b>${diasTrab}</b></div>
    <p class="pequeno">O dia conta quando a soma dos ganhos confirmados passa de R$ 100,00, antes de gastos e ajustes. Todos os ganhos entram no total.</p>
    <div class="linha"><span>Média por dia trabalhado</span><b>${diasTrab ? fmt(ganho / diasTrab) : "—"}</b></div>
    <div class="campo"><label>Km do mês (contador do painel do carro)</label>
      <div style="display:flex;gap:8px"><input id="kmMesInput" type="number" inputmode="numeric" min="0" step="1" value="${kmMesVal || ""}" placeholder="Ex.: 3500">
      <button class="btn" id="kmMesSalvar">Salvar</button></div></div>
    <div class="linha"><span>R$/km do mês</span><b>${rkMes == null ? "— aguardando o km do mês" : "R$ " + fmtKm(rkMes)}</b></div>
    <div class="pequeno">O R$/km do mês usa <b>só</b> o km total do contador — nunca a soma dos dias.</div>
    <div class="campo"><label>Horas do mês (contador do painel do carro)</label>
      <div style="display:flex;gap:8px"><input id="horasMesInput" type="number" inputmode="decimal" min="0" step="0.5" value="${(S.horasMes || {})[mes] || ""}" placeholder="Ex.: 152">
      <button class="btn" id="horasMesSalvar">Salvar</button></div></div>
    ${
      horasMesVal > 0
        ? `<div class="linha"><span>Horas trabalhadas no mês</span><b>${fmtHoras(horasMesVal)}</b></div>
    <div class="linha"><span>Ganho por hora no mês</span><b>${fmt(ganho / horasMesVal)}/h</b></div>
    <div class="linha"><span>Média de horas por dia trabalhado</span><b>${diasTrab ? fmtHoras(r2(horasMesVal / diasTrab)) : "—"}</b></div>`
        : ""
    }
    <div class="pequeno">Não precisa anotar as horas de cada dia: no fim do mês, ponha aqui o total de horas do contador e o app tira as médias.</div>
  </div>
  <div class="grupo">
    <h2>${ic("trophy")} Recordes</h2>
    ${blocoRecorde("Gerais", rec.geral) || estadoInicial("trophy", "Seu primeiro recorde", "O aplicativo acompanha seus melhores resultados desde o primeiro ganho.", "Lançar ganho", "data-mais")}
    ${anosRec.map((a) => `<details class="ano"><summary>Recordes de ${a}</summary>${blocoRecorde("", rec.porAno[a])}</details>`).join("")}
    <div class="pequeno" style="margin-top:8px">Os recordes atualizam-se <b>sozinhos</b>, cada categoria por si: um dia pode bater só o recorde do produto e ele sobe sem mexer nos outros. Os recordes antigos guardados nunca se apagam — só são batidos.</div>
    ${S.recordesBase.length ? `<div style="margin-top:8px"><button class="btn peq sec" id="editRecordesBase">Ajustar recordes guardados</button></div>` : ""}
  </div>`;
  $("#editMeta").onclick = () => {
    const mesAtual = mesDe(hojeISO());
    let modo = S.settings.modoPlano === "semana" ? "semana" : "mes";
    let folgas = new Set(
      Array.isArray(S.settings.folgasSemana) ? S.settings.folgasSemana : [],
    );
    let extraOn = !!S.settings.testeExtraFolga;
    const efetivoMes =
      (S.settings.diasPorMes && S.settings.diasPorMes[mesAtual]) ||
      S.settings.diasPlanejados ||
      24;
    const ordem = [
      [1, "Seg"],
      [2, "Ter"],
      [3, "Qua"],
      [4, "Qui"],
      [5, "Sex"],
      [6, "Sáb"],
      [0, "Dom"],
    ];
    abrirModal(`<h3>Meta do mês</h3>
      <div class="campo"><label>Quanto quer ganhar no mês (R$)</label><input id="mMeta" type="number" inputmode="decimal" step="0.01" value="${S.settings.metaMes || ""}"></div>
      <div class="campo"><label>Como quer contar os dias de trabalho?</label>
        <div style="display:flex;gap:8px">
          <button type="button" class="btn peq" id="planoBtnSemana" style="flex:1">Folgas na semana</button>
          <button type="button" class="btn peq" id="planoBtnMes" style="flex:1">Dias no mês</button>
        </div></div>
      <div id="planoSecSemana">
        <div class="campo"><label>Toque nos dias da semana em que você <b>folga</b></label>
          <div id="folgaChips" style="display:flex;gap:6px;flex-wrap:wrap"></div></div>
        <p class="pequeno" id="folgaResumo"></p>
      </div>
      <div id="planoSecMes">
        <div class="campo"><label>Dias de trabalho neste mês</label><input id="mDiasMes" type="number" inputmode="numeric" min="1" max="31" value="${efetivoMes}"></div>
        <div class="campo"><label>Número geral (vale para os meses sem número próprio)</label><input id="mDiasGeral" type="number" inputmode="numeric" min="1" max="31" value="${S.settings.diasPlanejados}"></div>
      </div>
      <p class="pequeno">A diária e a meta da semana são calculadas sozinhas.</p>
      <div style="margin-top:14px;border-top:1px solid rgba(127,127,127,.35);padding-top:10px">
        <div class="campo"><label>Teste: extra de folga (a hora extra da semana)</label>
          <button type="button" class="btn peq" id="extraBtn"></button></div>
        <div class="campo"><label>Folgas por semana no plano por mês (mesmo com o teste desligado)</label><input id="mFolgasSemana" type="number" inputmode="numeric" min="0" max="6" value="${S.settings.folgasPorSemana == null ? 2 : S.settings.folgasPorSemana}"></div>
        <p class="pequeno">Com o teste ligado: no fim da semana, os dias que você trabalhou <b>além do plano</b> — os de <b>menor ganho</b> — viram extra e <b>não contam na meta da semana</b>. No dia e no mês, tudo continua igual. Desligar volta tudo ao que era.</p>
      </div>
      <div class="modal-botoes"><button class="btn sec" id="mCanc">Voltar</button><button class="btn" id="mSalvar">Salvar</button></div>`);
    const pintar = () => {
      $("#planoBtnSemana").className =
        "btn peq" + (modo === "semana" ? "" : " sec");
      $("#planoBtnMes").className = "btn peq" + (modo === "mes" ? "" : " sec");
      $("#planoSecSemana").style.display = modo === "semana" ? "" : "none";
      $("#planoSecMes").style.display = modo === "mes" ? "" : "none";
      $("#folgaChips").innerHTML = ordem
        .map(
          ([wd, nome]) =>
            `<button type="button" class="btn peq${folgas.has(wd) ? "" : " sec"}" data-wd="${wd}" style="flex:1;min-width:40px">${nome}</button>`,
        )
        .join("");
      $$("#folgaChips button").forEach(
        (b) =>
          (b.onclick = () => {
            const wd = Number(b.dataset.wd);
            if (folgas.has(wd)) folgas.delete(wd);
            else folgas.add(wd);
            pintar();
          }),
      );
      const diasTrab = contarDiasPlano(mesAtual, [...folgas], null);
      $("#folgaResumo").textContent =
        `Folgas por semana: ${folgas.size}. Este mês tem ${diasTrab} dias de trabalho. O que conta é o NÚMERO de folgas na semana: se você trabalhar num dia marcado, a folga passa para outro dia e a conta continua a mesma.`;
      const eb = $("#extraBtn");
      eb.textContent = extraOn
        ? "Teste ligado — toca para desligar"
        : "Teste desligado — toca para ligar";
      eb.className = "btn peq" + (extraOn ? "" : " sec");
    };
    $("#extraBtn").onclick = () => {
      extraOn = !extraOn;
      pintar();
    };
    $("#planoBtnSemana").onclick = () => {
      modo = "semana";
      pintar();
    };
    $("#planoBtnMes").onclick = () => {
      modo = "mes";
      pintar();
    };
    pintar();
    $("#mCanc").onclick = fecharModal;
    $("#mSalvar").onclick = () => {
      if (modo === "semana" && folgas.size === 7)
        return toast("Escolha pelo menos um dia de trabalho");
      S.settings.metaMes = r2(
        parseFloat(($("#mMeta").value || "0").replace(",", ".")) || 0,
      );
      S.settings.modoPlano = modo;
      if (modo === "semana") {
        S.settings.folgasSemana = [...folgas].sort();
      } else {
        const geral = Math.min(
          31,
          Math.max(1, parseInt($("#mDiasGeral").value) || 24),
        );
        const doMes = Math.min(
          31,
          Math.max(1, parseInt($("#mDiasMes").value) || geral),
        );
        S.settings.diasPlanejados = geral;
        if (!S.settings.diasPorMes) S.settings.diasPorMes = {};
        if (doMes === geral) S.settings.diasPorMes[mesAtual] = 0;
        else S.settings.diasPorMes[mesAtual] = doMes;
      }
      S.settings.testeExtraFolga = extraOn;
      S.settings.folgasPorSemana = Math.min(
        6,
        Math.max(0, parseInt($("#mFolgasSemana").value) || 0),
      );
      guardar();
      fecharModal();
      toast("Meta guardada");
      render();
    };
  };
  $("#kmMesSalvar").onclick = () => {
    const v =
      parseFloat(($("#kmMesInput").value || "0").replace(",", ".")) || 0;
    if (v > 0) S.kmMes[mes] = v;
    else S.kmMes[mes] = 0;
    guardar();
    toast("Km do mês guardado");
    render();
  };
  $("#horasMesSalvar").onclick = () => {
    const v =
      parseFloat(($("#horasMesInput").value || "0").replace(",", ".")) || 0;
    if (v > 0) S.horasMes[mes] = v;
    else S.horasMes[mes] = 0;
    guardar();
    toast("Horas do mês guardadas");
    render();
  };
  const recordes = $("#tela-metas").lastElementChild;
  $("#tela-recordes").replaceChildren(recordes);
  $("#tela-metas").insertAdjacentHTML(
    "beforeend",
    '<button class="btn sec" data-go="recordes">Ver recordes</button>',
  );
  const btnRB = $("#editRecordesBase");
  if (btnRB)
    btnRB.onclick = () => {
      const nomes = {
        diaria_uber: "Diária Uber/99 (antes da separação)",
        diaria_bolo: `Diária de ${esc(nomeProduto())}`,
        diaria_empresa: "Diária empresa",
        diaria_total: "Diária total",
        semana: "Semana",
        mes: "Mês",
        per_km: "R$/km",
      };
      abrirModal(`<h3>Recordes guardados</h3>
      <p class="pequeno">Estes valores vieram da sua planilha antiga. Eles são a base: os lançamentos podem batê-los, nunca apagá-los.</p>
      ${S.recordesBase
        .map((r, i) =>
          r.tipo === "diaria_empresa" && !souDono()
            ? ""
            : `<div class="linha"><span>${nomes[r.tipo] || esc(r.tipo)}${r.escopo !== "geral" ? " (" + esc(r.escopo) + ")" : ""}<br><span class="pequeno">${esc(r.rotulo)}</span></span>
        <input type="number" inputmode="decimal" step="0.01" data-rb="${i}" value="${r.valor}" style="width:120px;padding:9px;border:1.5px solid var(--linha);border-radius:8px"></div>`,
        )
        .join("")}
      <div class="modal-botoes"><button class="btn sec" id="mCanc">Voltar</button><button class="btn" id="mSalvar">Salvar</button></div>`);
      $("#mCanc").onclick = fecharModal;
      $("#mSalvar").onclick = () => {
        $$("#modal [data-rb]").forEach((inp) => {
          const v = parseFloat(inp.value.replace(",", "."));
          if (v > 0) S.recordesBase[+inp.dataset.rb].valor = r2(v);
        });
        guardar();
        fecharModal();
        toast("Recordes guardados");
        render();
      };
    };
}
/* ================= tela PERFIL ================= */
// Revisão 17 (item 35) · ícone do aplicativo instalado. A web não tem API
// para trocar o ícone da tela inicial: quem troca é o Chrome, ao abrir o
// aplicativo (no máximo uma vez por dia), com o aplicativo fechado, o
// telefone a carregar e no Wi-Fi, e às vezes com um aviso para o dono aceitar.
// O aplicativo faz o que é executável (baixar manifesto e ícone novos,
// conferir as condições, copiar o atalho que força a atualização) e conduz
// até à confirmação do próprio dono, que é o único que vê a tela inicial.
const ICONE_VERSAO = "f40r6"; // sufixo dos ficheiros; muda a cada logótipo novo
const chaveIcone = () => CHAVE + ".icone";
function estadoIcone() {
  try {
    const e = JSON.parse(localStorage.getItem(chaveIcone()) || "null");
    return e && typeof e === "object" ? e : {};
  } catch {
    return {};
  }
}
function gravarIcone(mudanca) {
  try {
    localStorage.setItem(
      chaveIcone(),
      JSON.stringify({ ...estadoIcone(), ...mudanca }),
    );
  } catch {}
}
const abertoPeloIcone = () =>
  matchMedia("(display-mode: standalone)").matches ||
  navigator.standalone === true;
function iconePendente() {
  const e = estadoIcone();
  return e.pedido === ICONE_VERSAO && e.confirmado !== ICONE_VERSAO;
}
function textoEstadoIcone() {
  const e = estadoIcone();
  if (e.confirmado === ICONE_VERSAO)
    return `Ícone novo confirmado por você em ${dataCurta(e.confirmadoEm)}. Nada mais a fazer.`;
  if (iconePendente())
    return `Atualização pedida em ${dataCurta(e.pedidoEm)}. Falta o Chrome trocar o ícone e você confirmar.`;
  return "O ícone do celular ainda é o antigo? Toque em Atualizar o ícone agora: o aplicativo faz a parte dele e conduz o resto, sem desinstalar nada.";
}
async function condicoesIcone() {
  let carregando = null,
    wifi = null;
  try {
    if (navigator.getBattery)
      carregando = (await navigator.getBattery()).charging;
  } catch {}
  const tipo = navigator.connection?.type;
  if (tipo) wifi = tipo === "wifi" || tipo === "ethernet";
  return { carregando, wifi, instalado: abertoPeloIcone() };
}
// Baixa de novo o manifesto e os ícones, sem cache, para dentro do cache do
// service worker: é por ele que o Chrome lê o manifesto ao conferir o ícone.
async function baixarIconeNovo() {
  const reg = await navigator.serviceWorker?.getRegistration();
  try {
    await reg?.update();
  } catch {}
  const resposta = await fetch("manifest.webmanifest", { cache: "reload" });
  if (!resposta.ok) throw Error("manifesto");
  const manifesto = await resposta.json();
  const urls = [
    "manifest.webmanifest",
    ...manifesto.icons.map((i) => i.src),
    "apple-touch-icon-" + ICONE_VERSAO + ".png",
  ];
  const prefixo = "financas-na-estrada:" + (reg?.scope || "");
  const nomes = reg
    ? (await caches.keys()).filter((k) => k.startsWith(prefixo))
    : [];
  for (const u of urls) {
    const r = await fetch(u, { cache: "reload" });
    if (!r.ok) throw Error(u);
    for (const n of nomes)
      await (
        await caches.open(n)
      ).put(new URL(u, location.href).href, r.clone());
  }
  return manifesto.icons.every((i) => i.src.includes(ICONE_VERSAO));
}
function linhaCondicao(ok, texto, dica) {
  const simbolo =
    ok === true ? "circle-check" : ok === false ? "x" : "circle-help";
  return `<div class="linha condicao-icone" data-ok="${ok}"><span>${ic(simbolo, 18)} ${texto}${ok === true ? "" : `<br><span class="pequeno">${dica}</span>`}</span></div>`;
}
async function atualizarIcone() {
  abrirModal(
    `<h3>Atualizar o ícone</h3><p class="pequeno" role="status">A baixar o ícone novo…</p>`,
  );
  let baixado = false;
  try {
    baixado = await baixarIconeNovo();
  } catch {}
  const c = await condicoesIcone();
  if (baixado) gravarIcone({ pedido: ICONE_VERSAO, pedidoEm: hojeISO() });
  abrirModal(`<h3>Atualizar o ícone</h3>
    <div class="flex"><img src="icon-192-${ICONE_VERSAO}.png" width="56" height="56" alt="Ícone atual" class="logo"><p class="pequeno">Este é o ícone atual do aplicativo. Quem troca o ícone da tela inicial é o Chrome; o aplicativo fez a parte dele e confere as condições:</p></div>
    ${linhaCondicao(baixado, "Ícone novo baixado para este aparelho", "Sem internet agora. Tente de novo com internet.")}
    ${linhaCondicao(c.instalado, "Aberto pelo ícone da tela inicial", "Abra o aplicativo pelo ícone da tela inicial e toque de novo aqui.")}
    ${linhaCondicao(c.carregando, "Telefone a carregar", c.carregando === null ? "Este navegador não informa; ligue o carregador." : "Ligue o carregador: o Chrome só troca o ícone com o telefone a carregar.")}
    ${linhaCondicao(c.wifi, "Ligado ao Wi-Fi", c.wifi === null ? "Este navegador não informa; ligue o Wi-Fi." : "Ligue o Wi-Fi: o Chrome só troca o ícone no Wi-Fi.")}
    <p class="pequeno">Depois, feche o aplicativo e abra-o de novo pelo ícone. O Chrome confere o ícone no máximo uma vez por dia; se aparecer um aviso para aceitar o ícone novo, toque em Atualizar.</p>
    <p class="pequeno"><b>Para forçar agora:</b> copie o endereço abaixo, cole no Chrome, procure Finanças na Estrada, toque em Update e abra o aplicativo de novo.</p>
    <div class="modal-botoes"><button class="btn sec" id="copiarWebapks">Copiar about://webapks</button><button class="btn" id="fecharIcone">Pronto</button></div>`);
  $("#copiarWebapks").onclick = async () => {
    try {
      await navigator.clipboard.writeText("about://webapks");
      toast("Endereço copiado. Cole na barra do Chrome.");
    } catch {
      toast("Escreva about://webapks na barra do Chrome.");
    }
  };
  $("#fecharIcone").onclick = () => {
    fecharModal();
    if (UI.secao === "perfil") render();
  };
}
function confirmarIcone(sim) {
  if (sim)
    gravarIcone({
      pedido: ICONE_VERSAO,
      confirmado: ICONE_VERSAO,
      confirmadoEm: hojeISO(),
    });
  else gravarIcone({ perguntadoEm: hojeISO() });
  fecharModal();
  toast(
    sim
      ? "O seu ícone já é o novo."
      : "Combinado. O aplicativo pergunta de novo amanhã.",
  );
  if (UI.secao === "perfil") render();
}
// Ao abrir pelo ícone, com um pedido em aberto, pergunta uma vez por dia.
function perguntarIcone() {
  const e = estadoIcone();
  if (!abertoPeloIcone() || !iconePendente() || e.perguntadoEm === hojeISO())
    return;
  abrirModal(`<h3>O ícone já mudou?</h3>
    <div class="flex"><img src="icon-192-${ICONE_VERSAO}.png" width="56" height="56" alt="Ícone novo" class="logo"><p>O ícone na tela inicial do seu telefone já é este?</p></div>
    <div class="modal-botoes"><button class="btn sec" id="iconeAindaNao">Ainda não</button><button class="btn" id="iconeSim">Sim, é o novo</button></div>`);
  $("#iconeSim").onclick = () => confirmarIcone(true);
  $("#iconeAindaNao").onclick = () => confirmarIcone(false);
}
function guiaPerfil(tipo, passo = 0) {
  const banco = tipo === "banco";
  const etapas = banco
    ? [
        [
          "Abra o serviço de conexão",
          "Entre na sua conta pelo endereço oficial. Escolha a opção de conectar uma instituição. No modo de teste, use este guia só para conhecer o processo.",
        ],
        [
          "Escolha seu banco",
          "Procure o nome do seu banco e confira se é a instituição certa. Veja quais contas, cartões e investimentos estão incluídos.",
        ],
        [
          "Autorize a consulta",
          "Confira quais dados serão compartilhados e por quanto tempo. Siga as instruções do banco. No Open Finance, conclua a autorização no canal oficial do banco.",
        ],
        [
          "Vincule a conexão",
          "A conexão precisa estar no projeto usado pela ponte. Peça ao responsável pelo aplicativo que associe o identificador da conexão à sua conta. Envie só o identificador pelo canal combinado, nunca senhas, códigos ou chaves secretas.",
        ],
        [
          "Confira no aplicativo",
          "A ponte consulta os dados a cada 4 horas. Veja os saldos em Contas e revise cada movimento no Extrato antes de confirmar. Se faltar uma conta, confira a autorização no banco ou no serviço de conexão. Você pode revogar o acesso no banco.",
        ],
      ]
    : [
        [
          "Toque em Atualizar o ícone agora",
          "Com internet, abra o aplicativo pelo ícone da tela inicial e toque em Atualizar o ícone agora, aqui no Perfil. O aplicativo baixa o ícone novo e confere se o telefone está a carregar e no Wi-Fi, que são as condições do Chrome.",
        ],
        [
          "Deixe o Chrome trocar",
          "Feche o aplicativo (tire-o dos recentes), deixe o telefone a carregar e no Wi-Fi e abra-o de novo pelo ícone. O Chrome confere o ícone no máximo uma vez por dia, ao abrir. Se ele mostrar um aviso para aceitar o ícone novo, toque em Atualizar.",
        ],
        [
          "Para forçar agora",
          "Toque em Copiar about://webapks. No Chrome, cole na barra de endereço, procure Finanças na Estrada e toque em Update. Depois feche este aplicativo e abra-o de novo pelo ícone. Não é preciso desinstalar nada.",
        ],
        [
          "Confirme",
          "Ao abrir pelo ícone, o aplicativo pergunta se o ícone da tela inicial já é o novo. Toque em Sim quando for, ou em Já vejo o ícone novo, aqui no Perfil. Os seus dados não são tocados em nenhum passo.",
        ],
      ];
  const [titulo, detalhe] = etapas[passo];
  abrirModal(`<h3>${banco ? "Conectar banco" : "Renovar o ícone"}</h3>
   <div class="passo-guia"><span class="pequeno">Passo ${passo + 1} de ${etapas.length}</span>
   <div class="barra"><i style="width:${(100 * (passo + 1)) / etapas.length}%"></i></div>
   <h4>${titulo}</h4><p>${detalhe}</p>
   ${banco && !passo && !DEMO ? '<a href="https://meu.pluggy.ai/" target="_blank" rel="noopener noreferrer">Abrir o serviço de conexão</a>' : ""}
   </div><div class="modal-botoes">
    ${passo ? `<button class="btn sec" id="guiaVoltar">${ic("chevron-left", 16)} Anterior</button>` : ""}
    <button class="btn" id="guiaSeguir">${passo + 1 === etapas.length ? "Concluir" : "Próximo " + ic("chevron-right", 16)}</button></div>`);
  if (passo) $("#guiaVoltar").onclick = () => guiaPerfil(tipo, passo - 1);
  $("#guiaSeguir").onclick = () =>
    passo + 1 === etapas.length ? fecharModal() : guiaPerfil(tipo, passo + 1);
}
function renderPerfil() {
  $("#tela-perfil").innerHTML = `
  ${perfilFontes()}
  <details class="grupo" id="configProduto"><summary>Produto e custo unitário</summary>
    <div class="campo"><label>Nome do seu produto</label><input id="pProdutoNome" type="text" maxlength="30" value="${esc(S.settings.produtoNome || "bolo de pote")}" placeholder="Ex.: bolo de pote, brigadeiro"></div>
    <div class="campo"><label>Preço base do produto (R$)</label><input id="pPrecoBolo" type="number" inputmode="decimal" step="0.01" value="${S.settings.precoBolo}"></div>
    <div class="campo"><label>Custo de cada produto (R$) — para o app calcular o livre (bruto − custo)</label><input id="pCustoBolo" type="number" inputmode="decimal" step="0.01" value="${S.settings.custoBolo || ""}" placeholder="Ex.: 4,00"></div>
    <div class="campo"><label>Banco do produto (o Pix do produto cai neste banco)</label><input id="pBancoBolo" type="text" maxlength="40" value="${esc(S.settings.bancoBolo)}" placeholder="Ex.: Inter"></div>
    <label class="pequeno" style="display:flex;gap:8px;align-items:center;margin:6px 0 10px"><input id="pProdutoAtivo" type="checkbox" ${S.settings.produtoAtivo ? "checked" : ""} style="width:20px;height:20px"> Vendo um produto (mostra o botão de venda no +)</label>
    <button class="btn" id="pSalvarCfg">Salvar configurações</button></details>
  <div class="grupo">
    <h2>${ic("landmark")} Conectar banco</h2>
    <p class="pequeno">A ligação com o banco permite consultar os dados que você autorizar. Esta ponte não movimenta dinheiro. Nunca informe a senha do banco aqui nem compartilhe códigos de segurança.</p>
    <button class="btn" id="verTutorial">Ver tutorial ${ic("chevron-right", 17)}</button>
    <details ${DEMO ? "hidden" : ""}><summary>Conexões bancárias · chaves locais</summary>
    <p class="pequeno">Identificador da sua conta no <b>serviço de conexão</b>, guardado <b>só neste aparelho</b>, para consulta. A ponte automática usa as credenciais configuradas no servidor; por segurança, o aplicativo não guarda nenhuma chave secreta.</p>
    <div class="campo"><label>Client ID</label><input id="pPluggyId" type="text" value="${esc(chavesLocais().pluggyId)}" placeholder="00000000-0000-0000-0000-000000000000" autocomplete="off"></div>
    <button class="btn" id="pSalvarPluggy">Salvar chaves</button></details></div>
  <div class="grupo" id="grupoIcone">
    <h2><img src="icon-192-${ICONE_VERSAO}.png" width="40" height="40" alt="F com estrada" class="logo"> Ícone do aplicativo</h2>
    <p class="pequeno" id="estadoIcone">${textoEstadoIcone()}</p>
    <div class="flex" style="flex-wrap:wrap">
      <button class="btn" id="atualizarIcone">Atualizar o ícone agora</button>
      ${iconePendente() ? `<button class="btn sec" id="confirmarIcone">Já vejo o ícone novo</button>` : ""}
      <button class="btn sec" id="renovarIcone">Ver o passo a passo ${ic("chevron-right", 17)}</button>
    </div>
  </div>
  ${
    FASE2 && sessao
      ? `<div class="grupo">
    <h2>Sua conta</h2>
    <p class="pequeno">Entrou como <b>${esc(sessao.user.email || "")}</b>. Os seus dados ficam guardados na nuvem, na sua conta — entram em qualquer aparelho onde você entrar com o seu ${sessao.user.app_metadata?.provider === "apple" ? "Apple ID" : "Google"}.</p>
    <p class="pequeno" id="estadoNuvem">${ultimaSyncOk ? `Nuvem ligada · dados sincronizados às ${ultimaSyncOk.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}.` : "Nuvem ainda não confirmou os dados nesta abertura — veja o aviso no topo da tela Hoje."}</p>
    <button class="btn sec" id="pSair">Sair da conta</button>
  </div>
  <div class="grupo">
    <h2>Notificações</h2>
    <p class="pequeno">Aviso no celular quando um cartão ou compromisso estiver a 0–5 dias do vencimento.${souDono() ? " A ponte também avisa quando identifica um crédito da H.Forte na descrição, a cada 4 horas." : ""}</p>
    <p class="pequeno" id="pushEstado">A verificar o estado neste aparelho…</p>
    <button class="btn" id="pAtivarPush">Ativar notificações</button>
  </div>`
      : ""
  }
  <div class="grupo">
    <h2>Seus dados</h2>
    <p class="pequeno">${FASE2 ? "Os dados vivem <b>na sua conta</b> (nuvem) e uma cópia fica neste aparelho. O backup em arquivo continua disponível, por segurança." : "Os dados vivem <b>neste aparelho</b>, dentro do navegador. Faça backup de vez em quando e guarde o arquivo num lugar seguro."}</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <button class="btn" id="pImportar">Importar meus dados</button>
      <button class="btn sec" id="pExportar">Exportar backup</button>
    </div>
    <p class="pequeno" style="margin-top:10px">Importar aceita a exportação do seu app atual e os backups deste app. <b>Atenção:</b> importar substitui os dados que estão neste aparelho.</p>
    <div style="margin-top:14px"><button class="btn perigo peq" id="pApagarTudo">Apagar todos os dados deste aparelho</button></div>
  </div>
  <div class="grupo">
    <h2>Sobre</h2>
    <p class="pequeno">Finanças na Estrada · Versão ${BUILD_APP} · revisão ${REVISAO_APP}. A jornada muda às 04h. As médias monetárias são exibidas em centavos.
</p>
  </div>`;
  ligarPerfil();
  previaBanco($("#pBancoBolo"));
  $("#verTutorial").onclick = () => guiaPerfil("banco");
  $("#renovarIcone").onclick = () => guiaPerfil("icone");
  $("#atualizarIcone").onclick = atualizarIcone;
  if ($("#confirmarIcone"))
    $("#confirmarIcone").onclick = () => confirmarIcone(true);
  $("#pSalvarCfg").onclick = () => {
    if (!(+$("#pPrecoBolo").value > 0))
      return toast("Informe um preço maior que zero.");
    S.settings.precoBolo = r2(
      parseFloat(($("#pPrecoBolo").value || "10").replace(",", ".")) || 10,
    );
    S.settings.custoBolo = Math.max(
      0,
      r2(parseFloat(($("#pCustoBolo").value || "0").replace(",", ".")) || 0),
    );
    S.settings.bancoBolo = $("#pBancoBolo").value.trim();
    S.settings.produtoNome = $("#pProdutoNome").value.trim() || "bolo de pote";
    if (
      !$("#pProdutoAtivo").checked &&
      !fontesVisiveis().some((f) => f !== "bolo")
    )
      return toast("Mantenha uma fonte ativa.");
    ativarFonte("bolo", $("#pProdutoAtivo").checked);
    guardar();
    toast("Configurações guardadas");
    render();
  };
  if ($("#pSair"))
    $("#pSair").onclick = () =>
      confirmar(
        "Sair da conta?",
        "Você volta a entrar com o Google quando quiser. Os dados ficam guardados na sua conta.",
        "Sair",
        sairDaConta,
      );
  if ($("#pAtivarPush")) $("#pAtivarPush").onclick = ativarPush;
  atualizarCardPush();
  $("#pSalvarPluggy").onclick = () => {
    localStorage.setItem(
      CHAVE + ".pluggy",
      JSON.stringify({ pluggyId: $("#pPluggyId").value.trim() }),
    );
    vezesGuardado++;
    toast("Identificador salvo neste aparelho");
  };
  $("#pExportar").onclick = exportarBackup;
  $("#pImportar").onclick = () => $("#inputImport").click();
  $("#pApagarTudo").onclick = () =>
    confirmar(
      "Apagar TODOS os dados?",
      "Lançamentos, contas, metas e recordes deste aparelho serão apagados. Se tem backup guardado, pode importar depois.",
      "Apagar tudo",
      () => {
        limparAparelho();
      },
    );
}

/* ================= folha do + ================= */
function abrirFolha(html) {
  $("#folha").oninput = null;
  $("#folha").innerHTML = html;
  $("#folha").classList.add("aberto");
  $("#fundoFolha").classList.add("aberto");
  prepararDialogo($("#folha"));
}
function fecharFolha() {
  $("#folha").classList.remove("aberto");
  $("#folha").replaceChildren();
  $("#fundoFolha").classList.remove("aberto");
  registrarNavegacao();
}
function diaDaFolha() {
  return UI.secao === "hoje" ? UI.dia : hojeISO();
}

function pareceDuplicado(data, fonte, valor) {
  return S.lancamentos.some(
    (l) =>
      l.data === data &&
      l.fonte === fonte &&
      Math.abs(l.valor - valor) < 0.009 &&
      l.estado === "confirmado",
  );
}
function guardarLancamento(novo, forcar, venda) {
  if (!forcar && pareceDuplicado(novo.data, novo.fonte, novo.valor)) {
    fecharFolha();
    confirmar(
      "Lançamento parecido",
      `Já existe um lançamento de ${fmt(novo.valor)} (${(FONTES[novo.fonte] || {}).nome || novo.fonte}) neste dia. Lançar mesmo assim?`,
      "Lançar mesmo assim",
      () => {
        guardarLancamento(novo, true, venda);
      },
    );
    return;
  }
  if (venda) S.vendasBolo.push(venda);
  S.lancamentos.push(novo);
  guardar();
  toast("Lançado " + fmt(novo.valor));
  fecharFolha();
  render();
}
function folhaValor(fonte) {
  const f = FONTES[fonte];
  const ehGasto = fonte === "gasto" || fonte === "ajuste";
  abrirFolha(`<h3>${esc(f.nome)}</h3>
    <div class="valores-rapidos" id="chipsValor">
      ${[1, 5, 10, 50, 100, 200].map((v) => `<button type="button" data-v="${v}">R$ ${v}</button>`).join("")}
    </div>
    <div class="campo"><label>${fonte === "gasto" ? "Valor do gasto" : "Valor a adicionar"} (R$)</label><input id="vCustom" type="number" inputmode="decimal" enterkeyhint="done" min="0" step="0.01" placeholder="0,00"></div>
    ${ehGasto ? "" : `<div class="campo"><label>Como recebeu</label><div class="seg" id="vForma"><button type="button" data-forma="pix" class="sel">Pix</button><button type="button" data-forma="dinheiro">Dinheiro</button></div></div>`}
    ${
      fonte === "ajuste"
        ? `<div class="campo"><label>Tirar de onde?</label><select id="vDeFonte"><option value="">Não importa a fonte (baixa só o total do dia)</option>${fontesNovas()
            .map((x) => `<option value="${x}">${esc(FONTES[x].nome)}</option>`)
            .join(
              "",
            )}</select><div class="pequeno">Escolhendo a fonte, a baixa aparece também na "Diária" e nos recordes dela.</div></div>`
        : ""
    }
    <div class="campo"><label>Dia</label><input id="vData" type="date" value="${diaDaFolha()}"></div>
    <div class="campo"><label>Nota (opcional)</label><input id="vNota" type="text" maxlength="200" placeholder=""></div>
    <div class="modal-botoes"><button class="btn sec" id="fVolta">Voltar</button><button class="btn" id="fConf">Confirmar</button></div>`);
  let forma = "pix";
  $$("#chipsValor button").forEach(
    (b) =>
      (b.onclick = () => {
        const atual =
          parseFloat(($("#vCustom").value || "").replace(",", ".")) || 0;
        $("#vCustom").value = r2(atual + +b.dataset.v).toFixed(2);
      }),
  );
  $$("#vForma button").forEach(
    (b) =>
      (b.onclick = () => {
        forma = b.dataset.forma;
        $$("#vForma button").forEach((x) => x.classList.toggle("sel", x === b));
      }),
  );
  $("#fVolta").onclick = folhaFontes;
  $("#fConf").onclick = () => {
    const valor = r2(
      parseFloat(($("#vCustom").value || "").replace(",", ".")) || 0,
    );
    if (!(valor > 0)) {
      toast("Escolha ou escreva um valor");
      return;
    }
    const data = $("#vData").value || hojeISO();
    const nota = $("#vNota").value.trim().slice(0, 200);
    const novo = {
      id: uid(),
      data,
      hora: data === hojeISO() ? agoraHora() : "",
      fonte,
      valor,
      nota:
        nota ||
        (ehGasto
          ? ""
          : forma === "pix"
            ? "Recebido por Pix"
            : "Recebido em dinheiro"),
      estado: "confirmado",
    };
    if (fonte === "ajuste") {
      const df = $("#vDeFonte") ? $("#vDeFonte").value : "";
      if (df) novo.deFonte = df;
    }
    guardarLancamento(novo, false);
  };
}
function horaDaOperacao(data) {
  return data === hojeISO() ? agoraHora() : "12:00";
}
function preencherHora(prefixo) {
  const data = $("#" + prefixo + "Data"),
    hora = $("#" + prefixo + "Hora");
  let editada = false;
  hora.oninput = () => {
    editada = !!hora.value;
  };
  data.onchange = () => {
    if (!editada) hora.value = horaDaOperacao(data.value);
  };
}
function folhaBolo() {
  const base = S.settings.precoBolo || 10;
  abrirFolha(`<h3>Vendi um ${esc(nomeProduto())}</h3>
    <div class="campo"><label>Quantidade</label>
      <div class="qtd-ctl"><button type="button" id="bMenos">−</button><b id="bQtd">1</b><button type="button" id="bMais">+</button></div></div>
    <div class="campo"><label>Acréscimo por unidade (vender acima de ${fmt(base)})</label>
      <div class="valores-rapidos" id="bAcr" style="grid-template-columns:repeat(4,1fr)">
        ${[0, 2, 5, 10].map((v) => `<button type="button" data-a="${v}" class="${v === 0 ? "sel" : ""}">+ R$ ${v}</button>`).join("")}
      </div></div>
    <p class="medio" id="bTotal"></p>
    <div class="campo"><label>Como pagou</label><div class="seg" id="bForma"><button type="button" data-forma="pix" class="sel">Pix (vai cair)</button><button type="button" data-forma="dinheiro">Dinheiro (já recebi)</button></div></div>
    <div class="campo"><label>Dia</label><input id="bData" type="date" value="${diaDaFolha()}"></div><div class="campo"><label>Hora da operação</label><input id="bHora" type="time" value="${horaDaOperacao(diaDaFolha())}"></div>
    <div class="modal-botoes"><button class="btn sec" id="fVolta">Voltar</button><button class="btn" id="fConf">Confirmar venda</button></div>`);
  preencherHora("b");
  let qtd = 1,
    acr = 0,
    forma = "pix";
  const atualiza = () => {
    $("#bQtd").textContent = qtd;
    $("#bTotal").textContent =
      `Total: ${fmt(totalBolo(qtd, base, acr))} (cada um sai a ${fmt(base + acr)})`;
  };
  $("#bMenos").onclick = () => {
    qtd = Math.max(1, qtd - 1);
    atualiza();
  };
  $("#bMais").onclick = () => {
    qtd = Math.min(50, qtd + 1);
    atualiza();
  };
  $$("#bAcr button").forEach(
    (b) =>
      (b.onclick = () => {
        acr = +b.dataset.a;
        $$("#bAcr button").forEach((x) => x.classList.toggle("sel", x === b));
        atualiza();
      }),
  );
  $$("#bForma button").forEach(
    (b) =>
      (b.onclick = () => {
        forma = b.dataset.forma;
        $$("#bForma button").forEach((x) => x.classList.toggle("sel", x === b));
      }),
  );
  atualiza();
  $("#fVolta").onclick = folhaFontes;
  $("#fConf").onclick = () => {
    const data = $("#bData").value || hojeISO();
    const hora = $("#bHora").value || horaDaOperacao(data);
    const valor = totalBolo(qtd, base, acr);
    const venda = {
      id: uid(),
      data,
      hora,
      qtd,
      acrescimo: acr,
      valor,
      pagamento: forma,
      estado: forma === "dinheiro" ? "confirmada" : "aguardando",
    };
    if (forma === "dinheiro") {
      guardarLancamento(
        {
          id: uid(),
          data,
          hora,
          fonte: "bolo",
          valor,
          nota: `${nomeProdutoTitulo()} — ${qtd} un. (dinheiro)`,
          estado: "confirmado",
          vendaId: venda.id,
        },
        false,
        venda,
      );
    } else {
      S.vendasBolo.push(venda);
      fecharFolha();
      if (!tentarCasamento(venda)) {
        guardar();
        toast(
          `Venda anotada ${fmt(valor)} — entra na diária quando o Pix cair.`,
        );
      }
      render();
    }
  };
}
function folhaPix() {
  abrirFolha(`<h3>Pix recebido</h3>
    <p class="pequeno">O Pix fica guardado em <b>A confirmar</b> (Lançamentos) para você dizer de onde veio — ou dividir entre fontes. Ele só entra na diária depois de classificado.</p>
    <div class="campo"><label>Valor (R$)</label><input id="pValor" type="number" inputmode="decimal" enterkeyhint="done" min="0" step="0.01" placeholder="0,00"></div>
    <div class="campo"><label>Quem mandou / nota</label><input id="pNota" type="text" maxlength="200" placeholder="Ex.: nome de quem pagou"></div>
    <div class="campo"><label>Dia</label><input id="pData" type="date" value="${diaDaFolha()}"></div><div class="campo"><label>Hora da operação</label><input id="pHora" type="time" value="${horaDaOperacao(diaDaFolha())}"></div>
    <div class="modal-botoes"><button class="btn sec" id="fVolta">Voltar</button><button class="btn" id="fConf">Salvar Pix</button></div>`);
  preencherHora("p");
  $("#fVolta").onclick = folhaFontes;
  $("#fConf").onclick = () => {
    const valor = r2(
      parseFloat(($("#pValor").value || "").replace(",", ".")) || 0,
    );
    if (!(valor > 0)) {
      toast("Escreva o valor do Pix");
      return;
    }
    const data = $("#pData").value || hojeISO();

    const p = {
      id: uid(),
      data,
      hora: $("#pHora").value || horaDaOperacao(data),
      valor,
      restante: valor,
      nota: $("#pNota").value.trim().slice(0, 200),
    };
    S.pix.push(p);
    fecharFolha();
    tentarCasamentoParaPix(p);
    toast(
      p.restante
        ? "Pix pendente · " + fmt(p.restante)
        : "Pix conciliado com a venda",
    );
    render();
  };
}
/* ================= fechar o dia ================= */
function fecharDia() {
  const dia = diaDaFolha();
  const atual = S.dias[dia] || { km: "", horas: "" };
  abrirModal(`<h3>Fechar o dia — ${rotuloDia(dia)}</h3>
    <div class="campo"><label>Km rodados no dia</label><input id="dKm" type="number" inputmode="numeric" min="0" step="1" value="${atual.km}" placeholder="Ex.: 210"></div>
    <div class="campo"><label>Horas trabalhadas</label><input id="dHoras" type="number" inputmode="decimal" min="0" step="0.5" value="${atual.horas}" placeholder="Ex.: 9"></div>
    <p class="pequeno">Se um dia ficar sem km, não faz mal — o R$/km do mês usa o contador mensal do carro.</p>
    <div class="modal-botoes"><button class="btn sec" id="mCanc">Voltar</button><button class="btn" id="mSalvar">Fechar o dia</button></div>`);
  $("#mCanc").onclick = fecharModal;
  $("#mSalvar").onclick = () => {
    const km = parseFloat(($("#dKm").value || "").replace(",", ".")) || 0;
    const horas = parseFloat(($("#dHoras").value || "").replace(",", ".")) || 0;
    if (km > 0 || horas > 0) S.dias[dia] = { km, horas };
    else S.dias[dia] = { km: 0, horas: 0 };
    guardar();
    fecharModal();
    toast("Dia fechado. Bom descanso!");
    render();
  };
}
/* ================= fase 2: nuvem, login e notificações ================= */
const SUPABASE_URL = "https://jlnsyyvrnnqwafrsyyob.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpsbnN5eXZybm5xd2FmcnN5eW9iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4NTY5MDgsImV4cCI6MjExMTQzMjkwOH0.iLWXntD9Xx1J_TzUTwTwMvDhcbSITvYT9MguGafhdoE";
const VAPID_PUBLIC_KEY =
  "BKymQOjdxhvIIQwuHTa9zMJMMQ2d7clF7ZIl-9otTxnAriTFI4w1L-NXj2gx7i9jPyMddF2SrftrUt1bqw5u4rE";
const DONO_EMAIL = "arth.of.09@gmail.com";
const souDono = () =>
  !!(sessao && sessao.user && sessao.user.email === DONO_EMAIL);
/* A fonte Empresa (H. Forte) é só do dono (palavra dele, 30/11/2026: "a empresa
   é só para mim") — os outros utilizadores não a veem em lado nenhum. */

let sb = null,
  sessao = null,
  nuvemPronta = false,
  timerUpload = null,
  ultimaSyncOk = null;

/* ===== vigia de versão (v6): o app confirma sozinho se há versão nova =====
   Lição de 29/11/2026: uma cópia aberta há horas no telefone ficou presa
   aos dados e ao código do dia anterior ("versão desatualizada" outra vez).
   A partir da v6, o app lê versao-app.json do servidor (sem cache) ao
   abrir e de 5 em 5 minutos; se houver versão nova, ele próprio se
   recarrega na versão nova. Ninguém precisa de limpar nada à mão. */
const BUILD_APP = 40,
  REVISAO_APP = 19;
async function verificarVersaoApp() {
  try {
    const r = await fetch("versao-app.json?cb=" + Date.now(), {
      cache: "no-store",
    });
    if (!r.ok) return;
    const j = await r.json();
    const servidor = parseInt(j && (j.build || j.versao), 10) || 0;
    const revisao = Number(j?.revisao) || 0;
    if (
      (servidor > BUILD_APP ||
        (servidor === BUILD_APP && revisao > REVISAO_APP)) &&
      !emEdicao()
    ) {
      if (
        sessionStorage.getItem("recarregouPara") === servidor + "." + revisao &&
        sessionStorage.getItem("ultimaRecarga") > Date.now() - 60000
      )
        return;
      sessionStorage.setItem("ultimaRecarga", Date.now());
      sessionStorage.setItem("recarregouPara", servidor + "." + revisao);
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        await reg?.update();
        const novo = reg?.installing || reg?.waiting;
        if (novo)
          await comTimeout(
            new Promise((resolve) =>
              novo.addEventListener("statechange", () => {
                if (novo.state === "activated") resolve();
              }),
            ),
            12000,
          );
      } catch (e) {}
      if (emEdicao()) return;
      location.reload();
    }
  } catch (e) {
    /* sem rede agora: tenta outra vez no próximo ciclo */
  }
}

async function iniciarNuvem() {
  if (DEMO) return;
  try {
    if (!window.supabase)
      await comTimeout(
        new Promise((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "assets/supabase.min.js";
          script.onload = resolve;
          script.onerror = reject;
          document.head.append(script);
        }),
        12000,
      );
    sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  } catch (e) {
    sb = null;
  }
}

/* ---------- ponte do banco: transações a confirmar (v14) ---------- */
let bancoPendentes = [];

async function carregarBancoPendentes() {
  if (!sb || !sessao) return;
  try {
    await retomarBanco39();
    const { data, error } = await sb
      .from("transacoes_banco")
      .select("id,banco,account_id,data,valor,descricao,tipo,fonte_sugerida")
      .eq("estado", "pendente")
      .order("data", { ascending: false })
      .order("criado_em", { ascending: false })
      .limit(200);
    if (error) throw error;
    bancoPendentes = data || [];
    bancoErro = false;
  } catch (e) {
    bancoErro = true;
  }
  await autoConfirmarUberTeste();
}
/* TESTE (pedido do Mestre, 30/11/2026, 3-4 dias): o que cai na Uber
   Conta (Digio) como crédito entra SOZINHO como lançamento Uber/99, sem
   esperar o toque em Confirmar. Só vale para movimentações de 30/11/2026
   em diante — o passado fica manual, para não duplicar o que ele já
   lançou à mão. No fim do teste, ele compara com o app da Uber e decide
   se fica automático ou volta tudo a manual. */
/* PAUSADO em 30/11/2026 (v21): a cópia da Digio despejou os repasses de
   28+29+30/11 todos com a data de 30/11 (R$ 850,84) e o automático
   lançou tudo num dia só. A limpeza desfez e as transações voltaram a
   pendentes. O teste recomeça quando o atraso estiver separado por dia. */
const TESTE_AUTO_INICIO = "2099-01-01";
async function autoConfirmarUberTeste() {
  const alvo = bancoPendentes.filter(
    (tx) =>
      arquivoTx(tx) === "digio" &&
      tx.tipo === "CREDIT" &&
      tx.data >= TESTE_AUTO_INICIO,
  );
  if (!alvo.length) return;
  for (const tx of alvo) {
    await confirmarTxBanco(tx.id, null, true);
  }
  toast(
    "Teste: " +
      alvo.length +
      " repasse(s) da Uber entraram sozinhos como Uber/99.",
  );
  render();
}

// Revisão 15 · entrada com Apple. "auto": o botão aparece sozinho quando o
// provedor "apple" estiver ligado no Supabase (a tela pergunta ao Auth).
// false: nunca aparece. true: aparece sempre.
// Revisão 16 (palavra do Mestre, 18/12/2026): a ativação da Apple foi
// abandonada (custo anual e segredo semestral). Volta a "auto": com o
// provedor desligado no painel, o botão não aparece; o código fica, e o
// botão volta sozinho se um dia o provedor for ligado.
const ENTRADA_APPLE = "auto";
async function appleLigada() {
  if (ENTRADA_APPLE !== "auto") return ENTRADA_APPLE === true;
  try {
    const r = await comTimeout(
      fetch(SUPABASE_URL + "/auth/v1/settings", {
        headers: { apikey: SUPABASE_ANON_KEY },
        cache: "no-store",
      }),
      6000,
    );
    if (!r.ok) return false;
    return (await r.json())?.external?.apple === true;
  } catch {
    return false;
  }
}
function entrarCom(provedor) {
  return async () => {
    $("#loginErro").textContent = "";
    let erro;
    try {
      erro = (
        await sb.auth.signInWithOAuth({
          provider: provedor,
          options: { redirectTo: location.origin + location.pathname },
        })
      ).error;
    } catch (e) {
      erro = e;
    }
    if (erro)
      $("#loginErro").textContent =
        "Não consegui abrir o login agora. Confira a internet e tente de novo.";
  };
}
function mostrarLogin() {
  $("#telaLogin").hidden = false;
  // Revisão 18 (item 36): o "G" oficial do Google (ficheiro do pacote de
  // marca do Google, sem alterações) aparece só depois de carregar; sem o
  // ficheiro, o botão fica só com o texto, nunca com uma imagem quebrada.
  const g = $("#btnLoginGoogle .marca-google");
  if (g) {
    const mostrar = () => (g.hidden = !(g.naturalWidth > 0));
    g.addEventListener("load", mostrar);
    if (g.complete) mostrar();
  }
  $("#btnLoginGoogle").onclick = entrarCom("google");
  $("#btnLoginApple").onclick = entrarCom("apple");
  if (ENTRADA_APPLE === true) mostrarApple(true);
  if (!sb || ENTRADA_APPLE !== "auto") return;
  appleLigada().then(mostrarApple);
}
function mostrarApple(ligada) {
  $("#btnLoginApple").hidden = !ligada;
  $("#loginRodapeApple").hidden = !ligada;
}

function urlB64ParaUint8(b64) {
  const padStr = "=".repeat((4 - (b64.length % 4)) % 4);
  const base = (b64 + padStr).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base);
  const arr = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
  return arr;
}
function comTimeout(promessa, ms) {
  return Promise.race([
    promessa,
    new Promise((_, rej) =>
      setTimeout(() => rej(new Error("demorou demais")), ms),
    ),
  ]);
}
async function registoPush(reparar) {
  /* NUNCA serviceWorker.ready: no aparelho do Mestre ele nunca resolve
     (o registo antigo ficou preso, sem trabalhador ativo) e TODA a ativação
     morria aí, em silêncio — era este o defeito desde o início: a permissão
     era dada, o código ficava à espera para sempre, e nada era guardado. */
  let reg = await navigator.serviceWorker.getRegistration();
  if (!reg) {
    reg = await navigator.serviceWorker.register("sw.js");
    return reg;
  }
  if (reparar && !reg.active) {
    await reg.unregister();
    reg = await navigator.serviceWorker.register("sw.js");
  }
  return reg;
}
async function ativarPush() {
  if (!sb || !sessao) {
    toast("Entre com o Google primeiro.");
    return;
  }
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    toast("Este navegador não suporta notificações.");
    return;
  }
  const perm = await Notification.requestPermission();
  if (perm !== "granted") {
    toast("As notificações ficaram desligadas (permissão negada).");
    atualizarCardPush();
    return;
  }
  let passo = "preparar o serviço de avisos";
  try {
    const reg = await registoPush(true);
    passo = "criar a inscrição neste aparelho";
    const sub = await comTimeout(
      reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlB64ParaUint8(VAPID_PUBLIC_KEY),
      }),
      15000,
    );
    const j = sub.toJSON();
    passo = "guardar a inscrição na sua conta";
    const { error } = await sb.from("inscricoes_push").upsert(
      {
        user_id: sessao.user.id,
        endpoint: j.endpoint,
        p256dh: j.keys.p256dh,
        auth: j.keys.auth,
      },
      { onConflict: "endpoint" },
    );
    if (error) throw error;
    localStorage.removeItem(CHAVE + ".semPush");
    toast("Notificações ativadas");
  } catch (e) {
    avisoSimples(
      "Não consegui ativar",
      `Não foi possível ${passo}. Verifique a conexão e tente de novo.`,
    );
  }
  atualizarCardPush();
}
/* Estado real das notificações NESTE aparelho (v26, queixa do Mestre em
   02/12/2026: o botão dizia "Ativar" para sempre, mesmo com a permissão dada,
   e a inscrição nunca tinha sido guardada — nenhum aviso chegava). */
async function estadoPush() {
  if (
    !("serviceWorker" in navigator) ||
    !("PushManager" in window) ||
    !("Notification" in window)
  )
    return { perm: "sem-suporte", sub: null };
  let sub = null;
  try {
    const reg = await comTimeout(
      navigator.serviceWorker.getRegistration(),
      4000,
    );
    if (reg) sub = await comTimeout(reg.pushManager.getSubscription(), 4000);
  } catch (e) {}
  return { perm: Notification.permission, sub };
}
async function atualizarCardPush() {
  const est = $("#pushEstado"),
    btn = $("#pAtivarPush");
  if (!est || !btn) return;
  const { perm, sub } = await estadoPush();
  let inscrita = false;
  if (perm === "granted" && sub && sb) {
    const { data, error } = await sb
      .from("inscricoes_push")
      .select("endpoint")
      .eq("endpoint", sub.endpoint)
      .maybeSingle();
    if (error) {
      est.textContent =
        "Sem confirmação da inscrição na nuvem. Tente novamente.";
      return;
    }
    inscrita = !!data;
  }
  if (inscrita) {
    est.innerHTML =
      "<b>Ativadas neste aparelho.</b> Os avisos de vencimento chegam aqui, todo dia às 8h.";
    btn.textContent = "Desativar notificações";
    btn.onclick = desativarPush;
  } else if (perm === "granted") {
    est.innerHTML =
      "Você já deu permissão, mas a ativação <b>não terminou</b> neste aparelho. Toque no botão para concluir.";
    btn.textContent = "Concluir ativação";
    btn.onclick = ativarPush;
  } else if (perm === "denied") {
    est.innerHTML =
      "As notificações estão <b>bloqueadas</b> nas definições do navegador para este site. Para liberar: toque no ícone ao lado do endereço → Permissões → Notificações → Permitir. Depois volte aqui.";
    btn.textContent = "Ativar notificações";
    btn.onclick = ativarPush;
  } else if (perm === "sem-suporte") {
    est.innerHTML = "Este navegador não suporta notificações.";
    btn.textContent = "Ativar notificações";
    btn.onclick = ativarPush;
  } else {
    est.innerHTML =
      "Toque no botão e depois em <b>Permitir</b> para receber os avisos neste aparelho.";
    btn.textContent = "Ativar notificações";
    btn.onclick = ativarPush;
  }
}
async function desativarPush() {
  try {
    const { sub } = await estadoPush();
    if (sub) {
      const ep = sub.endpoint;
      await sub.unsubscribe();
      if (sb && sessao) {
        const { error } = await sb
          .from("inscricoes_push")
          .delete()
          .eq("endpoint", ep);
        if (error) throw error;
      }
    }
    localStorage.setItem(CHAVE + ".semPush", "1");
    toast("Notificações desativadas neste aparelho.");
  } catch (e) {
    toast("Não consegui desativar agora. Tente de novo.");
  }
  atualizarCardPush();
}
async function garantirPush() {
  /* Auto-reparação na entrada: permissão já dada mas sem inscrição guardada
     => conclui a ativação sozinho, sem o utilizador tocar em nada. */
  try {
    if (!sb || !sessao) return;
    if (
      !("serviceWorker" in navigator) ||
      !("PushManager" in window) ||
      !("Notification" in window)
    )
      return;
    if (
      Notification.permission !== "granted" ||
      localStorage.getItem(CHAVE + ".semPush")
    )
      return;
    const reg = await registoPush(false);
    if (!reg) return;
    let sub = await comTimeout(reg.pushManager.getSubscription(), 6000);
    if (!sub)
      sub = await comTimeout(
        reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlB64ParaUint8(VAPID_PUBLIC_KEY),
        }),
        15000,
      );
    const j = sub.toJSON();
    await sb.from("inscricoes_push").upsert(
      {
        user_id: sessao.user.id,
        endpoint: j.endpoint,
        p256dh: j.keys.p256dh,
        auth: j.keys.auth,
      },
      { onConflict: "endpoint" },
    );
  } catch (e) {
    /* silencioso: o cartão no Perfil mostra o estado real */
  }
}
/* ---------- aba do desenvolvedor (só aparece para o dono) ---------- */
async function renderDev() {
  const el = $("#tela-dev");
  el.innerHTML = `<div class="grupo"><h2>Desenvolvedor — resumo de todos</h2><p class="pequeno">A carregar…</p></div>`;
  try {
    const { data, error, legado } = await dadosDesenvolvedor();
    if (error) throw error;
    const linhas = (data || [])
      .map((u) => {
        const fontes = u.por_fonte
          ? Object.entries(u.por_fonte)
              .map(([f, v]) => `${f} ${fmt(v)}`)
              .join(" · ")
          : "";
        return `<div class="linha"><span>${esc(u.email || "")}<br>${u.total_geral == null ? "" : `Geral · ${fmt(u.total_geral)}<br>`}<span class="pequeno">${u.dias_trabalhados} dia(s) trabalhado(s) no mês · último lançamento: ${u.ultimo_lancamento ? dataCurta(u.ultimo_lancamento) : "—"}${fontes ? "<br>" + esc(fontes) : ""}</span></span><span class="valor-pos">${fmt(u.total_mes)}</span></div>`;
      })
      .join("");
    el.innerHTML = `<div class="grupo"><h2>Desenvolvedor — resumo de todos</h2><p class="pequeno">${legado ? "Resumo compatível com a versão 39. O total geral está indisponível. Servidores antigos podem contar dias com até R$ 100." : "Dias com ganhos confirmados acima de R$ 100, ganhos do mês e último lançamento."}</p>${linhas || estadoInicial("users", "Sem contas no resumo", "Os usuários aparecem após a primeira sincronização.", "Atualizar resumo", `data-go="dev"`)}</div>`;
  } catch (e) {
    el.innerHTML = `<div class="grupo"><h2>Desenvolvedor</h2><p class="pequeno">Não consegui carregar o resumo agora (sem rede?). Tente de novo daqui a pouco.</p></div>`;
  }
  el.insertAdjacentHTML("beforeend", testeAtalhosBanco());
}
// Revisão 17 (item 34) · medir no telefone: para cada banco, o atalho da
// revisão 13 (controle), o atalho novo e o endereço do banco sozinho. O dono
// toca em cada um e diz onde abriu. Só links fixos da tabela, nada do usuário.
function testeAtalhosBanco() {
  const linha = (k, d) => {
    const alvos = [
      ["A", "revisão 13", intentRevisao13(d)],
      ["B", "novo", intentAplicativo(d)],
      ["C", "endereço do banco", d.dominio ? "https://" + d.dominio + "/" : ""],
    ].filter(([, , href]) => href);
    return `<div class="linha teste-atalho" data-teste-banco="${k}"><span><b>${esc(d.app)}</b><br><span class="pequeno">${esc(d.pacote)}${d.dominio ? " · " + esc(d.dominio) : " · sem domínio conferido"}</span></span><span class="flex">${alvos
      .map(
        ([letra, nome, href]) =>
          `<a class="btn peq sec" data-atalho="${letra}" href="${esc(href)}" aria-label="${esc(d.app)}: atalho ${letra}, ${nome}">${letra}</a>`,
      )
      .join("")}</span></div>`;
  };
  return `<div class="grupo" id="testeAtalhos"><h2>${ic("landmark")} Teste do Pagar no banco</h2>
    <p class="pequeno">No telefone, com os aplicativos dos bancos instalados, toque em cada letra e anote onde abriu (aplicativo ou site). A é o atalho da revisão 13, B é o atalho novo do botão, C é o endereço do banco sozinho.</p>
    ${Object.entries(APPS_PAGAMENTO)
      .map(([k, d]) => linha(k, d))
      .join("")}</div>`;
}

/* ================= arranque ================= */
async function aplicarLinkSetup() {
  if (!location.hash.startsWith("#setup=")) return false;
  try {
    let b64 = location.hash.slice(7).replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4) b64 += "=";
    const bin = atob(b64);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const fluxo = new Blob([bytes])
      .stream()
      .pipeThrough(new DecompressionStream("gzip"));
    const txt = await new Response(fluxo).text();
    importarJSON(JSON.parse(txt));
    history.replaceState(
      history.state,
      "",
      location.pathname + location.search,
    );
    return true;
  } catch (e) {
    return false;
  }
}
