# Fase J — Minijogos adicionais

Fase executada: **J — Minijogos adicionais**. Data: 15/11/2026.
Status: **FEITA em implementação e testes automatizados; homologação Discord pendente**. Escopo J e integrações indispensáveis. A–I preservadas; K/L não executadas. Sem Git/HEAD no projeto real; nenhum commit ou push.

## Catálogo efetivamente implementado

| Tipo | Jogo | Mecânica verificada |
|---|---|---|
| quiz | Quiz competitivo | 2–4 alternativas, gabarito selado, até 20 rodadas; uma resposta por clã/rodada, pontos e penalidade, avanço após todos responderem ou vencer. |
| word | Adivinhe a palavra | Uma resposta selada, no mínimo duas pistas sucessivas liberadas pela staff; tentativas por clã, normalização e conclusão única. |
| who | Quem sou eu? | Pergunta/personagem com pistas textuais progressivas e validação automática da resposta; modo oral I continua separado. |
| anagram | Anagrama | Embaralhamento com RNG injetável, fallback que evita identidade, 3–30 letras/números, resposta normalizada selada. |
| code | Código secreto | Validação de código normalizado, pontuação e penalidade, tentativas limitadas por clã e pistas opcionais. |
| memory | Memória | 16 posições/8 pares, tabuleiro próprio de cada clã; primeira/segunda carta, erro fecha na próxima jogada, limite de jogadas e pontuação por par comprovado. |
| tf | Verdadeiro ou falso | Duas alternativas e até 20 rodadas; 0 verdadeiro, 1 falso; uma resposta por clã/rodada, gabarito selado e score. |
| quick | Resposta rápida | Resposta validada e recebimento registrado na entrada da interação, antes dos awaits de ACL; score e primeiro recebimento aceito classificam; empate exige arbitragem. |
| treasure | Caça ao tesouro | 2–5 etapas próprias deste jogo, pista atual por clã e avanço apenas por acerto, score interno por etapa; sem modificar a missão Myroth/G nem seu bônus por etapa. |
| bingo | Bingo Myroth | Cartela individual 5×5 única (B/I/N/G/O, 1–75, centro livre); deck comprometido por SHA-256, sorteio sem reposição, histórico, linha/coluna/diagonal verificada e conferências limitadas. |
| vote | Batalha de votação | Voto único por humano inscrito, candidatos dos clãs inscritos e ativos; sem autoavaliação por padrão, política explícita antes de abrir; escolha privada. |
| flash | Desafio relâmpago | Resposta e score validados dentro de janela de até 300s; abertura/encerramento usam anúncios H quando habilitados, nunca revelam resposta. |

Mímica/Stop verbal e os quatro modos orais da Arena I continuam com arbitragem humana em ky.gincana arena. Não existe reconhecimento de fala/mímica nem detecção de atenção/alt account. Os doze tipos acima têm ações de jogo reais e testes; não são somente nomes de catálogo ou botões sem motor.

## Sessões, regras e pontuação

Modelos engineVersion 3/type minigame nas missions existentes; cada instância pertence a uma edição/fase, com ID e número fixo. Criar nunca inscreve, abre ou inicia job. Staff operacional configurada ou donos criam/configuram/abrem, pausam/retomam, encerram/cancelam e confirmam classificação. Liderança não recebe poder administrativo. Até 100 missões/edição e 200 participantes por jogo, dentro dos limites de clãs/membros existentes.

Inscrição humana explícita e confirmada antes de abrir. Deve pertencer a um clã atual; staff pode restringir por IDs de representantes. Vazio significa todos os humanos elegíveis do clã. A política admite acréscimo de IDs em lotes (+IDs) e teto 200. UI revalida via fetch atual, recusa bots e triagem, e não usa Administrator global como bypass. Inscrição e score ficam vinculados ao clã original; saída/transferência revoga elegibilidade com histórico, sem apagar score/provas nem reatribuir inscrição automaticamente. Desistência confirmada é permitida só no rascunho e preserva registro/cartela.

Configuração no rascunho: duração 10–3600s (relâmpago até 300s), score por acerto 1–1000, penalidade 0–1000, limite 1–100 tentativas/jogadas e tabela de bônus 1–25 posições. Quiz/VF sempre têm uma resposta por clã/rodada; voto é único por pessoa; memória conta jogadas de duas cartas; bingo limita conferências por cartela; jogos textuais limitam tentativas por clã/questão. Regras de tipo prevalecem sobre o limite genérico de tentativas. Memória inicia com 32 jogadas/300s, bingo 900s, voto/tesouro 300s, relâmpago 30s e demais 60s; podem ser ajustados antes de abrir.

