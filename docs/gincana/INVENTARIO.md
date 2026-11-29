# Inventário — Fase A

Raiz: C:\Users\tioja\OneDrive\Desktop\Kyota

Node v24.16.0; package exige Node >=22; discord.js declarado, lockfile e instalação: 14.28.1. ESM. Nenhuma dependência adicionada.

Git: git status --short retornou 128 (not a git repository); sem .git na raiz. Não foi inicializado Git, criada branch ou realizado commit/push. AGENTS.md não encontrado na raiz/subpastas pesquisadas.

Fluxo: index.js → prefixCommands.js → commands/utilitys → modules/gincana/commands.js → access.js → serviços → gincanaStore/jsonStore → ui.js → interactionRouter.js → confirmações. Configuração tem rascunho/Salvar; ajuda e ping independentes.

Gateway: ClientReady, MessageCreate, InteractionCreate, Error. Timers somente para limpeza de sessões; não são scheduler de competições. Sem handlers GuildMemberAdd/Remove ou VoiceStateUpdate. Sem provisionamento de cargo/canal e sem scoreboard fixo/outbox.

Intents solicitados: Guilds, GuildMessages, MessageContent. MessageContent é privilegiado; Portal não foi consultado. GuildMembers (privilegiado) e GuildVoiceStates ausentes. Diagnóstico é offline e relata modo degradado. Nenhum intent foi habilitado silenciosamente.

API instalada inspecionada: discord.js/typings/index.d.ts (ChannelSelectMenuBuilder, ModalBuilder e MessageFlags.IsComponentsV2); @discordjs/builders/dist/index.d.ts (ContainerBuilder, LabelBuilder, setTextInputComponent/setMaxValues); discord-api-types/payloads/v10/application.d.ts e message.d.ts (flags e intents privilegiados). Serialização CV2 é coberta pela suíte, não por teste visual no Discord.

## Arquivos inspecionados

- `src/commands/utilitys/ajuda.js` (4499 bytes): buildHelpPanel, handleHelpInteraction
- `src/commands/utilitys/config.js` (11614 bytes): buildConfigPanel, handleConfigInteraction
- `src/commands/utilitys/gincana.js` (343 bytes): entrada/configuração/testes
- `src/commands/utilitys/ping.js` (167 bytes): entrada/configuração/testes
- `src/data/.writer.lock` (5 bytes): entrada/configuração/testes
- `src/index.js` (2642 bytes): entrada/configuração/testes
- `src/modules/gincana/access.js` (2142 bytes): acceptedChannels, canUseGincanaHere, requireAccess
- `src/modules/gincana/auditService.js` (1899 bytes): notify, auditOperation
- `src/modules/gincana/commands.js` (10820 bytes): sendText, tokens, executeCommand
- `src/modules/gincana/configDraft.js` (4408 bytes): draftConfig, stageConfig, discardConfig, commitConfig
- `src/modules/gincana/confirmations.js` (4042 bytes): confirmPoints, confirmDelete, confirmEvent, confirmAward, executeConfirmation
- `src/modules/gincana/dateValidation.js` (1004 bytes): validateMissionWindow
- `src/modules/gincana/eventService.js` (4043 bytes): statusNames, createEvent, findEvent, transitionEvent, ensureMutable, editEvent, currentEvent, requireCurrentEvent
- `src/modules/gincana/interactionRouter.js` (14957 bytes): handleInteraction
- `src/modules/gincana/migration.js` (610 bytes): migrateEvent
- `src/modules/gincana/missionService.js` (5263 bytes): mission, createMission, updateMission, editMission
- `src/modules/gincana/operationContext.js` (194 bytes): operationContext, operation
- `src/modules/gincana/pointsService.js` (6811 bytes): previewPoints, applyPoints, history, transactionSummary, reverseTransaction
- `src/modules/gincana/rankingService.js` (1011 bytes): paginate, ranking
- `src/modules/gincana/session.js` (2349 bytes): screens, publications, acquireScreen, newScreen, openScreen, pending, refreshScreens
- `src/modules/gincana/startup.js` (2327 bytes): initializeData
- `src/modules/gincana/ui.js` (16947 bytes): short, stamp, buildScreen, form, v2
- `src/prefixCommands.js` (1410 bytes): PREFIX, commands, parsePrefixCommand, handlePrefixCommand
- `src/services/chatPrompt.js` (2053 bytes): askInChat, userError
- `src/services/gincanaService.js` (7198 bytes): cleanName, normalizeName, parseUserId, getEvent, activateEvent, findTeam, createTeam, deleteTeam, updateMember, pointAmount, changePoints, teamPoints, ownTeam, leaveTeam, validateMember
- `src/services/gincanaStore.js` (1759 bytes): readEvents, changeEvents
- `src/services/guildConfig.js` (2602 bytes): readGincanaConfig, setGincanaConfig, resetGincanaConfig, isOwner, isGincanaAdmin, requireGincanaAdmin
- `src/services/jsonStore.js` (1412 bytes): atomicWriteJson, jsonStore
- `src/services/panels.js` (4176 bytes): row, text, container, separator, decoratedContainer, footer, payload, customId, button, newSession, getSession, privateError
- `scripts/check.js` (694 bytes): entrada/configuração/testes
- `scripts/gincana-diagnose.js` (1009 bytes): entrada/configuração/testes
- `tests/gincana-phase-a.test.js` (4678 bytes): entrada/configuração/testes
- `tests/gincana.test.js` (55342 bytes): entrada/configuração/testes
- `package.json` (494 bytes): entrada/configuração/testes
- `package-lock.json` (11708 bytes): entrada/configuração/testes
- `.gitignore` (42 bytes): entrada/configuração/testes

