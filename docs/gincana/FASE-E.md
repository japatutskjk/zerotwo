# Entrega — Fase E: Pontos e ranking ao vivo

Fase executada: **E — Pontos e ranking ao vivo**.
Status: **FEITA no escopo E**, verificação automatizada. Produto 4.0 parcial; F–L pendentes. Nenhum push.

## Alterações verificadas

- Placar público permanente por guild/evento, CV2 top 10, pódio, diferenças para líder e movimento de posição comprovado pelo snapshot anterior. Mostra evento/status, equipes/participantes, atualização UTC, ícone à direita quando disponível e rodapé textual de atualização automática.
- Primeira publicação cria uma mensagem; alterações seguintes editam o mesmo ID. Persistem channelId/messageId, desiredVersion/renderedVersion, lastSuccessAt, pendingError, snapshot e histórico de posição. Estado vazio tem texto próprio e o ranking por comando continua consultável quando a API falha.
- Gatilho e intenção scoreboard_render são persistidos no mesmo commit dos pontos/ledger. Pontos, bônus, missão/prêmio/estorno, entrada/saída/transferência, equipes e estado da edição invalidam o placar. Metadados de recursos/entregas privadas não criam atualização de saldo fictícia.
- Fila por evento com exclusão de renderização simultânea, coalescência e debounce default 2s (1/2/3s configuráveis pelo dono). Trabalhador reage ao pós-commit e agenda o próximo vencimento; relógio/timers injetáveis permitem testar sem sleep. Versões não regridem; se ocorrer commit durante PATCH, fica nova pendência para publicar o estado mais recente.
- Recuperação no boot (inclusive JSON restaurado mais antigo que a mensagem Discord), retry exponencial limitado, respeito ao retry_after exposto e alerta genérico à staff ao exigir reparação. Novas mutações não liberam reparação nem zeram o orçamento de falhas. Saldo nunca depende do sucesso da publicação.
- POST de resultado incerto guarda claim antes do envio e tenta reconciliar últimas mensagens próprias pelo marcador e nonce. Nonce/marcador incluem guild, evento e geração, evitando colisões de IDs legados iguais entre servidores. Incerteza antiga sem prova não cria outra mensagem cegamente; pode vincular ID existente com propriedade comprovada.
- Mensagem comprovadamente apagada pode ser recriada após confirmação de Reparar, com nova geração/nonce. Canal apagado pode ser reconfigurado e reparado. Se a mensagem anterior ainda existe em canal saudável, mudar de canal é recusado para evitar duas mensagens ativas; conservar o canal original ou remover conscientemente a anterior antes de mover. O bot não apaga mensagens como compensação.
- Congelamento manual e durante pausa configurável conservam a última classificação publicada. Transações permanecem auditadas; ao liberar, renderiza o último estado. Visões públicas/consultas de classificação não-admin usam snapshot; staff em privado consulta os dados atuais. Consultas pessoais da própria equipe mantêm sua finalidade. Não se cria virada artificial ao descongelar.
- Anúncio só em troca efetiva de primeiro lugar, cooldown de 10 min, por outbox com nonce/sem pings. Bootstrap e congelamento não geram anúncio de salto; anúncio que deixou de corresponder ao líder atual ou cuja política foi desligada é descartado. Importação futura da F não foi implementada nesta rodada.
- Botão Ranking completo abre sessão efêmera independente por autor, guild/canal e evento, sem TTL do placar público depender de sessão de uma pessoa. 10 itens/página; 25 equipes em 3 páginas e 50 integrantes em 5. Contexto/filtros preservados; navegação privada não edita o placar compartilhado. IDs públicos sb1 e sessões sr1 são versionados.
- Filtros gerais, equipe, participante atual, dia no fuso configurado (default America/Sao_Paulo) e bônus por missão somente quando comprovados. Dia mede variação líquida auditada, inclusive estorno/vínculos; missão usa prêmio/compensação identificável e não mistura dois prêmios na mesma transação. Baseline e lançamentos insuficientes não viram pontuação inventada. Não há filtro fictício por fase sem registros de fase.
- Desempate individual corrigido para comparação numérica segura por BigInt, sem Number em snowflakes. Equipes continuam total decrescente/número fixo crescente. Usuário sem equipe mantém saldo no evento, mas não entra no ranking individual de participantes atuais e o legado continua recusando novos pontos para pessoa sem equipe.
- Ajustes manuais por comando/modal agora exigem motivo de 1–400 caracteres em fluxo privado e confirmação de impacto. Prefixo com quantidade ao final permanece aceito; bônus também admite motivo opcional entre aspas. Nenhum ponto muda antes da confirmação. Resultado por integrante, bônus fixo, saldo negativo e tudo-ou-nada preservados.
- Motivo fica no ledger com indicação privada e é redigido na auditoria pública. Histórico da staff é efêmero e mostra autor/origem/instante, antes/depois e motivo. Legado sem instante não recebe horário inventado. Estorno aceita transactionId exibido, ID antigo ou operationId, resolve o mesmo original e bloqueia segunda compensação por outro alias; não apaga transação anterior.
- Política protegida de canal, debounce, congelamento ao pausar e anúncios só por dono em rascunho/Salvar. Publicar/atualizar/reparar/fixar/congelar são operações de staff. Fixar só informa sucesso após resposta da API; falta de permissão não produz sucesso falso.

