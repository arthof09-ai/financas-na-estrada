// PONTE DO BANCO — puxa as transações da Pluggy (GET /v2/transactions, cursor) para a tabela transacoes_banco.
// (O GET /transactions antigo foi desligado pela Pluggy para aplicações criadas depois de 2026-06-02: devolvia 410.)
// O app mostra as pendentes em "A confirmar"; nada entra nos totais sem o toque do dono.
// Segredos (Supabase > Edge Functions > Secrets):
//   PLUGGY_CLIENT_ID, PLUGGY_CLIENT_SECRET
// Chamada: só com Authorization: Bearer <chave Secret do projeto> (o cron diário).
// Deploy: Verify JWT DESLIGADO (a função verifica a chave ela própria, como a avisos-diarios).

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const PLUGGY = "https://api.pluggy.ai";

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

function fonteSugerida(banco: string, tipo: string, descricao: string): string {  const d = (descricao || "").toUpperCase();
  if (tipo !== "CREDIT") return "gasto";
  if (d.includes("H.FORTE") || d.includes("HFORTE") || d.includes("H FORTE")) return "hforte";
  if (banco === "Digio") return "uber"; // Uber Conta: o que entra é repasse da Uber
  if (d.includes("UBER")) return "uber";
  if (d.includes("99PAY") || d.includes("99 ")) return "f99";
  if (d.includes("PIX")) return "pix";
  return "outros";
}

async function pluggyKey(clientId: string, clientSecret: string): Promise<string> {
  const r = await fetch(`${PLUGGY}/auth`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clientId, clientSecret }),
  });
  if (!r.ok) throw new Error(`Pluggy auth falhou: ${r.status}`);
  const j = await r.json();
  return j.apiKey as string;
}

async function pluggyGet(apiKey: string, path: string): Promise<any> {
  const r = await fetch(`${PLUGGY}${path}`, { headers: { "X-API-KEY": apiKey } });
  if (!r.ok) throw new Error(`Pluggy GET ${path} falhou: ${r.status}`);
  return await r.json();
}

Deno.serve(async (req) => {
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (req.headers.get("Authorization") !== `Bearer ${serviceKey}`) {
    return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 });
  }
  const clientId = Deno.env.get("PLUGGY_CLIENT_ID");
  const clientSecret = Deno.env.get("PLUGGY_CLIENT_SECRET");
  if (!clientId || !clientSecret) {
    return new Response(JSON.stringify({ error: "segredos Pluggy em falta" }), { status: 500 });
  }

  const supabase = createClient(Deno.env.get("SUPABASE_URL") ?? "", serviceKey);
  const { data: itens, error } = await supabase.from("ponte_itens").select("item_id, user_id, banco");
  if (error) return new Response(JSON.stringify({ error: error.message }), { status: 500 });

  const apiKey = await pluggyKey(clientId, clientSecret);
  const desde = new Date(Date.now() - 45 * 24 * 3600 * 1000).toISOString().slice(0, 10);

  let novas = 0;
  let corrigidas = 0;
  const vistas = new Map<string, string>();
  const porBanco: Record<string, number> = {};
  const erros: string[] = [];
  for (const item of itens ?? []) {
    try {
      const contas = await pluggyGet(apiKey, `/accounts?itemId=${item.item_id}`);
      for (const conta of contas.results ?? []) {
        if (conta.type !== "BANK" && conta.type !== "CREDIT") continue; // investimentos não têm transações
        try {
          let after: string | null = null;
          let paginas = 0;
          do {
            const qs = new URLSearchParams({ accountId: conta.id, dateFrom: desde });
            if (after) qs.set("after", after);
            const pagina = await pluggyGet(apiKey, "/v2/transactions?" + qs.toString());
            const linhas = (pagina.results ?? []).map((t: any) => ({
              id: t.id,
              user_id: item.user_id,
              item_id: item.item_id,
              account_id: conta.id,
              banco: item.banco,
              data: dataDiaria(t.date),
              valor: t.amount,
              descricao: t.description ?? "",
              tipo: t.type ?? "",
              fonte_sugerida: fonteSugerida(item.banco, t.type ?? "", t.description ?? ""),
            }));
            if (linhas.length) {
              for (const l of linhas) vistas.set(l.id, l.data);
              const { data: ins, error: e2 } = await supabase
                .from("transacoes_banco")
                .upsert(linhas, { onConflict: "id", ignoreDuplicates: true })
                .select("id");
              if (e2) { erros.push(item.banco + ": gravar falhou: " + e2.message); break; }
              novas += ins?.length ?? 0;
              porBanco[item.banco] = (porBanco[item.banco] ?? 0) + (ins?.length ?? 0);
            }
            after = pagina.next ?? null;
            paginas++;
          } while (after && paginas < 10);
        } catch (e) {
          // Uma conta/banco com a ligação partida NÃO pode parar os outros.
          erros.push(item.banco + ": " + (e as Error).message);
        }
      }
    } catch (e) {
      erros.push(item.banco + ": " + (e as Error).message);
    }
  }
  // Corrigir as datas das PENDENTES antigas (gravadas pela regra velha: data UTC, sem a
  // viragem das 04:00). Confirmadas e ignoradas NÃO se toca — já viraram lançamento.
  if (vistas.size) {
    const { data: atuais } = await supabase
      .from("transacoes_banco")
      .select("id, data")
      .in("id", [...vistas.keys()])
      .eq("estado", "pendente");
    for (const a of atuais ?? []) {
      const certa = vistas.get(a.id);
      if (certa && certa !== a.data) {
        const { error: e3 } = await supabase
          .from("transacoes_banco")
          .update({ data: certa })
          .eq("id", a.id)
          .eq("estado", "pendente");
        if (!e3) corrigidas++;
      }
    }
  }
  return new Response(JSON.stringify({ ok: true, itens: itens?.length ?? 0, novas, corrigidas, porBanco, erros }), {
    headers: { "Content-Type": "application/json" },
  });
});
