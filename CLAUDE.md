# Notas para o Claude neste repositório

## Estilo de comunicação (instrução permanente do usuário)

A partir desta sessão: toda resposta em chat — em qualquer projeto, não só
este — deve traduzir a parte técnica/analítica para linguagem simples e
direta, evitando jargão sem explicar. Vale pra explicações, análises e
planejamentos; não muda nada em código/nomes técnicos reais (esses
continuam em português técnico normal).

## Padrão de design/layout preferido pelo usuário (memorizado, 2026-10-31)

Pedido explícito do usuário: antes de qualquer edição futura de visual/layout
(neste projeto ou em outros), levar em conta este padrão — extraído de uma
varredura do histórico de commits deste repositório — em vez de reinventar
um estilo novo a cada tela.

- **Tema escuro fixo**: fundo `slate-900/950` (`bg-slate-900/60`,
  `bg-slate-950/40`), bordas `border-slate-800`, texto claro. Nenhuma tela
  clara no histórico.
- **Paleta neon fixa**: ciano `#00f0ff`/`#00e5ff`, roxo `#a82bff`, verde
  `#14ff00`, rosa `#ff3df0`, âmbar `#fbbf24`/`#ffb700`, laranja `#ff6a00`,
  vermelho/erro `#fb7185` — mesmas cores reaproveitadas entre componentes
  (`CircularGauge`, `CentralImportacaoPanel`, `categoryLabels.ts`), nunca
  uma paleta nova por tela.
- **Botões de aba/filtro/ação sempre esticados, largura igual, sem espaço
  sobrando** — regra geral do sistema inteiro (não só de uma tela): 1 botão
  ocupa 100% da largura, 2 botões ficam do mesmo tamanho dividindo o espaço
  igualmente, nunca centralizados com gap sobrando nas pontas.
- **Múltiplas colunas lado a lado = larguras iguais** por padrão, nunca uma
  maior que a outra sem pedido explícito.
- **Cards/métricas em grid esticam para a mesma altura** (`items-stretch`);
  texto longo usa `nowrap` + reticências (`…`) em vez de quebrar ou
  espremer o layout.
- **Barras de ação de rodapé tendem a virar barra fixa/sticky**, alinhada
  com a largura do conteúdo (nunca por baixo do menu lateral) — ver
  `ImportActionBar` (`position: fixed`, variáveis `--sb-w`/`--sb-w-collapsed`
  do `AppShell`/`Sidebar.css`).
- **Barras de progresso/velocímetro nunca mostram valor inventado** — sempre
  atreladas a um estado real (`%`/contagem real), nunca um timer ou
  animação solta fingindo progresso.
- **Efeitos neon/glow devem ser discretos**, não exagerados — blur pequeno
  (~5-15px) e baixa amplitude de pulso (~1.2x), nunca algo chamativo demais.
- **Barras "quadriculadas"** (quadradinhos em fileira) como indicador visual
  de progresso — tanto indeterminado (loop/onda) quanto determinado (%
  real preenchido).
- **Responsividade mobile-first com fallback de 1 coluna**: `grid-cols-1`
  como base, breakpoint `lg:` pra expandir em colunas.
- **Meta recorrente de "tudo em uma única visualização, sem scroll"** —
  evitar que o usuário precise rolar a página pra ver o fluxo inteiro.
- **Telas mobile usam CSS separado** (`.mv2-*`, `mobile-v2.css`), desacoplado
  do desktop — um ajuste visual no desktop não se propaga sozinho ao mobile.
- **Ícones/emojis em títulos de seção** fazem parte da identidade visual do
  projeto (🔍 ✅ 📊 🎟️ 📈 💾 ⚙️) — manter em redesenhos, não remover.
- **Glassmorphism leve em overlays/barras sticky**:
  `background: rgba(2,6,23,.94)` + `backdrop-filter: blur(6px)`.
- **Bordas arredondadas grandes e consistentes** (`rounded-xl`/`rounded-2xl`)
  em quase todo card — evitar cantos retos em containers de conteúdo.
- **Cor/emoji por categoria são fixos e centralizados**
  (`CATEGORY_COLOR`/`CATEGORY_EMOJI` em `categoryLabels.ts`) — só o nome é
  editável pelo ADM; nunca hardcodear cor de categoria de novo numa tela.
- **Componentes muito reaproveitados visualmente** (ex. `PodiumSplit`) devem
  ganhar um ajuste via prop nova, nunca ser duplicados — qualquer mudança
  neles se propaga a várias telas de uma vez (Dashboard, DSM, UVC,
  Categoria, Bio).
- **Ao aprovar um padrão novo numa tela, é comum o usuário depois pedir pra
  generalizar pro resto do sistema** — ao implementar um ajuste visual que
  parece de bom senso geral, vale propor proativamente aplicar o mesmo
  padrão nas telas equivalentes, em vez de deixar só numa tela.
- Ajustes de densidade/espaçamento em mobile costumam levar 2-3 rodadas de
  feedback curto até "assentar" — normal, não é sinal de que a primeira
  tentativa estava errada.
- **Textos informativos/explicativos devem ser curtos por padrão** — o
  usuário pede repetidamente pra encurtar/resumir/simplificar parágrafos de
  ajuda, legendas e descrições em troca de mais espaço pros cards e dados em
  si. Ao desenhar uma tela nova, preferir uma frase curta a um parágrafo
  explicativo, mesmo que isso pareça "menos didático" à primeira vista —
  informação essencial cabe em poucas palavras; o resto vira tooltip/ajuda
  expansível (`HelpTip`) se for preciso.
- **"Uma única visualização sem rolar" é um objetivo ativo, não só um
  ideal** — quando colunas/listas de alturas diferentes deixam espaço vazio
  ou obrigam a rolar mais que o necessário, o usuário pede pra esticar as
  menores pra preencher o espaço (`items-stretch` na grade + `flex-1` +
  `overflow-y-auto` na lista/tabela de cada coluna) em vez de deixar
  alturas soltas — isso também serve como forma prática de "alinhar
  horizontalmente" os cards/listas entre colunas vizinhas (o fim de uma
  lista bate com o fim da outra).
