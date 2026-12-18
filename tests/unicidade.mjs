// Revisão 10.5 · os scripts do aplicativo partilham um escopo: duas funções
// com o mesmo nome fazem a de baixo esconder a de cima sem erro nenhum.
// Foi o que aconteceu com nomeProduto() (bolo de pote) na revisão 10.
import assert from "node:assert/strict";
import { fontes } from "../fontes.mjs";
const codigo = fontes();
const nomes = [
  ...codigo.matchAll(/^(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)/gm),
  ...codigo.matchAll(/^(?:const|let|var|class)\s+([A-Za-z_$][\w$]*)/gm),
].map((m) => m[1]);
const contagem = new Map();
for (const n of nomes) contagem.set(n, (contagem.get(n) || 0) + 1);
const repetidos = [...contagem].filter(([, v]) => v > 1).map(([k]) => k);
assert.deepEqual(repetidos, [], "nomes declarados duas vezes: " + repetidos.join(", "));
console.log(`OK · ${contagem.size} declarações de topo, nenhum nome repetido entre os scripts`);
