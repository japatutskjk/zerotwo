# Fase I — Voz e Arena

Fase executada: **I — Voz e Arena**. Data: 15/11/2026.
Status: **FEITA em implementação e testes automatizados; homologação manual Discord pendente**. Não é aceite global 4.0. Escopo I e adaptações indispensáveis de domínio/ACL/painéis/runtime das fases anteriores; J/K/L não executadas. Sem Git/HEAD no projeto real; sem commit ou push.

## Comportamento implementado

### Presença

Missão explícita em rascunho; staff configura 1–10 canais de voz deste servidor, visíveis ao bot, sem AFK/texto/stage. Usa GuildVoiceStates (não privilegiado), cache do gateway e humanos atuais não bots/não pendentes de triagem, pertencentes ao clã. Não depende de intent de membros para observar o cache de voz, nem faz fetch em massa; intent de membros continua opcional para outras funções C. Membro desconhecido não conta. Mute/deaf não é medidor de atenção e não gera inferência sobre fala.

Myroth fixa mínimo 5 × 20 minutos contínuos no mesmo canal. Outras edições configuram mínimo 1–50 e duração 1–240 minutos. Bônus fixo +10 uma vez por missão/clã; não multiplica pelos integrantes nem altera saldos pessoais. Cada guild tem observações distintas e cada pessoa contribui uma vez por canal/clã. Trocar canal, cair abaixo do mínimo, pausar missão/evento, entrar em manutenção ou expirar janela reinicia a continuidade. Mudança de equipe preserva a janela somente se ainda houver pelo menos o mínimo de pessoas efetivamente observadas naquele canal.

Tick 10s, eventos voiceStateUpdate e hook transacional de composição/estado. Clock/epoch injetáveis; intervalo entre observações maior que 20s, relógio regressivo, cache/intent/gateway indisponível, reconnect, resume ou reinício gera prova incerta e nova contagem, nunca minutos inventados. Na instalação/reconexão, janelas persistidas não herdam tempo offline. Tempo na tela é efetivamente observado, não Date.now menos início sem heartbeat.

Revisão staff exige lacuna identificada, intervalo ISO de pelo menos a duração dentro da janela e até o presente, justificativa/prova externa privada, revalidação e confirmação. Marca source staff_external_evidence: não chama isso de observação do bot. Prêmio prévio ou revisão repetida bloqueia duplicação. Provas e revisões append-only, prêmios/ledger/outbox no mesmo commit. Correção usa API auditada G, preserva prova e identidade, não reabre o prêmio.

Diagnóstico privado confere intent, gateway/cache e os canais/AFK/ViewChannel. KYOTA_VOICE_ENABLED=false omite o intent de voz sem tirar os demais comandos; missões não começam sozinhas. Nenhum áudio é capturado, gravado ou analisado; o bot não entra em call.

### Arena com arbitragem humana

Cada missão é uma sessão independente do evento/fase, com regras, inscrição de quatro representantes distintos elegíveis de cada clã, pelo menos dois clãs antes de iniciar. Staff autoriza uma única substituição de uma pessoa por clã antes do início com motivo privado. Não há substituição posterior silenciosa. Líder/vice só pode cadastrar o grupo inicial no próprio clã se o dono delegar representative.assign; não pode substituir, arbitrar, pontuar ou mudar políticas. Solicitação de substituição D permanece disponível conforme capacidade, para decisão da staff.

Rodadas completas de Quem sou eu?, Mímica, Quiz relâmpago oral e Stop verbal: tema/instrução privado da staff, regras específicas exibidas, turnos de representantes, duração 10–1800s, tentativas 1–20 e teto de score. Staff fornece oralmente temas/pistas/perguntas e registra para todos os clãs score e tentativas com razão; o bot não reconhece voz, mímica ou acerto automático. Clã:pontos:tentativas no modal privado, nunca no chat público. Uma rodada aberta por vez, até 100; arbitragem/anulação terminal imutável, actor/operationId/timestamp e decisão registrada. Expiração não decide vencedor nem concede pontos. Arbitragem tardia fica marcada explicitamente.

