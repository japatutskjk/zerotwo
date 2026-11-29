# Fase H — Scheduler e anúncios

Fase executada: H — Scheduler e anúncios. Status: FEITA em implementação/testes automáticos; homologação Discord pendente. **Final: 330/330 (271 anteriores + 59 H), zero falhas**, com sintaxe/verificador/dry-run aprovados. Escopo: somente H e integração necessária aos fluxos existentes. Testes manuais Discord NÃO REALIZADOS. Sem startup, jobs/publicações/importações reais, migração aplicada, restauração, poda, commit ou push.

## Scheduler persistente e política de execução

- Jobs no mesmo documento transacional do evento, com UUID, guild/evento/missão, type, dueAt UTC, idempotencyKey, geração do calendário, clock, actor, tentativas, próximo retry, estado e instantes. Tipos executáveis: mission_open, mission_close, mission_reminder e announcement. Nenhum tipo vazio de voz/minijogo é criado.
- Scheduler de instância única integrado ao ClientReady, tick de 10s, limite 25 tarefas por rodada, ordenação por vencimento, trava contra ticks concorrentes e timers injetáveis. Sem setTimeout longo para dias/semanas. Usa o lock/JSON B; não é banco distribuído.
- Claim persistido antes de executar. Estado da missão, conclusão do job, chave job:<UUID>, ledger e intenção pública são gravados no mesmo commit. Falha não abre parcialmente nem concede pontos. Cinco tentativas com backoff, depois repair_required; retentativa operacional exige revisar/reprogramar o plano. Claim de quinta tentativa recupera para revisão em vez de tentar uma sexta.
- Boot recupera somente jobs processing existentes. Não transforma calendários, scheduled G antigo, importações Myroth ou datas do passado em novas tarefas. Scheduler começa desligado por padrão; dono ativa e staff confirma cada plano. Campos G/legados e IDs foram preservados.
- Revalida edição corrente, configuração global, estado e relógio imediatamente antes da execução, inclusive depois do claim. Desativação/troca de edição/pausa durante esse intervalo não grava uma operação de negócio vazia que impediria a retomada correta.
- Abertura exige missão scheduled e edição running, gabaritos configurados e janela válida. Abertura com mais de 5min de atraso é descartada; não inicia missão retroativamente. Fechamento faz encerramento seguro, sem avaliar, consolidar classificação ou pontuar. Janelas vencidas nunca são reabertas automaticamente.
- Lembretes são criados 30min antes da abertura/fechamento quando ainda futuros na confirmação. Cada fase tem chave própria. Se mais de 5min atrasado ou alvo sem utilidade, descartar. Texto indica aproximadamente 30min e o prazo efetivo.
- Anúncio avulso agendado permite atraso de até 1h dentro de expiresAt; fora disso fica skipped. Tarefa done de anúncio significa intenção enfileirada, não entrega no Discord. O painel mostra a fila de publicação separadamente.
- Reprogramar cancela a geração anterior e guarda seus registros/IDs, sem apagar missão ou prêmios. Jobs terminados não voltam a pendentes. Fechar/cancelar missão ou finalizar/arquivar edição cancela tarefas e desativa o plano; reabrir edição não rearma jobs nem troca de fuso ressuscita tarefa em revisão.

## Relógios, calendário e fuso

O dono salva timeZone IANA, default America/Sao_Paulo. Entrada aceita ISO com offset/Z (instante absoluto) ou YYYY-MM-DD HH:mm (calendário local desse fuso). Datas impossíveis e horários DST inexistentes/ambíguos são recusados; ISO explícito resolve ambiguidade. Persistência UTC, texto público no fuso configurado; independe do fuso do host.

clock=remaining (UI: pausavel): pausa de evento/missão/manutenção captura remainingMs. Retomada desloca dueAt, janela da missão e validade de lembretes pelo mesmo intervalo, preservando duração. Uma missão que já estava pausada não é retomada só por encerrar manutenção. Na retomada de missão, validar o prazo restante, não o horário antigo já vencido.

clock=calendar (UI: calendario): conserva o instante UTC durante pausa; ao retomar, aplicar política de descarte de aberturas/lembretes vencidos, sem simular o período offline.

Mudança do fuso recalcula planos locais futuros ativos e anúncios locais; ISO explícito fica fixo. Se produzir janela passada/inválida, cancelar tarefas e sinalizar reviewRequired para nova confirmação. Relógio remaining que já está pausado conserva duração em vez de saltar por mudança de fuso. Plano cancelado, finalizado ou em revisão não é reativado. A staff também pode reprogramar calendário explicitamente; missão iniciada preserva a abertura e permite ajustar somente fechamento.

