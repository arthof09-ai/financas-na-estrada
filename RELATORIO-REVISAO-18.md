# Build 40 · revisão 18 · itens 36 (botão do Google) e 37 (Uber/99 no "Tirar de onde?")

**Item 37: aprovado na auditoria interna para conferência. Item 36: entregue em parte, com uma pendência expressa: falta o ficheiro oficial do "G" (detalhes abaixo).**

- Ramo `codex/build40-revisao-18` de `financas-na-estrada-novo`, a partir da revisão 17 (`0b53107`).
- Executado pelo Cláudio, com autonomia por palavra do Mestre.
- Só o cliente muda: não há SQL nem Edge Function.
- Versão 40 · revisão 18, cache `40.18`.

[Saída dos testes](TESTES-REVISAO-18.txt) · [Teste](tests/revisao18.py) · Capturas: ["Tirar de onde?" sem Uber/99](docs/revisao18/tirar-de-onde.png), [lugar do G no botão](docs/revisao18/botao-google-lugar-do-g.png) (o quadrado cinza é a imagem de teste, não a marca)

---

## Item 37 · Uber/99 no "Tirar de onde?"

**A causa** foi lida pelo coordenador e reproduzida aqui. Com o código da revisão 17 e um histórico com lançamentos Uber/99, o teste novo falha no seletor "Tirar de onde?" (`#vDeFonte`), que oferece Uber/99, como na foto do dono.

**A correção.**
- **Duas funções novas** em `painel.js`:
  - `fontesNovas()`: o catálogo sem a fonte legada `uber99`. Serve para tudo o que cria um lançamento.
  - `opcoesFonte(atual)`: igual, mais o Uber/99 **só** quando ele já é o valor do lançamento que se está a editar.
- **Seletores de criação e edição que passaram a usá-las**, todos os que achei:

| Seletor | Onde | Antes | Agora |
| --- | --- | --- | --- |
| "Tirar de onde?" ao tirar do dia (`#vDeFonte`) | o da foto | oferecia Uber/99 | sem Uber/99 |
| "Tirar de onde?" ao editar um ajuste (`#eDeFonte`) | editar lançamento | oferecia Uber/99 | sem Uber/99; num ajuste antigo que já tira de Uber/99, o valor fica |
| "Fonte" ao editar um lançamento (`#eFonte`) | editar lançamento | oferecia Uber/99 | sem Uber/99; num lançamento antigo Uber/99, o valor fica e pode passar a Uber ou 99 |
| Classificar Pix | Pix recebido | oferecia Uber/99 | sem Uber/99 |
| Dividir Pix | Pix recebido | oferecia Uber/99 | sem Uber/99 |
| Fonte sugerida no extrato do banco | "A confirmar" | oferecia Uber/99 | sem Uber/99; uma sugestão antiga `uber99` passa a "Outros", que o dono muda antes de confirmar |

- **Decisão da bancada, justificada.** Ao editar um lançamento antigo que já é Uber/99, o valor atual continua no seletor, marcado "Uber/99 (antes da separação)".
  - Se o tirasse, guardar a edição (por exemplo, só para mudar o valor) trocaria a fonte às escondidas para a primeira da lista. Isso seria mudar dado sem querer.
  - Para qualquer outro lançamento, Uber/99 não é oferecido.
- **O passado continua a ler-se** (testado):
  - os lançamentos Uber/99 ficam no estado;
  - o filtro do histórico ("Filtrar fonte") continua a achá-los;
  - os recordes mostram "Uber/99 (antes da separação)";
  - totais do mês e da semana sem mudança (usam o catálogo inteiro, de propósito).
- A grade do Hoje e o Perfil já excluíam o legado e não mudaram.

## Item 36 · Botão "Entrar com Google"

**O que já está feito:**
- **Tema claro das diretrizes de marca "Sign in with Google":**
  - fundo #FFFFFF;
  - contorno interno de 1px #747775;
  - texto #1F1F1F;
  - 10px entre o "G" e o texto, como nas diretrizes;
  - sombra leve, com estado de toque e de passagem do rato.
- **O "G"** fica à esquerda do texto, com 20px, alinhado ao centro, sem mudar de tamanho nem de cor. O ficheiro é carregado de `assets/google-g.svg`.
- **Enquanto o ficheiro não existir,** a imagem fica escondida e o botão mostra só o texto: nunca uma imagem quebrada. Quando o ficheiro chegar, o G aparece sem mais nenhuma mudança de código.
- Continua a chamar o provedor `google`, sem violação da CSP (testado com e sem o ficheiro).

