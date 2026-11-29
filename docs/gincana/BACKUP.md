# Backup, migração e restauração — Fase B

As ferramentas usam KYOTA_DATA_DIR ou data/ e aceitam --data-dir CAMINHO. Sem --apply, mudanças são dry-run. Execute manutenção de escrita com o bot parado: o lock recusa outro escritor. Não contorne um lock vivo apagando-o manualmente.

## Comandos

- node scripts/gincana-verify.js: verificação somente leitura, exit 1 quando houver erro.
- node scripts/gincana-migrate.js --dry-run: planeja sem backup/escrita.
- node scripts/gincana-migrate.js --apply: backup, journal, migração e remoção do journal após sucesso.
- node scripts/gincana-backup.js --apply: backup verificado do par config.json/gincanas.json.
- node scripts/gincana-backup.js --apply --prune: backup e retenção explícita. Mantém a UNIÃO dos últimos 20, dos menores de 14 dias e dos pinned. Cópias desconhecidas/inválidas não são excluídas.
- node scripts/gincana-restore.js --backup CAMINHO --dry-run: verifica hashes e semântica sem restaurar.
- node scripts/gincana-restore.js --backup CAMINHO --apply: guarda backup pre-restore pinned, cria journal e restaura o par. Boot e manutenção recuperam journals antes de escrever.
- node scripts/gincana-archive.js --guild ID --event ID --apply: cópia verificada de edição finished/archived; não remove ledger ativo nem sobrescreve arquivo histórico divergente.

## Garantias e limites

Manifesto registra data UTC, presença, bytes e SHA-256 de cada arquivo. Restore rejeita corrupção e inconsistência. Arquivos individuais usam temporário+fsync+rename com retry limitado; o par usa journal para recuperação. Isso não é transação distribuída nem garantia de hardware/OneDrive. Não editar journals ou backups para forçar aceitação. Cópias pre-restore são fixadas para não serem podadas durante recuperação.

Backups em data/backups estão ignorados pelo Git. Não incluem .env. A implementação não envia cópias para serviço externo. Recomenda-se copiar backups verificados para armazenamento não sincronizado; nenhuma movimentação foi feita nesta rodada. A poda só acontece com --prune explícito, não no boot.

## Operação real desta rodada

- Backup manual: data/backups/manual-1794450449206-3ca72cbe.
- Backup pré-migração: data/backups/pre-v2-foundation-1794450700533-2676e6eb.
- Migração aplicada: 2 eventos, conteúdo legado preservado; verificador aprovado e segunda migração sem alteração.
- Restore real: apenas validação dry-run. Restore efetivo e recuperação de journal testados em diretórios isolados.
- Nenhum backup real podado ou modificado. Evidências em evidencias/fase-b/.

## Rodada C

Nenhuma migração, restauração, poda ou alteração de dados reais foi necessária. Novos metadados de recursos/intenção são criados nas operações de equipe autorizadas; boot não provisiona legado. As rotinas de backup/restore da B permanecem. O dry-run real segue changed false e o verificador aprovou os dois eventos. Antes de testar recursos em produção, usar o backup verificado com o bot parado; não contornar lock vivo. Testes C usam diretórios isolados e mocks, não arquivos reais.

## Rodada D

Sem migração/restore/poda de dados reais. Novos representantes, protocolos e solicitações são campos opcionais do evento; aparecem apenas nas ações autorizadas. Justificativas/respostas são privadas no produto, mas ficam no JSON/ledger/backups locais com a finalidade de revisão: tratar as cópias com o mesmo acesso restrito dos dados, não publicá-las como evidência. As evidências de teste usam somente dados fictícios e não incluem JSON real. Verificador real aprovado; dry-run changed false.

## Rodada E

