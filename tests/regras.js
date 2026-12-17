() => {
  const check = (ok, msg) => {
    if (!ok) throw Error(msg);
  };
  const anterior = S,
    ui = structuredClone(UI);
  try {
    S = estadoVazio();
    const mes = "2025-08",
      data = mes + "-12";
    const add = (fonte, valor, deFonte) => {
      S.lancamentos.push({
        id: uid(),
        data,
        fonte,
        valor,
        deFonte,
        estado: "confirmado",
      });
      cacheDados = null;
    };
    check(
      blocoRecorde("Geral", {
        porFonte: { uber99: { valor: 22, ref: data } },
      }).includes("Uber/99 (antes da separação)"),
      "rótulo legado",
    );
    S.historico = [{ mes, total: 800, km: 400, dias: 4 }];
    add("ajuste", 8, "f99");
    check(
      !totalDiaFonte(data).f99 && somaDia(data).entrou === -8,
      "tirada sem fonte ativa",
    );
    check(
      detalheMesDados(mes).total === 800 &&
        recordesAtuais().geral.perKm.valor === 2,
      "só ajuste",
    );
    add("uber", 30);
    add("f99", 5);
    check(
      somaDia(data).entrou === 27 && !totalMesFonte(mes).f99,
      "sem negativos",
    );
    check(
      !detalheMesDados(mes).km && !recordesAtuais().geral.perKm,
      "não herdar km",
    );
    S.dias[data] = { km: 9 };
    check(
      semana(data).includes(fmt(3)) && !detalheMesDados(mes).km,
      "taxa semanal isolada",
    );
    S.kmMes[mes] = 6;
    check(
      recordesAtuais().geral.perKm.valor === 4.5 && resumoAno("2025").km === 6,
      "contador mensal",
    );
    UI.cal = { nivel: "ano", ano: "2025" };
    renderCalendario();
    check(
      $("#tela-calendario").textContent.includes("R$/km do ano") &&
        $("#tela-calendario").textContent.includes(fmt(4.5)),
      "taxa anual",
    );
    add("f99", 12);
    check(totalDiaFonte(data).f99 === 9, "ordem do ajuste");
    UI.dia = data;
    UI.secao = "hoje";
    S.settings.ativas = { pirulito: false };
    S.settings.produtoAtivo = false;
    S.pix = [{ id: "pix", data, valor: 15, restante: 15, hora: "" }];
    classificarPix("pix");
    check(
      $("#modal [data-f=pirulito]") &&
        $("#modal [data-f=bolo]") &&
        !$("#modal [data-f=hforte]"),
      "classificação",
    );
    dividirPix("pix");
    check($("#modal [data-parte=pirulito]"), "divisão");
    editarLancamento(S.lancamentos[1].id);
    check($("#eFonte option[value=pirulito]"), "edição");
    editarLancamento(S.lancamentos[0].id);
    check($("#eDeFonte option[value=pirulito]"), "edição ajuste");
    fecharModal();
    folhaValor("ajuste");
    check($("#vDeFonte option[value=pirulito]"), "tirada");
    folhaBolo();
    check($("#bHora").value === "12:00", "hora da venda");
    $("#bForma [data-forma=pix]").click();
    $("#fConf").click();
    check(
      S.pix[0].restante === 5 && S.vendasBolo.at(-1).estado === "casada",
      "Pix legado sem hora",
    );
    folhaPix();
    check($("#pHora").value === "12:00", "hora do Pix");
    $("#pHora").value = "";
    $("#pValor").value = "17";
    $("#fConf").click();
    check(S.pix.at(-1).hora === "12:00", "Pix no passado sem bloqueio");
    folhaBolo();
    $("#bHora").value = "";
    $("#fConf").click();
    check(
      S.vendasBolo.at(-1).hora === "12:00",
      "venda no passado sem bloqueio",
    );
  } finally {
    fecharTudo();
    S = anterior;
    Object.assign(UI, ui);
    guardar();
    render();
  }
};
