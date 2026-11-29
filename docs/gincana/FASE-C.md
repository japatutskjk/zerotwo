# Entrega — Fase C: Equipes e recursos Discord

Fase executada: C — Equipes e recursos Discord.
Status: FEITA no escopo C, com verificação automatizada e limitações abaixo. A Gincana 4.0 inteira continua parcial; D–L não executadas.

## Alterações verificadas

- Novas equipes por prefixo e modal reservam ID/número fixo, intenção com operationId e outbox no mesmo commit. O consumidor cria um cargo sem permissões globais e um canal de texto privado na categoria escolhida (ou raiz, se não configurada).
- Overwrites negam ViewChannel a @everyone, permitem ver/ler/enviar/reagir/anexar ao cargo da equipe e mantêm acesso do bot, donos presentes e staff explicitamente configurada. Administrator global continua podendo ver canais.
- IDs reais, propriedade, estados pending/creating_role/creating_channel/syncing_members/ready/error/repair_required e tentativas ficam persistidos. Intenções de transferência aparecem como transfer_pending. Nenhuma mensagem promete recursos prontos antes da conferência.
- Criação incerta conserva claim antes do POST. Recuperação usa motivo de auditoria + executor do bot + targetId, nunca apenas nome. Sem prova suficiente, para em repair_required, sem POST duplicado cego. ViewAuditLog é necessário nessa recuperação, não para o fluxo normal.
- Entradas atribuem cargo; remoção/saída revoga cargo e overwrites individuais geridos; transferência revoga o acesso antigo antes do novo e preserva saldo pessoal e bônus na origem. Erros deixam trabalho recuperável.
- Sincronizar consulta e relata. Reparar exige confirmação, revalida autor/admin/guild/canal/evento/revisão e reconcilia vínculos/permissões com a configuração. Outra inclusão não restaura cargo removido manualmente de uma pessoa já sincronizada.
- Soft-delete preserva cargo, canal e mensagens, revoga vínculos e restringe o canal à staff. Não existe exclusão física automática. Restauração exige confirmação e reutiliza IDs existentes; volta vazia, preservando saldos/histórico sem devolver acessos antigos.
- Edição por modal mostra prévia/confirmação e sincroniza nome/cor de recursos comprovadamente gerenciados. Controles de transferência usam selects de pessoa/destino; listas existentes seguem paginação.
- Configuração de categoria, cargos adicionais da staff, suspensão da criação e capacidade (até 50) usa rascunho/Salvar, somente para donos. Desativar não apaga dados ou recursos. Categorias não são sincronizadas por herança pública durante reparação.
- Listeners detectam recursos apagados e mudanças de permissões/cargos, sem reconstrução automática. Saída do servidor é integrada quando o intent privilegiado estiver habilitado explicitamente. Sem ele, o diagnóstico mostra modo degradado; retorno não atribui cargo automaticamente.
- Integridade impede recurso vinculado a duas equipes/edições, renumeração e perda de tombstones. Migração preguiçosa de legado sem número continua permitida. Atualizações de recursos são auditadas; painéis são atualizados após commits do consumidor.

## Arquivos alterados/criados

Novos:
- src/modules/gincana/teamService.js
- src/modules/gincana/provisioningService.js
- src/modules/gincana/memberIntents.js
- tests/gincana-phase-c.test.js
- tests/helpers/discordTeams.js

