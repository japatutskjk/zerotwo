# Alterações locais da Fase A

Não há Git nesta pasta. O patch de código/testes está em evidencias/alteracoes.patch; inclui somente package.json, diagnóstico novo e suíte nova. A documentação nova é revisável diretamente nesta pasta. O contrato original foi preservado e sua cópia canônica tem SHA-256 idêntico, registrado em evidencias/integridade.json.

O inventário SHA-256 confirma que todos os arquivos src, a suíte original e package-lock.json permaneceram iguais durante a Fase A. Não há migração de dados reais nem edição de segredos.

## Rodada B

Lista de arquivos e comportamento em FASE-B.md. Comparação SHA-256 com o inventário A em evidencias/fase-b/comparacao-fase-a.json, hashes atuais em evidencias/fase-b/inventario.json. As duas suítes anteriores e lockfile permanecem preservados. Não há Git, logo não há diff contra HEAD; não apresentar hashes como patch reconstruível. Dados reais só receberam metadados de fundação, após backup; compatibilidade em evidencias/fase-b/compatibilidade-real.json.

## Rodada C

Fontes e comportamento em FASE-C.md. Hashes antes/depois contra o inventário B em evidencias/fase-c/comparacao-fase-b.json; hashes atuais em inventario.json. Novos arquivos têm patch integral em novos-arquivos.patch. Não há Git nem conteúdo prévio integral para diff dos arquivos modificados: essa limitação permanece explícita em revisao-local.md. Três suítes anteriores e package-lock.json intactos. Dados reais/segredos/backups não editados.

## Rodada D

Snapshot integral de fontes/scripts/testes antes e depois preservado em evidencias/fase-d/antes e depois, sem JSONs reais ou segredos. Diff local completo em evidencias/fase-d/alteracoes.patch, produzido por git diff --no-index (exit 1 esperado por diferenças). Hashes em inventario-antes.json/inventario-depois.json e comparacao.json. Quatro suítes anteriores e package-lock.json intactos. Não há repositório Git/HEAD: diff local não é branch, commit ou push. Comportamento/decisões em FASE-D.md e DECISOES.md.

## Rodada E

Snapshot antes/depois de fontes/scripts/testes em evidencias/fase-e/antes e depois; diff completo em alteracoes.patch (git diff --no-index, exit 1 esperado). Dois arquivos de testes anteriores foram adaptados às regras explícitas de motivo e desempate, sem remoção de casos/asserts; ver FASE-E.md. B/C/D e lockfile intactos. Comparação em comparacao.json; hashes de config/eventos reais em dados-integridade.json confirmam bytes inalterados, sem copiar conteúdo sensível. Sem Git/HEAD/commit/push.

## Rodada F

Fontes/scripts/testes antes e depois em evidencias/fase-f/antes e depois, inventário SHA-256, comparacao.json e patch completo git diff --no-index (exit 1 por diferenças). Git/HEAD não existem no diretório real; isso não é branch, commit ou push. A/B/C/D/E e helpers continuam com os mesmos bytes; o teste original recebeu somente motivo obrigatório numa chamada de reabertura. Lockfile e scripts intactos. Comportamento, gramáticas, pendências, arquivos e verificações em FASE-F.md. Dados reais com hashes idênticos, sem snapshots dos conteúdos privados. PROGRESS.md registra o resultado da suíte final.

## Rodada G

Inventários SHA-256, snapshots de fontes/scripts/testes antes/depois, comparacao.json e patch integral git diff --no-index em evidencias/fase-g/. Exit 1 do diff indica diferenças; Git/HEAD seguem ausentes. Novos motores de missão/entrega/evidência/publicação e integrações estão listados em FASE-G.md. Backup/restauração e verificador de manutenção foram estendidos apenas para o pré-requisito das evidências binárias.

Suítes A–F, original, helpers e package-lock preservados byte a byte; package.json acrescenta a suíte G. Sem novos pacotes/segredos. Documentação/rastreabilidade atualizadas; progresso F preservado. Dados reais inalterados por hash, verificador/dry-run em logs. Nenhum push/commit/startup/publicação/importação/restore/poda real.