Questões adicionadas uma por vez via modal, sem depender de um JSON gigante. Quiz: prompt, 2–4 alternativas em linhas separadas e índice de gabarito 0–3. VF: 0/1. Outros tipos: resposta/pistas, sem alternativas. Palavra/Quem sou eu exigem pelo menos duas pistas, tesouro 2–5 etapas, quiz/VF até 20 questões. Limpar e reconstruir questões somente no rascunho; histórico/ledger preserva a operação. Gabarito selado com sal/HMAC pelo mecanismo G; não é recuperado como texto no painel. Anagrama valida símbolos e não persiste palavra em claro como gabarito. Staff não deve colocar respostas nos prompts/pistas públicos deliberadamente.

Score interno e bônus do evento são separados. Acerto/erro/par/voto/claim registram evento imutável com ator, clã, operação e data; validação de integridade recalcula score pelos registros. Nenhum clique de jogo altera saldo pessoal ou bônus do clã. Encerrar não premia sozinho. Confirmar resultado exige edição em andamento, jogo fechado e registros; classifica score (rápida considera recebimento aceito), exige ordem completa/justificativa quando empata e lança tabela de bônus uma vez por missão/clã. Score não positivo não gera bônus positivo. Bingo pode pontuar mais de um clã que comprovar linha; empate de score segue a arbitragem registrada, sem alegar campeão automático pela primeira cartela.

Repetição da mesma operação devolve resultado persistido; novas operações duplicadas são barradas por regra (uma resposta, par encontrado, voto único, claim já concluído, prêmio existente). Correção usa API G auditada e conserva classificação/provas; não reabre premiação. Clã removido exige restauração antes de apurar, sem descartar seu histórico silenciosamente. Cancelamento conserva registros e não permite consolidar bônus.

## Relógios e recuperação

Sem timeout longo. Worker a cada 10s com relógio/epoch injetáveis; prazo conferido novamente no serviço a cada ação. No limite exato, resposta é recusada. Pausa da missão/evento ou manutenção conserva restante; congelar placar E não é pausa de competição. Expiração fecha jogos simples; quiz/VF fecha a rodada e aguarda Próxima (última encerra jogo). Não avalia resposta faltante nem concede prêmio por expirar.

Boot, desconexão, lacuna >20s, mudança de epoch ou relógio regressivo pausam até retomada explícita, conservando só até checkpoint conhecido. Uma falha temporária de escrita não executa parcialmente: próximo tick recupera pausado antes de continuar. Edições finalizadas/arquivadas nunca são recuperadas como sessões ativas e seus snapshots não são alterados. A restauração JSON B foi exercitada com cartelas/deck/draws/operations isolados; depois de restore real, conferir efeitos Discord e retomar conscientemente, sem prometer exactly-once externo a partir de backup regressivo.

## Painéis e comandos

ky.gincana minijogo [criar|listar|abrir|encerrar|resultado|cancelar] abre entrada e sessão privada mj1; verbos administrativos só para staff e não executam sozinhos. Minijogos também na raiz de membro/staff, na ajuda, na lista de missões e na publicação permanente mp1 que encaminha ao painel próprio. Arena/voz manual permanece acessível por botão e comando antigo.

Fluxo staff: catálogo → selecionar tipo pelo nome → título → Confirmar e salvar → Gerenciar jogo. Regras e bônus, Participantes/título, Adicionar questão/etapa, Limpar questões, Abrir, Pausar/Retomar, Próxima rodada, Liberar pista, Sortear número, Encerrar/Cancelar, Confirmar resultado e Corrigir prêmio. Campos são formulários de texto/números, não exigem editar código/JSON. Formulários/intenções alteram rascunho da sessão e somente confirmação escreve configuração; cancelar não salva. Publicar usa outbox G e estado durável, não significa entrega externa instantânea.

Fluxo membro: inscrever-se/desistir com confirmação no rascunho; quiz/VF por botões, texto em modal privado, memória por 16 botões, bingo por cartela e conferência confirmada, voto único com confirmação. O tempo mostrado é o da atualização; servidor confere prazo real. Botões de alternativa carregam jogo/rodada; memória, voto, claim e modal carregam contexto do jogo/etapa. Clique antigo depois de trocar rodada, etapa, clã ou tabuleiro é recusado. Respostas registram recebimento na entrada do handler e ID Discord antes do fetch de autorização: não se promete igualdade de latência entre clientes.

CV2 rosa, ícone à direita, rodapé textual, sem content/embeds misturados, allowedMentions vazio, paginação, limite de texto 3900 e componentes/IDs testados. Sessões por autor/guild/canal/mensagem/evento/TTL; token por modal, bloqueio de concorrência e fingerprints de configurações/resultados antes/depois de awaits. Público recebe só regras/entrada/resultado; gabarito, resposta, cartela, layout, voto individual e motivos não aparecem na publicação ou em painel de adversário. Staff vê inscrições/scores/protocolos de prêmio, sem recuperar gabarito em texto. Anúncios H usam payload público seguro, inclusive relâmpago.

