# Build 40 · revisão 17 · missão única: item 34 (Pagar no banco) e item 35 (ícone)

**Aprovada na auditoria interna para conferência do coordenador. Nenhum dos dois itens se declara fechado sem a prova no telefone do dono**, como manda a missão.

- Ramo `codex/build40-revisao-17` de `financas-na-estrada-novo`, a partir da ponta da revisão 16 (`f39e90d`).
- Executado pelo Cláudio.
- Só o cliente muda: não há SQL nem Edge Function.
- Versão 40 · revisão 17, cache `40.17`.

[Saída dos testes](TESTES-REVISAO-17.txt) · Testes: [revisao17.py](tests/revisao17.py), [revisao17.mjs](tests/revisao17.mjs), [registo do logótipo](tests/icones.json) · Capturas: [painel de teste](docs/revisao17/teste-atalhos.png), [ação do ícone](docs/revisao17/icone-acao.png), [Perfil com pedido](docs/revisao17/icone-perfil-pendente.png), [pergunta ao abrir](docs/revisao17/icone-pergunta.png)

---

## Item 34 · "Pagar no banco" abria o site, não o aplicativo

### Diagnóstico: hipótese a hipótese

| Hipótese | Resultado | Como foi medido |
| --- | --- | --- |
| **Formato do intent** | **CONFIRMADA. É a causa.** | Duas fontes, abaixo. |
| Pacote errado | **Descartada para Inter, Itaú e Digio.** Para a Caixa, não conferido. | Os próprios bancos publicam o pacote no ficheiro oficial de associação Android (`/.well-known/assetlinks.json`), lido em 19/12/2026: `inter.co` → `br.com.intermedium`, `www.itau.com.br` → `com.itau`, `www.digio.com.br` → `br.com.digio`, os mesmos da revisão 13. A Caixa responde erro 500 nesse endereço: o pacote `br.gov.caixa.cartoes` continua só com a conferência de catálogo da revisão 13. |
| O aplicativo instalado (PWA) bloqueia aplicativos externos | **Não reproduzível aqui** (não há Android nesta máquina). **Fica medida pelo painel de teste no telefone.** | O comportamento observado pelo dono (cair sempre no site de reserva) é o que o Chrome faz quando processa o intent e não o resolve. Um bloqueio do intent não levaria ao `browser_fallback_url`. |

**As duas fontes da hipótese confirmada:**
- A documentação do Chrome ("Android Intents with Chrome") diz que, por este método, só podem ser abertas atividades com a categoria `android.intent.category.BROWSABLE`.
- O README do componente `external_intents` do Chromium lista entre os fluxos não suportados os intents sem a categoria BROWSABLE e diz que o Chrome a acrescenta sempre.

**O que isto quer dizer para o atalho da revisão 13.** Ele pedia `action=MAIN;category=LAUNCHER`, a atividade de arranque do aplicativo. Essa atividade não declara BROWSABLE: a combinação MAIN + LAUNCHER + BROWSABLE não resolve em nenhum aplicativo. Por isso o Chrome seguia **sempre** o site de reserva, com ou sem aplicativo instalado, nos quatro bancos.

A conclusão geral está VERIFICADA nas duas fontes. A aplicação a estes quatro aplicativos é RECONSTRUÍDA, e casa com a prova do dono. Daqui da web não há maneira de abrir "o aplicativo pelo pacote" sem uma atividade BROWSABLE: o limite é da plataforma, por segurança.

### A correção

- **O atalho novo** é um intent que o Chrome aceita abrir: VIEW de um endereço https do próprio banco, preso ao pacote do banco (nenhum outro aplicativo pode responder), com o site oficial de reserva:
  - Inter: `intent://inter.co/#Intent;scheme=https;package=br.com.intermedium;S.browser_fallback_url=…;end`
  - Itaú: `intent://www.itau.com.br/#Intent;scheme=https;package=com.itau;…`
  - Digio: `intent://www.digio.com.br/#Intent;scheme=https;package=br.com.digio;…`
  - Caixa: `intent://www.caixa.gov.br/#Intent;scheme=https;package=br.gov.caixa.cartoes;…` (domínio sem associação conferida)
- **Quando abre o aplicativo:** quando o aplicativo do banco trata esse endereço, o caso das Android App Links. Para Inter, Itaú e Digio, o domínio é o que cada banco liga oficialmente ao aplicativo.
- **Limite declarado.** Não consigo ler daqui quais caminhos de cada domínio cada aplicativo trata: isso está dentro do aplicativo instalado. Se um aplicativo não tratar a página inicial do seu domínio, o atalho cai no site, como hoje. **Nunca fica pior do que hoje,** e só o telefone diz qual é o caso.
- **Deep link próprio publicado (esquema `banco://`):** procurei e nenhum dos quatro bancos publica um. Não inventei nenhum.
- **O que não muda:**
  - o botão continua só em Caixa, Inter, Itaú e Digio; InfinitePay, Bradesco, Nubank e cartões sem instituição continuam sem botão (testado);
  - no computador e no iPhone, continua a abrir o site;
  - a ferramenta de conexão continua só a ler.

