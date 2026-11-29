# KYOTA — CONTRATO DEFINITIVO DE IMPLEMENTAÇÃO DA GINCANA

**Versão:** 4.0 consolidada • **Idioma:** português brasileiro • **Destinatário:** Codex trabalhando no repositório real do Kyota  
**Produto:** sistema de gincanas multi-edição, com implementação inicial configurável para **Myroth — A Guerra dos Clãs (15–21/11/2026)**.  
**IMPORTANTE:** este documento é um contrato de implementação, não uma afirmação de que as funcionalidades já existem.

---

## 0. Instrução inicial para o Codex — LEIA ANTES DE CODIFICAR

Você é um engenheiro sênior de JavaScript/Node.js e discord.js. **Sua missão é implementar código funcional, integrado e testado no Kyota**, preservando contratos legados. Não produza apenas sugestões, desenhos, planos ou pseudocódigo. Trabalhe no repositório de verdade, inspecione-o antes de alterar qualquer coisa, execute testes e reporte resultados demonstráveis. Se o repositório não estiver acessível, informe isso e não declare implementação.

1. Salve este texto integral em `docs/gincana/CONTRATO.md` **sem apagar documentos existentes**. Se houver `AGENTS.md`, adicione somente uma referência curta a este contrato, sem sobrescrever outras instruções. Se o usuário já o tiver salvo no repositório, não crie cópias redundantes.
2. **Trabalhe uma fase por rodada** (seção 22). Na primeira execução, faça **somente a Fase A** (inspeção e proteção do legado), salvo se o proprietário solicitar explicitamente outra fase. Nas rodadas posteriores, execute apenas a fase explicitamente pedida e seus pré-requisitos indispensáveis. Termine testando e relatando; não tente implementar tudo em uma resposta gigante.
3. Mantenha `docs/gincana/PROGRESS.md` (feito/parcial/pendente, fase, decisões, arquivos tocados, testes, erros e próximo passo), `docs/gincana/REQUISITOS.md` (cada requisito deste contrato → status → código → teste) e `docs/gincana/DECISOES.md` (trade-offs e divergências). Atualize-os em toda fase, permitindo retomada depois de perder contexto.
4. Nunca diga “implementado”, “funcionando” ou “testado” para algo que não tenha sido realmente modificado, executado e verificado. Diferencie teste automatizado de teste manual feito no Discord. **Não invente resultados**.
5. Se um detalhe do contrato divergir do repositório real, faça teste de caracterização antes de mudar comportamento. Para dados e permissões, prevalece a alternativa que **não destrói dados nem amplia privilégios**; documente a decisão. Pergunte somente se a dúvida pode provocar perda irreversível ou quebra efetiva de contrato legado.
6. Não altere sistemas alheios à gincana, exceto integração comprovadamente necessária, pequena e documentada. Não crie slash commands.
7. Verifique `git status` e alterações não commitadas; não sobrescreva o trabalho do proprietário. Use branch dedicada (`feature/gincana-4`) quando for seguro e compatível com a situação real; commits pequenos e descritivos por fase. Sem `push`, `merge`, `reset --hard`, `force-push` ou edição de arquivos secretos sem pedido.
8. Não adicionar dependências gratuitamente. Quando uma dependência adicional for indispensável, documente motivo, versão e implicações antes de adotá-la; não instale serviços externos sem autorização.

## 1. Fontes, precedência e conflitos resolvidos

Este contrato consolida os **três materiais enviados pelo proprietário**: (a) “Kyota Gincana 3.0 — Prompt Mestre para Codex (v3.1 revisada)”, contendo invariantes, segurança e infraestrutura; (b) “KYOTA — Implementação do Painel de Gerenciamento de Equipes”, contendo cargos, canais, membros e liderança; (c) “GINCANA MYROTH — A GUERRA DOS CLÃS”, contendo a programação real, clãs, regras e missões. Também preserva a especificação de funcionalidades de gincana já discutida anteriormente (inscrições, minijogos, presença, anúncios, conquistas e estatísticas).

**Hierarquia em caso de conflito:** contratos históricos verificáveis do código + invariantes da seção 3 > regras explícitas de autorização/privacidade/integridade > configuração específica da edição Myroth > padrões configuráveis > exemplos ilustrativos. Não apagar requisitos para resolver conflitos; implementar uma política explícita onde necessário.

### Decisões fechadas — não reinterpretar silenciosamente

| Assunto | Decisão exigida |
|---|---|
| Prefixo | Oficial: **`ky.`**. Usar `ky.gincana`, `ky.config gincana`, `ky.ajuda`, `ky.ping`. Não criar comandos `/`. Investigar no código antes de decidir se o antigo `zero.` ainda é aceito; não criar dois parsers. |
| Permissões | Só `OWNER_ID`/dono do bot e dono do servidor **alteram configurações**. Administradores operacionais podem gerenciar gincana em qualquer canal, mas **não** ganham acesso de escrita à configuração. `Administrator` do Discord, sozinho, não é bypass. |
| Líderes | Líder/vice não são staff. Podem consultar e, se política habilitada, **enviar entregas, designar representantes e solicitar substituição à staff** para o próprio clã. Nunca atribuir poderes de editar pontos, excluir equipes, conceder cargos, expulsar membros ou alterar configuração. |
| Pontos históricos | `ky.gincana pontos add <equipe> 10` aplica +10 a **cada integrante**, não +10 ao time. Criar mecanismo adicional de **bônus fixo da equipe**, usado por missões. Saldos individuais acompanham usuário que sai/troca de equipe. |
| Ranking legado | Durante a edição, classificar por total decrescente; empate por **número fixo da equipe crescente**. Não reutilizar número fixo. |
| Desempate campeão Myroth | Em **finalização oficial da edição Myroth**, se houver empate em pontos, aplicar: melhor colocação no desafio final → mais vitórias em fases → melhor desempenho na competição em call → quiz extra decidido pela staff. Não mudar o comparador histórico do ranking; apresentar critério de campeão separadamente, auditar e mostrar o resultado final. |
| Caça ao tesouro | A tabela-resumo da proposta diverge da descrição detalhada. A **regra operacional** é: **3 enigmas × 10 pontos por clã = até 30**, sem premiação 30/25/20/15 por posição. A ordem de conclusão apenas dá destaque. Registrar isso na documentação da edição. |
| Calendário | 15/11/2026 = abertura; 16–21/11/2026 = **seis dias competitivos**. Datas são da edição Myroth, **não** padrões globais. Não iniciar tarefas retroativas nem publicar eventos antigos automaticamente na importação. |
| Ranking ao vivo | “Tempo real” = atualizar **quase em tempo real**, após commits, por fila e debounce; não prometer latência instantânea da API. Editar mensagem fixa e preservar estado/retry em falhas. |
| Cargos e canais | **Provisionamento automático é obrigatório** ao criar equipe, com atribuição/revogação de cargos e acesso aos canais durante entrada/saída/transferência. Operações Discord não são transações JSON: usar estado recuperável, outbox e reconciliação. |
| Bots e presença | Não presumir que o bot consegue detectar contas alternativas, atenção humana ou efetiva presença mental. Falhas/incertezas são revisadas por staff, sem banimento automático. |
| Segurança dos canais | Negar `ViewChannel` a `@everyone`, permitir ao cargo do clã e à staff necessária; isso **não** oculta o canal de membros com permissão global `Administrator` (comportamento do Discord). |

## 2. Ambiente e diagnóstico obrigatório

- Repositório informado: `C:\Users\tioja\OneDrive\Desktop\Kyota` — descubra onde o repositório está montado no seu ambiente; não presuma que o caminho Windows seja acessível no terminal atual.
- Stack informada: **JavaScript ESM, Node.js 22+, discord.js 14.28.1**; confira versões reais em `package.json`, lockfile e instalação. Prefixo **`ky.`**.
- Localize as implementações reais (nomes históricos, não caminhos garantidos): `src/index.js`, `src/prefixCommands.js`, `src/commands/utilitys/config.js`, `gincana.js`, `ajuda.js`, `src/services/jsonStore.js`, `guildConfig.js`, `gincanaStore.js`, `gincanaService.js`, `panels.js`, `chatPrompt.js`, `data/config.json`, `data/gincanas.json`, `tests/gincana.test.js`, `scripts/check.js`.
- Inspecione fluxo completo: prefix router → ACL/canal → comando → serviço → store → domínio → painel/interação → integrações Discord; catálogo de eventos, intents, jobs, erros e testes. Leia API/typings da versão **instalada** do discord.js para CV2, flags, modais, selects, limites e permissões; não suponha compatibilidade com versão mais recente.
- Preserve os **testes atuais** (havia relato histórico de 14; confirme no repositório, não assuma essa quantidade). Registre saída inicial de `npm test`, `npm run check`/equivalentes e sintaxe. Antes de refatorar, acrescente testes de caracterização do comportamento real dos pontos, desempate, parser, config, ACL, ajuda, CV2 e migração.
- **Intents:** `Guilds` e eventos usuais; leitura de prefixo requer `GuildMessages` e `MessageContent` no contexto aplicável; rastreamento de entrada/saída requer `GuildMembers`; voz requer `GuildVoiceStates`. Confira quais são privilegiados e as configurações do Developer Portal. Se algum faltar, mantenha o bot inicializável, sinalize modo degradado no diagnóstico e não diga que a automação está ativa.
- **Permissões do bot:** `ManageRoles` com cargo do bot acima dos cargos gerenciados; `ManageChannels`, `ViewChannel`, `SendMessages`, `ReadMessageHistory`, `EmbedLinks` onde necessário, edição de mensagem própria, e `ManageMessages`/`PinMessages` somente se a função correspondente precisar. Não atribuir `Administrator` ao bot como atalho.
- Pasta OneDrive sincronizada: use `node:path`; JSON exige escrita atômica, serialização e retry limitado para `EPERM`, `EBUSY`, `EACCES` com backoff. Recomende mover `data/` e backups para local não sincronizado para prevenir cópias em conflito.

## 3. Invariantes inegociáveis

