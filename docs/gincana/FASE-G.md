# Fase G — Missões e entregas

Fase executada: G — Missões e entregas. Status: FEITA em implementação/testes automáticos; Discord manual pendente. Escopo: somente G e pré-requisito de backup/restauração das evidências binárias. Resultado automático final em PROGRESS.md e evidencias/fase-g/testes-finais.txt. Teste manual Discord NÃO REALIZADO. Não houve startup do bot, publicação real, ativação de modelo real, migração aplicada, restore real, poda, commit ou push.

## Implementação e compatibilidade

As missões antigas, IDs/números, saldos individuais, bônus e testes A–F foram preservados. Novas missões tipadas usam engineVersion:1, com APIs de domínio separadas. A API antiga continua funcionando para missões legadas e recusa premiar/editar um modelo tipado por um caminho que ignoraria suas etapas ou classificação. Entregas textuais antigas permanecem recebidas no registro D; quando avaliadas, uma projeção vinculada por legacyId é adicionada ao fluxo G, sem reescrever o original. submitText encaminha só modelos tipados ao motor novo.

FSM: draft → scheduled/open → paused/open → closed/cancelled. Agendamento exige abertura futura; é cadastro de janela/estado, sem worker de calendário H. Abrir/retomar exige edição em andamento, janela válida e todos os gabaritos necessários. Pausa da edição/missão bloqueia entregas e prêmios; finalização/arquivo bloqueiam alterações. Encerrar/cancelar preserva histórico e não estorna prêmios implicitamente. Transições novas usam confirmação privada.

Configuração por modal privado, com título/descrição/regras, datas ISO com fuso normalizadas em UTC e JSON de gabaritos/tentativas/recompensas/critérios. Só staff configura a operação; só dono salva canal de publicação e capacidades de liderança/representantes. Gabarito deve ser texto obrigatório de 1–200 caracteres (null/ausente/número são recusados). Gabarito bruto nunca é persistido: normalização NFKD, remoção de acentos, espaços e caixa; HMAC SHA-256 com salt aleatório por resposta e comparação segura. Isso não criptografa respostas enviadas pelos usuários: elas ficam no JSON privado para revisão. Pistas só aparecem após abertura e apenas na visão autorizada do próprio clã; etapas posteriores ficam ocultas.

## Entregas, evidências e avaliação

- Sessão privada por autor/guild/canal/evento, TTL, token de modal e contexto de equipe/missão/protocolo. Fetch forçado de humano atual e ACL revalidada; cliques de terceiros, mudança de edição/equipe, canal revogado, capacidade desativada e formulário vencido recusam gravação. Prefixo não ingere segredos/justificativas.
- Protocolo UUID persistente com autor, clã original, missão, etapa, recepção UTC, ID Discord para desempate, estado e revisão anterior. Conteúdo original é imutável. Recepção considera o instante observado pelo bot, sem presumir latência zero da rede; empate exato usa snowflake por BigInt e protocolo como último critério.
- Estados pending/approved/rejected/changes_requested. Staff avalia com justificativa; revisão criativa pode mudar notas antes de consolidar, sempre append-only. Entrega substituída não volta a ser oficial por reavaliação de protocolo antigo. Aprovação livre paga o bônus fixo uma vez. Alterar prêmio já pago exige correção explícita com diferença e justificativa, sem apagar o original.
- Revisão solicitada/rejeição permite nova versão oficial de manual/criativa, até 10 protocolos. Apenas uma versão oficial pendente/aprovada por vez no fluxo novo. Respostas automáticas têm limite real de tentativas por etapa, inclusive erros; uma rejeição automática não reinicia o limite.
- Contestação pelo autor do próprio clã, uma pendente por protocolo, resposta privada da staff. Contestação/resposta não alteram pontos automaticamente; avaliação/correção seguem seus próprios controles.
- **Upload real em modal:** FileUploadBuilder e getUploadedFiles existem na discord.js 14.28.1 instalada (typings e serialização type19 verificados). Até 2 imagens/vídeos, 8 MiB cada. Sem coletar respostas em canal público ou DM. Validar URL HTTPS de CDN Discord /attachments/, nome/extensão, MIME declarado, tamanho e assinatura básica dos bytes; downloads sem redirecionar, timeout 30s, leitura limitada. Não executar/processar código do anexo.
- Bytes recebem UUID no diretório privado data/evidence/<guild>/<event>/ e SHA-256, com fsync antes de referenciar no JSON. Não guardar URL CDN temporária como única evidência. Após download, revalidar ator/ACL/estado/prazo imediatamente antes do commit. Falha remove somente os novos arquivos ainda não referenciados. Retry/concorrência com mesmo operationId retorna um protocolo e mantém apenas os arquivos referenciados. Um crash antes do commit pode deixar órfão privado, nunca prêmio parcial; não há poda automática.
- Anexos só são reenviados após novo controle de acesso em interação efêmera, com verificação do hash local. Outro clã nunca recebe conteúdo, protocolo consultável ou arquivo. Diretório de dados e backups continuam privados; pessoas autorizadas podem naturalmente copiar evidências recebidas.

