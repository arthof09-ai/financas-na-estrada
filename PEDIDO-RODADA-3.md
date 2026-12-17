# Rodada 3 — correções da bancada + auditoria geral do Codex

A bancada analisou a rodada de correções (build 40, revisão 2). Notas: críticos 880 / 620 / 620 / 640; juízes 640 e 630.

**A nota de corte do dono é 700. Abaixo de 700 não está aprovado.** Os dez itens obrigatórios da rodada anterior foram confirmados corrigidos de verdade, sem regressões materiais — mas a entrega ainda não passou da nota de corte.

## Os problemas que restam (encontrados pela bancada, com a fonte)

1. **`carregar()` sem proteção contra a cópia local do próprio build 40** (`sync.js` ~542, chamado por `inicio.js` ~213 antes de qualquer leitura da nuvem): o `JSON.parse`/`normalizar` da cópia local corre sem try/catch. Se essa cópia corromper, o aplicativo não abre nunca naquele aparelho, e o ecrã de erro manda "reabra para tentar de novo" perante uma falha que se repete sempre — sem nenhum caminho de recuperação dentro do aplicativo. Para a cópia legada do 39 já existe o desenho certo (quarentena + queda para a nuvem); falta o mesmo para a cópia atual.
2. **A suíte de testes nunca foi executada por ninguém independente** — os críticos leram os testes, não os correram. Nesta rodada: correr a suíte inteira, **também contra o pacote minificado servido** (`app.min.js`), e mostrar a saída verde na entrega.
3. **Dois desvios silenciosos no casamento bolo↔Pix** face ao 39: (a) `tentarCasamentoParaPix` usa `continue` onde o 39 usa `break`; (b) o `horaMin` trata a madrugada como +24h e abre uma janela de casamento através da meia-noite que o 39 não tem. A posição da bancada é reverter os dois ao comportamento do 39. Se achares que algum deve ficar, justifica na auditoria com o caso concreto — mudar comportamento de dinheiro sem avisar é que não pode.
4. **`calcRecordes` perdeu o guarda `=== undefined`** que o 39 tinha. Hoje só não quebra porque o único chamador passa meses importados — contrato frágil. Repor como defesa.
5. **Estados vazios intocados**: todas as superfícies vazias mostram a mesma frase cinzenta herdada do 39, sem ícone nem ação. É hoje a superfície mais fraca do produto.
6. **Resíduos na folha de estilos**: `.aviso` definido duas vezes com o mesmo conteúdo, classe vestigial `amarelo` sem regra nenhuma, `@media` duplicados (990 duas vezes, 740 duas vezes), `hero:before` redefinido em 4 sítios.
7. **`supabase.js` de 116 KB sem minificar** no arranque (o JavaScript inicial anda pelos 243 KB). O esqueleto cobre a espera, mas o peso persiste.
8. **Contraste do texto secundário** (`--suave`) fraco — o aplicativo é usado na rua, ao sol, por motoristas.
9. **`numeroLegado` não trata o separador de milhares** brasileiro (ex.: "1.234,56" tem de ler 1234.56).
10. **Canto da migração com coincidência zero de IDs**: hoje a cópia sem sessão é preservada com aviso em vez de migrada. Avaliar um caminho seguro de adoção confirmada pelo próprio usuário, sem risco de entregar a cópia à conta errada — ou justificar por que preservar é o desenho certo.

## A tua liberdade nesta rodada

Analisa cada problema por ti: resolve do jeito que achares melhor, e se julgares que algum item não precisa de correção, diz isso na entrega com a justificativa. A bancada revê tudo no fim — o que ela quer é o problema resolvido ou a justificativa de pé, não uma forma específica de código.

## Auditoria geral tua, no fim (obrigatória)

Depois de resolveres tudo, faz a **tua própria auditoria geral** à entrega, como a bancada faz: críticos separados por ângulo (nada foi tirado · dados e sincronização · visual · mecânicas) e um juiz a fechar, à procura de erros, divergências no código e no visual, e formas de melhorar que ninguém pediu. O que a auditoria encontrar de material, corrige antes de entregar e regista. Entrega junto:

- as notas por ângulo e a nota do juiz, na régua do dono (0 = normal/ok, 1000 = perfeição eterna; corte = 700),
- os achados da auditoria e o que foi corrigido em consequência,
- a lista do que fizeste em cada item 1–10 acima (resolvido e como, ou contestado e porquê),
- a saída verde da suíte executada, incluindo contra o pacote minificado.

## Limites que continuam

- **Não apliques o `supabase/build40.sql` em produção.**
- Publica a versão corrigida no endereço de teste (repo `financas-na-estrada-novo`, build 40, revisão 3).
- Nada pode ser tirado: toda a função e opção continua a existir.