**I-01 Acesso à configuração.** `ky.config` e `ky.config gincana` só são mutáveis pelo `OWNER_ID` do bot ou dono do servidor. Um admin configurado pode consultar em somente leitura se `adminsVeemConfig=true` (padrão), mas não alterar. `Administrator` do Discord não autoriza a mudança. A configuração de capacidades de líder/vice também é exclusividade de dono.

**I-02 Administração da gincana.** Administradores operacionais: `OWNER_ID`, dono do servidor, ID de usuário administrador configurado e membros do cargo administrador configurado. Operam em qualquer canal, conforme âmbito da gincana. Não herdar privilégios de bots ou de outros módulos.

**I-03 Liderança restrita.** Por padrão, líder/vice têm poderes apenas de consulta; capacidades extras explícitas e limitadas à própria equipe. Lista imutável de ações nunca delegáveis: modificar pontos, criar/excluir equipe, adicionar/remover/transferir membros diretamente, manipular cargo/canal, alterar configuração ou privilégios, finalizar evento. Solicitações à staff não realizam a operação sozinhas.

**I-04 Integridade do legado.** Preservar IDs, números fixos, eventos, participantes, líderes, pontos, saldos negativos e registros existentes. Máximo **25 equipes/evento**, **50 membros/equipe**, **60 caracteres/nome**, saldo individual inteiro entre **−1.000.000.000.000 e +1.000.000.000.000**. Limite configurado de membros nunca excede 50. Não reutilizar números de equipes removidas.

**I-05 Semântica de pontos.** `pontos add/remover` em equipe distribui por membro; `pontos bonus/bonusremover` altera bônus fixo do clã. `totalEquipe = sum(pontosIndividuaisDosMembrosAtuais) + bonusEquipe`. Pontos individuais pertencem ao usuário dentro do evento e persistem ao sair/transferir. Não computar pontos de ex-integrante no total da equipe anterior. Bônus do time não viaja com o usuário.

**I-06 Integridade aritmética.** Valores inteiros e seguros (`Number.isSafeInteger`); bônus fixo também dentro de ±1 trilhão; validar resultado individual e total antes de qualquer mutação. Operação de múltiplos integrantes é tudo-ou-nada.

**I-07 Desempate determinístico.** Equipes por total ↓ e número fixo ↑. Individuais por pontos ↓ e snowflake string com comparação numérica segura por `BigInt` ou comparação por comprimento e ordem lexicográfica; **nunca** converter snowflake Discord para `Number`.

**I-08 Layout.** Identidade do Kyota `#e85d98`; CV2 compacto, divisória somente entre informações e ações, rodapé textual `Comando executado por: username`, sem mini-avatar, responsivo para celular. Emojis funcionais e labels claros.

**I-09 Interações seguras.** Todo clique/select/modal revalida autor, guild, canal (ou pai de thread), evento, estado e capacidades. Custom IDs são curtos e versionados; não são autoridade. Sessões com TTL e recuperação segura após reinício; não executar confirmação expirada.

**I-10 Público e privado.** Prefix command envia mensagem **pública**, não efêmera. Conteúdo sensível (respostas secretas, justificativas detalhadas, protocolos, denúncias, presença individual, progresso de outros clãs) somente em interação efêmera ou canal privado autorizados. Painel público pode ter controles, mas clicar abre **visão privada por autor** em vez de compartilhar a navegação.

**I-11 Isolamento.** Dados por `guildId` e `eventId`; não permitir vazamento entre servidores ou edições. IDs Discord sempre strings. IDs internos imutáveis e nunca reutilizados.

**I-12 Independência.** `ky.ajuda`, `ky.ping` e outros módulos continuam funcionando, mesmo se a gincana estiver desativada; whitelist específica da gincana não restringe o bot globalmente.

**I-13 Sem menções indesejadas.** `allowedMentions: { parse: [] }` por padrão, sanitização de texto livre/Markdown/links/menções conforme contexto, limites de tamanho, sem `@everyone`/`@here` automáticos. Evitar logs de dados sensíveis.

**I-14 Sem promessas irreais.** Discord pode ter 429, indisponibilidade e limites de componentes. Automação deve ser recuperável e reportar pendências; não garantir “tempo real instantâneo”, detecção infalível de fraude ou captura confiável do período em que o bot esteve offline.

## 4. Arquitetura e responsabilidade por módulo

Prefira evoluir o que já existe em vez de mover arquivos sem necessidade. Estrutura-alvo **sugestiva**, não imposição de caminhos:

```text
src/modules/gincana/
  access.js                 # ACL, admins, canais autorizados, can()
  config.js                 # configuração da gincana por guild
  commands.js               # dispatcher do parser ky.gincana
  interactionRouter.js      # botões, selects, modais, sessões
  eventService.js           # edições, estados, snapshots
  teamService.js            # equipes/membros/transferência
  provisioningService.js    # cargos/canais/overwrites/reconciliação
  registrationService.js    # inscrições, fila, sorteio
  leadershipService.js      # líder/vice/representantes/solicitações
  capabilities.js           # capacidades delegáveis (allowlist)
  pointsService.js          # saldos, bônus, limites, estorno
  auditService.js           # ledger append-only e auditoria
  rankingService.js         # cálculos puros, desempates, páginas
  scoreboardService.js      # mensagem fixa, debounce, outbox
  missionService.js         # missões, fases, estados, regras
  submissionService.js      # protocolos, validação, avaliações
  missionTemplates.js       # voz, criatividade, investigação etc.
  voiceAttendanceService.js # presença com 5 elegíveis/20 min
  minigameService.js        # minijogos e pontuação
  schedulerService.js       # jobs persistentes e lembretes
  announcementsService.js   # avisos / publicações
  statisticsService.js      # métricas verdadeiras
  achievementsService.js    # conquistas e Hall da Fama
  historyService.js         # edições e snapshots
  antifraudService.js       # flags para revisão humana
  ui.js                     # builders CV2/embeds/sanitização
  messages.js               # textos pt-BR e erros
  views/                    # config/admin/leader/member/team/... etc.
```

Reutilizar `src/services/jsonStore.js`, `guildConfig.js`, `gincanaStore.js`, `gincanaService.js`, `panels.js` e outras APIs existentes ou criar adaptadores. Separar regras puras (cálculo, ranking, capacidade, FSM, sorteio, ACL) de I/O Discord/JSON. Injetar relógio/aleatoriedade quando for necessário testar determinísticamente. Evitar módulos gigantes e dependências circulares.

### 4.1 Persistência e transações

- **JSON instância única**, atrás de interface de repositório. Não migrar para SQLite, PostgreSQL ou serviço externo sem autorização. Planejar interface substituível no futuro.
- `store.transaction(guildId, fn)`: serializar por servidor (mutex/fila com timeout), clonar estado, aplicar mutação, verificar invariantes, gravar via arquivo temporário no mesmo volume + flush/rename seguro, atualizar cache após sucesso e só depois emitir eventos de domínio. Leitura recebe snapshot coerente. Não alegar atomicidade distribuída se o store atual usar um só arquivo comum a vários servidores: serializar no nível do arquivo também.
- **Lock de instância** (PID/heartbeat com checagem de lock obsoleto); segunda instância não escreve nos mesmos JSON. Documentar limitações de lock em OneDrive e sistemas de arquivos remotos.
- **`schemaVersion` e migrações idempotentes**, com `--dry-run`, backup prévio de `data/config.json`/`data/gincanas.json`, script de restauração e teste de migração dupla. Backups ficam fora de Git. Retenção: manter a **união** dos últimos 20 e os de menos de 14 dias; não eliminar cópia necessária à restauração.
- **Estado externo nunca é atomicamente transacionado com JSON**. Persistir ações pendentes na **outbox**, com IDs/chaves idempotentes; processá-las após commit e reconciliar Discord ↔ JSON em caso de falha ou reinício. Estados explícitos de provisionamento: `pending`, `creating_role`, `creating_channel`, `syncing_members`, `ready`, `error`/`repair_required`, com último erro e retry seguro.
- Cada mutação tem `operationId` determinístico: prefixo `msg:<discordMessageId>`, interação `int:<interactionId>`, tarefa `job:<jobId>`; duplicação retorna resultado anterior, não reaplica pontos nem repete ação. Efeitos externos têm chave idempotente própria por tipo/entidade/versão.
- Versão monotônica por guild/evento. Mensagem de ranking usa `renderedVersion` para não permitir que um render antigo sobrescreva um novo. Em boot, reconciliar versões pendentes.
- **Ledger append-only**, no mesmo documento transacional dos saldos. Lançamento com `transactionId`, `operationId`, autor, alvo, guild/evento, tipo, motivo, origem, antes/depois, timestamp UTC. Para saldo pré-migração: `legacyBaseline` e mensagem “saldo legado sem histórico disponível”. Não inventar lançamentos históricos. Estornos são lançamentos compensatórios, nunca apagar transação anterior.
- Arquivar ledger e snapshots de edições concluídas de modo íntegro; rotação apenas com verificação, caminho sugerido `data/gincana-arquivo/<guildId>/<eventId>.json`. Alertar quando arquivo ativo passar de ~5 MB. Não declarar arquivo imutável se permitir edição não controlada no SO; tratar imutabilidade como contrato de aplicação.
- Scripts `scripts/gincana-verify.js` e `scripts/gincana-restore.js`/equivalentes, verificação de IDs fixos não repetidos, limite de uma equipe por pessoa, integridade do ledger, limites numéricos, refs órfãs, canal/cargo/ranking associados e falhas de outbox.

### 4.2 Segurança, observabilidade e privacidade

- Logger estruturado com redação de credenciais; auditoria administrativa em canal configurado por embed separado, sucinto, sem informações secretas.
- Armazenar mínimo necessário (IDs Discord string, nome de exibição em contextos pertinentes, data/hora e eventos); não registrar mensagens privadas completas fora de entregas com finalidade clara. CSV protegido e acessível só a quem tem direito.
- Configuração de retenção e anonimização de ex-participante sem falsificar o total da competição.
- **Diagnóstico** deve conferir intents, permissões e hierarquia, capacidade de cargos/canais/categorias/overwrites, falhas de provisionamento, outbox, agendamentos, última atualização do placar, backup e consistência de dados. Verificar limites reais da API e não assumir valores históricos como eternos.
- Se dependência externa/Discord estiver fora, a operação deve falhar claramente ou ficar pendente; nunca afirmar sucesso total sem confirmar efeito requisitado.