**O que falta (PENDENTE), e por quê:**
- **O ficheiro oficial do "G".** O pedido é usar o ficheiro oficial da marca. Ele está no pacote de ativos do Google indicado nas diretrizes (`https://developers.google.com/static/identity/images/signin-assets.zip`).
- **Nesta sessão, a rede não chega aos endereços do Google** (`developers.google.com` e `dl.google.com` foram recusados).
- **Não desenhei a marca à mão,** e não usei uma cópia de terceiros: a única que achei num repositório tinha as cores erradas e não é a oficial.
- **Já pedi ao coordenador** o anexo do pacote ou a liberação do domínio. Com o ficheiro em mãos:
  1. copiar o SVG do "G" para a web para `assets/google-g.svg`, sem alterações;
  2. acrescentá-lo ao cache do service worker e à cópia da demonstração;
  3. refazer a captura com o G real.
- **Até lá, não o pus no cache do service worker** de propósito: um ficheiro em falta na lista faria a instalação do service worker falhar.

**Desvios declarados das diretrizes:**
- **Fonte.** As diretrizes pedem Google Sans Medium, uma fonte do Google que o aplicativo não tem nem pode servir livremente. O botão usa a fonte do aplicativo (DM Sans) em peso 600.
- **Altura.** O botão mantém a altura de toque do aplicativo (52px) e a largura inteira do cartão, em vez do botão compacto. As diretrizes não fixam a altura em pixels.

## Testes

- `tests/revisao18.py`, em fontes e minificado.
- Item 37, com um histórico com lançamentos e ajustes Uber/99:
  - nenhum seletor de criação ou edição oferece Uber/99;
  - lançamento e ajuste antigos mantêm o seu valor, marcado como legado;
  - o extrato do banco não sugere Uber/99;
  - o passado lê-se no estado, no filtro e nos recordes.
- Item 36: cores, contorno, espaço de 10px, G de 20px antes do texto e alinhado, botão só com texto quando o ficheiro falta, chamada ao Google, CSP.
- O teste falha com o código da revisão 17, reproduzindo a foto do dono.
- `npm test` com código 0, incluindo o teste SQL da revisão 14 num Postgres real. SHA-256 do `app.min.js` entregue e testado por HTTP: `0b0729d423116a99cc32d1c94b8e8034d9e239ab8482d0dd7df0a9f818b0627a`.

## Limites declarados

- **Sem o ficheiro oficial do G,** o item 36 não está completo. O botão novo já está melhor que o antigo, mas a marca, que é o que o dono pediu, ainda não aparece.
- **A sugestão antiga `uber99` do extrato** passa a "Outros". O servidor já não a sugere desde a separação (`fonteSugerida` em `ponte.ts` só devolve `uber`, `f99`, `hforte`, `pix`, `gasto` ou `outros`), então só afetaria pendências muito antigas.
- **Os seletores foram achados por leitura do código** (todos os usos de `catalogo()` que constroem opções). Os restantes usos são leituras (totais, recordes, filtro do histórico) e ficaram como estão, de propósito.

## Auditoria

Fiz quatro críticas, uma por ângulo, e um julgamento final. Régua de 0 a 1.000, com corte de 700. **As notas são a minha própria avaliação técnica, não uma revisão independente.**

| Crítica | Nota | Evidências e limites |
| --- | ---: | --- |
| Item 37: correção | 880 | Seletores de criação e edição limpos, o passado intacto e nenhuma troca de fonte às escondidas na edição de lançamentos antigos. Teste que falha antes e passa depois. |
| Item 36: o que o dono pediu | 640 | Botão no padrão oficial de cores, contorno e respiro, com o lugar do G pronto. Falta o G oficial, que é o centro do pedido; bloqueio de rede, não de código. |
| Preservação e regressão | 880 | Nada saiu; leituras do passado e o modo sem ficheiro testados; suíte inteira passando. |
| Honestidade e segurança | 880 | Marca não desenhada nem copiada de fonte não oficial; o service worker não fica preso a um ficheiro em falta. |
| **Juiz** | **800** | **Item 37 aprovado para conferência. Item 36 aprovado como parcial,** a fechar quando o ficheiro oficial chegar (um commit pequeno). |
