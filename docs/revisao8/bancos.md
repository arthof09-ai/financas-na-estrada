# Cobertura das instituições financeiras

## Critério

Usei como medida de alcance o total de clientes CCS e SCR do [Ranking de Reclamações do Banco Central](https://www.bcb.gov.br/meubc/rankingreclamacoes), 3º trimestre de 2026. A métrica mede relações de clientes, sem indicar frequência de uso ou volume de Pix. A fonte agrupa conglomerados e inclui instituições de pagamento. O ranking dos vinte resulta da ordenação decrescente da coluna de clientes, independentemente do índice de reclamações.

O domínio do Banco Central recusou acesso direto neste ambiente. Consultei a [cópia pública do CSV do trimestre](https://github.com/CaioBortoleto/ranking-reclamacoes-bancos/blob/cd4afce059c037b279fcca121c7d93077e74ac4f/data/raw/ranking_2026_T3.csv). O arquivo usa separador `;`, codificação Windows-1252 e a coluna 12 para o total. SHA-256 `1dee103c26abb19c736f50a2cf43fa88f3c3e78226de0d4839649ee30a07a66a`.

## Vinte primeiras posições

BTG e Pan ocupam uma posição conjunta e têm marcas distintas no aplicativo. O conector do titular identifica qual delas mostrar. A revisão 7 não incluía CloudWalk, RecargaPay, Maree, Stone e Dock.

| Posição | Instituição ou grupo | Clientes | Imagem local |
| ---: | --- | ---: | --- |
| 1 | CAIXA ECONÔMICA FEDERAL | 160.906.922 | [caixa.png](../../assets/bancos/caixa.png) |
| 2 | NU PAGAMENTOS | 119.583.925 | [nubank.png](../../assets/bancos/nubank.png) |
| 3 | BRADESCO | 110.653.421 | [bradesco.png](../../assets/bancos/bradesco.png) |
| 4 | ITAU | 98.429.795 | [itau.png](../../assets/bancos/itau.png) |
| 5 | BB | 85.075.920 | [bb.png](../../assets/bancos/bb.png) |
| 6 | MERCADO PAGO IP | 77.507.600 | [mercadopago.png](../../assets/bancos/mercadopago.png) |
| 7 | SANTANDER | 72.919.598 | [santander.png](../../assets/bancos/santander.png) |
| 8 | PICPAY | 72.189.706 | [picpay.png](../../assets/bancos/picpay.png) |
| 9 | INTER | 45.938.075 | [inter.png](../../assets/bancos/inter.png) |
| 10 | BANCO C6 | 36.191.709 | [c6.png](../../assets/bancos/c6.png) |
| 11 | PAGSEGURO | 33.634.784 | [pagbank.png](../../assets/bancos/pagbank.png) |
| 12 | 99PAY IP | 29.407.596 | [99pay.png](../../assets/bancos/99pay.png) |
| 13 | NEON PAGAMENTOS IP | 27.846.180 | [neon.png](../../assets/bancos/neon.png) |
| 14 | BTG PACTUAL/BANCO PAN | 27.766.130 | [btg.png](../../assets/bancos/btg.png) e [pan.png](../../assets/bancos/pan.png) |
| 15 | CLOUDWALK IP | 22.611.827 | [infinitepay.png](../../assets/bancos/infinitepay.png) |
| 16 | RECARGAPAY IP | 15.420.368 | [recargapay.png](../../assets/bancos/recargapay.png) |
| 17 | MAREE IP | 14.677.300 | [maree.png](../../assets/bancos/maree.png) |
| 18 | STONE IP | 13.285.389 | [stone.png](../../assets/bancos/stone.png) |
| 19 | BCO DO NORDESTE DO BRASIL S.A. | 11.534.202 | [bnb.png](../../assets/bancos/bnb.png) |
| 20 | DOCK IP | 11.494.240 | [dock.png](../../assets/bancos/dock.png) |

A verificação inclui também as posições 21 a 32 em [instituicoes8.json](../../tests/instituicoes8.json). Os testes exercitam os nomes, chaves COMPE e ISPB cadastradas, a presença no cache e a decodificação de todas as imagens. A conferência de origem e das marcas usou o cadastro do Open Finance reproduzido pelo catálogo `logos-bancos-br`, complementado com `react-bancos`. Os arquivos de Dock e Carrefour usam as marcas das instituições em lugar dos símbolos de parceiros.

[Fontes das imagens e licenças](../../assets/bancos/ORIGEM.txt)

![48 marcas locais com seus identificadores](logos.png)