## 5. Configuração por servidor e canais autorizados

Comando: `ky.config gincana` — alteração **somente por dono**. Painel Components V2 por seções, com estado, administradores, canais de comandos, canais de publicação, canais/categorias das equipes, inscrição, missões, ranking, pontuação, liderança, fuso, calendário, notificações, segurança, manutenção, sincronização e diagnóstico. Administradores operacionais podem ver somente leitura conforme `adminsVeemConfig`.

### 5.1 Whitelist multicanal

Persistir por guild: `commandChannels: { mode: 'all'|'selected', ids: string[] }`. Sem configuração antiga → `all`/`[]`; mudar para `all` não apaga lista selecionada. Se `selected`/`[]`, membros e líderes **não** podem executar comandos (exigir confirmação para ativar modo vazio). Múltiplos canais acumulam; selecionar dois e depois mais dois adiciona quatro. UI: `➕ Adicionar`, `➖ Remover`, `🌐 Liberar todos`, `🔒 Restringir`, `↩️ Voltar`; `ChannelSelectMenuBuilder` com tipo validado e fallback por ID. Remover canal já excluído também deve funcionar. Nunca duplicar IDs.

**Autorização centralizada:** admin operacional → permitido em qualquer canal; não-admin → permitido se modo all, ou se canal atual/parent de thread está na lista. Validar de novo em **comandos, botões, selects e modais**, inclusive quando lista é editada depois de painel aberto. Não vale esconder botão sem autorização no servidor. `ky.config`, `ky.ajuda`, `ky.ping` continuam independentes. Prefixo fora da whitelist: aviso curto sem mencionar pessoas; interação: recusa privada. Aplicar a threads/posts por herança do canal pai.

### 5.2 Outras preferências

- `adminUserIds`, `adminRoleIds` (ou campos legados equivalentes; preservar ambos simultaneamente), `adminsVeemConfig`.
- `publicationChannels`: anúncios, missões, ranking, inscrições, entregas/painel de entrega, logs, Hall da Fama; separação explícita dos canais de comando.
- `teamProvisioning`: `enabled: true` por padrão na nova funcionalidade, `categoryId`, padrão de nome/cor/cargo/canal, permissão da staff, política de exclusão e de recursos antigos, voz opcional **desativada**.
- `leaderCapabilities`/`viceCapabilities`: consulta por padrão, entregas/representantes/solicitações apenas quando habilitado; allowlist restrita.
- `maxMembersPerTeam` ≤50, `registrationLimit`, lista de espera, inscrições individuais por padrão, inscrição de grupo opcional via aprovação da staff.
- `timeZone` IANA: padrão `America/Sao_Paulo`; horários salvos em UTC; formatos/erros de fuso válidos e horários inexistentes/ambíguos rejeitados ou desambiguados explicitamente.
- `rankingDebounceMs`: padrão 2000 (aceitar 1000–3000), anúncio de virada com cooldown padrão 10 min, canais e política de congelamento.
- `roleSync`: automática em operações do bot; divergências manuais detectadas posteriormente → **somente alerta por padrão**, com `reparar` explícito, não reatribuir silenciosamente cargos removidos manualmente.
- `missionDefaults`: templates, prazos, pontuação fixa, aprovação, missões paralelas, tentativas; minijogos desabilitados até habilitação explícita.
- `voiceAttendance`: só quando habilitada, canais elegíveis, privacidade, tempo e participantes mínimos por missão.
- `maintenance`, avisos e modelos, cooldowns, permissão de reabertura, retenção e exportação, modo de placar congelado.
- Desativar a gincana **não apaga** eventos, equipes, cargos, canais ou pontos.

## 6. Ciclo dos eventos e edições

Gerenciar **múltiplas edições históricas** por servidor; somente um `currentEventId` selecionado. Estado `preparacao → em_andamento → pausado → em_andamento → finalizado → arquivado`. Transições controladas e auditadas, com confirmação e política de reabertura somente por dono e justificativa. Preparação permite configurar equipes e inscrições; pontuação competitiva ocorre em andamento; pausado bloqueia premiações/entregas/pontos e suspende jobs relevantes; finalizado/arquivado é leitura, exceto reabertura explícita segura.

**Compatibilidade:** migrar evento legado para `em_andamento` se isso preserva comportamento real. Se a criação automática da primeira equipe historicamente permitia pontos imediatos, caracterizar com teste e manter esse caminho auditado sem disparar missões nem calendário. Ao finalizar, salvar **snapshot da classificação, resultados por fase, participantes, líderes, bônus, campeão, critérios de desempate e premiações** com data/hora; histórico imutável por contrato de aplicação e reabertura gera nova revisão/auditoria, não sobrescrita invisível.

Comandos (defina gramática segura e compatível):

```text
ky.gincana evento listar
ky.gincana evento criar "Nome do evento"
ky.gincana evento selecionar <id>
ky.gincana evento editar <id>
ky.gincana evento iniciar
ky.gincana evento pausar
ky.gincana evento retomar
ky.gincana evento finalizar
ky.gincana evento arquivar
ky.gincana evento historico
ky.gincana evento reabrir <id>       # somente dono, confirmação e auditoria
```

Evento novo não ganha automaticamente datas/pontos da Myroth; essas definições só entram num **modelo/seed opcional da edição Myroth** após confirmação administrativa.

## 7. Equipes — criação AUTOMÁTICA de cargo e canal (obrigatório)

### 7.1 Criar equipe

Pela staff via `ky.gincana criar <nome>`, subcomando equivalente ou botão/modal. Validar evento selecionado, permissão operacional, máximo de 25, nome até 60, nomes em branco/duplicados, Unicode seguro, número fixo exclusivo e política de nome. O fluxo deve:

1. Reservar identificador interno e número fixo não reutilizável (distinguir do ranking); guardar intenção/provisionamento `pending` com `operationId` para recuperação.
2. Criar **exatamente um cargo gerenciado pelo Kyota para essa equipe**. Ex.: `🔴 Rubro`, com cor configurada; evitar colisões entre edições sem vincular por nome. Verificar hierarquia do cargo do bot.
3. Criar **exatamente um canal de texto privado** sob a categoria configurada, por exemplo `base-rubro` (validar/normalizar nome e Unicode conforme API), com tópico opcional e permission overwrites.
4. Sobrescrever permissões: `@everyone` nega `ViewChannel`; cargo da equipe permite `ViewChannel`, `ReadMessageHistory`, `SendMessages`, `AddReactions`, `AttachFiles` e permissões necessárias para usar recursos permitidos; cargos de staff **explicitamente configurados** recebem visão/moderação adequada. Não conceder `Administrator` a integrantes/líderes. Atenção a `Administrator` global e permissão gerenciada por categoria.
5. Persistir IDs reais do cargo e canal (`roleId`, `textChannelId`), `provisionStatus`, histórico e evento; **não** depender de nomes para identificar recursos.
6. Atualizar painel, lista, estatísticas e placar via evento de domínio pós-commit.
7. Só mostrar “equipe criada e canal pronto” quando cargo, canal e permissões estiverem confirmados. Se parcialmente criado, mostrar estado **pendente/erro recuperável** e instruir `sincronizar/reparar`.

**Falha intermediária:** Discord não é banco transacional. Manter intenção e outbox; reconsultar recursos registrados antes de repetir; executar compensação segura apenas se a propriedade do recurso for comprovada e não houver dados/uso relevante. Nunca apagar um canal que já tenha mensagens somente para “voltar atrás” sem aprovação. Repetição de clique/comando não duplica cargo/canal.

### 7.2 Membros: adicionar, remover, transferir e sair

- **Adicionar:** membro do servidor, não bot por padrão, não participa de outra equipe do evento, capacidade disponível; registrar vínculo com outbox; atribuir cargo; conferir que canal aceita visualizar/ler/enviar; reconciliar se ocorrer falha parcial; atualizar equipe/pontos/placar e auditoria. Confirmar claramente se acesso está ativo ou pendente.
- **Remover/sair:** revogar cargo antigo, limpar overwrites individuais geridos pelo bot, revogar acesso, registrar saída; preservar saldo pessoal no evento; recalcular a classificação do clã. Impedir saída repetida e exigir confirmação para o próprio usuário.
- **Transferir:** verificar destino e capacidade, preservar saldo pessoal e vínculos históricos; retirar cargo antigo e acessos, adicionar cargo novo e garantir acesso ao novo canal; bônus fica no time de origem. Não permitir que membro mantenha dois cargos gerenciados do mesmo evento depois da operação concluída. Em falha, usar estado `transfer_pending` com reconciliação e não expor canal novo antes de revogar canal antigo quando a política exigir exclusividade.
- **Membro saiu do servidor:** verificar com evento adequado (intent disponível); registrar estado e revogar/reconciliar quando possível; não apagar histórico nem pontos. Se voltar, não reatribuir acesso automaticamente sem política/consentimento explícito.
- **Mudanças manuais no Discord:** detectar e **alertar** sobre divergências por padrão (não reverter decisão manual silenciosamente). `sincronizar` faz leitura/relatório, `reparar` exige confirmação, e opção automática só para operações originadas pelo Kyota.
- Toda operação deve atualizar o ledger/auditoria quando pontuação for impactada; deslocar membro **não altera o saldo individual**, mas altera a soma dos pontos das equipes.

### 7.3 Editar, excluir e restaurar equipes

