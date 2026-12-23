# Build 40 · revisão 19 · mais vivo, sem mexer no layout (e item 38)

**Aprovada na auditoria interna para conferência do coordenador. O item 38 só se declara fechado com a prova no telefone do dono.**

- Ramo `codex/build40-revisao-19` de `financas-na-estrada-novo`, a partir da revisão 18.1 (`ec9b549`).
- Executado pelo Cláudio.
- Só o cliente muda: não há SQL nem Edge Function.
- Versão 40 · revisão 19, cache `40.19`.

[Saída dos testes](TESTES-REVISAO-19.txt) · Testes: [revisao19.py](tests/revisao19.py), [medições](tests/medir19.py) · Efeitos: [movimento.js](movimento.js) e o fim de [app.css](app.css)

Capturas (efeitos congelados a meio, porque duram de 200 a 340 ms): [antes de guardar](docs/revisao19/guardar-antes.png), [pulso ao guardar](docs/revisao19/guardar-pulso.png), [início da troca de tela](docs/revisao19/troca-de-tela-inicio.png), [meio da troca](docs/revisao19/troca-de-tela-meio.png), [janela por máscara](docs/revisao19/janela-mascara.png). O "depois" em repouso é igual ao "antes": ver a secção seguinte.

## A fronteira: nada mudou de lugar (VERIFICADO)

Comparei a 18.1 com a 19, elemento a elemento, em repouso:

- **120 cenas:** todas as telas e 11 janelas, em 360, 390 e 1.280 px, nos perfis Completo e Carteira real.
- **32.768 elementos:** etiqueta, texto, posição e tamanho.
- **Diferenças: zero.**

Todos os efeitos são pintados por cima e somem sozinhos. Nenhum recebe toques, ocupa lugar na página ou adia uma ação. Quem tem "menos movimento" ligado no telefone não vê nenhum (testado).

## Item a item

| # | Dica | Estado | O que foi feito |
| --- | --- | --- | --- |
| 1 | Pulsar ao salvar | **APLICADO** | O botão pulsa durante 320 ms em cada guardar. |
| 3 | Desfoque ao trocar | **APLICADO** | Película de desfoque de 200 ms sobre a tela nova e desfoque curto no ícone ativo do menu. |
| 4 | Elástico no fim da lista | **APLICADO** | O último bloco sobe 7 px e assenta em 340 ms. |
| 5 | Revelar com máscara | **APLICADO** | Cartões da tela nova, janelas e avisos entram por uma máscara de 200 ms. |
| 6 | Escurecer o fundo | **JÁ EXISTIA** | Nenhuma janela abre sem fundo escurecido. Nada a mudar; ficou um teste. |
| 7 | Frequente sem animação | **JÁ EXISTIA, agora garantido** | Não havia espera. Os efeitos novos não entram nas ações frequentes. |
| 8 | Lei de Fitts | **SÓ RELATADO** | Medidas abaixo. Nada foi redimensionado. |
| 10 | Régua dos 400 ms | **MEDIDO, nada a corrigir** | Todos os toques já respondiam abaixo de 400 ms. |
| 38 | OK do teclado salta para a nota | **CORRIGIDO; falta a prova no telefone** | O OK no valor fecha o teclado e fica no formulário. |
| 2, 9 | Expandir o cartão; reduzir opções | **FORA**, decisão do Mestre | Não tocados. |

Nenhuma dica pedida ficou por aplicar por exigir mudança de layout.

### 1 · Pulso ao guardar

- **Só confirma um guardar que aconteceu.** O pulso depende de a gravação ter corrido durante o toque. "Valor inválido" não pulsa.
- **A janela não espera pelo pulso.** Ela fecha na hora, como sempre. Como o botão sai com ela, pulsa uma cópia dele no mesmo lugar, que não recebe toques.
- **Onde:** lançamento, lançamento repetido, edição, conta, cartão, investimento, conta fixa, fonte, vários ganhos, Pix, categoria, metas, km, horas, configurações e identificador.
- **O que o teste cobre:** 13 casos, um a um, incluindo o do banco. Investimento, conta fixa, Pix, categoria e metas usam o mesmo mecanismo, mas não têm teste próprio do pulso.
- **"Confirmar" do banco:** pulsa só quando a confirmação dá certo, porque ela pode esperar a rede.
- **Não pulsam:** apagar, navegar, somar valores rápidos e os interruptores, que já têm o seu movimento.

