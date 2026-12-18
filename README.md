# Finanças na Estrada · Build 40 · Revisão 11 para avaliação

O repositório de trabalho é `financas-na-estrada-novo`. A versão em uso pelos motoristas continua no endereço oficial. Esta proposta parte do commit `75d602b`, build 39. Veja a [rodada 3 e o relatório de auditoria](RODADA-3.md), as [correções da revisão 2](CORRECOES-B40.md) e o [diagnóstico original](DIAGNOSTICO.md).

Na [revisão 11](RELATORIO-REVISAO-11.md), gestão de gastos dos cartões: tocar no cartão abre a fatura item a item, com histórico guardado, categorias corrigíveis por estabelecimento, gestão por cartão e geral, e escolha dos cartões que entram na gestão. Exige aplicar `supabase/revisao11-compras.sql` antes de implantar a função. [Saída dos testes](TESTES-REVISAO-11.txt).

Na [revisão 10](RELATORIO-REVISAO-10.md), correção urgente do item 19: o nome da ferramenta de conexão (Meu Pluggy) deixa de ser tratado como banco no aplicativo e na ponte. Cada conta volta a mostrar a logo e a fatia da sua instituição. [Saída dos testes](TESTES-REVISAO-10.txt).

Na [revisão 9](RELATORIO-REVISAO-9.md), abra **Contas** e toque numa fatia ou na instituição para ver quanto está nas contas e quanto está aplicado. O gráfico usa as cores das 48 marcas locais. [Veja as capturas e a paleta](docs/revisao9/README.md) e [consulte a saída dos testes](TESTES-REVISAO-9.txt).

A [revisão 8 e sua auditoria](RELATORIO-REVISAO-8.md) partem da [revisão 7](RELATORIO-REVISAO-7.md), commit `cb60764`. [Veja as capturas](docs/revisao8/README.md), [as instituições verificadas](docs/revisao8/bancos.md) e a [execução da suíte](TESTES-REVISAO-8.txt).

Em Hoje, quatro fontes de renda e Gastos já ativam duas colunas. Em Calendário, escolha o mês e toque no intervalo de uma semana para ver ganhos, distância e horas dos dias. Em Contas, os atalhos levam a saldos, aplicações, cartões e contas fixas. O aplicativo e a ponte usam o mesmo catálogo, em `supabase/functions/_shared/bancos.js`.

A [revisão 6 e sua auditoria](RELATORIO-REVISAO-6.md) partem da revisão 5, commit `c62c89b`. O cartão Hoje usa a estrada em relevo aprovada. Veja também a [execução dos testes](TESTES-REVISAO-6.txt). A arte em `assets/marca.png` é a fonte dos ícones gerados por `npm run build`.

## Como avaliar

Fora do endereço oficial, a versão abre em modo de teste. Há três perfis fictícios em **Perfil**. No celular use **Mais → Perfil** ou toque em **Modo de teste**. Cada perfil tem seu próprio armazenamento neste navegador. O perfil Completo simula o dono, o Semanal folga na segunda e usa o extra, e o Só Uber permite testar uma fonte única. O botão de restauração repõe os exemplos do perfil. Não use dados financeiros reais no teste.

1. Em Hoje, toque no + de uma fonte. Pix vem selecionado nos formulários de ganho e de venda. Dinheiro continua disponível à direita. Adicione centavos ou use os valores rápidos. Depois use Várias fontes para adicionar os totais de dois aplicativos de uma vez.
2. Crie uma fonte em Novo lançamento ou em Perfil. Lance, ajuste, renomeie e oculte. Confira a mesma origem na semana expandida, no resumo, no calendário e nos recordes. Ocultar preserva os lançamentos passados.
3. Abra um mês no Calendário e escolha uma semana. Abra um dia e use Voltar para hoje ou o botão Voltar do celular. Confira o dia no lançamento e use Fechar o dia para km e horas. O contador do mês pode ser informado em Metas ou no mês do calendário.
4. No perfil Completo, confira uma pendência de banco em Lançamentos. Altere a data e a fonte antes de confirmar. A confirmação da demonstração é local.
5. Registre uma venda no Pix às 23h50 e um Pix às 00h10 na mesma jornada. Confira que ficam separados. Para testar a conciliação automática, registre uma segunda venda às 00h20 de valor inferior ao Pix. Divida o saldo. O valor pendente só conta para o recorde do produto até a confirmação.
6. Alterne os perfis, recarregue a página e confira o retorno ao lugar anterior. Teste a instalação em um navegador com suporte a PWA.

## Conferência de funcionalidades

