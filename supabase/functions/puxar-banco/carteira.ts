import { bancoInformado, reconhecerBanco, semAgregador } from "../_shared/bancos.js";
// Referência dos campos: Pluggy Account, CreditCardBills e Investment.
// O vínculo inicial confirmado vale exclusivamente para o titular da carga.
export const DONO = "b4f52139-f517-45dc-94e3-178194f5e2c1";
export type Item = { user_id: string; item_id: string; banco: string };
type Linha = Record<string, any>;
export type Carteira = Item & {
  instituicaoPonte?: string;
  contas: Linha[];
  investimentos: Linha[];
};
const mapa: Record<string, { id: string; final?: string; tipo?: string }> = {
  caixa: { id: "carga0031", final: "36050", tipo: "SAVINGS_ACCOUNT" },
  inter: { id: "carga0032", final: "47265", tipo: "CHECKING_ACCOUNT" },
  itau: { id: "carga0033" },
  digio: { id: "manual-digio" },
};
const normal = (v: unknown) =>
  String(v ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const digitos = (v: unknown) => String(v ?? "").replace(/\D/g, "");
const numero = (n: unknown): n is number =>
  typeof n === "number" && Number.isSafeInteger(Math.round(n * 100));
const reais = (n: number) => Math.round(n * 100) / 100;
const data = (s: unknown) => {
  const d = String(s ?? "").slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(d) &&
    Number.isFinite(Date.parse(d)) &&
    new Date(d).toISOString().startsWith(d)
    ? d
    : null;
};
const brl = (moeda: string) => !moeda || moeda === "BRL";
// Mesma prioridade dos campos do formulário de Contas, inclusive ao remover
// manualmente a instituição de um cadastro antigo.
const bancoRemovido = (item: Linha) => item.banco === "" && item.semBancoManual;
const mesmoBanco = (c: Linha, banco: string, investimento = false) => {
  if (!banco || bancoRemovido(c)) return false;
  const marca = reconhecerBanco(c, investimento);
  if (marca.arquivo) return marca.arquivo === banco;
  if (marca.nome) return normal(marca.nome) === banco;
  return (" " + normal(c.nome) + " ").includes(" " + banco + " ");
};
const termina = (c: Linha, f: string) =>
  [c.number, c.bankData?.transferNumber].some((v) => digitos(v).endsWith(f));

// Uma fatura fechada antiga não pode substituir o saldo do ciclo aberto.
// Vencimento da instituição é uma data civil (sem o corte das 04h).
export function dadosCartao(c: Linha, hoje: string) {
  const credito = c.creditData ?? {};
  const venc = data(credito.balanceDueDate);
  const fatura = (c.faturas ?? [])
    .filter((b: Linha) => {
      const dia = data(b.dueDate);
      return (
        dia &&
        (venc ? dia === venc : dia >= hoje) &&
        numero(b.totalAmount) &&
        brl(b.totalAmountCurrencyCode)
      );
    })
    .sort((a: Linha, b: Linha) => a.dueDate.localeCompare(b.dueDate))[0];
  const vencimento = venc ?? data(fatura?.dueDate);
  const campos: Linha = {};
  const valor = fatura?.totalAmount ?? c.balance;
  if (numero(valor)) campos.fatura = reais(valor);
  if (vencimento)
    Object.assign(campos, { vencimento, vencDia: Number(vencimento.slice(8)) });
  for (const [chave, valor] of Object.entries({
    limite: credito.creditLimit,
    limiteDisponivel: credito.availableCreditLimit,
    minimo: fatura?.minimumPaymentAmount ?? credito.minimumPayment,
  }))
    if (numero(valor)) campos[chave] = reais(valor);
  return campos;
}

// Revisão 10. O conector pode ser um agregador (Meu Pluggy) que reúne
// contas de vários bancos num só item. O nome dele nunca é instituição.
export type Origem = {
  nome: string;
  arquivo?: string;
  chave: string;
  rotulo?: string; // valor gravado em instituicaoPonte
};
const doCatalogo = (texto: unknown): Origem | null => {
  if (typeof texto !== "string" || !texto.trim()) return null;
  const m = reconhecerBanco({ banco: texto });
  return m.arquivo
    ? { nome: m.nome, arquivo: m.arquivo, chave: m.arquivo, rotulo: texto.trim() }
    : null;
};
// Só o nome de conector que casa com o catálogo identifica a instituição.
export const conectorValido = (nome: unknown) =>
  doCatalogo(nome) ? String(nome).trim() : undefined;
export const chaveProduto = (p: Linha, investimento: boolean) =>
  investimento
    ? "pluggy-investimentos-" + p.id
    : "pluggy-" + (p.type === "BANK" ? "contas-" : "cartoes-") + p.id;
// Dados do próprio produto na Pluggy. Num investimento, o nome e o emissor
// não identificam a custódia: só a instituição informada no produto.
function daPluggy(p: Linha, investimento: boolean): Origem | null {
  const inst = p.institution;
  for (const campo of [
    typeof inst === "string" ? inst : inst?.name,
    inst?.number,
    p.institutionName,
  ]) {
    const o = doCatalogo(campo);
    if (o) return { ...o, rotulo: o.nome };
  }
  if (investimento) return null;
  for (const titulo of [p.marketingName, p.name]) {
    const m = reconhecerBanco({ nome: titulo });
    if (m.arquivo)
      return { nome: m.nome, arquivo: m.arquivo, chave: m.arquivo, rotulo: m.nome };
  }
  return null;
}
// Cadastro já ligado ao produto: vale o rótulo antigo da ponte só se casar
// com o catálogo; senão, a instituição reconhecida no próprio cadastro.
function doCadastro(r: Linha | undefined, investimento: boolean): Origem | null {
  if (!r) return null;
  const antigo = doCatalogo(r.instituicaoPonte);
  if (antigo) return antigo;
  const m = reconhecerBanco(r, investimento);
  return m.arquivo
    ? { nome: m.nome, arquivo: m.arquivo, chave: m.arquivo, rotulo: m.nome }
    : null;
}
// Instituição de cada produto do lote, na ordem: conector do catálogo,
// dados do produto, cadastro ligado e, por fim, o banco conhecido do item.
// O banco do item só completa um lote sem outra instituição identificada.
export function origensDoLote(estado: Linha, lote: Carteira) {
  const ligados = new Map<string, Linha>();
  for (const grupo of ["contas", "cartoes", "investimentos"])
    for (const x of estado?.[grupo] ?? [])
      if (x?.ponteId) ligados.set(x.ponteId, x);
  const conector = doCatalogo(lote.instituicaoPonte);
  const origens = new Map<string, Origem | null>();
  const produtos: [Linha, boolean][] = [
    ...lote.contas.map((c): [Linha, boolean] => [c, false]),
    ...lote.investimentos.map((i): [Linha, boolean] => [i, true]),
  ];
  for (const [p, inv] of produtos) {
    const chave = chaveProduto(p, inv);
    origens.set(
      chave,
      conector ?? daPluggy(p, inv) ?? doCadastro(ligados.get(chave), inv),
    );
  }
  const informado = semAgregador(lote.banco);
  const m = informado ? reconhecerBanco({ banco: informado }) : null;
  const doItem: Origem | null = m?.nome
    ? { nome: m.nome, arquivo: m.arquivo, chave: m.arquivo || normal(m.nome) }
    : null;
  const achadas = new Set(
    [...origens.values()].filter(Boolean).map((o) => o!.chave),
  );
  if (doItem && (!achadas.size || (achadas.size === 1 && achadas.has(doItem.chave))))
    for (const [k, o] of origens) if (!o) origens.set(k, doItem);
  return origens;
}

export function aplicarCarteira(
  estado: Linha,
  lote: Carteira,
  hoje: string,
  erros: string[],
) {
  // Separa o lote por instituição: um mesmo item pode trazer vários bancos.
  const origens = origensDoLote(estado, lote);
  const grupos = new Map<
    string,
    { origem: Origem | null; contas: Linha[]; investimentos: Linha[] }
  >();
  const grupo = (o: Origem | null) => {
    const k = o?.chave ?? "";
    if (!grupos.has(k)) grupos.set(k, { origem: o, contas: [], investimentos: [] });
    return grupos.get(k)!;
  };
  for (const c of lote.contas) grupo(origens.get(chaveProduto(c, false)) ?? null).contas.push(c);
  for (const i of lote.investimentos)
    grupo(origens.get(chaveProduto(i, true)) ?? null).investimentos.push(i);
  for (const { origem, contas, investimentos } of grupos.values())
    aplicarGrupo(estado, { ...lote, contas, investimentos }, origem, origens, hoje, erros);
}

function aplicarGrupo(
  estado: Linha,
  lote: Carteira,
  origem: Origem | null,
  origens: Map<string, Origem | null>,
  hoje: string,
  erros: string[],
) {
  // Sem instituição identificada, só os produtos já ligados recebem os
  // valores; banco e rótulo do cadastro ficam como estão.
  const banco = origem?.chave ?? "";
  const nomeBanco = origem?.nome ?? "";
  let semOrigem = false;
  const aviso = (msg: string) =>
    erros.push((semAgregador(lote.banco) || "Ponte") + " · " + msg);
  const apagados = new Set(estado.apagados ?? []);
  const vinculo =
    lote.user_id === DONO && Object.hasOwn(mapa, banco) ? mapa[banco] : null;
  const contas = lote.contas.filter((c) => c.type === "BANK");
  const principais = vinculo
    ? contas.filter(
        (c) =>
          (!vinculo.final || termina(c, vinculo.final)) &&
          (!c.subtype || !vinculo.tipo || c.subtype === vinculo.tipo),
      )
    : [];

  // Revisão 16 (item 24) · contas gémeas: o mesmo número na mesma instituição
  // com tipos diferentes (corrente × poupança, como no Bradesco). O tipo entra
  // na chave de casamento. Tipo repetido continua a ser ambiguidade (erro).
  const tipoConta = (sub: unknown) =>
    sub === "CHECKING_ACCOUNT"
      ? "corrente"
      : sub === "SAVINGS_ACCOUNT"
        ? "poupanca"
        : null;
  const rotuloTipo: Record<string, string> = {
    corrente: "Corrente",
    poupanca: "Poupança",
  };
  const tipoPorPonte = new Map(
    contas.map((c) => ["pluggy-contas-" + c.id, tipoConta(c.subtype)]),
  );
  const tipoDe = (x: Linha) =>
    x.tipoConta ?? (x.ponteId ? tipoPorPonte.get(x.ponteId) : null) ?? null;
  const gemea = (c: Linha) => {
    const n = digitos(c.number),
      t = tipoConta(c.subtype);
    if (!n || !t) return false;
    const mesmos = contas.filter(
      (o) => o !== c && o.id && brl(o.currencyCode) && digitos(o.number) === n,
    );
    return (
      mesmos.length > 0 &&
      mesmos.every((o) => tipoConta(o.subtype) && tipoConta(o.subtype) !== t)
    );
  };

  function atualizar(
    grupo: string,
    origem: Linha,
    campos: Linha,
    nome: string,
    candidatos: Linha[],
    fixo?: string,
  ) {
    const chave = "pluggy-" + grupo + "-" + origem.id;
    if (apagados.has(chave) || apagados.has(fixo)) return;
    const lista: Linha[] = (estado[grupo] ??= []);
    if (!Array.isArray(lista)) throw Error("Lista inválida: " + grupo);
    const ligados = lista.filter((x) => x.ponteId === chave || x.id === chave);
    if (!banco && !ligados.length) {
      semOrigem = true;
      return;
    }
    const opcoes = ligados.length
      ? ligados
      : fixo
        ? lista.filter((x) => x.id === fixo)
        : candidatos;
    if (
      opcoes.length > 1 ||
      opcoes.some((x) => x.ponteId && x.ponteId !== chave)
    ) {
      aviso("vínculo ambíguo em " + grupo);
      return;
    }
    const registro = opcoes[0] ?? { id: fixo ?? chave, nome };
    if (apagados.has(registro.id)) return;
    if (
      fixo &&
      registro.id === fixo &&
      bancoInformado(registro) &&
      !mesmoBanco(registro, banco)
    ) {
      aviso("instituição divergente no vínculo confirmado");
      return;
    }
    if (
      grupo === "contas" &&
      vinculo &&
      registro.id === vinculo.id &&
      (!principais.includes(origem) ||
        (!vinculo.final &&
          digitos(registro.final).length >= 4 &&
          !termina(origem, digitos(registro.final))))
    ) {
      aviso("a conta não corresponde ao vínculo confirmado");
      return;
    }
    if (grupo === "cartoes" && (!numero(campos.fatura) || !campos.vencimento)) {
      aviso("cartão sem fatura ou vencimento suficiente para cadastro");
      return;
    }
    if (
      grupo === "cartoes" &&
      campos.vencimento !== registro.vencimento &&
      !numero(campos.minimo)
    )
      campos.minimo = null;
    if (!opcoes.length) lista.push(registro);
    Object.assign(registro, campos, { ponteId: chave, atualizadoEm: hoje });
    if (!banco) return; // valores atualizados; identificação intocada
    registro.banco = nomeBanco;
    const rotulo = origens.get(chave)?.rotulo;
    if (rotulo) registro.instituicaoPonte = rotulo;
    else if (
      registro.instituicaoPonte !== undefined &&
      !conectorValido(registro.instituicaoPonte)
    )
      delete registro.instituicaoPonte; // nunca manter o agregador como rótulo
    if (/pluggy/i.test(String(registro.nome ?? ""))) {
      const limpo = semAgregador(registro.nome);
      registro.nome = !limpo
        ? nome
        : normal(limpo).includes(normal(nomeBanco))
          ? limpo
          : nomeBanco + " · " + limpo;
    }
  }
  for (const c of lote.contas) {
    if (!c.id || !brl(c.currencyCode)) continue;
    if (c.type === "BANK") {
      if (!numero(c.balance)) {
        aviso("saldo não informado");
        continue;
      }
      const final = digitos(c.number).slice(-5);
      const principal = principais.includes(c);
      const doBanco = (estado.contas ?? []).filter(
        (x: Linha) =>
          (!vinculo || x.id !== vinculo.id) &&
          mesmoBanco(x, banco) &&
          digitos(x.final).length >= 4 &&
          termina(c, digitos(x.final)),
      );
      const existe = estado.contas?.some(
        (x: Linha) => x.ponteId === "pluggy-contas-" + c.id,
      );
      const tipo = gemea(c) ? tipoConta(c.subtype) : null;
      // Gémea: só casa com um cadastro do mesmo tipo. Um cadastro sem tipo
      // conhecido podia ser qualquer uma das duas: não se escolhe às cegas.
      if (tipo && !existe && doBanco.some((x: Linha) => !tipoDe(x))) {
        aviso("vínculo ambíguo em contas");
        continue;
      }
      const conhecidos = tipo
        ? doBanco.filter((x: Linha) => tipoDe(x) === tipo)
        : doBanco;
      if (
        vinculo &&
        !existe &&
        (!principais.length || (principal && principais.length > 1)) &&
        !conhecidos.length
      ) {
        aviso("confira banco, tipo e final da conta");
        continue;
      }
      const nomeAntigo = nomeBanco + (final ? " · " + final : "");
      const nomeConta = tipo
        ? nomeBanco + " · " + rotuloTipo[tipo] + (final ? " " + final : "")
        : nomeAntigo;
      atualizar(
        "contas",
        c,
        {
          saldo: reais(c.balance),
          ...(final ? { final } : {}),
          ...(tipo ? { tipoConta: tipo } : {}),
        },
        nomeConta,
        conhecidos,
        principal && principais.length === 1 ? vinculo?.id : undefined,
      );
      // A gémea que já estava no estado com o nome automático antigo ganha o
      // tipo no nome; um nome dado pelo dono fica como está.
      if (tipo && banco) {
        const r = (estado.contas ?? []).find(
          (x: Linha) => x.ponteId === "pluggy-contas-" + c.id,
        );
        if (r && r.nome === nomeAntigo) r.nome = nomeConta;
      }
    } else if (c.type === "CREDIT") {
      const final = digitos(c.number).slice(-4);
      const opcoes = (estado.cartoes ?? []).filter(
        (x: Linha) =>
          mesmoBanco(x, banco) &&
          final.length === 4 &&
          digitos(x.final).slice(-4) === final,
      );
      const campos = dadosCartao(c, hoje);
      if (final.length === 4) campos.final = final;

      atualizar(
        "cartoes",
        c,
        campos,
        nomeBanco + " " + (c.creditData?.brand || "Crédito"),
        opcoes,
      );
    }
  }
  // Só associar um cadastro manual pelo produto quando for inequívoco nos
  // dois lados. Um nome antigo nunca substitui a instituição informada.
  const produtos = new Map<string, number>();
  const produto = (i: Linha) => normal(i.name || i.type || "Investimento");
  for (const i of lote.investimentos) {
    if (
      i.id &&
      brl(i.currencyCode) &&
      i.status !== "PENDING" &&
      i.status !== "TOTAL_WITHDRAWAL"
    ) {
      const chave = produto(i);
      produtos.set(chave, (produtos.get(chave) ?? 0) + 1);
    }
  }
  for (const i of lote.investimentos) {
    if (!i.id || !brl(i.currencyCode) || i.status === "PENDING") continue;
    const encerrado = i.status === "TOTAL_WITHDRAWAL";
    if (!encerrado && !numero(i.balance)) {
      aviso("investimento sem saldo");
      continue;
    }
    const nome = nomeBanco + " · " + (i.name || i.type || "Investimento");
    const lista = estado.investimentos ?? [];
    const chave = "pluggy-investimentos-" + i.id;
    const ligado = lista.some(
      (x: Linha) => x.ponteId === chave || x.id === chave,
    );
    if (encerrado && !ligado) continue;
    const candidatos = ligado
      ? []
      : lista.filter((x: Linha) => {
          if (x.ponteId || String(x.id).startsWith("pluggy-investimentos-"))
            return false;
          if (!banco || bancoRemovido(x)) return false;
          const instituicao = bancoInformado(x);
          if (instituicao && !mesmoBanco(x, banco, true)) return false;
          // O emissor citado no produto não identifica o banco de custódia.
          const [prefixo, ...titulo] = String(x.nome).split(" · ");
          return (
            normal(x.nome) === normal(nome) ||
            (titulo.length &&
              mesmoBanco({ banco: prefixo }, banco) &&
              i.name &&
              normal(titulo.join(" · ")) === produto(i)) ||
            (instituicao && i.name && normal(x.nome) === produto(i))
          );
        });
    if (candidatos.length && (produtos.get(produto(i)) ?? 0) > 1) {
      aviso("mais de um investimento com o mesmo nome");
      continue;
    }
    atualizar(
      "investimentos",
      i,
      { valor: encerrado ? 0 : reais(i.balance) },
      nome,
      candidatos,
    );
  }
  if (semOrigem) aviso("instituição não identificada para produto novo");
}
