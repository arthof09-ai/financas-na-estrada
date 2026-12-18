# Build 40 · revisão 14 · DEFESA (resposta ao RELATORIO-ATAQUE-01)

**Aprovada na auditoria interna para conferência do coordenador.** Ramo `codex/build40-revisao-14` de `financas-na-estrada-novo`, a partir da revisão 13 (`7b070fd`). Executado pelo Cláudio. Nenhum dado real foi alterado. Nenhum fluxo visível mudou; a única retirada é o campo do Client Secret, pedida em V4.

[Saída dos testes](TESTES-REVISAO-14.txt) · [SQL da defesa](supabase/revisao14-defesa.sql) · Testes: [revisao14.mjs](tests/revisao14.mjs), [revisao14-sql.mjs](tests/revisao14-sql.mjs), [revisao14.py](tests/revisao14.py)

## Ordem de implantação (obrigatória)

1. **SQL:** correr `supabase/revisao14-defesa.sql` inteiro no SQL Editor. É uma transação só: ou entra tudo ou nada. É idempotente e pode ser corrido de novo.
2. **Edge Functions:** implantar `puxar-banco` e `avisos-diarios`. As duas passam a importar `_shared/seguranca.ts`. O Verify JWT continua desligado, como antes.
3. **Aplicativo:** promover o cliente (versão 40 · revisão 14, cache `40.14`).
4. **Opcional, depois:** conferir que as linhas reais passam nas novas regras e só então validá-las:
   - `select count(*) from estados where not (...)`, com a expressão do CHECK `estados_forma_v14`;
   - depois `alter table estados validate constraint estados_forma_v14;`
   - o mesmo vale para `inscricoes_push_servico_v14`.

   As duas regras entram `NOT VALID`: valem para gravações novas e não tocam nas linhas atuais.
5. **Confirmar no painel do Supabase (PENDENTE, não tenho acesso):**
   - que a função `teste-push` continua apagada do projeto (o ataque diz que foi apagada a 02/12/2026);
   - que o Auth só aceita Google, sem cadastro por e-mail/senha aberto.

## Estado dos 9 achados

| # | Achado | Estado | O que foi feito | Prova |
| --- | --- | --- | --- | --- |
| V1 | `dono_resumo`/`dono_resumo_v40` autorizavam por e-mail (ALTA) | **CORRIGIDO · VERIFICADO** | Nova `public.eh_dono()`: `auth.uid()` = UUID do dono, nunca e-mail. As duas funções security definer usam-na. A guarda `hforte` de `confirmar_banco_v40` também mudou: era o mesmo padrão. Não resta nenhum `auth.jwt()->>'email'` no SQL novo. | Teste SQL: um atacante com o **mesmo e-mail** e outro UUID é recusado nas duas funções e na fonte `hforte`. O dono continua a ler. |
| V2 | Semente real (user_id, item_ids, e-mail) em `ponte-schema.sql` | **CORRIGIDO no arquivo · RESTA no histórico** | O `insert` real virou instrução comentada com marcadores. As linhas já gravadas na base não foram tocadas. | `revisao14.mjs` procura os item_ids reais em todo `supabase/*.sql` e falha se algum voltar. |
| V3 | Cast cego de JSON nos agregados do dono | **CORRIGIDO · VERIFICADO** | Duas camadas, escolha da bancada abaixo. | Teste SQL com `"abc"`, `"1e999999"`, data inválida e fonte nula: o relatório sai e o total fica certo. Sem a defesa, o mesmo teste quebra com `invalid input syntax for type numeric`. |
| V4 | Client Secret guardado no aparelho e re-renderizado | **CORRIGIDO · VERIFICADO** | O campo saiu do Perfil (exceção pedida). Um segredo antigo é apagado do `localStorage` na primeira leitura. A migração da nuvem e do legado copia só o `pluggyId`. Nenhum fluxo dependia do segredo: o único uso de `chavesLocais()` era o próprio formulário, e a ponte usa os segredos do servidor. | Teste no navegador: um segredo plantado no aparelho some do DOM e do `localStorage`; salvar grava só `{"pluggyId":…}`. |
| V5 | Sem CSP | **CORRIGIDO · VERIFICADO** | CSP restritiva por `<meta>` e `referrer no-referrer`. Como `frame-ancestors` é ignorado em meta, uma guarda em JS esconde o aplicativo dentro de molduras alheias. A demonstração recebe `connect-src 'self'` (não fala com servidor nenhum). | Zero violações em todas as telas dos perfis Completo e Carteira real, em fontes e minificado. Um `<script>` injetado é bloqueado. Dentro de um iframe de outro site, o aplicativo não aparece. |
| V6 | Comparação do Bearer não constante | **CORRIGIDO · VERIFICADO** | `_shared/seguranca.ts` → `autorizado()`: SHA-256 dos dois lados e XOR acumulado, sem saída antecipada. Usado em `puxar-banco` e `avisos-diarios`. | `revisao14.mjs`: chave certa passa; um caractere a mais ou trocado falha; cabeçalho ausente falha; não sobra `!==` nas funções. |
| V7 | `teste-push` sem guarda de chave vazia | **CORRIGIDO · VERIFICADO no repositório; PENDENTE no painel** | O código saiu do repositório (`git rm`). A mesma falha existia em `avisos-diarios`: `"Bearer undefined"` passava se faltasse a chave. Agora `autorizado()` recusa chave vazia, nula ou indefinida. | Teste: chave vazia, nula e indefinida nunca autorizam, nem com `Bearer undefined`. A pasta não existe. |
| V8 | UPDATE direto em `transacoes_banco` | **CORRIGIDO · VERIFICADO** | `authenticated` só pode alterar as colunas `estado` e `lancamento_id`. Um gatilho de transição só aceita sair de `pendente`, só para estados conhecidos, e com identificador de até 64 caracteres. Valor, data e descrição ficam só para a ponte. | Teste SQL: alterar valor, descrição ou data é negado. Ignorar, confirmar pela RPC (duas vezes, idempotente) e o caminho legado continuam a funcionar. Uma linha processada não volta a pendente nem muda de lançamento. |
| V9 | Service worker abria qualquer URL da notificação | **CORRIGIDO · VERIFICADO** | O worker só abre o endereço se ele começar pelo próprio `scope`. Senão, abre o aplicativo. | `revisao14.mjs` corre o `worker.js` real: URL externa, `//ataque`, `javascript:` e outro caminho do mesmo host abrem o scope; `./?avisos` abre `scope?avisos`. |

