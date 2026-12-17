# Finanças na Estrada · Build 40 · Revisão 3

Resposta a `PEDIDO-RODADA-3.md` da `main` em `a58b342` e à adenda de 16/12/2026. O aplicativo de teste usa dados fictícios por perfil. A conta real e a base de produção permaneceram intactas. Em **Perfil**, confira “Versão 40 · revisão 3”.

## Verificação dos onze itens

| Item | Decisão e comportamento | Onde conferir |
|---|---|---|
| 1 · Cópia local do 40 | Uma cópia ilegível fica separada por conta com o conteúdo original disponível para baixar. O cliente volta a consultar a nuvem. Se só a base de comparação falhar, recupera as alterações legíveis. Sem espaço para duplicar, bloqueia a sobrescrita do original. | `sync.js` e `tests/sync.py`. O teste baixa o arquivo, compara o conteúdo e troca de conta. |
| 2 · Execução independente | A suíte compila e serve o PWA e a demonstração por HTTP. Os testes de sincronização rodam com os fontes e com o minificado intacto. Conferem o SHA-256 e simulam o Supabase sem tráfego de produção. Críticos separados executaram os testes de interface, sincronização e banco. | [Saída integral da suíte](TESTES-RODADA-3.txt). |
| 3 · Bolo e Pix | Restabeleci as duas regras do 39. Quando o saldo deixa de cobrir a próxima venda ordenada por proximidade, a busca para. A janela de duas horas usa a hora civil. Uma venda às 23h50 e um Pix às 00h10 ficam separados mesmo na mesma jornada. | `tests/rodada3.js` e `tests/app.py`. Um Pix de R$ 10 cobre R$ 8, para diante de R$ 6 e deixa R$ 2 pendentes. |
| 4 · Recordes | `calcRecordes` usa a verificação `=== undefined` antes de incorporar o total histórico. O contador e o total detalhado têm prioridade. Um mês apenas com ajustes preserva a referência importada. | Chamada direta com R$ 45 detalhados e histórico de R$ 900 e 300 km. O recorde fica em R$ 45 sem herdar os km. |
| 5 · Estados vazios | Ícone, orientação e ação contextual para diária, Pix, extrato, filtros, importação, contas, cartões, investimentos, compromissos, mês, metas, recordes, avisos e resumo. | Teste os quatro cadastros em Contas e faça uma busca sem resultados no Extrato. |
| 6 · CSS | Removi o modificador de cor sem função. Há uma regra de aviso, um bloco por largura e um gradiente principal com variáveis responsivas. Na base lida havia uma única definição literal de `.aviso` e uma regra compartilhada de largura para `#avisoNuvem`. | `app.css` e `app.min.css`. |
| 7 · Peso inicial | O SDK entregue pelo fornecedor já tinha símbolos compactados. A nova compilação reduz 116.087 para 114.420 bytes. A versão conectada carrega o SDK local apenas quando precisa da sessão. A demonstração elimina o SDK do HTML, da distribuição e do cache. | A medição é de bytes de arquivo sem compressão HTTP. A versão conectada ainda precisa do SDK. O teste valida sua inicialização local e a ausência na demonstração. |
| 8 · Contraste | A cor secundária passou de `#57706d` a `#385351`. A razão de contraste subiu de 5,32 para 8,32 sobre branco e de 4,94 para 7,72 sobre o fundo do aplicativo. | Valores calculados pela luminância relativa. A legibilidade sob sol direto ainda requer teste físico. |
| 9 · Valores brasileiros | O leitor aceita `1.234,56` e `-1.234.567,80`, inclusive no importador antigo. Recusa agrupamento inválido como `12.34,56`. Um ponto isolado sem vírgula continua decimal para preservar o formato anterior. | `tests/sync.py` e `tests/rodada3.js`. |
| 10 · Cópia sem titular | **Contesto a adoção por simples confirmação.** Sem sessão anterior e sem identificador em comum, qualquer usuário de um celular compartilhado poderia reivindicar o saldo de outra pessoa. Conservei a cópia separada, com aviso sem expor valores. A migração é automática quando há vínculo. Um marcador corrompido também suspende a adoção. | `tests/sync.py` simula a conta sem correspondência e depois a conta que tem um lançamento em comum. |
| 11 · Dias trabalhados | A soma diária em centavos dos ganhos confirmados precisa **superar R$ 100,00**. Gastos, ajustes e pendências ficam fora do corte. Todos os ganhos continuam nas contas financeiras. Calendário, médias, meta, extra de folga, demonstração e as duas funções do servidor usam a nova regra. | `tests/jornadas.json`, `tests/jornadas.js` e `tests/banco.mjs`. A contagem de um período importado que só possui agregado permanece a informada na origem. |

## Adenda em números

| Ganhos confirmados no dia | Conta |
|---|---|
| R$ 8,86 | Não |
| R$ 100,00 | Não |
| R$ 100,01 | Sim |
| R$ 60,00 + R$ 40,01 | Sim |
| R$ 91,14 + R$ 8,86 | Não |
| R$ 50,00 só de produto | Não |
| R$ 101,00, mesmo com ajuste de R$ 99,00 | Sim |
| R$ 99,00 + R$ 1,005 de importação antiga | Sim, R$ 100,01 em centavos |

