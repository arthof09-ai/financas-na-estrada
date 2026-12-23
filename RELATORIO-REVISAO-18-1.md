# Build 40 · revisão 18.1 · fecho do item 36 (o "G" oficial no botão do Google)

**Aprovada na auditoria interna para conferência do coordenador. O item 36 fica fechado.**

- Ramo `codex/build40-revisao-18-1` de `financas-na-estrada-novo`, a partir da revisão 18 (`d54e9dc`).
- Executado pelo Cláudio.
- Só o cliente muda.
- Versão 40 · revisão 18.1, cache `40.18.1`.

[Saída dos testes](TESTES-REVISAO-18-1.txt) · Capturas: [botão](docs/revisao18-1/botao-google.png), [entrada no telefone](docs/revisao18-1/entrada-telefone.png)

## O que mudou

1. **`assets/google-g.svg`** é o conteúdo exato entregue pelo coordenador, gravado sem alterações (SHA-256 `cbe9772630b9b72daf7c14eab28c6c86f88e07da9cb08487544e022e385ede1f`).
   - Segundo o coordenador, é o ativo oficial do CDN do Google (`www.gstatic.com`, biblioteca FirebaseUI).
   - Tem o cabeçalho "Copyright (c) 2016 Google Inc." e as quatro cores oficiais (#4285F4, #34A853, #FBBC05, #EA4335).
   - A origem no CDN é RELATADA pelo coordenador. A rede desta sessão não chega ao Google, por isso não a conferi daqui. Conferi o conteúdo: cabeçalho, cores e os quatro caminhos coloridos.
2. **Cache e demonstração.** O ficheiro entrou no cache do service worker (`worker.js`, para a entrada funcionar sem rede depois da primeira visita) e na cópia da demonstração (`build.mjs`).
3. **Nada mais mudou.** O botão, o código que mostra o G só quando ele carrega e o resto da revisão 18 são os mesmos.

## Testes

- `tests/revisao18.py`, em fontes e minificado, agora com o ficheiro real:
  - o G oficial carrega e aparece com 20px, à esquerda do texto, a 10px dele e alinhado ao centro;
  - sem o ficheiro (resposta 404), o botão continua só com o texto;
  - o conteúdo gravado é exatamente o entregue (SHA-256, cabeçalho e cores);
  - o ficheiro está no cache do service worker e na cópia da demonstração;
  - sem violação da CSP.
- O item 37 continua testado como na revisão 18.
- `npm test` com código 0, incluindo os testes de funcionamento sem rede (o service worker instala com o ficheiro novo) e o teste SQL da revisão 14 num Postgres real.
- SHA-256 do `app.min.js` entregue e testado por HTTP: `fc9d7f7b040c4e145ba1b4c5d23e87c50b5924859f31175ee54904044f8a6653`.

## Limites declarados

- **Fonte e altura do botão.** Os desvios das diretrizes do Google declarados na revisão 18 continuam: a fonte do aplicativo em vez da Google Sans, e a altura de toque de 52px.
- **Captura antiga.** A captura `docs/revisao18/botao-google-lugar-do-g.png` mostra a imagem de teste (quadrado cinza) da revisão 18. A captura válida agora é `docs/revisao18-1/botao-google.png`.

## Auditoria do item 36 (fecho)

Fiz três críticas, uma por ângulo, e um julgamento final. Régua de 0 a 1.000, com corte de 700. **As notas são a minha própria avaliação técnica, não uma revisão independente.**

| Crítica | Nota | Evidências e limites |
| --- | ---: | --- |
| O que o dono pediu | 880 | O G oficial à esquerda do texto, no padrão de cores, contorno e respiro do botão oficial, reconhecível num relance (captura). Limite: fonte e altura diferentes do botão compacto oficial, declaradas. |
| Fidelidade ao ficheiro | 880 | Gravado byte a byte como entregue, conferido por SHA-256, cabeçalho e cores. Limite: a origem no CDN do Google é relatada, não conferida desta máquina. |
| Preservação e regressão | 900 | Sem o ficheiro, o botão degrada para só texto; o service worker instala com ele; suíte inteira passando. |
| **Juiz** | **870** | **Aprovada. Item 36 fechado** (antes parcial, 640 nesse ângulo; agora 880). |
