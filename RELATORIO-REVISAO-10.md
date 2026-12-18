# Build 40 · revisão 10 · correção urgente do item 19 (agregador como banco)

**Aprovada na auditoria interna para conferência do coordenador.** Ramo `codex/build40-revisao-10` de `financas-na-estrada-novo`, a partir de `4eced06` da `main`, revisão 9. Executado pelo Cláudio, continuando o desenho do Codex.

[Saída dos testes](TESTES-REVISAO-10.txt) · [Testes da ponte](tests/revisao10.mjs) · [Testes do aplicativo](tests/revisao10.py) · [Captura com a forma dos dados reais](docs/revisao10/contas-dados-reais.png)

## O defeito

Nas contas reais do dono, o campo `banco` de todas as contas estava como "MeuPluggy", o nome do conector. A instituição certa estava no campo `nome`. Havia duas causas:

1. **Ponte.** `puxar-banco` gravava o nome do conector como `banco` e `instituicaoPonte` em cada puxada. Quando a consulta ao conector falhava, ela reaproveitava o rótulo antigo sem validar. Um item agregador era tratado como se tivesse um banco só.
2. **Aplicativo.** `bancoInformado` devolvia o primeiro campo preenchido. "MeuPluggy" escondia o banco do nome, por isso apareciam o "M" genérico e uma fatia única no gráfico.

**Reprodução (VERIFICADO).** Na revisão 9, as quatro contas reais davam `{"nome":"MeuPluggy"}` sem logo. Os novos testes `tests/revisao10.mjs` e `tests/revisao10.py` falham na revisão 9 e passam na 10.

## O que mudou

**Catálogo compartilhado** (`supabase/functions/_shared/bancos.js`, usado pelo aplicativo e pela ponte):
- Os nomes do agregador nunca são instituição, em nenhuma grafia: MeuPluggy, Meu Pluggy, meu-pluggy, Pluggy. Novas funções `semAgregador` e `ehAgregador`.
- Ordem de identificação: instituição da ponte, campos declarados (`banco`, `instituicao` e variantes legadas) e, por fim, o título. **Vence o primeiro que casa com o catálogo.** Um campo que não casa nunca esconde outro que casa. Sem nenhuma marca, aparece o nome manual digitado, como antes.
- Num investimento, só o trecho do título antes do primeiro " · " serve de pista. Em "Reserva · CDB XP", XP continua sem decidir a custódia.

**Aplicativo:**
- Contas, cartões, gráfico "Por instituição", avisos de fatura, extrato e formulários usam a mesma identificação, sem o agregador.
- No extrato, o rótulo gravado no movimento vale quando casa com o catálogo. Senão, vale a instituição da conta ou do cartão ligado (`account_id`, agora incluído na consulta). O COMPE continua visível ("Inter · 077"). A regra da Uber Conta passou a identificar a Digio pela instituição e não pelo texto exato.
- Nos formulários de um produto da ponte, o campo Instituição mostra o banco reconhecido no cadastro, em modo somente leitura. Salvar sem mudanças não grava nada novo.
- Nomes de produto com o agregador aparecem sem ele em todas as telas.

**Ponte** (`puxar-banco/carteira.ts` e `ponte.ts`):
- O conector só identifica a instituição quando casa com o catálogo. Caso contrário, a instituição vem, produto a produto, dos dados do próprio produto na Pluggy, do cadastro já ligado no aplicativo (validado pelo catálogo) e, por fim, do banco conhecido do item em `ponte_itens`.
- O banco do item só completa um lote sem outra instituição identificada. Num lote com vários bancos, um produto sem pista não herda nada.
- O lote é separado por instituição, pois um mesmo item agregador pode trazer vários bancos.
- Um rótulo antigo só é reaproveitado se casar com o catálogo. Quando a instituição é conhecida, o rótulo inválido sai do cadastro e o nome "MeuPluggy · 12345" vira "Inter · 12345".
- Sem instituição identificada, um produto já ligado recebe os valores, mas banco e rótulo ficam intocados. Um produto novo não é criado e gera aviso.
- Os movimentos recebem a instituição da conta. Movimentos pendentes gravados com rótulo fora do catálogo são corrigidos. Para uma conta excluída no aplicativo, vale o último rótulo válido dos movimentos dela, o que corresponde ao caso extra que o Codex encontrou.
- Novo campo `rotulos` no retorno da função, com o número de movimentos pendentes reetiquetados.