Sem migração/restore/poda nos dados reais. scoreboards, snapshots públicos e fila são campos opcionais no mesmo documento dos eventos, criados somente quando a staff publica a edição. Backups devem incluir esse estado para retomar IDs/claims/versões; ao restaurar, iniciar com lock e recuperação da B, sem inventar mensagens entregues. Motivos detalhados são privados no produto e permanecem no ledger/JSON/backups locais: não publicar essas cópias. Hashes reais antes/depois e dry-run/read-only preservados em evidencias/fase-e/.

## Rodada F

Sem migração/restore/poda/importação nos dados reais. Inscrições, disponibilidade, consentimentos, prévia, sorteio, últimos vínculos Myroth, snapshots finais/revisões e tarefas/mensagens públicas estão no documento dos eventos; políticas de inscrição no config. Backup/restore B deve preservar ambos e IDs/claims/versões para recuperação. Na reabertura, manter snapshots anteriores; não editar hashes para forçar validação.

Disponibilidade, grupos e justificativas ficam privados no produto e presentes no JSON/ledger/backups locais: manter acesso restrito e não publicar essas cópias. CSV privado é mínimo e não é backup completo. Evidências contêm só fontes/testes fictícios e hashes dos arquivos reais, sem conteúdos de dados ou .env.

Antes de operações reais, usar backup verificado com bot parado e lock B. Se já houver inscrições F reais, não executar código antigo sobre esses documentos sem análise/restore compatível; rollback de código exige dados correspondentes e recuperação validada. Nenhuma restauração automática foi executada nesta rodada. Hashes antes/depois em evidencias/fase-f/dados-integridade.json; verificador e migração dry-run sem alterações.

## Rodada G — Evidências binárias

Backups de dados que contenham entregas G agora incluem os arquivos referenciados em evidence/<guild>/<event>/, com hashes/tamanhos no manifest v2. V1 sem evidências permanece compatível. Não tratar somente config.json/gincanas.json como backup completo quando houver anexos; URLs CDN temporárias não substituem os bytes arquivados. Manifest/integridade/caminhos são verificados e cópias com prova ausente/corrompida são recusadas.

Restore copia blobs validados antes do journal e troca dos JSONs; recuperação verifica arquivos locais, mantém safety backup e não sobrescreve evidência divergente silenciosamente. Arquivo ausente pode ser reposto do backup íntegro. Conflito de bytes precisa revisão; não remover/editar hashes para forçar aceite. Um backup safety do estado atual ainda precisa preservar suas outras provas: se houver dano não coberto no backup escolhido, recuperar os arquivos correspondentes antes de insistir no restore.

Respostas/avaliações/contestação, gabaritos derivados, provas e backups são dados privados. Proteger o diretório de dados (KYOTA_DATA_DIR pode apontar fora de pasta sincronizada) e cópias externas. Somente acesso efêmero revalidado expõe anexos pelo bot. Crash antes de commit pode deixar staging privado órfão; nenhuma poda foi implementada/executada. Arquivo referenciado não é removido automaticamente.

Verificação adicional de evidências integrada ao script verify. Testes G cobrem backup/restore e adulteração com dados/bytes fictícios isolados; B/C/D/E/F e seus testes preservados. Nenhum backup real, restauração, poda, migração aplicada ou dado privado alterado na rodada. Hashes reais antes/depois em evidencias/fase-g/dados-integridade.json.

## Rodada H — Jobs e anúncios

scheduledJobs, announcements e histórico/flag de emergência são campos opcionais no mesmo documento dos eventos. Backup JSON B os preserva junto de operationId, idempotencyKey, geração, dueAt/remainingMs, claim, tentativas e outbox. Backups binários G continuam necessários para evidências; nenhuma cópia real foi alterada/criada/podada nesta rodada.

Retomar o mesmo estado após crash recupera processing, revalida janela/política e não executa novamente um job concluído. Anúncio com resposta perdida usa marker/nonce para reconciliar; incerteza antiga sem prova exige revisão. Restaurar um snapshot antigo é diferente de reiniciar: o Discord pode estar à frente do backup. Manter scheduler desativado durante conferência de jobs/mensagens e só reativar planos úteis/autorizados depois da reconciliação; não prometer exactly-once externo a partir de backup regressivo.