### V3 · a escolha da bancada

As duas camadas entraram juntas.

- **Leitura segura (o que fecha o ataque).** `num_seguro` aceita só números decimais com até 15 dígitos inteiros e 6 decimais; o resto vira nulo. `dia_seguro` devolve data ou nulo, e `lista_segura` devolve lista ou `[]`. Lançamentos sem fonte ou sem nome ficam de fora. Assim nenhum estado, nem os já gravados, derruba o relatório do dono.
- **Forma na gravação (o que impede piorar).**
  - Regras: o estado é objeto; `lancamentos`, se existir, é lista; `settings`, se existir, é objeto; tamanho até 10 MB.
  - A regra é leve de propósito. Uma validação campo a campo no servidor teria de espelhar o aplicativo inteiro, e qualquer descompasso bloquearia a sincronização do dono. Isso é risco de perder dado, pior que o risco que fecha.

## Parte 2 · defesa em profundidade

Para cada endurecimento: o risco que fecha. Depois, o que examinei e deixei como está, com o motivo.

### Endurecimentos novos

1. **Privilégios por omissão do Supabase.** O Supabase concede ALL, incluindo TRUNCATE (que ignora RLS), a `anon` e `authenticated` em toda tabela nova.
   - `anon` perdeu tudo nas 5 tabelas e em todas as funções.
   - `authenticated` perdeu TRUNCATE, REFERENCES e TRIGGER.
   - Risco fechado: um TRUNCATE com a chave pública apagava a tabela de todos.
2. **`ponte_itens` fechada para `authenticated`.** Risco fechado: listar os itens bancários. O aplicativo não lê esta tabela; só a ponte (service_role) lê.
3. **Sem DELETE em `estados`.** O aplicativo nunca apaga a linha. A política "estados: apagar o meu" saiu. Risco fechado: uma sessão roubada apagava a carteira inteira de uma vez, sem o guardião poder fundir.
4. **Endpoints de push só de serviços conhecidos**: FCM, Mozilla, Apple e WNS, sempre `https`, até 1.024 caracteres.
   - A regra está no CHECK `inscricoes_push_servico_v14` e de novo na `avisos-diarios`, para cobrir também linhas antigas.
   - Risco fechado: SSRF cego. Qualquer sessão podia gravar um endpoint da rede interna, e a função agendada faria um POST para lá todos os dias.
