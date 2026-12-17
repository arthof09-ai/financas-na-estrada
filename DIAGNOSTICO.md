# Finanças na Estrada | Diagnóstico anterior à construção

Revisão do build 39, commit 75d602b. Li a página inteira, o manifesto, a vigia, o service worker, os três esquemas SQL, as três funções de servidor, a documentação e o pedido. Reproduções em Chromium isolado, com operações de rede bloqueadas e dados sintéticos. Não consultei produção. Os arquivos mostram o comportamento previsto, não provam qual SQL ou cron está instalado.

## Decisão de produto

O motorista precisa conferir ganhos, descontar um gasto sem mexer na meta e voltar à rua. A tarefa da noite é diferente. É lançar o total exato por aplicativo e conferir o dia antes de fechar. A melhor base é manter o mesmo livro de lançamentos e dar dois atalhos para ele. Proponho um painel diário com ganhos em destaque, saldo e saídas ao lado, uma ação por fonte e entrada conjunta de totais. A data deve acompanhar a operação até o último toque.

Preservar os acertos do produto. Os dados registram a origem do dinheiro. Ajustes e gastos têm efeitos diferentes, a classificação do Pix pode ser parcial, os recordes importados têm precedência pelo maior valor e a semana respeita a folga. O guardião e a leitura prévia são defesas complementares. A conta, o endereço de instalação e as chaves dos dados antigos precisam continuar válidos.

## Riscos que vêm antes da aparência

| Prioridade | Evidência na versão original | Consequência e proposta |
|---|---|---|
| Crítica | carregar, guardar, restaurarLugar e sairDaConta usam uma chave por navegador. Sem SDK o arranque passa direto. | Uma segunda conta pode herdar o estado da primeira. Separar por ID autenticado, impedir abertura sem sessão e manter o legado sem dono separado até identificação. |
| Crítica | fundirEstados escolhe a nuvem mesmo se o usuário acabou de editar. Não copia anos. subirNuvem não confere o erro retornado da escrita. | Simulei uma meta editada para 123 contra a cópia 0. Voltou 0 e anos virou objeto vazio. Guardar uma base de comparação, enviar apenas se houver mudanças, verificar a revisão e a resposta. Manter a edição local pendente se houver conflito. |
| Crítica | sw.js guarda GET de qualquer origem, procura ignorando a consulta e limpa caches alheios. O HTML registra o worker depois de esperas assíncronas. | Pode devolver uma consulta antiga, até de outra sessão. Limitar o cache a arquivos estáticos da própria instalação e preservar o registro de push. |
| Alta | O Perfil promete que Pluggy fica no aparelho, mas as chaves integram settings, backup e envio. O guardião une settings. | Separar no dispositivo e retirar da carga e do backup. Verificar e, se necessário, rotacionar chaves antigas e sanear cópias no servidor antes da promoção. |
| Alta | confirmarTxBanco altera primeiro a pendência e só depois grava o lançamento com ID aleatório. A data vem de tx.data. | Uma interrupção pode perder o lançamento ou duplicá-lo. Usar confirmação transacional, com vínculo único, condição de pendência e possibilidade de corrigir a data se o banco só informar o repasse. |
| Alta | O guardião mantém IDs ausentes, mas aceita alteração de um ID pelo último escritor. O cliente corta exclusões em 800. Mapas removidos com delete reaparecem. | Preservar exclusões, usar valor explícito para limpar contador, testar aparelhos concorrentes e proteger campos novos de uma cópia antiga. |

## Fluxos e mecânicas

