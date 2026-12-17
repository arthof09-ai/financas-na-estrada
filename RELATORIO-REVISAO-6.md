# Finanças na Estrada · Build 40 · Revisão 6

**Parecer interno do juiz — 852/1000. Aprovado para conferência do dono.** O corte é 700. A escala vai de 0 para o resultado normal a 1000 para a perfeição. Nenhum item foi contestado.

Ramo `codex/build40-revisao-6` de `financas-na-estrada-novo`, a partir de `c62c89b` da main. Esta entrega fica no ramo de revisão. O repositório oficial, a publicação das funções, o agendamento e o banco de produção ficaram intactos. Não há migração SQL nova.

## O que conferir

| Pedido | Resultado e como verificar |
|---|---|
| A · Estrada | O cabeçalho de Hoje usa a proposta 02, idêntica ao SVG do ramo `codex/estrada-estilo-logo`. O pacote de demonstração e o cache offline incluem o desenho. O fundo do login permanece como estava. |
| 1 · Hoje | Abrir 21/11/2025 pelo Calendário mostra a data completa junto aos ganhos e **Voltar para hoje** em dourado. O toque calcula a jornada naquele instante. Às 03h59min59s ainda vale a anterior e às 04h começa a nova. O próximo lançamento herda essa data. |
| 2 · Voltar | O histórico do navegador fecha o modal e depois a folha que estiver sob ele. A seguir volta pelas telas, datas e níveis do Calendário. A base é Hoje. Fechar com X, Escape ou Salvar descarta a entrada do diálogo. A troca de perfil não reaproveita a data alheia. |
| 3 · Metas | Hoje e Metas usam as mesmas contas. A cota do dia acompanha a semana. Semana e mês comparam o realizado com o ritmo do próprio prazo. A diária do plano e o valor para recuperar o ritmo do mês ficam separados. Toque em cada linha para ver a explicação. |
| 4 · Semanas | No mês, abra um intervalo para ver os dias e toque em um dia para ir a Hoje. As semanas vão de segunda a domingo. As pontas mostram apenas os dias do mês escolhido, evitando repetir dinheiro. Um agregado importado sem registros diários aparece sem divisão semanal. A grade, a lista anterior, os contadores e o minicalendário do cartão Semana foram preservados. |
| 5 · H.Forte | A ponte reconhece créditos bancários positivos da empresa na conta do dono. O aviso aparece em Hoje e no sino, com **Já vi**. A leitura é sincronizada e independe de confirmar ou ignorar no Extrato. O push abre os avisos, respeitando os formulários em edição. |
| 6 · Ponte | A consulta de movimentos continua com paginação, deduplicação e correção de datas pendentes. A ponte também atualiza saldos, data de atualização, cartões, fatura, vencimento completo, limites, mínimo e investimentos em reais quando disponíveis. Ver detalhes abaixo. |
| 7 · Conectar banco | Perfil traz explicação de segurança antes do botão **Ver tutorial**, com cinco passos e controles de retorno e avanço. A autorização do banco e o vínculo da conexão no servidor são etapas separadas. Os campos de chaves locais foram mantidos. |
| 8 · Ícone instalado | O manifesto, o HTML, a marca, as notificações e o cache 40.6 usam novos nomes físicos com `-f40r6`. O endereço inicial e o escopo permanecem os mesmos. Perfil → Renovar o ícone orienta a atualização no Android e iPhone e a proteção dos dados antes de reinstalar. |
| 9 · Pix | Em **Como recebeu** e **Como pagou**, Pix vem à esquerda e selecionado. Dinheiro continua à direita. Um ganho normal por Pix entra como recebido. A venda por Pix aguarda o casamento, inclusive com um Pix compatível já existente. Dinheiro confirma a venda na hora. |

## Como interpretar as metas

A meta semanal mantém a proporção de sete dias da meta do mês. O número de jornadas previstas na semana é sete menos as folgas. No plano mensal vale a quantidade de folgas configurada. No plano semanal vale a quantidade de dias marcados. A conta desconta as jornadas já trabalhadas antes de hoje, respeita a quantidade de dias que ainda cabem até domingo e exclui os extras do teste de folga. O corte dos dias trabalhados continua estritamente acima de R$ 100 antes de gastos e ajustes. O teste de extra conserva a exceção do dono e considera qualquer ganho positivo.

A cota de hoje divide o que faltava à semana **ao começar a jornada** pelas jornadas restantes, incluindo hoje. O valor principal desconta o que já entrou hoje uma única vez. A média recalculada do saldo semanal atual também aparece ao tocar na semana. Se não restar jornada prevista, aparece o saldo a recuperar caso a pessoa trabalhe na folga. Em dia de extra, aparece o valor do extra e a referência da próxima jornada, quando houver. Se a semana já estava coberta, a tela informa isso sem inventar um alvo de R$ 0,00.

Exemplo reproduzido em 16/12/2026, com meta de R$ 12.000 em 24 dias e duas folgas por semana. A diária de referência é R$ 500. Com R$ 11.000 na semana anterior, R$ 100 na segunda e R$ 400 na terça, o mês está adiantado. A segunda conta no dinheiro e fica fora da contagem de jornadas trabalhadas. A semana tem alvo de R$ 2.709,68 e quatro jornadas disponíveis. A cota da quarta é R$ 552,42. Depois de ganhar R$ 200 na quarta, faltam **R$ 352,42 hoje** e **R$ 2.009,68 na semana**. A recuperação mensal está em dia.

