# Pedido para o Codex — Repaginada total do Finanças na Estrada

## A missão

Repaginar **por completo** o aplicativo Finanças na Estrada: novo caráter visual, nova organização, novas funções se fizerem sentido. O aplicativo atual funciona, mas é genérico — não tem identidade. A referência de qualidade visual é o site da Nortear (transporte executivo), que você mesmo fez: lá a empresa tem caráter visual próprio. É esse nível que o dono quer no aplicativo.

Você tem **liberdade total**: pode mudar tudo de lugar, reorganizar telas, trocar nomes, redesenhar do zero, acrescentar funções novas. Analise o aplicativo inteiro, entenda para que ele serve e a quem serve, e proponha a melhor versão dele que você conseguir construir.

## O seu trabalho de análise (a parte mais importante do pedido)

O dono falou algumas ideias de primeira, mas ele sabe que existe **muito mais** para fazer que ele não enxerga. Esse olhar é o seu trabalho:

1. **Analise o aplicativo inteiro antes de mexer**: código por código, aba por aba, função por função, mecânica por mecânica. Cada letra, cada número, cada pixel. Entenda o que cada coisa faz, por que existe e a quem serve.
2. **Entregue um diagnóstico**: o que está bom, o que está fraco, o que está faltando, o que está confuso, o que está lento, o que quebraria com mais usuários ou mais dados.
3. **Proponha as melhorias que o dono não pediu** — as óbvias e as que só quem analisou tudo enxerga. A lista de funções deste documento é o piso, não o teto.
4. A régua é **produto profissional, no nível de qualidade de um produto que uma grande empresa venderia e ninguém acharia ruim**: identidade visual consistente, sistema de desenho coerente em todas as telas, estados vazios e estados de erro cuidados, rapidez em celular simples, leitura boa sob sol forte, uso com uma mão só entre uma corrida e outra. **Atenção: "vendido por uma grande empresa" é a régua de qualidade, não um pedido de funções de venda ou compra — o aplicativo não vende nada e não compra nada; funções de comércio não entram agora (quem sabe no futuro, e só com o dono pedindo).**

## Contexto de uso real (para as suas decisões de desenho)

- Quem usa trabalha na rua, com pressa, muitas vezes lançando o dia à noite, cansado. **Lançar tem de ser rápido e à prova de erro** — poucos toques, números grandes, nada de formulário longo.
- O dono lança os totais do dia a partir dos aplicativos da Uber e da 99. O padrasto lança um valor por dia, à noite. Cada usuário tem seu ritmo; o aplicativo tem de servir a todos sem atrapalhar nenhum.
- Os perfis são diferentes de verdade: o dono tem plano por mês (meta de R$ 12.000, 24 dias planejados); o padrasto tem plano por semana, folga fixa na segunda e o **teste do extra de folga ligado na conta dele**. Configuração é por conta, nunca global disfarçada.
- Quem só tem Uber não pode ser obrigado a conviver com telas de bolo, de empresa ou de qualquer renda que ele não tem. O que a pessoa não usa não pode atrapalhar o que ela usa — sem deixar de existir para quem usa.
- Já existe uma **ponte com os bancos** do usuário: as movimentações chegam sozinhas numa lista "a confirmar" e a pessoa confirma com um toque. Essa automação faz parte da visão do produto: quanto menos digitação, melhor.
- Os números são a vida da pessoa: **exatidão é sagrada**. Nada de arredondar escondido, nada de estimar por ela. R$/km só existe com o quilômetro total do mês do contador do painel, nunca somando dias.
- O histórico é longo: há dados importados de uma folha antiga desde agosto de 2025, dia a dia, e recordes que vêm dessa época. A versão nova tem de honrar esse passado inteiro no calendário e nos recordes.
- O volume cresce todo dia (hoje são mais de 500 lançamentos só na conta do dono). Desenhe pensando em anos de dados, não em uma semana.

## A única proibição

**Não tirar nada.** Toda função e toda opção que existe hoje tem de continuar existindo na versão nova. Pode mudar de lugar, de nome e de cara — não pode desaparecer. Se algo parecer inútil, reorganize ou esconda melhor, mas a função continua acessível. Tirar alguma coisa, só o dono pode autorizar, item por item.

## O que é o aplicativo

Um controle de finanças para quem trabalha com várias fontes de renda ao mesmo tempo, pensado primeiro para motoristas:

- A pessoa lança o que ganhou no dia, **separado por fonte** (de onde veio o dinheiro).
- O aplicativo mostra a diária, a meta do dia, da semana e do mês, e quanto falta.
- Tem contas fixas e compromissos com vencimento, cartões, calendário completo (ano, mês, dia), quilometragem e horas trabalhadas, recordes pessoais.
- Cada usuário entra com a **conta Google** e só vê os próprios dados, guardados na nuvem (Supabase). Funciona no celular como aplicativo instalado (PWA) e **atualiza sozinho** quando sai versão nova.

## A história e o contexto (importante para as suas decisões)