5. **Estado malformado não derruba os avisos de todos.** `avisos-diarios` lê `cartoes`/`compromissos` só se forem listas e trata cada usuário num `try`. O texto vai cortado a 1.500 caracteres, abaixo do limite do Web Push. Risco fechado: um usuário com `cartoes` como objeto parava os avisos de toda a gente (DoS).
6. **Funções de fusão do guardião sem acesso público.** A concessão padrão a PUBLIC deixava qualquer visitante chamá-las por `/rpc` com JSON gigante. Agora só `authenticated` e `service_role`, que são os papéis que gravam e disparam o gatilho. Risco fechado: gasto de CPU sem sessão.
7. **Identificador de lançamento limitado a 64 caracteres** no caminho legado de confirmação. Risco fechado: encher a linha com texto enorme.
8. **Guarda de moldura (clickjacking).** Ver V5.

### Concessões que ficam (uma linha cada)

| Tabela / função | Papel | Concessão | Por que fica |
| --- | --- | --- | --- |
| `estados` | authenticated | SELECT, INSERT, UPDATE (RLS: só a própria linha) | Sincronização da carteira; o guardião funde no servidor. |
| `inscricoes_push` | authenticated | SELECT, INSERT, UPDATE, DELETE (RLS: só as próprias) | Ligar e desligar avisos neste aparelho (upsert e delete no aplicativo). |
| `transacoes_banco` | authenticated | SELECT; UPDATE só de `estado`, `lancamento_id` | "A confirmar": listar, ignorar e confirmar no caminho legado. O gatilho limita a transição. |
| `compras_cartao` | authenticated | SELECT (RLS: só as próprias) | Gestão de gastos do cartão (revisão 11). Quem grava é só a ponte. |
| `ponte_itens` | — | nenhuma | Só service_role. |
| `confirmar_banco_v40` | authenticated | EXECUTE (security invoker) | Confirmação atómica e idempotente. |
| `dono_resumo`, `dono_resumo_v40` | authenticated | EXECUTE (security definer, guarda `eh_dono()`) | Tela Desenvolvedor do dono; qualquer outro recebe recusa. |
| `eh_dono`, `num_seguro`, `dia_seguro`, `lista_segura`, `fundir_*_guardiao` | authenticated, service_role | EXECUTE | Auxiliares puras chamadas dentro das RPCs e do gatilho. |
| tudo | anon | nenhuma | O aplicativo só fala com o servidor com sessão. |

### Abuso das RPCs e Edge Functions: examinado

- **Chamadas repetidas.**
  - `confirmar_banco_v40` trava a linha (`for update`) e é idempotente: a segunda chamada devolve o mesmo lançamento. Testado.
  - As Edge Functions exigem a chave do projeto; chamadas sem ela custam um SHA-256 e nada mais.
- **Payload gigante.**
  - Estado: limite de 10 MB no CHECK.
  - RPCs: argumentos curtos e tipados. `origem` só passa se for uma fonte fixa ou uma chave já existente em `settings.fontes`.
  - As Edge Functions não leem o corpo do pedido.
- **JSON patológico.** Os leitores do servidor (resumos, confirmação, avisos) usam as leituras seguras. O guardião já tratava não-listas como `[]` (examinado em `guardiao-estados.sql`).
- **Ids duplicados envenenando a fusão.** O guardião usa `distinct on (id)` / `distinct on (k)`, e o lado recebido sobrepõe-se ao gravado por id. Duplicados no mesmo envio colapsam num só: nunca se multiplicam, embora não seja garantido qual das cópias fica. Ids nulos são descartados. Não mexi, porque mudar a fusão arrisca a sincronização do dono e um duplicado só afeta a carteira de quem o enviou.

### Locais de HTML (sinks) com texto de terceiros: reauditados

- Campos varridos com uma carga real de XSS (`<b data-xss>`, `<img onerror>`, `<svg onload>`):
  - nomes e bancos de contas, cartões e investimentos;
  - compromissos, notas de lançamentos, nomes de fontes, produto e banco do bolo, categorias de loja;
  - pendências da ponte (descrição e banco);
  - compras do cartão da revisão 11 (descrição, comerciante, categoria do banco, hora).
- Varri as 9 telas, a gestão de cada cartão, os chips de categoria, os modais de edição e o extrato.
- Resultado: nenhum elemento é criado, e a carga aparece como texto (prova de que chegou à tela).
- O botão "Pagar no banco" (revisão 13) só monta links a partir de uma tabela fixa de 4 bancos, nunca de texto do usuário.

## Superfície restante (o que não fechei, e por quê)

