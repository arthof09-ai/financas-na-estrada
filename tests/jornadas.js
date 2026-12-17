(casos) => {
  const original = S;
  try {
    S = estadoVazio();
    let dias = 0;
    const mes = "2025-09";
    for (const { data, valores, conta } of casos) {
      const add = (valor, fonte, estado = "confirmado") =>
        S.lancamentos.push({ id: uid(), data, valor, fonte, estado });
      valores.forEach((valor, i) => add(valor, i ? "uber" : "bolo"));
      add(300, "gasto");
      add(900, "uber", "pendente");
      if (conta) add(99, "ajuste");
      cacheDados = null;
      if (
        diaTrabalhado(data) !== conta ||
        paramsMeta(data, 0, 0).diasTrabalhadosAntesHoje !== dias
      )
        throw Error("corte " + data);
      dias += Number(conta);
      if (
        diasTrabalhadosMes(mes) !== dias ||
        detalheMesDados(mes).dias !== dias ||
        resumoAno("2025").dias !== dias
      )
        throw Error("calendário " + data);
    }
    if (
      dias !== 4 ||
      somaDia("2025-09-08").entrou !== 1.01 ||
      somaDia("2025-09-01").entrou !== 8.86
    )
      throw Error("valores integrais");
    S.settings.testeExtraFolga = true;
    S.settings.folgasPorSemana = 4;
    /* Decisão expressa do dono (16/12/2026): o extra de folga mantém a
       regra original (qualquer ganho conta como trabalhado), por isso a
       semana sintética tem 7 dias trabalhados e 4 extras — o corte de
       mais de R$ 100 NÃO se aplica a este teste. */
    if (extraFolgaDaSemana("2025-09-01").qtdExtra !== 4)
      throw Error("cota de folga");
    for (const valor of [80, 100, 125]) {
      S = estadoVazio();
      S.anos["2025"] = { total: 8000, dias: 24, km: 100 };
      S.historico = [{ mes, total: 800, dias: 4, km: 200 }];
      const ganho = {
        data: mes + "-03",
        valor,
        estado: "confirmado",
        fonte: "uber",
        id: "g",
      };
      S.lancamentos = [
        ganho,
        { ...ganho, id: "aj", fonte: "ajuste", deFonte: "uber" },
      ];
      for (const resumo of [detalheMesDados(mes), resumoAno("2025")])
        if (
          resumo.total !== 0 ||
          resumo.dias !== Number(valor > 100) ||
          resumo.km !== 0
        )
          throw Error("ajuste integral e histórico " + valor);
    }
    // Reconstrução sintética das frequências informadas pelo dono.
    S = estadoVazio();
    for (let i = 0; i < 260; i++)
      S.lancamentos.push({
        id: uid(),
        data: somaDias("2025-09-01", i),
        fonte: "uber",
        valor: i < 13 ? 8.86 : i < 17 ? 100 : 100.01,
        estado: "confirmado",
      });
    if (resumoAno("2025").dias + resumoAno("2026").dias !== 243)
      throw Error("260 para 243");
  } finally {
    S = original;
    cacheDados = null;
  }
};
