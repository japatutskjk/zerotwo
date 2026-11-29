# Fase F — Ciclo da edição e inscrições

Escopo autorizado: somente F. Implementação no projeto Kyota real, preservando as fases A–E. Nenhum push, startup do bot ou importação Myroth foi executado. A validação automática final e seus totais estão em PROGRESS.md e evidencias/fase-f/testes-finais.txt. Validação manual no Discord permanece pendente.

## Comportamento entregue

- FSM preparação → andamento → pausa/retomada → finalização → arquivo. Comandos e botões pedem confirmação para transições; reabrir exige dono, motivo privado e confirmação. Volta pausado, mantém a seleção corrente quando informado outro ID e cria revisão sem alterar snapshots anteriores.
- Snapshot final selado SHA-256, append-only: classificação de equipes/pessoas, participantes, líder/vice, bônus, saldos, prêmios realmente registrados por missão/fase, campeão/critério, premiações realmente registradas e instante UTC. Ausência de dado é explícita. O legado não ganha um passado fictício. Myroth empatada fica pending_tiebreak até haver evidência dos critérios G/I/K, sem confundir desempate visual por número com campeão oficial.
- Preservadas as gramáticas antigas: evento editar Novo Nome edita a corrente; evento editar <UUID> abre formulário privado para essa edição; evento editar <UUID> Novo Nome mantém o atalho. evento reabrir <id/índice> resolve a edição e abre motivo/confirmar privados. evento historico [id/índice] consulta snapshots privadamente. Não altera automaticamente a edição corrente ao editar/reabrir outra.
- Inscrições individuais em preparação, edição corrente e período explícito. Bloqueio de duplicados, bots e participantes já vinculados; interesse em liderança e disponibilidade privados, atualizáveis sem mover a fila. Janela ISO validada e normalizada para UTC. Limite por edição respeita teto do dono, até 1250, sem reduzir abaixo das vagas ocupadas.
- Fila FIFO sem ultrapassagem quando a vaga acaba de ser liberada. Desistência confirmada; reinscrição vai ao fim. Promoção reconsulta membros humanos atuais com fetch forçado e concorrência limitada; erro de rede não transforma pessoas em inelegíveis. Revalidação usa o conjunto efetivamente consultado: uma inscrição nova durante HTTP não é invalidada por ausência no resultado antigo. Saída do servidor e recuperação de vagas disponíveis retomam a fila; não há promoção para equipes após distribuição.
- Grupos desligados por padrão: dono habilita, convidado consente em seu painel privado e staff aprova com elegibilidade revalidada. Novos inscritos entram no fim; inscrições individuais anteriores preservam sequência. Sem promessa de vaga ou de mesmo clã. Aprovação inteira é revertida se faltar capacidade sem fila. Recusa e revogação de política são respeitadas.
- Sorteio de inscritos confirmados: Fisher–Yates com RNG injetável, alocação no menor clã em rodízio estável, preservação de membros/líder/vice e fixações. Diferença ≤1 quando as posições fixas permitem; nunca move pessoas fixas para maquiar equilíbrio. Máximo 50/configuração por clã. Capacidade insuficiente bloqueia tudo.
- Prévia persistida com atribuições paginadas, tamanhos antes/depois, autor, expiração e impressão dos vínculos/capacidade. Confirmação recusa prévia vencida/obsoleta, outro autor ou pessoa inelegível. Um único commit confirma todos os vínculos, sem zerar pontos pessoais negativos nem bônus; outbox C cuida de cargos/canais e E atualiza ranking.
- Equipe legada sem propriedade comprovada continua exigindo Reparar, como na C; sorteio não se apropria de cargos/canais antigos. Resultado distingue vínculo salvo de entrega externa ready/error/repair_required. Teste integrado cobre falha 403 e recuperação com cargo/canal correto por pessoa.
- Trava Myroth após distribuição: transferência e remoção seguida de inclusão em outro clã exigem exceção da staff com motivo privado no ledger. Último vínculo persiste mesmo depois da saída, sem trocar IDs/números.
- CSV mínimo só no painel privado autorizado da staff: ID, estado, sequência, número de equipe e interesse em liderança. Sem disponibilidade ou conteúdo de convites/motivos. Células citadas, aspas escapadas e proteção de fórmulas/IDs longos.

## Painéis e comandos

1. Dono: ky.config gincana → Inscrições. Defina canal, teto, fila/grupos e clique Salvar alterações. Rascunho não aplica; salvamento revalida canal, privilégios e conflito com outra configuração.
2. Staff: ky.gincana inscricoes [abrir|fechar|listar|sortear|espera|exportar|publicar|reparar|configurar]. O prefixo leva ao gerenciamento privado; ações sensíveis/CSV são concluídas nesse painel. abrir/fechar já preparam a confirmação. Configurar edição permite limite/período/regras e confirmação de salvar.
3. Publique o painel no canal salvo com Publicar painel. O público vê Participar, Desistir/minha inscrição, estado, vagas, período e regras. Cada clique cria sessão privada independente. O painel administrativo e o painel de membro têm atalho Inscrições; ky.ajuda inclui as novas rotas.
4. Feche inscrições, abra Prévia do sorteio, confira as páginas de atribuições e Revisar distribuição → Confirmar. Há revalidação imediatamente antes da gravação e relatório de sincronização; não promete entrega no Discord se falhou.
5. Mensagem pública durável por edição, com guild/evento/geração no nonce/marcador. Releitura/restart recupera envio com resposta perdida sem duplicação. Alterações durante HTTP permanecem pendentes. A fila repete com backoff e retry_after; sucesso zera tentativas da próxima falha. Ausência comprovada permite reparo confirmado; incerteza antiga sem prova fica para revisão. Troca de canal de painel já vinculado é recusada, preservando a mensagem. Nenhum recurso é apagado para compensar.
6. Só atualiza a aparência nos limites de abertura/fechamento; não é um scheduler de missões nem inscreve pessoas retroativamente. Selecionar outra edição enfileira atualização dos painéis antigos, que ficam fechados visualmente; a operação ainda revalida a edição corrente.