- Editar nome, cor, descrição e propriedades permitidas via modal; se nome/cor de cargo/canal forem sincronizados, apresentar prévia e rastrear falhas; não renomear automaticamente recurso externo que deixou de pertencer à equipe.
- **Excluir:** confirmação com nome, número, integrantes, pontos, bônus, cargo, canal e consequências; preferir **soft-delete**/tombstone com histórico. Excluir fisicamente somente equipe vazia e sem histórico, conforme decisão do contrato. Ao remover, revogar cargos e acesso com segurança; política de recursos: arquivar cargo/canal, manter, ou excluir apenas com **confirmação específica**, especialmente se canal contiver mensagens.
- Restaurar equipe arquivada mediante política autorizada, sem reutilizar número antigo de outra equipe e sem duplicar recursos.

### 7.4 Painel de gerenciamento de equipes — CV2

Comando `ky.gincana equipes`; visual de administrador sugerido:

```text
👥 KYOTA • GERENCIAMENTO DE EQUIPES
🏆 Evento: Guerra dos Clãs  |  🟢 Em andamento
Equipes: 4/25  •  Participantes: 120  •  Sem líder: 1
[👥 Visualizar equipes] [➕ Criar equipe]
[👤 Gerenciar membros] [👑 Liderança]
[🔄 Sincronizar] [↩️ Voltar]
Comando executado por: username
```

Detalhe de equipe selecionada: nome, número fixo, cor, líder, vice, integrantes, limite, pontos pessoais agregados, bônus, **total** e posição, cargo, canal, estado de sincronização. Ações sob ACL: `👥 Integrantes`, `➕ Adicionar`, `➖ Remover`, `🔀 Transferir`, `👑 Líder`, `🎖️ Vice`, `✏️ Editar`, `🔄 Diagnosticar/Sincronizar`, `🗑️ Excluir`, `↩️ Voltar`. **Paginação 10 membros/página**, filtros e contexto mantidos; não criar 10 botões numa linha inválida.

Modais: criar/editar equipe, descrição, motivo de remoção, confirmação de impacto. Selects: equipe, membro, líder, vice, destino, cargo/canal/categoria. `ChannelSelectMenuBuilder`, `UserSelectMenuBuilder`, `RoleSelectMenuBuilder` quando permitidos; listas grandes com paginação e fallback adequado. Não exigir digitação de ID onde há escolha visual. Em caso de erro: feedback claro e privado na interação.

Comandos adicionais/atalhos (preservar os legados exatos):

```text
ky.gincana equipes
ky.gincana equipe <equipe>
ky.gincana equipe <equipe> membros
ky.gincana equipe <equipe> adicionar @membro
ky.gincana equipe <equipe> remover @membro
ky.gincana equipe <equipe> transferir @membro <destino>
ky.gincana equipe <equipe> sincronizar
ky.gincana equipe <equipe> reparar
ky.gincana equipes sincronizar
ky.gincana equipe editar <equipe>
ky.gincana equipe restaurar <equipe>
ky.gincana lider <equipe> @membro
ky.gincana vice <equipe> @membro
```

**Parser:** nomes com espaços/aspas, número fixo `#1`, IDs reais de Discord strings, menções; nomes numéricos e subcomando `equipe` não podem colidir. Não “corrigir” silenciosamente sintaxe legada; se houver ambiguidade, usar subcomandos explícitos e testes.

## 8. Líder, vice e membro — comandos e painéis próprios

### 8.1 Liderança

- Um líder e um vice por equipe. Nomeação/substituição/remoção **somente pela staff operacional**, validando filiação à mesma equipe. Não criar cargo Discord poderoso para líder/vice por padrão; guardar função **lógica** no evento. Se sair/for transferido, cargo lógico é desocupado; **vice não é promovido automaticamente** (padrão `promoverViceAoSair=false`).
- Não ampliar poderes implicitamente. Capacidades extras (desligadas até habilitação por dono): `submission.create`, `representative.assign`, `replacement.request`, `team.notice`, `team.members.view`, `team.stats.view`, sempre restritas a `ownTeam` e às fases/missões válidas. Lista `NUNCA_CONCEDIVEL` no código + testes. Por padrão permitir consultas comuns, sem administração.
- Painel do líder/vice via `ky.gincana lideranca`, `ky.gincana meu` ou painel principal: equipe, líder, vice, posição, pontos, membros, missões, entregas pendentes e prazos; botões `👥 Minha equipe`, `🎯 Missões`, `📨 Entregar`, `🎮 Representantes`, `📊 Estatísticas`, `🙋 Solicitações`, `📢 Avisar equipe` (cooldown 5 min), `🏆 Ranking`, `🔄 Atualizar`. Esconder/desabilitar ações de capacidade desligada e rejeitá-las no servidor.
- **Solicitar substituição:** líder envia justificativa privada → staff recebe ticket com aprovar/negar; aprovação é executada pelo administrador, não pelo líder. **Representante:** um por missão e equipe, selecionado dentre elegíveis, com substituição autorizada, bloqueio pós-início conforme regra. **Entregas:** apenas representante/líder/vice habilitado ou staff autorizada, conforme política da missão.

### 8.2 Membros

`ky.gincana meu`, `ky.gincana minha equipe` (se não houver colisão), `ky.gincana meus pontos`, `ky.gincana missao listar`, `ky.gincana ranking`, `ky.gincana sair` com confirmação. Exibir equipe/canal/cargo, líder/vice, **saldo pessoal**, **bônus do clã em separado**, total, posição, missões visíveis, progresso permitido e próximos prazos. Membro sem equipe pode consultar regras, ranking e inscrições abertas; nunca deve ganhar acesso a outro clã. Saída revoga cargo e acesso; não apaga saldo pessoal. Se líder sair, cargo lógico de liderança fica vago.

**Privacidade:** os comandos de prefixo são públicos; informações sensíveis devem ser abertas em resposta efêmera ao clique ou no canal privado do clã. Um usuário sem equipe não pode navegar por detalhes privados dos times.

## 9. Inscrições, lista de espera e sorteio equilibrado

- `ky.gincana inscricoes`: painel no canal configurado, com `✅ Participar`, `❌ Desistir`, estado, quantidade, vagas, período e regras. Confirmação privada após interação. Não aceitar duplicados, bots por padrão, nem alguém já vinculado em outro clã do mesmo evento.
- Abrir/fechar, limite por evento, fila de espera FIFO (ou regra explícita), promoção com revalidação; opção de interesse em liderança, disponibilidade e inscrição de grupo somente quando habilitada/aprovada, sem vantagem indevida no sorteio.
- **Sorteio:** embaralhar lista elegível (aleatoriedade injetável para testes), distribuir em rodízio entre os quatro clãs respeitando limite 50 e diferença de tamanhos no máximo 1 quando possível; preservar líder/vice já definidos e inscrições fixadas; permitir **prévia, confirmação e auditoria** antes da atribuição em massa. Sincronizar cargo/canal via outbox para cada participante, com retry e relatório de falhas; não anunciar 100% concluído se algum cargo estiver pendente.
- Desativar transferências livres após a distribuição oficial da edição Myroth; exceção somente por staff com motivo e registro.
- Exportar CSV mínimo apenas a administradores autorizados, sem dados adicionais desnecessários.

## 10. Pontuação, bônus, auditoria e estorno

**Legado preservado:**

```text
ky.gincana pontos add <equipe|@pessoa> <quantidade>
ky.gincana pontos remover <equipe|@pessoa> <quantidade>
```

Para equipe, mostrar confirmação: `+10 para cada um dos 3 membros = +30 no total`; operar todos ou nenhum. Para usuário, modificar seu saldo individual conforme regra existente, mesmo se estiver sem equipe, quando aplicável ao evento. Valores positivos de quantidade nos comandos add/remover (sinal é definido pelo verbo); saldo negativo é permitido. Validar alvos, limites e estado do evento antes e imediatamente antes do commit.

**Bônus fixo de equipe:**

```text
ky.gincana pontos bonus <equipe> <quantidade> [motivo]
ky.gincana pontos bonusremover <equipe> <quantidade> [motivo]
ky.gincana pontos historico [equipe|@pessoa]
ky.gincana pontos estornar <transactionId> [motivo]
```

Missões e penalidades auditadas usam bônus de equipe, sem distribuir pelo número de integrantes. Histórico por autor, motivo, origem, antes/depois, página e instante; legado anterior à migração aparece como baseline sem histórico. **Motivo obrigatório para ajuste manual**; exibir resumo de impacto e exigir confirmação. Estorno é operação compensatória idempotente, com referência à transação. Garantir atomicidade em pontos, ledger, status de missão/entrega e gatilho pós-commit do ranking; não conceder duas vezes em clique duplo, retry ou job repetido.

**Congelar o placar:** bloquear divulgação do novo total durante pausa/revelação planejada; não descartar transações auditadas; ao descongelar publicar o estado mais recente conforme política do evento. Se pausa do evento bloquear mutações, respeitar separadamente a regra de pausa.

## 11. Ranking persistente e quase em tempo real

- Cálculo puro: `sum(pontos individuais atuais) + bônus fixo da equipe`, desempate padrão (total ↓, número fixo ↑). Ranking individual separado (participantes atuais e política documentada para usuários sem equipe), snapshots para evolução e filtros apenas com dados existentes.
- **Mensagem pública fixa por guild/evento** no canal configurado, formato CV2 compacto, com `channelId`, `messageId`, `renderedVersion`, `lastSuccessAt`, `pendingError`; criar/publicar uma vez, depois **editar a mesma mensagem** após mudanças de pontos, missões, bônus, penalidades, estornos, adição/remoção/transferência, criação/arquivamento de equipe e estado do evento. Nunca exigir que alguém rode `ky.gincana ranking` para atualizar.
- Fila por evento e debounce de **2 segundos** (1–3 s configurável), coalescência de eventos, versão monotônica para evitar render antigo, 429/retry exponencial com limite e aviso à staff, recuperação após reinício e reparo da mensagem/canal removidos, evitando duplicatas. Última atualização bem-sucedida visível; erro de envio não corrompe pontuação.
- Exibir top 3 com 🥇🥈🥉, diferenças para líder e movimentação de posição quando houver snapshot; total de equipes/participantes, evento/status/atualização. Publicação compacta top 10, botão `🏆 Ranking completo` abre visão **efêmera por usuário**, 10 equipes/página; ranking membros 10/página, 50 membros = 5 páginas. `◀️ Anterior`, `📄 x/y`, `▶️ Próxima`, `🔄 Atualizar`, `↩️ Voltar`, desabilitar botões de limite. Não modificar placar público quando usuário navega em visão privada.
- Filtros por classificação geral, fase/dia, missão, membro e equipe somente se ledger/snapshot permitir comprovar valores. Posição atual não equivale ao número fixo da equipe.
- Anúncio de virada: somente **troca efetiva de primeiro lugar** com cooldown de 10 min, sem spam nem pings; não anunciar movimentações artificiais durante bootstrap, importação ou placar congelado. Recalcular ao descongelar.
- Comandos administrativos `ky.gincana ranking publicar`, `atualizar`, `reparar`, `fixar` (se bot tiver permissão), `configurar` via dono se alterar política protegida; consulta `ky.gincana ranking`, `ranking equipes`, `ranking membros`, `ranking equipe <identificador>`.
- Sem equipes ou sem canal/permissão: estado vazio/diagnóstico claro; ranking continua consultável por comando quando o placar fixo falhar.

