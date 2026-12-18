# Build 40 · revisão 13 · botão "Pagar no banco" (item 21)

**Aprovada na auditoria interna para conferência do coordenador. Falta a conferência no telefone do dono**, que eu não tenho como fazer. Ramo `codex/build40-revisao-13` de `financas-na-estrada-novo`, a partir da revisão 12.1 (`c9081ed`). Executado pelo Cláudio. Só o aplicativo muda.

[Saída dos testes](TESTES-REVISAO-13.txt) · [Teste](tests/revisao13.py) · [Captura](docs/revisao13/pagar-no-banco.png)

## O que mudou

- **Onde fica.** Cada cartão de banco conhecido ganhou o botão **"Pagar no banco"**, entre "Ver gastos" e "Editar". Ele também aparece no topo da gestão do cartão.
- **Como o banco é escolhido.** Pela instituição identificada de verdade (a mesma da logo), nunca pelo nome do agregador. Os quatro cartões do dono, gravados com "MeuPluggy", levam cada um ao seu banco.
- **No Android** (o telefone do dono), o botão abre o aplicativo do banco pelo nome do pacote. Se o aplicativo não estiver instalado ou o atalho falhar, o navegador cai no site oficial do banco. O link usa a sintaxe `intent:` do Chrome, com `browser_fallback_url`, e abre sem criar outra aba.
- **No computador e no iPhone**, abre o site oficial noutra aba.
- **Na dúvida, não mostrar.** O botão não aparece num cartão sem instituição, num cartão com só o agregador nem num banco fora da lista conferida (Nubank, por exemplo). Também não há escolha manual de banco. A bancada decidiu assim porque a regra é "nunca com o banco errado": escolher à mão exigiria pacote e site conferidos de cada um dos 48 bancos do catálogo, sem ganho para o dono, cujos 4 bancos estão cobertos.
- **Nada saiu.** Ver gastos, Editar e Marcar como paga continuam no cartão. O estado não muda.

## Banco a banco

| Banco | Aplicativo aberto no Android (pacote) | Como o pacote foi conferido | Site de reserva | Até onde chega |
| --- | --- | --- | --- | --- |
| Caixa | Cartões CAIXA (`br.gov.caixa.cartoes`) | Catálogo appgoblin da Google Play e página oficial da Caixa sobre o app | Página oficial do App Cartões CAIXA no site da Caixa | Tela inicial do app, depois da senha |
| Inter | Inter (`br.com.intermedium`) | Similarweb e appgoblin (Google Play) | Site do Inter | Tela inicial do app, depois da senha |
| Itaú | Banco Itaú (`com.itau`) | appgoblin (Google Play) | Site do Itaú | Tela inicial do app, depois da senha |
| Digio | Digio (`br.com.digio`) | appgoblin (Google Play) | Site do Digio | Tela inicial do app, depois da senha |

- **Itaú:** escolhi o app principal e não o "Itaú Cartões" (`com.itaucard.activity`). O próprio Itaú informa que os clientes de cartão estão a passar, por fases, para o app Itaú. Se o dono ainda usar o "Itaú Cartões", a troca é de uma linha.
- **Caixa:** abre o app "Cartões CAIXA", o das faturas do cartão. O app CAIXA da conta é outro.
- **Atalho até a fatura (PENDENTE, não provado):** nenhum dos quatro bancos publica um atalho até a tela da fatura. Por isso nada foi inventado: o botão abre o aplicativo. Se um atalho for provado no telefone, entra como melhoria.
- **No telefone (PENDENTE, não conferido):** com e sem cada aplicativo instalado. O teste automático confere o link exato que é gerado, não o que o Android faz com ele. Peço ao coordenador ou ao dono que toque no botão dos quatro cartões no telefone e diga onde cada um abre.

## Testes

- `tests/revisao13.py`, em fontes e minificado, com os quatro cartões do dono na forma real (banco "MeuPluggy"), um cartão Nubank, um só com o agregador e um manual sem instituição.
  - Confere o link exato de cada banco no computador (site noutra aba) e no Android (pacote certo e site de reserva).
  - Confere que nada aparece nos três cartões em dúvida e que o nome da ferramenta de conexão não aparece em nenhum link.
  - Confere que o botão também está na gestão do cartão, que as ações e o estado ficaram intactos e que não há rolagem lateral de 320 a 1.400 px.
- O teste falha na revisão 12.1, que não tem o botão. Unicidade de nomes conferida.
- `npm test` terminou com código 0. Versão 40 · revisão 13, cache `40.13`.
- SHA-256 do `app.min.js` entregue e testado por HTTP: `2b90f90438cbe3fe1ebc7c110dae7a2a16990f4370f022cfba2dddda42c9e6df`.

## Auditoria

Fiz quatro críticas, uma por ângulo, e um julgamento final. Régua de 0 a 1.000, com corte de 700. As notas são minhas avaliações técnicas, não uma revisão independente.

| Crítica | Nota | Evidências e limites |
| --- | ---: | --- |
| Fidelidade ao pedido | 820 | Botão em cada cartão dos bancos do dono, banco certo pela instituição verdadeira, site de reserva e no computador o site. Limite: não chega à tela da fatura, porque nenhum atalho foi provado. Isso está dito, não prometido. |
| Segurança ("nunca o banco errado") | 900 | Só 4 bancos com pacote conferido e nenhum palpite. Agregador, desconhecido e manual ficam sem botão. O link não leva dado nenhum do dono. |
| Verificação | 760 | Pacotes conferidos em catálogos públicos da Google Play. A sintaxe `intent:` vem da documentação do Chrome. Limite: sem teste num telefone real; fica pedido ao coordenador. |
| Preservação e regressão | 900 | Nada retirado, estado intacto e suíte inteira passando, com as revisões 6 a 12.1 e a demonstração. |
| **Juiz** | **845** | **Aprovada para conferência.** A conferência no telefone fica como pendência expressa. |
