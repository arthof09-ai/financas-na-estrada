import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import {
  aplicarCarteira,
  chaveProduto,
  conectorValido,
  DONO,
  origensDoLote,
  type Item,
  type Carteira,
} from "./carteira.ts";
import { reconhecerBanco, semAgregador } from "../_shared/bancos.js";
import { compraDaPluggy, guardarCompras, janelaCompras } from "./compras.ts";

// REGRA DO DONO (30/11/2026): a diária vira às 04:00, não à meia-noite — quem trabalha
// na pernoite (até às 2h/3h) ainda está na diária do dia anterior; o dia seguinte só
// começa a contar a partir das 04:00. Converte o instante da Pluggy (UTC) para a data
// da diária no Recife (UTC-3, sem horário de verão desde 2019).
function dataDiaria(iso: string): string {
  const ms = new Date(iso).getTime();
  if (isNaN(ms)) return String(iso).slice(0, 10);
  const recife = new Date(ms - 3 * 3600 * 1000);
  if (recife.getUTCHours() < 4) recife.setUTCDate(recife.getUTCDate() - 1);
  return recife.toISOString().slice(0, 10);
}

function fonteSugerida(banco: string, tipo: string, descricao: string): string {
  const d = (descricao || "").toUpperCase();
  if (tipo !== "CREDIT") return "gasto";
  if (/\bH[.\s-]*FORTE\b/.test(d)) return "hforte";
  if (reconhecerBanco({ banco }).arquivo === "digio") return "uber"; // Uber Conta: o que entra é repasse da Uber
  if (d.includes("UBER")) return "uber";
  if (d.includes("99PAY") || d.includes("99 ")) return "f99";
  if (d.includes("PIX")) return "pix";
  return "outros";
}

// A API paginada usa page/totalPages para produtos e cursores para movimentos.
type Get = (path: string) => Promise<any>;
async function listar(get: Get, produto: string, chave: string, id: string) {
  const linhas = [];
  for (let page = 1; page <= 100; page++) {
    const qs = new URLSearchParams({ [chave]: id, page: String(page) });
    const r = await get("/" + produto + "?" + qs);
    if (!Array.isArray(r.results))
      throw Error(produto + " sem resultados válidos");
    linhas.push(...r.results);
    if (!r.totalPages || page >= r.totalPages) return linhas;
  }
  throw Error("paginação incompleta em " + produto);
}
// Conta sem instituição identificada: reaproveitar o rótulo já gravado nos
// movimentos dela somente se casar com o catálogo (preserva a instituição
// mesmo depois de o cadastro da conta ser excluído no aplicativo).
async function rotuloAnterior(sb: Banco, usuario: string, conta: string) {
  try {
    const { data, error } = await sb
      .from("transacoes_banco")
      .select("banco")
      .eq("user_id", usuario)
      .eq("account_id", conta)
      .order("criado_em", { ascending: false })
      .limit(20);
    if (error) return "";
    for (const l of data ?? [])
      if (reconhecerBanco({ banco: l.banco }).arquivo) return String(l.banco);
  } catch {
    // Sem histórico legível, o movimento entra sem instituição.
  }
  return "";
}
export type Aviso = {
  id: string;
  data: string;
  valor: number;
  pendente?: boolean;
  entregues?: Record<string, boolean>;
};
type Banco = SupabaseClient;
type Notificar = (
  usuario: string,
  avisos: Aviso[],
) => Promise<{ enviados: number; falhas: number }>;