### Medir no telefone: o painel de teste

Na tela **Desenvolvedor** (só o dono a vê), o novo cartão "Teste do Pagar no banco" tem, para cada banco, três atalhos fixos:

| Letra | O que é |
| --- | --- |
| **A** | O atalho da revisão 13 (controle). Deve cair no site. |
| **B** | O atalho novo do botão. |
| **C** | O endereço do banco sozinho, como link normal. Não existe para a Caixa, por não haver domínio conferido. |

**Prova pedida ao dono (PENDENTE):** abrir o aplicativo pelo ícone, ir a Desenvolvedor, tocar em A, B e C de cada banco e dizer onde cada um abriu (aplicativo ou site).
- Se B abrir o aplicativo, o item fecha.
- Se B cair no site e C abrir o aplicativo, o próximo passo é usar o caminho de C.
- Se tudo cair no site, o aplicativo daquele banco não aceita ser aberto por endereço. Esse é o limite final, e eu digo-o assim.

O painel fica até à prova e pode sair depois, por decisão do dono.

---

## Item 35 · "Renovar o ícone" era só um tutorial

### O limite da plataforma, com franqueza

- **Nenhuma API da web troca o ícone da tela inicial.** No Android, quem troca é o Chrome, que é quem instalou o aplicativo (WebAPK). As condições, documentadas pelo Chrome (web.dev "How Chrome handles updates to the web app manifest" e o blog "A better way to update your web apps"), são:
  - o Chrome confere o manifesto ao **abrir** o aplicativo, no máximo uma vez a cada 24 horas;
  - se o ícone mudou, a atualização fica em fila até **todas as janelas do aplicativo estarem fechadas, o telefone estar a carregar e no Wi-Fi**;
  - a troca de nome ou de ícone pode pedir ao dono para **aceitar** num aviso do Chrome;
  - o Chrome só considera o ícone mudado quando o **endereço** do ícone (ou os seus dados no manifesto) muda;
  - há uma forma manual de forçar: `about://webapks`, botão **Update**.
- **O aplicativo não consegue ver a tela inicial.** A confirmação final é o olho do dono. O aplicativo pergunta e regista a resposta.

### Por que não pegou desta vez (RECONSTRUÍDO pelo histórico do repositório oficial)

- O manifesto nunca mudou de nome nem de identidade (`start_url` e `scope` "./" desde a v1, sem `id`). O Chrome podia, portanto, atualizar o aplicativo instalado.
- A revisão 5 (16/12 às 23:21) trocou o logótipo e o endereço do ícone (`icon-192.png?v=40.4`). A revisão 6 (17/12 às 07:25) trocou-o outra vez (`-f40r6`).
- Entre isso e a reinstalação do dono (18/12), houve cerca de um dia e meio. Nesse tempo era preciso:
  - abrir o aplicativo depois de passadas 24 horas da última conferência;
  - fechá-lo;
  - deixá-lo a carregar e no Wi-Fi;
  - aceitar o aviso.
- O aplicativo não fazia nada disso nem dizia que eram essas as condições: dava um texto que mandava reinstalar.

### A correção: uma ação, não um texto

No Perfil, "Ícone do aplicativo", há agora o botão **Atualizar o ícone agora**. Ele executa o que é executável:
1. **Baixa de novo, sem cache,** o manifesto e os ícones para dentro do cache do service worker, por onde o Chrome lê o manifesto, e pede ao service worker que se atualize.
2. **Confere as condições do Chrome e mostra cada uma com ✓ ou ✗:**
   - se o aplicativo foi aberto pelo ícone da tela inicial;
   - se o telefone está a carregar (Battery API do Chrome);
   - se está no Wi-Fi (`navigator.connection.type`, que o Chrome de Android expõe);
   - quando o navegador não informa uma condição, ele diz isso.
3. **Copia `about://webapks`** para o dono forçar a atualização no Chrome (Update) sem desinstalar nada.
4. **Regista o pedido e conduz até à confirmação:**
   - ao abrir pelo ícone com um pedido em aberto, o aplicativo pergunta, no máximo uma vez por dia, "O ícone na tela inicial do seu telefone já é este?", mostrando o ícone;
   - "Sim" regista "o seu ícone já é o novo", e o Perfil mostra "Ícone novo confirmado por você em DD/MM";
   - "Ainda não" pergunta de novo no dia seguinte;
   - no Perfil também há o botão "Já vejo o ícone novo".

**O passo a passo continua** ("Ver o passo a passo", 4 passos), reescrito para este mecanismo. Já não manda adicionar outra vez à tela inicial nem desinstalar.

