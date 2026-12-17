() => {
  const check = (cond, m) => {
    if (!cond) throw Error(m);
  };
  const original = S,
    ui = structuredClone(UI),
    banco = bancoPendentes;
  try {
    S = estadoVazio();
    bancoPendentes = [];
    const data = "2025-08-12";
    const recorde = calcRecordes([{ data, fonte: "uber", total: 45 }], [], {}, [
      { mes: "2025-08", total: 900, km: 300 },
    ]);
    check(
      recorde.geral.mes.valor === 45 && !recorde.geral.perKm,
      "guarda do recorde e km",
    );
    const venda = (valor, hora) => ({
      id: uid(),
      data,
      valor,
      hora,
      qtd: 1,
      estado: "aguardando",
      pagamento: "pix",
    });
    S.vendasBolo = [venda(8, "10:01"), venda(6, "10:02"), venda(2, "10:03")];
    const pix = { id: uid(), data, valor: 10, restante: 10, hora: "10:00" };
    S.pix = [pix];
    tentarCasamentoParaPix(pix);
    check(
      pix.restante === 2 && S.vendasBolo[2].estado === "aguardando",
      "parar no primeiro saldo insuficiente",
    );
    pix.hora = "00:10";
    check(!tentarCasamento(venda(2, "23:50")), "não atravessar meia-noite");
    S = estadoVazio();
    S.pix = [{ id: "editar", data, valor: 100, restante: 100 }];
    aplicarPartePix(S.pix[0], "uber", 60);
    editarLancamento(S.lancamentos[0].id);
    $("#eValor").value = "90";
    $("#eSalvar").click();
    check(S.pix[0].restante === 10, "saldo após edição");
    editarLancamento(S.lancamentos[0].id);
    $("#eValor").value = "110";
    $("#eSalvar").click();
    check(
      S.pix[0].restante === 10 && S.lancamentos[0].valor === 90,
      "excesso bloqueado",
    );
    fecharTudo();
    S = estadoVazio();
    UI.dia = data;
    irPara("hoje");
    $("#tela-hoje .vazio button").click();
    check($("#folha.aberto"), "ação do dia");
    fecharTudo();
    irPara("contas");
    for (const id of ["addConta", "addCartao", "addInv", "addComp"]) {
      $("#tela-contas .vazio [data-acionar=" + id + "]").click();
      check($("#modal.aberto"), "formulário " + id);
      fecharTudo();
    }
    formCartao(null);
    $("#fNome").value = "Estorno";
    $("#fFat").value = "-25.47";
    $("#fSalvar").click();
    check(S.cartoes[0].fatura === -25.47, "crédito na fatura");
    S = estadoVazio();
    irPara("lancamentos");
    filtro.busca = "xx";
    render();
    $("#tela-lancamentos .vazio [data-acionar=limpa]").click();
    check(!filtro.busca, "limpar filtro");
    irPara("metas");
    $("#tela-metas .vazio [data-acionar=editMeta]").click();
    check($("#modal.aberto"), "definir meta");
    fecharTudo();
    irPara("recordes");
    check($("#tela-recordes .vazio button"), "ação de recordes");
    UI.cal = { nivel: "mes", mes: "2025-08", ano: "2025" };
    irPara("calendario");
    $("#tela-calendario .vazio button").click();
    check(
      document.activeElement?.dataset.cal === "dia:2025-08-01",
      "ir para a grade",
    );
    $("#avisos").click();
    check($("#modal .vazio button"), "ação de avisos");
    fecharTudo();
    importarJSON({
      transactions: [{ amount: "1.234,56", date: data, category: "Uber" }],
      bankAccounts: [{ balance: "-1.234,56" }],
      records: [{ kind: "diaria_total", amount: "1.234,56" }],
    });
    check(
      S.lancamentos[0].valor === 1234.56 &&
        S.contas[0].saldo === -1234.56 &&
        S.recordesBase[0].valor === 1234.56,
      "importação brasileira",
    );
    for (const el of $$(".vazio"))
      check(
        el.querySelector("svg") && el.querySelector("button"),
        "estado sem ícone ou ação",
      );
  } finally {
    fecharTudo();
    S = original;
    bancoPendentes = banco;
    Object.assign(UI, ui);
    guardar();
    render();
  }
};