**Versão:** `versao-app.json`, `REVISAO_APP` e o cache do service worker passaram para 40.10. As verificações das revisões 7 a 9 só tiveram o número de versão esperado atualizado.

## Correspondência com o trabalho do Codex

| Correção do Codex | Situação na revisão 10 |
| --- | --- |
| Reprodução na revisão 9 com os quatro nomes reais | VERIFICADO: refeita, e os testes novos falham na 9 |
| Validar o conector no catálogo | VERIFICADO: `conectorValido` em `ponte.ts` e em `carteira.ts` |
| Separar contas de bancos diferentes num lote | VERIFICADO: `origensDoLote` e `aplicarGrupo` |
| Não reaproveitar rótulo antigo sem validar quando o conector falha | VERIFICADO: cenários "indisponível" e "de outro item" |
| Perfil de teste com os 4 bancos: logos e fatias | VERIFICADO: `tests/revisao10.py`, fontes e minificado |
| Sincronizações repetidas com conector genérico, desconhecido e indisponível | VERIFICADO: 2 formas × 5 conectores × 3 puxadas, todos os valores intactos |
| Instituição preservada ao excluir a conta | RECONSTRUÍDO: o trecho original não estava disponível. A preservação foi feita na ponte, pelo rótulo válido dos movimentos, e o teste cobre o caso |

## Conferência dos valores

- Em 30 puxadas sobre a forma real, comparei todo o estado antes e depois, ignorando apenas `banco`, `instituicaoPonte` e `atualizadoEm`. Ficaram idênticos saldos, fatura, mínimo, limites, pagamento do ciclo, investimento, lançamentos e configurações.
- Quando a Pluggy informa um saldo novo, ele continua entrando: R$ 350,21 vira R$ 400,50 na Caixa.
- No aplicativo, `JSON.stringify(S)` fica igual depois de abrir o gráfico, a seleção e os formulários de conta e cartão.
- Na captura, os valores por banco são fictícios. Não acessei contas reais.

## Auditoria

Fiz quatro críticas, uma por ângulo, e um julgamento final. Régua de 0 a 1.000, com corte de 700. O juiz usa a média simples e exige que as quatro passem o corte. As notas são minhas avaliações técnicas, não uma revisão independente.

| Crítica | Nota | Evidências e limites |
| --- | ---: | --- |
| Preservação de valores e recursos | 930 | Nenhuma função ou tela removida, e a suíte inteira passa. Valores intactos em 30 puxadas e no aplicativo. Limite: quando a ponte conhece a instituição, ela remove um rótulo de conector fora do catálogo. Para um banco conectado fora do catálogo, o nome mostrado passa a ser o de `ponte_itens`. Não há caso assim nos dados do dono. |
| Ponte e dados | 870 | Desenho do Codex refeito. `deno check` sem erros, duas formas de item e cinco conectores. Limites: o campo `institution` dos produtos da Pluggy foi usado conforme a documentação lembrada, sem chamada real (RECONSTRUÍDO). Nos dados do dono, a identificação vem do cadastro, que não depende dele. A correção só vale nos dados depois da implantação da função. Há uma leitura a mais do estado por item a cada puxada. Pendências com mais de 45 dias não são reetiquetadas, e o aplicativo as identifica pela conta ligada. |
| Visual e telas | 900 | Quatro logos, quatro fatias na ordem dos valores, cores da paleta e cartão. Avisos, extrato e formulários sem o agregador, de 320 a 1.400 px. Limites: sem teste em telefone físico. Um produto sem nenhuma pista aparece como "Sem instituição". |
| Mecânicas e regressão | 920 | Os testes novos falham na revisão 9 e passam na 10, em fontes e no minificado. `npm test` termina com código 0. Limite: a ponte é testada com Supabase e Pluggy simulados. |
| **Juiz** | **905** | **Aprovada para conferência.** As quatro notas superam 700. Nenhum bloqueio material nos cenários exercitados. |

