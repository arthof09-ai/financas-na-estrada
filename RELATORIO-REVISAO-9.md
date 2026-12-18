# Build 40 · revisão 9 · composição por instituição

**Item 17 aprovado na auditoria interna para avaliação do dono.** Ramo `codex/build40-revisao-9` de `financas-na-estrada-novo`, a partir de `a1dc590` da `main`, revisão 8.

[Capturas e paleta das 48 instituições](docs/revisao9/README.md) · [Saída dos testes](TESTES-REVISAO-9.txt) · [Testes da revisão](tests/revisao9.py)

## Como ler a carteira

Em **Contas**, a barra no topo mostra quanto está nas contas e quanto está investido. Os quatro atalhos continuam à mão antes do gráfico. Em **Por instituição**, o círculo segue a ordem dos valores da legenda, do maior para o menor, a partir das 12 horas e em sentido horário.

Toque numa fatia ou no botão do banco para ver a composição. A logo e o nome aparecem no centro, e a divisão entre contas e aplicações abre logo abaixo do par de botões escolhido. Toque de novo para fechar. Pelo teclado, use Tab e Enter ou espaço. Os botões informam o estado de seleção e a área de detalhes anuncia a mudança.

![Carteira com oito marcas e totais por tipo](docs/revisao9/oito-instituicoes.png)

## Conferência das cinco regras

1. **Cor da marca.** Conferi os 48 ícones locais, incluindo as cores mais frequentes sem fundo branco. A paleta em [carteira.js](carteira.js) usa as chaves do [catálogo da revisão 8](supabase/functions/_shared/bancos.js). Os tons foram ajustados dentro das famílias de marca. Para a Caixa usei o azul presente no degradê do ícone. Para o Itaú prevaleceu o laranja fechado pedido pelo dono, mantendo a logo azul original.
2. **Tons próximos.** Cada marca tem uma cor fixa. As 1.128 combinações de duas marcas têm distância euclidiana superior a 0,06 em OKLab, com mínimo medido de 0,063. As quatro duplas abaixo têm diferença superior a 0,10 no componente de luminosidade. Esses são critérios internos de comparação da paleta. A percepção varia com a tela e a visão da pessoa.
3. **Identificação.** Cada setor tem um botão com a mesma cor, logo, nome, valor e participação. Há uma pequena separação branca entre setores. Para uma instituição manual fora do catálogo, uso iniciais e um tom estável derivado do nome. Quando falta a origem, uso o símbolo de banco e o rótulo “Sem instituição”. Assim o saldo continua visível sem atribuir uma marca por engano.
4. **Consistência.** A mesma função identifica os bancos no gráfico, nas contas, nas aplicações, nos cartões, nos avisos de fatura, nas movimentações bancárias a confirmar e nas prévias de cadastro e do banco do produto no Perfil. As cores permanecem ao reordenar, alterar valores e alternar os perfis. A consulta usa apenas dados e imagens locais.
5. **Preservação.** Permanecem o total da carteira, os dois subtotais, a proporção por tipo na barra, os quatro atalhos, as listas e ações. Cartões e contas fixas continuam com seus próprios dados e pagamentos, fora do cálculo do patrimônio.

| Família | Tom mais claro | Tom mais fechado | Conferência |
| --- | --- | --- | --- |
| Laranjas | Inter `#FF8000` | Itaú `#BF4900` | [Celular](docs/revisao9/laranjas-vermelhos.png) |
| Vermelhos | Santander `#E40000` | Bradesco `#A60350` | [Celular](docs/revisao9/laranjas-vermelhos.png) |
| Verdes | PicPay `#14CF79` | Sicredi `#146E37` | [Celular](docs/revisao9/verdes-azuis.png) |
| Azuis | Caixa `#148DCE` | BTG Pactual `#195AB4` | [Celular](docs/revisao9/verdes-azuis.png) |

## Conferência dos valores

