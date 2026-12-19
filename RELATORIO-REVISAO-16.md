# Build 40 · revisão 16 · Bradesco corrente e poupança (item 24) e a Apple sai da tela

**Aprovada na auditoria interna para conferência do coordenador.** Ramo `codex/build40-revisao-16` de `financas-na-estrada-novo`, a partir da `main` com a revisão 15.2 (`1724fa9`). Executado pelo Cláudio, por palavra do Mestre ("O Claude pode fazer"). Nenhum dado real foi alterado. Versão 40 · revisão 16, cache `40.16`.

[Saída dos testes](TESTES-REVISAO-16.txt) · [Teste da ponte](tests/revisao16.mjs) · [Teste da entrada](tests/revisao15.py) · Capturas: [telefone](docs/revisao16/entrada-telefone.png), [computador](docs/revisao16/entrada-computador.png), [erro](docs/revisao16/entrada-telefone-erro.png)

## Ordem e arquivos do deploy

1. **Edge Function `puxar-banco`:** só **um** arquivo mudou: `supabase/functions/puxar-banco/carteira.ts`.
   - `index.ts`, `ponte.ts`, `compras.ts` e `_shared/` ficam como estão.
   - `deno check` sem erros.
2. **Aplicativo:** promover o cliente.
3. **SQL:** nenhum nesta revisão.

## Parte A · Item 24: Bradesco, duas contas com o mesmo número

**A causa (RECONSTRUÍDA do código e reproduzida em teste).** A Pluggy devolve a Corrente e a Poupança com produtos distintos e o mesmo número (00110784-4).
- A primeira conta a chegar cria o cadastro "Bradesco · 07844", com final 07844.
- Ao casar a segunda, a ponte procura cadastros do mesmo banco com o mesmo final e encontra o da primeira, já ligado a outro produto.
- Daí sai o aviso "Bradesco · vínculo ambíguo em contas", e a segunda conta nunca entra.

**A correção** (`carteira.ts`, casamento de contas bancárias):
- **Contas gémeas.** São contas com o mesmo número no mesmo lote e na mesma instituição, todas de tipos diferentes (`CHECKING_ACCOUNT` × `SAVINGS_ACCOUNT`). Nelas, o tipo entra na chave de casamento: cada uma só casa com um cadastro do mesmo tipo.
  - O tipo de um cadastro já ligado vem do próprio produto da Pluggy no lote. Por isso a conta que já está no estado em produção (sem tipo gravado) é reconhecida sem migração.
- **Identificadores e rótulos.**
  - Cada conta entra com o seu identificador (`pluggy-contas-<id da Pluggy>`), com `tipoConta` (`corrente`/`poupanca`) e os nomes "Bradesco · Corrente 07844" e "Bradesco · Poupança 07844".
  - Isto segue o padrão "Banco · final" que a ponte já usava, com o tipo antes do final.
- **A conta que já está no estado.** Se ainda tiver o nome automático antigo ("Bradesco · 07844"), ganha o tipo no nome. Um nome dado pelo dono nunca é tocado; notas e outros campos ficam.
- **Sem desempate inventado:**
  - duas correntes com o mesmo número continuam a dar "vínculo ambíguo em contas";
  - uma conta sem tipo informado também;
  - um cadastro manual sem tipo, com o mesmo final, também. Ele podia ser qualquer das duas, então não é escolhido e fica intacto. Se o cadastro manual tiver o tipo, casa com a conta certa.
- **Fora do caso das gémeas, nada muda.** Conta única e contas de números diferentes saem com o mesmo nome e os mesmos campos de antes (sem `tipoConta`).
- **No aplicativo,** editar uma conta preserva campos extra (`Object.assign`, conferido em `app.js`). O `tipoConta` não se perde ao editar.

**Efeito esperado em produção** (PENDENTE de conferência, porque não alcanço o projeto): na primeira puxada depois do deploy, a conta que faltava entra no estado. A que já lá estava passa a "Bradesco · Corrente 07844" ou "Bradesco · Poupança 07844", conforme o tipo, e o aviso de ambiguidade desaparece. Depois, a parcela do carro do dia 8 cai no saldo da conta certa.

## Parte B · O botão da Apple sai da tela