## Modelo opcional Myroth

ky.gincana evento modelo myroth (ou evento importar myroth) abre prévia privada do dono. Somente Confirmar importação cria nova edição em preparação, a seleciona e enfileira os quatro recursos C. Datas 15–21/11/2026 e inscrições sugeridas 10–14/11 são dados; estado continua fechado, sem jobs/pontos/anúncios de abertura. Nunca foi executado nos dados reais nesta rodada.

Rubro, Ônix, Eclipse e Abismo conservam cores. Seis planos inertes registram: voz 5×20/+10; memes 20/15/10/5; investigação 30/25/20/15; tesouro 3×10 sem prêmio de colocação; arena 40/30/20/10 com 4 representantes e 1 substituição; final 50/40/30/20 com cinco etapas/três pessoas distintas. Não são missões legadas executáveis: o motor delas depende de G/I. O roteiro 180+5 não vira teto global. Critérios finais ficam registrados sem inventar resultados ou premiação.

Os canais públicos/categoria são sugestões e não são criados; canal de inscrições/ranking usa a configuração existente do dono. Canais privados seguem a convenção C base-<número>-<nome>, em vez de renomear recursos já existentes para o nome curto sugerido. Horários, entregas, gabaritos, voz, jogos, árbitros, desempate oficial e premiações serão completados nas fases próprias, mediante configuração. O modelo não declara esses motores prontos.

## Arquivos de implementação

Novos:
- src/modules/gincana/editionPanels.js
- src/modules/gincana/eventSnapshots.js
- src/modules/gincana/myrothTemplate.js
- src/modules/gincana/registrationIntegrity.js
- src/modules/gincana/registrationPanels.js
- src/modules/gincana/registrationPublisher.js
- src/modules/gincana/registrationService.js
- src/modules/gincana/registrationState.js
- src/modules/gincana/snapshotIntegrity.js
- tests/gincana-phase-f.test.js

Alterados:
- package.json
- src/commands/utilitys/ajuda.js
- src/commands/utilitys/config.js
- src/commands/utilitys/gincana.js
- src/modules/gincana/auditService.js
- src/modules/gincana/commands.js
- src/modules/gincana/configDraft.js
- src/modules/gincana/confirmations.js
- src/modules/gincana/eventService.js
- src/modules/gincana/integrity.js
- src/modules/gincana/interactionRouter.js
- src/modules/gincana/outboxService.js
- src/modules/gincana/provisioningService.js
- src/modules/gincana/teamService.js
- src/modules/gincana/ui.js
- src/modules/gincana/verifyService.js
- src/services/gincanaService.js
- src/services/gincanaStore.js
- src/services/guildConfig.js
- tests/gincana.test.js

Documentação: PROGRESS.md, REQUISITOS.md, DECISOES.md, BACKUP.md, ALTERACOES.md e este FASE-F.md. Evidências novas em evidencias/fase-f/ (snapshots, inventários, comparação, patch e logs); relatório de entrega também no workspace Codex.

## Verificação e compatibilidade

Baseline: check aprovado e 164/164. Regressão inicial pós-integração também 164/164. Primeiro recorte F: 29/30 (asserção tinha grafia diferente da mensagem); segundo: 39/40 (fixture legada necessitava a autorização Reparar já exigida na C). Casos corrigidos sem retirar proteções. Terceiro: 42/42. Integrado anterior: 210/210. Final: **211 testes aprovados, 0 falhas (47 novos + 164 anteriores)**; PROGRESS.md e testes-finais.txt registram a execução. Check intermediário detectou crase sem escape na ajuda e foi corrigido antes do aceite.

A suíte original mantém seus 45 casos; uma chamada interna de reabertura recebeu o novo argumento de justificativa obrigatória, preservando asserts de histórico/pontos. Suites A/B/C/D/E, helpers, scripts e package-lock não foram modificados. Sem dependência nova. Contrato original intacto, matriz mantém 476 registros. JSON de configuração/eventos reais com os mesmos SHA-256; verificador offline: 2 eventos, ok true, sem avisos/erros; migração dry-run changed false.

Git/HEAD ausentes no diretório real; git status confirmou isso. Não houve branch, commit ou push. Diff local integral reproduzível entre antes/depois, com inventários para auditoria. O patch é de fontes fictícias/testes e não contém arquivos de dados, .env ou segredos.

## Pendências e próxima fase

Validação manual no Discord (desktop/celular, permissões reais, rate limits e resposta CV2) NÃO realizada; não equivale a teste automatizado. Fazer em servidor de teste após backup e configuração consciente. Sessões privadas em memória expiram/reiniciam; inscrições, prévia, distribuição, snapshots e fila externa são persistidos. JSON e Discord não formam transação distribuída: API ambígua antiga sem prova exige revisão, sem anunciar sucesso nem recriar cegamente.

G–L continuam pendentes. Não atribuir execução de fases/voz/desempate Myroth/premiação ao cadastro do modelo. Próxima rodada autorizável: Fase G — Missões e entregas (FSM, templates, publicação, gabarito privado, avaliação, protocolos/anexos, bônus idempotente e os fluxos reais de memes/investigação/tesouro/final). Não iniciar G nesta rodada.