Alterados:
- src/services/gincanaStore.js, gincanaService.js e guildConfig.js.
- src/modules/gincana/commands.js, interactionRouter.js, confirmations.js, configDraft.js, auditService.js, ui.js, integrity.js e verifyService.js.
- src/commands/utilitys/config.js e ajuda.js; src/index.js.
- scripts/gincana-diagnose.js; package.json.
- docs/gincana/PROGRESS.md, REQUISITOS.md, DECISOES.md, BACKUP.md, ALTERACOES.md, FASE-C.md e evidencias/fase-c/*.

As três suítes anteriores, package-lock.json, .env, tokens e contratos original/canônico não foram alterados. Sem novas dependências. A API lógica legada continua disponível; os caminhos de usuário integram o adaptador gerenciado.

## Comandos adicionados/ajustados

- ky.gincana criar <nome>: agora provisiona recursos e informa pronto/pendente.
- ky.gincana equipe <equipe> adicionar|remover <@membro|ID>: sincroniza acesso; remover exige confirmação.
- ky.gincana equipe <equipe> transferir <@membro|ID> <destino>: confirmação e exclusividade de acesso.
- ky.gincana equipe <equipe> membros: consulta paginada.
- ky.gincana equipe <equipe> sincronizar: diagnóstico somente leitura.
- ky.gincana equipe <equipe> reparar: reparação com confirmação.
- ky.gincana equipes sincronizar: relatório de todas as equipes atuais.
- ky.gincana equipe editar <equipe>: abre detalhe com modal de edição e confirmação.
- ky.gincana equipe restaurar <número|ID>: confirmação de restauração vazia.
- ky.gincana remover <equipe>: arquivamento seguro com impacto exibido.
- ky.config gincana → Cargos e canais de equipes → escolher categoria/staff/limite → Salvar alterações.
- ky.ajuda: catálogo atualizado. Nenhum slash command.

Equipes aceitam nome ou número fixo; use aspas em nomes compostos nos novos comandos. Liderança/vice/capacidades completas ficam para D.

## Migração e backup

Nenhum dado real foi migrado, restaurado, podado ou editado nesta fase; nenhum recurso real foi criado. Metadados de provisionamento surgem somente nas novas operações autorizadas. Equipes legadas não são provisionadas no boot: usar Reparar com confirmação. A política de backup da B permanece; migração dry-run nos dados reais resultou changed false. O verificador aprovou os 2 eventos reais. Testes usam KYOTA_DATA_DIR isolado.

## Verificações realizadas

- Baseline: npm.cmd run check => 0; npm.cmd test => 0, 75 aprovados.
- npm.cmd run check => 0, sintaxe de src aprovada.
- npm.cmd test com KYOTA_TEST_ROOT no workspace => 0, **103 aprovados, 0 falhas, 0 ignorados** (75 anteriores + 28 da C).
- node --check scripts/gincana-diagnose.js, tests/gincana-phase-c.test.js e tests/helpers/discordTeams.js => 0, cada arquivo.
- node scripts/gincana-verify.js => 0, ok true, 2 eventos, zero erros/avisos.
- node scripts/gincana-migrate.js --dry-run => 0, changed false.
- node scripts/gincana-diagnose.js => 0, modo degradado explicitado; Portal não verificado.

Cobertura C: um cargo/canal por intenção e replay; overwrites/categoria/staff/outro clã; membros/saída; transferência e falha de revogação; resposta perdida de cargo/canal com recuperação; auditoria indisponível; 403/429/hierarquia; divergência manual; recurso apagado; exclusão/restauração; legado; múltiplas intenções; edição; saída/retorno; listeners/intents; prefixos; confirmações/terceiros/revisão obsoleta; configuração/limite; selects; recursos duplicados/números; arquivamento com claim pendente; migração sem número; reset sem evento.

O primeiro ensaio C teve 12/17: o mock aceitava apenas ID, mas a API real também aceita objeto Role. Corrigido o mock para RoleResolvable; os testes de 17, depois 25 e a suíte completa passaram. As verificações adicionais de migração/guardas foram incluídas antes do fechamento. Nenhum teste anterior foi removido/editado para obter verde. Saídas preservadas em evidencias/fase-c/.

## Testes manuais no Discord

**NÃO REALIZADOS.** Bot não iniciado; Portal, hierarquia real e aparência desktop/celular não certificados. Mocks usam bits e builders da versão discord.js instalada, mas não substituem teste real.

## Limitações e operação

- JSON continua em instância única/OneDrive, com lock e recuperação da B. Git indisponível nesta pasta; não houve branch, commit, merge ou push. Manifestos SHA-256 comparam A/B/C; não representam um diff contra HEAD.
- Ative Server Members Intent no Portal e KYOTA_GUILD_MEMBERS_INTENT=true antes de usar rastreamento automático de saídas. Sem isso, estado degradado e consulta via fetch de IDs conhecidos; não se afirma censo completo de atribuições manuais a membros fora do cache. Voz permanece desabilitada.
- ManageRoles, ManageChannels e hierarquia adequada são obrigatórios. ViewAuditLog ajuda na recuperação de POST incerto; se o registro necessário não estiver disponível, exige revisão humana e não duplica recurso.
- REST retries=0 no cliente evita retries transparentes de POST após erro de rede/5xx; a outbox faz retomada persistida. 429 continua sujeito ao mecanismo de rate limit da biblioteca; erros expostos usam backoff. Outras requisições também passam a expor falhas de rede/5xx em vez de retry transparente: decisão necessária para criação não idempotente.
- Reparar substitui overwrites pelo acesso configurado, revoga vínculos excedentes observáveis e pode criar recurso ausente. A confirmação explicita o impacto. Não assume propriedade de IDs legados sem prova; não apaga canais nem mensagens.
- Sem placar fixo da fase E: atualizam-se dados/ledger/painéis existentes. Sem novas capacidades de vice, inscrições, scheduler ou jogos.

Próxima fase recomendada: **D — Liderança e painel de equipes**, somente em nova rodada autorizada.