**Camada 3, os nomes dos ficheiros na próxima troca de logótipo.** O sufixo dos ícones passou a ser uma constante (`ICONE_VERSAO`), usada pelo aplicativo. `tests/icones.json` guarda o histórico (sufixo e sha256 do `assets/marca.png`), e `tests/revisao17.mjs` **falha** se o logótipo mudar sem um sufixo novo (conferido). O teste também confere que manifesto, service worker, HTML e build usam todos o sufixo atual, e que a identidade do manifesto (`start_url`, `scope`, nome do ficheiro) não muda.

**Não troquei o sufixo agora:** o logótipo não mudou nesta revisão. Trocar o endereço com a mesma imagem não mostraria nada ao dono.

### Prova no telefone (PENDENTE)

- **O que dá para provar hoje,** com o ícone dele já certo depois da reinstalação:
  - tocar em "Atualizar o ícone agora", com o aplicativo aberto pelo ícone e o telefone a carregar e no Wi-Fi, e ver os ✓;
  - copiar `about://webapks`, colar no Chrome e ver "Finanças na Estrada" na lista com o botão Update;
  - tocar em Update, fechar o aplicativo e voltar a abri-lo;
  - confirmar que nada foi desinstalado e que a pergunta aparece.
- **A prova completa** (ícone a trocar sem desinstalar) só existe na próxima troca de logótipo. O teste obriga essa troca a mudar os nomes.

---

## Testes

- `tests/revisao17.py`, em fontes e minificado:
  - lê cada atalho como o Android (`Intent.parseUri`): host, `scheme=https`, pacote e site de reserva, sem `action` nem `category`;
  - controle da revisão 13 com MAIN/LAUNCHER; computador sem mudança; bancos fora da lista sem botão;
  - painel A/B/C dos quatro bancos, sem C para a Caixa;
  - item 35: botão, condições (sem carregador e sem Wi-Fi simulados), cópia do endereço, registo do pedido, pergunta só quando aberto pelo ícone e uma vez por dia, aparecimento sozinho ao reabrir e confirmação;
  - passo a passo de 4 passos sem "reinstalar";
  - nenhum dado do usuário mudou.
- `tests/revisao13.py` foi atualizado para o atalho novo e **falha** com o `carteira.js` da revisão 16 (conferido).
- `tests/revisao17.mjs`: a regra dos nomes do ícone; falha se o logótipo mudar sem sufixo novo (conferido).
- `npm test` com código 0, incluindo o teste SQL da revisão 14 num Postgres real. SHA-256 do `app.min.js` entregue e testado por HTTP: `25883fc2d00baf3a242006aac92407d0b492a1f72751f6c5d5d1902b6f30d5b8`.

## Limites declarados

- **Não há Android nem os aplicativos dos bancos nesta máquina.** A abertura real só se prova no telefone.
- **Os caminhos https que cada aplicativo bancário trata não são públicos.** O atalho B pode cair no site num banco cujo aplicativo não trate a página inicial; o painel diz qual.
- **Caixa:** sem domínio associado conferido. É a mais provável de continuar a cair no site.
- **A troca do ícone depende do Chrome** (dia, carregador, Wi-Fi, aviso aceito). O aplicativo não a força nem a vê; conduz e pergunta.
- **No iPhone,** o ícone de um atalho da tela inicial não se atualiza de todo. O dono usa Android.

## Auditoria

Fiz cinco críticas, uma por ângulo, e um julgamento final. Régua de 0 a 1.000, com corte de 700. **As notas são a minha própria avaliação técnica, não uma revisão independente.**

| Crítica | Nota | Evidências e limites |
| --- | ---: | --- |
| Diagnóstico do item 34 | 860 | Causa achada na documentação do Chrome e no código do Chromium, e coerente com a prova do dono. Pacotes de 3 bancos conferidos nos ficheiros oficiais dos próprios bancos. Limite: sem Android para reproduzir; a hipótese do PWA fica para o painel. |
| Correção do item 34 | 760 | Forma que o Chrome aceita, presa ao pacote certo, nunca pior que hoje. Limite real: pode continuar a cair no site num banco cujo aplicativo não trate o endereço; a prova é do telefone. |
| Item 35: ação em vez de tutorial | 830 | Botão que executa o executável, mede as condições reais do Chrome, força pelo `about://webapks` e conduz até ao "o seu ícone já é o novo". Limite da plataforma dito com franqueza. |
| Prevenção (camada 3) | 880 | Teste que impede trocar o logótipo sem trocar os nomes, e identidade do manifesto protegida. |
| Preservação e regressão | 870 | Nada saiu (o passo a passo ficou, reescrito); bancos fora da lista e computador sem mudança; suíte inteira passando. |
| **Juiz** | **830** | **Aprovada para conferência, sem fechar os itens.** Pendências: o dono toca A, B e C de cada banco e faz a prova do ícone (secções acima). |
