import { bancoInformado, reconhecerBanco } from "../_shared/bancos.js";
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
const mesmoBanco = (c: Linha, banco: string) => {
  if (bancoRemovido(c)) return false;
  const marca = reconhecerBanco(c);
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

export function aplicarCarteira(
  estado: Linha,
  lote: Carteira,
  hoje: string,
  erros: string[],
) {
  // A mesma identidade que aparece no app deve decidir o vínculo. Se o
  // conector estiver indisponível, recuperar a origem de produtos deste lote.
  const chaves = new Set([
    ...lote.contas.map(
      (c) => "pluggy-" + (c.type === "BANK" ? "contas-" : "cartoes-") + c.id,
    ),
    ...lote.investimentos.map((i) => "pluggy-investimentos-" + i.id),
  ]);
  const anteriores = new Set<string>();
  if (!lote.instituicaoPonte) {
    for (const grupo of ["contas", "cartoes", "investimentos"])
      for (const x of estado[grupo] ?? [])
        if (chaves.has(x.ponteId) && x.instituicaoPonte)
          anteriores.add(x.instituicaoPonte);
  }
  if (anteriores.size > 1) {
    erros.push(lote.banco + " · instituições divergentes no lote");
    return;
  }
  const conector = lote.instituicaoPonte || [...anteriores][0];
  const origemBanco = reconhecerBanco({ banco: conector || lote.banco });
  const banco = origemBanco.arquivo || normal(origemBanco.nome);
  const nomeBanco = origemBanco.nome;
  if (!banco) {
    erros.push("Instituição não identificada");
    return;
  }
  const aviso = (msg: string) => erros.push(lote.banco + " · " + msg);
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
    Object.assign(registro, campos, {
      ponteId: chave,
      banco: nomeBanco,
      ...(conector ? { instituicaoPonte: conector } : {}),
      atualizadoEm: hoje,
    });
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
      const conhecidos = (estado.contas ?? []).filter(
        (x: Linha) =>
          (!vinculo || x.id !== vinculo.id) &&
          mesmoBanco(x, banco) &&
          digitos(x.final).length >= 4 &&
          termina(c, digitos(x.final)),
      );
      const existe = estado.contas?.some(
        (x: Linha) => x.ponteId === "pluggy-contas-" + c.id,
      );
      if (
        vinculo &&
        !existe &&
        (!principais.length || (principal && principais.length > 1)) &&
        !conhecidos.length
      ) {
        aviso("confira banco, tipo e final da conta");
        continue;
      }
      atualizar(
        "contas",
        c,
        { saldo: reais(c.balance), ...(final ? { final } : {}) },
        nomeBanco + (final ? " · " + final : ""),
        conhecidos,
        principal && principais.length === 1 ? vinculo?.id : undefined,
      );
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
          if (bancoRemovido(x)) return false;
          const instituicao = bancoInformado(x);
          if (instituicao && !mesmoBanco(x, banco)) return false;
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
}