## Ponte e notificações

A futura publicação pelo responsável deve incluir a pasta de `puxar-banco` com `index.ts`, `ponte.ts` e `carteira.ts`. A função `avisos-diarios` também foi ajustada para as datas completas das faturas e para evitar cobranças sem valor a pagar. A atualização requer os segredos da Pluggy e, para push, as chaves VAPID que já atendem os avisos diários. O aplicativo não agenda as puxadas. O prazo de quatro horas depende da agenda do servidor e da atualização na instituição.

- **Contas** — O mapa confirmado é exclusivo do dono. Caixa Poupança final 3605-0 corresponde a `carga0031`, Inter Corrente final 4726-5 a `carga0032`, Itaú a `carga0033` e Digio Uber Conta a `manual-digio`. Sem final informado, a associação inicial pelo banco exige uma opção inequívoca. A ponte conserva o identificador da ligação e sinaliza ambiguidades. Zero e saldos negativos são válidos.
- **Cartões** — A identificação inicial usa banco e final do cartão. Uma fatura do vencimento correspondente tem prioridade sobre o saldo do cartão. Na ausência de uma fatura compatível, usa-se o saldo informado pela conta de crédito com a data do ciclo. Valor ou vencimento ausente preserva o último par válido e registra a limitação. A marcação manual de pagamento fica preservada. Uma fatura automática zerada ou credora não gera cobrança.
- **Investimentos** — A ponte busca todas as páginas por instituição vinculada e usa o saldo líquido da posição, não o valor da cota. Um resgate total explícito zera a posição vinculada. Uma resposta vazia ou uma falha não apaga a carteira. Registros manuais continuam acessíveis. Instituições ainda sem conexão dependem de autorização.
- **Concorrência** — A gravação compara usuário e revisão do estado. Em caso de disputa, a ponte relê a cópia mais recente e reaplica a atualização, até quatro tentativas. Preserva lançamentos, configurações, exclusões e outros campos. A falha de um produto ou banco é informada e os demais continuam.
- **H.Forte** — A descrição deve identificar a origem, por exemplo H.FORTE, H FORTE ou HFORTE. Na primeira sincronização a referência inicial é a jornada de 48 horas antes, para evitar disparos pelos 45 dias de histórico. Um crédito provisório da empresa só fica disponível para conciliação quando efetivado. A ponte registra o aviso por movimento e reserva o envio contra execuções simultâneas. Em falha parcial, a próxima puxada que reencontrar o crédito tenta novamente apenas os destinos pendentes. O push depende de inscrição e permissão no aparelho. A mensagem do telefone omite o valor. O aviso interno funciona sem push.

## Auditoria independente

| Ângulo | Nota | Verificação e correções |
|---|---:|---|
| Paridade, navegação e instalação | 860 | Comparação com a main e percursos no pacote minificado. Nenhuma função removida identificada. Corrigida a herança de data ao trocar de perfil. A atualização local do cache 40.4 para 40.6 carregou ícones e estrada sem rede. Testados também 53 recuos de dia para verificar o limite de histórico do Chromium e o retorno a Hoje. |
| Dados e sincronização | 825 | Quatro bancos, concorrência, fatura parcial, saldos negativos e zero, exclusões e falha de push. Corrigidas a associação por final com tipo errado, a mistura de ciclos e a repetição de envio para inscrições já atendidas. |
| Visual e usabilidade | 860 | Chromium em 320, 390, 992 e 1344 px. Correções de quebra do título Diária, contraste do saldo e retorno à semana expandida. O crítico conferiu os dois guias, o aviso e os dois formulários. |
| Mecânicas | 866 | Foram verificados 48 meses, incluindo fevereiro bissexto, virada às 04h, metas e Pix. Corrigidos o atraso fictício após ajuste negativo, o desconto indevido de extras no divisor e a antecipação de créditos futuros na meta. |
| **Juiz** | **852** | **Aprovado para conferência.** O juiz confirmou a arte escolhida e a cobertura dos nove itens. Pediu suprimir a cobrança de faturas automáticas zeradas ou credoras. A correção entrou antes da última execução verde. |

## Evidência e limites

[Saída completa da suíte](TESTES-REVISAO-6.txt). `npm test` terminou com código 0. Compilação, interface, sincronização em fontes e minificado, PGlite em memória, ponte simulada, nova jornada em fontes e minificado e demonstração isolada passaram. O `deno check` das duas funções também passou.

O teste do calendário em 48 meses, a atualização entre versões do cache e o limite do histórico foram verificações adicionais dos revisores. Os testes usaram dados fictícios. Não houve acesso às contas reais, envio de notificações reais, validação da página externa da Pluggy nem teste do lançador de um celular físico. O tempo de renovação do ícone é controlado pelo sistema. Uma interrupção entre a entrega de um push e a gravação do recibo ainda pode provocar repetição. Vale conferir no primeiro ciclo autorizado os finais, as datas e os valores que cada banco realmente fornece.
