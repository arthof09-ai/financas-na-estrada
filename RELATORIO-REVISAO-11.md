# Build 40 · revisão 11 · gestão de gastos dos cartões

**Aprovada na auditoria interna para conferência do coordenador.** Ramo `codex/build40-revisao-11` de `financas-na-estrada-novo`, a partir da revisão 10.5 (`c57d085`). Executado pelo Cláudio.

[Saída dos testes](TESTES-REVISAO-11.txt) · [Teste da ponte](tests/revisao11.mjs) · [Teste do aplicativo](tests/revisao11.py) · [Captura do cartão Inter](docs/revisao11/cartao-inter.png) · [Captura da gestão geral](docs/revisao11/gestao-geral.png)

## Ordem de implantação (servidor antes do aplicativo)

1. `supabase/revisao11-compras.sql`: cria a tabela `compras_cartao`. O aplicativo só lê, e cada utilizador só vê as próprias linhas. Ninguém apaga, nem a função da ponte.
2. Função `puxar-banco` da revisão 11.
3. Aplicativo da revisão 11.

Se a função for implantada antes da tabela, a ponte continua exatamente como na revisão 10, sem erro (testado). Com a função implantada, a primeira puxada busca todo o histórico que a Pluggy tiver guardado de cada cartão, até 366 dias. Nas seguintes, busca 90 dias, o bastante para parcelas lançadas e mudanças de estado e de fatura.

## Forma real dos dados (medida pelo conector Meu Pluggy em 18/12/2026, só leitura)

Os identificadores dos três cartões no Meu Pluggy são os mesmos `ponteId` do estado do dono, então as ligações da ponte enxergam as mesmas contas (VERIFICADO). Abaixo, só a forma dos dados. Nenhum valor ou estabelecimento do dono entrou no repositório.

| Ponto | Caixa | Inter | Itaú |
| --- | --- | --- | --- |
| Compras devolvidas (até 366 dias) | 13 | 200 | 111 |
| Mais antiga | 01/10/2026 | 12/01/2026 (de fevereiro a março, nada) | 13/05/2026 |
| Faturas listadas | 2 | 6 | 6 |
| Categoria vazia | 0 | 0 | 2 |
| Pendentes | 4 | 15 | 0 |

- **Data.** O conector devolve só a data, sem hora. A API usada pela ponte manda data e hora. A hora só aparece quando não é meia-noite, para nunca inventar (PENDENTE: confirmar na primeira puxada real se a hora é a da compra).
- **Parcelas.** O conector não traz os metadados de parcela. No Itaú, a parcela vem na descrição ("… A01/03", "… A02/03", "… A03/03"), as três com a data da compra. Por isso a parcela n conta n−1 meses depois. Se a API mandar número, total e data da compra (`creditCardMetadata`), esses dados têm prioridade e são guardados (RECONSTRUÍDO a partir da documentação; não medido).
- **Pagamentos.** Os pagamentos chegam como crédito e a Pluggy os categoriza mal: "PAGAMENTO ON LINE" aparece como *Shopping*. A regra é nossa: todo crédito no cartão (pagamento, estorno, cashback, ajuste) fica fora dos gastos.
- **Saldo anterior.** A Caixa lança "TOTAL DA FATURA ANTERIOR" como débito. Isso não é gasto e também fica fora.
- **Hora e fatura.** Não houve como medir pelo conector: a hora da compra e o vínculo de cada compra com a fatura (`billId`). A ponte guarda os dois quando vierem.

## O que mudou

**Ponte** (`puxar-banco/compras.ts` e `ponte.ts`):
- Cada transação de cartão é gravada em `compras_cartao`: insere a nova e atualiza a que já existe (estado, fatura, parcela), sem duplicar e sem apagar.
- As compras recebidas são gravadas mesmo que a paginação falhe depois.
- O extrato "Do banco — a confirmar" continua só com os últimos 45 dias, como antes.