SHA-256 completos em evidencias/inventario.json. Os 45 testes anteriores foram preservados.

## Contratos caracterizados

- configuração começa desativada, é isolada e reconhece somente os donos'
- equipes, nomes com espaços, líder, exclusividade, pontos e remoção'
- comandos e painel compartilham dados; comandos desativados não escrevem'
- config CV2 ativa, desativa e impede administradores comuns de configurar'
- solicitação privada coleta nome no chat, pode cancelar e trata timeout'
- dados persistidos mantêm formato anterior e alterações são atômicas'
- cargo e ID são configurados no chat com revalidação de autorização'
- remoção por comando exige confirmação e mantém a mensagem em CV2'
- números seguem a criação, nomes continuam válidos e exclusão não reutiliza número'
- membros e líderes recebem painel próprio; admin tem precedência'
- saída tem confirmação visível, cancelamento e só remove o próprio usuário'
- visualização e ranking privados funcionam; painel antigo não preserva acesso admin'
- layout usa um separador, ícone à direita, rodapé compacto sem foto e limites CV2'
- ajuda navega catálogo → administração → gincana e permite voltar'
- whitelist migra all, aceita multicanais, herda threads e mantém bypass exclusivo da gincana'
- config adiciona conjuntos sem substituir, remove apagados e confirma restrição vazia'
- canal revogado bloqueia painel antigo e ajuda/ping continuam independentes'
- ranking puro pagina 25 equipes em 10/10/5 e 50 membros em cinco páginas'
- ranking público é estático e duas pessoas abrem sessões privadas independentes'
- pontos por integrante, bônus fixo, clique duplo e snapshot obsoleto'
- missão só premia uma vez, limite de vencedores e ciclo do evento bloqueiam pontos'
- migração é idempotente e preserva IDs, números, pontos, liderança e canais após releitura'
- modais CV2 validam token, evento e reenvio; formulários paralelos não trocam add/remover'
- reenvio do mesmo comando de pontos e cliques concorrentes não duplicam transação'
- estorno compensa sem apagar histórico e não pode ser aplicado duas vezes'
- formulários, seletores e todas as telas respeitam limites reais com lotação máxima'
- migração de arquivos v1 cria backup antes de gravar e mantém saldos sem inventar histórico'
- operações concorrentes no único processo não perdem lançamentos e falha em um integrante rejeita tudo'
- membro não administra com botões falsificados; canal e mensagem são vinculados à sessão'
- correção explícita de prêmio preserva registro único e histórico auditado'
- redefinir configurações pede confirmação, preserva competição e é restrito aos donos'
- após encerrar, criar evento por modal seleciona nova preparação sem bloquear novas equipes'
- painel de evento encerrado tem IDs únicos e respeita limite CV2'
- configuração só aplica ao salvar, descarta rascunho e recusa sobrescrever outra sessão'
- JSON UTF-8 com BOM é legível sem alterar o arquivo original'
- publicação pode repetir após falha e não duplica após sucesso'
- comando de integrante recusa gravar no evento antigo após troca durante consulta'
- ações simultâneas no mesmo painel são recusadas sem trocar a confirmação'
- seletor de membro tem token próprio e não pode ser reaproveitado após voltar'
- editar evento e missão preenche valores atuais no formulário'
- datas ambíguas, sem fuso e dias inexistentes são recusados'
- histórico sem evento dá erro legível e menções incompletas não viram IDs'
- matriz das telas em todos os estados mantém IDs únicos e limites de componentes'
- missão estornada deixa de exibir prêmio ativo na tela'
- falha de auditoria avisa uma vez por confirmação sem repetir pontuação'
