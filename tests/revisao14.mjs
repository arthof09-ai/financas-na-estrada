// Revisão 14 · DEFESA · V2, V6, V7 e V9 sem rede (as partes de SQL estão em
// tests/revisao14-sql.mjs e as do aplicativo em tests/revisao14.py).
import { build } from "esbuild";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

// V6/V7 · comparação em tempo constante e chave vazia nunca autoriza.
const { outputFiles } = await build({
  entryPoints: ["supabase/functions/_shared/seguranca.ts"],
  write: false,
  bundle: true,
  format: "esm",
});
const { autorizado, endpointPushValido, lista } = await import(
  "data:text/javascript;base64," +
    Buffer.from(outputFiles[0].contents).toString("base64")
);
const pedido = (h) =>
  new Request("https://x.invalid", {
    headers: h === undefined ? {} : { Authorization: h },
  });
const chave = "sb_secret_exemplo_" + "x".repeat(40);
assert.equal(await autorizado(pedido("Bearer " + chave), chave), true);
assert.equal(
  await autorizado(pedido("Bearer " + chave.slice(0, -1) + "y"), chave),
  false,
);
assert.equal(await autorizado(pedido("Bearer " + chave + "a"), chave), false);
assert.equal(await autorizado(pedido(undefined), chave), false);
// Sem a variável de ambiente: nem "Bearer undefined", nem "Bearer ", nem nada.
for (const vazia of [undefined, null, ""])
  for (const h of ["Bearer undefined", "Bearer null", "Bearer ", undefined])
    assert.equal(await autorizado(pedido(h), vazia), false, `${vazia} · ${h}`);
const fonte = (f) =>
  fs.readFileSync(`supabase/functions/${f}/index.ts`, "utf8");
for (const f of ["puxar-banco", "avisos-diarios"]) {
  assert.match(fonte(f), /await autorizado\(req, serviceKey\)/, f);
  assert.doesNotMatch(fonte(f), /!== `Bearer \$\{serviceKey\}`/, f);
}
assert.equal(
  fs.existsSync("supabase/functions/teste-push"),
  false,
  "a função de teste saiu do repositório",
);
console.log(
  "OK · V6/V7: Bearer em tempo constante nas duas funções, chave vazia nunca autoriza, teste-push fora do repositório",
);
// Parte 2 · as funções agendadas só fazem POST a serviços de push conhecidos
// e um estado malformado de um usuário não derruba os avisos dos outros.
for (const ruim of [
  "http://fcm.googleapis.com/fcm/send/x",
  "https://169.254.169.254/",
  "https://fcm.googleapis.com.ataque.invalid/x",
  "https://ataque.invalid/?https://fcm.googleapis.com/",
  "https://fcm.googleapis.com/" + "x".repeat(1100),
  null,
  42,
  { endpoint: "https://fcm.googleapis.com/x" },
])
  assert.equal(endpointPushValido(ruim), false, String(ruim).slice(0, 50));
for (const bom of [
  "https://fcm.googleapis.com/fcm/send/abc",
  "https://updates.push.services.mozilla.com/wpush/v2/abc",
  "https://web.push.apple.com/QAbc",
  "https://wns2-par02p.notify.windows.com/w/?token=abc",
])
  assert.equal(endpointPushValido(bom), true, bom);
assert.deepEqual(lista({ 0: "a", length: 1 }), []);
assert.deepEqual(lista("abc"), []);
assert.deepEqual(lista([1]), [1]);
const avisos = fs.readFileSync(
  "supabase/functions/avisos-diarios/index.ts",
  "utf8",
);
assert.match(avisos, /endpointPushValido\(s\.endpoint\)/);
assert.match(avisos, /lista\(S\.cartoes\)/);
assert.match(avisos, /lista\(S\.compromissos\)/);
assert.match(avisos, /\} catch \{\s*\/\/ estado deste usuário ilegível/);
console.log(
  "OK · Parte 2: push só para serviços conhecidos (sem SSRF), estado malformado não derruba os avisos",
);

// V2 · nenhum identificador real da ponte no SQL versionado.
const sql = fs
  .readdirSync("supabase")
  .filter((f) => f.endsWith(".sql"))
  .map((f) => fs.readFileSync("supabase/" + f, "utf8"))
  .join("\n");
for (const real of [
  "7744dafc-58c0-4fc4-9777-1edd949c74ee",
  "70eed9ac-402e-4e08-9091-6fbef906f14e",
  "83b02e34-e19a-4baf-836f-48454e411045",
  "a9f54281-f92d-4bbd-8853-83797829212b",
])
  assert.equal(sql.includes(real), false, real);
assert.doesNotMatch(
  sql,
  /insert into public\.ponte_itens[^;]*values\s*\(\s*'[0-9a-f]{8}-/i,
);
// As guardas por e-mail dos arquivos antigos são substituídas por
// revisao14-defesa.sql (aplicado depois); provado em tests/revisao14-sql.mjs.
const defesa = fs.readFileSync("supabase/revisao14-defesa.sql", "utf8");
for (const f of ["dono_resumo_v40", "dono_resumo", "confirmar_banco_v40"])
  assert.match(
    defesa,
    new RegExp("create or replace function public\\." + f + "\\("),
    f,
  );
assert.equal(
  /auth\.jwt\(\)\s*->>\s*'email'/.test(defesa),
  false,
  "a defesa não usa e-mail",
);
console.log("OK · V2: sem itens reais no SQL versionado");

// V9 · o clique na notificação só abre endereços do próprio aplicativo.
const scope = "https://arthof09-ai.github.io/financas-na-estrada/";
const ouvintes = {};
const abertos = [];
const self = {
  registration: { scope, showNotification: async () => {} },
  addEventListener: (t, f) => (ouvintes[t] = f),
  clients: {
    matchAll: async () => [],
    openWindow: async (u) => abertos.push(u),
    claim: async () => {},
  },
  skipWaiting: () => {},
};
vm.runInNewContext(fs.readFileSync("worker.js", "utf8"), {
  self,
  caches: {},
  fetch: () => {},
  Request,
  Response,
  URL,
  console,
  Promise,
});
async function clicar(url) {
  let espera;
  ouvintes.notificationclick({
    notification: { close() {}, data: url === undefined ? {} : { url } },
    waitUntil: (p) => (espera = p),
  });
  await espera;
  return abertos.at(-1);
}
assert.equal(await clicar("https://ataque.example/phishing"), scope);
assert.equal(await clicar("//ataque.example/x"), scope);
assert.equal(await clicar("javascript:alert(1)"), scope);
assert.equal(await clicar("https://arthof09-ai.github.io/outro-site/"), scope);
assert.equal(await clicar("./?avisos"), scope + "?avisos");
assert.equal(await clicar(undefined), scope);
console.log(
  "OK · V9: a notificação abre só endereços dentro do scope do aplicativo",
);