## 12. Missões, entregas, avaliações e tipos

### 12.1 Modelo e estados

Cada missão pertence a evento e tem ID interno fixo, título, descrição, regras, tipo, recompensa **bônus fixo por equipe**, limite de vencedores, capacidade/representantes, abertura/fechamento opcionais, fuso, tentativas, participantes, gabarito/segredo privado (quando houver), evidências, avaliação e prémios. Estados `rascunho`, `agendada`, `aberta`, `pausada`, `encerrada`, `cancelada`; transições validadas. Encerrar/cancelar não apaga histórico. `premiar`/`corrigir` apenas por admin; no máximo um prêmio para mesma equipe/missão/etapa, salvo correção explicitamente auditada.

### 12.2 Comandos e painéis

```text
ky.gincana missao listar
ky.gincana missao ver <id>
ky.gincana missao criar "Título" <pontos>
ky.gincana missao editar <id>
ky.gincana missao publicar <id>
ky.gincana missao agendar <id>
ky.gincana missao abrir <id>
ky.gincana missao pausar <id>
ky.gincana missao retomar <id>
ky.gincana missao encerrar <id>
ky.gincana missao cancelar <id>
ky.gincana missao participantes <id>
ky.gincana missao premiar <id> <equipe>
ky.gincana missao resultado <id>
ky.gincana entregas [missao]
ky.gincana entregas avaliar <protocolo>
```

Criar/editar por modal; publicar painel e anúncio no canal configurado. Botão de entrega abre modal/fluxo seguro com protocolo, timestamp e estado. Entregas: pendente/aprovada/rejeitada/ajuste solicitado; permitir avaliação detalhada apenas a staff, justificativa, correção e contestação. Não revelar respostas dos adversários antes do encerramento. **Anexos (meme/imagem/vídeo)**: como um modal de Discord não equivale a uploader universal, implementar fluxo real suportado pela API instalada (envio em canal privado com coleta vinculada por autor+missão+equipe, ou recurso de modal comprovadamente disponível); nunca prometer upload de arquivo por componente que não suporte. Privacidade, prazo, tamanho e permissões obrigatórios.

### 12.3 Templates de missão

- **Presença em call:** acompanhar participação elegível, validação staff se lacuna.
- **Criativa/meme:** uma entrega oficial por equipe, análise e critérios configuráveis.
- **Investigação/palavra secreta:** respostas normalizadas, limite de tentativas, ordem confiável, pistas progressivas.
- **Caça ao tesouro:** múltiplas etapas em sequência, liberação de pistas e +10 por etapa no modelo Myroth.
- **Quiz:** perguntas e alternativas, tempo limite, score por resposta, penalidade configurável.
- **Final de múltiplas etapas:** conhecimentos, lógica, observação, investigação e combinação colaborativa de respostas.
- **Minijogos em voz:** alguns são gerenciados pela staff com registro de resultados, outros podem ser automatizados; diferenciar explicitamente. Nunca fingir que o bot analisa voz/mímica automaticamente sem recurso real.

## 13. Voz: presença e competição ao vivo

Para a missão da Myroth: **pelo menos cinco membros distintos do mesmo clã, simultaneamente no mesmo canal de voz elegível, por 20 minutos contínuos** (intervalo efetivamente observado). A condição deve ser configurável em outras edições. Contar usuários elegíveis, não bots, não duplicar tempo quando alternam canais ou reconectam; monitorar `voiceStateUpdate`, mudanças de equipe e status, observar janela contínua usando relógio injetável e reinício do contador quando cai abaixo do mínimo. Se bot ficar offline ou perder eventos, marcar janela incerta e pedir revisão da staff em vez de inventar minutos.

- Um prêmio fixo **+10 por clã** quando cumprir, não +10 por integrante, uma vez por missão/clã; comprovação e prevenção de dupla premiação.
- Canais de voz elegíveis configurados pela staff; não espionar fala/áudio, nem gravar conversas. Exibição pública apenas agregada; individual somente staff quando indispensável.
- Evento de sexta: quatro representantes por clã; permitir **uma substituição autorizada antes do início** como regra da edição. Minijogos em call (Quem sou eu?, mímica, quiz relâmpago, Stop verbal) podem ter arbitragem humana e pontuação registrada; não atribuir a IA/bot detecção automática de mímica ou fala se não existir recurso específico.
- Comandos `ky.gincana presenca status`, `presenca diagnostico`, `presenca validar <clã>`, `presenca configurar` (proteção adequada) e painel staff.

## 14. Minijogos e competições especiais

Motor de sessões por evento e fase, com regras, inscrições elegíveis, representantes, limite de tentativas, tempo, pontuação, arbitragem, estado, empate, resultados e auditabilidade. **Nenhum minijogo deve rodar automaticamente antes de ser habilitado por dono/staff conforme política**, e nenhum deve interferir na pontuação sem lançamento idempotente.

Catálogo de tipos a implementar progressivamente, cada um com testes e status explícito na matriz (não contar placeholder como concluído):

1. Quiz competitivo (botões de alternativas, tempo limite e gabarito privado).
2. Adivinhe a palavra (pistas progressivas).
3. Quem sou eu? (pistas sucessivas).
4. Anagrama (embaralhamento controlado e validação).
5. Código secreto (resposta/código com tentativas).
6. Memória (pares de símbolos; isolação por usuário/equipe).
7. Verdadeiro ou falso (rodadas).
8. Resposta rápida (ordem de chegada confiável e empate).
9. Caça ao tesouro (etapas/pistas).
10. Bingo Myroth (cartelas únicas por participante e auditoria de sorteio).
11. Batalha de votação (voto único elegível, prevenção de autoavaliação quando aplicável).
12. Desafio relâmpago (prazo curto e anúncio).
13. Mímica e Stop verbal (arbitragem manual registrada quando não houver captura técnica de áudio).

Controles `ky.gincana minijogo criar`, `listar`, `abrir`, `encerrar`, `resultado`, `cancelar` e painel interativo para staff. Desenvolver primeiro motor e um tipo completo; os demais em fases subsequentes, sem simular implementação. Não publicar gabaritos/respostas secretas durante execução.

## 15. Agendamentos, anúncios e controle de emergência

**Scheduler persistente**: jobs identificados (`id`, `type`, `dueAt`, idempotencyKey, status, attempts), `tick` de aproximadamente 10–15 segundos, claim atômico, backoff e política por tipo para executar/descartar jobs vencidos; **não** usar `setTimeout` longo para eventos dias/semanas à frente. Eventos pausados preservam tempo restante para cronômetros pausáveis; mudança de calendário/fuso recalcula agendamentos válidos. Reprocessar pendentes após reinício sem duplicações, não enviar lembretes atrasados fora da janela útil.

Anúncios (embeds separados, com `allowedMentions` vazio) de abertura de inscrições, começo de evento/missão, lembretes (incluindo 30 minutos antes), encerramento, resultados, mudança de liderança real, final e premiação. Modelos editáveis; publicação manual e programada; informar impossibilidade de enviar.

**Emergência:** `pausar` evento/missão e `retomar`, suspender entregas, congelar placar publicamente, interromper minijogos, manter trilha de auditoria. Distinguir pausa operacional (não pontua) de congelamento de divulgação (pode registrar pontos sob regras). Manutenção pode desativar interações e mostrar aviso, sem apagar nada.

## 16. Estatísticas, conquistas, histórico e antifraude

- Estatísticas verdadeiras: participantes inscritos/ativos, missões por equipe, entregas válidas, engajamento, pontuação por origem, evolução temporal, leaderboard e presença agregada. Se dado não existe, mostrar “sem dados”, não inventar.
- Hall da Fama por edição: campeão, placar final, data, líder, clãs, troféu/cargo simbólico se autorizado, sem permissões administrativas; snapshots consultáveis. Resultados históricos não devem ser mudados silenciosamente quando alguém abandona um servidor após a edição.
- Conquistas individuais registradas por critérios verificáveis (Investigador, Mestre dos Memes, Participante Destaque, Veterano etc.), concedidas uma vez por edição/conquista com auditoria; nunca usar spam como métrica de qualidade.
- Antifraude: duplicação, tentativas excessivas, entregas inválidas, membro em duas equipes, comandos repetidos, manipulação indevida de cargo e inconsistência de tempo. Gerar **alertas para revisão humana**, não expulsar/banir automaticamente ou fingir detectar alt accounts.
- CSV seguro para administradores, retenção e anonimização conforme seção 4.2; log de quem exportou.

## 17. Formatos Discord, navegação e segurança de UX

**CV2:** `ContainerBuilder`, `TextDisplayBuilder`, `SectionBuilder`, `SeparatorBuilder`, `ActionRowBuilder`, botões, selects e modais onde disponíveis na versão instalada. Enviar com `MessageFlags.IsComponentsV2` e texto dentro dos componentes; **nunca combinar simultaneamente `content`/`embeds` tradicionais**. A flag não deve ser revertida ao editar. Conferir limites reais de linhas, seções, componentes, opções, custom IDs e caracteres.