**Aplicativo:**
- **Nova tela Gastos**, que aparece no menu Mais e na barra lateral.
- **Tocar no cartão** (em Contas) abre a fatura dele item a item. O cartão também ganhou o link "Ver gastos". Editar e Marcar como paga continuam lá.
- **Fatura item a item, por mês.** Cada compra mostra descrição, valor, data, hora (quando o banco dá), parcela ("Parcela 2/3" ou "Parcela 2" sem total) e "Pendente no banco".
  - Os meses passados ficam visíveis, com navegação de mês a mês.
  - Uma pendente que já virou lançada (mesmo cartão, valor e loja, até 10 dias) fica guardada, mas não conta duas vezes.
- **Categorias nossas**, 13 no total, decididas em três passos: primeiro a correção do dono, depois as regras por palavra, por fim a categoria da Pluggy quando vier.
  - Tocar na categoria de uma compra permite corrigir a do estabelecimento. A correção vale para as compras guardadas e as próximas e pode voltar a "Automática".
- **Gestão em dois níveis**, por cartão e geral, com:
  - total do mês comparado com o mês anterior;
  - gasto por categoria, e tocar numa categoria filtra a lista;
  - onde mais gastou;
  - assinaturas;
  - gastos que se repetem.
- **Escolha dos cartões.** Em "Cartões na gestão", cada cartão tem um interruptor para entrar ou sair da gestão geral, sem apagar nada. Um cartão fora continua em Contas, com fatura e avisos, e a gestão dele continua ao tocar nele. A escolha fica no estado de cada utilizador (`settings.foraDaGestao`) e não está no código.
- **Item 23.** No nome ao lado da logo, só "Estrada" fica verde.
- **Perfil "Carteira real".** Ganhou compras fictícias na forma medida: categoria vazia, compra sem hora, parcelas na descrição, parcela sem total, pagamento como crédito, "TOTAL DA FATURA ANTERIOR" e histórico curto na Caixa. O cartão da Caixa já aparece fora da gestão, como no caso que o dono deu.
- **Estado.** Só ganhou as duas definições de cada utilizador: `settings.categoriasLoja` e `settings.foraDaGestao`. O guardião do servidor já une `settings` por chave, então nenhuma mudança de servidor é necessária para elas.

**Para o dono:** na conta real, o cartão da Caixa começa dentro da gestão, porque a escolha é dele e não vai para o código. Basta tocar uma vez no interruptor do cartão em Gastos → "Cartões na gestão".

## Regras de classificação

- **Assinatura.** Uma cobrança por mês, sem parcelas e fora de tarifas. Vale para serviço digital em 2 meses ou mais com valor estável (até 25% de diferença), ou para qualquer outro tipo em 3 meses ou mais com o mesmo valor. Por isso posto, mercado e anuidade não viram assinatura.
- **Gasto que se repete.** Aparece em 3 meses ou mais, ou em 4 compras ou mais, sem contar as parcelas de uma mesma compra.
- **Não é gasto.** Crédito no cartão e saldo da fatura anterior. Esses itens aparecem na fatura, marcados com "não conta como gasto".

## Testes

- `tests/revisao11.mjs` (ponte):
  - data e hora, só quando o banco informa a hora;
  - compra na forma da tabela: categoria vazia, parcela sem total, fatura, pagamento;
  - histórico inteiro na primeira puxada e 90 dias depois;
  - pendente que vira lançada atualiza sem duplicar;
  - compra que deixa de vir não é apagada;
  - extrato em 45 dias;
  - servidor sem a tabela.
