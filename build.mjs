// Compilação determinística. A demonstração não recebe identificadores oficiais.
import {
  readdirSync,
  readFileSync,
  writeFileSync,
  copyFileSync,
  mkdirSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { fontes } from "./fontes.mjs";
import { Resvg } from "@resvg/resvg-js";
import { transformSync } from "esbuild";
const demo = process.argv[2] === "--demo";
const destino = demo ? process.argv[3] : ".";
if (!destino || (demo && resolve(destino) === process.cwd()))
  throw Error("Defina uma pasta separada para a demonstração");
const ler = (p) => readFileSync(p, "utf8");
const salvar = (p, conteudo) => writeFileSync(join(destino, p), conteudo);
const min = (src, loader) =>
  transformSync(src, {
    loader,
    minify: true,
    charset: "utf8",
    target: "es2021",
    legalComments: "none",
  }).code;
const bancos = readdirSync("assets/bancos")
  .filter((nome) => nome.endsWith(".png"))
  .sort()
  .map((nome) => "assets/bancos/" + nome);
if (demo) {
  mkdirSync(join(destino, "assets/bancos"), { recursive: true });
  for (const arq of [
    ...bancos,
    "assets/bancos/ORIGEM.txt",
    "index.html",
    "versao-app.json",
    "manifest.webmanifest",
    "badge-96.png",
    ...[
      "dm.woff2",
      "estrada.svg",
      "estrada-proposta.svg",
      "icons.svg",
      "google-g.svg",
      "LICENSE-dm-sans",
      "LICENSE-lucide-static",
      "LICENSE-supabase-js",
    ].map((p) => "assets/" + p),
  ])
    copyFileSync(arq, join(destino, arq));
  // Revisão 14: a demonstração não fala com servidor nenhum, nem na CSP.
  const html = join(destino, "index.html");
  writeFileSync(
    html,
    readFileSync(html, "utf8").replace(
      /connect-src 'self'[^;"]*/,
      "connect-src 'self'",
    ),
  );
}
// O PNG é a arte aprovada. O SVG serve apenas para enquadrar o bitmap
// nos tamanhos de instalação, sem redesenhar a letra.
const marca = readFileSync("assets/marca.png").toString("base64");
for (const [arquivo, lado] of [
  ["icon-192-f40r6.png", 192],
  ["icon-512-f40r6.png", 512],
  ["apple-touch-icon-f40r6.png", 180],
  ["maskable-512-f40r6.png", 512],
]) {
  // A máscara circular do Android exige toda a letra no raio de 40%.
  // Espelhar apenas as bordas verdes para completar a margem de segurança.
  const mascara = arquivo.startsWith("maskable");
  const escala = mascara ? 0.95 : 1.24;
  const faixas = mascara ? [-1, 0, 1] : [0];
  const espelho = (i) => (i === 0 ? 1 : -1);
  const blocos = faixas.flatMap((x) =>
    faixas.map(
      (y) =>
        `<use xlink:href="#arte" transform="translate(${x * 1248} ${y * 1248}) scale(${espelho(x)} ${espelho(y)})"/>`,
    ),
  );
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1254" height="1254" viewBox="-627 -627 1254 1254">
    <defs><image id="arte" x="-627" y="-627" width="1254" height="1254" xlink:href="data:image/png;base64,${marca}"/></defs>
    <rect x="-627" y="-627" width="1254" height="1254" fill="#003c29"/>
    <g transform="scale(${escala}) translate(8 12)">${blocos.join("")}</g>
  </svg>`;
  salvar(
    arquivo,
    new Resvg(svg, { fitTo: { mode: "width", value: lado } }).render().asPng(),
  );
}
let app = fontes();
if (demo) {
  app = app
    .replace(
      /const (SUPABASE_URL|SUPABASE_ANON_KEY|VAPID_PUBLIC_KEY|DONO_EMAIL) =\s*"[^"]*";/g,
      'const $1 = "demo@example.org";',
    )
    .replace(/const DEMO =[^;]*;/, "const DEMO = true;");
  if (/supabase\.co\b|@gmail\.com|eyJhb|github\.io/.test(app))
    throw Error("Configuração oficial encontrada");
}
salvar("app.min.css", min(ler("app.css"), "css"));
salvar("app.min.js", min(app, "js"));
if (!demo)
  salvar("assets/supabase.min.js", min(ler("assets/supabase.js"), "js"));
const worker = ler("worker.js").replace(
  "/* BANCOS */",
  bancos.map((caminho) => JSON.stringify("./" + caminho) + ",").join("\n"),
);
salvar(
  "sw.js",
  min(demo ? worker.replace(/^ +".*supabase.*",$/gm, "") : worker, "js"),
);
