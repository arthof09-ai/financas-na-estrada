// PONTE DO BANCO — puxa as transações da Pluggy (GET /v2/transactions, cursor) para a tabela transacoes_banco.
// (O GET /transactions antigo foi desligado pela Pluggy para aplicações criadas depois de 2026-06-02: devolvia 410.)
// O app mostra as pendentes em "A confirmar"; nada entra nos totais sem o toque do dono.
// Segredos (Supabase > Edge Functions > Secrets):
//   PLUGGY_CLIENT_ID, PLUGGY_CLIENT_SECRET
// Chamada: só com Authorization: Bearer <chave Secret do projeto> (cron a cada quatro horas).
// Deploy: Verify JWT DESLIGADO (a função verifica a chave ela própria, como a avisos-diarios).

import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
import { DONO } from "./carteira.ts";
import { puxar, type Aviso } from "./ponte.ts";
import { autorizado } from "../_shared/seguranca.ts";

const PLUGGY = "https://api.pluggy.ai";

async function pluggyKey(
  clientId: string,
  clientSecret: string,
): Promise<string> {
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
  const r = await fetch(`${PLUGGY}${path}`, {
    headers: { "X-API-KEY": apiKey },
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok)
    throw new Error(`Pluggy GET ${path.split("?")[0]} falhou: ${r.status}`);
  return await r.json();
}

async function pushHForte(
  sb: SupabaseClient,
  usuario: string,
  avisos: Aviso[],
) {
  if (usuario !== DONO) throw Error("Destinatário inválido");
  const { data, error } = await sb
    .from("inscricoes_push")
    .select("endpoint,p256dh,auth")
    .eq("user_id", usuario);
  if (error) throw Error("inscrições indisponíveis");
  if (!data?.length) return { enviados: 0, falhas: 0 };
  webpush.setVapidDetails(
    Deno.env.get("VAPID_SUBJECT")!,
    Deno.env.get("VAPID_PUBLIC_KEY")!,
    Deno.env.get("VAPID_PRIVATE_KEY")!,
  );
  let enviados = 0,
    falhas = 0;
  for (const s of data) {
    const hash = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(s.endpoint),
    );
    const destino = Array.from(new Uint8Array(hash), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
    const fila = avisos.filter((a) => !a.entregues?.[destino]);
    if (!fila.length) continue;
    const payload = JSON.stringify({
      titulo: "Finanças na Estrada",
      texto:
        fila.length === 1
          ? "Chegou um pagamento da H.Forte. Você já viu?"
          : "Chegaram pagamentos da H.Forte. Confira os avisos.",
      avisos: true,
    });
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        payload,
        { TTL: 14400, timeout: 8000 },
      );
      enviados++;
      for (const a of fila) (a.entregues ??= {})[destino] = true;
    } catch (err) {
      if ([404, 410].includes((err as { statusCode: number }).statusCode))
        await sb
          .from("inscricoes_push")
          .delete()
          .eq("user_id", usuario)
          .eq("endpoint", s.endpoint);
      else falhas++;
    }
  }
  return { enviados, falhas };
}

Deno.serve(async (req) => {
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!(await autorizado(req, serviceKey))) {
    return new Response(JSON.stringify({ error: "unauthorized" }), {
      status: 401,
    });
  }
  const clientId = Deno.env.get("PLUGGY_CLIENT_ID");
  const clientSecret = Deno.env.get("PLUGGY_CLIENT_SECRET");
  if (!clientId || !clientSecret) {
    return new Response(JSON.stringify({ error: "segredos Pluggy em falta" }), {
      status: 500,
    });
  }

  const supabase = createClient(Deno.env.get("SUPABASE_URL") ?? "", serviceKey);
  const { data: itens, error } = await supabase
    .from("ponte_itens")
    .select("item_id, user_id, banco");
  if (error)
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
    });

  try {
    const apiKey = await pluggyKey(clientId, clientSecret);
    const resultado = await puxar(
      supabase,
      (path) => pluggyGet(apiKey, path),
      itens ?? [],
      (usuario, avisos) => pushHForte(supabase, usuario, avisos),
    );
    return Response.json(resultado);
  } catch {
    return Response.json(
      { ok: false, error: "Ponte indisponível" },
      { status: 502 },
    );
  }
});