- `tests/revisao11.py` (aplicativo, fontes e minificado):
  - item 23;
  - cartão manual;
  - cartão Inter: R$ 645,05 em dezembro, com hora, sem hora, pendente sem duplicar, categoria vazia e pagamento fora;
  - parcelas 1/3, 2/3 e 3/3 em outubro, novembro e dezembro, e a parcela sem total;
  - gestão geral: R$ 1.151,13 sem a Caixa, R$ 1.629,89 com ela e de volta, sem apagar o cartão;
  - Caixa sozinha: R$ 478,76, sem o saldo anterior nem o boleto;
  - assinaturas e gastos que se repetem;
  - correção da categoria e volta à automática;
  - estado intacto fora das duas definições;
  - de 320 a 1.400 px sem rolagem lateral.
- Os dois testes falham na revisão 10, que não tem a tela Gastos nem a tabela.
- `npm test` terminou com código 0, incluindo as suítes das revisões 6 a 10, o teste de unicidade de nomes (10.5) e a demonstração.
- `deno check` da função terminou com código 0.
- Mocks das suítes 6 e 10: aceitam a tabela nova; as asserções ficaram iguais.
- Versão 40 · revisão 11, cache `40.11`.

## Auditoria

Fiz cinco críticas, uma por ângulo, e um julgamento final. Régua de 0 a 1.000, com corte de 700. O juiz usa a média e exige que todas passem o corte. As notas são minhas avaliações técnicas, não uma revisão independente.

| Crítica | Nota | Evidências e limites |
| --- | ---: | --- |
| Fidelidade ao pedido | 850 | Os 8 pontos do dono e o item 23 estão atendidos e testados. Limites: a "fatura" é agrupada pelo mês do gasto (mês da compra, com a parcela no mês dela), não pelo ciclo de fechamento, porque o fechamento vem nulo dos três bancos. O vínculo com a fatura fica guardado para quando vier. Na conta real, a Caixa sai da gestão com um toque do dono. |
| Ponte e dados | 860 | Nunca apaga, nunca duplica e degrada sem a tabela; `deno check` sem erros. Limites: a profundidade do histórico depende do que a Pluggy guardou (medido acima). Hora e metadados de parcela da API não foram medidos (RECONSTRUÍDO). Uma pendente que reaparece com outro id é reconhecida por semelhança, o que é heurístico. |
| Visual e uso | 870 | Capturas a 390 px e nenhuma rolagem lateral de 320 a 1.400 px. Interruptor com `role="switch"` e cartão tocável pelo teclado. Limites: sem teste em telefone físico. A faixa de cartões rola na horizontal. Nomes de lojas longos quebram em duas linhas. |
| Preservação e regressão | 880 | Nada retirado, suíte inteira passando, estado intacto fora das duas definições e mocks antigos com as mesmas asserções. Nesta auditoria encontrei o defeito do `nomeProduto()` da revisão 10, corrigido à parte na revisão 10.5. |
| Privacidade e segurança | 900 | Dados reais lidos só para medir a forma; no repositório só entram contagens e datas de início. A tabela é só de leitura para o utilizador e não há permissão de apagar para ninguém. Lojas fictícias na demonstração. |
| **Juiz** | **872** | **Aprovada para conferência.** Todas as notas superam 700. Nenhum bloqueio material. |

## Pendências e próximos passos

- PENDENTE: aplicar o SQL e implantar a função, nessa ordem. Depois, na primeira puxada, medir na tabela por banco: quantas compras vieram, desde quando, se há hora e se vêm `creditCardMetadata` e `billId`.
- PENDENTE: decidir se a fatura deve agrupar por ciclo de fechamento. Isso só é possível se o banco informar o fechamento ou o vínculo com a fatura.
- Próximas missões: item 18 (revisão 12) e item 21 (revisão 13), em ramos próprios a partir da `main` que tiver a revisão 11.

## Execução

- SHA-256 do `app.min.js` entregue e testado por HTTP: `fff5086aae52961b60ec4a0cafdf055a56808aacbf57f7debee47971ae98ea3f`.
- Sem acesso às contas reais além da leitura do conector Meu Pluggy. Nada implantado. A `main` e o repositório oficial não foram alterados.