## Decisões para o coordenador (PENDENTE)

1. **Guia "Conectar banco" no Perfil. RESOLVIDO na revisão 10.2.** O documento de contexto geral (seção 9) manda que o nome da ferramenta nunca apareça "em tela nenhuma". Os cinco textos passaram a dizer "serviço de conexão": o passo do guia, a dica do último passo, o link, a introdução e as chaves locais. Nenhum passo, link ou campo foi retirado, e o link continua abrindo o mesmo endereço. Um teste confere o Perfil, cada passo do guia e todos os textos visíveis do código.
2. **Implantação.** Sem implantar `puxar-banco`, a carga das 4 em 4 horas continua gravando "MeuPluggy". Com a função nova, a primeira puxada grava Caixa, Inter, Itaú e Digio e corrige os movimentos pendentes. O aplicativo da revisão 10 já mostra tudo certo mesmo antes disso.

## Perfil de teste "Carteira real" (complemento da revisão 10)

O endereço de teste ganhou um quarto perfil de demonstração. Os passos para escolhê-lo:

1. Abrir o endereço de teste.
2. Tocar em **Modo de teste**, no canto superior direito. Abre o **Perfil**.
3. No quadro **Modo de teste**, tocar em **Carteira real**, o quarto botão, à direita de "Só Uber". O aplicativo recarrega nesse perfil.
4. Tocar em **Contas** na barra de baixo.

A carteira tem a forma exata dos dados de produção: quatro contas com `banco` e `instituicaoPonte` gravados como "MeuPluggy", vínculo da ponte e os nomes reais ("Caixa · Poupança final 3605-0", "Inter · Corrente final 4726-5", "Itaú", "Digio Uber Conta"). Tem os três cartões reais do dono, como estão no estado dele (confirmado pelo coordenador no servidor em 18/12/2026): criados pela ponte, com `banco` "MeuPluggy" e `instituicao` vazio. São "Caixa Visa Gold" final 4380, vencimento dia 28, id `carga0034`; "Inter MASTERCARD" final 6607, dia 12; e "Itaú MASTERCARD" final 4668, dia 10. Nos dois últimos, o id é igual ao `ponteId`. Os `ponteId` do teste têm o mesmo formato com identificadores fictícios. As faturas são fictícias. Uma fatura com vencimento já passado no mês do teste aparece paga, para o exemplo não mostrar um atraso que o dono não tem. Também há um movimento a confirmar no Extrato com "MeuPluggy". Saldos e faturas são fictícios. Lançamentos, metas e fontes seguem o perfil **Completo**.

Em Contas aparecem Caixa, Inter, Itaú e Digio com logos e cores da paleta, quatro fatias no gráfico e total de R$ 2.728,75. "MeuPluggy" não aparece em Hoje, Contas nem Extrato. [Captura do seletor](docs/revisao10/escolher-perfil.png) · [Captura de Contas](docs/revisao10/perfil-carteira-real.png).

