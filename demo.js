"use strict";
const perfilDemo = DEMO ? Number(localStorage.getItem("perfilDemo") || 0) : 0;
function criarDemo() {
  const dia = hojeISO(),
    d = +dia.slice(8),
    mes = mesDe(dia);
  const st = S.settings;
  st.metaMes = [12000, 9600, 7200][perfilDemo];
  st.ativas = {
    f99: perfilDemo !== 2,
    pirulito: false,
    outros: perfilDemo === 0,
  };
  st.produtoAtivo = perfilDemo === 0;
  st.custoBolo = 4;
  if (perfilDemo === 1)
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
    if (perfilDemo !== 2)
      lanc(data, "f99", r2(96 + ((i * 63) % 140)), "20:40", "Total do dia");
    S.dias[data] = { km: 140 + i, horas: 7 + (i % 3) };
  }
  lanc(dia, "uber", 248.5, "16:42", "Total de corridas");
  if (perfilDemo !== 2) lanc(dia, "f99", 137.8, "13:15", "Total de corridas");
  if (!perfilDemo) {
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
  S.historico.push({ mes: "2025-08", total: 8050.33, dias: 22, km: 3128 });
  S.recordesBase.push({
    escopo: "geral",
    tipo: "diaria_total",
    valor: 742.48,
    rotulo: "Agosto de 2025",
  });
  persistir();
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