Pausa de missão/evento/manutenção conserva restante; desconexão, reinício ou lacuna de observação pausa o cronômetro e exige retomada explícita da staff, conservando somente até último checkpoint. Perda de representante por saída/transferência é auditada, pausa cronômetro e impede novas rodadas/classificação com inelegíveis; anular rodada conserva histórico. Manutenção bloqueia competição e conserva pausa própria.

Scores das rodadas são internos da Arena. Encerrar exige resolver rodada pendente e não premia sozinho. Confirmar resultado, com edição em andamento, converte classificação em bônus 40/30/20/10 (demais colocações 0); empate exige ordem completa sem duplicações e justificativa. Resultado, prêmios e ledger são atômicos/idempotentes. Snapshots finais existentes incluem missão, provas, representantes, rodadas e resultado. Pontos pessoais e comparador do ranking E preservados.

## Comandos e painéis

- ky.gincana presenca status: consulta privada agregada; staff tem configuração/diagnóstico/revisão.
- ky.gincana presenca diagnostico, configurar ou validar <nome|número|ID do clã>: entrada e sessão privadas da staff, formulários e Confirmar e salvar. Não ingere prova no prefixo.
- ky.gincana arena e ky.gincana minijogo criar|listar|abrir|encerrar|resultado|cancelar: entrada do gerenciador privado de Arena, operações feitas nos botões com revisão/confirmar. Não executam o verbo automaticamente.
- Botão Voz / Arena no painel raiz administrativo, subtela em ky.ajuda, seleção nas missões e publicação permanente G com redirecionamento mp1 → vi1. Atalho antigo missao modelo myroth 1/5 encaminha à nova tela, sem criar/iniciar automaticamente.
- Myroth fase 1/5: botões explícitos na nova tela, confirmação, calendário original UTC derivado do plano, sem scheduler/abertura/retroativos. Duplicação de plano recusada.
- Sessões vi1 privadas por autor/guild/canal/mensagem/evento/TTL, token por modal, fingerprints antes e depois de awaits, ACL atual e capacidade/representantes revalidados. Cancelar descarta intenção sem salvar. Membros veem somente agregados e resultados, sem tema/provas/motivos/IDs de presença. CV2 rosa, ícone à direita, rodapé textual, sem imagem grande, allowedMentions vazio; paginação, teto de texto e componentes testados com 25 clãs.

## Compatibilidade e decisões

Novos modelos engineVersion 2 ficam nas missions existentes. Schemas opcionais: não há migração aplicada a dados reais, campo obrigatório retroativo, nova dependência nem serviço de áudio. Factories G continuam G (inclusive rejeição explícita voice/quiz dos testes antigos); interfaces encaminham Voz/Arena ao factory I próprio. Configure/transição/entrega/resultados e jobs genéricos G/H recusam modelos I para impedir entrega falsa ou abertura sem representantes. APIs/capacidades antigas não são substituídas; histórico D de representante único continua intacto e separado dos quatro da Arena.

Hook synchronizeLive acontece antes do snapshot de ledger, dentro da transação B. Nenhuma mutação competitiva fora do ledger. Reutiliza awardMission, correção de prêmio e publicação/outbox G, anúncios H e snapshots F; não duplica mecanismos. Observações são checkpoints persistentes no JSON/ledger existente: isso aumenta tamanho e custo de I/O; aviso >5 MiB do store continua valendo. Tratar armazenamento/arquivamento operacional sem apagar ledger para obter desempenho; retenção/exportação ampliada é K/L. Monitoramento comprova conectividade observada, não presença atenta ou identidade/alt account.

## Verificações e evidências