## Compatibilidade e arquivos

Sete módulos novos: gameRules, gameState, gameService, gameIntegrity, gameRuntime, gameView, gamePanels. Validator/hook opcionais preservam modelos G/I, APIs antigas e dados reais. G/I factories continuam seus contratos, e serviços genéricos de entrega/transição/scheduler recusam jogos J; publicação/correção/snapshot/outbox são reutilizados. ky.gincana minijogo agora oferece o catálogo J completo, mantendo Arena I em ky.gincana arena e no botão correspondente. Nenhum slash, dependência, intent ou pacote novo.

- src/commands/utilitys/ajuda.js
- src/commands/utilitys/gincana.js
- src/index.js
- src/modules/gincana/commands.js
- src/modules/gincana/gameIntegrity.js
- src/modules/gincana/gamePanels.js
- src/modules/gincana/gameRules.js
- src/modules/gincana/gameRuntime.js
- src/modules/gincana/gameService.js
- src/modules/gincana/gameState.js
- src/modules/gincana/gameView.js
- src/modules/gincana/interactionRouter.js
- src/modules/gincana/missionDomain.js
- src/modules/gincana/missionEngine.js
- src/modules/gincana/missionIntegrity.js
- src/modules/gincana/missionPanels.js
- src/modules/gincana/missionPublication.js
- src/modules/gincana/schedulerTransitions.js
- src/modules/gincana/ui.js
- src/services/gincanaStore.js
- tests/gincana-phase-j.test.js
- package.json
- docs/gincana/PROGRESS.md
- docs/gincana/REQUISITOS.md
- docs/gincana/DECISOES.md
- docs/gincana/BACKUP.md
- docs/gincana/ALTERACOES.md
- docs/gincana/FASE-J.md

## Verificações e resultados

Baseline check exit 0; baseline npm.cmd test 402/402. J inicial 41/41; ampliação 58/60: dois asserts de fixture foram corrigidos (messageText não inclui rótulo de botão; usuário sem staff não recebe botão staff, teste negativo agora forja explicitamente a ação). Produto não foi afrouxado para obter verde; logs preservados. UI focados 16/16; recuperação/limites 14/14; tipos/integridade 4/4; backup/restore isolado 1/1. Primeiro integrado 477/477, 0 falhas/skips/cancelled.

**Execução definitiva: 478/478 aprovados, 0 falhas/skips/cancelled (402 anteriores + 76 J), exit 0.** npm.cmd run check e node --check tests/gincana-phase-j.test.js, exit 0. Manifesto comprova fontes/testes/package congelados do início ao fim. Logs testes-definitivos.txt/testes-finais.txt/codigos-saida.json. Verificador real exit 0: 2 eventos válidos, sem erros/avisos; migrador dry-run exit 0, changed false. Dados reais, contratos, testes/helpers/scripts anteriores e lockfile preservados por SHA; documentos/IDs/literais da matriz conferidos. Diff no-index, snapshots antes/depois, inventários e resumo final em evidencias/fase-j/.

## Homologação, pendências e próxima fase

**Discord real: NÃO REALIZADO.** Nenhum bot foi iniciado, jogo real aberto, mensagem real publicada, seed, migração aplicada, restore real, poda ou push realizado. Backups/restores mencionados são somente dos fixtures isolados.

Checklist manual: publicar jogo em servidor de teste com backup, inscrever humanos de dois clãs, recusar bot/triagem/admin não configurado, testar cada tipo e prazos/penalidades, múltiplos usuários do mesmo clã, voto/claim repetido, pista/etapa/rodada antiga, perda de cargo/transferência, pausa/manutenção/restart/gateway, classificação/desempate/correção, privacidade e CV2 em desktop/celular. Conferir 20 questões e cartas/bingo, permissões/outbox/mensagem excluída. Não ativar retroativamente jogos de datas vencidas.

Checkpoints/ledger/entries e cartelas aumentam JSON e I/O; aviso >5 MiB permanece. Não prometer escala ilimitada, fazer poda silenciosa ou contar tempo offline. Backup e arquivamento devem preservar provas e operações. Estatísticas globais, antifraude/revisão ampliada, CSV/retenção/Hall/título/prêmios são K; auditoria geral/volume/homologação são L. Validações locais deste motor não equivalem a detecção de atenção, identidade ou fraude completa.

Próxima fase: **K — Estatísticas, conquistas e premiação**, somente após autorização.