- Os perfis Completo, Semanal e Só Uber continuam gerando os mesmos dados. A carteira de exemplo só foi movida para uma função própria, na mesma ordem.
- Os quatro botões ficam em duas linhas de dois, para "Completo" não quebrar a 320 px.
- **Versão 40 · revisão 10.2.** A 10.1 trouxe o perfil e a 10.2 o texto do guia e o cartão único. A cada entrega subiram `versao-app.json`, `REVISAO_APP` e o cache do service worker (`40.10.2`), porque a anterior já estava publicada no endereço de teste. Assim o aplicativo de teste se atualiza sozinho ao abrir, sem limpar dados. As verificações das revisões 7 a 10 só tiveram o número de versão esperado atualizado.
- Na 10.1 havia dois cartões de exemplo ("Inter Mastercard" e "Itaú Visa"). Saíram na 10.2 pela regra "nada que o dono não tenha pode aparecer como se fosse dele".
- Revisão 10.4: os três cartões reais voltaram ao perfil, com os dados confirmados pelo coordenador. O cartão provisório da 10.2 saiu. `ponte_itens` tem um item por banco (Caixa, Inter, Itaú, Digio), a forma "itens por banco" já coberta por `tests/revisao10.mjs`. Com a função nova implantada, a primeira puxada grava a instituição certa nas contas e nos cartões. [Captura dos cartões](docs/revisao10/perfil-carteira-real-cartoes.png).
- PENDENTE: o coordenador confirmou `banco` e `instituicao` dos cartões, mas não citou `instituicaoPonte`. As contas do perfil têm `instituicaoPonte` "MeuPluggy" e os cartões não. As duas formas dão o mesmo resultado na tela e estão cobertas pelos testes.

## Item 13 · título "Diária" (revisão 10.3, decisão do dono)

O quadro da tela Hoje que se chamava "De onde veio" agora se chama **Diária**. Mudou só o título. Ordem, conteúdo, botão "Gerenciar" e comportamento continuam iguais.

- `painel.js`: título do quadro na tela Hoje.
- `app.js`: dica do formulário de ajuste, que cita o mesmo quadro. "A baixa aparece também na "Diária" e nos recordes dela."
- Mantidos, por não nomearem esse quadro: "De onde veio este dinheiro?" (pergunta ao classificar um Pix), "De onde veio no mês" (subtítulo do Resumo do mês no Calendário) e "dizer de onde veio" (ajuda do Pix). Os relatórios antigos também ficam como estão, porque são histórico.
- `tests/revisao7.py` passou a exigir "Diária" no título e a ausência de "De onde veio". Versão 40 · revisão 10.3, cache `40.10.3`.

## Revisão 10.5 · correção de um defeito da revisão 10 (nome do produto)

**Defeito (VERIFICADO).** A revisão 10 criou em `carteira.js` a função `nomeProduto(c)`, que dá o nome de contas e cartões sem o agregador. Já existia em `app.js` uma `nomeProduto()`, que dá o nome do produto vendido ("bolo de pote" ou o nome que o utilizador escolheu). Os scripts partilham um escopo, e a declaração de baixo escondia a de cima. No aplicativo da revisão 10.4, `nomeProduto()` devolvia "Sem nome".

**Efeito.** Os rótulos do produto mostravam "Sem nome": "Vendi um …", "Vendas de … a aguardar o Pix", "O Pix do … caiu?", "Livre do … no mês/ano", "Diária de …" e o casamento de venda com Pix. Valores, lançamentos e contas não foram afetados.

**Correção.**
- A função dos cadastros passou a chamar-se `nomeCadastro(c)`, em todas as 9 chamadas. A `nomeProduto()` original não foi alterada.
- O teste novo `tests/unicidade.mjs`, que abre a suíte, falha se dois scripts declararem o mesmo nome. Na revisão 10.4 ele aponta exatamente `nomeProduto`.
- `tests/revisao10.py` confere `nomeProduto()`, também com um nome personalizado, e `nomeCadastro()`.
- Versão 40 · revisão 10.5, cache `40.10.5`.

## Execução e escopo

- `npm test` terminou com código 0: compilação, PWA, sincronização, banco local, ponte simulada, revisões 6 a 10 em fontes e minificado, e demonstração.
- `deno check supabase/functions/puxar-banco/index.ts` terminou com código 0. Deno 2.9.9.
- SHA-256 do `app.min.js` entregue e testado por HTTP (revisão 10.5): `90a2fbfaee6527b6246f0b1a8df1f3910a26db1954c8cdb7a268789d41004cfe`.
- Nenhuma mudança de SQL. Sem implantação, sem alteração da `main` e sem acesso ao repositório oficial ou às contas reais.