- **`ENTRADA_APPLE` voltou a `"auto"`.** Com o provedor desligado no painel, o botão "Entrar com Apple" não aparece, e o rodapé volta a dizer "ligados à sua conta Google". O comentário no código regista a decisão do Mestre e o motivo (custo anual e segredo semestral).
- **O código do botão fica** (nada se tira). Se um dia o provedor for ligado, o botão volta sozinho, como na revisão 15.
- **A secção "Ativar a Apple"** do RELATORIO-REVISAO-15.md fica como histórico. A ativação está abandonada por decisão do dono.

## Testes

- **`tests/revisao16.mjs`** compila o `carteira.ts` real e aplica lotes na forma das contas da Pluggy. Casos:
  1. Corrente e poupança com o mesmo número, em estado vazio, nas duas ordens, para o dono e para outra conta: as duas entram, com identificadores e rótulos distintos, sem erro.
  2. Quatro puxadas seguidas: continuam duas; o saldo de cada uma segue a sua conta.
  3. O estado de produção de hoje (só uma entrou, com o nome antigo), nas duas variantes: a outra entra, a existente ganha o tipo no nome; nome dado pelo dono, notas e outras contas intactos.
  4. Duas correntes iguais, duas correntes e uma poupança, e tipo desconhecido: a ambiguidade continua a ser erro.
  5. Cadastro manual sem tipo: aviso, cadastro intacto. Com tipo: casa com a conta certa e mantém o nome.
  6. Regressão: conta única e números diferentes exatamente como antes.
- O teste falha com o `carteira.ts` da revisão 15.2: sai o aviso de ambiguidade e só uma conta entra, exatamente o defeito medido em produção.
- `ponte6.mjs` e `revisao10.mjs`, as regressões da ponte com a carteira real do dono, continuam passando.
- **`tests/revisao15.py`**, em fontes e minificado:
  - modo `"auto"`: Apple escondida com o provedor desligado, rodapé só com o Google e o Auth consultado com a chave pública;
  - Apple visível com o provedor ligado, abaixo do Google, chamando `apple` com o mesmo erro;
  - Apple escondida quando o Auth não responde;
  - sem internet: Google desligado, Apple fora;
  - nos fontes, o modo forçado (`true`) da 15.2 continua testado.
- `npm test` com código 0, incluindo o teste SQL da revisão 14 num Postgres real.
- SHA-256 do `app.min.js` entregue e testado por HTTP: `f3450f5c3f0d480df9757c0e2507d9a385a9373786c27e1b7de1e3ac287b14dd`.

## Limites declarados

- A forma das contas do Bradesco (número repetido, `subtype` CHECKING/SAVINGS) é a que a missão mediu em produção e a que os testes usam. Não li a resposta real da Pluggy nesta revisão.
- Se a Pluggy não informar o `subtype`, o caso volta a ser ambíguo (erro), por desenho.
- Se o dono tiver um cadastro manual do Bradesco com o final 07844 e sem ponte, o aviso de ambiguidade continua até ele apagar esse cadastro ou ligá-lo à mão. Não escolho às cegas qual das duas contas ele representa.
- Não conferi o estado real do dono: a conferência da primeira puxada depois do deploy fica com o coordenador.

## Auditoria

Fiz cinco críticas, uma por ângulo, e um julgamento final. Régua de 0 a 1.000, com corte de 700. **As notas são a minha própria avaliação técnica, não uma revisão independente.**

| Crítica | Nota | Evidências e limites |
| --- | ---: | --- |
| Correção do item 24 | 860 | Causa reproduzida e fechada: as duas contas entram com identificadores e rótulos distintos, sem duplicar em puxadas repetidas, e o estado atual de produção converge sem migração. Limite: sem leitura da resposta real da Pluggy. |
| Não inventar desempate | 900 | Tipo repetido, tipo desconhecido e cadastro manual sem tipo continuam a dar erro, cada um com teste. |
| Regressão da ponte | 880 | Conta única e números diferentes ficam idênticos (sem campo novo); `ponte6` e `revisao10` passam; só um arquivo da função mudou. |
| Apple fora da tela | 880 | Modo `"auto"` com teste do escondido e do visível. O código fica, e o modo forçado continua testado nos fontes. |
| Verificação | 800 | Testes com o módulo real da função e navegador real para a entrada. Limite: nada foi testado contra a Pluggy ou o Supabase verdadeiros. |
| **Juiz** | **850** | **Aprovada para conferência.** Pendência: confirmar, depois do deploy de `carteira.ts`, que a primeira puxada traz as duas contas do Bradesco sem o aviso. |
