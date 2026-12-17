async () => {
  const check = (ok, msg) => {
    if (!ok) throw Error(msg);
  };
  for (const valor of [60, 100]) {
    const base = estadoVazio(),
      data = "2025-08-12";
    base.pix = [
      { id: "pix01", valor: 100, restante: 100, hora: "10:00", data },
    ];
    S = structuredClone(base);
    aplicarPartePix(S.pix[0], "uber", valor);
    registro.estado = structuredClone(S);
    S = structuredClone(base);
    baseSync = structuredClone(base);
    aplicarPartePix(S.pix[0], "f99", valor);
    S.lancamentos.push({
      data,
      fonte: "outros",
      id: "avulso",
      valor: 30,
      estado: "confirmado",
    });
    guardar();
    await sincronizarEntrada();
    check(
      somaDia(data).entrou === valor + 30 &&
        registro.estado.lancamentos.length === 2,
      "duplicação de ganhos",
    );
    check((S.pix[0]?.restante ?? 0) === 100 - valor, "saldo duplicado");
    check(
      S.revisaoLegado.some((r) => r.campo === "conciliacao"),
      "alternativa preservada",
    );
    await sincronizarEntrada();
    check(somaDia(data).entrou === valor + 30, "reabertura");
  }
  const base = estadoVazio();
  const receber = (id) => ({
    ...base,
    lancamentos: [
      {
        id,
        vendaId: "mesma",
        valor: 50,
        fonte: "bolo",
        estado: "confirmado",
        data: "2025-08-01",
      },
    ],
  });
  check(
    fundirEstados(receber("a"), receber("b"), base).lancamentos.length === 1,
    "venda duplicada",
  );
  S = estadoVazio();
  S.pix = [{ id: "p", data: "2025-09-01", valor: 100, restante: 100 }];
  aplicarPartePix(S.pix[0], "uber", 60);
  const parcial = structuredClone(S);
  const parte = S.lancamentos[0];
  corrigirPartePix(parte, 0);
  registarApagado(parte.id);
  S.lancamentos = [];
  const excluida = S;
  S = structuredClone(parcial);
  aplicarPartePix(S.pix[0], "f99", 40);
  for (const [a, b] of [
    [S, excluida],
    [excluida, S],
  ]) {
    const resultado = fundirEstados(a, b, parcial);
    check(
      resultado.lancamentos.reduce((t, l) => t + l.valor, 0) +
        (resultado.pix[0]?.restante || 0) ===
        100,
      "exclusão concorrente",
    );
    check(resultado.revisaoLegado?.length === 1, "revisar exclusão");
  }
  clearTimeout(timerUpload);
};