- **Uma barra de ação fixa (rodapé) respeita a largura do conteúdo
  principal, não da tela inteira** — quando existe um painel lateral fixo
  ao lado do conteúdo (ex.: histórico de importações, `lg:w-80`), a barra
  fixa para antes dele (calcula o `right` a partir da largura desse painel +
  o gap), em vez de esticar por baixo dele até a borda da janela. Abaixo do
  breakpoint em que esse painel lateral empilha (deixa de ficar do lado), a
  barra volta a ir de ponta a ponta normalmente.

- **Botões que abrem a galeria de arquivos (importar planilha/backup)** usam
  `ImportFileButton` (`components/import/ImportFileButton.tsx` + `.css`): face
  em gradiente ciano→roxo com base escura 3D que afunda ao clicar e halo neon
  discreto só no hover (`@media (hover:hover)`, pausado em repouso, respeita
  `prefers-reduced-motion`). Só visual — o `onClick`/input de arquivo de cada
  tela continua o mesmo. Botão novo de importação: reutilizar, não copiar CSS.

- **Colocações 4+ do ranking Premium são cards retangulares em grade** (pedido
  do usuário, 2026-11-10, com modelo SVG): `RankingCardGrid` (dentro de
  `PodiumSplit`, prop `layout`, padrão `'cards'`) — 5 colunas × 2 linhas por
  página, paginação numérica no canto inferior direito alinhada aos botões
  do pódio, arco de progresso em volta da foto (gradiente vermelho→verde
  fixo; o preenchimento = valor ÷ valor do 1º colocado, nunca inventado),
  seta de tendência no canto. No mobile (pedido do usuário, 2026-11-11) os
  mesmos cards aparecem **2 por linha** (`cardColumns={2}` em `PodiumSplit`,
  usado na Tela Inicial e em `CategoryTypePage` quando `useIsMobileV2()`);
  as telas mobile que não usam `PodiumSplit` seguem com o formato delas. Lição: unidades
  `cqw` não valem nas propriedades do próprio container (resolvem contra o
  container de fora) — usar % ali.

### Cards 4+ — colunas por largura, layout comprido e card "sem código" (2026-11-16)

- Quantas colunas cabem vem da **largura real** da área (`columnsForWidth` em `rankingCard.ts`, medida com ResizeObserver em `RankingCardGrid`), não de faixas fixas: menu lateral aberto = área mais estreita = **menos cards por linha e por página (ex.: 4 em vez de 5), com o tamanho do card quase igual** — o que sobra vai para a próxima página. Ajustar o tamanho mínimo em `MIN_CARD_PX` se o card precisar mudar de tamanho; nunca voltar a faixas fixas (o card crescia ~50% e estourava a altura do pódio). Mobile segue com `fixedColumns={2}`.
- `cardLayout="tall"` (prop de `PodiumSplit`, usada só na **Biosintética**): 1 linha de cards compridos com a **altura exata do pódio** (o arco só alonga a parte reta; nome/valor colados embaixo). A paginação sai do fluxo (`.rc-split:has(...)` reserva o espaço no padding) para a altura nunca diferir do pódio.
- `unassignedCard` (prop de `PodiumSplit`): card extra no fim da lista com a soma do que não tem dono — na Biosintética, vendas G1-G4 **sem matrícula ou com matrícula não cadastrada** (`computeBioUnassigned`, `bio.ts`). Sem número, sem foto ("?"), sem seta; some quando não há nenhuma.
- Biosintética tem **"Imprimir extrato do mês"** (`buildBioExtractHtml`, `printExtract.ts`) no cabeçalho da Lista de vendas: sempre o mês inteiro do período em tela (busca o mês se a tela estiver em um dia só). Layout (pedido do usuário, 2026-11-17): colunas **Data (dd/mm), Vendedor (apelido), Produto, Qtd**; no fim, **resumo de todos os vendedores** com quantidade total e pontos totais + total geral.
- Biosintética tem **3 tipos de impressão**, um botão para cada (pedido do usuário, 2026-11-17; `PRINT_OPTIONS` em `BioPage.tsx`): **Mais e menos vendidos** (top 10 e bottom 10 por produto, sem repetir; `aggregateBioProducts` + `buildBioTopProductsHtml`), **Lista de vendas do mês** (a de cima) e **Vendas por dia** (todos os dias do mês com nº de vendas e unidades, zeros incluídos; `aggregateBioDays` + `buildBioDailyHtml`). Todas usam o mês inteiro e **todos os produtos G1-G4 — não dependem do filtro de grupo da tela**.
- Menu lateral: **Biosintética fica no bloco de baixo (acima do ADM)** e **Tutoriais no fim da lista principal, abaixo de DSM** (trocaram de lugar).

### Última atualização na Tela Inicial (2026-11-20)

- O card superior da Tela Inicial (desktop) mostra, logo abaixo da barra de progresso, **"Última atualização: dd/mm/aaaa às hh:mm"** = `created_at` da importação mais recente em `sales_imports` (`useLastSalesImport`, `queries.ts`; formato `fmtDateTimeBR`, `format.ts`). Não tem coluna nova: cada nova planilha de vendas já grava essa linha, e a tela de Importar já invalida `['sales_imports']` ao concluir, então o texto atualiza sozinho. Sem importação ainda, mostra "nenhuma planilha importada ainda". O horário é o do **início da gravação** do lote. Só o ADM lê `sales_imports` (RLS); mostrar para colaborador/celular exigiria uma RPC nova.

## App Android (APK) e versão mobile — como funciona (2026-11-15)

