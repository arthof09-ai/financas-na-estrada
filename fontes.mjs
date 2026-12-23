// A aplicação e os testes sem minificação usam a mesma ordem de scripts.
// O catálogo também é importado pela função Deno como módulo ES.
import { readFileSync } from "node:fs";
export function fontes() {
  const ler = (nome) => readFileSync(nome + ".js", "utf8");
  const bancos = ler("supabase/functions/_shared/bancos").replace(
    /^export /gm,
    "",
  );
  return [
    '"use strict"',
    bancos,
    ...[
      "app",
      "carteira",
      "sync",
      "painel",
      "gastos",
      "demo",
      "movimento",
      "inicio",
    ].map(ler),
  ].join("\n;\n");
}