1. **Ids reais no histórico do git.** Os item_ids e o user_id continuam em commits antigos do repositório público. Não são segredos: sem as credenciais do servidor não dão acesso a nada. Reescrever o histórico de um repositório já promovido é decisão do coordenador ou do dono.
2. **E-mail do dono no cliente (`DONO_EMAIL`).** Só decide que telas aparecem; não protege nada. A barreira real é `eh_dono()` no servidor. Fica, porque tirá-lo mudaria o fluxo visível.
3. **`style-src 'unsafe-inline'`.** O aplicativo usa estilos em linha em muitas telas (cores de fontes, barras). Scripts em linha continuam proibidos, que é o que importa contra XSS. Tirar isto exige reescrever as telas.
4. **CSP por `<meta>`.** O GitHub Pages não deixa definir cabeçalhos HTTP. `frame-ancestors` e `report-uri` não funcionam em meta; a moldura é coberta pela guarda em JS.
5. **Configuração do Auth do Supabase (PENDENTE).** Se o cadastro por e-mail estiver aberto, um estranho pode ter sessão. As defesas acima assumem isso (RLS, `eh_dono()` por UUID, push restrito), mas convém confirmar no painel.
6. **`teste-push` implantada (PENDENTE).** O ataque diz que foi apagada a 02/12/2026. Não consigo confirmar daqui.
7. **Linhas existentes fora das novas regras.** As duas regras estão `NOT VALID`; ver o passo 4 da implantação.
8. **`puxar-banco` não filtra endpoints na própria função.** Só envia push para as inscrições do dono, e o CHECK cobre gravações novas. Não mexi para não alterar o teste da ponte sem ganho real.
9. **Limite de tempo das consultas.** O Supabase já corta as consultas de `authenticated` (cerca de 8 s por omissão). Não alterei.

## Testes

- **`tests/revisao14-sql.mjs`.** Postgres real (embutido, 19) com um andaime parecido com o do Supabase: papéis, `auth.uid()`/`auth.jwt()` e concessões por omissão. Aplica todo o SQL versionado na ordem de implantação.
  - Com `--sem-defesa`, 9 testes falham, como esperado.
  - Com a defesa, todos passam.
  - Sem `PGHOST`, avisa e salta, para a suíte continuar a correr noutras máquinas.
- **`tests/revisao14.mjs`.** V2, V6, V7, V9, o filtro de push e as listas seguras. Falha na revisão 13.
- **`tests/revisao14.py`**, em fontes e minificado. V4, V5 (CSP sem violações, script bloqueado, moldura), a varredura de XSS e a versão.
- `deno check` das duas Edge Functions: sem erros. Unicidade de nomes conferida.
- `npm test` terminou com código 0. Versão 40 · revisão 14, cache `40.14`. SHA-256 do `app.min.js` entregue e testado por HTTP: `23c2e542a79531337829402928d2653fd1e9ea6b3afa447c57b848cd7ced9725`.

## Auditoria

Fiz cinco críticas, uma por ângulo, e um julgamento final. Régua de 0 a 1.000, com corte de 700. **As notas são a minha própria avaliação técnica, não uma revisão independente.** Quem atacou (Claude 2) é a melhor pessoa para conferir esta defesa.

| Crítica | Nota | Evidências e limites |
| --- | ---: | --- |
| Os 9 achados | 880 | Os 9 têm correção e teste que falha antes e passa depois. Limites: V2 resta no histórico; V7 depende de confirmar o painel. |
| Erros ainda não achados | 800 | 8 endurecimentos novos, cada um com o risco que fecha. Três são de severidade real: TRUNCATE por omissão, SSRF por endpoint de push e DoS dos avisos. Limite: sem acesso ao projeto vivo, as concessões reais podem diferir das que reconstruí a partir do SQL versionado e dos padrões do Supabase. |
| Ataques futuros | 780 | O servidor é a barreira (UUID, colunas, transições, formas), não o cliente. A CSP bloqueia scripts injetados. Limites: `unsafe-inline` nos estilos e CSP só por meta. |
| Verificação | 830 | SQL testado num Postgres real, com papéis e RLS a imitar o Supabase; navegador real para a CSP e o XSS. Limite: não é o Supabase de verdade (versão, extensões, Auth). |
| Preservação | 880 | Só saiu o campo do segredo (pedido). Suíte inteira passando; nenhum dado real tocado; regras novas `NOT VALID`; demonstração isolada continua sem servidor. |
| **Juiz** | **830** | **Aprovada para conferência.** Pendências expressas: conferir o painel (Auth e `teste-push`), validar as regras nas linhas reais e implantar na ordem SQL → funções → aplicativo. |