**Desativar scheduler não equivale a pausar o tempo:** as janelas continuam decorrendo e podem expirar. Para conservar cronômetros pausáveis, usar pausa da edição/missão ou manutenção. Scheduler desligado não apaga tarefas. Limite 500 tarefas ativas por edição; histórico é preservado, sem poda automática.

## Anúncios e templates

- Configuração do dono: anúncios automáticos desligados por padrão, canal já existente de Publicações e logs, fuso e templates em Automação com rascunho/Salvar. Editar título até 100 e texto até 1500, somente {event}, {mission}, {deadline}, {detail}, {team}; recusar variáveis de gabarito/resposta/objetos internos.
- Modelos/eventos reais: abertura/encerramento de inscrições, início de evento, abertura/lembrete/encerramento de missão, resultado confirmado, alteração real de líder/vice, finalização e prêmios realmente registrados. Inscrição autorizada com abertura futura cria job no horário, sem anúncio antecipado. Não anunciar criação/importação/boot como se fossem abertura.
- Resultado usa classificação registrada; prêmio usa novos awards fixos e equipe, sem respostas/justificativas privadas. Empate de campeão Myroth não é resolvido ficticiamente aqui. Viradas permanecem no motor E e seu cooldown de 10min, sem substituir o comparador ou duplicar aquele mecanismo.
- Anúncio manual explícito da staff funciona mesmo com automáticos desligados. Texto público é revisado em confirmação privada; é uma autorização de publicação, não um lugar para gabaritos. Defaults/variáveis são sanitizados e toda publicação usa allowedMentions parse vazio. Templates futuros valem quando a intenção é criada; conteúdos já enfileirados permanecem imutáveis para auditabilidade.
- Novo handler announcement na outbox B: EmbedBuilder separado de CV2, nonce/marcador por guild/evento/chave, claim antes do POST, confirmação do messageId, retry_after/backoff e no máximo cinco falhas. Resposta perdida procura mensagem própria por marcador antes de repetir. Incerteza antiga sem prova vira repair_required; não recriar cegamente. Canal ausente mantém waiting_config sem consumir tentativas HTTP; o dono pode salvá-lo dentro da validade. Depois de vinculado, canal mudado pede revisão, não publica no anterior silenciosamente.
- Validade, edição, manutenção, política e estado da missão são conferidos novamente antes do envio; lembrete de geração substituída é descartado. Anúncios já vencidos ou de edição não corrente não são enviados. Manutenção/pausa segura a fila e ela só retoma se ainda útil.
- Compatibilidade: publicações legadas de início/final continuam quando automáticos H estão desligados; se H estiver ativo, usar o novo template sem enviar também o anúncio antigo. Painéis G/F e C continuam com suas filas e políticas; manutenção suspende publicações G e bloqueia botões de participação F.

## Manutenção e compatibilidade de segurança

A staff usa manutenção com justificativa privada e confirmação, sem alterar a FSM da edição para uma transição inválida. Preservar pausas próprias de missão/evento. Bloquear entregas, avaliação/pontos, mudanças competitivas e inscrições; congelar divulgação do ranking, preservando dados e last snapshot. Auditoria/histórico, consulta da staff, configuração de dono e retomada continuam disponíveis.

Saída real observada do servidor é exceção de limpeza interna, não poder de usuário: remove vínculo/líder/vice e mantém saldo mesmo durante manutenção. Inscrição da pessoa fica ineligible, libera vaga e não promove a fila até retomar; C/F não podem perder esse evento por causa da manutenção. Nenhum registro histórico de edição encerrada é reescrito. Automação de voz/minijogos futuros I/J deverá usar a mesma trava; não foi simulada interrupção de motor inexistente.

## Comandos e fluxo no Discord

1. Dono: ky.config gincana → Automação. Ativar scheduler e/ou anúncios automáticos, ajustar fuso/modelos, clicar Salvar alterações. Canal é salvo em Publicações e logs. Admin operacional não altera essa política.
2. Staff: ky.gincana anuncios, ky.gincana automacao ou ky.gincana agendamentos abre entrada pública sem dados sensíveis → botão de sessão privada. Consulta tarefas, tentativas, prazos, erros e entrega confirmada/pendente.
3. Programar missão → escolher missão → Programar/reagendar → datas e pausavel/calendario → revisar e Confirmar. Também há atalho Automação no painel privado da missão G. Configure os gabaritos G primeiro. Agendar antigo da G registra estado/janela; a execução automática requer este plano H confirmado.
4. Anúncio agora ou Agendar anúncio → texto público/data/relógio → confirmação privada. Cancelar tarefa/plano preserva histórico. Cancelamento recusa tarefa alterada ou terminal; confirmação de missão não pode ser reaproveitada em outra.
5. Pausar para manutenção/Retomar operação → motivo privado → confirmação. Pausa comum da edição continua via evento pausar/retomar, e pausa de missão via seus controles. Desativar globalmente não zera dados e não reabre janela vencida.

