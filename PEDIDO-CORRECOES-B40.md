# Correções obrigatórias do build 40 — veredito da bancada (nota atual: 340/1000)

A bancada de críticos (4 críticos, 2 juízes) analisou a entrega. O rumo está aprovado: as fontes dinâmicas atravessam o aplicativo inteiro, o coração das mecânicas ficou intacto e o motor de sincronização está mais forte. Mas a promoção ao aplicativo oficial está **bloqueada** até as correções abaixo, na ordem indicada. Nada de aplicar `supabase/build40.sql` em produção ainda.

## Correções, por gravidade

1. **Migração automática da cópia local do build 39.** O build 40 muda a chave local e o formato e nunca lê a cópia antiga: lançamentos por sincronizar no aparelho seriam abandonados em silêncio na atualização, e o aplicativo esquece onde a pessoa estava. A migração tem de ser automática ao atualizar (chave legada do estado + `financas-lugar`), sem procedimento manual em nenhum aparelho. O README atual transfere essa segurança para um procedimento manual — isso não é aceitável e o texto tem de ser corrigido.
2. **`normalizar()` tolerante e provado contra estados reais.** Hoje um registo legado fora do molde (tipos errados, datas inválidas, escopos inesperados) mata a sincronização para sempre com o aviso enganador "confira a conexão". Tornar a normalização tolerante por campo e testar contra um estado realista completo do build 39 nas formas dos três perfis de usuário: legados `uber99`, plano por semana com extra de folga ligado, e conta sem `settings.fontes`.
3. **Fim da dependência silenciosa de SQL novo.** Confirmar pendência do banco e a aba do desenvolvedor chamam RPCs que só existem após o `build40.sql`. Ou as funções ganham caminho de reserva equivalente ao do build 39, ou a promoção fica bloqueada fora de ordem por desenho (o cliente detecta e avisa, nunca morre em erro seco).
4. **Semântica do "tirar do dia" restaurada à do build 39.** O build 40 passou a baixar a fonte mesmo sem ganho dela no dia, guardando valores negativos; o total fecha, mas a repartição por fonte diverge. Mudança de semântica de dinheiro não entra em silêncio: restaurar o comportamento do 39 ou submeter a mudança ao dono, item a item.
5. **Fontes do inventário oferecidas em todos os fluxos.** Por padrão o 40 só mostra Uber, 99 e Outros; o Pirulito some de Classificar/Dividir Pix, da troca de fonte na edição e do "Tirar de onde?" até ser ativado no Perfil. Todas as fontes do inventário têm de ser oferecidas nesses fluxos (a ativação no Perfil pode organizar a folha principal, não esconder fonte dos fluxos de classificação).
6. **Hora de bolo e Pix de dias passados sem bloqueio.** O 39 pré-preenchia (hora atual hoje, 12:00 noutros dias); o 40 bloqueia salvar sem hora digitada e o casamento Pix↔venda ganhou exigência de hora. Restaurar o pré-preenchimento e o casamento pelo dia, como no 39.
7. **Km do histórico alinhado à regra do 39.** Mês com lançamentos passou a somar o km do histórico, criando duas verdades de R$/km contra os recordes; e mês só com ajustes passou a ignorar o histórico. Uma só fonte de verdade, a do 39.
8. **R$/km da semana e R$/km do ano repostos** nas suas vistas. Se algum indicador tiver de sair, é decisão do dono, item a item — nunca remoção silenciosa.
9. **Conflito de sincronização não congela lançamentos.** Hoje um conflito escalar congela a sincronização inteira (incluindo lançamentos novos) até resolução manual global. Resolução por campo, sem travar o resto.
10. **Repaginada de verdade no alicerce.** Fundir os dois CSS num só sistema redesenhado (o `base.css` é a folha do 39 quase verbatim e componentes funcionam por acidente de cascata), ícone novo do celular com zona de segurança maskable, e arranque sem ecrã branco (esqueleto estático e ficheiros minificados, sem `@import`).

## Menores registados

- O trigger novo não pode ressuscitar chaves apagadas.
- Repor o rótulo "(antes da separação)" no recorde legado.
- Passagem de microcópia: corrigir toasts colados e retirar os emojis sobreviventes (⏰, ⭐).
- Registado sem correção pedida: o service worker do build 40, ao ativar na mesma origem, apaga a cache offline do aplicativo oficial — inofensivo e cura-se sozinho, fica só o registo.

## Critério de nova análise

Corrigidos os itens 1 a 10, a entrega volta à bancada para nova nota. O modo noturno pedido pelo dono entra **depois** desta rodada de correções, junto da aprovação visual dele.
