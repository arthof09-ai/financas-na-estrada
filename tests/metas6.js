() => {
  const ok = (cond, t) => {
    if (!cond) throw Error(t);
  };
  const anterior = S;
  try {
    const reiniciar = () => {
      S = estadoVazio();
      S.settings.metaMes = 12000;
      S.settings.diasPlanejados = 24;
      S.settings.folgasPorSemana = 2;
    };
    const somar = (data, valor, fonte = "uber") => {
      S.lancamentos.push({
        id: uid(),
        data,
        valor,
        fonte,
        estado: "confirmado",
      });
      cacheDados = null;
    };
    reiniciar();
    const hoje = "2026-12-16";
    somar("2026-12-11", 11000);
    somar("2026-12-14", 100);
    somar("2026-12-15", 400);
    somar("2026-12-17", 9000);
    let m = prazosMeta(hoje);
    ok(
      m.diaria === 500 && m.saldoMes > 0 && m.saldoSemana < 0,
      "mês positivo e semana atrasada",
    );
    ok(
      m.trabalhados === 1 && m.restantes === 4 && m.alvoHoje === 552.42,
      "corte de 100, folgas e data futura",
    );
    somar(hoje, 200);
    m = prazosMeta(hoje);
    ok(
      m.faltaHoje === 352.42 &&
        m.alvoHoje === 552.42 &&
        m.faltaSemana === 2009.68,
      "descontar uma vez",
    );
    somar(hoje, 400);
    m = prazosMeta(hoje);
    ok(
      !m.faltaHoje &&
        m.saldoHoje > 0 &&
        m.faltaSemana &&
        linhasMetas(m).includes("na semana"),
      "cota feita mas semana pendente",
    );
    reiniciar();
    somar("2026-12-11", 11000);
    somar(hoje, 8, "ajuste");
    m = prazosMeta(hoje);
    ok(m.faltaRitmo === 0 && m.saldoMes === 4492, "ajuste sem atraso fictício");
    reiniciar();
    Object.assign(S.settings, {
      modoPlano: "semana",
      folgasSemana: [1],
      testeExtraFolga: true,
    });
    somar("2026-12-14", 500);
    m = prazosMeta("2026-12-14");
    ok(
      m.extraHoje &&
        m.ganhoHoje === 500 &&
        linhasMetas(m).includes("Próxima jornada"),
      "valor do extra",
    );
    m = prazosMeta("2026-12-15");
    ok(
      m.restantes === 6 && m.alvoHoje === 451.61,
      "extra não consome cota regular",
    );
    reiniciar();
    somar("2026-12-14", 3000);
    m = prazosMeta(hoje);
    ok(
      m.faltaMes > 0 &&
        m.faltaSemana === 0 &&
        linhasMetas(m).includes("Semana coberta"),
      "semana adiantada, mês atrás",
    );
    reiniciar();
    for (let i = 0; i < 5; i++) somar(somaDias("2026-12-14", i), 200);
    m = prazosMeta("2026-12-20");
    ok(
      !m.restantes && m.faltaHoje === m.faltaSemana && m.faltaHoje > 0,
      "sem jornadas restantes",
    );
    reiniciar();
    somar("2026-11-30", 200);
    m = prazosMeta("2026-12-01");
    ok(
      m.antes === 200 && m.trabalhados === 1 && !m.ganhoMes,
      "semana entre meses",
    );
    const html = document.createElement("div");
    somar("2026-12-01", 375);
    somar("2026-12-06", 200);
    somar("2026-12-07", 111);
    html.innerHTML = semanasDoMes("2026-12", false, "2026-12-01");
    ok(
      html.querySelector(".valor-pos").textContent === fmt(575) &&
        html.querySelectorAll(".dia-semana").length === 6,
      "subtotal nos limites",
    );
    const c = { vencimento: "2027-01-03", vencDia: 3, pagoCiclo: "2026-12" };
    ok(
      vencimentoCartao(c, "2026-12-31").dias === 3 &&
        !vencimentoCartao(c, "2026-12-31").pago,
      "fatura de janeiro",
    );
    for (const fatura of [0, -28, 32]) {
      S.cartoes = [
        { id: "k", nome: "Teste", vencimento: hojeISO(), ponteId: "k", fatura },
      ];
      ok(
        avisosVencimento().length === Number(fatura > 0),
        "só cobrar se houver valor devido",
      );
      renderContas();
      ok(
        !!$("[data-paga-cartao]") === fatura > 0 && !!$("[data-edit-cartao]"),
        "manter edição sem cobrança",
      );
    }
    c.pagoCiclo = "2027-01";
    ok(vencimentoCartao(c, "2026-12-31").pago, "paga antecipada");
  } finally {
    S = anterior;
    cacheDados = null;
  }
};