Na captura de oito instituições, R$ 8.100 em contas mais R$ 1.900 investidos dão R$ 10.000. O Inter tem duas contas que somam R$ 1.100 e uma aplicação de R$ 1.000. Sua fatia é R$ 2.100, ou 21%. Na [captura do Inter aberto](docs/revisao9/inter-aberto.png), o mesmo saldo representa 30,9% da carteira de quatro bancos, de R$ 6.800. A cor se mantém nos dois exemplos.

- A origem confirmada pela ponte tem prioridade. As variações de nome e os códigos reconhecidos da mesma marca são consolidados. O nome do emissor em “Reserva · CDB XP” continua sem determinar a instituição de custódia.
- Uma instituição com zero permanece na legenda. Valores positivos muito pequenos têm indicação de “<0,1%”. Os percentuais são arredondados individualmente.
- Se uma instituição tiver saldo líquido negativo, a lista mantém os valores assinados e a divisão por tipo. O círculo e os percentuais dão lugar a uma explicação, pois uma fatia negativa distorceria a leitura. Também há explicação para total zero ou divergência de arredondamento de valores importados com frações de centavo. A carteira vazia mantém os convites de cadastro.

## Auditoria final

Realizei a avaliação em quatro passagens críticas e um julgamento final. Régua de 0 (normal) a 1.000 (perfeição), com corte de 700. As notas são avaliações técnicas minhas. O julgamento final usa a média simples das quatro dimensões e exige que todas passem o corte.

| Crítica | Nota | Evidências e limites |
| --- | ---: | --- |
| Preservação de recursos | 950 | Conferi identificadores, ações e funções da revisão 8 e exercitei cadastro, edição, pagamentos, calendário, metas e navegação. Com muitas instituições, a lista de produtos fica mais abaixo. Os atalhos continuam acima do gráfico. |
| Dados e sincronização | 940 | Comparei 500 carteiras sintéticas com somas independentes em centavos, incluindo saldos negativos. A seleção preservou o estado financeiro. A suíte cobriu sincronização, conflitos e ponte simulada. A origem desconhecida continua dependente do cadastro. |
| Visual e acessibilidade | 890 | Conferi cores, foco e seleção, nomes longos e largura de 320 a 1.400 px. Fatias muito pequenas exigem a legenda para identificação e toque confortáveis. Faltam validação em telefone físico e avaliação com leitor de tela. |
| Mecânicas | 932 | Toque real do navegador em setor, seleção por teclado, fechamento, recálculo e seleção consecutiva das 48 marcas. A seleção é temporária e reinicia ao remontar a tela. |
| **Juiz** | **928** | **Aprovada para conferência.** As quatro notas superam 700. Nenhum bloqueio material encontrado nos cenários exercitados. |

Corrigi durante a conferência a separação insuficiente de alguns tons, inclusive Santander e Bradesco. No Extrato, a ponte podia enviar apenas um código. Agora a origem aparece como “Inter · 077”, preservando o código. Também protegi o detalhe do banco contra a exibição de zero negativo por arredondamento e mantive a abertura junto da linha selecionada em listas longas.

## Execução e escopo

- `npm test` concluiu com código 0. Inclui compilação, PWA e uso offline, sincronização, banco local, ponte simulada, revisões 6 a 9 em fontes e pacote minificado, além da demonstração isolada. As verificações anteriores das revisões 7 e 8 só tiveram o número esperado de versão atualizado.
- `deno check` concluiu com código 0 para `supabase/functions/puxar-banco/index.ts`. Nenhuma mudança de SQL, ponte ou sincronização.
- SHA-256 do `app.min.js` entregue e testado por HTTP — `bbc1f90bdc70693787579d7d4e55890714968933a1bd9c108fdf5f5f70af187d`.
- Capturas do minificado com dados fictícios em Chromium 156. Sem acesso a contas reais. Entrega restrita ao ramo do repositório novo, sem implantação, alteração da `main` ou acesso ao repositório oficial.