**EmbedBuilder em mensagem separada:** anúncios não interativos, resultados finais, premiações e logs curtos. **Mensagem normal:** erros breves de prefixo/uso incorreto. **Interação:** preferir resposta efêmera para dados privados, consulta individual, confirmação, erro e navegação. Componentes públicos de ranking/inscrição devem abrir visualização privada por usuário para não disputar estados dos botões.

- Cores: rosa Kyota `#e85d98`, cor do clã como destaque quando apropriado; vermelho perigo, verde confirmação, neutro informação. Emojis úteis: 🏆, 👥, ➕, ➖, 🎯, ⭐, 🛡️, 📍, 📊, 🔄, ◀️, ▶️, ✅, ❌, ↩️.
- Exibir estado vazio, confirmação destrutiva, feedback operacional, data da atualização, botão Voltar contextual, atualização da mensagem existente e paginação de 10 itens quando aplicável.
- Sessões com TTL, revalidação em cada interaction, `deferUpdate`, `deferReply`, `showModal` adequados, fallback para painel expirado/reinício; nunca aceitar ação com autorização antiga. Se houver chat prompt legado, escopo autor+canal+guild, 60 s, `cancelar`, revalidar antes de commit, apagar mensagem do usuário só com permissão específica.
- Controles de `ChannelSelectMenuBuilder`/`RoleSelectMenuBuilder`/`UserSelectMenuBuilder` devem filtrar guild, role gerenciado, `@everyone`, hierarquia, canais inválidos e restrições da API. Mensagens com links/nomes fornecidos por usuário devem ser renderizadas com segurança.
- Uso de CV2 em painel aberto por prefixo **não o torna privado**. Exigir separação de dados sensíveis e resultado efêmero após interação.

## 18. Interface, painéis e matriz de acesso

### 18.1 Painel raiz (`ky.gincana` / `ky.gincana painel`)

Prioridade de perfil: **admin operacional > líder > vice > membro > sem equipe**. Admin vê evento, status, equipes, participantes, top 3, missões e atualização: `👥 Equipes`, `🏆 Ranking`, `🎯 Missões`, `⭐ Pontos`, `📅 Evento`, `📝 Inscrições`, `🎮 Minijogos`, `📊 Estatísticas`, `🔄 Atualizar`, `❔ Ajuda`. Distribuir por subtelas conforme limite real de componentes. Líder vê painel próprio; membro vê consultas; sem equipe vê inscrições/ajuda/ranking.

### 18.2 Matriz resumida (todos os controles verificam ACL no servidor)

| Operação | Dono bot/servidor | Admin operacional configurado | Líder/vice | Membro |
|---|---:|---:|---:|---:|
| Alterar `ky.config gincana` | Sim | **Não** | Não | Não |
| Operar eventos, equipes, pontos, missões, resultado | Sim | Sim | Não | Não |
| Criar/excluir cargo ou canal do clã | Sim | Sim, via ação administrativa validada | Não | Não |
| Ver ranking, equipes públicas, regras | Sim | Sim | Sim | Sim |
| Ver próprio clã e missões | Sim | Sim | Sim | Sim, do próprio clã |
| Enviar entrega do próprio clã | Sim | Sim | **Se habilitado e elegível** | Somente se missão/política permitir |
| Escolher representante do próprio clã | Sim | Sim | **Se habilitado** | Não |
| Solicitar substituição à staff | Sim | Sim | **Se habilitado** | Não |
| Sair da própria equipe | Sim | Sim | Sim | Sim |
| Ver respostas secretas da concorrência durante missão | Somente staff designada e quando necessário | Somente staff designada | Não | Não |

## 19. EDIÇÃO-PILOTO — MYROTH: GUERRA DOS CLÃS

**Este é um template configurável e carregável mediante confirmação administrativa, NÃO uma alteração automática de servidores, NÃO um calendário global.** O sistema é genérico para futuras edições.

### 19.1 Datas e identidade

- **Período:** 15–21 de novembro de 2026; **15/11 domingo = abertura e organização**; competição nos dias **16, 17, 18, 19, 20 e 21/11 (segunda a sábado)**.
- **Evento:** `Guerra dos Clãs` (Myroth); identidade do Kyota continua rosa nos painéis, mas cores específicas dos clãs devem ser respeitadas.
- **Quatro clãs sugeridos**, editáveis antes da publicação: `Rubro` vermelho `#C62838`, `Ônix` cinza `#555A65`, `Eclipse` roxo `#873ED1`, `Abismo` azul `#247BA0`.
- Cada equipe ganha **cargo colorido exclusivo**, **canal privado** `base-rubro`, `base-onix`, `base-eclipse`, `base-abismo` (nomes normalizados e únicos), **líder, vice** e seus integrantes. Emblemas/arte podem ser associados por URL/arquivo permitido, **não gerar imagens sem recursos**.
- Inscrições sugeridas originalmente: **10–14/11/2026 até 23h59**. Preservar isso como configuração do template; se o seed ocorrer após uma data, **não executar inscrições ou jobs passados retroativamente**. Não iniciar fase sem confirmação/admin do evento.
- Para desafios comuns, horário sugerido **19h–23h59**; atividades em call sugeridas **20h**; horários exatos devem ser ajustáveis e não são auto-executados se ainda não forem confirmados.

### 19.2 Estrutura de canais sugerida

Categoria pública `⚔️ GUERRA DOS CLÃS` (criar só mediante confirmação, reutilizar IDs existentes quando configurados):

```text
#anuncios-gincana       avisos oficiais (staff publica)
#inscricoes-gincana     painel para participar
#missoes                anúncio e regras de missões
#entrega-de-respostas   PAINEL de envio; respostas jamais em texto público
#ranking                mensagem fixa do placar; leitura para membros
#hall-da-fama           vencedores e edições concluídas
#base-rubro             privado do Rubro + staff
#base-onix              privado do Ônix + staff
#base-eclipse           privado do Eclipse + staff
#base-abismo            privado do Abismo + staff
```

**Privacidade das entregas:** `#entrega-de-respostas` pode ter um painel/botão público **sem revelar submissões**, com modal efêmero ou fluxo privado compatível com a API. Evidências podem ser coletadas em canal controlado ou DM apenas se isso estiver tecnicamente suportado e a autorização/escopo forem garantidos. Criar canal staff de revisão separado se necessário.

### 19.3 Regras gerais do evento — exibir ao publicar o template

1. Cada pessoa participa de **um único clã** no evento.
2. Troca de equipe após divisão oficial somente com exceção aprovada pela staff, com motivo.
3. Líderes representam e organizam, **sem poder administrativo**.
4. Cada missão tem prazo, critérios, representantes e regras específicos.
5. Entregas apenas pelo fluxo oficial privado e dentro do prazo, salvo exceção auditada da staff.
6. Proibidos manipulação de resultados, cópia de respostas, sabotagem, assédio, divulgação de dados privados, uso indevido de contas e ataques a outras equipes.
7. Staff valida respostas/penalidades, com registro e contestação; punições apenas após revisão humana.
8. Não atribuir pontos por spam, flood ou marcações aleatórias.
9. Rivalidade saudável: respeito aos membros prevalece sobre a competição.
10. Rankings publicados durante o evento e placar final congelado/auditado antes da premiação.

### 19.4 Tabela definitiva de fases e pontuação (bônus FIXO por equipe)

| Data | Fase/Operação | Critério válido | Pontuação da edição |
|---|---|---|---|
| **16/11 seg** | 01 — Presença e União | Pelo menos 5 membros do mesmo clã na call elegível durante 20 min contínuos | **+10** para **cada clã** que cumprir |
| **17/11 ter** | 02 — Batalha de Memes | 1 meme original por clã, avaliação staff | **1º +20 / 2º +15 / 3º +10 / 4º +5** |
| **18/11 qua** | 03 — Investigação Secreta | Palavra/código oculto, pistas, ordem das respostas corretas | **1º +30 / 2º +25 / 3º +20 / 4º +15** |
| **19/11 qui** | 04 — Caça ao Tesouro | 3 enigmas sequenciais, cada um validado | **+10 por enigma**, até **+30 por clã**, independentemente da posição |
| **20/11 sex** | 05 — Arena Myroth | 4 representantes por clã, disputa em call com staff | **1º +40 / 2º +30 / 3º +20 / 4º +10** |
| **21/11 sáb** | 06 — O Legado Myroth | 5 etapas de desafio final, classificação | **1º +50 / 2º +40 / 3º +30 / 4º +20** |

Bônus extraordinário de espírito esportivo: **até +5 pontos para um clã**, por decisão justificada da staff e registro de auditoria. **Máximo teórico de um clã = 180 pontos das fases +5 de espírito esportivo =185**, sem penalidades ou ajustes excepcionais. O sistema não deve impor um teto global de 185 a gincanas genéricas nem bloquear correções administrativas auditadas; esse é o teto do roteiro padrão.

**DIVERGÊNCIA RESOLVIDA:** a tabela resumida do texto do evento listava para a 4ª fase 30/25/20/15. A descrição operacional detalhada diz explicitamente **três enigmas × 10 pontos por clã**. Usar a **descrição detalhada** para a edição-piloto, documentando o motivo, sem somar ambos os modelos.

### 19.5 Mecânica de cada fase

**01 — OPERAÇÃO UNIÃO DO CLÃ (16/11).** Pelo menos cinco membros distintos e elegíveis simultaneamente numa mesma call por vinte minutos contínuos. O líder pode avisar a staff. Validar automaticamente apenas quando observado sem lacunas; em falha, pedir confirmação à staff. Cada equipe apta recebe **bônus fixo +10 uma vez**. Não premiar cinco pessoas individualmente com +10.

**02 — OPERAÇÃO HUMOR DE GUERRA (17/11).** Uma inscrição oficial por clã (meme autoral relacionado à Myroth); avaliação staff em `criatividade 0–5`, `relação com a Myroth 0–5`, `originalidade/execução 0–5`. Resultado ordenado com desempate configurado pela staff, classificação única, pontuação 20/15/10/5. Proibir ataque pessoal e vazamento de dados. Arquivar evidência com acesso restrito à avaliação, não expor dados de autor sem necessidade.