## Rodada H

Snapshots de fontes/scripts/testes antes/depois, inventários SHA-256, comparacao.json e patch completo git diff --no-index em evidencias/fase-h/. Git/HEAD continuam ausentes; exit 1 do diff indica diferenças. Lista completa e fluxo operacional em FASE-H.md.

Nova suíte H; todos os testes anteriores/original/helpers/scripts e package-lock mantêm os bytes da baseline G. package.json só adiciona a suíte H. Integrações de manutenção C/F/G e extração da transição G preservam APIs, com teste de regressão. Sem pacote, slash, intent, segredo, dado real, backup ou push. Documentos PROGRESS/REQUISITOS/DECISOES/BACKUP/ALTERACOES/FASE-H atualizados; progresso G preservado.

## Rodada I

Fontes/scripts/testes antes das alterações em evidencias/fase-i/antes; documentos H copiados antes da primeira edição documental. Snapshots depois, inventários SHA-256, comparacao.json e alteracoes.patch completos na entrega. Git/HEAD ausentes; patch por git diff --no-index, exit 1 esperado por diferenças; não há branch/commit/push.

Novos módulos liveState/liveService/liveIntegrity/voiceObserver/livePanels, suíte I e helper voiceDiscord. Integrações em store/validador/missões/ACL de entrega/scheduler/índice/roteadores/UI/ajuda e package.json para incluir a suíte. GuildVoiceStates não privilegiado, sem pacote novo; opt-out explícito. Arquivos detalhados em FASE-I.md. Testes anteriores, helpers anteriores, scripts e lockfile preservados por hash. Contratos original/cópia intactos; matriz mantém 476 registros.

Homologação real pendente. Sem iniciar bot, seed, migração aplicada, envio, restore, poda ou modificação de config/eventos reais. Verificações/falhas intermediárias e resultado final registrados em PROGRESS/FASE-I e logs.

## Rodada J

Novos gameRules/gameState/gameService/gameIntegrity/gameRuntime/gameView/gamePanels e suíte J; integrações mínimas no store/validador/roteadores/índice/missões/publicação/UI/ajuda. Package test inclui J, sem nova dependência/intent/slash. FASE-J.md lista todos os arquivos e regras de cada um dos doze tipos.

Snapshots de src/scripts/tests/package/lock e documentos I antes de qualquer alteração em evidencias/fase-j/antes; depois e inventários/patch/comparacao.json na entrega final. Manifesto verifica fontes congeladas durante a última suíte. Git/HEAD ausentes: diff via git diff --no-index, exit 1 por diferenças, sem branch/commit/push. Progresso I preservado no snapshot anterior.

Testes/helpers/scripts anteriores e lockfile iguais por SHA, contratos original/cópia e 476 literais preservados. JSONs reais inalterados; verificador e migrate dry-run somente leitura. Logs intermediários, incluindo falhas de dois asserts de fixture, preservados; resultado final em PROGRESS/testes-definitivos. Homologação real/desktop/celular permanece pendente; sem startup/seed/publicação/restore/poda/migração aplicada.

## Rodada K

Novos statisticsService, achievementsService, antifraudService, championRules, recognitionDomain/Service/Integrity/Files/ViewState/Panels/Config, privacyRules, exportService, historyService, hallService e prizeDelivery; suíte K com 70 testes. Integrações em store/configuração/integridade/snapshots/backup/auditoria/roteadores/UI/ajuda, extração do factory J e maintenance verify. package test inclui K; lockfile/dependências mantidos.

Snapshots antes/depois, inventários SHA, comparação e patch no-index em evidencias/fase-k/. Sem repositório Git/HEAD, nenhum commit/push. Testes/helpers anteriores e scripts exceto integração maintenance preservados; contratos/476 literais intactos. Dados reais apenas verificados por SHA/verificador/dry-run. Falhas intermediárias mantidas nos logs, com correções descritas em FASE-K.md. Resultado integrado final em PROGRESS.md. Discord desktop/celular pendente; nenhum startup/seed/operação externa/restore/poda/migração aplicada.

