# Build 40 · Revisão 2

Roteiro de reanálise da bancada para o pedido da `main` em `032646f`. O endereço de teste abre três perfis fictícios. Em **Perfil**, confira “Versão 40 · revisão 2”. Se o aparelho ainda mostrar a versão anterior, feche e reabra o aplicativo depois da atualização. Preserve os dados do navegador.

## Correções e como conferir

| Item | Resultado esperado | Verificação |
|---|---|---|
| 1 · Atualização do 39 | Com sessão existente, a primeira abertura copia `financasNaEstrada.v1` e `financas-lugar` para a conta, preserva os originais e envia os lançamentos pendentes após a leitura da nuvem. | `tests/sync.py` confere um lançamento de R$ 30,15, a data, o mês, a seção e a troca de conta. |
| 2 · Dados antigos | Valores conversíveis são recuperados. Dados inválidos ficam em `revisaoLegado`, com aviso e originais no backup. Uma cópia local ilegível é preservada sem interromper a leitura da nuvem. | `tests/legado.js` cobre Uber/99, plano semanal com extra ligado e conta sem `settings.fontes`, com datas, tipos e escopos inválidos. |
| 3 · Servidor antigo | Se a função nova estiver ausente, a confirmação usa a ponte do 39. O resumo do dono avisa que o total geral está indisponível. | `tests/compat.js` verifica recusa de permissão, ausência da função e retomada sem crédito duplicado. |
| 4 · Tirar do dia | A retirada inteira reduz o total do dia. Só o saldo positivo de cada fonte passa à repartição do mês. | Lance R$ 30 na Uber e R$ 5 na 99. Retire R$ 8 da 99. A diária fica em R$ 27, a Uber continua com R$ 30 e a 99 fica sem saldo. |
| 5 · Fontes | A visibilidade na tela principal é independente do inventário. Empresa continua restrita ao dono. | Com Pirulito oculto, procure a fonte em Classificar e Dividir Pix, na edição e em Tirar de onde. |
| 6 · Bolo e Pix | O horário inicial é o atual na jornada de hoje e 12h em dias anteriores. A conciliação mantém o mesmo dia de trabalho, saldo suficiente e janela de duas horas. | No calendário, escolha uma data passada. Salve venda e Pix sem digitar horário. Confira também 23h50 e 00h10 na mesma jornada. |
| 7 · Histórico | O contador mensal tem prioridade. Mês com ganhos detalhados ignora km importado. Mês apenas com ajustes conserva o histórico. A mesma regra chega aos recordes. | `tests/regras.js` usa um histórico de R$ 800 e 400 km. Confira R$ 2/km antes de lançar ganhos e a ausência da taxa após lançar ganhos sem contador. |
| 8 · Indicadores | R$/km semanal usa a soma dos km registrados nos dias. R$/km anual usa os km registrados no ano. Sem quilometragem, aparece um traço. | Veja **Detalhes da semana** e **Calendário → ano**. O teste calcula R$ 3,00/km e R$ 4,50/km, respectivamente. |
| 9 · Conflitos | Cada campo divergente pode ser resolvido com o valor do aparelho ou da nuvem. Os demais dados continuam sincronizando. | `tests/sync.py` cria três conflitos, envia dois lançamentos antes da decisão e alterna as escolhas por campo. |
| 10 · Interface e arranque | Uma folha de estilos, ícones novos com variante maskable, esqueleto estático e recursos minificados. | `tests/app.py` verifica o carregamento sem JavaScript, as telas de 320 a 1.400 px e a reabertura offline. O desenho da marca fica dentro da zona segura do ícone de instalação. |

## Ajustes menores

- O trigger de revisão respeita remoções em mapas fornecidos e limpa as chaves Pluggy antigas na atualização. O guardião mantém mapas omitidos por clientes antigos. O teste local confere exclusões e a preservação das chaves vizinhas.
- O recorde legado voltou a indicar **Uber/99 (antes da separação)**, inclusive na edição da base.
- As mensagens de pagamento, recebimento e fechamento do dia foram separadas e os emojis restantes foram removidos.
- Como precaução adicional, o service worker limpa somente versões do cache do próprio escopo.

## Alcance da verificação

Execute `npm test` com as dependências indicadas no guia. A suíte usa Chromium, uma simulação do cliente Supabase e PostgreSQL em memória com PGlite. A demonstração não acessa contas reais. As verificações de migração, concorrência e permissões são reproduzíveis na suíte local.

Se o aparelho estiver sem sessão ao atualizar, o build 39 não fornece o dono da cópia. A migração aguarda automaticamente identificadores em comum com a conta autenticada. Sem correspondência, a cópia continua separada e um aviso aparece. A confirmação bancária pelo protocolo antigo depende do armazenamento do aparelho para retomar uma operação interrompida.

O SQL foi exercitado somente em memória. Continuam pendentes a homologação com Google e Supabase reais em ambiente isolado, o teste de instalação em aparelhos físicos e a aprovação visual do dono. O modo noturno fica para a próxima etapa.