- O aplicativo nasceu **pessoal**, feito para o dono: ele trabalha na Uber, na 99, presta serviço para uma empresa (H.Forte, transporte de professores) e vende bolo de pote no carro. As fontes dele hoje são: Uber, 99, Empresa, Pirulito, Bolo e Outros.
- Depois ele abriu para outras pessoas: hoje o padrasto e um amigo dele usam, cada um com a sua conta. A ideia é crescer para outros motoristas.
- **Nem todo motorista tem as mesmas rendas.** Um pode ter só Uber e 99. Outro pode ter Uber, uma empresa e um bico qualquer. Por isso as fontes de renda não podem ser uma lista fechada e dura: o usuário tem de poder **acrescentar uma fonte nova** com o nome que ele quiser.
- E quando uma fonte nova é acrescentada, ela tem de aparecer **em tudo**: no dia, na semana, no mês, no ano, no calendário, nos recordes, nos levantamentos. O aplicativo é **um organismo único, tudo conectado** — nada de uma função nova aparecer só numa tela e sumir das outras.
- Existe uma fonte especial chamada **Empresa** que só o dono vê (é a empresa dele). Os outros usuários não veem essa fonte nas contas deles.

## Requisitos do produto (não são negociáveis, porque são a vida real dos usuários)

1. **Os dados atuais não podem se perder.** Quem já usa tem meses de lançamentos guardados na nuvem, no formato atual do estado (JSON no Supabase). A versão nova tem de abrir esses dados e continuar a partir deles. Se você mudar o formato interno, a migração tem de ser automática e sem perda.
2. **Login com Google continua**, cada usuário só com os próprios dados (as regras de segurança do banco, RLS, continuam valendo).
3. **A sincronização com a nuvem tem de continuar confiável.** O aplicativo já sofreu com cópia velha apagando dado novo; hoje o envio lê e funde antes de gravar, e o banco tem um guardião que impede sobrescrita destrutiva. Não regrida isso: abrir o aplicativo com uma cópia antiga não pode apagar nada de ninguém.
4. **Continua sendo um PWA** no mesmo endereço, com a vigia de versão: publicou versão nova, o aplicativo de todo mundo atualiza sozinho, sem reinstalar e sem entrar de novo.
5. **O dia vira às 04:00** (quem trabalha de madrugada fecha o dia anterior até às 4 da manhã). Essa regra vale no aplicativo inteiro.
6. **Meta é incentivo, nunca cobrança.** As palavras "dívida" e "falhou" não existem no aplicativo. Os números são mostrados com franqueza, sem amaciar e sem culpar.

## Inventário do que existe hoje (para nada se perder)

- **Hoje:** ganho do dia por fonte, meta de hoje (quanto falta buscar hoje), meta da semana, meta do mês, extra de folga, cartão de vencimentos próximos com botão "já paguei / já recebi", cartão "do banco, a confirmar".
- **Lançar:** ganho por fonte com valores rápidos que somam, dia escolhido na tela em que a pessoa está, edição de lançamento com troca de fonte, "tirar do dia" (ajuste que subtrai de uma fonte escolhida), gasto (não baixa o ganho).
- **Bolo de pote:** botão de venda com quantidade, acréscimo e hora; a venda fica pendente até casar com o Pix que entra (janela de 2 horas); custo por bolo configurável, com cálculo do valor livre.
- **Pix:** registro de Pix recebidos, consumo parcial ao casar com vendas.
- **Do banco, a confirmar:** lista de movimentações puxadas dos bancos do usuário (ponte automática), com fonte sugerida editável, confirmar ou ignorar. Confirmar cria o lançamento com a **data da corrida**, não a da puxada.
- **Contas:** contas fixas do mês com total, compromissos com vencimento e parcelas (parcela X de N, estados futura e quitado), cartões com dia de vencimento, investimentos e saldos.
- **Metas:** meta do mês, dois modos de plano (por semana, com folgas marcadas; por mês, com dias planejados), teste do extra de folga (dias trabalhados além do plano contam como extra, pelos dias de menor ganho), explicação da meta ao tocar.
- **Calendário:** navegação ano, mês e dia; totais por fonte em cada nível; meses e anos importados do histórico antigo; quilometragem e horas do mês editáveis (contador do painel); tocar num dia abre esse dia na tela Hoje.
- **Recordes:** por categoria (diária por fonte, bolo, semana, mês, empresa), atualizados sozinhos a partir dos lançamentos, com os recordes antigos importados como base.
- **Resumo do mês:** de onde veio o dinheiro no mês, por fonte; horas trabalhadas, ganho por hora, média de horas por dia.
- **Perfil:** custo de cada bolo, notificações (avisos de vencimento por push, dias 0 a 5 antes), estado real da inscrição de push com reparo automático.
- **Área do desenvolvedor (só o dono):** resumo dos outros usuários (dias trabalhados, total do mês, último lançamento, total geral).
- **Comportamento:** o aplicativo lembra onde a pessoa estava (tela, dia, calendário) e volta ao mesmo lugar; funciona sem internet e sincroniza quando volta.

## Como o trabalho anda

1. Você trabalha **numa cópia** do projeto, nunca no repositório oficial. O oficial continua no ar, na versão atual, para todos os usuários.
2. Primeiro o **diagnóstico e as propostas** (ver a seção de análise), depois a construção.
3. Publique a sua versão num **endereço de teste** e entregue o link.
4. O dono aprova pelo olho dele. Aprovado, a sua versão entra no repositório oficial como versão nova, e o aplicativo de todo mundo atualiza sozinho.
5. Na entrega, liste o que mudou de lugar e o que foi acrescentado, para a conferência de que **nada foi tirado**.

## Arquivos do projeto

O aplicativo é um arquivo principal (`index.html` com tudo dentro), mais `manifest.webmanifest`, `sw.js` (service worker e cache), `versao-app.json` (a vigia de versão lê o campo `build`), ícones e a pasta `supabase/` (esquema do banco, funções e o guardião). A versão atual é o **build 39**.