## Rodada L

Novos diagnosticService/diagnosticPanels, logger operacional, suíte L e HOMOLOGACAO/FASE-L. Integração do prefixo/roteador; CLI diagnose atualizado; maintenance omite erro bruto; ajuda principal paginada; inicialização explica intents privilegiados; verifyData/foundationMigration/backupService recusam futuro antes de restaurar. Package test inclui L, sem nova dependência/intent/slash. Sintaxe e regressão final constam em PROGRESS.

Fontes/scripts/testes/docs antes/depois, hashes, comparação e patch local em evidencias/fase-l/. Contratos e 476 literais preservados. Suítes/helpers anteriores/lockfile intactos. Não há Git/HEAD; nenhum commit/push. Nenhum bot iniciado, segredo lido ou dado/backup real alterado. Logs de falhas de caracterização e novos fixtures preservados. Homologação desktop/celular/Portal pendente, não declarar 4.0 global concluída.

## Complemento L — Configuração/ajuda

Novos configReader.js/helpContent.js e suíte gincana-config-help.test.js. Integrações em config.js, guildConfig.js, configDraft.js, verifyService.js e fachada ajuda.js. Package test inclui nova suíte. Dois testes históricos de ajuda adaptados ao perfil/visibilidade corrigidos; demais testes/helpers/scripts/lock mantidos. Sem dependência/intent/slash novo.

Snapshot anterior completo e hashes/diff local em evidencias/fase-l-complemento/. Contratos/476 literais e dados reais preservados. Expectativas incompatíveis registradas antes de alterar os testes; nenhuma prova removida/ignorada. Manual Discord continua pendente; relatório no workspace outputs/Kyota-Config-Ajuda-Entrega.md.

## Correção — erros privados / inscrições

Novo src/services/errorReporter.js e tests/error-reporting.test.js; integração em prefixCommands, index, panels, chatPrompt, comandos/config, outbox, provisioning e audit. Painel administrativo de inscrições remove botão groups duplicado quando grupos estão ativos. Package test inclui suíte; nenhum pacote/intent/slash novo.

Snapshot antes/depois, manifesto de fontes, logs e patch local em evidencias/correcao-logs-inscricoes/. Suítes/helpers/scripts/lock anteriores preservados. Dados reais e contrato intactos; nenhuma DM real/startup, backup/restore/poda real ou push. LOGS-ERROS.md contém operação e limitações.

## Assistente por guilda e orientação de pré-requisitos

Adicionados wizard CV2, infraestrutura recuperável, schema opcional e mensagens de uso. Integrações mínimas em bootstrap/config/prefixo/painéis e provisionamento de nomes. Nova suíte setup-wizard; testes/helpers/scripts antigos e lockfile preservados. Evidências: configuracao-automatica, com snapshot antes/depois, SHA e patch sem Git repository. Nenhuma API real, edição de segredo/dado ou push.

## Refinamento de interface e correção de privacidade do assistente

Infraestrutura recuperável com substituição privada confirmada, validação e orientação específicas; novo presentation.js e suíte interface-refinement. Revisados helpers de apresentação, raiz/roteador, ajuda/catálogos, missões/publicação, minijogos, Voz/Arena, inscrições, reconhecimento, avisos, agendamento e diagnóstico. Acrescentados testes ao setup e atualizadas oito suítes somente para contratos visuais/navegação. Package inclui a suíte nova; helpers/scripts/lockfile intactos. Evidências completas: correcao-privacidade-setup.

## Revisão integral e horários nativos — 16/11/2026

Novo discordTime e suíte system-review. Atualizados painéis/entradas de automação, inscrições, missão/evento, presença e filtro diário, com datas Discord; removida a escrita de fuso pela interface. Corrigidos preenchimento/concorrência, allowlist de edição legada e templates, controles por tipo de minijogo e listener de lock. Campos antigos/UTC não apagados. Duas expectativas da UI de fuso em H foram adaptadas; helpers/scripts/lock intactos. Evidências e patch: revisao-integral-horarios.
