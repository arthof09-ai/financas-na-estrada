// Revisão 11 · compras dos cartões, item a item, para a gestão de gastos.
// A ponte guarda cada transação de cartão em compras_cartao: insere a nova e
// atualiza a que já existe (estado, fatura, parcela). Nunca apaga nada.

type Linha = Record<string, any>;

// Data e hora como o banco informou, no fuso de Recife. Sem hora quando o
// banco não a dá: só data (AAAA-MM-DD), meia-noite UTC ou meia-noite local.
export function dataEHora(iso: unknown): { data: string; hora: string | null } {
  const s = String(iso ?? "");
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return { data: s, hora: null };
  const ms = Date.parse(s);
  if (isNaN(ms)) return { data: s.slice(0, 10), hora: null };
  const utc = new Date(ms).toISOString();
  if (/T00:00:00\.000Z$/.test(utc)) return { data: utc.slice(0, 10), hora: null };
  const local = new Date(ms - 3 * 3600000).toISOString();
  if (local.slice(11, 19) === "00:00:00")
    return { data: local.slice(0, 10), hora: null };
  return { data: local.slice(0, 10), hora: local.slice(11, 16) };
}

const inteiro = (v: unknown) => {
  const n = Number(v);
  return v != null && v !== "" && Number.isInteger(n) && n > 0 ? n : null;
};
const numero = (v: unknown) => {
  const n = Number(v);
  return v != null && v !== "" && Number.isFinite(n) ? Math.abs(n) : null;
};

// Uma transação de cartão da Pluggy na forma da tabela. Devolve null quando
// falta o mínimo (id, valor, data); nada é inventado.
export function compraDaPluggy(
  t: Linha,
  conta: Linha,
  item: Linha,
  faturas: Linha[],
  agora: number,
): Linha | null {
  const valor = Number(t?.amount);
  if (!t?.id || !Number.isFinite(valor)) return null;
  const { data, hora } = dataEHora(t.date);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return null;
  const m = t.creditCardMetadata ?? {};
  const fatura = m.billId
    ? faturas.find((f) => f?.id === m.billId)
    : undefined;
  const vencimento = fatura?.dueDate ? dataEHora(fatura.dueDate).data : null;
  const compra = m.purchaseDate ? dataEHora(m.purchaseDate).data : null;
  const comerciante = t.merchant?.name || t.merchant?.businessName || null;
  return {
    id: String(t.id),
    user_id: item.user_id,
    item_id: item.item_id,
    account_id: conta.id,
    data,
    hora,
    valor: Math.abs(valor),
    tipo: typeof t.type === "string" ? t.type : "",
    status: typeof t.status === "string" ? t.status : "",
    descricao: typeof t.description === "string" ? t.description : "",
    comerciante: typeof comerciante === "string" ? comerciante : null,
    categoria_banco:
      typeof t.category === "string" && t.category.trim() ? t.category : null,
    parcela: inteiro(m.installmentNumber),
    total_parcelas: inteiro(m.totalInstallments),
    valor_total: numero(m.totalAmount),
    data_compra: compra && /^\d{4}-\d{2}-\d{2}$/.test(compra) ? compra : null,
    fatura_id: typeof m.billId === "string" && m.billId ? m.billId : null,
    fatura_vencimento:
      vencimento && /^\d{4}-\d{2}-\d{2}$/.test(vencimento) ? vencimento : null,
    atualizado_em: new Date(agora).toISOString(),
  };
}

// Janela de busca de um cartão: o histórico inteiro que a Pluggy guardar
// (até 366 dias) enquanto o cartão não tem compras guardadas; depois, 90
// dias, que cobrem parcelas lançadas e mudanças de estado e de fatura.
// Sem a tabela (servidor ainda não migrado), null: segue só o extrato.
export async function janelaCompras(
  sb: any,
  usuario: string,
  conta: string,
  agora: number,
): Promise<string | null> {
  try {
    const { data, error } = await sb
      .from("compras_cartao")
      .select("id")
      .eq("user_id", usuario)
      .eq("account_id", conta)
      .limit(1);
    if (error) return null;
    const dias = data?.length ? 90 : 366;
    return new Date(agora - dias * 86400000).toISOString().slice(0, 10);
  } catch {
    return null;
  }
}

// Insere ou atualiza; nunca apaga. Devolve quantas linhas foram gravadas.
export async function guardarCompras(sb: any, linhas: Linha[]) {
  let gravadas = 0;
  for (let i = 0; i < linhas.length; i += 200) {
    const parte = linhas.slice(i, i + 200);
    const res = await sb
      .from("compras_cartao")
      .upsert(parte, { onConflict: "id" })
      .select("id");
    if (res.error) throw Error("falha ao guardar compras do cartão");
    gravadas += res.data?.length ?? parte.length;
  }
  return gravadas;
}
