# Finanças na Estrada 🚗💰

Aplicativo pessoal de finanças para motorista de aplicativo e corridas particulares — feito sob medida, sem contas, sem mensalidades e sem depender de nenhum serviço pago.

**Abrir o app:** https://arthof09-ai.github.io/financas-na-estrada/

## O que ele faz

- **Diária por fonte** — Uber/99, empresa (H. Forte), pirulito (corrida particular), bolo de pote e outros, cada ganho no seu lugar ("De onde veio").
- **Botão +** com lançamento rápido: valores de um toque, venda de bolo (quantidade × preço base + acréscimo, em dinheiro ou Pix), Pix recebido para classificar ou **dividir** entre fontes.
- **Casamento bolo × Pix** — a venda de bolo feita no Pix fica anotada com a hora e casa sozinha com o Pix que cai; só entra na diária quando o Pix chega.
- **Meta viva do mês** — a meta é incentivo, nunca cobrança: todo dia ele mostra quanto buscar hoje para voltar ao ritmo, ou espalhado pelos dias que faltam.
- **R$/km calculado, nunca digitado** — o do mês usa só o km total do contador do carro; dia e semana somam os dias.
- **Recordes que se atualizam sozinhos**, cada categoria por si (diária por fonte, diária total, semana, mês, R$/km), com os recordes históricos guardados como base — só são batidos, nunca apagados.
- **Cartões e compromissos** com contagem regressiva e aviso a partir de 5 dias antes do vencimento, com botão "Marcar como paga".
- **Histórico de meses fechados** e carteira (contas, saldos e investimentos).

## Como instalar no celular

1. Abra o endereço do app no navegador do celular.
2. No menu do navegador, toque em **"Adicionar à tela inicial"** (Android) ou **Compartilhar → "Adicionar à Tela de Início"** (iPhone).
3. O app ganha ícone próprio e abre em tela cheia, mesmo sem internet.

## Os dados

- Os dados vivem **no próprio aparelho** (armazenamento local do navegador). Este repositório **não contém nenhum dado pessoal** — o app nasce vazio.
- Em **Perfil** dá para **Exportar backup** (ficheiro JSON) e **Importar meus dados** — incluindo a exportação do app anterior, com histórico de meses e recordes.

## Técnica

Página única (`index.html`) + `manifest.webmanifest` + `sw.js` (service worker para funcionar offline e ser instalável). Publicado com GitHub Pages. Sem servidor, sem base de dados externa.

> Limitação conhecida da versão 1: sem servidor, não há notificações push com o app fechado — os avisos de vencimento aparecem dentro do app (tela Hoje e Contas). Login e nuvem ficam para uma fase futura.