**03 — OPERAÇÃO ARQUIVO CLASSIFICADO (18/11).** Staff cria palavra secreta e três pistas progressivas; os clãs procuram mensagem acessível, jamais canais privados de outro clã/admin. Envio privado pelo representante habilitado; validar resposta e ordenar pelo **momento efetivamente recebido/aceito** (com ID determinístico para empate). Primeiro certo = 30, depois 25, 20, 15. Proteger segredo/gabarito e não vazar antes do fim. Tentativas limitadas/configuráveis.

**04 — OPERAÇÃO TESOURO PERDIDO (19/11).** Sequência de 3 enigmas: charada → informação indicada por pista → código/palavra final. Cada etapa correta **+10** para aquele clã, até 30; desbloqueio progressivo, idempotência por `missionId/teamId/stageId`. Destaque para o primeiro a completar todas, **sem** prêmio adicional por colocação, salvo anúncio de staff que altere explicitamente as regras **antes da abertura**.

**05 — OPERAÇÃO ARENA MYROTH (20/11).** Quatro representantes elegíveis por clã; até uma substituição autorizada antes da atividade. Minijogos: Quem sou eu?, Mímica, Quiz Relâmpago, Stop Verbal. Algumas provas precisam de arbitragem humana; o bot registra sessões, representantes, rodadas, placar e confirmação staff. Classificação 40/30/20/10. Sem reconhecer falas/mímicas automaticamente se o bot não possuir tecnologia apropriada.

**06 — OPERAÇÃO O LEGADO MYROTH / CÓDIGO MYROTH (21/11).** Final com cinco etapas: conhecimento da comunidade; lógica; observação de imagem; investigação de símbolos; união das respostas na palavra final. Ao menos **três membros distintos por clã participam de etapas distintas** quando o fluxo técnico e a regra da etapa permitirem registro de autoria, com revisão humana se necessário. Publicar pistas simultaneamente; soluções isoladas entre clãs. Classificação 50/40/30/20. Não revelar respostas de adversários durante o desafio.

### 19.6 Empate da edição Myroth e premiação

Durante a competição, placar geral preserva o comparador legado por número fixo no empate. **Ao decidir o campeão definitivo**, se times empatarem em pontos totais, aplicar critério da organização: (1) melhor colocação na final; (2) maior número de vitórias em fases; (3) melhor desempenho na Arena Myroth; (4) quiz extra de desempate supervisionado. Registrar todos os insumos, critério aplicado e resultado em snapshot final; explicitar ao público que é desempate do **título**, sem alterar a soma/posição pelo comparador legado do ranking em andamento.

Premiação: cargo simbólico de **campeão da edição de novembro**, destaque no servidor, registro no Hall da Fama, reconhecimento ao líder e integrantes. Nunca conceder permissões administrativas. Criação de cargo de campeão depende de autorização e hierarquia; se falhar, manter resultado salvo e a premiação pendente/reparável. **Não obrigar** que o vencedor seja uma das equipes sugeridas quando o usuário editar o evento.

## 20. Catálogo de comandos — compatibilidade e novos módulos

**Os comandos a seguir são contrato funcional/gramatical para Codex, mas o projeto real pode exigir aliases; preservar sempre a sintaxe legada identificada no repositório.** Quando subcomandos tiverem nomes com espaços, `#1`, IDs e menções, implementar parser explícito e testes de ambiguidade. Não criar comandos slash.

### 20.1 Legados a manter

```text
ky.config
ky.config gincana
ky.gincana
ky.gincana painel
ky.gincana criar <equipe>
ky.gincana remover <equipe>
ky.gincana equipe <equipe> adicionar @pessoa
ky.gincana equipe <equipe> remover <ID|@pessoa>
ky.gincana lider <equipe> @pessoa
ky.gincana pontos add <equipe|@pessoa> <quantidade>
ky.gincana pontos remover <equipe|@pessoa> <quantidade>
ky.gincana ranking
ky.gincana ajuda
ky.ajuda
ky.ping
```

### 20.2 Novos atalhos por família

```text
# Equipes
ky.gincana equipes
ky.gincana equipe <equipe>
ky.gincana equipe <equipe> membros
ky.gincana equipe <equipe> adicionar @pessoa
ky.gincana equipe <equipe> remover @pessoa
ky.gincana equipe <equipe> transferir @pessoa <destino>
ky.gincana equipe <equipe> sincronizar
ky.gincana equipe <equipe> reparar
ky.gincana equipes sincronizar
ky.gincana equipe editar <equipe>
ky.gincana equipe restaurar <equipe>
ky.gincana vice <equipe> @pessoa
ky.gincana lideranca

# Membros e liderança
ky.gincana meu
ky.gincana meus pontos
ky.gincana minha equipe
ky.gincana sair
ky.gincana lider representantes <missao>
ky.gincana lider entregar <missao>
ky.gincana lider solicitar-substituicao
ky.gincana lider avisar <mensagem>

# Inscrições
ky.gincana inscricoes
ky.gincana inscricoes abrir
ky.gincana inscricoes fechar
ky.gincana inscricoes listar
ky.gincana inscricoes sortear
ky.gincana inscricoes espera
ky.gincana inscricoes exportar

# Pontuação/ranking
ky.gincana pontos bonus <equipe> <quantidade>
ky.gincana pontos bonusremover <equipe> <quantidade>
ky.gincana pontos historico [equipe|@pessoa]
ky.gincana pontos estornar <transactionId>
ky.gincana ranking equipes
ky.gincana ranking membros
ky.gincana ranking equipe <equipe>
ky.gincana ranking publicar
ky.gincana ranking atualizar
ky.gincana ranking fixar
ky.gincana ranking reparar

# Eventos, missões e entregas
ky.gincana evento listar|criar|selecionar|editar|iniciar|pausar|retomar|finalizar|arquivar|historico
ky.gincana missao listar|ver|criar|editar|publicar|agendar|abrir|pausar|retomar|encerrar|cancelar|participantes|premiar|resultado
ky.gincana entregas
ky.gincana entregas avaliar <protocolo>

# Automação, entretenimento e manutenção
ky.gincana presenca status|diagnostico|validar
ky.gincana minijogo listar|criar|abrir|encerrar|resultado|cancelar
ky.gincana anuncios
ky.gincana anuncios publicar|agendar
ky.gincana estatisticas
ky.gincana conquistas
ky.gincana historico
ky.gincana diagnostico
ky.gincana ajuda
```

Comandos administrativos exigem ACL própria, mesmo em canais liberados. Ajuda contextual e paginada mostra **somente comandos acessíveis ao autor**, explica pontos por pessoa vs bônus fixo, indica canais autorizados e estados pausado/desativado. Não publicar lista gigante de 100 comandos sem navegação.

## 21. Matriz de aceitação — automatizar e provar (mínimo obrigatório)

Crie testes unitários, integração com mocks Discord e scripts de verificação, sempre preservando os testes anteriores. Cada item abaixo deve constar da matriz `REQUISITOS.md` com evidência. Não marcar “feito” apenas porque existe método sem integração.

**Acesso e compatibilidade**

1. [AC-01] `ky.` roteia sem slash; `ky.ajuda` e `ky.ping` continuam independentes de gincana e whitelist.
2. [AC-02] `ky.config gincana` só é mutável por dono bot/servidor; `Administrator` Discord e admin operacional não configuram.
3. [AC-03] Admin operacional usa todos os comandos de gincana em qualquer canal, usuário comum usa só canais permitidos; líder obedece whitelist.
4. [AC-04] Dois canais permitidos acumulam; thread herda pai, canal removido não quebra config; panel aberto perde autorização imediatamente após revogação.
5. [AC-05] Panéis/mensagens públicas nunca revelam gabarito, respostas adversárias ou evidências privadas; clique de terceiros não atua sobre painel de autor.

**Integridade e dados**

6. [DATA-01] Migração dupla é idempotente e preserva pontuação, números fixos, IDs, líderes, saldo negativo e guilds separadas.
7. [DATA-02] Backup e restauração funcionam; crash/escrita concorrente em único processo não corrompem JSON; arquivo de lock impede segunda instância escritora.
8. [DATA-03] A mesma operação repetida não altera duas vezes o saldo nem concede prêmio duplicado; outbox após reinício reconcilia.
9. [DATA-04] `+10` numa equipe de 3 gera **+30** e `bonus +10` gera **+10**; bônus não muda pontos pessoais.
10. [DATA-05] Transferência leva pontos do usuário, não bônus da equipe; saldo negativo e limites/inteiros seguros são respeitados.
11. [DATA-06] 25 equipes usam três páginas (10/10/5), 50 integrantes usam cinco (10 cada); desempate legado estável, ID Discord não perde precisão.
12. [DATA-07] Finalização cria snapshot histórico verificável; edição reaberta tem revisão auditada; evento pausado bloqueia operações indevidas.

**Provisionamento e equipes**

13. [TEAM-01] Criar equipe provisiona **exatamente um cargo** e **um canal de texto privado** com overwrites corretos; reenvio não duplica.
14. [TEAM-02] `@everyone` e outro clã não veem canal; integrante com cargo vê/lê/envia; staff configurada mantém visão conforme política.
15. [TEAM-03] Adicionar participante atribui cargo e acesso; remover/sair revoga cargo e acesso; transferência concede novo e revoga antigo, preservando saldo.
16. [TEAM-04] Cargo apagado/canal apagado, perda de permissão/hierarquia e 429 deixam status diagnosticável, reparável e sem “sucesso” falso.
17. [TEAM-05] Sincronizar repetidamente não cria duplicatas nem reverte silenciosamente remoções manuais por staff; `reparar` com confirmação resolve divergências conhecidas.
18. [TEAM-06] Líder/vice pertencem ao clã; saída do líder deixa vaga sem promoção automática; liderança não dá poderes admin.
19. [TEAM-07] 50 integrantes são listados corretamente e `UserSelect`/selects respeitam limites reais da API.
20. [TEAM-08] Soft-delete preserva histórico; cargo/canal com mensagens não é apagado sem confirmação explícita.

