# Finanças na Estrada · Build 40 · Revisão 8

Ramo `codex/build40-revisao-8` de `financas-na-estrada-novo`. A base é `cb60764`, revisão 7. Entrega para conferência do dono. Nenhuma alteração na main, no repositório oficial ou no servidor.

[Ver a tela do mês e a semana aberta](docs/revisao8/README.md) · [Consultar os bancos](docs/revisao8/bancos.md) · [Ler a saída dos testes](TESTES-REVISAO-8.txt)

## O que conferir

### 1. Item 12 · Gastos entra na contagem

Em Hoje, abra Gerenciar e compare três fontes de renda com quatro num dia sem lançamentos. Três rendas mais Gastos formam quatro linhas e ficam em uma coluna. Quatro rendas mais Gastos formam cinco e ativam a grade. Uma fonte desativada que tenha lançamento no dia continua visível e conta para o desenho. Gastos permanece no fim com o botão de menos. O critério visual não altera os ganhos.

### 2. Item 15 · Calendário conforme o adendo

O mês começa pelo total, dias trabalhados e média. A seguir vêm a grade de datas e a lista de semanas, de segunda a domingo, limitadas ao mês. Cada bloco traz o intervalo e o subtotal. **Não existe uma lista de dias soltos.** Toque numa semana para ver apenas os dias dela, com valor, km e horas. Outra semana substitui a aberta. Toque no mesmo intervalo para fechar. O dia abre no Hoje e o botão Voltar recupera a semana. Continua possível escolher uma data diretamente no minimês.

O atalho Resumo leva às fontes, contadores, taxas e resultados do produto. O total importado está identificado, sem inventar divisões semanais para meses sem detalhe. A lista dos anos e a seleção de meses também ganharam novo desenho. O minicalendário do cartão Semana no Hoje não foi alterado.

### 3. Item 16 · Contas

A carteira mostra o total, o valor disponível nas contas e o valor investido. O gráfico de composição só aparece para total positivo e parcelas não negativas. Os atalhos levam a saldos, aplicações, cartões e contas fixas. Saldos e investimentos ficam juntos na primeira parte, seguidos de cartões e compromissos. Em telas largas as duas áreas ficam lado a lado.

As fichas mostram a instituição junto da marca, o nome do produto, o valor e a data disponível. O cartão destaca fatura, final, vencimento e situação. Limite, valor disponível e mínimo são exibidos quando informados, inclusive valores zero. Em contas fixas, o dia do vencimento ganhou destaque. Foram preservados totais, receitas, futuras, parcelas, avisos e as ações de adicionar, editar, apagar e marcar pagamento ou recebimento.

### 4. Reconhecimento bancário e divergência XP/Caixa

O catálogo passou de 26 para **48 marcas locais**. Para medir alcance, usei o total de clientes CCS e SCR do 3º trimestre de 2026. Os vinte primeiros grupos incluem instituições de pagamento e correspondem a 21 marcas, pois o ranking reúne BTG e Pan. O [levantamento](docs/revisao8/bancos.md) traz números, procedência e método. O acesso direto ao Banco Central foi bloqueado neste ambiente. Usei uma cópia pública do CSV do trimestre. Foram conferidos também os nomes dos primeiros 32 grupos e os códigos ISPB e COMPE cadastrados.

O problema visual da revisão 7 foi reproduzido com cadastro sintético. O título livre “Caixa” ao lado da marca XP parecia identificar o banco. Também era possível confundir o X da Caixa com o símbolo da XP. Não houve acesso ao registro original do dono. Agora a identificação e a imagem vêm do mesmo registro do catálogo. O título livre do investimento ganha o rótulo Produto. O formulário preserva o nome original e oferece edição da instituição em registros manuais. Se a origem for desconhecida, o aplicativo não inventa uma marca.

O aplicativo e a ponte usam `supabase/functions/_shared/bancos.js`. A ponte lê o nome do conector da Pluggy, confere o identificador do item e associa a origem a contas, cartões e aplicações. Se a consulta falhar, reaproveita a informação verificada em produtos do lote ou o banco cadastrado. A interface também reconhece os campos de instituição existentes. As imagens estão no pacote e no cache offline.

**A função do servidor não foi publicada.** A nova consulta ao conector requer a futura implantação de `puxar-banco` com seu módulo compartilhado. Os testes usaram respostas simuladas. Não houve conexão à conta bancária do dono, aplicação de SQL ou mudança em produção.

## Auditoria e correções

- A crítica inicial de dados deu 670. Um rótulo antigo de XP no cadastro da ponte, divergente do conector da Caixa, podia sobrescrever um investimento manual de mesmo nome. A identificação compartilhada passou a orientar também os vínculos. Os testes inverteram XP e Caixa, conservaram os valores manuais e simularam uma falha posterior na leitura do conector.
- O caso “Reserva · CDB XP” expôs outro risco. O nome do emissor no fim do título podia ser usado como banco de custódia. O casamento pelo prefixo antigo agora examina somente a parte antes do separador. O saldo manual ficou intacto no teste.
- O desenho decorativo da fatura excedia a área medida do cartão. Foi substituído por um fundo que respeita a caixa do cartão. A conferência de largura passou de 320 a 1.400 px.
- A auditoria conferiu novamente o Calendário depois do adendo. A suíte verifica que, ao abrir e depois de fechar as semanas, só a grade mensal contém botões de data.

| Crítica final | Nota em 1.000 | Resultado |
| --- | ---: | --- |
| Preservação de recursos | 956 | Controles, tela Hoje, dados do dia e navegação preservados. |
| Dados e sincronização | 922 | Marcas, vínculos e proteção dos registros manuais verificados com dados simulados. |
| Visual | 922 | Capturas finais do minimês, semanas, grade de fontes e nova carteira. |
| Mecânicas | 950 | Transição de colunas, subtotais, troca de semana, retorno, cadastro e pagamentos. |
| **Juiz independente** | **932** | **Aprovada para conferência do dono.** Nenhum bloqueio material nos cenários verificados. |

A régua vai de 0, normal, a 1.000, perfeição. O corte é 700. O juiz conferiu os quatro pontos e o adendo na entrega final. A avaliação de uso em aparelho físico cabe ao dono.

## Testes executados

- `npm test` terminou com código 0, incluindo o build, PWA, sincronização, banco local, ponte isolada, revisões 6, 7 e 8 nos fontes e no minificado e a demonstração sem SDK.
- `deno check` verificou `supabase/functions/puxar-banco/index.ts` e suas dependências com código 0.
- SHA-256 de `app.min.js` testado e entregue no ramo — `b3005a6e81a7d28415bb73091ba0b4b61b9f121ed6bb95e6ca09b3179fa7f786`.
- As telas foram conferidas no Chromium com dados fictícios. As capturas mostram o pacote minificado. Não foi usada uma conta real nem um telefone físico. A entrega é no ramo e não altera o endereço de teste da revisão anterior.