O oitavo caso foi acrescentado após a revisão do juiz. O aplicativo e o banco arredondam cada parcela para centavos antes de testar o corte. Cada caso também recebe um gasto e um ganho pendente que não influenciam a decisão. A amostra sintética de 260 jornadas excluiu 13 abaixo do corte e 4 no limite, resultando em **243**. Esse teste reproduz as frequências informadas pelo dono. O histórico privado não foi consultado.

A nova regra do servidor está nos arquivos `supabase/fase2-schema.sql` e `supabase/build40.sql`. As definições foram executadas somente em PostgreSQL em memória. Uma instalação antiga ainda pode mostrar a contagem antiga até a atualização autorizada do servidor.

## Auditoria interna

A escala do dono considera 0 um resultado normal, 1.000 a perfeição e 700 a nota mínima. Os quatro críticos examinaram a entrega por ângulos diferentes. Depois dos reparos, voltaram a avaliar o pacote `ea5cd333` do commit `491714d`. As notas são avaliações internas. A decisão de promoção continua com o dono.

| Ângulo | Antes dos últimos reparos | Reavaliação | Evidência e correção |
|---|---:|---:|---|
| Nada foi tirado | 875 | **945** | Comparação com o build 39. Reaparecem nas explicações os dias extras e os dias até domingo. Voltou a ser possível salvar faturas com crédito de estorno. O resumo avisa sobre a regra antiga em servidores desatualizados. |
| Dados e sincronização | 665 | **860** | Uma exclusão concorrente podia fazer desaparecer R$ 60 de um Pix de R$ 100. A fusão agora considera a exclusão ao comparar o grupo de partes. O crítico verificou a conservação dos R$ 100 em 49 combinações locais e executou os testes de sincronização e banco. |
| Visual | 828 | **880** | O filtro de mês cortava o ano e os botões Salvar quebravam a palavra em duas linhas. O campo ganhou largura e os botões ficaram com 78 × 46 px nos tamanhos verificados. O crítico reviu as telas de 320, 390 e 1.400 px. |
| Mecânicas | 680 | **905** | Uma retirada que zerava a fonte reativava o histórico, chegando a trocar R$ 0 e um dia por R$ 8.000 e 24 dias. A prioridade agora depende da existência de ganho confirmado. Confirmados R$ 0 no mês e no ano, com zero dias para ganho de R$ 100 e um para R$ 120, após ajuste integral. |

### Outros achados corrigidos durante a auditoria

- Duas classificações do mesmo Pix ou duas confirmações de uma venda podiam gerar dois créditos. O grupo confirmado na nuvem permanece nos totais. A opção do aparelho fica disponível para conferência, inclusive no backup, sem impedir o envio de outros lançamentos.
- Editar de R$ 60 para R$ 90 a parte de um Pix aberto de R$ 100 agora deixa R$ 10. A exclusão devolve o valor ao saldo pendente e uma edição que excede o saldo é recusada.
- Uma aba antiga podia substituir alterações offline de outra. A gravação e a sincronização verificam a cópia compartilhada. Há testes para uma pendência gravada entre duas leituras.
- Também foram protegidos o calendário salvo, o marcador de migração e a leitura das chaves locais de integração. O importador antigo passou a aceitar os mesmos números brasileiros do backup.
- O exemplo do desenvolvedor passou a refletir os lançamentos do perfil de demonstração. O texto de Metas explica o corte pela soma diária.

### Validação e limites

O comando `npm test` saiu com código **0**. A interface foi servida em Chromium local, incluindo a reabertura offline e larguras entre 320 e 1.400 px. O teste de sincronização intercepta o endereço do aplicativo no navegador, entrega os arquivos locais e simula o SDK. Houve ainda uma verificação de carregamento do SDK real localmente. As funções SQL foram testadas em PGlite com usuários fictícios e políticas de acesso.

| Artefato | Bytes | SHA-256 |
|---|---:|---|
| Aplicativo compilado | 135.898 | `af4ff72e654f85f989e652e09b8807a45635c2ea60dd2f7df18371d3de74d45f` |
| Demonstração de teste | 135.494 | `e88476fcc7589ece16122743358155cf90f093c6ec1f4a55aa26630fb87d4082` |

O pacote de teste usa configuração fixa de demonstração e não inclui as chaves oficiais. A cópia preparada para envio tem o mesmo SHA-256 da demonstração exercitada na suíte. A validação local não comprova o login Google real, a ponte bancária real, as notificações em aparelhos físicos ou a atualização da cópia hospedada. A prévia gerenciada do Sites não pôde ser verificada.

### Parecer do juiz

**890/1000 · Acima do corte de 700 para a bancada de testes.** O primeiro parecer, de 875 pontos, detectou a divergência de R$ 99 + R$ 1,005. Depois do ajuste em `e4500fa`, o juiz reproduziu os dois hashes finais, verificou 300.001 arredondamentos e confirmou a contagem de 10.001 centavos. A suíte completa foi executada novamente nos pacotes finais.

Resta uma ressalva para arquivos antigos com várias frações de centavo. A regra de contagem agora coincide nos dois lados. Nos totais financeiros do servidor, o SQL mantém a soma dos valores originais. O painel trabalha em centavos por lançamento. Para dados com no máximo duas casas decimais, essa diferença de precisão não se aplica. A avaliação não autoriza promover o aplicativo ou atualizar o banco oficial.