**Gincana e pontuação**

21. [RANK-01] Ranking público edita **a mesma mensagem** após mudanças de pontos, bônus, missão, entrada/saída/transferência; não depende de comando manual.
22. [RANK-02] Vinte mutações rápidas resultam no último estado correto, com poucas edições; 429/reinício/painel excluído não perdem atualização.
23. [RANK-03] Ranking paginado de dois usuários é privado e independente; não altera mensagem compartilhada; anúncio de virada tem cooldown.
24. [MISSION-01] Missão/etapa só paga bônus à equipe uma vez; correção administrativa gera transação compensatória e log.
25. [MISSION-02] Entregas seguras, protocolos, prazos, aprovação/rejeição, anexos com fluxo real e ocultação de respostas adversárias.
26. [MISSION-03] Presença em call: cinco elegíveis **simultâneos** por 20 min no mesmo canal, alternância, desconexão e lacuna de observação tratadas sem pontos indevidos.
27. [MISSION-04] Missão de caça ao tesouro **3 × +10**; não paga também ranking 30/25/20/15.
28. [MISSION-05] Memes 20/15/10/5, investigação 30/25/20/15, Arena 40/30/20/10, final 50/40/30/20 — prêmios só uma vez.
29. [MISSION-06] Empate em pontos usa desempate legado no ranking em andamento; **campeão Myroth** usa critérios específicos auditados na final.
30. [MISSION-07] Minijogos e agendamentos não atuam duas vezes após reinício, contagem de tempo/testes com relógio injetável.

**UX, segurança e finalização**

31. [UX-01] Nenhuma mensagem CV2 mistura `content`/`embeds`; rodapé e separadores seguem estilo; tamanho compatível com desktop e celular.
32. [UX-02] Modal expirado, clique repetido, troca de canal/equipe/evento e perda de cargo durante painel são recusados com feedback privado.
33. [UX-03] Eventos velhos não iniciam jobs retroativos durante migração/importação; não enviar anúncio em massa ao importar template.
34. [UX-04] Anúncios sem menções indesejadas; motivos privados; dados mínimos; diagnósticos de intents/permissão funcionam em modo degradado.
35. [UX-05] Conquistas, estatísticas e Hall da Fama usam **dados verdadeiros**, com snapshots imutáveis e sem inventar métricas.
36. [UX-06] Regressão completa: suíte existente continua passando ou falhas são identificadas, corrigidas e registradas — nunca apagar testes antigos para obter verde.

## 22. Implementação por fases — ordem por dependência

**REGRAS:** mantenha bot inicializável ao fim de cada fase; atualize `PROGRESS.md` e `REQUISITOS.md`; entregue testes e diff local; pare depois da fase pedida. Não marque fase como concluída com placeholders. Se a fase depender de outra ainda não feita, execute somente os pré-requisitos necessários ou aponte impedimento com evidências.

- **Fase A — Inspeção e proteção do legado:** inventário do repositório, status Git, testes baseline, testes de caracterização, diagnóstico de intents, parser `ky.`, matriz de contratos, criação da documentação e política de backup. Nenhum provisionamento perigoso ainda.
- **Fase B — Fundação transacional:** schemas/migrações/backup/restore, serialização JSON/lock, IDs e operações idempotentes, ledger baseline, outbox, verificador de integridade e ACL/whitelist multicanal; testes.
- **Fase C — Equipes e recursos Discord (PRIORIDADE FUNCIONAL):** serviço de equipes, criar cargo/canal/overwrites, estados recuperáveis e reconciliação; adicionar/remover/transferir, sincronizar/reparar, exclusão segura; testes de permissões/cargos/canais.
- **Fase D — Liderança e painel de equipes:** líder/vice, capacidades seguras, comandos próprios de membros, solicitações e representantes; CV2 equipes/admin/líder/membro, modais, selects e paginação; testes UX/ACL.
- **Fase E — Pontos e ranking ao vivo (PRIORIDADE FUNCIONAL):** bônus fixos, ledger/estorno/histórico, cálculo, scoreboard CV2 persistente com debounce/versionamento/retry, ranking privado e anúncios de virada; testes concorrentes.
- **Fase F — Ciclo da edição e inscrições:** estados do evento, snapshots, histórico base, painel de inscrição, fila, sorteio equilibrado, distribuição de cargos/canais; importação opcional do template Myroth **somente sob comando/confirmação**.
- **Fase G — Missões e entregas:** FSM, templates, publicação, gabarito privado, avaliação, protocolos/anexos, bônus automático idempotente, missão de memes/investigação/tesouro/final; testes.
- **Fase H — Scheduler e anúncios:** jobs duráveis, UTC/fuso, pausa/retomada, disparos/lembranças/viradas, controle de emergência; testes de retomada.
- **Fase I — Voz e Arena:** presença em voz 5×20, monitoramento elegível, incerteza offline, representantes, minijogos/competições em call com arbitragem humana; testes.
- **Fase J — Minijogos adicionais:** quiz completo, anagrama, código, adivinhação, memória, verdadeiro/falso, resposta rápida, bingo, votação, desafio relâmpago e demais tipos; provar cada um, não marcar tudo concluído por um motor vazio.
- **Fase K — Estatísticas, conquistas e premiação:** agregações, antifraude/revisão, Hall da Fama, título de campeão, CSV seguro, retenção e visualização histórica; testes.
- **Fase L — Verificação geral e entrega:** suíte completa, auditoria de segurança, verificação de migração/restore, checklist manual desktop/celular, documentação, diagnósticos, decisões de compatibilidade e status final de cada requisito.

**Risco prioritário:** a criação de equipes precisa provisionar cargo e canal privado, sincronizar acesso, permitir recuperação de falhas, oferecer painéis de liderança/membros e refletir alterações no ranking. Essas capacidades são requisitos de aceitação explícitos e não devem ficar escondidas como “extras”.

## 23. Relatório de saída obrigatório após CADA fase

Use este formato factual:

```text
Fase executada: <letra e título>
Status: FEITA | PARCIAL | BLOQUEADA
Resumo das alterações verificadas:
- <arquivos e comportamento>
Comandos adicionados/ajustados:
- <somente o que realmente funciona>
Migração/backup:
- <o que aconteceu; nunca mostrar dados ou segredos>
Verificações realizadas:
- <comando exato> => <código de saída, X testes passaram, Y falharam>
Testes manuais no Discord:
- NÃO REALIZADOS, se não houver ambiente real controlado
Pendências/riscos:
- <lista objetiva>
Próxima fase recomendada:
- <letra>
```

Não declarar sucesso total se jobs, permissões ou integrações Discord ficaram pendentes. Nunca fazer push sem autorização do proprietário. Não modificar backups/segredos e nunca ocultar falhas.

## Apêndice A — Checklist manual no Discord (desktop e celular)

1. `ky.config gincana`: dono consegue alterar, admin de operação só consulta, usuário `Administrator` não configurado não altera.
2. Configure dois canais de comandos. Membro consegue em ambos, não em terceiro; líder obedece; admin autorizado usa em qualquer um; threads herdam canal pai.
3. Crie equipe Rubro: verifique **1 cargo vermelho** e **1 canal privado**; outro clã não visualiza; staff vê; bot tem permissão suficiente.
4. Adicione membro: cargo aparece e ele consegue **ver, ler e enviar** no canal. Retire: cargo e acesso desaparecem. Transfira: perde canal antigo, recebe novo sem perder pontos pessoais.
5. Remova cargo/canal manualmente: `diagnostico` detecta; `sincronizar` informa; `reparar` recupera com confirmação sem duplicar.
6. Defina líder e vice: painéis mostram função, não conseguem alterar pontos/membros diretamente nem configurar o bot.
7. Crie/mande pontos numa equipe com 3 pessoas: +10 por membro significa +30 total; bônus +10 significa +10 total.
8. Abra ranking: placar fixo reflete pontos, transferências e missões sem comando adicional; navegar pelo painel privado não mexe no placar público.
9. Inscreva e sorteie participantes: nenhum em dois clãs; distribuição balanceada; cargos e canais correspondem aos membros.
10. Crie missão de meme, envie evidência, aprove e premie: uma única recompensa fixa; respostas de outro clã ocultas até encerrar.
11. Teste presença 5 membros do mesmo clã no mesmo canal por 20 min, com saída antes do prazo e reconexão; lacunas não pontuam automaticamente.
12. Faça pausa, retome, finalize e abra Hall da Fama; pontos/snapshot não somem após reiniciar.
13. Verifique botões, modais, selects, paginação 10 itens, textos, acessibilidade e truncamentos tanto no desktop quanto no celular.
14. Simule falta de permissão e mensagens excluídas: mostrar status recuperável, sem pontos duplicados nem canais expostos.

## Apêndice B — Prompt curto para iniciar no Codex

> Leia **integralmente** `docs/gincana/CONTRATO.md` e respeite as invariantes e a estratégia por fases. **Execute SOMENTE a Fase A agora**: inspecione o projeto Kyota real, faça inventário, rode os testes atuais, proteja o comportamento legado com testes de caracterização, crie/atualize `docs/gincana/PROGRESS.md`, `REQUISITOS.md` e `DECISOES.md` e reporte os resultados reais. Não implemente outras fases, não sobrescreva alterações não commitadas, não declare testes que não executou e não faça push. Ao finalizar, pare e indique a próxima fase.

**Definição global de pronto:** o Kyota suporta várias edições de gincana sem quebrar o legado; cada equipe pode ser criada com cargo e canal privados; participantes ganham/perdem o acesso ao entrar/sair; líderes e membros possuem interfaces e poderes apropriados; pontuação mantém semântica legada e bônus fixos; ranking é atualizado automaticamente e com segurança; inscrições, missões, voz, jogos, resultados, conquistas e histórico são auditáveis e recuperáveis. **Uma fase ou um sistema só está concluído quando houver implementação e testes correspondentes.**