Sessões hs1 ligadas a autor/guild/canal/edição e TTL; modal com token/10min, revalidação de humano atual/staff e contexto de missão/fuso/calendário. IDs de componentes não autorizam nada. Tarefas em 10 por página, footer textual/ícone quando disponível, CV2 separado de embeds. Navegação/consulta de um usuário não edita o anúncio público.

## Arquivos de implementação

Novos:
- src/modules/gincana/announcementsService.js
- src/modules/gincana/announcementState.js
- src/modules/gincana/automationConfig.js
- src/modules/gincana/schedulerIntegrity.js
- src/modules/gincana/schedulerPanels.js
- src/modules/gincana/schedulerService.js
- src/modules/gincana/schedulerState.js
- src/modules/gincana/schedulerTransitions.js
- src/modules/gincana/scheduleTime.js
- tests/gincana-phase-h.test.js

Alterados:
- package.json
- src/commands/utilitys/ajuda.js
- src/commands/utilitys/config.js
- src/commands/utilitys/gincana.js
- src/index.js
- src/modules/gincana/access.js
- src/modules/gincana/auditService.js
- src/modules/gincana/commands.js
- src/modules/gincana/configDraft.js
- src/modules/gincana/eventService.js
- src/modules/gincana/integrity.js
- src/modules/gincana/leadershipService.js
- src/modules/gincana/missionDomain.js
- src/modules/gincana/missionEngine.js
- src/modules/gincana/missionPanels.js
- src/modules/gincana/missionPublication.js
- src/modules/gincana/outboxService.js
- src/modules/gincana/provisioningService.js
- src/modules/gincana/rankingService.js
- src/modules/gincana/registrationService.js
- src/modules/gincana/teamService.js
- src/modules/gincana/verifyService.js
- src/services/gincanaService.js
- src/services/gincanaStore.js
- src/services/guildConfig.js

Documentos: este FASE-H, PROGRESS, REQUISITOS, DECISOES, BACKUP e ALTERACOES. Evidências em evidencias/fase-h/: inventários/snapshots antes/depois, comparação, diff completo, hashes reais, baseline, regressão, testes H e finais. Progresso G preservado. Sem repositório Git/HEAD; git diff --no-index é revisão local, não branch/commit/push.

## Verificações e limites

Baseline 271/271 e sintaxe aprovados. Regressão inicial 271/271. H inicial 44/44, ampliado 54/54; limpeza durante manutenção 2/2; reabertura sem rearmar planos 2/2; canal ausente aguardando configuração 1/1. Integrados intermediários 327/327 e 329/329. Final: **330 testes aprovados, zero falhas/skips/cancelados (271 anteriores + 59 H)**, em PROGRESS.md/testes-finais.txt. Nenhum teste anterior, helper, script ou lockfile removido/adaptado; sem dependência/intent/slash novo.

Verificação dos dados reais somente leitura e migrate dry-run: dois eventos válidos, sem mudanças, hashes idênticos. Sem startup do bot, ativação de calendário/seed, mensagem real, backup/restore/poda ou push. Novos campos opcionais já são cobertos pelo backup JSON B; evidências G permanecem nas cópias verificadas. Scheduler não concede prêmios nem inventa tempo/presença offline.

**Discord manual NÃO REALIZADO.** Testes usam JSON isolado, clocks/timers e mocks HTTP. Homologar desktop/celular, permissões, rollout e latência em servidor de teste com backup. Discord/JSON não são transação distribuída; recuperação normal do mesmo estado usa chave/claim/marcador, não promessa universal de exactly-once. Restore de snapshot antigo exige revisar pendências e mensagens externas antes de reativar o scheduler, pois o Discord pode estar à frente do backup. Incerteza antiga sem prova pede intervenção, nunca sucesso falso.

Próxima fase: **I — Voz e Arena** (presença 5×20, incerteza offline, representantes e arbitragem humana), somente após autorização. J/K/L continuam pendentes.