### 3 e 5 · Troca de tela e máscara

- **A tela nova já está montada e tocável no primeiro quadro.** O teste confere isso no mesmo instante do toque.
- **O desfoque cobre só o ecrã,** não a página inteira, que pode ter milhares de pixels.
- **A máscara** vale para até 6 cartões à vista, começa com a parte de cima já visível e existe só durante a animação. Assim, não corta sombras depois.

### 4 · Fim da lista

- Só dispara quando a pessoa rola até ao fim, uma vez por chegada. Vale para as telas, as folhas e as janelas.
- **Limite:** o Android 12 ou mais novo já estica a página ao puxar além do fim. Os dois efeitos podem somar-se; só o telefone mostra se fica demais.

### 6 · Fundo das janelas

Toda janela passa por duas funções (`abrirModal` e `abrirFolha`), e as duas usam o mesmo fundo. O teste abre 16 janelas e confere a cor e a cobertura do ecrã inteiro.

### 7 · O que abre direto

- Todas as folhas do botão + (fontes, valor, venda, Pix, vários ganhos) e o menu Mais.
- Avisos, editar lançamento, classificar e dividir Pix, categoria da compra e perguntas de confirmação.
- Mudar o dia ou o mês.

### 10 · Resposta ao toque

Tempo do toque até a pessoa ver a resposta (Event Timing do Chrome), com o processador 6× mais lento. São medianas de 5 toques, em ms:

| Toque | 18.1 | 19 | 18.1, 6.600 lançamentos | 19, 6.600 lançamentos |
| --- | ---: | ---: | ---: | ---: |
| Abrir + | 80 | 64 | 80 | 88 |
| Escolher Uber | 72 | 64 | 72 | 56 |
| Confirmar lançamento | 128 | 112 | 192 | 160 |
| Dia anterior | 152 | 136 | 128 | 128 |
| Hoje | 120 | 144 | 128 | 144 |
| Extrato | 136 | 160 | 216 | 248 |
| Contas | 88 | 136 | 96 | 152 |
| Metas | 88 | 120 | 192 | 200 |
| Calendário | 128 | 120 | 152 | 176 |
| Avisos | 80 | 80 | 80 | 72 |
| Editar lançamento | 72 | 72 | 64 | 72 |

- **Pior toque isolado:** 272 ms na 18.1 e 320 ms na 19 (Extrato com 6.600 lançamentos). Ambos abaixo de 400.
- **Custo dos efeitos:** a troca de tela ficou, em geral, de 10 a 55 ms mais lenta nesta medição. É o preço do desfoque e da máscara, e fica declarado. As ações frequentes não mudaram além do ruído.
- **Limite:** é um computador abrandado, não um telefone.

### 8 · Lei de Fitts: medidas (ecrã de 390 px)

A referência usada é 44 px, a mesma que o aplicativo já segue (`--toque`).

**Bem servidos:** o botão + (48 × 48, no centro da barra, ao alcance do polegar), a barra de baixo (79 × 48 cada), as fontes (169 × 54), os valores rápidos (109 × 44), Voltar e Confirmar (cerca de 169 × 44, com 8 px entre eles) e o menu Mais (346 × 51).

**Abaixo de 44 px:**

| Alvo | Tamanho | Observação |
| --- | --- | --- |
| Setas do dia, na tela Hoje | 26 × 42 | O mais apertado: usado todos os dias, estreito e colado à data. |
| "+ Conta", "+ Investimento", "+ Cartão", "+ Conta fixa" | 69 a 113 × 35 | Uso raro. |
| Confirmar e Ignorar, no banco | 88 e 71 × 40 | Têm 6 px entre si e fazem coisas opostas. |
| "Marcar como paga" | 165 × 40 | |
| Ver gastos, Pagar no banco, Editar | 57 a 118 × 42 | Quase na medida. |