Não editar status terminal/hash/operationId para forçar nova execução. Para novo calendário, cancelar/reprogramar via staff com confirmação. Finalizar/arquivar desativa planos; reabertura não os arma de novo. Manutenção preserva tempo pausável, histórico e dados; não é poda nem restauração. Motivos privados seguem no JSON/ledger/backups com acesso restrito.

Verificador real e migrate dry-run sem alterações; SHA-256 config/eventos idênticos em evidencias/fase-h/dados-integridade.json. Somente JSONs e mocks isolados foram usados nos testes. Nenhum startup, restore, envio real ou push.

## Rodada I — Presença e Arena

Campos opcionais voice/arena nos modelos engineVersion 2 ficam nas missions e no ledger JSON B, com provas/revisões, representatives/substitutions/history/rounds, decisões, awards/result e cronômetros. Backup JSON existente preserva esses dados e snapshots F os incluem; não há áudio/binário novo. Evidências G permanecem no mecanismo anterior. Provas/motivos/IDs são privados: restringir leitura de dados/ledger/backups.

Reiniciar não comprova minutos offline: observer invalida janela por epoch/gateway e Arena com rodada em andamento fica pausada conservando até último checkpoint; staff retoma explicitamente. Um restore regressivo também pode trazer premiação antiga como pendente enquanto Discord/organização estão à frente: manter operação/scheduler suspensos, verificar ledger/avisos/resultados antes de reabrir. Não editar award IDs, evidências append-only ou operationIds para forçar nova premiação; corrigir pelo fluxo auditado.

Observações a cada 10s ampliam JSON/ledger; aviso de tamanho >5 MiB continua ativo. Planejar backup/arquivamento verificado; nenhuma poda automática foi adicionada ou executada. Dados reais tiveram apenas verificação/hash/dry-run, sem migração aplicada, seed, restore, backup real ou publicação nesta rodada. Evidências isoladas em evidencias/fase-i/.

## Rodada J — Jogos e provas

Modelos opcionais engineVersion 3 nas missions incluem perguntas/gabaritos selados, inscrições/revogações, score/estágios/jogadas, entradas/histórico, cards/deck/drawCommitment/draws, votos e claimAttempts, clock/runtime, awards/result. Backup JSON B e snapshots F preservam esses campos; nenhum arquivo de áudio ou binário adicional foi criado. Evidências G continuam no mecanismo anterior.

Teste J criou, verificou e restaurou backup somente em diretório isolado, comparando cartelas/deck/sorteios/operações sem iniciar jogo ou conceder bônus. Boot/recovery depois de restaurar pausa sessões abertas para retomada consciente; não conta minutos offline nem altera edições encerradas. Restore regressivo exige conferir efeitos Discord e ledger antes de habilitar operação; prêmios externos já anunciados não desaparecem por rollback de JSON.

Cartelas/votos/IDs e provas nos JSON/ledger/backups são privados; restringir leitura do armazenamento. Manter histórico/operationId e compromisso do deck, não editar deck/cartela para repetir ou trocar sorteios. Correção pelo fluxo auditado, não apagar resultado. Checkpoints e jogos aumentam volume; arquivo >5 MiB avisa e deve ter planejamento de backup/arquivamento. Nenhuma poda/restore/backup real ou alteração em dados/segredos nesta rodada.

## Rodada K — Arquivos históricos, CSV e privacidade

recognition/sinais/recibos/autorizações e estatísticas/conquistas no snapshot permanecem no JSON/ledger. CSVs efêmeros não são copiados no backup; os recibos de exportação são. Arquivo K cria envelope+manifesto+cópias verificadas das evidências em gincana-arquivo/guild/edição/pedido. Edição/ledger ativos são mantidos. Caminhos recusam traversal/symlink; hashes e bytes são conferidos. maintenance verify inclui esses assets.

