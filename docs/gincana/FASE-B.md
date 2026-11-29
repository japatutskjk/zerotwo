# Entrega — Fase B: Fundação transacional

Status: FEITA no escopo B. Produto 4.0 parcial; fases C–L pendentes.

## Arquivos alterados

- src/services/jsonStore.js: serialização por arquivo, transaction, validação, snapshots, flush/rename e eventos pós-commit.
- src/services/gincanaStore.js: adaptador transacional, baseline, ledger, versões e outbox atômica com saldos.
- src/services/guildConfig.js: versão e deduplicação compatível.
- src/modules/gincana/{migration,startup,operationContext,commands,pointsService,interactionRouter,configDraft,auditService}.js: integração com runtime legado, IDs e entrega durável.
- src/index.js: consumidor da outbox no ready, preservando intents e inicialização com lock.
- Novos módulos src/modules/gincana/{integrity,instanceLock,backupService,foundationMigration,verifyService,outboxService}.js.
- Novos scripts scripts/gincana-{maintenance,verify,migrate,backup,restore,archive}.js.
- tests/gincana-phase-b.test.js: 21 testes; package.json inclui a nova suíte.
- docs/gincana/{PROGRESS,REQUISITOS,DECISOES,BACKUP,ALTERACOES,FASE-B}.md e evidencias/fase-b/*.
- data/config.json e data/gincanas.json: metadados da migração e backups verificados em data/backups; sem mudança de saldos/equipes/histórico anteriores.

Não houve mudança em .env, package-lock.json, dependências, contrato original/canônico ou nas duas suítes anteriores.

## Verificações executadas

- npm.cmd run check => exit 0.
- npm.cmd test com KYOTA_TEST_ROOT no workspace => exit 0, 75 aprovados, 0 falhas, 0 ignorados.
- node --check scripts/gincana-*.js (cada arquivo individualmente) => exit 0.
- node scripts/gincana-verify.js => exit 0, ok true, 2 eventos, zero erros/avisos.
- node scripts/gincana-migrate.js --apply => exit 0, changed true, backup prévio.
- node scripts/gincana-migrate.js --dry-run após aplicação => exit 0, changed false.
- node scripts/gincana-restore.js --backup data/backups/pre-v2-foundation-1794450700533-2676e6eb --dry-run => exit 0; nenhum restore real aplicado.
- Comparação backup manual x dados atuais => legado preservado, compatibilidade-real.json.

Cobertura B: concorrência entre guilds, timeouts de espera/execução, rollback sem commit, validação e append-only, aliases idempotentes, ledger/outbox no mesmo commit, lock/heartbeat/PID obsoleto e segundo processo recusado, backup/restore/checksum, migração dupla e dry-run, retenção união, crash antes do rename, journal parcial e recuperação antes de backup, retry/restart outbox, handler desconhecido, referências órfãs/saldo divergente e cópia histórica íntegra.

As 54 verificações anteriores continuam cobrindo gramática ky., cálculo individual/bônus, eventos, missões, UI/CV2, ACL de dono/admin/líder, whitelist multicanal, thread, revogação de painel, ajuda e migração. Primeira execução com Temp padrão encontrou EPERM; reexecuções no workspace passaram. Erros descobertos no verificador e recuperação da manutenção foram corrigidos e cobertos antes da entrega.

## Comandos adicionados/ajustados

Sem novos comandos Discord ou slash. Prefixo ky. preservado. Ferramentas de manutenção listadas em BACKUP.md; mudanças exigem --apply. Auditoria e anúncios existentes usam outbox persistida; cargos/canais ainda não são provisionados.

## Migração/backup

Dois eventos reais migrados sob lock, com backup manual e pré-migração. IDs, números fixos, participantes, liderança, saldos, registros e configuração anteriores foram comparados sem expor conteúdo. Restore efetivo somente nas fixtures. Não houve anúncio retroativo, startup do bot ou poda de backup real.

## Testes manuais no Discord

NÃO REALIZADOS. Intents do Portal, permissões reais, aparência desktop/celular e entrega em rede continuam sem certificação ao vivo.

## Pendências/riscos e próxima fase

JSON de instância única e OneDrive; recuperação externa limitada e repair_required para incerteza; não há Git/HEAD nesta pasta, portanto não houve branch, commit ou push. Não existe garantia de atomicidade entre Discord e JSON. Verificação offline não comprova existência/hierarquia de cargos/canais.

Próxima fase recomendada: C — Equipes e recursos Discord, com provisionamento/reconciliação e testes de acesso. D–L permanecem pendentes. Não avançar automaticamente.