- O APK **não embute o site**: `capacitor.config.ts` aponta `server.url` para o deploy de produção da Vercel. Por isso toda melhoria de velocidade/tela publicada em `main` chega ao app já instalado na próxima abertura (e ao voltar do segundo plano, ver `main.tsx`). Só mudança **nativa** (plugin Capacitor novo, manifesto, ícone) exige gerar e instalar um APK novo.
- **Lembrar-me** (`lib/rememberedLogin.ts`): no app instalado guarda usuário + senha (senha cifrada com AES-GCM, chave não exportável no IndexedDB); no navegador comum guarda só o usuário e deixa a senha para o gerenciador do navegador. Desmarcar e entrar apaga tudo. Um dia dá para trocar por armazenamento seguro nativo (Keystore), mas isso exige APK novo.
- **Mensagens de erro** passam por `lib/friendlyError.ts` (`errorMessage`/`friendlyMessage`): "causa: o que fazer", curto. Mensagem de regra de negócio já em português passa direto. Para erro novo, adicionar o código/status lá, não texto solto na tela.
- Toda tabela de rotas de shell precisa de `<Route path="*" element={<NotFoundPage />} />`; rota que existe no desktop e é linkada no mobile (cards do ADM, menu) precisa existir também em `MobileAdminShell`.
- **Páginas de erro da hospedagem**: `vercel.json` precisa do `rewrites` que manda qualquer endereço (menos `/assets/`) para `/index.html` — sem isso, Ctrl+F5 em `/admin/...` mostrava a tela "404 NOT_FOUND" da Vercel (a navegação normal escondia o problema porque o service worker responde por ela). `public/404.html` (endereço inexistente) e `public/erro.html` (APK sem internet, via `server.errorPath`, vale só a partir do próximo APK) são as páginas curtas em português; erros 5xx da própria Vercel não dá para personalizar.
- Hooks nunca depois de `return` antecipado (3 seções de importação já quebraram por isso; `oxlint` aponta como `rules-of-hooks`).

## Desempenho de telas que processam vendas (2026-11-15)

- Auditoria levou +5 min com ~100 mil vendas: `classifyProductTier` normalizava ~10 mil textos (catálogo + palavras de produto) **a cada venda**, e o cache do `normalize()` (8 mil) era esvaziado no meio de cada chamada. Agora as regras são preparadas uma vez por conjunto de entradas (`prepareInputs`, índice por 3 letras) — ~330x mais rápido, idêntico ao antigo (`classification.equivalence.test.ts` compara com a versão antiga em milhares de casos; ao mexer na classificação, rodar esse teste).
- Regras para qualquer tela nova: nunca normalizar/classificar dentro de laço que percorre o histórico inteiro sem índice ou cache por nome; telas de lista devem buscar só o período visível (`useSalesInRange`), não `useSales()`; `useReclassifyProdutos` indexa as vendas uma vez.
- Ainda baixam o histórico inteiro (`useSales()`): Auditoria e as 4 abas de Produtos (precisam das vendas para a reclassificação retroativa), e os modos "reclassificar" opcionais. Proposta pendente: mover a reclassificação retroativa para uma função do banco, aí essas telas só precisariam de agregados.

## Publicação / Deploy

- Este projeto está conectado a três deploys automáticos a partir de `main`: **Vercel** e dois sites Netlify (`gestaodevendasks`, `painel-de-vendas-kms`).
- **A Vercel é a plataforma prioritária.** É nela que o usuário roda a versão em produção que ele efetivamente usa no dia a dia. Sempre que o usuário pedir para "publicar", trate o deploy da Vercel como o que importa de verdade — confirme que o check da Vercel passou antes de considerar a publicação concluída, mesmo que os checks do Netlify ainda estejam processando ou tenham falhado por algo não relacionado à mudança.
- Fluxo padrão de publicação (estabelecido nesta sessão): commit → rebase em `origin/main` → validar (`tsc --noEmit`, `vitest run`, `npm run build`) → push → abrir PR → aguardar checks (priorizando o da Vercel) → squash-merge.
- O usuário pediu que, a partir de um certo ponto desta sessão, toda tarefa finalizada seja publicada automaticamente (commit/push/PR/merge) sem precisar perguntar, desde que validação (tsc/vitest/build) passe limpa.

### Cloudflare Pages — hospedagem de reserva (2026-12-27)

