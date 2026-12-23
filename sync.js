"use strict";
// A cópia de teste nunca usa a conta nem o projeto oficial.
const DEMO =
  location.origin + location.pathname.replace(/index\.html$/, "") !==
  "https://arthof09-ai.github.io/financas-na-estrada/";
const FASE2 = !DEMO;
const listas = [
  "lancamentos",
  "pix",
  "vendasBolo",
  "contas",
  "cartoes",
  "compromissos",
  "investimentos",
];
const chaveLista = {
  historico: (x) => x.mes,
  anoExtra: (x) => x.ano,
  recordesBase: (x) => x.escopo + "|" + x.tipo,
  ...Object.fromEntries(listas.map((k) => [k, (x) => x.id])),
};
function semSegredos(s) {
  const { pluggyId, pluggySecret, ...settings } = s.settings;
  return { ...s, settings };
}
// Revisão 14 (V4): o Client Secret da Pluggy nunca fica no aparelho. Só o
// Client ID (identificador, não segredo) continua guardado para consulta; um
// segredo antigo que ainda esteja no aparelho é apagado na leitura.
function chavesLocais() {
  try {
    const dados = JSON.parse(localStorage.getItem(CHAVE + ".pluggy") || "{}");
    if (objeto(dados)) {
      if ("pluggySecret" in dados) {
        delete dados.pluggySecret;
        if (dados.pluggyId)
          localStorage.setItem(CHAVE + ".pluggy", JSON.stringify(dados));
        else localStorage.removeItem(CHAVE + ".pluggy");
      }
      return dados;
    }
  } catch {}
  return {};
}
const objeto = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const mesValido = (m) =>
  typeof m === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(m);
const anoValido = (a) => /^\d{4}$/.test(String(a));
const diaValido = (d) =>
  typeof d === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(d) &&
  somaDias(d, 0) === d;
function numeroLegado(v) {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v !== "string") return null;
  let t = v.trim();
  // Com vírgula ou múltiplos grupos, o ponto separa milhares.
  // Um único ponto sem vírgula continua decimal, como nos JSON antigos.
  if (
    /^[+-]?\d{1,3}(?:\.\d{3})+,\d+$/.test(t) ||
    /^[+-]?\d{1,3}(?:\.\d{3}){2,}$/.test(t)
  )
    t = t.replaceAll(".", "");
  if (!/^[+-]?\d+(?:[.,]\d+)?$/.test(t)) return null;
  const n = Number(t.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}
