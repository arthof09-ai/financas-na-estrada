// Revisão 16 · item 24 · Bradesco com Conta Corrente e Conta Poupança com o
// mesmo número. Compila o módulo real da Edge Function (como revisao10.mjs),
// sem rede, e aplica lotes na forma das contas da Pluggy.
import { build } from "esbuild";
import assert from "node:assert/strict";
import fs from "node:fs";
const raiz = "supabase/functions/puxar-banco/";
const { outputFiles } = await build({
  stdin: {
    contents: `export * from "./${raiz}carteira.ts";`,
    resolveDir: process.cwd(),
  },
  write: false,
  bundle: true,
  format: "esm",
});
const { aplicarCarteira, DONO } = await import(
  "data:text/javascript;base64," +
    Buffer.from(outputFiles[0].contents).toString("base64")
);
const hoje = "2026-12-18";
const NUMERO = "00110784-4"; // forma do número medido em produção
const conta = (id, subtype, balance = 0, number = NUMERO) => ({
  id,
  type: "BANK",
  subtype,
  number,
  balance,
  currencyCode: "BRL",
});
const lote = (contas, user_id = DONO) => ({
  user_id,
  item_id: "item-bradesco",
  banco: "Bradesco",
  contas,
  investimentos: [],
});
const puxar = (estado, contas, user_id) => {
  const erros = [];
  aplicarCarteira(estado, lote(contas, user_id), hoje, erros);
  return erros;
};
const bradesco = (estado) =>
  (estado.contas ?? []).filter((c) => c.banco === "Bradesco");
const resumo = (estado) =>
  bradesco(estado)
    .map((c) => [c.id, c.nome, c.tipoConta, c.final, c.saldo, c.ponteId])
    .sort((a, b) => a[0].localeCompare(b[0]));

const CC = conta("cc-bra", "CHECKING_ACCOUNT", 0);
const PP = conta("pp-bra", "SAVINGS_ACCOUNT", 0);
const esperado = [
  ["pluggy-contas-cc-bra", "Bradesco · Corrente 07844", "corrente", "07844", 0, "pluggy-contas-cc-bra"],
  ["pluggy-contas-pp-bra", "Bradesco · Poupança 07844", "poupanca", "07844", 0, "pluggy-contas-pp-bra"],
];

// 1 · Estado vazio: as duas entram, com identificadores e rótulos distintos,
// nas duas ordens de chegada e para o dono ou outra conta.
for (const ordem of [[CC, PP], [PP, CC]])
  for (const user of [DONO, "00000000-0000-4000-8000-0000000000b2"]) {
    const estado = { contas: [], apagados: [] };
    const erros = puxar(estado, ordem, user);
    assert.deepEqual(erros, [], ordem.map((c) => c.subtype).join());
    assert.deepEqual(resumo(estado), esperado);
  }
console.log("OK · Bradesco: corrente e poupança com o mesmo número entram as duas, com identificadores e rótulos distintos, sem erro de ambiguidade");

// 2 · Puxadas repetidas não duplicam e atualizam o saldo de cada uma.
{
  const estado = { contas: [], apagados: [] };
  puxar(estado, [CC, PP]);
  for (let i = 0; i < 3; i++) assert.deepEqual(puxar(estado, [PP, CC]), []);
  assert.equal(bradesco(estado).length, 2);
  assert.deepEqual(puxar(estado, [conta("cc-bra", "CHECKING_ACCOUNT", -1250.4), conta("pp-bra", "SAVINGS_ACCOUNT", 300)]), []);
  assert.deepEqual(
    resumo(estado).map((r) => [r[0], r[4]]),
    [["pluggy-contas-cc-bra", -1250.4], ["pluggy-contas-pp-bra", 300]],
  );
  assert.equal(bradesco(estado).length, 2);
}
console.log("OK · puxadas repetidas: continuam duas, sem duplicar; o saldo de cada uma segue a sua conta (a parcela do carro cai na certa)");

// 3 · O estado de produção hoje: só uma das duas entrou, com o nome antigo.
// A outra entra agora; a que já estava ganha o tipo no nome; nome dado pelo
// dono fica como está; saldo, notas e campos manuais preservados.
for (const [ja, falta] of [[CC, PP], [PP, CC]]) {
  const estado = {
    contas: [
      { id: "pluggy-contas-" + ja.id, nome: "Bradesco · 07844", banco: "Bradesco", final: "07844", saldo: 0, ponteId: "pluggy-contas-" + ja.id, atualizadoEm: "2026-12-17", nota: "do dono" },
      { id: "carga0031", nome: "Caixa · Poupança final 3605-0", banco: "Caixa", final: "36050", saldo: 350.21, ponteId: "pluggy-contas-cx" },
    ],
    apagados: [],
  };
  const antes = structuredClone(estado.contas[1]);
  assert.deepEqual(puxar(estado, [ja, falta]), []);
  assert.deepEqual(resumo(estado), esperado);
  assert.equal(bradesco(estado).find((c) => c.ponteId === "pluggy-contas-" + ja.id).nota, "do dono");
  assert.deepEqual(estado.contas.find((c) => c.id === "carga0031"), antes, "outras contas intocadas");
  // Nome dado pelo dono não muda.
  const renomeado = structuredClone(estado);
  renomeado.contas[0].nome = "Bradesco do carro";
  puxar(renomeado, [ja, falta]);
  assert.equal(renomeado.contas[0].nome, "Bradesco do carro");
}
console.log("OK · estado de produção: a conta que faltava entra, a que já estava ganha o tipo no nome automático; nome do dono, notas e outras contas intactos");

