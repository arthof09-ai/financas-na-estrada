# Finanças na Estrada · Build 40 · Revisão 7

**Parecer do juiz — 910/1000. Aprovado para avaliação do dono.** Corte de 700 numa escala em que 0 é normal e 1000 é perfeição.

Ramo `codex/build40-revisao-7` no repositório `financas-na-estrada-novo`, a partir de `1838053` da main (revisão 6). A [demonstração de teste](https://financas-na-estrada-teste.grupoiacompartilhado.chatgpt.site) usa dados fictícios. O repositório oficial e o servidor de produção permaneceram intactos. Nenhum SQL foi aplicado e nenhuma função do Supabase foi publicada.

## O que mudou

### 10 · Contas, cartões e investimentos

Contas e cartões mostram a marca da instituição ao lado do nome. A fatura fica em destaque, com final, vencimento, pagamento, edição e os dados de crédito disponíveis. Investimentos mostram produto, instituição, valor e data. As 26 marcas de [origem documentada](assets/bancos/ORIGEM.txt) fazem parte do aplicativo e do cache offline, sem consulta externa para carregar imagens.

A identificação fornecida pela ponte ou pelo cadastro tem prioridade. A importação reconhece também campos de instituição antigos, inclusive objetos com nome. Se o título permite reconhecer uma marca, ela pode aparecer sem gravar essa inferência no cadastro. Instituições fora do catálogo aparecem com nome e iniciais. Quando falta a origem e o título não permite reconhecê-la, a tela oferece **Informar instituição**. É possível preencher o campo ao cadastrar ou editar. A instituição já fornecida por uma ligação bancária fica protegida.

### 11 · Gastos no Hoje

A última linha de **De onde veio** mostra o total gasto e um botão vermelho de menos. Um toque abre o formulário de gasto com o dia em exibição. A saída reduz a sobra e preserva os ganhos. O lançamento central, as vendas, os ajustes, o registro de várias fontes e o fechamento do dia permanecem disponíveis.

### 12 · Experiência com duas colunas

Até quatro fontes de renda visíveis, fica uma coluna. A partir da quinta, ficam duas. Gastos entra depois da contagem. Fontes ocultadas com movimento no dia continuam visíveis para preservar o histórico. Se Gastos ficar sozinho na última linha, ocupa a largura disponível.

Para conferir no aparelho, abra Hoje no perfil **Completo**. Um perfil novo traz cinco fontes de renda. Preferências anteriores são preservadas. Em **Gerenciar**, ative cinco fontes, volte ao Hoje e compare desativando uma sem lançamentos nesse dia, como Outros nos exemplos iniciais. Não é preciso apagar dados. A decisão de manter a grade cabe ao dono.

**13 · Fora do escopo.** O título “De onde veio” foi mantido.

### 14 · Média por dia

Em **Hoje → Semana → Detalhes da semana**, abaixo do total, aparecem a média e a quantidade de dias trabalhados. O numerador é o total de ganhos da semana exibida, de segunda a domingo, incluindo os ajustes que já compõem esse total. O divisor conta apenas dias cujo ganho bruto confirmado somou mais de R$ 100,00. Gastos, ajustes e pendências não qualificam dias. Os ganhos de dias até R$ 100 permanecem no total. Sem dia qualificado, a média mostra um travessão.

No exemplo do pedido, R$ 400 + R$ 400 + R$ 600 somam R$ 1.400. Dividindo por três, a média é **R$ 466,67**. O teste registra esse resultado. O minicalendário da semana e a regra do extra de folga foram preservados.

## Achados da auditoria e correções

- Alterar apenas a instituição ou o nome podia fazer um saldo ou investimento antigo parecer atualizado hoje. A data original agora é preservada nessas edições. Uma atualização de valor continua a registrar a data.
- A primeira análise de dados deu **680/1000**. A ponte podia sobrescrever um investimento de outro banco com o mesmo título ou somar duas vezes um cadastro manual. A revisão verifica instituição e produto, preserva identificadores, bloqueia correspondências ambíguas e respeita a remoção manual da instituição, inclusive se ainda houver um campo antigo preenchido. Testes reproduzem os casos com a função real e dados simulados. A proteção no servidor depende da publicação posterior de `puxar-banco` pelo responsável.
- Uma fonte de renda antiga com o nome Gastos recebe a indicação visual “Gastos · renda”. O cadastro original permanece intacto. O nome fica reservado para evitar novos conflitos.
- Corrigidos o desalinhamento de Bolo de pote e a quebra de cifras longas em telas estreitas. Em 320 px, o crítico conferiu valores de R$ 10.000 até R$ 1.234.567,89 no minificado.

## Auditoria independente após as correções

| Avaliação | Nota / 1000 | Evidência e limites |
| --- | ---: | --- |
| Paridade e preservação | 940 | Comparação com a revisão 6, funções e controles preservados, título mantido, minificados e cache das 26 marcas conferidos. |
| Dados e sincronização | 902 | Reproduzidas as falhas da ponte e testadas as correções de vínculo, campos antigos e remoção manual. Sem conexão bancária real. |
| Visual | 901 | Capturas de Hoje e Contas em 320, 390 e 992 px, marcas, grade, Gastos, números longos e leitura da média. Falta o julgamento do dono no aparelho. |
| Mecânicas | 915 | Lançamento no dia certo, transição de quatro para cinco fontes, média, manutenção da data dos saldos e distinção das fontes homônimas. |
| **Juiz** | **910** | Parecer independente. Nenhum bloqueio material encontrado. Confirmados o divisor, a preservação das funções, as marcas offline e a correspondência dos pacotes testados. |

## Verificação e entrega

[Saída integral dos testes](TESTES-REVISAO-7.txt). O comando `npm test` terminou com **código 0**. A suíte executou o build, os testes de PWA, sincronização, banco local, ponte isolada, jornadas das revisões 6 e 7 nos fontes e no minificado e o pacote de demonstração sem SDK. A verificação de tipos de `puxar-banco` com Deno também terminou com código 0.

O Chromium testou a grade em 320, 360, 390, 740, 992 e 1400 px. Foram exercitados cenários com quatro, cinco e seis fontes, nomes longos, despesas atuais e retroativas, datas bancárias, virada do mês e corte de centavos. O teste offline carregou as marcas da conta, do cartão e do investimento.

| Pacote | SHA-256 de app.min.js |
| --- | --- |
| Ramo da revisão 7 | `781d63cfb748e5afde8353f98482149d66a39f3e63b0c87348fb92d5593da85f` |
| Demonstração isolada | `72a6fac65e864b8b739dac8c808fbdde7942605fb24fba184fdb14d10aee206d` |

O arquivo de publicação do Sites contém o mesmo JavaScript da demonstração testada. O serviço confirmou a publicação no endereço de teste existente, com os acessos mantidos. A prévia interna do Sites não abriu por tempo esgotado na conexão com o navegador. A conferência visual foi feita no Chromium local. O endereço publicado não foi verificado em telefone físico.
