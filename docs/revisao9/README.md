# Contas · build 40, revisão 9

Capturas do pacote minificado em Chromium, com dados fictícios. Para reproduzir na raiz do projeto, execute `npm run build` e `python tests/revisao9.py --min --capturas`.

| Inter e Itaú · Santander e Bradesco | PicPay e Sicredi · Caixa e BTG Pactual |
| --- | --- |
| [![Duas duplas em laranja e vermelho](laranjas-vermelhos.png)](laranjas-vermelhos.png) | [![Duas duplas em verde e azul](verdes-azuis.png)](verdes-azuis.png) |

## Oito instituições na mesma carteira

Os valores foram escolhidos para colocar as quatro duplas lado a lado na ordem decrescente de saldo. Os setores seguem a ordem da legenda, desde o topo, em sentido horário.

![Oito instituições, R$ 8.100 em contas e R$ 1.900 em aplicações](oito-instituicoes.png)

## Ao tocar no Inter

Duas contas de R$ 1.000 e R$ 100 e uma aplicação de R$ 1.000 compõem os R$ 2.100 do Inter. A fatura do cartão fica fora do patrimônio. Um segundo toque desfaz a seleção.

![Detalhe da composição do Inter no celular](inter-aberto.png)

## Paleta do catálogo

Cada chave de imagem tem um tom fixo em [carteira.js](../../carteira.js). A coluna de cor indica o tom usado nos destaques e nas fatias. Os arquivos de marca permanecem originais.

| Logo | Instituição | Cor |
| --- | --- | --- |
| <img src="../../assets/bancos/99pay.png" alt="" width="28"> | 99Pay | `#FFCC00` |
| <img src="../../assets/bancos/agibank.png" alt="" width="28"> | Agibank | `#0068FF` |
| <img src="../../assets/bancos/bv.png" alt="" width="28"> | Banco BV | `#3441D5` |
| <img src="../../assets/bancos/carrefour.png" alt="" width="28"> | Banco Carrefour | `#5972AA` |
| <img src="../../assets/bancos/amazonia.png" alt="" width="28"> | Banco da Amazônia | `#003C2D` |
| <img src="../../assets/bancos/bb.png" alt="" width="28"> | Banco do Brasil | `#F5ED29` |
| <img src="../../assets/bancos/bnb.png" alt="" width="28"> | Banco do Nordeste | `#851632` |
| <img src="../../assets/bancos/mercantil.png" alt="" width="28"> | Banco Mercantil | `#1526FF` |
| <img src="../../assets/bancos/original.png" alt="" width="28"> | Banco Original | `#009557` |
| <img src="../../assets/bancos/pan.png" alt="" width="28"> | Banco Pan | `#00A3B8` |
| <img src="../../assets/bancos/banestes.png" alt="" width="28"> | Banestes | `#004B8D` |
| <img src="../../assets/bancos/banrisul.png" alt="" width="28"> | Banrisul | `#389CFF` |
| <img src="../../assets/bancos/bmg.png" alt="" width="28"> | BMG | `#E46726` |
| <img src="../../assets/bancos/bradescard.png" alt="" width="28"> | Bradescard | `#E74591` |
| <img src="../../assets/bancos/bradesco.png" alt="" width="28"> | Bradesco | `#A60350` |
| <img src="../../assets/bancos/brb.png" alt="" width="28"> | BRB | `#22232A` |
| <img src="../../assets/bancos/btg.png" alt="" width="28"> | BTG Pactual | `#195AB4` |
| <img src="../../assets/bancos/c6.png" alt="" width="28"> | C6 Bank | `#414141` |
| <img src="../../assets/bancos/caixa.png" alt="" width="28"> | Caixa | `#148DCE` |
| <img src="../../assets/bancos/celcoin.png" alt="" width="28"> | Celcoin | `#806DFB` |
| <img src="../../assets/bancos/cora.png" alt="" width="28"> | Cora | `#FF5272` |
| <img src="../../assets/bancos/crefisa.png" alt="" width="28"> | Crefisa | `#006D94` |
| <img src="../../assets/bancos/cresol.png" alt="" width="28"> | Cresol | `#EAA300` |
| <img src="../../assets/bancos/daycoval.png" alt="" width="28"> | Daycoval | `#001C55` |
| <img src="../../assets/bancos/digio.png" alt="" width="28"> | Digio | `#243E66` |
| <img src="../../assets/bancos/dock.png" alt="" width="28"> | Dock | `#04CDCD` |
| <img src="../../assets/bancos/genial.png" alt="" width="28"> | Genial | `#00219E` |
| <img src="../../assets/bancos/infinitepay.png" alt="" width="28"> | InfinitePay | `#342451` |
| <img src="../../assets/bancos/inter.png" alt="" width="28"> | Inter | `#FF8000` |
| <img src="../../assets/bancos/itau.png" alt="" width="28"> | Itaú | `#BF4900` |
| <img src="../../assets/bancos/maree.png" alt="" width="28"> | Maree | `#FF4700` |
| <img src="../../assets/bancos/mercadopago.png" alt="" width="28"> | Mercado Pago | `#00BCFF` |
| <img src="../../assets/bancos/midway.png" alt="" width="28"> | Midway | `#005655` |
| <img src="../../assets/bancos/neon.png" alt="" width="28"> | Neon | `#00EFE4` |
| <img src="../../assets/bancos/nuinvest.png" alt="" width="28"> | Nu Investimentos | `#AD51EC` |
| <img src="../../assets/bancos/nubank.png" alt="" width="28"> | Nubank | `#820AD1` |
| <img src="../../assets/bancos/pagbank.png" alt="" width="28"> | PagBank | `#92CECE` |
| <img src="../../assets/bancos/picpay.png" alt="" width="28"> | PicPay | `#14CF79` |
| <img src="../../assets/bancos/realize.png" alt="" width="28"> | Realize | `#888888` |
| <img src="../../assets/bancos/recargapay.png" alt="" width="28"> | RecargaPay | `#49616C` |
| <img src="../../assets/bancos/safra.png" alt="" width="28"> | Safra | `#060638` |
| <img src="../../assets/bancos/santander.png" alt="" width="28"> | Santander | `#E40000` |
| <img src="../../assets/bancos/sicoob.png" alt="" width="28"> | Sicoob | `#AFC900` |
| <img src="../../assets/bancos/sicredi.png" alt="" width="28"> | Sicredi | `#146E37` |
| <img src="../../assets/bancos/sofisa.png" alt="" width="28"> | Sofisa | `#00A88F` |
| <img src="../../assets/bancos/stone.png" alt="" width="28"> | Stone | `#25B815` |
| <img src="../../assets/bancos/unicred.png" alt="" width="28"> | Unicred | `#958146` |
| <img src="../../assets/bancos/xp.png" alt="" width="28"> | XP Investimentos | `#101010` |