## Arquivos alterados/criados

Novos:
- src/modules/gincana/scoreboardService.js
- src/modules/gincana/scoreboardState.js
- src/modules/gincana/scoreboardInteractions.js
- src/modules/gincana/rankingFilters.js
- tests/gincana-phase-e.test.js
- tests/helpers/scoreboardDiscord.js

Alterados:
- src/services/gincanaStore.js e guildConfig.js; src/index.js.
- src/modules/gincana/rankingService.js, pointsService.js, confirmations.js, interactionRouter.js, commands.js, ui.js, leadershipPanels.js, auditService.js, configDraft.js, integrity.js e verifyService.js.
- src/commands/utilitys/gincana.js, config.js e ajuda.js.
- tests/gincana.test.js e tests/gincana-phase-a.test.js: adaptações explícitas às duas mudanças obrigatórias, descritas abaixo.
- package.json; documentos PROGRESS.md, REQUISITOS.md, DECISOES.md, BACKUP.md, ALTERACOES.md, FASE-E.md e evidencias/fase-e/*.

Sem dependência nova, slash command ou alteração de package-lock.json/.env/tokens. Snapshot anterior e diff local completo preservam o conteúdo de código/testes antes da rodada para revisão.

## Compatibilidade e testes anteriores

131 testes anteriores foram mantidos; nenhum caso foi apagado. A expectativa lexicográfica da caracterização A foi corrigida para a regra numérica explicitamente prevista na decisão 7. No teste original de integração, quatro fluxos de ajuste passaram a preencher motivo privado, e o teste de modal observa a resposta efêmera; foram preservadas as verificações de saldo, impacto, duplicação, token/evento e aviso de auditoria. B/C/D e lockfile permanecem byte a byte iguais. O primeiro ensaio integrado registrou 130/131 por um fluxo antigo ainda sem o passo do motivo; o fluxo foi adaptado, mantendo a mesma asserção de saldo. Evidência anterior/diff permite verificar que não se ocultaram falhas removendo testes.

## Comandos adicionados/ajustados

1. Dono: ky.config gincana → Ranking ao vivo → escolher canal/espera/políticas → Salvar alterações.
2. Staff: ky.gincana ranking publicar (uma vez por edição); depois as atualizações são automáticas.
3. Manutenção: ky.gincana ranking atualizar; ranking reparar [ID da mensagem existente]; ranking fixar; ranking congelar; ranking descongelar. Reparar exige confirmação.
4. Consulta preservada: ky.gincana ranking [equipes|membros|equipe <nome/número>]. Placar permanente → Ranking completo abre visão privada com filtros.
5. Pontos: ky.gincana pontos add|remover <alvo> <quantidade> mantém quantidade ao final e abre justificativa privada/impacto/confirmação. Modal de pontuação inclui motivo obrigatório.
6. Bônus: ky.gincana pontos bonus|bonusremover <equipe> <quantidade> ["motivo"]. Se fornecido, motivo vai preenchido para revisão privada; não dispensa confirmação.
7. Histórico: ky.gincana pontos historico [equipe|@pessoa], privado para staff. Estorno: ky.gincana pontos estornar <transactionId|ID legado>, com motivo e confirmação privados.
8. ky.ajuda atualizado. Nenhum comando slash.

## Migração/backup

Nenhuma migração de dados reais foi necessária. Campos opcionais de scoreboard surgem ao publicar a edição; defaults de configuração são de leitura. Não houve startup do bot, POST Discord real, restore, poda ou escrita de saldos reais por esta rodada. Verificador real aprovado para 2 eventos e migração dry-run changed false. Hashes antes/depois de config.json/gincanas.json conferidos sem publicar conteúdo. Testes usam KYOTA_DATA_DIR isolado no workspace.

## Verificações realizadas

- Baseline npm.cmd run check => exit 0; npm.cmd test => exit 0, 131 aprovados.
- npm.cmd run check final => exit 0.
- npm.cmd test final => exit 0, **164 aprovados, 0 falhas, 0 ignorados** (131 mantidos/adaptados + 33 E).
- node --check tests/gincana-phase-e.test.js e tests/helpers/scoreboardDiscord.js => exit 0; módulos src cobertos pelo check.
- node scripts/gincana-verify.js => exit 0, ok true, 2 eventos, sem erros/avisos.
- node scripts/gincana-migrate.js --dry-run => exit 0, changed false.
- node scripts/gincana-diagnose.js => exit 0; Portal/intents continuam com diagnóstico de modo degradado, sem fingir teste real.
- git diff --no-index em snapshots de fontes/testes antes/depois => diferenças esperadas em alteracoes.patch. Pasta ainda não tem Git/HEAD, branch ou commit.

Os 33 testes E cobrem mesma mensagem, 20 mutações agrupadas/debounce, render em andamento/versão nova, atomicidade e rollback, POST perdido/nonce/claim/reinício, reparação de mensagem/canal e vínculo por prova, 403/429/backoff/limite/alerta, congelar/pausar/descongelar, viradas/cooldown/bootstrap/toggle/sem pings, pin e mensagem alheia, snowflakes seguros, motivo/compensação/aliases, filtros de missão/dia/fuso/baseline, worker pós-commit com relógio/timers injetados, duas sessões independentes, 50 integrantes/5 páginas, revogação de whitelist, configuração/Salvar, confirmação de reparo, renderedVersion, isolamento entre guilds e ícone/footer/limites CV2. As saídas iniciais e finais permanecem nas evidências.

## Testes manuais no Discord

**NÃO REALIZADOS.** Não certifiquei aparência desktop/celular, hierarquia/permissões de produção, latência real ou comportamento da API fora dos mocks. O bot não foi iniciado para fazer publicações reais.

## Pendências/riscos e próxima fase

- Quase em tempo real depende de debounce/fila e API. Não há garantia de latência instantânea, entrega exatamente uma vez em qualquer falha, nem censo de membros offline sem intent. Limitações JSON instância única/OneDrive da B continuam.
- Após criação de resultado incerto sem prova fora da janela de nonce/busca limitada, manter repair_required e revisar; informar ID próprio comprovado pode vincular a mensagem. O bot não duplica cegamente nem exclui mensagens para compensar.
- Canal saudável não é movido enquanto a mensagem anterior existir. É necessária ação consciente sobre a mensagem anterior; canal removido já permite rebind mediante confirmação. Warning usa canal de auditoria e viradas usam publicação; sem configuração de cada canal, não se inventa entrega.
- Congelamento afeta publicação/consultas de classificação de não-admin. Visões privadas de staff e consultas pessoais da própria equipe continuam com sua finalidade. Não altera regras de pausa da pontuação.
- Recortes de dia/missão são variações comprovadas, não ranking absoluto da fase; fase sem dados não é oferecida. Dados de presença/competição/fraude não são inferidos.
- F–L e pendências globais de configuração/privacidade legada continuam rastreados. Avaliação/anexos/premiações completas são G. Não importar Myroth, criar jobs, inscrições ou voz nesta rodada.

Próxima fase recomendada: **F — Ciclo da edição e inscrições**, somente em nova rodada autorizada.
