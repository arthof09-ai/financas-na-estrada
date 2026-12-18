"use strict";
const perfilDemo = DEMO ? Number(localStorage.getItem("perfilDemo") || 0) : 0;
// Perfil 3 · "Carteira real" (revisão 10): a carteira na forma exata dos
// dados de produção do dono — campo banco gravado como "MeuPluggy" e os
// nomes reais —, com saldos fictícios. O restante segue o perfil Completo.
const PERFIL_CARTEIRA_REAL = 3;
function criarDemo() {
  const modelo = perfilDemo === PERFIL_CARTEIRA_REAL ? 0 : perfilDemo;
  const dia = hojeISO(),
    d = +dia.slice(8),
    mes = mesDe(dia);
  const st = S.settings;
  st.metaMes = [12000, 9600, 7200][modelo];
  st.ativas = {
    f99: modelo !== 2,
    pirulito: false,
    outros: modelo === 0,
  };
  st.produtoAtivo = modelo === 0;
  st.custoBolo = 4;
  if (modelo === 1)
    Object.assign(st, {
      modoPlano: "semana",
      folgasSemana: [1],
      testeExtraFolga: true,
    });
  const lanc = (data, fonte, valor, hora, nota, extra = {}) =>
    S.lancamentos.push({
      id: uid(),
      data,
      fonte,
      valor,
      hora,
      nota,
      estado: "confirmado",
      ...extra,
    });
  for (let i = 1; i <= 75; i++) {
    const data = somaDias(dia, -i);
    if (i % 7 === 4) continue;
    lanc(
      data,
      "uber",
      r2(172 + ((i * 71) % 277) + i / 100),
      "18:30",
      "Total do dia",
    );
    if (modelo !== 2)
      lanc(data, "f99", r2(96 + ((i * 63) % 140)), "20:40", "Total do dia");
    S.dias[data] = { km: 140 + i, horas: 7 + (i % 3) };
  }
  lanc(dia, "uber", 248.5, "16:42", "Total de corridas");
  if (modelo !== 2) lanc(dia, "f99", 137.8, "13:15", "Total de corridas");
  if (!modelo) {
    lanc(dia, "hforte", 80, "09:30", "Transporte de professores");
    lanc(dia, "bolo", 20, "11:20", "2 unidades", { vendaId: "v1" });
    S.vendasBolo.push({
      id: "v1",
      data: dia,
      hora: "11:20",
      qtd: 2,
      valor: 20,
      estado: "confirmada",
      pagamento: "dinheiro",
    });
    bancoPendentes = [
      {
        id: "teste",
        data: somaDias(dia, -1),
        valor: 46.83,
        banco: "Digio",
        tipo: "CREDIT",
        descricao: "Repasse Uber",
        fonte_sugerida: "uber",
      },
    ];
  }
  lanc(dia, "gasto", 85.9, "08:15", "Combustível");
  S.compromissos.push({
    id: uid(),
    tipo: "despesa",
    nome: "Seguro do carro",
    valor: 275,
    vencDia: Math.min(31, d + 2),
  });
  if (perfilDemo === PERFIL_CARTEIRA_REAL) carteiraReal(dia, d, mes);
  else carteiraExemplo(dia, d, mes);
  S.historico.push({ mes: "2025-08", total: 8050.33, dias: 22, km: 3128 });
  S.recordesBase.push({
    escopo: "geral",
    tipo: "diaria_total",
    valor: 742.48,
    rotulo: "Agosto de 2025",
  });
  persistir();
}
function carteiraExemplo(dia, d, mes) {
  S.cartoes.push({
    id: uid(),
    nome: "Cartão principal",
    banco: "Itaú",
    final: "1240",
    vencDia: d,
    fatura: 852.34,
    pagoCiclo: mes,
  });
  S.contas.push({
    id: uid(),
    nome: "Conta corrente",
    banco: "Inter",
    saldo: 2860.52,
    atualizadoEm: dia,
  });
  S.investimentos.push({
    id: uid(),
    nome: "Reserva",
    banco: "Caixa",
    valor: 4500,
    atualizadoEm: dia,
  });
}
function carteiraReal(dia, d, mes) {
  // Como a ponte gravou em produção: banco e rótulo com o nome do agregador,
  // a instituição certa só no nome. Saldos e faturas são fictícios.
  const daPonte = (id, ponte, extra) => ({
    id,
    banco: "MeuPluggy",
    instituicaoPonte: "MeuPluggy",
    ponteId: "pluggy-" + ponte,
    atualizadoEm: dia,
    ...extra,
  });
  S.contas.push(
    daPonte("carga0031", "contas-demo-caixa", {
      nome: "Caixa · Poupança final 3605-0",
      final: "36050",
      saldo: 1240,
    }),
    daPonte("carga0032", "contas-demo-inter", {
      nome: "Inter · Corrente final 4726-5",
      final: "47265",
      saldo: 860.35,
    }),
    daPonte("carga0033", "contas-demo-itau", { nome: "Itaú", saldo: 415.9 }),
    daPonte("manual-digio", "contas-demo-digio", {
      nome: "Digio Uber Conta",
      saldo: 212.5,
    }),
  );
  // Os três cartões do dono como estão no estado real (confirmado pelo
  // coordenador no servidor em 18/12/2026): criados pela ponte, nome, final e
  // vencimento reais, banco e instituicaoPonte "MeuPluggy", sem o campo
  // instituicao. Faturas fictícias.
  // Fatura já vencida no mês do teste aparece paga: o exemplo não inventa
  // atraso que o dono não tem.
  const cartao = (id, ponte, extra) => ({
    id: id ?? "pluggy-" + ponte,
    banco: "MeuPluggy",
    instituicaoPonte: "MeuPluggy",
    ponteId: "pluggy-" + ponte,
    atualizadoEm: dia,
    ...extra,
    ...(extra.vencDia < d ? { pagoCiclo: mes } : {}),
  });
  S.cartoes.push(
    cartao("carga0034", "cartoes-demo-caixa", {
      nome: "Caixa Visa Gold",
      final: "4380",
      vencDia: 28,
      fatura: 612.4,
    }),
    cartao(null, "cartoes-demo-inter", {
      nome: "Inter MASTERCARD",
      final: "6607",
      vencDia: 12,
      fatura: 389.15,
    }),
    cartao(null, "cartoes-demo-itau", {
      nome: "Itaú MASTERCARD",
      final: "4668",
      vencDia: 10,
      fatura: 247.8,
    }),
  );
  // O cartão da Caixa é da mãe do dono: fica fora da gestão dele (caso
  // fundador da revisão 11). Reversível no aplicativo.
  S.settings.foraDaGestao = { carga0034: true };
  // Movimento a confirmar gravado com o agregador: o Extrato usa a conta ligada.
  bancoPendentes = [
    {
      id: "teste-real",
      data: somaDias(dia, -1),
      valor: 46.83,
      banco: "MeuPluggy",
      account_id: "demo-digio",
      tipo: "CREDIT",
      descricao: "Repasse Uber",
      fonte_sugerida: "uber99",
    },
  ];
}
// Revisão 11 · compras de cartão fictícias na forma real medida no Meu
// Pluggy em 18/12/2026: só data em parte delas, categoria do banco às vezes
// vazia, parcelas na descrição com a data da compra, parcela sem total,
// pagamento como crédito, "TOTAL DA FATURA ANTERIOR" na Caixa e histórico
// mais curto na Caixa. Nenhum estabelecimento real do dono.
function comprasDemo() {
  if (perfilDemo !== PERFIL_CARTEIRA_REAL) return [];
  const hoje = hojeISO(),
    mes0 = mesDe(hoje),
    diaHoje = +hoje.slice(8);
  const dia = (offset, d) => {
    const mes = somaMeses(mes0, offset);
    const ultimo = diasNoMes(mes);
    return mes + "-" + pad(Math.min(d, ultimo, offset === 0 ? diaHoje : 31));
  };
  const lista = [];
  const add = (conta, offset, d, descricao, valor, extra = {}) =>
    lista.push({
      id: "demo-compra-" + lista.length,
      account_id: conta,
      data: dia(offset, d),
      hora: null,
      valor,
      tipo: "DEBIT",
      status: "POSTED",
      descricao,
      comerciante: null,
      categoria_banco: null,
      parcela: null,
      total_parcelas: null,
      valor_total: null,
      data_compra: null,
      fatura_id: null,
      fatura_vencimento: null,
      ...extra,
    });
  for (let o = -5; o <= 0; o++) {
    const k = o + 6;
    add(
      "demo-inter",
      o,
      3,
      "SUPERMERCADO BOM PRECO PAULISTA PE",
      182.4 + k * 7,
      { hora: "18:42", categoria_banco: "Groceries" },
    );
    add(
      "demo-inter",
      o,
      11,
      "SUPERMERCADO BOM PRECO PAULISTA PE",
      96.15 + k * 3,
      { hora: "09:15", categoria_banco: "Houseware" },
    );
    add("demo-inter", o, 6, "POSTO ESTRADA REAL OLINDA PE", 120 + k * 11, {
      categoria_banco: "Gas stations",
    });
    add("demo-inter", o, 2, "STREAMING DE VIDEO SAO PAULO BRA", 39.9);
    add("demo-inter", o, 5, "NUVEM DE FOTOS SAO PAULO BRA", 9.9, {
      categoria_banco: "Digital services",
      hora: "04:10",
    });
    add("demo-inter", o, 8, "CONCESSIONARIA ROTA DO LITORAL PE", 12.6, {
      categoria_banco: "Tolls and in vehicle payment",
    });
    add("demo-inter", o, 1, "PAGAMENTO ON LINE", 700 + k * 15, {
      tipo: "CREDIT",
      categoria_banco: "Shopping",
    });
    add("demo-inter", o, 21, "CONCESSIONARIA ROTA DO LITORAL PE", 12.6, {
      categoria_banco: "Tolls and in vehicle payment",
    });
    if (o % 2)
      add("demo-inter", o, 9, "IOF DIARIO", 1.23, {
        categoria_banco: "Tax on financial operations",
      });
  }
  add("demo-inter", 0, 15, "PADARIA DA PRACA OLINDA PE", 18.5, {
    status: "PENDING",
    hora: "07:58",
    categoria_banco: "Eating out",
  });
  // Pendente que já foi lançada: guardada, mas não conta duas vezes.
  add("demo-inter", 0, 4, "LANCHONETE CAMINHO OLINDA PE", 27, {
    status: "PENDING",
  });
  add("demo-inter", 0, 5, "LANCHONETE CAMINHO OLINDA PE", 27, {
    categoria_banco: "Eating out",
  });
  for (let o = -4; o <= 0; o++) {
    add(
      "demo-itau",
      o,
      12,
      "RESTAURANTE SABOR DA TERRA RECIFE PE",
      64.9 + (o + 5) * 22,
    );
    add(
      "demo-itau",
      o,
      20,
      "FARMACIA SAUDE TOTAL PAULISTA PE",
      31.8 + (o + 5) * 9,
      {
        categoria_banco: "Pharmacy",
      },
    );
    add("demo-itau", o, 10, "PAGAMENTO COM SALDO", 400, {
      tipo: "CREDIT",
      categoria_banco: "Transfers",
    });
  }
  for (const n of [1, 2, 3])
    add("demo-itau", -2, 28, `PG *LOJA DE PECAS A0${n}/03`, 104.38);
  add("demo-itau", -1, 10, "ELETRO CASA CENTRO RECIFE PE", 150, {
    parcela: 2,
    categoria_banco: "Electronics",
  });
  for (let o = -2; o <= 0; o++) {
    add("demo-caixa", o, 1, "TOTAL DA FATURA ANTERIOR", 612.4, {
      categoria_banco: "Other",
    });
    add("demo-caixa", o, 1, "ANUIDADE NAC DIFERENCIADA", 17.25, {
      categoria_banco: "Credit card fees",
    });
    add("demo-caixa", o, 2, "SUPERMERCADO FAMILIA OLINDA PE", 461.51, {
      categoria_banco: "Groceries",
    });
    add("demo-caixa", o, 25, "PGTO.BOLETO REGISTRADO", 612.4, {
      tipo: "CREDIT",
      categoria_banco: "Transfer - Bank Slip",
    });
  }
  return lista.filter((c) => c.data <= hoje);
}
function resumoDemo() {
  const mes = mesDe(hojeISO());
  const por_fonte = Object.fromEntries(
    Object.entries(totalMesFonte(mes)).map(([f, v]) => [FONTES[f].nome, v]),
  );
  return {
    data: [
      {
        email: "Motorista de teste",
        dias_trabalhados: diasTrabalhadosMes(mes, null),
        ultimo_lancamento: S.lancamentos
          .map((l) => l.data)
          .sort()
          .at(-1),
        total_mes: ganhoMesAte(mes, null),
        total_geral: r2(
          [...indice().dias.values()].reduce((s, d) => s + d.entrou, 0),
        ),
        por_fonte,
      },
    ],
  };
}