Baseline npm.cmd run check: exit 0. Baseline npm.cmd test: 330/330, sem falhas/skips. Logs check-baseline.txt e testes-baseline.txt. Inicial I: 44/44. Ampliação I: 57/58; falha era o teste interpretar o customId público mp1 como se fosse o de sessão vi1, corrigida sem alteração do produto para mascarar falha. Teste agora confere identificador real e exercita publicação/abertura completa. Focados: 8/8; limites: 5/5; navegação: 2/2; ponte Myroth: 1/1. Integrados intermediários 395/395, 400/400 e 401/401; logs testes-integrados.txt e integrado-400.txt. Recuperação I/O 1/1; teste inicial preservado em recuperacao-io-primeira.txt, ajustado para aguardar o turno de liberação da fila, equivalente ao próximo tick real.

**Suíte final no código congelado: 402/402 aprovados, 0 falhas, 0 skipped/cancelled (330 anteriores + 72 I).** npm.cmd test, exit 0; npm.cmd run check, exit 0; node --check tests/gincana-phase-i.test.js, exit 0. Logs testes-definitivos.txt/testes-finais.txt/check-final.txt/check-testes.txt. manifesto-verificacao.json comprova fontes/testes/package iguais durante a suíte. Verificador real e migração dry-run com logs próprios. Verificador real já retornou 2 eventos válidos, sem erros/avisos; migrate dry-run changed false. Comparação SHA real e compatibilidade anterior nos arquivos de evidência da entrega final. Contrato canônico e original não editados.

## Testes manuais no Discord

**NÃO REALIZADOS.** Mocks/JSON/relógios controlados não certificam gateway ou permissões reais, desktop/celular. Não iniciou o bot nem ativou competições reais.

Antes de usar: conferir backup e um servidor de teste; criar presença e abrir manualmente; verificar cinco humanos na mesma call por 20 min, saída/reentrada/troca de canal, manutenção/restart, canal negado e revisão com prova. Testar Arena com quatro por clã, única substituição prévia, líder habilitado/revogado, rodadas dos quatro jogos, pausa/desconexão e arbitragem/empate/resultados/correção sem duplicar bônus. Conferir privacidade e CV2 em desktop/celular e publicação permanente. Não efetuar seed de datas vencidas nem habilitar jobs retroativos.

## Pendências e próxima fase

J: quiz competitivo com botões/gabarito, adivinhação, anagrama, código, memória, V/F, resposta rápida, bingo, votação, relâmpago e motores automáticos adicionais. Modo oral arbitrado aqui não é quiz automático. K: estatísticas/antifraude/Hall/prêmios/título e retenção; L: auditoria geral/homologação. Não marcar esses itens como feitos por haver Arena. Próxima fase: J, somente após autorização.

## Arquivos novos/alterados

- src/index.js
- src/services/gincanaStore.js
- src/modules/gincana/commands.js
- src/modules/gincana/interactionRouter.js
- src/modules/gincana/liveIntegrity.js
- src/modules/gincana/livePanels.js
- src/modules/gincana/liveService.js
- src/modules/gincana/liveState.js
- src/modules/gincana/missionDomain.js
- src/modules/gincana/missionEngine.js
- src/modules/gincana/missionIntegrity.js
- src/modules/gincana/missionPanels.js
- src/modules/gincana/schedulerPanels.js
- src/modules/gincana/schedulerService.js
- src/modules/gincana/schedulerTransitions.js
- src/modules/gincana/ui.js
- src/modules/gincana/voiceObserver.js
- src/commands/utilitys/ajuda.js
- src/commands/utilitys/gincana.js
- tests/gincana-phase-i.test.js
- tests/helpers/voiceDiscord.js
- package.json
- docs/gincana/PROGRESS.md
- docs/gincana/REQUISITOS.md
- docs/gincana/DECISOES.md
- docs/gincana/BACKUP.md
- docs/gincana/ALTERACOES.md
- docs/gincana/FASE-I.md

Inventário, snapshots antes/depois, comparação SHA, patch completo local e logs: evidencias/fase-i/. Nenhum push.
