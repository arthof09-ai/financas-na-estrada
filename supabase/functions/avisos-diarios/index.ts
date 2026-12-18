// Finanças na Estrada — avisos diários (fase 2)
// Corre 1x por dia (agendado pelo pg_cron às 08:00 America/Recife = 11:00 UTC):
// para cada usuário, vê cartões e compromissos a 0–5 dias do vencimento e ainda
// não pagos neste ciclo, e manda Web Push para as inscrições dele.
// Segredos (Edge Function secrets): VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY,
// VAPID_SUBJECT (mailto:...). SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY já
// existem no ambiente das Edge Functions.
import { createClient } from "npm:@supabase/supabase-js@2";
import { autorizado, endpointPushValido, lista } from "../_shared/seguranca.ts";
import webpush from "npm:web-push@3.6.7";

function hojeRecife(): Date {
  return new Date(
    new Date(Date.now() - 4 * 3600000).toLocaleString("en-US", {
      timeZone: "America/Recife",
    }),
  );
}
function isoData(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
// Espelho fiel da função proximoVencimento do app (mesmas regras):
// devolve a data deste ciclo (ou do próximo, se este já foi pago), quantos
// dias faltam e o estado: "hoje" | "perto" (<=5) | "ok" | "atrasado".
function proximoVencimento(
  diaVenc: number,
  hojeISO: string,
  pagoCiclo: string | null,
) {
  const diasNoMes = (m: string) => {
    const [y, mm] = m.split("-").map(Number);
    return new Date(y, mm, 0).getDate();
  };
  const diff = (a: string, b: string) =>
    Math.round(
      (Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 86400000,
    );
  const p2 = (n: number) => String(n).padStart(2, "0");
  const mes = hojeISO.slice(0, 7);
  const dueEste = mes + "-" + p2(Math.min(diaVenc, diasNoMes(mes)));
  if (pagoCiclo === mes) {
    const [y, mm] = mes.split("-").map(Number);
    const proxDate = new Date(y, mm, 1);
    const prox = proxDate.getFullYear() + "-" + p2(proxDate.getMonth() + 1);
    const due = prox + "-" + p2(Math.min(diaVenc, diasNoMes(prox)));
    return { data: due, dias: diff(hojeISO, due), estado: "ok", pago: true };
  }
  if (hojeISO <= dueEste) {
    const dias = diff(hojeISO, dueEste);
    return {
      data: dueEste,
      dias,
      estado: dias === 0 ? "hoje" : dias <= 5 ? "perto" : "ok",
      pago: false,
    };
  }
  return {
    data: dueEste,
    dias: -diff(dueEste, hojeISO),
    estado: "atrasado",
    pago: false,
  };
}
// Parcelas (espelho da vencimentoCompromisso do app, v9): compromisso com
// parcelasTotal+inicioCiclo que ainda não começou NÃO avisa (a Casa só
// começa em dez/2026 — sem isto, novembro era cobrado como "vencido");
// depois da última paga, está quitado e também não avisa. Devolve ainda
// a parcela do ciclo para entrar no texto.
function diffMeses(a: string, b: string): number {
  const [y1, m1] = a.split("-").map(Number);
  const [y2, m2] = b.split("-").map(Number);
  return (y2 - y1) * 12 + (m2 - m1);
}
function vencimentoAviso(
  c: {
    vencDia: number;
    pagoCiclo?: string | null;
    parcelasTotal?: number;
    inicioCiclo?: string | null;
  },
  hojeISO: string,
) {
  const v = proximoVencimento(c.vencDia, hojeISO, c.pagoCiclo ?? null);
  const total = c.parcelasTotal || 0,
    ini = c.inicioCiclo || null;
  if (!total || !ini) return { ...v, parcela: null as number | null, total: 0 };
  const p2 = (n: number) => String(n).padStart(2, "0");
  const mes = hojeISO.slice(0, 7);
  const [y, mm] = mes.split("-").map(Number);
  const proxD = new Date(y, mm, 1);
  const ciclo = v.pago
    ? proxD.getFullYear() + "-" + p2(proxD.getMonth() + 1)
    : mes;
  const parcDe = (ci: string) => diffMeses(ini, ci) + 1;
  if (c.pagoCiclo && parcDe(c.pagoCiclo) >= total && parcDe(ciclo) > total)
    return null;
  if (ciclo < ini) return null;
  return { ...v, parcela: Math.min(total, parcDe(ciclo)), total };
}
function textoVencimento(
  nome: string,
  v: { data: string; dias: number; estado: string },
  extra: string,
): string | null {
  const dm = `${v.data.slice(8, 10)}/${v.data.slice(5, 7)}`;
  if (v.estado === "atrasado")
    return `${nome} venceu em ${dm} e ainda não foi marcado como pago${extra}.`;
  if (v.estado === "hoje") return `${nome} vence HOJE (${dm})${extra}.`;
  if (v.estado === "perto")
    return `${nome} vence em ${v.dias} dia(s) (${dm})${extra}.`;
  return null;
}
const BRL = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

Deno.serve(async (req) => {
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!(await autorizado(req, serviceKey))) {
    return new Response("sem permissao", { status: 401 });
  }
  webpush.setVapidDetails(
    Deno.env.get("VAPID_SUBJECT")!,
    Deno.env.get("VAPID_PUBLIC_KEY")!,
    Deno.env.get("VAPID_PRIVATE_KEY")!,
  );
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, serviceKey);
  const hojeISO = isoData(hojeRecife());
  let enviados = 0,
    usuarios = 0;

  const { data: estados, error: e1 } = await sb
    .from("estados")
    .select("user_id, estado");
  if (e1) return new Response("erro estados: " + e1.message, { status: 500 });
  const { data: inscricoes, error: e2 } = await sb
    .from("inscricoes_push")
    .select("user_id, endpoint, p256dh, auth");
  if (e2)
    return new Response("erro inscricoes: " + e2.message, { status: 500 });
  const porUsuario = new Map<string, typeof inscricoes>();
  for (const i of inscricoes ?? []) {
    const arr = porUsuario.get(i.user_id) ?? [];
    arr.push(i);
    porUsuario.set(i.user_id, arr);
  }

  for (const linha of estados ?? []) {
    // Revisão 14: só serviços de push conhecidos; um estado malformado de um
    // usuário é saltado sem impedir os avisos dos outros.
    const subs = (porUsuario.get(linha.user_id) ?? []).filter((s) =>
      endpointPushValido(s.endpoint),
    );
    if (subs.length === 0) continue;
    try {
      const S =
        linha.estado && typeof linha.estado === "object" ? linha.estado : {};
      const avisos: string[] = [];
      for (const c of lista(S.cartoes)) {
        if (c.ponteId && c.fatura <= 0) continue;
        let v = proximoVencimento(c.vencDia, hojeISO, c.pagoCiclo ?? null);
        if (/^\d{4}-\d{2}-\d{2}$/.test(c.vencimento)) {
          if (c.pagoCiclo === c.vencimento.slice(0, 7)) continue;
          const dias = Math.round(
            (Date.parse(c.vencimento) - Date.parse(hojeISO)) / 86400000,
          );
          v = {
            data: c.vencimento,
            dias,
            pago: false,
            estado:
              dias < 0
                ? "atrasado"
                : dias === 0
                  ? "hoje"
                  : dias <= 5
                    ? "perto"
                    : "ok",
          };
        }
        const t = textoVencimento(
          `💳 ${c.nome}`,
          v,
          c.fatura ? " — fatura de " + BRL.format(c.fatura) : "",
        );
        if (t) avisos.push(t);
      }
      for (const c of lista(S.compromissos)) {
        if (c.tipo === "receita") continue;
        const v = vencimentoAviso(c, hojeISO);
        if (!v) continue;
        const t = textoVencimento(
          `📌 ${c.nome}`,
          v,
          c.valor ? " — " + BRL.format(c.valor) : "",
        );
        if (t) avisos.push(t);
      }
      if (avisos.length === 0) continue;
      usuarios++;
      const payload = JSON.stringify({
        titulo: "Finanças na Estrada — vencimento perto",
        texto: avisos.join(" ").slice(0, 1500),
      });
      for (const s of subs) {
        try {
          await webpush.sendNotification(
            { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
            payload,
          );
          enviados++;
        } catch (err) {
          const codigo = (err as { statusCode?: number }).statusCode;
          if (codigo === 404 || codigo === 410) {
            await sb
              .from("inscricoes_push")
              .delete()
              .eq("endpoint", s.endpoint);
          }
        }
      }
    } catch {
      // estado deste usuário ilegível: segue para o próximo
    }
  }
  return new Response(JSON.stringify({ ok: true, usuarios, enviados }), {
    headers: { "Content-Type": "application/json" },
  });
});