- Criada por causa da pausa da Vercel (limite do plano gratuito). Configuração: **Build command `npm run build:cloudflare`**, **Output `dist`**, variáveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` (as mesmas da Netlify), branch `main`.
- `public/_headers` = mesmos cabeçalhos de segurança/cache de `vercel.json` e `netlify.toml` (mudou um, mudar os três). A Netlify também lê esse arquivo (valores idênticos, sem conflito).
- `scripts/cloudflare-prepare.mjs` remove só `dist/404.html` (a cópia do build; `public/404.html` continua no repositório): com um 404.html na raiz a Cloudflare deixa de tratar o site como app de página única e devolve 404 em `/admin/...` no Ctrl+F5, e a regra `/* /index.html 200` do `_redirects` é ignorada. Testado localmente com `wrangler pages dev`: rotas 200, cabeçalhos e cache ok.
- Efeito colateral aceito: um arquivo `/assets/...` que não existe devolve o index.html (200) em vez de 404.
- Falta, quando o endereço `*.pages.dev` existir: adicioná-lo nas URLs permitidas do login do Supabase (precisa de autorização do usuário) e, se quiser o APK nele, trocar `server.url` em `capacitor.config.ts` (APK novo).

## Organização de novas funções administrativas: Área de Suporte vs. novo item no menu ADM

O usuário quer evitar que funções de conta/configuração fiquem espalhadas pelo sistema. Isso **não é uma regra fixa** para aplicar automaticamente — é um critério de julgamento: quando eu for propor ou construir uma função nova que seja de **alta importância** e de natureza parecida com o que já vive na Área de Suporte (`src/routes/admin/SuportePage.tsx` — hoje: troca de senha, e-mail de recuperação, transferência de administração, Acesso Construtor), devo **sugerir ao usuário** colocá-la como um novo card dentro da Área de Suporte, em vez de criar automaticamente um item novo separado no menu/grid do ADM (`AdminLandingPage.tsx`). A decisão final de onde a função vai morar é sempre do usuário — eu só levanto a sugestão quando fizer sentido pelo critério acima.

## Nomes oficiais dos sistemas

- **Gestão de Vendas** — este projeto (o painel web).
- **Gestão de Vendas Mobile** — a versão empacotada para celular (Capacitor/APK) deste mesmo projeto.
- **Monitoramento de Lojas** — sistema novo, ainda não iniciado (ver seção abaixo).

## PLANO B (MONITORAMENTO DE LOJAS) — Fase 1 iniciada neste projeto

Palavra-chave para retomar este assunto em qualquer sessão futura: **"PLANO B(MONITORAMENTO DE LOJAS)"**.

O usuário quer, no futuro, um sistema independente de supervisão interna (não é uma tela dentro do Gestão de Vendas, é outro projeto): monitorar as lojas cadastradas, supervisionar listas de vendas e produtos classificados de todas as lojas, acompanhar o fluxo de dados, gerenciar senhas/acessos, e receber notificações de bugs/falhas. A única escrita que esse sistema faria de volta seria a reclassificação em massa de produtos — mas sobre uma tabela de produtos nova e compartilhada entre lojas (não sobre o catálogo por-loja que já existe).

**Decisão já tomada com o usuário: Opção B** — projeto e banco de dados Supabase **totalmente separados** deste (Gestão de Vendas), com uma rotina de sincronização somente-leitura trazendo para lá o que for necessário (lojas, vendas, produtos classificados, erros). **Zero alteração de schema/RLS neste projeto** para viabilizar o Monitoramento de Lojas — a rejeitada foi a Opção A (objetos aditivos no mesmo projeto Supabase), justamente para não haver nenhum caminho de escrita nem risco de dano ao sistema principal.

Quando o usuário pedir para seguir com isso (usando a palavra-chave acima), o trabalho aqui é: fornecer tudo que o novo projeto vai precisar para se conectar a este sistema — sem modificar nada neste repositório/projeto além do estritamente necessário para expor os dados de forma segura e somente-leitura. Nesse momento, ler de novo esta seção e a análise completa feita na sessão que a originou (branch `claude/vendas-panel-react-supabase-gnpsym`) para relembrar o raciocínio.

**Modelo de propagação decidido (mesma sessão que registrou a Opção B acima):** os dois fluxos são de mão única e sempre puxados por quem recebe o dado (nunca empurrados por quem o possui), para que nenhum dos dois projetos precise segurar uma credencial de escrita no outro:
- **Gestão de Vendas → Monitoramento** (sincronização somente-leitura): o Monitoramento puxa periodicamente lojas, contagens de colaboradores (nunca senha — senha nunca é legível em lugar nenhum, nem aqui, o Supabase Auth só guarda hash), métricas de injeção de vendas (contagem/horário por lote, não a venda financeira em si), `client_error_reports` agregado entre lojas, e o catálogo (nome do produto + categoria, sem preço).
- **Monitoramento → Gestão de Vendas** (pull de correções, único fluxo de volta): uma função agendada (mesmo padrão de `pg_cron` já usado pelas notificações) dentro deste projeto busca correções pendentes de categoria de produto numa tabela compartilhada do lado do Monitoramento, e aplica cada uma localmente por loja reaproveitando a mesma rotina de reclassificação que o ADM já usa em Auditoria (`useReclassifyProdutos`) — corrige catálogo e retroage sobre vendas já importadas, sem lógica financeira nova.

Especificação completa (arquitetura, diagrama, exatamente o que cada lado precisa construir, fases sugeridas): **[artefato "Monitoramento de Lojas"](https://claude.ai/artifact/UQt41ZU1oPtSvSW4gaBu1V)**, produzido nesta sessão. Nada foi implementado ainda neste repositório — é só a especificação, para levar ao outro chat/projeto quando o usuário decidir começar.

**Gate de aprovação de novas lojas (implementado — migration `0077_store_approval_gate.sql`):** sistema privado, não público/gratuito — toda loja criada por auto-cadastro nasce com `stores.status = 'pending'` e fica **sem nenhum acesso** (RLS bloqueia toda tabela, via `current_store_id()` exigindo `status = 'active'`) até ser aprovada manualmente por mim. Lojas já existentes continuam `active` automaticamente. Quem cai numa loja pendente/rejeitada vê uma tela de bloqueio (`LockedStoreNotice`) em vez do painel.

Decisão explícita do usuário: **não construir nenhuma UI interina de aprovação neste projeto** — a aprovação só vai acontecer de dentro do Monitoramento de Lojas, quando ele existir. Ou seja, **todo cadastro novo a partir de agora fica travado sem nenhuma forma de liberar até o Monitoramento existir e a sincronização de aprovação estar funcionando** (nem um botão, nem uma tela — isso foi perguntado e confirmado explicitamente). Liberar uma loja específica antes disso só é possível manualmente via SQL direto no banco (`update stores set status = 'active' where id = ...`).

Quando o Monitoramento for implementado, a aprovação se encaixa no mesmo modelo de pull já descrito acima: uma fila de decisões pendentes (aprovar/rejeitar) do lado do Monitoramento, puxada por uma rotina agendada aqui dentro que aplica `status = 'active'`/`'rejected'` localmente — mesmo padrão da fila de correção de categoria de produto, terceiro tipo de fila no mesmo mecanismo.

Peças já identificadas neste projeto como reaproveitáveis para o Monitoramento de Lojas:
- `client_error_reports` (tabela) — já captura erros JS não tratados por loja (`src/lib/reportClientError.ts`); hoje só alimenta o sino de notificação do próprio ADM da loja. Para o Monitoramento de Lojas, precisaria ser agregado entre lojas (via a sincronização somente-leitura da Opção B).
- Edge Functions `grant-collaborator-login` e `reset-collaborator-login` — já isoladas, usam service role, chamáveis de fora sem tocar direto no banco. Podem ser reutilizadas como estão para o gerenciamento de senhas/acessos do Monitoramento de Lojas.
- Motor de classificação (`src/lib/business/classification.ts`, `classifyProductTier`) e o padrão de `useReclassifyProdutos` (`src/lib/mutations.ts`) — servem de referência/base de código para a reclassificação em massa sobre a nova tabela de produtos compartilhada entre lojas (que ainda não existe e seria criada do zero, sem relação com `catalog`/`products` por-loja). Importante: `useReclassifyProdutos` é um hook client-side, rodando sob a sessão de um admin e as policies RLS de uma única loja — não é chamável diretamente por um job cross-loja; o que se reaproveita é a lógica (upsert em `catalog` + retroagir `sales.grupo`), portada para uma rotina server-side que itera loja a loja.

### Refinamento do catálogo compartilhado: casamento de produto por "modelo", não por nome cru entre todas as lojas

Problema identificado nesta sessão: `catalog`/`sales` são isolados por `store_id` e o casamento de produto é por `normalize(nome)` (ou um `codigo` que também é local à loja, não um EAN/barcode universal) — duas lojas nomeiam o mesmo produto físico de formas diferentes, então uma "biblioteca global" única de produtos, classificada uma vez e propagada para todas as lojas indiscriminadamente, falharia silenciosamente na maioria das lojas (a correção não encontra nada para casar, sem erro visível).

Solução decidida: agrupar lojas por **modelo de identificação de produto** — lojas da mesma rede/franquia (ex.: Extrafarma e Pague Menos) usam o mesmo padrão de nomenclatura, então o casamento por nome é confiável *dentro* de um grupo, mesmo sem ser confiável *entre* grupos. Implementado nesta sessão (branch `claude/monitoramento-lojas-83lksc`):
- `stores.modelo_catalogo` (migration `0076_catalog_shared_model.sql`) — coluna nova, nullable, com `check` restringindo aos valores da lista fixa. Nulo = loja independente, fora de qualquer sincronização de catálogo.
- Lista fixa de modelos em `src/lib/business/catalogModels.ts` (`CATALOG_MODELS`) — hoje só `rede_extrafarma_pague_menos`. Adicionar um grupo novo é deploy (mudar esse arquivo **e** o `check` da migration juntos), nunca uma ação de admin.
- Campo "Modelo de identificação de produtos" em **Minha Loja** (`MinhaLojaPage.tsx`, card "Identidade da loja") — cada admin só escolhe a própria chave, nunca vê quais outras lojas compartilham o mesmo grupo. Grava em `stores` via `useUpdateStore`, sob a policy `stores_update_admin` que já existia — zero RLS nova.
- Edge Function `export-catalogo-monitoramento` — o único ponto de saída de catálogo para o Monitoramento: somente-leitura, devolve `{ modelo_catalogo, nome, categoria }` só das lojas com `modelo_catalogo` preenchido (sem preço, sem identificar a loja de origem). Protegida por um segredo de aplicação (header `x-monitoramento-secret` comparado ao secret `MONITORAMENTO_SYNC_SECRET`, mesmo raciocínio de autenticação em duas camadas já documentado em `send-pending-notifications/index.ts`) — não é uma credencial de banco, não aparece em RLS, só abre essa leitura agregada.

**Pendente, fora do escopo deste repositório:** configurar o secret `MONITORAMENTO_SYNC_SECRET` nas Edge Function secrets deste projeto Supabase (dashboard ou `supabase secrets set`) e compartilhar o mesmo valor com o Monitoramento quando esse projeto existir — isso é operação de infraestrutura, não código.

### Lista de pendências priorizada e progresso (sessão que continuou o trabalho acima)

O usuário pediu uma lista de pendências para o Monitoramento de Lojas ficar pronto, ordenada da mais baixa para a mais alta prioridade, com tudo que precisa da ajuda dele (config/infra) deixado para o final. Depois pediu para eu começar pelas mais baixas até a crítica da primeira parte (tudo que dá para eu fazer sozinho, sem depender do projeto Supabase do Monitoramento existir). Progresso:

1. ✅ **Decisão sobre auditoria/revisão em massa** — em vez de uma etapa de aprovação manual antes de aplicar (o que quebraria o modelo "aplica automaticamente" já combinado), a segurança vem de duas coisas: o casamento só acontece dentro do mesmo grupo de `modelo_catalogo`, e toda correção efetivamente aplicada fica registrada em `catalog_correction_log` (nova tabela, migration `0078_catalog_correction_pullback.sql`), visível para o próprio ADM da loja depois do fato.
2. ✅ **Expostos os outros 4 itens da sincronização somente-leitura** — `export-lojas-monitoramento`, `export-colaboradores-monitoramento` (contagens por setor + com/sem login, nunca senha), `export-vendas-monitoramento` (métricas de `sales_imports`: contagem/horário por lote, sem valor financeiro), `export-erros-monitoramento` (`client_error_reports` agregado, últimos 30 dias). Diferença importante: essas 4 exportam **todas** as lojas, sem filtro por `modelo_catalogo` — essa tag só serve para agrupar catálogo, não define quem o Monitoramento pode supervisionar. Só `export-catalogo-monitoramento` continua filtrado. Todas as 5 funções agora compartilham a checagem de secret via `supabase/functions/_shared/monitoramentoAuth.ts`.
3. ✅ **Contrato da fila de correções definido** — documentado no topo de `supabase/functions/apply-monitoramento-correcoes/index.ts` e aqui: quando o Monitoramento existir, ele precisa expor `GET {base}/correcoes-pendentes` (header `x-monitoramento-secret`) devolvendo `{ correcoes: [{ id, modelo_catalogo, produto, categoria }] }`, e aceitar `POST {base}/correcoes-processadas` com `{ ids: [...] }` para marcar como processadas (idempotente — reprocessar não faz mal).
4. ✅ **Fluxo de volta construído na Gestão de Vendas** (o item crítico) — `public.apply_catalog_correction` (migration `0078`, Postgres function `security definer`, só chamável por service role) faz o casamento por `public.normalize_text` (já existia desde `0034_archive_old_sales_cron.sql`, reaproveitada como está — equivalente SQL do `normalize()` de `src/lib/business/normalize.ts`) e aplica a mesma lógica de duas partes de `useReclassifyProdutos` (upsert em `catalog` + retroagir `sales.grupo`) em todas as lojas do grupo de uma vez. A Edge Function `apply-monitoramento-correcoes` orquestra (busca a fila, chama a function por correção, confirma o processamento) e é agendada a cada 6h via `pg_cron` (migration `0079_apply_monitoramento_correcoes_cron.sql`). **Seguro por design:** sem `MONITORAMENTO_BASE_URL`/`MONITORAMENTO_SYNC_SECRET` configurados (o caso agora), a função só retorna cedo sem fazer nada — pode ficar agendada e rodando antes do Monitoramento existir de verdade.

**Integrado com o gate de aprovação de lojas** (`0077_store_approval_gate.sql`, que chegou em `main` durante esta mesma sessão de trabalho, via rebase): `apply_catalog_correction` só aplica correção em lojas `status = 'active'`, `export-catalogo-monitoramento` só exporta catálogo de lojas `status = 'active'`, e `export-lojas-monitoramento` agora inclui `status` no payload — é o campo que o Monitoramento vai precisar para enxergar e um dia agir sobre a fila de aprovação de lojas pendentes (terceiro tipo de fila, mesmo padrão de pull da correção de categoria, já anotado na seção do gate acima).

**Pendente, fora do escopo deste repositório (config do usuário):** além do `MONITORAMENTO_SYNC_SECRET` já mencionado acima, agora também `MONITORAMENTO_BASE_URL` (a URL do Monitoramento, quando existir) precisa ser configurado nas Edge Function secrets deste projeto para o fluxo de volta (item 4) sair do modo no-op.

**Itens que continuam fora do alcance deste repositório** (precisam do projeto Supabase do Monitoramento existir para fazer sentido): schema lá (tabelas espelhadas, catálogo global, fila de correções), o job de sincronização que consome os 5 endpoints acima, o frontend do Monitoramento (painel, tela de reclassificação em massa, gestão de senha/acesso), e a implementação de `/correcoes-pendentes`/`/correcoes-processadas` conforme o contrato do item 3.

**Tentativa de criar o projeto Supabase do Monitoramento (bloqueada):** a organização (`KLEYTON-SILVA02's Org`, id `jctlvxhtxwozciuzezpd`) está no plano **Free**, que permite só 2 projetos ativos — já ocupados por `KLEYTON-SILVA02's Project` (`evpuqqjqbpoqxzaguinr`, este sistema em produção) e `caixinha-qqsum` (`ynjfbgihotnfbueubsfs`, projeto não relacionado a este). `create_project` para `monitoramento-de-lojas` (região `sa-east-1`) falhou com esse limite confirmado pela própria API do Supabase. O usuário optou por não pausar `caixinha-qqsum` nem fazer upgrade agora — decisão adiada. Para retomar: pausar `caixinha-qqsum`, fazer upgrade de plano, ou apagar um projeto não usado, e então tentar `create_project` de novo (nome/região sugeridos: `monitoramento-de-lojas` / `sa-east-1`, mesma região de `caixinha-qqsum`, mais perto do público das lojas).

**Gap encontrado e corrigido nesta sessão:** as migrations `0076_catalog_shared_model.sql`, `0078_catalog_correction_pullback.sql` e `0079_apply_monitoramento_correcoes_cron.sql`, e as 5 Edge Functions de export + `apply-monitoramento-correcoes`, estavam commitadas e mergeadas em `main`, mas nunca haviam sido de fato aplicadas/deployadas no projeto Supabase de produção (`list_migrations`/`list_edge_functions` não as reconheciam — `stores.modelo_catalogo` nem existia no banco real). Corrigido: as 3 migrations foram aplicadas e as 6 Edge Functions deployadas nesta sessão, então tudo que essas duas sessões anteriores já haviam decidido e escrito agora está de fato ativo em produção. Lição para sessões futuras: escrever a migration/Edge Function no repositório não é o mesmo que aplicá-la — sempre confirmar com `list_migrations`/`list_edge_functions` contra o projeto de produção antes de considerar uma peça do PLANO B "pronta".

### Biblioteca compartilhada por modelo_catalogo — consulta ativa antes do Monitoramento existir (`catalog_shared_library`, migration `0080`)

Diferente de `catalog_correction_log`/`apply_catalog_correction` (0078, que é o caminho de volta do *Monitoramento* e continua inerte enquanto esse projeto não existir), esta tabela nova não depende do Monitoramento — funciona hoje, 100% dentro deste projeto, resolvendo a pergunta do usuário "até o Monitoramento existir, dá pra consultar uma biblioteca compartilhada quando um produto não é identificado?".

Modelo: sempre iniciado pela própria loja, nunca empurrado por outra —
- **Escrita**: `useReclassifyProdutos` (`src/lib/mutations.ts`), sempre que a loja tem `modelo_catalogo` preenchido, também faz upsert em `catalog_shared_library` (chave `modelo_catalogo` + `nome_normalizado`) — contribuição automática de toda classificação feita, sem ação extra do ADM.
- **Leitura/sugestão**: `useCatalogSharedLibrary` (`src/lib/queries.ts`) alimenta a coluna "Sugestão do grupo" em Auditoria > Pendentes (`AuditoriaPage.tsx`) — quando outra loja do mesmo grupo já classificou aquele mesmo nome de produto, aparece um botão de aplicar; nunca é aplicado sozinho, sempre uma confirmação manual do ADM (mesmo requisito de segurança "de forma pacífica" já discutido nesta sessão para a proposta de Classificados).
- RLS (`catalog_shared_library_select`/`_insert_admin`/`_update_admin`) restringe tudo ao próprio grupo de `modelo_catalogo` da loja do usuário — uma loja nunca lê nem escreve a linha de outro grupo, e uma loja sem `modelo_catalogo` não participa (nem lê, nem escreve), igual ao resto do mecanismo de catálogo compartilhado.

### Auto-verificação diária de categorias por grupo (`run_catalog_group_scan`, migration `0081`)

Pedido do usuário: uma varredura automática, 1h depois do fechamento de cada loja, que confere se algum produto vendido no dia ficou com uma categoria diferente da que a Biblioteca Compartilhada do grupo já tem para aquele nome — sem depender do ADM abrir a tela para descobrir. Decisão explícita do usuário quando perguntado (auto-aplicar vs. só avisar vs. híbrido por confiança): **só avisar** — mantém a mesma regra de segurança de todo o mecanismo de biblioteca compartilhada ("nunca aplica sozinho").

- `public.run_catalog_group_scan()` — função `security definer`, agendada via `pg_cron` a cada 15 minutos (`select cron.schedule('catalog-group-scan', ...)`). Para cada loja `active` com `modelo_catalogo` preenchido que ainda não rodou hoje: calcula o horário de fechamento de hoje a partir de `store_settings.horario`/`feriados_datas` (mesma fonte do ClosingClock, `src/lib/business/horario.ts`) e só age quando já passou 1h do fechamento. Casa `sales.produto` de hoje (`normalize_text`, já usada por `apply_catalog_correction`) contra `catalog_shared_library` do mesmo grupo; quando `sales.grupo` diverge da sugestão do grupo (inclusive produto ainda sem `grupo`), insere uma notificação `audience = 'admin'` ("Sugestões do grupo pendentes") — o sino do ADM já renderiza título/corpo de forma genérica, sem precisar de UI nova. `store_settings.catalog_group_scan_last_date` faz o dedupe "só uma vez por dia" (mesmo padrão de `notification_schedules.last_sent_date`), mas só é gravado quando a loja estava de fato aberta hoje — um feriado cadastrado tarde não fica travado até o dia seguinte.
- O ADM sempre confirma manualmente em Auditoria > Pendentes ("Sugestão do grupo") — a notificação só avisa que há algo esperando, nunca reclassifica nada sozinha.
- Só o **nome do produto → categoria** é compartilhado/verificado por este mecanismo (e pela biblioteca em geral) — palavras-chave de marca, Marcas Exclusivas e Substâncias de Genéricos continuam cadastradas por loja, nunca propagadas entre lojas do grupo.

### Classificação de produtos — diagnóstico e Conferência (2026-11-30)

- Medido no banco real (143.977 vendas, 3 lojas): 43% das vendas (7.528 produtos) caem em Mercadoria Geral só por falta de regra (degrau 5); 135 produtos têm vendas em mais de uma categoria porque `sales.grupo` é gravado só na importação e nunca recalculado.
- O **"código" da planilha de vendas é o pré-código** (14 dígitos com zeros à esquerda), **não** código de barras (nenhum começa com 789). É um identificador de produto da rede: 5.358 códigos aparecem nas 2 lojas e 99,7% com o mesmo nome. Usar como chave de produto (já é o degrau 1 do motor e a chave da aba Conferência).
- Auditoria > **Conferência** (`categoryConflicts.ts`): lista produtos com vendas em 2+ categorias, agrupando pelo pré-código; só lê, corrigir é clique explícito via `useReclassifyProdutos`. Respeita o filtro De/Até/Colaborador.
- Decisão do usuário: **não usar projetos/ferramentas externas do GitHub**; melhorias são internas. **"Sensi"** (lista interna `HEURISTICS.MP`) casa por pedaço de texto e pega "SENSITIVE/SENSÍVEL" (Elmex, Mach3, Venus...). **Não mexer até o usuário confirmar** se existe produto de marca própria "Sensi" — aí o produto entra no catálogo/lista de classificados e a heurística pode passar a exigir palavra inteira (rodar `classification.equivalence.test.ts` e mostrar o que mudaria nas vendas antes de ligar).
- Próximas etapas combinadas (ainda não feitas): palavra inteira para termos curtos; sugestão por semelhança para os produtos sem regra (só sugere, nunca grava sozinha); migração `0115_backup_automatico` (rascunho no scratchpad, NÃO aplicada) como cópia de segurança antes de correções em massa.

### Reclassificados e sugestões por parecidos (2026-11-30)

- **Tabela `catalog_reclassifications`** (migration `0115`, JÁ aplicada em produção): histórico append-only de toda mudança de categoria feita pelo ADM (de → para, quando, origem). Gravada por `useReclassifyProdutos` só quando a categoria realmente muda (de = linha do catálogo, senão categoria mais comum nas vendas do produto); falha ao gravar o histórico nunca desfaz a reclassificação. Só ADM lê/escreve (RLS). Começa vazia — não há histórico anterior.
- **Produtos > Reclassificados** (`ReclassificadosTab`): histórico + "Parecidos com os já corrigidos" (marcar e aplicar; nada em lote sem marcar).
- **`similarProducts.ts`**: sugere categoria pelas palavras do nome. Regras: palavra em ≥3 produtos classificados, ≥90% na mesma categoria (reclassificados pesam 2), ≥30% dos produtos que têm a palavra já classificados (cobertura contra todos os vendidos), sem MP (Marca Exclusiva é regra própria) e sem questionar produto que já está no Catálogo. **Só sugere, nunca aplica sozinho.** Medido no banco real: ~405 produtos (1.454 vendas) com sugestão, quase todos MER→DERM, acerto estimado ~75-80% numa amostra conferida à mão (erros típicos: palavras genéricas como "cream"). Também aparece como coluna "Parecidos" em Auditoria > Pendentes.
- Ainda NÃO feito: aviso diário (sino do ADM) com as sugestões de parecidos — hoje só aparecem ao abrir as telas.
- A migração de backup (`0115_backup_automatico`) saiu do repositório (rascunho no scratchpad, não aplicada); se for aplicada, renumerar para `0116`.

### Ocultar telas pouco usadas (2026-11-30)

- **Regra do usuário (2026-11-30): ocultar = só o acesso pelo MENU LATERAL.** `hidden_categories` esconde a categoria só do `Sidebar` — os **botões de filtro da tela Início (`RankFilterBar`) ficam sempre todos visíveis** (antes escondiam junto, o que foi revertido). Ainda reagem a `hidden_categories`: colunas da tela Ranking, imagens "Todas as categorias" do Início, categorias de Conquistas e o deslize do celular — perguntar ao usuário antes de mexer.
- **ADM > Nomes das Categorias** é a tela única de visibilidade do menu: as 6 categorias fixas (`hidden_categories`), Biosintética/DSM e demais categorias ADM-criadas (`category_types.ativo`; `Sidebar` e `useCategorySwipeNav` respeitam `.ativo`) e as **outras telas do menu — Ranking, Dinâmicas, Conquistas, UVC, Tutoriais** (`store_settings.hidden_screens`, grupo `menu` em `hiddenScreens.ts`, só somem do menu, o endereço continua abrindo; `isMenuLinkHidden`).
- **Configurações > "🙈 Ocultar telas"** (`HiddenScreensCard`): só as telas da **área ADM** (grupo `adm`: Colaboradores, Produtos, Metas, Lista de Vendas, Vendas Arquivadas, Auditoria, Backup, Minha Loja, Ícones, Modelos de Card, Categorias, Nomes das Categorias). Estas somem dos cards do ADM e o **endereço volta para o Início** (`isScreenHidden`, `<Navigate>` em `AppShell`/`MobileAdminShell` antes de montar as rotas — telas `lazy`, nem código nem dados carregam). `store_settings.hidden_screens`, migration `0116` (já aplicada). Chave desconhecida é ignorada: tela nova entra só no código.
- **Nunca ocultáveis**: Início, ADM, Importar, Configurações, Suporte. Vale para a loja toda e só para o ADM (desktop e celular).
- Ocultar **Auditoria** também desliga a consulta pesada do selo de pendentes na tela ADM (`usePendingClassificationCount(enabled)`).
- Honestidade sobre memória: telas `lazy` que ninguém abre já não pesavam; o ganho real vem de a tela oculta não abrir por engano (várias carregam o histórico de vendas inteiro) e do selo da Auditoria. Não medido no navegador. Ideia ainda NÃO feita: soltar o histórico de vendas da memória mais cedo (`gcTime` de `['sales']`).

### Cópia de segurança automática do banco — DESLIGADA (2026-12-29)

- **Incidente 29/12/2026**: o disco de 2 GB do Supabase encheu (dados ~560 MB + ~1,2 GB de registro de gravação) e o banco ficou só em leitura; login do site e do APK falhou (erro 522 por horas). Causas: as 7 cópias diárias de `sales` (~34 MB cada, `backup_diario.sales_d1..d7`) + a rotina `archive-old-sales-daily` (job 2), que **falhou 51 dias seguidos (desde 21/10) com "server restarted"**: ao apagar vendas, o gatilho `sales_category_totals_daily_sync` roda **por linha** e refaz o subtotal do dia/colaborador lendo as vendas restantes — apagar ~145 mil de uma vez = trabalho gigante + muito registro de gravação.
- **Estado atual (decidido com o usuário)**: jobs 2 (`archive-old-sales-daily`) e 44 (`backup-diario`) estão **desativados** (`active=false`, definições mantidas); as cópias `backup_diario.sales_d*`, `backup_mensal.sales_*` e `cron.job_run_details` foram esvaziadas (TRUNCATE). **O usuário não quer backups internos — não reativar.** `public.executar_backup_diario()`/`backup_manual()` e as cópias de `products`/`catalog` continuam no banco, sem uso. Tela ADM > Backup só oferece "Exportar backup" (arquivo).
- **Regra para apagar muitas vendas**: nunca com o gatilho por linha ligado e em bloco único. Usar `set local session_replication_role = 'replica'` (testado: 1.167 linhas em 0,4 s, subtotais intactos) e apagar os subtotais antigos à parte, em lotes por dia.
- Backup do Supabase (`auth`/Storage) segue só no backup diário da própria plataforma.

### DSM por imagem — só matrícula 7 (2026-12-27)

- Pedido do usuário: a leitura de imagem do DSM lê **somente Matrícula (sempre começa com 7), Nome do funcionário e Número de Clientes**; as demais colunas (Loja, Data, Nº de Vendas, Valor, %) são ignoradas e **linhas cuja matrícula não começa com 7 são descartadas** — inclusive a linha "NÃO IDENTIFICADO" (sem matrícula). Regra única em `DSM_MATRICULA_PREFIXO`/`isMatriculaDsmValida` (`dsmImageParse.ts`), usada na leitura por texto, na leitura por nome (colaborador cadastrado sem matrícula 7, como o Visitante, não entra) e na leitura por coluna (`dsmImageColumns.ts`). Hoje as 27 matrículas reais das 2 lojas começam com 7; se uma rede nova usar outro prefixo, mudar a constante.
- A âncora por posição continua só no cabeçalho "Número de Clientes" (os bounding boxes do OCR); Matrícula e Nome são achados pelo padrão `<matrícula>-<NOME>` da linha e, se a matrícula falhar, pelo nome cadastrado. Não foi testado com imagem real nesta sessão (só testes automáticos).

### Padrões do sistema vindos da loja 7152 (2026-12-30)

- **Fundo do pódio Premium + posições** (`SYSTEM_PODIUM_BG_URL`/`SYSTEM_PODIUM_SPOTS` em `lib/systemDefaults.ts`) valem para toda loja sem imagem própria; "Restaurar padrão" em Configurações > Aparência do Ranking volta para eles. `DEFAULT_PODIUM_SPOTS` agora é o do sistema (o `podium-premium-bg.webp` antigo ficou no repositório, sem uso).
- **3 modelos de card do sistema** (`SYSTEM_CARD_TEMPLATES`: Natal, Black Friday, Dourado) aparecem em Modelos de Card de todas as lojas, só leitura; "Usar este modelo" grava uma cópia na loja (aí dá para definir como padrão/editar/excluir). Não são linhas do banco — nenhuma mudança de RLS/migration.
- As imagens (fundo, 3 fundos de card, logo, 3 máscaras de foto) foram **copiadas para `photos/sistema/` no Storage** — pasta neutra, independente da 7152. Não apagar. Para mudar um padrão: subir outro arquivo nessa pasta (ou novo nome) e ajustar `systemDefaults.ts`.
- A cópia foi feita por uma Edge Function temporária (`tmp-copiar-padroes-7152`), já trocada por uma versão vazia que devolve 410; pode ser excluída no painel do Supabase.

- **Reclassificação em massa grava as vendas um lote por vez** (`runLimited(lotesVendas, 1, …)` em `reclassifyProdutosRun`): o gatilho `sales_category_totals_daily_sync` refaz o subtotal por linha, e lotes paralelos davam "deadlock detected" (500) em Auditoria > Aplicar aos selecionados (2026-12-30). Nunca voltar a paralelizar escritas em `sales`.