| Área | Constatação | Proposta verificável |
|---|---|---|
| Hoje | Na tela de 390 × 844 a barra ocupa a largura inteira para fechar o dia. O menu esconde as abas. Há emojis com aparência variável, um buraco na grade de três metas e explicações em letras pequenas. A mesma tela mistura uma diária passada e metas de hoje. | Usar marca de estrada, ícones vetoriais, hierarquia forte e navegação ao alcance do polegar. Distinguir data selecionada e metas atuais. Mostrar zero quando já está no ritmo e deixar a diária de referência explícita. |
| Lançar | A grade é fixa, há chaves duplicadas para Uber e 99. Produto desativado ainda aparece em divisões e edição. A semana não discrimina fontes. O passo 0,01 não impede o botão de arredondar frações digitadas. | Catálogo por conta com IDs estáveis, ocultar sem apagar, criar e renomear. Usá-lo no banco, Pix, ajustes, edição, filtros, totais e recordes. Validar centavos antes de gravar. |
| Extrato | Todos os lançamentos limita a 60 dias, sem busca. A semana divide pelo km parcial dos dias. Tiradas maiores que o ganho somem da fonte. | Paginar sem corte, pesquisar e filtrar. Manter km e horas da semana. Mostrar R$/km do mês pelo painel. Evidenciar ajustes sem fonte e valores negativos. |
| Produto e Pix | Comparar 23h50 e 00h10 por minutos civis perde o par. Para dias passados inventa 12h. Classificar como gasto não consome o saldo. Uma venda em dinheiro pode ficar gravada mesmo cancelando a duplicata. | Registrar hora real editável, comparar em ordem de jornada, aplicar a parte uma só vez e salvar venda e lançamento juntos. Manter custo, livre, confirmação manual e recorde de venda pendente. |
| Contas | Saldos manuais, investimentos, cartões e compromissos são úteis. Há avisos duplicados, mês inválido aceito, rótulo de cobrança e pouca separação entre valor fixo e fatura. | Separar carteira, ciclos e parcelas. Validar início, vencimento e quantidade. Dar destaque ao que vence e manter pagamentos na tela inicial. |
| Metas | O plano semanal usa quantidade proporcional de folgas. O teste usa dias marcados e compensações ou cota pelos menores ganhos. As duas regras são distintas. | Preservar as duas e explicar onde o extra entra. Manter dias específicos por mês e referência geral. Mostrar progresso e acesso direto a recordes e resumo. |
| Calendário | Lista só dias com movimento, ignora anos agregados em anosComDados e meses só com gasto. Uma importação agregada pode coexistir com diário do mesmo período. | Grade mensal, seleção de datas vazias, totais por nível. Não somar duas vezes agregados e lançamentos coincidentes. Mostrar a referência histórica à parte. |
| Recordes e resumo | Categorias repetidas manualmente. O resumo arredonda horas a uma casa. A base antiga é editável. | Calcular a partir do mesmo catálogo, distinguir período e base antiga. Identificar origem de km e horas. Não derivar tarifa de km diário nem de anos incompletos. |
| Perfil e push | Importar substitui sem validar a estrutura. Apagar local chama guardar. Desativar push pode ser desfeito no próximo arranque. avisos-diarios define vencimentoAviso mas não usa a lógica de parcelas. | Validar cópias, separar limpeza local, respeitar escolha de push e usar a regra de parcelas no servidor. Manter exportação e importação antiga. |
| Desenvolvedor | dono_resumo restringe por JWT, mas não traz total geral por pessoa. A quebra mensal ignora ajustes e usa meia-noite. | Manter autorização no servidor. Incluir total e nomes próprios das fontes na consulta, descontar ajustes e aplicar 04h. |
| Atualização | A vigia remove todos os registros. O dia restaurado pode ficar parado ao virar a madrugada. README descreve a versão local anterior. | Vigiar versão e troca de jornada, preservar sessão e formulários em uso, documentar instalação, dados e reversão. |

## Capacidade e evolução

Medi uma execução síncrona de irPara em Chromium nesta máquina, com quatro linhas por data, sem incluir pintura, rede ou tempo de login. O calendário levou 26 ms para 500 linhas, 234 ms para 5.000 e 2.572 ms para 20.000. É uma amostra, não uma previsão de celular. Cada ano chama doze meses, cada mês percorre até 31 dias e cada dia filtra o histórico inteiro várias vezes. Indexar por dia e mês ao mudar o estado e medir de novo.

O JSON inteiro por usuário mantém a compatibilidade mas tem limite de armazenamento e custo crescente de envio. A ponte lê até dez páginas por conta e o cliente traz 200 pendências. O processo de avisos lê todos os estados sem paginação. Depois desta etapa, medir bytes, tempo e conflitos com consentimento, paginar trabalhadores do servidor e planejar migração gradual para registros incrementais com reconciliação de totais. O ciclo mensal atual guarda só o último pagamento. Um histórico por competência permitiria recuperar atrasos de meses passados sem supor pagamentos.

## Critérios para promoção

Testar duas contas no mesmo aparelho, cópia antiga, gravação recusada, reconexão, importação desde agosto de 2025, duplicatas, 03h59/04h00, fim de mês, duas modalidades de plano, pagamento da última parcela, exclusão, Pix parcial e fonte nova em todos os períodos. Homologar Google, RLS, notificações e ponte em projeto separado antes da troca oficial. A demonstração visual deve funcionar sem credenciais nem gravações no projeto real.