## Modelos executáveis nesta fase

1. **manual:** entrega livre revisada pela staff; aprovação dá bônus fixo, respeitando limite de vencedoras. Saldos pessoais não mudam.
2. **creative:** uma entrega oficial de imagem/vídeo por clã; critérios padrão criatividade, relação com a comunidade e originalidade/execução, cada 0–5. Critérios/máximos e tabela são configuráveis antes de abrir. Aprovação registra notas; não paga antes de classificar. Após encerrar, confirmar resultado paga 20/15/10/5 por padrão. Empate exige ordem completa e justificativa privada; o comparador geral da gincana não muda.
3. **investigation:** gabarito normalizado privado, tentativas limitadas, uma conclusão por equipe, pistas adicionais liberadas manualmente pela staff para todos os clãs elegíveis. Após encerrar, confirmação ordena acertos pela recepção registrada/ID, não pelo atraso do commit, e paga 30/25/20/15 uma vez.
4. **treasure:** três enigmas sequenciais por padrão, próxima pista só após acerto. Cada etapa correta paga +10 fixo no mesmo commit que entrega/progresso/ledger/outbox do ranking. Total padrão +30; nunca também paga tabela de colocação. Bônus fora do limite reverte tudo. Chave de prêmio missão+equipe+etapa impede repetição, inclusive retry/estorno.
5. **final:** cinco etapas com pistas/gabaritos configurados por staff (conhecimento, lógica, observação por imagem/URL permitido, símbolos e combinação podem ser descritos nas pistas). Autoria registrada; reservar etapas suficientes para ao menos três pessoas distintas, sem exigir que a staff apague progresso para cumprir a regra no fim. Participantes pertencem ao clã e só recebem autorização extra se a política de representantes do dono permitir. Sem bônus intermediário; confirmação final paga 50/40/30/20 por recepção de conclusão.

A classificação tem prévia e confirmação que recusa alteração de missão ou entregas/avaliações durante o formulário. Prêmios são atômicos, idempotentes e fixed-team; o placar E é atualizado pelo commit. Correção por awardId preserva classificação original, mostra valores atuais de prêmio no painel e conserva o histórico de diferenças. Prêmios/avaliações/contestação originais não são removidos para permitir nova concessão.

## Publicação e UX

Canal de missões só por dono em ky.config gincana → Missões → Salvar alterações. A staff publica painel CV2 e anúncio EmbedBuilder em mensagens separadas, com allowedMentions vazio. Nada de gabaritos/respostas/progresso adversário na projeção pública. Botão mp1 é durável e abre sessão gm1 privada independente; outro usuário não edita a navegação pública.

Outbox B existente processa publicação pós-commit: nonce/marcador por guild/evento/missão/geração/tipo, claims antes do envio, reconciliação de resposta perdida, cinco tentativas/backoff/retry_after e reset após sucesso. Atualização de status durante HTTP deixa versão nova pendente. Ausência comprovada + confirmação permite novo painel com geração/nonce novos, preservando anúncio existente. Incerteza antiga sem prova fica repair_required; mudança de canal vinculado é recusada, sem apagar/duplicar publicação como compensação. O painel privado mostra estado da fila e nunca confirma entrega externa só por ter salvo JSON.

CV2 rosa, ícone do servidor quando disponível, footer textual, controles agrupados, labels e IDs limitados. Listas de missões têm 10 itens; protocolos têm 5 por página para caber conteúdo privado; prêmios 10 com seletor por ID. Textos combinados respeitam 3900 caracteres (margem para 4000), preservando rodapé e controles; conteúdo longo indica redução. Evidências ficam em resposta efêmera separada.

## Como usar / comandos verificados

- Dono: ky.config gincana → Missões, selecione canal e Salvar. Em Liderança, habilite submission.create para líder/vice e/ou entregas por representantes conforme desejado; nada é concedido por padrão a membro comum.
- Staff: ky.gincana missao modelos ou ky.gincana missao criar sem argumentos abre catálogo/formulário. ky.gincana missao modelo <manual|creative|investigation|treasure|final> <título> cria rascunho. ky.gincana missao criar "Título" <pontos> continua criando a missão legada.
- ky.gincana missao ver/editar/publicar/agendar/abrir/pausar/retomar/encerrar/cancelar/participantes/resultado <id> leva ao painel privado do modelo; conclua na ação correspondente. abrir/pausar/retomar/agendar/encerrar/cancelar já preparam a confirmação. Legado mantém edição/premiação originais pelo painel anterior.
- ky.gincana entregas [missão] consulta o que o autor pode ver. ky.gincana entregas avaliar <protocolo> exige staff. Escolha protocolo → Avaliar → decisão/notas/motivo → Confirmar. Resultado → Confirmar classificação somente depois de encerrar. Correção: selecionar prêmio por ID, informar novo valor e justificativa, confirmar.
- Participante: abrir missão privada → Entregar → texto/anexo. Mesma equipe pode consultar seus protocolos e feedback; só o autor contesta. Líder/vice não ganham administração.
- ky.gincana missao modelo myroth <2|3|4|6> oferece confirmação privada para instanciar o plano F em rascunho com datas originais e os motores reais G. Não abre, publica ou cria jobs/pontos. Um plano não é instanciado duas vezes. Planos 1/5 (voz/Arena) recusam ativação até I. Planos fonte continuam sendo metadados; a missão instanciada é a autoridade operacional.
- Exemplo no campo JSON privado de investigação: {"puzzles":[{"clue":"Primeira pista","answer":"resposta escolhida pela staff"}],"extraClues":["Pista adicional"],"attemptLimit":10}. Tesouro exige 3 objetos; final exige 5. Campos opcionais points, placements, winnerLimit e criteria (lista de {name,max}) são validados conforme o modelo. Deixar o JSON vazio preserva gabaritos; nunca digitar o gabarito em descrição/regras públicas ou no prefixo.