// Reaplica apenas o lote da ponte sobre a revisão mais recente. Nunca faz
// upsert cego de estados, nem inicia um estado vazio em caso de falha de leitura.
async function gravar(
  sb: Banco,
  usuario: string,
  alterar: (estado: Record<string, any>) => {
    novos: Aviso[];
    locais: string[];
  },
) {
  for (let i = 0; i < 4; i++) {
    const { data, error } = await sb
      .from("estados")
      .select("estado,atualizado_em")
      .eq("user_id", usuario)
      .maybeSingle();
    if (
      error ||
      !data?.estado ||
      typeof data.estado !== "object" ||
      Array.isArray(data.estado)
    )
      throw Error("estado indisponível");
    const estado = structuredClone(data.estado);
    const resultado = alterar(estado);
    if (JSON.stringify(estado) !== JSON.stringify(data.estado)) {
      const res = await sb
        .from("estados")
        .update({ estado, atualizado_em: new Date().toISOString() })
        .eq("user_id", usuario)
        .eq("atualizado_em", data.atualizado_em)
        .select("user_id")
        .maybeSingle();
      if (res.error) throw Error("falha ao atualizar carteira");
      if (!res.data) continue;
    }
    return resultado;
  }
  throw Error("estado mudou durante a sincronização");
}
export async function puxar(
  sb: Banco,
  get: Get,
  itens: Item[],
  notificar: Notificar,
  agora = Date.now(),
) {
  const desde = new Date(agora - 45 * 86400000).toISOString().slice(0, 10);
  const hoje = new Date(agora - 3 * 3600000).toISOString().slice(0, 10);
  let novas = 0,
    corrigidas = 0,
    rotulos = 0,
    comprasGravadas = 0,
    enviados = 0;
  const porBanco: Record<string, number> = {};
  const erros: string[] = [];
  for (const item of itens) {
    const lote: Carteira = { ...item, contas: [], investimentos: [] };
    // O conector só identifica a instituição quando casa com o catálogo.
    // Um agregador (Meu Pluggy) reúne vários bancos e nunca é instituição.
    // O nome do produto pode conter outra marca (por exemplo, o emissor de
    // um título). Não interromper saldos e movimentos se faltarem metadados.
    try {
      const vinculo = await get("/items/" + encodeURIComponent(item.item_id));
      const nome = vinculo?.connector?.name;
      if (vinculo?.id === item.item_id && conectorValido(nome))
        lote.instituicaoPonte = conectorValido(nome);
    } catch {
      // Sem conector: a instituição vem do produto, do cadastro ligado ou do
      // banco do item, sempre validada (carteira.ts, origensDoLote).
    }
    const avisos: Aviso[] = [];
    const erro = (e: unknown) =>
      erros.push(
        (semAgregador(item.banco) || "Ponte") +
          " · " +
          (e instanceof Error ? e.message : "erro na ponte"),
      );
    const pertence = (x: any) =>
      x.id && (!x.itemId || x.itemId === item.item_id);
    try {
      lote.contas = (
        await listar(get, "accounts", "itemId", item.item_id)
      ).filter(pertence);
    } catch (e) {
      erro(e);
    }
    try {
      lote.investimentos = (
        await listar(get, "investments", "itemId", item.item_id)
      ).filter(pertence);
    } catch (e) {
      erro(e);
    }
    // Instituição de cada conta para rotular os movimentos. Leitura sem
    // gravação; a carteira é recalculada sobre a revisão mais recente.
    let atual: Record<string, any> = {};
    try {
      const { data } = await sb
        .from("estados")
        .select("estado")
        .eq("user_id", item.user_id)
        .maybeSingle();
      if (data?.estado && typeof data.estado === "object") atual = data.estado;
    } catch {
      // Sem a carteira, os dados do produto e do item ainda identificam.
    }
    const origens = origensDoLote(atual, lote);
    const doItem = reconhecerBanco({ banco: semAgregador(item.banco) });
    for (const conta of lote.contas) {
      if (!["BANK", "CREDIT"].includes(conta.type)) continue;
      const origem = origens.get(chaveProduto(conta, false));
      // Mesmo banco do item: manter o rótulo cadastrado (por exemplo, o COMPE).
      let rotulo = origem
        ? (origem.arquivo || origem.nome) === (doItem.arquivo || doItem.nome)
          ? semAgregador(item.banco)
          : origem.nome
        : "";
      if (!rotulo) rotulo = await rotuloAnterior(sb, item.user_id, conta.id);
      if (conta.type === "CREDIT") {
        try {
          conta.faturas = await listar(get, "bills", "accountId", conta.id);
        } catch (e) {
          erro(e);
        }
      }
      // Revisão 11: no cartão, a mesma consulta alimenta as compras item a
      // item (janela maior); o extrato a confirmar continua com 45 dias.
      const desdeCompras =
        conta.type === "CREDIT"
          ? await janelaCompras(sb, item.user_id, conta.id, agora)
          : null;
      const inicio =
        desdeCompras && desdeCompras < desde ? desdeCompras : desde;
      const compras: any[] = [];
      try {
        let after: string | null = null;
        const cursores = new Set<string>();
        do {
          const qs = new URLSearchParams({
            accountId: conta.id,
            dateFrom: inicio,
          });
          if (after) qs.set("after", after);
          const pagina = await get("/v2/transactions?" + qs);
          const daConta = pagina.results.filter(
            (t: any) => t.id && (!t.accountId || t.accountId === conta.id),
          );
          if (desdeCompras)
            for (const t of daConta) {
              const c = compraDaPluggy(t, conta, item, conta.faturas ?? [], agora);
              if (c) compras.push(c);
            }
          const movimentos = daConta
            .filter(
              (t: any) =>
                inicio === desde || String(t.date ?? "").slice(0, 10) >= desde,
            )
            .map((t: any) => ({
              id: t.id,
              user_id: item.user_id,
              item_id: item.item_id,
              account_id: conta.id,
              banco: rotulo,
              data: dataDiaria(t.date),
              valor: t.amount,
              descricao: t.description ?? "",
              tipo: t.type ?? "",
              fonte_sugerida: fonteSugerida(
                rotulo,
                t.type ?? "",
                t.description ?? "",
              ),
            }));
          const pendentes = new Set(
            pagina.results
              .filter((t: any) => t.status === "PENDING")
              .map((t: any) => t.id),
          );
          const daEmpresa = (l: any) =>
            item.user_id === DONO &&
            conta.type === "BANK" &&
            l.tipo === "CREDIT" &&
            l.fonte_sugerida === "hforte" &&
            l.valor > 0;
          // O valor provisório de H.Forte pode mudar no fechamento. Só disponibilizar o definitivo para conciliação.
          const linhas = movimentos.filter((l: any) => {
            if (!daEmpresa(l) || !pendentes.has(l.id)) return true;
            avisos.push({
              id: l.id,
              data: l.data,
              valor: l.valor,
              pendente: true,
            });
            return false;
          });
          if (linhas.length) {
            const ins = await sb
              .from("transacoes_banco")
              .upsert(linhas, { onConflict: "id", ignoreDuplicates: true })
              .select("id");
            if (ins.error) throw Error("falha ao guardar movimentos");
            const ids = new Set((ins.data ?? []).map((x: any) => x.id));
            novas += ids.size;
            const chaveBanco = rotulo || semAgregador(item.banco) || "Sem instituição";
            porBanco[chaveBanco] = (porBanco[chaveBanco] ?? 0) + ids.size;
            for (const l of linhas)
              if (daEmpresa(l))
                avisos.push({ id: l.id, data: l.data, valor: l.valor });
            // A correção da jornada só vale para pendentes do próprio usuário.
            for (let i = 0; i < linhas.length; i += 60) {
              const datas = new Map(
                linhas.slice(i, i + 60).map((x: any) => [x.id, x.data]),
              );
              const atuais = await sb
                .from("transacoes_banco")
                .select("id,data,banco")
                .eq("user_id", item.user_id)
                .eq("estado", "pendente")
                .in("id", [...datas.keys()]);
              if (atuais.error) throw Error("falha ao conferir datas");
              for (const a of atuais.data ?? []) {
                const certa = datas.get(a.id) as string | undefined;
                const mudar: Record<string, string> = {};
                if (certa && certa !== a.data) mudar.data = certa;
                // Rótulo antigo fora do catálogo (por exemplo, o agregador)
                // dá lugar à instituição identificada desta conta.
                if (
                  rotulo &&
                  a.banco !== rotulo &&
                  !reconhecerBanco({ banco: a.banco }).arquivo &&
                  reconhecerBanco({ banco: rotulo }).nome
                )
                  mudar.banco = rotulo;
                if (!Object.keys(mudar).length) continue;
                const res = await sb
                  .from("transacoes_banco")
                  .update(mudar)
                  .eq("user_id", item.user_id)
                  .eq("id", a.id)
                  .eq("estado", "pendente");
                if (res.error) erro(Error("falha na correção de movimento"));
                else {
                  if (mudar.data) corrigidas++;
                  if (mudar.banco) rotulos++;
                }
              }
            }
          }
          const next = pagina.next;
          after =
            next && next.includes("?")
              ? new URL(next, "https://api.pluggy.ai").searchParams.get("after")
              : next;
          if (after) {
            if (cursores.has(after) || cursores.size >= 100)
              throw Error("cursor de movimentos inválido");
            cursores.add(after);
          }
        } while (after);
      } catch (e) {
        erro(e);
      }
      // Compras recebidas são guardadas mesmo se a paginação falhar depois.
      if (compras.length)
        try {
          comprasGravadas += await guardarCompras(sb, compras);
        } catch (e) {
          erro(e);
        }
    }
    try {
      const { novos, locais } = await gravar(sb, item.user_id, (estado) => {
        const locais: string[] = [],
          novos: Aviso[] = [];
        aplicarCarteira(estado, lote, hoje, locais);
        if (lote.user_id === DONO) {
          const inicio = (estado.inicioAvisosHForte ??= dataDiaria(
            new Date(agora - 48 * 3600000).toISOString(),
          ));
          for (const a of avisos) {
            const mapa = (estado.avisosHForte ??= {});
            const k = "tx-" + a.id;
            const anterior = mapa[k];
            if (a.pendente) {
              if (!anterior) mapa[k] = { aguardando: true };
              continue;
            }
            if (!anterior && a.data < inicio) continue; // não notificar a carga histórica
            if (!anterior || anterior.aguardando)
              mapa[k] = { data: a.data, valor: a.valor };
            const aviso = mapa[k];
            if (aviso.visto || aviso.enviado || aviso.reserva > agora) continue;
            // Reserva curta sob comparação de revisão evita dois crons em paralelo.
            aviso.reserva = agora + 300000;
            novos.push({ ...a, entregues: { ...aviso.entregues } });
          }
        }
        return { locais, novos };
      });
      erros.push(...locais);
      if (novos.length) {
        const res = await notificar(item.user_id, novos);
        enviados += res.enviados;
        if (res.falhas)
          erro(Error("falha de envio em " + res.falhas + " inscrição(ões)"));
        await gravar(sb, item.user_id, (estado) => {
          for (const a of novos) {
            const av = estado.avisosHForte?.["tx-" + a.id];
            if (!av || av.reserva !== agora + 300000) continue;
            av.entregues = a.entregues;
            if (!res.falhas) av.enviado = true;
          }
          return { locais: [], novos: [] };
        });
      }
    } catch (e) {
      erro(e);
    }
  }
  return {
    ok: !erros.length,
    itens: itens.length,
    novas,
    corrigidas,
    rotulos,
    compras: comprasGravadas,
    porBanco,
    enviados,
    erros,
  };
}
