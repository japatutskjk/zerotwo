# Entrega — Fase D: Liderança e painel de equipes

Fase executada: **D — Liderança e painel de equipes**.
Status: **FEITA no escopo D**, verificada com testes automatizados. Produto 4.0 parcial; E–L permanecem pendentes. Não houve push.

## Alterações verificadas

- Líder e vice são funções lógicas distintas, atribuídas/removidas por staff. Novas nomeações no painel e comando vice exigem filiação ao mesmo clã. Saída/transferência desocupa a função; não promove vice automaticamente e não concede cargo poderoso.
- Preservado o contrato caracterizado de ky.gincana lider: o comando legado pode incluir a pessoa na equipe ao nomeá-la. Ao nomear o vice como líder por esse caminho, desocupa o vice. A nomeação estrita nova não inscreve terceiros implicitamente.
- Allowlist de seis capacidades, extras desligados por padrão: submission.create, representative.assign, replacement.request, team.notice, team.members.view, team.stats.view. NUNCA_CONCEDIVEL é imutável e o servidor rejeita ações administrativas delegadas, mesmo com configuração forjada. Pontos, membros, cargos/canais, configuração e encerramento continuam exclusivos da staff/donos conforme ACL anterior.
- Donos escolhem capacidades separadas para líder/vice em rascunho e aplicam com Salvar alterações. Representantes só entregam texto quando a política separada estiver habilitada. Seletor de capacidades identifica o perfil no custom ID para recusar seleção antiga após troca de perfil.
- Novo painel privado CV2 para admin/líder/vice/membro, com equipe, cor, limite, cargos/canal, líder/vice, saldo pessoal, bônus separado, total/posição, missões/prazos, protocolos recebidos, ranking e consultas reais. Admin seleciona/filtra equipes; integrantes paginam 10 por página. Há confirmação de saída. Footer textual e ícone do servidor à direita quando disponível.
- Prefixos geram somente entrada pública sem respostas/justificativas. Clique abre sessão efêmera com namespace versionado gd1, vinculada a autor/guild/canal/evento/equipe. Novas ações revalidam filiação real ao servidor, ACL, whitelist/thread, estado/capacidade e contexto após awaits. Formulários são de uso único com TTL de 10 minutos; sessões expiram/reinício recusa IDs antigos e permite reabrir com comando.
- Detalhes de outros clãs não são exibidos nas consultas públicas de membro/líder; ficam apenas agregados públicos. Consultas comuns legadas e navegação administrativa pública sem esses novos dados foram preservadas. Não se declara migração global de toda navegação antiga para efêmera: I-10 global continua parcial.
- Substituição usa selects e justificativa privada, gera protocolo persistente e não muda integrantes. Staff consulta fila privada, aprova com segunda confirmação ou nega com motivo. Aprovação revalida revisão, solicitante/capacidade e elegibilidade, preserva saldos/bônus e enfileira sincronização de cargos/acesso da C. Pedido expira em 48h; limite de dez pendentes por equipe. Revisão alterada exige novo pedido. Durante pausa, pedidos/decisões ficam bloqueados.
- Um representante por missão/equipe, dentre integrantes elegíveis. Líder/vice só escolhe antes do início; depois, somente staff com justificativa privada e histórico. Saída/transferência/exclusão revoga representação sem apagar histórico.
- Aviso ao canal privado usa outbox persistida e cooldown de cinco minutos por equipe. Consumidor revalida capacidade/ACL e privacidade do canal antes de enviar; usa nonce/marcador e reconciliação para resposta perdida. Falha/incerteza fica pendente ou repair_required, sem afirmar envio confirmado.
- Entrega textual privada com protocolo é o pré-requisito indispensável da capacidade submission.create. Exige missão aberta, evento em andamento, prazo, própria equipe e líder/vice habilitado, representante com política explícita ou staff. Recebimento é persistido e idempotente; até dez textos por equipe/missão. Staff consulta conteúdo somente em painel efêmero. Não recebe anexos, não avalia e não concede prêmio: esses fluxos são Fase G.
- Ledger/versionamento inclui representantes, histórico, solicitações e protocolos. Auditoria pública mostra protocolo/estado geral e não replica respostas ou razões privadas. Verificador checa referências e capacidades; nenhum saldo histórico foi reescrito.

## Arquivos alterados/criados

Novos:
- src/modules/gincana/capabilities.js
- src/modules/gincana/leadershipService.js
- src/modules/gincana/leadershipPanels.js
- src/modules/gincana/leadershipDelivery.js
- tests/gincana-phase-d.test.js