## Backup, migração e dados reais

Nenhuma migração aplicada. Campos G opcionais, sem reescrever missões antigas. Arquivos reais config/eventos têm SHA-256 iguais antes/depois. Scripts verify e migrate --dry-run aprovam os dois eventos, sem mudança. Nenhum arquivo secreto/backups reais foi alterado.

Backup B foi estendido para evidências referenciadas: manifest v2 quando houver anexos, cópia/hash/tamanho verificados, rejeição de traversal/symlink e restauração dos blobs antes do journal/JSON. Manifest v1 sem anexos continua válido. Journal recuperado revalida arquivos locais. Restore conserva safety backup e não sobrescreve bytes divergentes silenciosamente; arquivo ausente pode ser reposto de backup íntegro. O verificador de manutenção também testa evidências locais. Backups de eventos com anexos sem seus bytes não são declarados íntegros. Arquivos corrompidos em conflito exigem revisão, não exclusão automática.

## Arquivos

Novos:
- src/modules/gincana/evidenceBackup.js
- src/modules/gincana/evidenceService.js
- src/modules/gincana/missionDomain.js
- src/modules/gincana/missionEngine.js
- src/modules/gincana/missionIntegrity.js
- src/modules/gincana/missionPanels.js
- src/modules/gincana/missionPublication.js
- src/modules/gincana/missionPublicationState.js
- src/modules/gincana/missionTemplates.js
- src/modules/gincana/submissionService.js
- tests/gincana-phase-g.test.js

Alterados:
- package.json
- scripts/gincana-maintenance.js
- src/commands/utilitys/ajuda.js
- src/commands/utilitys/config.js
- src/commands/utilitys/gincana.js
- src/modules/gincana/auditService.js
- src/modules/gincana/backupService.js
- src/modules/gincana/capabilities.js
- src/modules/gincana/commands.js
- src/modules/gincana/configDraft.js
- src/modules/gincana/integrity.js
- src/modules/gincana/interactionRouter.js
- src/modules/gincana/leadershipPanels.js
- src/modules/gincana/leadershipService.js
- src/modules/gincana/missionService.js
- src/modules/gincana/ui.js
- src/modules/gincana/verifyService.js
- src/services/gincanaStore.js
- src/services/guildConfig.js

Documentos: FASE-G, PROGRESS, REQUISITOS, DECISOES, BACKUP, ALTERACOES. Snapshots de fontes/scripts/testes antes/depois, inventários, comparação, patch completo e logs em evidencias/fase-g. Progresso F preservado. Sem Git/HEAD no diretório real: diff local git diff --no-index, não branch/commit/push.

## Verificações e pendências

Baseline e regressão inicial: 211/211 e sintaxe aprovada. Primeira G: 36/41 (brecha em tentativas automáticas; fixture de anexo fictício ausente no backup; mock sem update; ID de botão duplicado). Segunda: 48/49 (teste ainda acionava o ID antigo depois da correção do botão). Terceira: 54/54. Integrado anterior: 269/269. Textos máximos e upload concorrente passaram isoladamente. **Final após todas as alterações: 271/271 (211 anteriores + 60 G), zero falhas/skips/cancelados**, com sintaxe, verificador e dry-run aprovados; PROGRESS e testes-finais.txt registram a execução; nenhuma suíte/caso anterior removido ou adaptado nesta rodada.

**Manual Discord: NÃO REALIZADO.** Uploader real confirmado em biblioteca instalada e mocks, não em servidor controlado. Homologar desktop/celular, permissões/CDN e modais reais antes de usar em evento. Serviços Discord/JSON/FS não são transação distribuída; registros e arquivos são recuperáveis com limites explícitos. Sessões privadas em memória expiram/reiniciam; missões, protocolos, provas, avaliações, progresso e outbox persistem.

Agendamento automático, lembretes/calendário/pausa de cronômetros são H; voz 5×20 e Arena são I; quiz/minijogos são J; campeão oficial completo/Hall da Fama/conquistas/estatísticas são K. Não atribuir essas funções aos planos da Myroth ou aos gabaritos G. Próxima fase: H — Scheduler e anúncios, somente após nova autorização.