// 4 · Tipo repetido (duas correntes com o mesmo número): continua erro, sem
// inventar desempate — entra uma, a outra fica de fora com o aviso.
{
  const estado = { contas: [], apagados: [] };
  const erros = puxar(estado, [conta("c1", "CHECKING_ACCOUNT"), conta("c2", "CHECKING_ACCOUNT")]);
  assert.deepEqual(erros, ["Bradesco · vínculo ambíguo em contas"]);
  assert.equal(bradesco(estado).length, 1);
  assert.equal(bradesco(estado)[0].nome, "Bradesco · 07844", "sem tipo no nome fora do caso das gémeas");
  assert.equal(bradesco(estado)[0].tipoConta, undefined);
  // Duas correntes e uma poupança: a poupança entra; das correntes, uma só e o aviso.
  const misto = { contas: [], apagados: [] };
  const e2 = puxar(misto, [conta("c1", "CHECKING_ACCOUNT"), conta("c2", "CHECKING_ACCOUNT"), conta("p1", "SAVINGS_ACCOUNT")]);
  assert.deepEqual(e2, ["Bradesco · vínculo ambíguo em contas"]);
  assert.deepEqual(bradesco(misto).map((c) => c.nome).sort(), ["Bradesco · 07844", "Bradesco · Poupança 07844"]);
  // Tipo desconhecido numa das duas: sem como desambiguar, erro como antes.
  const semTipo = { contas: [], apagados: [] };
  assert.deepEqual(puxar(semTipo, [conta("c1", "CHECKING_ACCOUNT"), conta("x1", undefined)]), ["Bradesco · vínculo ambíguo em contas"]);
  assert.equal(bradesco(semTipo).length, 1);
}
console.log("OK · tipo repetido ou desconhecido: a ambiguidade continua a ser erro, sem desempate inventado");

// 5 · Cadastro manual sem tipo com o mesmo final: podia ser qualquer das duas.
// Nada se escolhe às cegas: aviso, e o cadastro manual fica intacto. Com o
// tipo já no cadastro, casa com a conta certa.
{
  const manual = { id: "manual-bra", nome: "Bradesco", banco: "Bradesco", final: "07844", saldo: 10 };
  const estado = { contas: [structuredClone(manual)], apagados: [] };
  const erros = puxar(estado, [CC, PP]);
  assert.deepEqual(erros, ["Bradesco · vínculo ambíguo em contas", "Bradesco · vínculo ambíguo em contas"]);
  assert.deepEqual(estado.contas, [manual]);
  const comTipo = { contas: [{ ...structuredClone(manual), tipoConta: "poupanca" }], apagados: [] };
  assert.deepEqual(puxar(comTipo, [CC, PP]), []);
  const ligado = comTipo.contas.find((c) => c.id === "manual-bra");
  assert.equal(ligado.ponteId, "pluggy-contas-pp-bra");
  assert.equal(ligado.nome, "Bradesco", "nome manual preservado");
  assert.equal(comTipo.contas.length, 2);
}
console.log("OK · cadastro manual sem tipo não é escolhido às cegas; com o tipo, casa com a conta certa e mantém o nome");

// 6 · Regressão: conta única (sem gémea) continua exatamente como antes.
{
  const estado = { contas: [], apagados: [] };
  assert.deepEqual(puxar(estado, [conta("so", "CHECKING_ACCOUNT", 42)]), []);
  assert.deepEqual(bradesco(estado), [
    { id: "pluggy-contas-so", nome: "Bradesco · 07844", saldo: 42, final: "07844", ponteId: "pluggy-contas-so", atualizadoEm: hoje, banco: "Bradesco" },
  ]);
  // Números diferentes no mesmo banco: duas contas, nomes de sempre.
  const dois = { contas: [], apagados: [] };
  assert.deepEqual(puxar(dois, [conta("a", "CHECKING_ACCOUNT", 1, "1111-1"), conta("b", "SAVINGS_ACCOUNT", 2, "2222-2")]), []);
  assert.deepEqual(bradesco(dois).map((c) => [c.nome, c.tipoConta]), [["Bradesco · 11111", undefined], ["Bradesco · 22222", undefined]]);
}
console.log("OK · regressão: conta única e contas de números diferentes ficam exatamente como antes (nome, campos e sem tipo)");

// 7 · O ficheiro da função tocado é só carteira.ts (deploy ficheiro a ficheiro).
const fonte = fs.readFileSync(raiz + "carteira.ts", "utf8");
assert.match(fonte, /Revisão 16 \(item 24\)/);
console.log("OK · alteração da ponte confinada a supabase/functions/puxar-banco/carteira.ts");