| Antes | Agora |
|---|---|
| Menu no alto | Barra lateral em telas grandes. No celular, Hoje, Extrato, +, Contas e Mais. Extrato abre Lançamentos. O sino abre os avisos. |
| Sua diária | Hoje mostra ganhos, gastos, sobra, fontes, ações rápidas e histórico editável. As setas mudam a data. Tocar na data abre o mês. Tocar em Hoje volta à jornada atual. |
| Botão de fechar | Fechar o dia no painel e no menu +. Mantém km e horas do dia, sem inventar um valor por km. |
| Novo lançamento | +, atalho por fonte e entrada conjunta. Permanecem somas rápidas, dinheiro, Pix, data, nota, alerta de duplicata, gastos, retirada com ou sem fonte e conta fixa. Toque no lançamento para trocar valor, dia ou fonte e apagar. |
| Produto | Perfil → Produto e custo unitário. Nome, preço, custo, banco e ativação. No +, quantidade, acréscimo, data, hora, dinheiro ou Pix. Quantidade e livre permanecem nos resumos. |
| Pix e banco | Extrato e avisos. Classificação, divisão parcial, janela de duas horas e confirmação manual da venda. A lista bancária permite confirmar, corrigir a fonte e o dia ou ignorar. A ponte usa a data da transação ajustada às 04h. Quando a instituição informa só o repasse, a data da corrida depende da correção manual. |
| Avisos | Hoje, sino e Contas. Já paguei ou Já recebi continua disponível. Contas mantém carteira, saldos, investimentos, cartões, despesas fixas, recebimentos, totais atuais e futuros, parcelas e quitação. |
| Metas | Hoje mostra a cota calculada a partir da semana e o ritmo independente de cada prazo. A recuperação do mês fica separada. Toque para uma explicação e para ver a distribuição pelos dias restantes. Metas mantém dias gerais e do mês, folgas da semana, quantidade de folgas e teste do extra. |
| Semana | Gráfico diário navegável, com tabela em Detalhes da semana. Mostra ganhos por fonte, horas, km e extra. O R$/km da semana usa os km registrados nos dias. O do mês usa o contador mensal ou, para meses exclusivamente históricos, o km importado. O do ano aparece no calendário com a quilometragem registrada no ano. |
| Calendário | Anos, meses, semanas com subtotais, grade de dias, lançamentos e dados antigos. Há entrada em dias vazios. Agregados importados aparecem como referência se também houver lançamentos detalhados, sem duplicar totais. Meses fechados permanece em Lançamentos. |
| Resumo e recordes | Resumo em Metas, com origem, horas, médias e ganho por hora. Recordes ganhou seção própria com atalho em Metas, gerais, por ano e ajuste da base. Uber/99 legado continua separado. |
| Perfil | Fontes, produto, tutoriais de conexão e ícone, dados, exportação e importação do backup ou formato antigo, link de configuração, limpeza do aparelho. Na versão conectada também há Google, sair, chaves locais, estado de sincronização, notificações e reparo de inscrição. |
| Desenvolvedor | Só o dono. Dias, último lançamento, total mensal, composição e total geral dos lançamentos confirmados. O teste exibe um exemplo fictício. |

## Dias trabalhados

Somente jornadas com soma de ganhos confirmados acima de R$ 100,00 contam como trabalhadas. Gastos, ajustes e pendências ficam fora dessa soma. A regra vale para o calendário, as médias, o cálculo da meta e os resumos do dono. No teste de extra de folga permanece a regra especial aprovada na revisão 5. Qualquer ganho positivo conta para esse teste. Um dia de R$ 100,00 mantém esse ganho nos totais e acrescenta zero dias. Um agregado importado sem detalhes conserva a contagem fornecida.

## Compatibilidade e limites

O JSON por usuário continua em `public.estados`. As fontes personalizadas usam IDs estáveis em `settings.fontes`, com visibilidade em `settings.ativas`. O build preserva campos desconhecidos, recordes, IDs apagados e referências importadas. A unidade de lançamento é a jornada local iniciada às 04h. Ponte e rotinas do servidor usam Recife. A meta semanal usa a proporção de sete dias do mês. No plano semanal, o número de folgas determina os dias planejados. Para o extra, os dias marcados e as compensações contam. No plano mensal, valem os menores ganhos além da cota.

A sessão Google usa a chave do SDK no mesmo domínio. O cache financeiro e a navegação agora incluem o ID da conta. Na primeira abertura, a sessão existente recebe automaticamente os dados de `financasNaEstrada.v1` e a navegação de `financas-lugar`. O aplicativo registra a migração uma vez por aparelho, conserva a origem e reenvia pendências após uma leitura válida. Se a atualização ocorrer sem sessão, a cópia sem identificação espera a correspondência de IDs com a conta na nuvem. Uma conta sem vínculo não recebe esses dados.

