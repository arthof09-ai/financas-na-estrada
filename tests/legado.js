// Estruturas do build 39 com valores sintéticos. Nenhuma conta de produção.
() => {
  const conferir = (ok, msg) => {
    if (!ok) throw Error(msg);
  };
  const completo = {
    settings: {
      metaMes: "12000",
      diasPlanejados: "24",
      modoPlano: "mes",
      folgasSemana: [],
      diasPorMes: { "2025-08": "22" },
      testeExtraFolga: false,
      folgasPorSemana: 2,
      precoBolo: 10,
      custoBolo: "4,25",
      bancoBolo: "Exemplo",
      produtoNome: "bolo de pote",
      produtoAtivo: true,
      pluggyId: "exemplo",
      pluggySecret: "teste",
    },
    lancamentos: [
      {
        id: "legado",
        data: "2025-08-01",
        hora: "",
        fonte: "uber99",
        valor: "90,20",
        nota: "Folha antiga",
        estado: "confirmado",
      },
      {
        id: "2",
        data: "2025-08-01",
        hora: "23:50",
        fonte: "bolo",
        valor: 10,
        nota: "",
        estado: "confirmado",
        vendaId: "v",
      },
    ],
    vendasBolo: [
      {
        id: "v",
        data: "2025-08-01",
        hora: "23:50",
        qtd: "1",
        valor: 10,
        pagamento: "dinheiro",
        estado: "confirmada",
      },
    ],
    pix: [
      {
        id: "p",
        data: "2025-08-02",
        valor: "30",
        restante: "15,75",
        hora: "00:11",
      },
    ],
    dias: { "2025-08-01": { km: "142", horas: "7.25" } },
    horasMes: { "2025-08": "156" },
    kmMes: { "2025-08": "2200" },
    contas: [{ id: "c", nome: "Teste", saldo: "-9,30" }],
    cartoes: [{ id: "k", vencDia: "31", nome: "Teste", fatura: "27" }],
    compromissos: [
      {
        id: "a",
        nome: "Parcela",
        tipo: "despesa",
        valor: 40,
        vencDia: 12,
        parcelasTotal: "5",
        inicioCiclo: "2025-08",
      },
    ],
    investimentos: [{ id: "i", valor: 15, nome: "Reserva" }],
    historico: [{ mes: "2025-07", total: 1200, km: "321", dias: 12 }],
    anos: { 2024: { total: "3500", dias: 21, km: 220 } },
    anoExtra: [{ ano: 2025, total: 300, km: 120, dias: 1 }],
    recordesBase: [{ escopo: 2025, tipo: "diaria_uber", valor: "305" }],
    apagados: ["apagado"],
  };
  const semanal = structuredClone(completo);
  Object.assign(semanal.settings, {
    modoPlano: "semana",
    folgasSemana: ["1"],
    testeExtraFolga: "true",
    produtoAtivo: false,
  });
  const basico = {
    settings: { produtoAtivo: false },
    lancamentos: [
      {
        id: "so-uber",
        data: "2025-08-06",
        valor: 100,
        estado: "confirmado",
        fonte: "uber",
      },
    ],
  };
  for (const [i, p] of [completo, semanal, basico].entries()) {
    const s = normalizar(p);
    conferir(
      !s.revisaoLegado && !s.settings.pluggySecret && !s.settings.fontes,
      "compatibilidade",
    );
    if (i !== 2)
      conferir(
        s.lancamentos[0].fonte === "uber99" &&
          s.lancamentos[0].valor === 90.2 &&
          s.pix[0].restante === 15.75 &&
          s.contas[0].saldo === -9.3 &&
          s.kmMes["2025-08"] === 2200,
        "tipos legados",
      );
    if (i === 1)
      conferir(
        s.settings.testeExtraFolga && s.settings.folgasSemana[0] === 1,
        "plano semanal",
      );
    const misto = structuredClone(p);
    misto.lancamentos.push(null, {
      id: "ruim",
      data: "2025-02-31",
      valor: 80,
      fonte: "uber",
    });
    misto.recordesBase = [{ escopo: "eterno", tipo: "mes", valor: 55 }];
    misto.dias = { "2025-02-10": { horas: "?", km: "10" } };
    misto.cartoes = "inválido";
    const reparado = normalizar(misto);
    conferir(
      reparado.lancamentos.length === p.lancamentos.length &&
        reparado.dias["2025-02-10"].km === 10 &&
        reparado.revisaoLegado.length === 5,
      "isolamento de campos",
    );
    conferir(iguais(reparado, normalizar(reparado)), "reabertura sem duplicar");
  }
  const anterior = normalizar({
    settings: { ativas: { uber: true, bolo: false } },
  });
  const alterado = normalizar({ settings: { ativas: { uber: true } } });
  const novo = normalizar({
    settings: { ativas: { uber: false, bolo: false } },
  });
  for (const [local, remoto] of [
    [alterado, novo],
    [novo, alterado],
  ]) {
    conferir(
      iguais(fundirEstados(local, remoto, anterior).settings.ativas, {
        uber: false,
      }),
      "chave removida",
    );
  }
};