Backup passa a v3 somente quando arquivos K existem, copia/verifica assets antes de restauração JSON; v1/v2 continuam aceitos. Testes cobrem backup/restore e adulteração apenas em fixtures. Nenhum backup real foi criado/restaurado/modificado. Restore regressivo requer suspender entregas e reconciliar cargos/Hall/Discord antes de retomar; estado externo pode estar à frente do JSON.

Retenção configurável de CSV 1–30 dias, arquivo 30–3650 dias; execução manual pelo dono com confirmação e intenção auditada antes do unlink. Não apaga snapshots/ledger/evidência automaticamente. Arquivo não reduz volume do documento ativo e aumenta uso de disco. Preservar provas e planejar capacidade.

Pseudonimização protege consultas públicas e novos CSVs e invalida exportações antigas servidas pelo bot. IDs e motivos privados continuam em ledger/backups; não se promete anonimização irreversível ou recolhimento de CSV já baixado. Proteger diretório, cópias externas e política de acesso/expurgo dos backups. Hashes reais e verificação dry-run constam em evidencias/fase-k/.

## Rodada L — Verificação de compatibilidade e recuperação

verifyData agora recusa schema futuro/raiz inválida antes de normalizar; restore v1/v2/v3 preservado, manifesto futuro recusado. Planejamento e recuperação de migração usam verificação completa antes de escrever; journal incompatível não é aplicado/apagado. Testes L executam scripts migrate dry-run/aplicação dupla, backup/restore dry-run/aplicação e verify apenas em fixture temporário.

No armazenamento real: verificador, migrador sem --apply e diagnóstico somente leitura. Diagnóstico verificou dois backups já existentes, nenhum criado/modificado/restaurado/podado. Config/eventos têm SHA antes/depois. Não foi lido .env. Retenção/arquivamento e pseudonimização mantêm as limitações documentadas na K; preservar privacidade dos backups e reconciliar efeitos externos após restore regressivo.

## Complemento L — Campo opcional adminsVeemConfig

Campo booleano opcional com leitura padrão true, sem migração aplicada. Salvar pelo dono o inclui na configuração e auditoria transacional existentes; backup JSON o preserva. Consulta da staff lê somente valores salvos, não escreve, restaura ou limpa dados. Nesta rodada, apenas verifier/migrate dry-run reais; testes usam KYOTA_DATA_DIR isolado. Config/eventos reais conferidos por SHA antes/depois. Retenção/pseudonimização e privacidade de backups continuam conforme K/L.

## Campo setup da configuração automática

O campo opcional gincana.setup acompanha config.json no backup/restore existente. Validadores verificam versão, guilda dos marcadores, fases e IDs; backups antigos sem o campo permanecem aceitos. Teste automatizado de backup/restore isolado preserva vínculos e intenções sem API. Restauração de backup antigo não desfaz Discord: revisar auditoria e vincular recursos explicitamente antes de continuar; não há garantia externa de exactly-once após perda de recibos. Nenhum backup/restore real executado nesta rodada.

## Refinamento: tentativas de substituição e formato de publicação

Campos opcionais attemptId/replacementFrom no setup e format/singleMessage no registro de publicação acompanham os JSONs e backups existentes. Marcadores antigos continuam aceitos; novas tentativas de substituição usam sufixo UUID próprio para não reconciliar uma criação antiga. Formato embed novo não implica converter mensagens CV2 externas restauradas. Restore antigo continua exigindo conferir o estado no Discord; nenhum restore/backup real foi executado nesta rodada.

## Horários nativos: compatibilidade de dados

Entradas Discord/intervalos são convertidas para os mesmos instantes UTC usados nos JSONs. Não há migração destrutiva ou rehash de ledger. timeZone e calendários locais antigos continuam legíveis internamente; a escrita pela UI foi retirada. Restauração antiga segue exigindo verificar recursos e tarefas externas, sem reativar trabalho vencido. Nenhum restore real executado nesta rodada.