class EstadoIlegivel extends Error {}
function normalizar(obj) {
  if (!objeto(obj))
    throw new EstadoIlegivel("A cópia não contém um estado legível.");
  const vazio = estadoVazio();
  const s = { ...vazio, ...obj, settings: { ...vazio.settings } };
  // Não estimar dinheiro nem datas. Dados sem representação segura ficam
  // no próprio JSON, fora do índice, inclusive após exportar e reimportar.
  const revisao = Array.isArray(obj.revisaoLegado)
    ? [...obj.revisaoLegado]
    : [];
  const vistos = new Set(revisao.map(canon));
  function separar(campo, original) {
    const parte = { campo, original };
    const chave = canon(parte);
    if (!vistos.has(chave)) {
      revisao.push(parte);
      vistos.add(chave);
    }
  }
  function mapa(valor, campo) {
    if (objeto(valor)) return valor;
    if (valor != null) separar(campo, valor);
    return {};
  }
  function lista(k) {
    if (Array.isArray(obj[k])) return obj[k];
    if (obj[k] != null) separar(k, obj[k]);
    return [];
  }
  function medir(v, campo, padrao, aceita = () => true) {
    if (v == null || v === "") return padrao;
    const n = numeroLegado(v);
    if (n !== null && aceita(n)) return n;
    separar(campo, v);
    return padrao;
  }
  const st = mapa(obj.settings, "settings");
  const cfg = (s.settings = { ...vazio.settings, ...st });
  for (const k of [
    "metaMes",
    "precoBolo",
    "custoBolo",
    "diasPlanejados",
    "folgasPorSemana",
  ]) {
    const valido = (n) =>
      k === "diasPlanejados"
        ? Number.isInteger(n) && n >= 1 && n <= 31
        : k === "folgasPorSemana"
          ? Number.isInteger(n) && n >= 0 && n <= 6
          : k === "precoBolo"
            ? n > 0
            : n >= 0;
    cfg[k] = medir(st[k], "settings." + k, vazio.settings[k], valido);
  }
  for (const k of ["produtoNome", "bancoBolo"])
    if (typeof cfg[k] !== "string") {
      separar("settings." + k, cfg[k]);
      cfg[k] = vazio.settings[k];
    }
  for (const k of ["produtoAtivo", "testeExtraFolga"]) {
    if ([true, 1, "true", "1"].includes(cfg[k])) cfg[k] = true;
    else if ([false, 0, "false", "0"].includes(cfg[k])) cfg[k] = false;
    else {
      separar("settings." + k, cfg[k]);
      cfg[k] = vazio.settings[k];
    }
  }
  if (!["semana", "mes"].includes(cfg.modoPlano)) {
    separar("settings.modoPlano", cfg.modoPlano);
    cfg.modoPlano = "mes";
  }
  if (!Array.isArray(cfg.folgasSemana)) {
    separar("settings.folgasSemana", cfg.folgasSemana);
    cfg.folgasSemana = [];
  }
  cfg.folgasSemana = [
    ...new Set(
      cfg.folgasSemana
        .map((v) =>
          medir(
            v,
            "settings.folgasSemana",
            null,
            (n) => Number.isInteger(n) && n >= 0 && n <= 6,
          ),
        )
        .filter((n) => n !== null),
    ),
  ];
  function filtrarMapa(entrada, campo, valida, converter) {
    const saida = {};
    for (const [k, v] of Object.entries(mapa(entrada, campo))) {
      if (!valida(k, v)) {
        separar(campo + "." + k, v);
        continue;
      }
      const valor = converter(v, campo + "." + k);
      if (valor != null) saida[k] = valor;
    }
    return saida;
  }
  cfg.diasPorMes = filtrarMapa(
    st.diasPorMes,
    "settings.diasPorMes",
    mesValido,
    (v, k) =>
      medir(v, k, null, (n) => Number.isInteger(n) && n >= 0 && n <= 31),
  );
  if (st.fontes != null)
    cfg.fontes = filtrarMapa(
      st.fontes,
      "settings.fontes",
      (k, v) => fonteValida(k) && typeof v?.nome === "string",
      (v) => v,
    );
  if (st.ativas != null)
    cfg.ativas = filtrarMapa(
      st.ativas,
      "settings.ativas",
      (k, v) => fonteValida(k) && typeof v === "boolean",
      (v) => v,
    );
  for (const k of ["kmMes", "horasMes"])
    s[k] = filtrarMapa(obj[k], k, mesValido, (v, c) =>
      medir(v, c, null, (n) => n >= 0),
    );
  s.dias = filtrarMapa(
    obj.dias,
    "dias",
    (d, v) => diaValido(d) && objeto(v),
    (v, c) => ({
      ...v,
      km: medir(v.km, c + ".km", 0),
      horas: medir(v.horas, c + ".horas", 0),
    }),
  );
  function agregado(v, c) {
    const total = numeroLegado(v.total);
    if (total === null) {
      separar(c, v);
      return null;
    }
    return {
      ...v,
      total,
      km: medir(v.km, c + ".km", 0),
      dias: medir(v.dias, c + ".dias", 0),
    };
  }
  s.anos = filtrarMapa(
    obj.anos,
    "anos",
    (k, v) => anoValido(k) && objeto(v),
    agregado,
  );
  for (const k of ["historico", "anoExtra", "recordesBase"]) {
    s[k] = [];
    for (const v of lista(k)) {
      if (!objeto(v)) {
        separar(k, v);
        continue;
      }
      if (k === "recordesBase") {
        const valor = numeroLegado(v.valor),
          escopo = String(v.escopo ?? "geral");
        if (
          valor === null ||
          !fonteValida(v.tipo) ||
          (!anoValido(escopo) && escopo !== "geral")
        )
          separar(k, v);
        else s[k].push({ ...v, valor, escopo });
      } else if (k === "historico" ? !mesValido(v.mes) : !anoValido(v.ano))
        separar(k, v);
      else {
        const item = agregado(v, k);
        if (item) {
          if (k === "anoExtra") item.ano = String(v.ano);
          s[k].push(item);
        }
      }
    }
  }
  const idValido = (v) =>
    ["number", "string"].includes(typeof v) && v !== "" && !/["<>&]/.test(v);
  s.apagados = [...new Set(lista("apagados").filter(idValido).map(String))];
  const apagados = new Set(s.apagados);
  for (const k of listas) {
    s[k] = [];
    const ids = new Set();
    for (const raw of lista(k)) {
      if (!objeto(raw) || !idValido(raw.id) || ids.has(String(raw.id))) {
        separar(k, raw);
        continue;
      }
      const v = { ...raw, id: String(raw.id) };
      if (apagados.has(v.id)) continue;
      const datado = ["pix", "vendasBolo", "lancamentos"].includes(k);
      const dinheiro =
        k === "contas" ? "saldo" : k === "cartoes" ? "fatura" : "valor";
      const valor = numeroLegado(v[dinheiro]);
      if (
        valor === null ||
        (datado && !diaValido(v.data)) ||
        (k === "lancamentos" &&
          (!fonteValida(v.fonte) || (v.deFonte && !fonteValida(v.deFonte)))) ||
        (k === "pix" && numeroLegado(v.restante) === null) ||
        (k === "vendasBolo" && numeroLegado(v.qtd) === null)
      ) {
        separar(k, raw);
        continue;
      }
      v[dinheiro] = valor;
      if (k === "pix") v.restante = numeroLegado(v.restante);
      if (k === "vendasBolo") v.qtd = numeroLegado(v.qtd);
      if (datado && typeof v.hora !== "string") v.hora = "";
      if (k === "cartoes" || k === "compromissos") {
        v.vencDia = numeroLegado(v.vencDia);
        if (!Number.isInteger(v.vencDia) || v.vencDia < 1 || v.vencDia > 31) {
          separar(k, raw);
          continue;
        }
        if (v.parcelasTotal != null)
          v.parcelasTotal = medir(
            v.parcelasTotal,
            k + "." + v.id + ".parcelasTotal",
            null,
            (n) => Number.isInteger(n) && n > 0,
          );
        if (v.inicioCiclo && !mesValido(v.inicioCiclo)) {
          separar(k, raw);
          continue;
        }
      }
      ids.add(v.id);
      s[k].push(v);
    }
  }
  if (revisao.length) s.revisaoLegado = revisao;
  else delete s.revisaoLegado;
  return semSegredos(s);
}
function registarApagado(id) {
  const ponte = [...S.contas, ...S.cartoes, ...S.investimentos].find(
    (c) => c.id === id,
  )?.ponteId;
  if (ponte && !S.apagados.includes(ponte)) S.apagados.push(ponte);
  if (id && !S.apagados.includes(id)) S.apagados.push(id);
}
// Diferenças por campo contra o último estado confirmado. Ausência não é exclusão.
const canon = (v) =>
  JSON.stringify(v, (_, x) =>
    x && typeof x === "object" && !Array.isArray(x)
      ? Object.fromEntries(
          Object.keys(x)
            .sort()
            .map((k) => [k, x[k]]),
        )
      : x,
  );
const iguais = (a, b) => a === b || canon(a) === canon(b);
// Os IDs das partes são gerados em cada aparelho. Duas classificações
// concorrentes do mesmo recebimento não são dois recebimentos distintos.
// Manter o grupo já confirmado e guardar a alternativa inteira para revisão.
function separarConciliacoes(local, nuvem, base) {
  const porId = (itens) => new Map(itens.map((x) => [x.id, x]));
  const antes = porId(base.lancamentos),
    aqui = porId(local.lancamentos),
    la = porId(nuvem.lancamentos);
  const mudou = (l, outro) =>
    (l.pixId || l.vendaId) &&
    !iguais(l, antes.get(l.id)) &&
    !iguais(l, outro.get(l.id));
  // A exclusão de uma parte também altera o saldo, mesmo sem uma
  // linha correspondente na lista de lançamentos daquele aparelho.
  function excluidas(estado, outro) {
    const removidas = new Set(estado.apagados);
    return base.lancamentos.filter(
      (l) => (l.pixId || l.vendaId) && removidas.has(l.id) && outro.has(l.id),
    );
  }
  const exclusoes = excluidas(local, la);
  const remotos = nuvem.lancamentos
    .filter((l) => mudou(l, aqui))
    .concat(excluidas(nuvem, aqui));
  const pixRemotos = new Set(remotos.map((l) => l.pixId).filter(Boolean));
  const vendasRemotas = new Set(remotos.map((l) => l.vendaId).filter(Boolean));
  const pix = new Set(),
    vendas = new Set();
  for (const l of local.lancamentos
    .filter((l) => mudou(l, la))
    .concat(exclusoes)) {
    if (pixRemotos.has(l.pixId) || vendasRemotas.has(l.vendaId)) {
      if (l.pixId) pix.add(l.pixId);
      if (l.vendaId) vendas.add(l.vendaId);
    }
  }
  if (!pix.size && !vendas.size) return local;
  const partes = local.lancamentos.filter(
    (l) => pix.has(l.pixId) || vendas.has(l.vendaId),
  );
  const apagadas = exclusoes.filter(
    (l) => pix.has(l.pixId) || vendas.has(l.vendaId),
  );
  const ids = new Set([...partes, ...apagadas].map((l) => l.id));
  for (const l of [...partes, ...apagadas])
    if (l.vendaId) vendas.add(l.vendaId);
  const revisar = {
    campo: "conciliacao",
    original: {
      lancamentos: partes,
      exclusoes: apagadas,
      pix: local.pix.filter((p) => pix.has(p.id)),
      vendasBolo: local.vendasBolo.filter((v) => vendas.has(v.id)),
    },
  };
  const recebimentos = local.pix.filter((p) => !pix.has(p.id));
  // Se a mesma venda foi associada a outro Pix, devolver o Pix deste
  // aparelho à fila. Não sobrescrever uma divisão já confirmada na nuvem.
  for (const id of pix) {
    const remoto = nuvem.pix.find((p) => p.id === id);
    if (remoto) recebimentos.push(remoto);
    else if (!nuvem.apagados.includes(id) && !pixRemotos.has(id)) {
      const p =
        base.pix.find((p) => p.id === id) || local.pix.find((p) => p.id === id);
      if (p)
        recebimentos.push({
          ...p,
          restante: base.pix.find((x) => x.id === id)?.restante ?? p.valor,
        });
    }
  }
  return {
    ...local,
    lancamentos: local.lancamentos.filter((l) => !ids.has(l.id)),
    apagados: local.apagados.filter(
      (id) => !pix.has(id) && !vendas.has(id) && !ids.has(id),
    ),
    pix: recebimentos,
    vendasBolo: local.vendasBolo.map((v) =>
      vendas.has(v.id)
        ? (nuvem.vendasBolo.find((x) => x.id === v.id) ?? {
            ...v,
            estado: "aguardando",
          })
        : v,
    ),
    revisaoLegado: [...(local.revisaoLegado || []), revisar],
  };
}

function fundirEstados(
  local,
  nuvem,
  base = estadoVazio(),
  divergencias = [],
  escolha = null,
) {
  local = separarConciliacoes(local, nuvem, base);
  const apag = new Set([...local.apagados, ...nuvem.apagados]);
  function unir(l, n, b, caminho) {
    if (l === undefined) return n;
    if (n !== undefined && iguais(l, b)) return n;
    if (n === undefined || iguais(n, b) || iguais(l, n)) return l;
    if ([l, n].every((v) => v && typeof v === "object" && !Array.isArray(v))) {
      const out = { ...n };
      // Só estes mapas completos admitem exclusão por omissão de uma chave.
      // Lançamentos e demais listas continuam exigindo o ID em apagados.
      const completo = [
        "anos",
        "settings.fontes",
        "settings.ativas",
        "settings.diasPorMes",
      ].includes(caminho.join("."));
      if (completo && b) {
        for (const k of Object.keys(b))
          if (!Object.hasOwn(l, k) && iguais(n[k], b[k])) delete out[k];
      }
      for (const k of Object.keys(l)) {
        if (completo && !Object.hasOwn(n, k) && iguais(l[k], b?.[k])) continue;
        if (["__proto__", "prototype", "constructor"].includes(k)) continue;
        const r = unir(l[k], n[k], b?.[k], [...caminho, k]);
        if (r !== undefined) out[k] = r;
      }
      return out;
    }
    // A decisão vale só para este campo e este par de valores. Se um dos
    // aparelhos mudou de novo desde o clique, voltar a apresentar a diferença.
    if (
      escolha &&
      iguais(escolha.caminho, caminho) &&
      iguais(escolha.local, l) &&
      iguais(escolha.nuvem, n)
    )
      return escolha.usar === "local" ? l : n;
    divergencias.push({ caminho, local: l, nuvem: n, base: b });
    return n;
  }
  const out = { ...nuvem, apagados: [...apag] };
  for (const [k, key] of Object.entries(chaveLista)) {
    const mapa = (s) => new Map(s[k].map((v) => [key(v), v]));
    const m = mapa(nuvem),
      b = mapa(base);
    for (const item of local[k]) {
      const id = key(item);
      if (listas.includes(k) && apag.has(id)) continue;
      const v = unir(item, m.get(id), b.get(id), [k, id]);
      if (v) m.set(id, v);
    }
    out[k] = [...m.values()].filter(
      (v) => !listas.includes(k) || !apag.has(v.id),
    );
  }
  for (const k of Object.keys(local))
    if (
      !Object.hasOwn(chaveLista, k) &&
      ![
        "apagados",
        "revisaoLegado",
        "__proto__",
        "constructor",
        "prototype",
      ].includes(k)
    ) {
      out[k] = unir(local[k], nuvem[k], base[k], [k]);
    }
  const historico = [
    ...(local.revisaoLegado || []),
    ...(nuvem.revisaoLegado || []),
  ];
  if (historico.length)
    out.revisaoLegado = [
      ...new Map(historico.map((x) => [canon(x), x])).values(),
    ];
  return out;
}
// Repor no aparelho apenas os campos que continuam em disputa. Chaves
// de linhas são IDs estáveis, mesmo se o guardião mudou a ordem da lista.
function aplicarCampo(estado, caminho, valor) {
  const [colecao, id, ...partes] = caminho;
  let alvo = estado,
    chaves = caminho;
  if (Object.hasOwn(chaveLista, colecao)) {
    alvo = estado[colecao].find((item) => chaveLista[colecao](item) === id);
    chaves = partes;
  }
  if (!alvo || !chaves.length) return;
  for (const k of chaves.slice(0, -1)) {
    if (!objeto(alvo[k])) alvo[k] = {};
    alvo = alvo[k];
  }
  if (valor === undefined) delete alvo[chaves.at(-1)];
  else alvo[chaves.at(-1)] = structuredClone(valor);
}
let baseSync = estadoVazio(),
  pendente = false,
  revisaoLocal = 0,
  enviando = null,
  conflitos = [],
  bancoErro = false;
let estadoPersistido = true,
  limpando = false;
// Uma aba antiga não pode substituir edições offline gravadas por outra.
let ultimaCopia = null;
function incorporarPendenciasOutraAba() {
  if (DEMO || bloqueioCopia) return false;
  const atual = localStorage.getItem(CHAVE);
  if (!atual || atual === ultimaCopia) return false;
  let d;
  try {
    d = JSON.parse(atual);
  } catch {
    recuperarCopia(atual);
    return false;
  }
  if (d?.pendente !== true || !objeto(d.estado)) return false;
  const anterior = S,
    haviaPendencia = pendente,
    baseAnterior = baseSync;
  carregar();
  if (haviaPendencia) {
    const dif = [];
    S = fundirEstados(anterior, S, baseAnterior, dif);
    if (dif.length) {
      S.revisaoLegado = [
        ...(S.revisaoLegado || []),
        ...dif.map((c) => ({
          campo: "aba." + c.caminho.join("."),
          original: c.local,
        })),
      ];
    }
  }
  revisaoLocal++;
  cacheDados = null;
  return true;
}
function persistir() {
  if (bloqueioCopia) {
    estadoPersistido = false;
    return;
  }
  try {
    incorporarPendenciasOutraAba();
    if (bloqueioCopia) {
      estadoPersistido = false;
      return;
    }
    const texto = JSON.stringify({
      estado: S,
      conflitos,
      base: pendente ? baseSync : null,
      pendente,
      banco: DEMO ? bancoPendentes : undefined,
    });
    localStorage.setItem(CHAVE, texto);
    ultimaCopia = texto;
    estadoPersistido = true;
  } catch {
    estadoPersistido = false;
    mostrarAvisoNuvem(
      "Sem espaço no aparelho. Exporte um backup antes de sair.",
    );
  }
}
// Revisão 19: quantas vezes se guardou; o pulso do botão confirma só um
// guardar que aconteceu mesmo (movimento.js).
let vezesGuardado = 0;
function guardar() {
  vezesGuardado++;
  cacheDados = null;
  revisaoLocal++;
  pendente = !DEMO;
  persistir();
  if (!DEMO) {
    clearTimeout(timerUpload);
    timerUpload = setTimeout(() => sincronizarEntrada(), 900);
  }
}
// O build 39 gravava as duas chaves sem ID. Vincule-as uma única vez,
// antes de abrir uma nova sessão OAuth. Nunca as reivindique na demonstração.
let avisoMigracao = "";
const MARCA39 = LEGADO + ".migracao39";
function vincularLegado(usuario) {
  if (
    DEMO ||
    localStorage.getItem(MARCA39) ||
    !(localStorage.getItem(LEGADO) || localStorage.getItem("financas-lugar"))
  )
    return;
  const callback = /(?:[?#&])(access_token|code)=/.test(
    location.hash + location.search,
  );
  try {
    localStorage.setItem(
      MARCA39,
      JSON.stringify({ usuario: callback ? null : usuario, concluida: false }),
    );
  } catch {
    avisoMigracao =
      "Sem espaço para migrar a cópia antiga. Os dados foram preservados.";
  }
}

function migrarLegado(remoto) {
  if (DEMO) return;
  const vinculacao = localStorage.getItem(MARCA39);
  if (vinculacao === null) return;
  let marca;
  try {
    marca = JSON.parse(vinculacao);
    if (
      !objeto(marca) ||
      typeof marca.concluida !== "boolean" ||
      !(
        marca.usuario === null ||
        (typeof marca.usuario === "string" && marca.usuario)
      )
    )
      throw new EstadoIlegivel();
  } catch {
    avisoMigracao =
      "Não foi possível confirmar o vínculo da cópia do build 39. Ela foi preservada separadamente.";
    return;
  }
  if (
    !marca ||
    marca.concluida ||
    (marca.usuario && marca.usuario !== sessao.user.id)
  )
    return;
  const raw = localStorage.getItem(LEGADO);
  let original, antigo;
  avisoMigracao = "";
  if (raw !== null) {
    try {
      original = JSON.parse(raw);
      antigo = normalizar(original);
    } catch (e) {
      if (!(e instanceof SyntaxError || e instanceof EstadoIlegivel)) throw e;
      avisoMigracao =
        "Não foi possível ler a cópia do build 39. Ela foi preservada neste aparelho e pode conter lançamentos pendentes.";
      return;
    }
  }
  // Sessão encerrada ao atualizar: aguardar a primeira leitura autenticada
  // que reconheça IDs da cópia antiga. Não entregar finanças a outra conta.
  if (!marca.usuario) {
    if (!remoto || !antigo) return;
    const ids = new Set([
      ...remoto.apagados,
      ...listas.flatMap((k) => remoto[k].map((x) => x.id)),
    ]);
    if (!listas.some((k) => antigo[k].some((x) => ids.has(x.id)))) {
      avisoMigracao =
        "Há uma cópia antiga neste aparelho. Como ainda não foi possível identificar a conta, ela continua guardada separadamente.";
      return;
    }
    marca.usuario = sessao.user.id;
    localStorage.setItem(MARCA39, JSON.stringify(marca));
  }
  const destino = CHAVE + ".lugar";
  const lugar = localStorage.getItem("financas-lugar");
  if (lugar && !localStorage.getItem(destino))
    localStorage.setItem(destino, lugar);
  if (antigo) {
    const st = original.settings || {};
    if (st.pluggyId && !localStorage.getItem(CHAVE + ".pluggy"))
      localStorage.setItem(
        CHAVE + ".pluggy",
        JSON.stringify({ pluggyId: st.pluggyId }),
      );
    // A cópia por conta pode já conter alterações do build 40 em teste.
    if (localStorage.getItem(CHAVE)) {
      S = fundirEstados(antigo, S, estadoVazio());
    } else {
      S = antigo;
      baseSync = estadoVazio();
    }
    cacheDados = null;
    pendente = true;
    persistir();
    if (!estadoPersistido) return;
  }
  localStorage.setItem(MARCA39, JSON.stringify({ ...marca, concluida: true }));
  if (remoto) restaurarLugar();
}

// Uma quarentena por ocorrência e por conta. Nunca enviar o conteúdo bruto.
let bloqueioCopia = false;
function quarentenas() {
  const prefixo = CHAVE + ".quarentena.";
  return Object.keys(localStorage)
    .filter((k) => k.startsWith(prefixo))
    .sort()
    .reverse();
}
function recuperarCopia(raw) {
  const chave = CHAVE + ".quarentena." + Date.now() + "." + uid();
  try {
    localStorage.setItem(chave, raw);
    if (localStorage.getItem(chave) !== raw) throw Error("Falha na cópia");
    localStorage.removeItem(CHAVE);
  } catch {
    // Sem espaço para duplicar, a chave original fica intocada.
    bloqueioCopia = true;
  }
}
function avisarRecuperacao() {
  const area = $("#recuperacao");
  const arquivos = quarentenas();
  if (bloqueioCopia) arquivos.unshift(CHAVE);
  area.hidden = !arquivos.length;
  if (area.hidden) return;
  area.innerHTML = `<span>Uma cópia local danificada foi preservada. Pode haver alterações que não chegaram à nuvem. ${bloqueioCopia ? "Sem espaço para salvar neste aparelho. Libere espaço e reabra o aplicativo." : DEMO ? "Os exemplos foram restaurados." : ultimaSyncOk ? "A nuvem foi consultada." : "Aguardando a leitura da nuvem."}</span><div></div>`;
  arquivos.forEach((k, i) => {
    const b = document.createElement("button");
    b.className = "btn peq";
    b.textContent = "Baixar cópia" + (arquivos.length > 1 ? " " + (i + 1) : "");
    b.onclick = () => {
      const raw = localStorage.getItem(k);
      if (raw === null) return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob([raw], { type: "application/octet-stream" }),
      );
      a.download = "copia-para-recuperar-" + hojeISO() + "-" + (i + 1) + ".txt";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    };
    area.querySelector("div").append(b);
  });
}
function carregar() {
  const raw = localStorage.getItem(CHAVE);
  ultimaCopia = raw;
  if (raw !== null) {
    try {
      const d = JSON.parse(raw);
      if (
        !objeto(d) ||
        !objeto(d.estado) ||
        !Array.isArray(d.estado.lancamentos) ||
        typeof d.pendente !== "boolean"
      )
        throw new EstadoIlegivel();
      const estado = normalizar(d.estado);
      let base;
      try {
        base =
          d.base != null
            ? normalizar(d.base)
            : d.pendente
              ? estadoVazio()
              : structuredClone(estado);
      } catch {
        // Recuperar também edições legíveis quando só a base está danificada.
        recuperarCopia(raw);
        base = estadoVazio();
      }
      S = estado;
      cacheDados = null;
      pendente = !!d.pendente;
      conflitos = Array.isArray(d.conflitos)
        ? d.conflitos.filter(
            (c) =>
              Array.isArray(c?.caminho) &&
              c.caminho.every((x) => typeof x === "string"),
          )
        : [];
      baseSync = base;
      if (DEMO)
        bancoPendentes = Array.isArray(d.banco)
          ? d.banco.filter(
              (t) => objeto(t) && diaValido(t.data) && Number.isFinite(t.valor),
            )
          : [];
      return;
    } catch {
      recuperarCopia(raw);
    }
  }
  S = estadoVazio();
  baseSync = estadoVazio();
  cacheDados = null;
  conflitos = [];
  pendente = false;
  if (DEMO) criarDemo();
}
function mostrarAvisoNuvem(
  msg = "Sem conexão. Suas alterações ficam neste aparelho até sincronizar.",
) {
  $("#avisoNuvem span").textContent = msg;
  $("#avisoNuvem").hidden = false;
  $("#btnRetentarNuvem").textContent = conflitos.length
    ? "Revisar"
    : "Tentar de novo";
}
function revisarConflito() {
  if (!conflitos.length) return atualizar();
  const nomes = {
    metaMes: "Meta mensal",
    diasPlanejados: "Dias planejados",
    custoBolo: "Custo unitário",
    precoBolo: "Preço base",
    folgasSemana: "Folgas da semana",
  };
  abrirModal(`<h3>Revisar alterações</h3><p>Os demais dados continuam sincronizando. Escolha um valor para cada campo.</p>
 ${conflitos
   .map(
     (
       c,
       i,
     ) => `<div class="campo"><b>${esc(nomes[c.caminho.at(-1)] || c.caminho.join(" · "))}</b>
 <div class="seg"><button data-campo="${i}" data-resolver="local">Aparelho<small>${esc(canon(c.local))}</small></button>
 <button data-campo="${i}" data-resolver="nuvem">Nuvem<small>${esc(canon(c.nuvem))}</small></button></div></div>`,
   )
   .join("")}
 <button class="btn sec" id="salvarCopia">Exportar backup</button>`);
  $("#salvarCopia").onclick = exportarBackup;
  $$("[data-resolver]").forEach(
    (b) =>
      (b.onclick = async () => {
        const escolha = {
          ...conflitos[Number(b.dataset.campo)],
          usar: b.dataset.resolver,
        };
        fecharModal();
        if (enviando) await enviando;
        if (
          (await sincronizarEntrada(escolha)) &&
          conflitos.length &&
          !emEdicao()
        )
          revisarConflito();
      }),
  );
}
function sincronizarEntrada(preferencia) {
  if (!sb || !sessao) return Promise.resolve(false);
  if (enviando) return enviando;
  enviando = sincronizar(preferencia).finally(() => {
    enviando = null;
  });
  return enviando;
}
async function sincronizar(preferencia) {
  const usuario = sessao.user.id;
  try {
    for (let tentativa = 0; tentativa < 4; tentativa++) {
      const { data, error } = await sb
        .from("estados")
        .select("estado,atualizado_em")
        .eq("user_id", usuario)
        .maybeSingle();
      if (error) throw error;
      if (sessao?.user.id !== usuario) return false;
      const remoto = data ? normalizar(data.estado) : estadoVazio();
      if (emEdicao()) return false;
      incorporarPendenciasOutraAba();
      migrarLegado(remoto);
      // A única origem identificada das antigas chaves é a própria linha sob RLS.
      const st = data?.estado?.settings;
      if (st && st.pluggyId && !localStorage.getItem(CHAVE + ".pluggy"))
        localStorage.setItem(
          CHAVE + ".pluggy",
          JSON.stringify({ pluggyId: st.pluggyId }),
        );
      if (!data && !iguais(baseSync, estadoVazio()))
        throw new EstadoIlegivel(
          "A cópia esperada não foi encontrada na nuvem.",
        );
      if (emEdicao()) return false;
      const seq = revisaoLocal;
      const diferencas = [];
      const combinado = pendente
        ? fundirEstados(S, remoto, baseSync, diferencas, preferencia)
        : remoto;
      let confirmado = remoto;
      if (pendente && !iguais(combinado, remoto)) {
        const valores = {
          estado: semSegredos(combinado),
          atualizado_em: new Date().toISOString(),
        };
        const tabela = sb.from("estados");
        const query = data
          ? tabela
              .update(valores)
              .eq("user_id", usuario)
              .eq("atualizado_em", data.atualizado_em)
          : tabela.insert({ ...valores, user_id: usuario });
        const res = await query.select("estado").maybeSingle();
        if (res.error?.code === "23505") continue;
        if (res.error) throw res.error;
        if (!res.data) continue;
        confirmado = normalizar(res.data.estado);
      }
      if (sessao?.user.id !== usuario) return false;

      if (!emEdicao() && incorporarPendenciasOutraAba()) continue;
      if (seq !== revisaoLocal || emEdicao()) {
        // O formulário ainda referencia objetos de S. Não substituí-los enquanto estiver aberto.
        if (seq !== revisaoLocal) continue;
        return false;
      }
      const tinhaPendencia = pendente;
      conflitos = diferencas;
      baseSync = structuredClone(confirmado);
      for (const c of conflitos) {
        aplicarCampo(confirmado, c.caminho, c.local);
        aplicarCampo(baseSync, c.caminho, c.base);
      }
      const mudou = !iguais(confirmado, S);
      S = confirmado;
      cacheDados = null;
      pendente = conflitos.length > 0;
      ultimaSyncOk = new Date();
      if (pendente)
        mostrarAvisoNuvem(
          "Há diferenças para revisar. Os demais dados foram sincronizados.",
        );
      else $("#avisoNuvem").hidden = true;
      persistir();
      if (mudou || tinhaPendencia || UI.secao === "perfil") render();
      else if ($("#sideFooter .flex"))
        $("#sideFooter .flex").innerHTML = ic("cloud-check") + "Sincronizado";
      return true;
    }
    throw Error("Revisão mudou");
  } catch (e) {
    if (e instanceof EstadoIlegivel) {
      mostrarAvisoNuvem(
        e.message + " O envio foi suspenso para proteger a cópia.",
      );
      return false;
    }
    mostrarAvisoNuvem(
      "Nuvem indisponível. Suas alterações continuam neste aparelho.",
    );
    return false;
  }
}
async function sairDaConta() {
  if (pendente && (!(await sincronizarEntrada()) || pendente))
    return toast("Sincronize as alterações antes de sair.");
  try {
    const { sub } = await estadoPush();
    if (sub) await sub.unsubscribe();
    const { error } = await sb.auth.signOut({ scope: "local" });
    if (error) throw error;
    location.reload();
  } catch {
    toast("Não foi possível sair. Tente novamente.");
  }
}
async function limparAparelho() {
  if (pendente || enviando || Object.keys(filaBanco()).length)
    return toast("Aguarde a sincronização antes de apagar a cópia local.");
  limpando = true;
  if (!bloqueioCopia) localStorage.removeItem(CHAVE);
  localStorage.removeItem(CHAVE + ".lugar");
  localStorage.removeItem(CHAVE + ".pluggy");
  if (DEMO) {
    limpando = false;
    S = estadoVazio();
    bancoPendentes = [];
    guardar();
    UI.dia = hojeISO();
    irPara("hoje");
  } else await sairDaConta();
}
function fontesBanco() {
  return [...fontesNovas(), "gasto"]; // revisão 18: sem a fonte legada Uber/99
}
function fontePadraoTx(tx) {
  let f = tx.fonte_sugerida;
  if (f === "uber99" && arquivoTx(tx) === "digio") return "uber";
  if (fontesBanco().includes(f)) return f;
  return tx.tipo === "DEBIT" ? "gasto" : "outros";
}
// Só a ausência explícita da função autoriza o protocolo anterior.
// Em caso de timeout ou acesso negado não podemos presumir que a RPC não gravou.
function rpcAusente(erro) {
  return ["PGRST202", "42883"].includes(erro?.code);
}
async function dadosDesenvolvedor() {
  if (DEMO) return resumoDemo();
  const args = { mes_ref: mesDe(hojeISO()) };
  const r = await sb.rpc("dono_resumo_v40", args);
  if (!rpcAusente(r.error)) return r;
  return { ...(await sb.rpc("dono_resumo", args)), legado: true };
}
function filaBanco() {
  return JSON.parse(localStorage.getItem(CHAVE + ".banco39") || "{}");
}
function anotarBanco(id, l) {
  const fila = filaBanco();
  if (l) fila["tx:" + id] = l;
  else delete fila["tx:" + id];
  localStorage.setItem(CHAVE + ".banco39", JSON.stringify(fila));
}
function concluirBanco(l) {
  if (
    !S.apagados.includes(l.id) &&
    !S.lancamentos.some((x) => x.id === l.id || x.bancoTxId === l.bancoTxId)
  ) {
    S.lancamentos.push(l);
    guardar();
  }
  if (estadoPersistido) anotarBanco(l.bancoTxId, null);
}
async function confirmarBanco39(tx, fonte, data) {
  const l = {
    id: uid(),
    data,
    hora: "",
    fonte,
    valor: Math.abs(Number(tx.valor)),
    nota: String(tx.descricao || "").slice(0, 80),
    estado: "confirmado",
    bancoTxId: tx.id,
  };
  if (!diaValido(data) || !(l.valor > 0))
    throw Error("Dados bancários inválidos");
  // O vínculo sobrevive a um fechamento depois do UPDATE e antes do guardar.
  if (filaBanco()["tx:" + tx.id]) await retomarBanco39();
  if (filaBanco()["tx:" + tx.id]) throw Error("Confirmação em andamento");
  anotarBanco(tx.id, l);
  const { data: gravada, error } = await sb
    .from("transacoes_banco")
    .update({ estado: "confirmada", lancamento_id: l.id })
    .eq("id", tx.id)
    .eq("estado", "pendente")
    .select("lancamento_id")
    .maybeSingle();
  if (error) throw error;
  if (gravada?.lancamento_id !== l.id) {
    anotarBanco(tx.id, null);
    throw Error("Movimentação já processada");
  }
  concluirBanco(l);
}
async function retomarBanco39() {
  if (!sb || DEMO) return;
  for (const l of Object.values(filaBanco())) {
    const { data, error } = await sb
      .from("transacoes_banco")
      .select("estado,lancamento_id")
      .eq("id", l.bancoTxId)
      .maybeSingle();
    if (error) throw error;
    if (data?.estado === "confirmada" && data.lancamento_id === l.id)
      concluirBanco(l);
    else if (data && !bancoEmCurso.has(l.bancoTxId))
      anotarBanco(l.bancoTxId, null);
  }
}

const bancoEmCurso = new Set();
async function confirmarTxBanco(id, btn, auto = false) {
  const tx = bancoPendentes.find((t) => t.id === id);
  if (!tx || bancoEmCurso.has(id)) return;
  const linha = btn?.closest(".linha");
  const fonte = linha?.querySelector("select").value || fontePadraoTx(tx);
  const data = linha?.querySelector("input").value || tx.data;
  if (data > hojeISO()) return toast("Confira a data da corrida.");
  bancoEmCurso.add(id);
  if (btn) btn.disabled = true;
  try {
    if (DEMO) {
      if (!S.lancamentos.some((l) => l.bancoTxId === id))
        S.lancamentos.push({
          id: uid(),
          bancoTxId: id,
          data,
          hora: "",
          fonte,
          estado: "confirmado",
          valor: Math.abs(tx.valor),
          nota: tx.descricao,
        });
    } else {
      if (pendente && !(await sincronizarEntrada()))
        throw Error("Sincronização pendente");
      const { error } = await sb.rpc("confirmar_banco_v40", {
        transacao: id,
        origem: fonte,
        dia: data,
      });
      if (rpcAusente(error)) await confirmarBanco39(tx, fonte, data);
      else if (error) throw error;
      await sincronizarEntrada();
    }
    bancoPendentes = bancoPendentes.filter((t) => t.id !== id);
    if (DEMO) guardar();
    if (!auto) {
      // A confirmação pode esperar a rede: o pulso vem só quando deu certo,
      // no lugar onde o botão está agora.
      const b = $(`[data-conf-tx="${CSS.escape(id)}"]`);
      const lugar = b?.getBoundingClientRect();
      render();
      pulsarGuardado(b, lugar);
      toast("Movimentação confirmada");
    }
  } catch {
    toast("Não foi possível confirmar. Atualize a lista e tente novamente.");
  } finally {
    bancoEmCurso.delete(id);
    if (btn) btn.disabled = false;
  }
}
async function ignorarTxBanco(id, btn) {
  if (bancoEmCurso.has(id)) return;
  bancoEmCurso.add(id);
  btn.disabled = true;
  try {
    if (!DEMO) {
      const { error } = await sb
        .from("transacoes_banco")
        .update({ estado: "ignorada" })
        .eq("id", id)
        .eq("estado", "pendente")
        .select("id")
        .single();
      if (error) throw error;
    }
    bancoPendentes = bancoPendentes.filter((t) => t.id !== id);
    if (DEMO) guardar();
    render();
    toast("Movimentação ignorada");
  } catch {
    toast("Atualize a lista e tente novamente.");
  } finally {
    bancoEmCurso.delete(id);
    btn.disabled = false;
  }
}