Alterados:
- src/services/gincanaStore.js, gincanaService.js e guildConfig.js.
- src/modules/gincana/commands.js, interactionRouter.js, session.js, ui.js, auditService.js, pointsService.js, integrity.js, verifyService.js e configDraft.js.
- src/commands/utilitys/gincana.js, config.js e ajuda.js; package.json.
- docs/gincana/PROGRESS.md, REQUISITOS.md, DECISOES.md, BACKUP.md, ALTERACOES.md, FASE-D.md e evidencias/fase-d/*.

Quatro suítes anteriores e package-lock.json preservados. Nenhuma dependência, slash command ou alteração de .env/token. Snapshot antes/depois e diff local completo de código/testes em evidencias/fase-d/alteracoes.patch; sem Git/HEAD para branch/commit.

## Comandos adicionados/ajustados

- ky.gincana lideranca: entrada para painel privado conforme perfil.
- ky.gincana meu / ky.gincana painel: mantém entrada existente e oferece Equipe e liderança • privado.
- ky.gincana minha equipe; ky.gincana meus pontos; ky.gincana sair (confirmação).
- ky.gincana vice <equipe> <@membro|ID|remover>: staff, sem inscrição implícita.
- ky.gincana lider representantes: missão + integrante no painel privado.
- ky.gincana lider entregar: texto/protocolo privado, não enviar resposta no comando público.
- ky.gincana lider solicitar-substituicao: saída + entrada + motivo privado para a staff.
- ky.gincana lider avisar: painel privado → Avisar equipe; cooldown cinco minutos.
- ky.gincana solicitacoes; ky.gincana entregas: entrada da staff para fila privada.
- ky.config gincana → Capacidades de líder/vice → selecionar perfil/capacidades → Salvar alterações.
- ky.ajuda: catálogo de liderança atualizado.

Não inclua motivo/resposta sensível como argumento do prefixo: a mensagem original no Discord é pública. O bot não a repete nos novos fluxos.

## Migração/backup

Não foi necessária nova migração de arquivos reais. Defaults são de leitura e os campos novos surgem apenas nas operações autorizadas. Backups e dados reais não foram restaurados/podados/editados por esta rodada. Dois eventos reais aprovados no verificador; migração dry-run changed false. Fixtures usam KYOTA_DATA_DIR isolado e KYOTA_TEST_ROOT no workspace. Política da B permanece.

## Verificações realizadas

- Baseline: npm.cmd run check => exit 0; npm.cmd test => exit 0, 103 aprovados.
- npm.cmd run check final => exit 0.
- npm.cmd test final => exit 0, **131 aprovados, 0 falhas, 0 ignorados** (103 anteriores + 28 D).
- node --check tests/gincana-phase-d.test.js => exit 0; módulos src cobertos pelo check.
- node scripts/gincana-verify.js => exit 0, ok true, 2 eventos, zero erros/avisos.
- node scripts/gincana-migrate.js --dry-run => exit 0, changed false.
- node scripts/gincana-diagnose.js => exit 0, modo degradado de intents/Portal explicitado.

Cobertura nova: legado de líder, vice/remoção/transferência/sem promoção, allowlist/negação administrativa/ownTeam/revogação, representante e substituição após início, pedido/aprovação/negação/expiração/revisão, pausa, protocolos e idempotência, prazo/representantes, estatísticas reais, entrada pública/efêmera/terceiros, selects/modais e sigilo, formulário/equipe alterada, whitelist/thread, configuração/Salvar, 25 e 50 integrantes, filtros, footer/componentes únicos/limites, cooldown/retomada de aviso sem duplicar, canais e capacidades revogados, saída confirmada, formulário expirado/evento trocado, guild alheia e ator que saiu do servidor mesmo sem intent observado.

Ensaios iniciais tiveram 19/21 e 25/27: corrigidos o mock sem update, habilitação/expectativa da página aberta e reuso do mesmo messageId em comandos distintos. Reuso do ID foi mantido como teste de idempotência e o segundo comando passou a usar nova mensagem. As quatro suítes anteriores não foram alteradas para obter verde. Saídas iniciais/finais preservadas.

## Testes manuais no Discord

**NÃO REALIZADOS.** Não iniciei o bot nem publiquei recursos/mensagens reais. Builder/mocks não certificam aparência desktop/celular, Portal ou permissões reais. Políticas e limitações externas da C/B continuam aplicáveis.

## Pendências/riscos e próxima fase

- Gincana 4.0 ainda não está completa. Placar persistente/debounce/versões renderizadas é E; inscrições/ciclo é F; avaliação/anexos/prazos avançados de entrega/premiação é G; scheduler/voz/jogos e estatísticas completas são H–K.
- Consultas estatísticas D mostram apenas dados registrados: soma, média, bônus, total e posição. Não inventam vitórias/presença/progresso de adversários.
- Configuração adminsVeemConfig/leitura por admins e listas múltiplas de administradores continuam pendências globais já rastreadas, sem ampliar privilégios nesta fase. Novas capacidades continuam exclusivamente mutáveis por donos.
- Navegação pública legada permanece para metadados/gestão anterior; dados novos sensíveis só aparecem nos fluxos privados D. I-10 global não foi marcado como integralmente concluído.
- Aviso incerto sem evidência suficiente para reconciliar não é reenviado cegamente; exige revisão. Cooldown é reservado no commit, mesmo se a entrega falhar. Não há promessa de entrega exatamente uma vez em toda falha externa.
- Aprovação de pedido com equipe/liderança alterada é recusada, e exige novo pedido/revisão. Registros expirados são históricos, sem job novo de expiração automática.
- JSON/OneDrive e ausência de Git continuam limitações. Snapshot local não é commit; não houve push.

Próxima fase recomendada: **E — Pontos e ranking ao vivo**, somente em nova rodada autorizada.
