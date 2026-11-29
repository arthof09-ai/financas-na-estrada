// Finanças na Estrada — TESTE de push (uso único, a pedido do Mestre)
// Manda uma notificação de teste para TODAS as inscrições registadas,
// sem olhar a vencimentos. Mesma proteção da função diária: só aceita
// a chave de serviço. Apagar depois de usar.
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

Deno.serve(async (req) => {
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  if (req.headers.get("Authorization") !== `Bearer ${serviceKey}`) {
    return new Response("sem permissao", { status: 401 });
  }
  webpush.setVapidDetails(
    Deno.env.get("VAPID_SUBJECT")!,
    Deno.env.get("VAPID_PUBLIC_KEY")!,
    Deno.env.get("VAPID_PRIVATE_KEY")!,
  );
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, serviceKey);
  const { data: inscricoes, error } = await sb.from("inscricoes_push").select("user_id, endpoint, p256dh, auth");
  if (error) return new Response("erro inscricoes: " + error.message, { status: 500 });
  const payload = JSON.stringify({
    titulo: "🔔 Finanças na Estrada — teste",
    texto: "Funcionou! É assim que vão chegar os avisos de vencimento, todo dia às 8h.",
  });
  let enviados = 0;
  for (const s of inscricoes ?? []) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload);
      enviados++;
    } catch (err) {
      const codigo = (err as { statusCode?: number }).statusCode;
      if (codigo === 404 || codigo === 410) {
        await sb.from("inscricoes_push").delete().eq("endpoint", s.endpoint);
      }
    }
  }
  return new Response(JSON.stringify({ ok: true, inscricoes: (inscricoes ?? []).length, enviados }), { headers: { "Content-Type": "application/json" } });
});
