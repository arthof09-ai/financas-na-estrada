async () => {
  const anterior = sb,
    pend = pendente;
  let escrita = 0,
    erro = "42501",
    tx = {
      id: "x",
      valor: 93.12,
      descricao: "Crédito",
      data: "2025-08-07",
      estado: "pendente",
    };
  bancoPendentes = [tx];
  sb = {
    rpc: async (nome) =>
      nome === "dono_resumo"
        ? { data: [{ total_mes: 93.12 }] }
        : { error: { code: erro } },
    from: (t) => {
      if (t !== "transacoes_banco") throw Error(t);
      let dados = null;
      return {
        update(v) {
          dados = v;
          return this;
        },
        eq() {
          return this;
        },
        select() {
          return this;
        },
        maybeSingle() {
          if (dados) {
            if (tx.estado !== "pendente") return { data: null };
            escrita++;
            Object.assign(tx, dados);
          }
          return { data: tx };
        },
      };
    },
  };
  try {
    await confirmarTxBanco(tx.id);
    if (escrita || !bancoPendentes.length) throw Error("Permissão ignorada");
    erro = "PGRST202";
    const r = await dadosDesenvolvedor();
    if (!r.legado || r.data[0].total_mes !== 93.12) throw Error("Resumo");
    await confirmarTxBanco(tx.id);
    const l = S.lancamentos.find((l) => l.bancoTxId === "x");
    if (!l || l.id !== tx.lancamento_id || escrita !== 1 || l.data !== tx.data)
      throw Error("Ponte");
    anotarBanco(tx.id, l);
    await retomarBanco39();
    if (S.lancamentos.filter((x) => x.bancoTxId === "x").length !== 1)
      throw Error("Duplicado");
  } finally {
    clearTimeout(timerUpload);
    sb = anterior;
    pendente = pend;
  }
};
