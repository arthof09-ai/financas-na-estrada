// Revisão 17 · item 35, camada 3: na próxima troca de logótipo, os ficheiros
// do ícone TÊM de mudar de nome. O Chrome trata o endereço do ícone como
// imutável: com o mesmo nome, o ícone instalado não troca.
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";

const registo = JSON.parse(fs.readFileSync("tests/icones.json", "utf8"));
const hist = registo.historico;
const atual = hist.at(-1);
const sha = crypto
  .createHash("sha256")
  .update(fs.readFileSync("assets/marca.png"))
  .digest("hex");
assert.equal(
  sha,
  atual.marca_sha256,
  "O logótipo (assets/marca.png) mudou: acrescente uma entrada em tests/icones.json com um sufixo novo e troque ICONE_VERSAO e os nomes dos ficheiros do ícone.",
);
assert.equal(new Set(hist.map((h) => h.sufixo)).size, hist.length, "sufixos repetidos");
assert.equal(new Set(hist.map((h) => h.marca_sha256)).size, hist.length, "logótipo repetido no histórico");
const app = fs.readFileSync("app.js", "utf8");
assert.match(app, new RegExp(`const ICONE_VERSAO = "${atual.sufixo}";`));

// Toda referência a um ficheiro do ícone usa o sufixo atual; nenhum antigo.
const ref = /(icon-(?:192|512)|maskable-512|apple-touch-icon)[-\w.?=]*\.png[^"'\s)]*/g;
const ficheiros = ["manifest.webmanifest", "worker.js", "index.html", "build.mjs", "app.js", "inicio.js"];
let total = 0;
for (const f of ficheiros) {
  const texto = fs.readFileSync(f, "utf8");
  for (const [r] of texto.matchAll(ref)) {
    total++;
    assert.ok(
      r.includes("-" + atual.sufixo + ".png") || r.includes("-' +") || r.endsWith("-"),
      `${f}: ${r} não usa o sufixo ${atual.sufixo}`,
    );
  }
  for (const antigo of hist.slice(0, -1))
    assert.ok(!texto.includes(antigo.sufixo), `${f} ainda cita ${antigo.sufixo}`);
}
const manifesto = JSON.parse(fs.readFileSync("manifest.webmanifest", "utf8"));
for (const i of manifesto.icons) assert.ok(fs.existsSync(i.src), i.src);
// Identidade do aplicativo instalado intocada (mudar estes campos sem "id"
// faria o Chrome tratar o manifesto como outro aplicativo).
assert.equal(manifesto.start_url, "./");
assert.equal(manifesto.scope, "./");
assert.equal(manifesto.id, undefined);
assert.match(fs.readFileSync("index.html", "utf8"), /<link rel="manifest" href="manifest.webmanifest" \/>/);
console.log(
  `OK · ícone: ${total} referências com o sufixo ${atual.sufixo}; logótipo igual ao registado; trocar o logótipo sem trocar o sufixo faz o teste falhar; identidade do manifesto intocada`,
);