**Se o Mestre quiser mexer nisto noutra revisão,** eu começaria pelas setas do dia e pelo par Confirmar/Ignorar. É possível aumentar só a área de toque, sem mudar o desenho.

## Item 38 · O OK do teclado salta para a nota

**A causa, com uma correção à leitura inicial.** Tratar só o Enter não bastava. No código do Chrome para Android (`ImeAdapterImpl.performEditorAction`), há dois caminhos:

- **Sem dica de tecla no campo,** "Próximo" avança o foco sozinho e **não envia tecla nenhuma à página**. Era o caso daqui: a página não tinha como saber do toque.
- **Com `enterkeyhint`,** o Chrome deixa de avançar e envia um Enter.

**A correção tem as duas metades:**

1. O campo do valor ganhou `enterkeyhint="done"`.
2. O Enter nesse campo larga o foco, o que fecha o teclado. O formulário continua aberto, com o valor escrito.

**Onde:** os três formulários com valor e nota: lançar (que serve também Gasto e Tirar do dia), Pix recebido e editar lançamento. O teste falha se um formulário novo com nota aparecer sem a dica.

**O que não mudou:** a nota recebe foco ao toque, como sempre. Em "Vários ganhos", o teclado continua a passar de valor em valor, o que ali é útil.

**Prova pedida ao dono (PENDENTE):** abrir +, escolher Pirulito, escrever um valor e apertar o OK do teclado. O teclado deve fechar e o formulário ficar. O desenho da tecla pode mudar de "próximo" para um visto; depende do teclado instalado.

## Testes

- `tests/revisao19.py`, em fontes e minificado: itens 1, 3, 4, 5, 6, 7 e 38, menos movimento e CSP. No minificado, mede também 8 toques com o limite de 400 ms.
- **Falha na 18.1,** no primeiro ponto: o lançamento guarda e nada pulsa.
- `npm test` com código 0, incluindo o teste SQL da revisão 14 num Postgres real.
- SHA-256 do `app.min.js` entregue e testado por HTTP: `5c1230a8acb9714695d9bd6b3ed8a7fb66438031c1f4241e9db50b8d94a28084`.

## Limites declarados

- **Não há Android aqui.** O teste prova a dica no campo e a reação ao Enter. O teclado real só se prova no telefone.
- **O vídeo de referência não foi visto por mim.** Trabalhei pela descrição da missão.
- **Fluidez dos efeitos:** medi tempo de resposta, não quadros por segundo num telefone.
- **O gosto é do Mestre.** Intensidade e duração são fáceis de afinar: estão todas no fim do `app.css`.

## Auditoria

Fiz cinco críticas, uma por ângulo, e um julgamento final. Régua de 0 a 1.000, com corte de 700. **As notas são a minha própria avaliação técnica, não uma revisão independente.**

| Crítica | Nota | Evidências e limites |
| --- | ---: | --- |
| A fronteira do layout | 940 | 32.768 elementos comparados, zero diferenças. Nada saiu, mudou ou encolheu. |
| Mais vivo, como pedido | 800 | Os quatro efeitos pedidos estão lá e são discretos. Limite: a impressão só se julga no telefone, e o elástico pode somar-se ao do Android. |
| Rapidez | 820 | Nenhuma ação espera por um efeito e tudo fica abaixo de 400 ms. Limite: a troca de tela ficou um pouco mais lenta. |
| Item 38 | 840 | Causa confirmada no código do Chrome e as duas metades aplicadas, com teste. Falta a prova no telefone. |
| Preservação e regressão | 880 | Suíte inteira passando; efeitos num ficheiro próprio, fáceis de afinar ou desligar. |
| **Juiz** | **850** | **Aprovada para conferência.** Pendências: o OK do teclado e a impressão dos efeitos no telefone do dono. |