A fusão compara a última versão confirmada, as mudanças deste aparelho e a leitura atual. A escrita exige a revisão lida. Se duas pessoas alterarem o mesmo campo, o aplicativo mantém o valor local para revisão e envia as outras alterações. Cada divergência permite escolher entre aparelho e nuvem. Uma exclusão explícita por ID prevalece na fusão comum. Se dois aparelhos classificarem simultaneamente o mesmo Pix ou venda, o grupo já sincronizado permanece nos totais e a alternativa fica separada para conferência. O guardião continua obrigatório. Clientes antigos ainda podem sobrescrever campos de um ID já existente. O cache local continua sujeito à cota do navegador, especialmente ao guardar a base e a edição offline. O histórico do custo do produto usa o custo atual como na versão 39. O banco traz até 200 pendências por consulta.

Se a cópia local atual estiver corrompida, o aplicativo separa o original e disponibiliza o download na conta correspondente. A consulta à nuvem continua. Não limpe os dados do navegador durante uma recuperação.

## Homologação e publicação futura

A demonstração publicada contém uma configuração separada, sem URL, e-mail do dono ou chaves do Supabase oficial. A cópia do repositório só conecta o SDK automaticamente no caminho oficial previsto em `sync.js`. Para homologação integrada, configure em outra cópia o domínio, projeto Supabase, e-mail autorizado, chave pública e VAPID de teste, incluindo o redirecionamento Google. Use um banco isolado. Não replique os vínculos reais de `ponte_itens`.

- Em homologação isolada, confira os esquemas de estado, ponte e guardião do build 39. Teste primeiro sem o SQL novo. A confirmação usa a ponte do 39 com retomada por aparelho e o resumo do dono sinaliza a ausência do total geral. Depois, somente no banco de testes, valide `supabase/build40.sql`. O arquivo acrescenta a revisão de escrita e as duas funções da nova interface. Mantém RLS e a função do cliente antigo.
- Publique a correção de `avisos-diarios` no ambiente de validação. Verifique inscrições, desativação, permissões e parcelas quitadas. Confira a agenda das 8h de Recife, a ponte e os itens por usuário. Nunca dispare a função de teste em produção.
- Verifique se houve chaves Pluggy antigas dentro de settings. O cliente as mantém localmente. O guardião antigo pode reter valores até uma atualização com o novo trigger instalado. Revise e rotacione os segredos existentes de forma controlada.
- Valide contas Google reais de homologação, dois dispositivos, atualização desde o build 39, importação com cópia autorizada, notificações e reconexão em celular. O teste local não comprova esses serviços.
- Somente após aprovação do dono e backup, promover banco e aplicação no endereço atual. Publicar HTML, JS, CSS, assets, ícones, manifesto e worker juntos, com `versao-app.json` por último. Para reverter a interface, usar o pacote anterior com número de build e cache superiores. Não restaurar uma cópia velha do estado por cima de lançamentos novos.

## Execução e testes

A versão estática compilada já acompanha o código. Depois de editar os fontes, execute `npm ci` e `npm run build` com Node.js 24. O comando regenera os ícones, `app.min.css`, `app.min.js` e `sw.js`. Para criar uma demonstração isolada, use `node build.mjs --demo ../demo-b40` em uma pasta de destino vazia. Sirva a raiz em localhost, por exemplo com `python -m http.server 3000 --bind 127.0.0.1`. Navegadores precisam de HTTPS ou localhost para o service worker. A fonte DM Sans, os ícones Lucide e o SDK Supabase estão em assets, com licenças. O cliente conectado usa assets/supabase.min.js. O pacote de demonstração dispensa o SDK. Para cada novo build, atualize a lista de recursos do worker, seu cache e os dois identificadores de versão.

Com as dependências instaladas, Python com Playwright e o executável `chromium` no PATH, `npm test` recompila e executa os testes de interface, sincronização, banco e demonstração isolada.

- `python tests/app.py` usa Playwright e Chromium. Verifica larguras de 320 a 1.400 px, lançamentos, fonte, lote, banco simulado, Pix, planos, calendário, parcelas, PWA offline, isolamento, fusão e virada do dia.
- `python tests/sync.py` e `python tests/sync.py --min` simulam a interface Supabase com estado legado, erros de leitura e escrita, concorrência, revisão de conflito e troca de conta.
- `node tests/banco.mjs` usa @electric-sql/pglite em memória. Verifica as políticas de acesso com identidades simuladas, repetição da confirmação, data, guardião e resumo. Não conecta o banco real.

- `python tests/revisao6.py` e `python tests/revisao6.py --min` exercitam a revisão em Chromium móvel com dados de teste, incluindo a troca de perfil.
- `node tests/ponte6.mjs` compila a função da ponte e testa os adaptadores com respostas simuladas, sem segredos nem tráfego de produção.
- `python tests/revisao7.py` e `python tests/revisao7.py --min` verificam despesas, identificação bancária, persistência das datas de saldo e média da semana.
- `python tests/revisao8.py` e `python tests/revisao8.py --min` verificam o corte de cinco linhas incluindo Gastos, as semanas sem dias soltos, os controles de Contas e as 48 marcas locais.
