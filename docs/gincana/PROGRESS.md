# Progresso — revisão integral e horários nativos

Rodada atual autorizada: revisão de todos os módulos/comandos e remoção da escolha manual de fuso. **IMPLEMENTADO E VALIDADO EM REGRESSÃO COMPLETA**.

Inventário inicial de 112 arquivos, estrutura atual de 113, quatro comandos e 622 referências relativas no levantamento, sem import ausente. Revisão por famílias e correções em horários, edição concorrente, inscrições, modelos, controles de minijogos e liberação de lock. Detalhes em REVISAO-INTEGRAL-HORARIOS.md.

26/26 casos novos focados e 176/176 na integração preliminar passaram. **Regressão final: 697/697 aprovados, zero falhas/cancelamentos/skips, exit 0.** Todos os 18 arquivos do npm test executados com node --test --test-concurrency=4; 671 anteriores + 26 novos. npm.cmd run check e sintaxe da suíte nova: exit 0. Fontes/testes/scripts/package conferidos por SHA antes/depois, sem mudança durante a execução. Verificador real: duas edições válidas, zero erros e 3 avisos offline. Migração somente dry-run: changed false. Hashes dos dados reais iguais desde o início. Evidências em evidencias/revisao-integral-horarios/.

Compatibilidade: UTC/leituras antigas preservados internamente; fuso deixa de ser opção dos comandos. Não apagar nem converter dados históricos. Prefixo ky., regras, permissões e persistência por guilda mantidos.

Pendências: homologação real no Discord desktop/celular após reiniciar; Portal/permissões reais e recursos externos não são certificados offline. Sem bot iniciado, edição de segredo, restore real ou push. Próximo passo: testar os campos 30m / horário nativo na guilda de teste.

## Registro anterior

# Progresso — refinamento visual e privacidade do assistente

Rodada atual: correção da criação automática com categoria preexistente e refinamento solicitado de gincana/ajuda/missões/minijogos/avisos. **IMPLEMENTADO E VALIDADO EM TESTES AUTOMATIZADOS**. Escopo adicional autorizado, não nova fase.

Feito em código: prévia de substituição de categoria/log privado, preservando anteriores; tentativa identificável/recuperável; mensagem específica sem dicas repetidas. Interface comum sem imagens, divisórias limitadas e rótulos com emojis; catálogo de ajuda/assuntos; navegação principal por áreas; gerenciamento de missão/jogo por seções; situações traduzidas; resumos legíveis; avisos sem marcador visível; missão criada enfileira embed com Concluir missão e entrega privada, sem premiação por clique.

Testes específicos: 47 do assistente passaram, mais uma corrida adicional isolada; 17 de interface passaram, mais criação guiada isolada. A regressão final inclui todas as suítes e casos novos.

**Verificação concluída: 671 casos distintos com evidência de aprovação após retestes.** Execução integral dos 17 arquivos: 666 aprovados e cinco falhas de expectativas visuais antigas, exit 1. Após ajustar navegação/rótulos e restaurar a informação de pseudônimos na ajuda, reteste de integração 31/31 e Voz 2/2, exit 0, incluindo os cinco casos afetados. Não foi alegada nova execução integral verde depois desses ajustes. npm.cmd run check final e sintaxe: exit 0. Manifestos SHA registram a execução integral e a revisão final coberta pelos retestes. Verificador real: duas edições válidas, zero erros e 3 avisos offline. Migração dry-run changed false. Logs em evidencias/correcao-privacidade-setup/.

Arquivos/evidências: REFINAMENTO-INTERFACE.md e comparacao-fontes.json em evidencias/correcao-privacidade-setup/. Prévia de nove telas com dados fictícios em outputs/Kyota-Previa-Interface.html no workspace. Não é homologação Discord.

Pendências: reiniciar o bot; reabrir ky.config automatica e confirmar a substituição proposta; testar a nova navegação e missão no Discord desktop/celular, com permissões/Portal reais. Não houve início de bot, edição de segredo, migração aplicada ou push. Opções avançadas de gabaritos preservam JSON privado, fora da configuração comum; largura é controlada pelo Discord.

## Registro anterior

# Progresso — configuração automática por guilda

Rodada atual: solicitação adicional de orientação de uso e assistente `ky.config automatica`. **IMPLEMENTADO E VALIDADO EM TESTES AUTOMATIZADOS**. Não é fase nova do contrato.

Feito: wizard CV2 de seis etapas, confirmação/Save, canais automáticos ou vinculados por seletor/ID no chat, edição/equipe por nome no chat, editores privados existentes, validação final; defaults persistidos por guilda em Ready/GuildCreate sem reset de configurações; padrão visual de canais para novas guildas; orientações para argumentos/pré-requisitos. Ativação/criação são confirmadas pelo dono. Logs privados da rodada anterior preservados.

39/39 testes específicos passaram. **Final: npm.cmd test → 644 aprovados, 0 falhas/skips/cancelled (605 anteriores + 39 novos), exit 0.** npm.cmd run check e node --check tests/setup-wizard.test.js → exit 0. Manifesto SHA confirma fontes/scripts/testes/package congelados. Verificador real: 2 eventos válidos, sem erros/avisos. Migração dry-run: changed false; dados reais intactos. Evidências em evidencias/configuracao-automatica/.

Arquivos: setupWizard, setupInfrastructure, setupSchema e commandGuidance novos; integrações em index, guildConfig, prefixCommands, config, commands, panels, errorReporter, configDraft, verifyService, helpContent e provisioningService; nova suíte setup-wizard e entrada no package.json. Detalhes em CONFIGURACAO-AUTOMATICA.md e comparacao-fontes.json.

Pendências: homologação manual Discord/desktop/celular, permissões/Portal e criação real. Nenhum bot iniciado, segredo lido/alterado, dado real modificado ou push. Próximo passo: reiniciar a versão e executar o assistente em servidor de teste com dono autorizado. Sem reabrir lacunas anteriores como se estivessem concluídas.

## Registro da entrega anterior

# Progresso — correção de inscrições e logs de erros

Rodada atual: **relatório privado de erros de todos os comandos e correção 50035 reproduzível nas inscrições**. Status: **IMPLEMENTADO E VALIDADO EM TESTES AUTOMATIZADOS**. Não é uma nova fase do contrato.

Novo errorReporter com contexto central de prefixos/interações, relato ao OWNER_ID por DM, bloco técnico e explicação em português, detalhes de validação Discord, redação de credenciais, logs locais/recibos, dedup e agrupamento de repetições. Integração em painéis, comandos, prompts e entregas. Falha de DM preserva log local e não gera recursão.

Corrigido custom_id duplicado no painel administrativo de inscrições quando grupos estão habilitados. A falha foi reproduzida localmente; o log real isolado 50035 não identifica sozinho seu campo exato. LOGS-ERROS.md detalha cobertura, uso e limites.

15 testes novos focados passaram. Suíte anterior 590/590 é a referência preservada; nenhuma suíte/helper antiga foi modificada nesta rodada.

**Final: npm.cmd test → 605 aprovados, 0 falhas/skips/cancelled (590 anteriores + 15 novos), exit 0.** npm.cmd run check e node --check tests/error-reporting.test.js → exit 0. Fontes/scripts/testes/package congelados e conferidos por SHA antes/depois. Logs em evidencias/correcao-logs-inscricoes/testes-final.txt e exit-final.json.

Verificador/dry-run e hashes protegem dados reais. Nenhum bot iniciado/DM real/push ou alteração em segredos, backups e dados reais. Reiniciar o bot para carregar a atualização; homologação Discord segue pendente. Fases e pendências anteriores ficam registradas nos documentos e entregas anteriores.

Os hashes reais mudaram entre o início e a pré-regressão, com registros de interação nas guildas reais durante uso do bot (configuração, entrada em jogo e criação de atividade). Não houve restauração ou sobrescrita desse estado mais novo. Os hashes permaneceram iguais entre a pré-regressão e a entrega. Os testes usaram diretórios isolados. Ver dados-integridade.json; os avisos offline atuais exigem conferir placar/outbox e recursos no runtime.


## 16/11/2026 — anexos e marca Zero Two

Pedido explícito posterior ao contrato: adotar exclusivamente `zero.`, marca visível Zero Two, catálogo personalizado de `message.txt` e UX de `COMO EU QUERO.pdf`. Os textos normativos/IDs dos requisitos históricos continuam preservados; esta autorização substitui as expectativas antigas de prefixo, marca e prazo dos painéis. Referências atuais: [ZERO-TWO-UX.md](ZERO-TWO-UX.md) e [TUTORIAL-ZERO-TWO.md](TUTORIAL-ZERO-TWO.md). Identificadores duráveis e variáveis de ambiente legadas são mantidos como compatibilidade técnica; mensagens novas não exibem a marca anterior. Homologação no Discord permanece pendente.


**Entrega Zero Two concluída em código:** regressão 713/713, foco 85/85 e runtime 16/16 aprovados; sintaxe e verificador exit 0. São **16 testes novos** além dos 697 anteriores, incluindo o observador ao vivo. Ver ZERO-TWO-UX.md e evidencias/zero-two-ux/summary.json para os manifestos e o reforço final de sessão. Hashes reais preservados, dry-run sem alterações. Homologação no Discord continua pendente; nenhuma fase histórica é encerrada por esta atualização.


## 17/11/2026 — gincana única, cinco equipes e inscrições por escolha

Atualização posterior explicitamente autorizada pelo proprietário; não encerra nem reclassifica fases históricas. A interface nova trata a própria gincana como evento. O motor antigo foi mantido para integridade e compatibilidade de dados.

**Código integrado:** novo hub privado por perfil, cinco equipes com cargo/chat/canal de pedidos automáticos, inscrição com escolha e confirmação, candidatura a cinco vagas de líder, avaliação por líder/vice/admin, cinco apresentadores e cinco jogos, canais públicos com Salvar, aviso com prévia/webhook existente, ajuda por catálogo, republicação vinculada ao canal atual e reparo confirmado de recursos.

**Compatibilidade:** versão de fluxo 1 para a reformulação; versão 0 caracteriza o comportamento histórico. Fixtures históricas foram explicitamente marcadas com versão 0, sem desativar funcionalidades/testes. Motores de pontos, missões, jogos, scheduler e auditoria continuam existentes. Backoff de outbox passa a contar também o horário efetivo da falha, respeitando retry_after em operações lentas; o teste não depende mais do tempo de execução do disco.

**Testes nesta etapa:** regressão intermediária 758/758; 25/25 focados do fluxo novo; últimos 5/5 de configuração, reset preparado e reparo. A regressão final concluiu **763/763 aprovados, 0 falhas, 0 cancelados e 0 skips**, incluindo 28 testes novos; exit 0, duração 536730 ms. Sintaxe completa e verificador real: exit 0. Verificador real: ok, três gincanas observadas na leitura; avisos antigos de placar/outbox/recursos continuam documentados. Esses dados continuam sendo usados pela instância antiga e não foram sobrescritos durante os testes.

**Reset autorizado:** mecanismo de limpeza com backup fixado/verificado, journal, recibo e trava exclusiva. O pedido de uso único foi preparado em `data/.five-reset-request.json` depois da validação final. O CLI grava somente o pedido, sem reset dos JSONs. config.json permaneceu igual; gincanas.json mudou entre as observações com o escritor antigo ativo. Não houve restauração/sobrescrita pelo agente; ver queue-verification.json. A instância antiga ainda renova o heartbeat; não foi removida a trava nem aplicada limpeza concorrente. Configurações por guilda e recursos físicos do Discord serão preservados.

**Artefatos:** GUIA-CINCO-EQUIPES.md e REFORMULACAO-5-EQUIPES.md; fontes novas gincanaFive*, teste gincana-five.test.js e script gincana-reset-five.js. Manifestos SHA, arquivos alterados e logs ficam no workspace Documents/Codex/2026-11-10/c/work/gincana-five. Prévia ilustrativa: outputs/Zero-Two-Cinco-Equipes-Preview.html.

**Pendência real:** parar/reiniciar a instância antiga para consumir o reset e carregar o código; homologar no aplicativo e navegador Discord com as contas/permissões reais. Nenhuma conexão do bot, mensagem, DM real ou push foi executado pelo agente.


## 17/11/2026 — reset aplicado após confirmação da parada

O proprietário confirmou que parou o bot e escolheu definir nomes das equipes e os cinco apresentadores pelo painel do Discord. A trava anterior estava ausente. O pedido preparado foi consumido sob trava exclusiva: **3 gincanas e 5 equipes limpas em 2 guildas**, com backup fixado e verificado.

Verificador real após a limpeza: **0 gincanas, 0 erros, 0 avisos**. Comparação com o backup confirmou preservação integral das configurações, alterando apenas a seleção corrente e a versão do fluxo. Pedido removido, recibo persistido e trava liberada. A limpeza não será repetida na próxima inicialização. Cargos/canais/mensagens do Discord não foram apagados.

Evidência: `evidencias/reformulacao-cinco/reset-applied.json`. Backup: `data/backups/antes-reformulacao-cinco-1794918719704-825bafd6`. Inicie com `npm start`; use `zero.gincana` → Equipes para os nomes e `zero.gincana apresentadores` para os responsáveis. Nenhum login do bot pelo agente.


## 18/11/2026 — configuração da gincana totalmente zerada

Novo pedido explícito: começar a configuração do zero. Diferentemente do reset anterior, este pedido inclui apagar as configurações por guilda e seu histórico de operações. A instância estava parada, sem trava ativa.

Aplicado sob trava exclusiva, com backup fixado/verificado e journal recuperável: `config.json` e `gincanas.json` agora contêm objetos vazios. Foram removidas duas configurações de guilda, incluindo administradores, canais, opções, auditoria/recibos de operações armazenados na configuração. Nenhuma configuração de outro comando existia nesses registros. Não foi feito login do bot. Cargos/canais/mensagens do Discord, credenciais, logs e backups foram preservados.

Verificador real: zero gincanas, zero erros e zero avisos. Inicialização isolada confirmou novos padrões: gincana desativada, versão de fluxo 1, administradores/canais/apresentadores não definidos. Os JSONs reais continuaram vazios após essa verificação. Recibo local: `data/.gincana-full-reset-receipt.json`. Evidências e caminho do backup: `evidencias/reset-completo-configuracao-2026-11-18/`.

Próximo uso: `npm start`, depois `zero.config automatica` para configurar tudo novamente. Esta atualização substitui a decisão anterior de preservar as configurações da gincana; nenhum código de funcionalidade foi alterado.


## Refinamento de 19/11/2026

Integrações de configuração/recursos existentes, perfis, painéis fixos, mídia recebida no chat, catálogo completo, mini-jogos com sala temporária privada, auditoria/erros padronizados, avisos por adesão e Ver como. A implementação preserva os dados reais e os contratos anteriores. Consulte [REFINAMENTO-2026-11-19.md](REFINAMENTO-2026-11-19.md) para o mapa de arquivos e a validação; o [guia](GUIA-CINCO-EQUIPES.md) descreve o uso.

## 20/11/2026 — simplificação de painéis, prazo e reset por guilda

Implementação da atualização solicitada: catálogo de configuração, missões guiadas, preparação/apresentação/resultados de mini-jogos, emojis sem marcador genérico, prazo de dez minutos e ausência de TTL para organização, consentimento de DM na primeira abertura e `zero.resetar` com confirmação e retomada. Configuração automática inclui painel e mini-jogos, além dos destinos anteriores.

Guia e limites: [UX-2026-11-20.md](UX-2026-11-20.md). Os 16 testes novos passaram, e as etapas intermediárias de aceitação passaram (88 testes) e de política/interface passaram (50 testes). Resultado final registrado abaixo; os totais intermediários não substituem a regressão geral.

Nenhuma alteração dos dados reais, login do bot ou push. O diretório não é um repositório Git; as evidências usam manifesto SHA-256 e cópia explícita dos arquivos alterados.


### Encerramento da atualização — 21/11/2026

Implementação concluída e verificada automaticamente. `npm run check`: saída 0. Regressão integral do código final: 808 casos (795 passaram; 13 falhas de expectativas antigas de navegação e registro). Depois de adaptar apenas o helper de testes ao catálogo e incluir `resetar` na lista esperada, os 13 casos passaram no reteste filtrado, saída 0. Seu resumo de 28 entradas inclui 15 arquivos sem caso selecionado; não contar essas entradas como testes funcionais adicionais. Não houve mudança de produção entre a regressão e o reteste.

Evidências: `evidencias/ux-2026-11-20/`, com logs, códigos de saída, manifesto SHA-256 e snapshot dos arquivos relacionados. Guia e lista de arquivos: `UX-2026-11-20.md`. A homologação no Discord é pendente; nenhum login/ação real foi realizado. Próximo passo: reiniciar o processo e verificar painel, inscrição, dia de jogo, pistas e reset no servidor de teste. Sem push.


## Ajuste pontual de emojis — 21/11/2026

Ajuda agora usa identidade por categoria e ícones por comando também no texto. Removido o fallback indiscriminado de leitura das categorias. O resolvedor compartilhado distingue administração, liderança, equipes, canais, publicação, imagens, entregas, avisos, pontos, resultados, prêmios e navegação; reconhece emojis personalizados já declarados. Arquivos: `emojis.js`, `gincanaFiveHelp.js`, `helpContent.js`, `commandCatalog.js`. Validação restrita à sintaxe dos arquivos alterados; sem suíte de testes ou revisão geral.

Preferência explícita do proprietário: não executar testes longos ou revisão ampla até que ele peça uma **REVISÃO**.


## 2026-11-22 — Reaproveitamento e republicação manual
- Inscrições conferem os recursos vinculados à guilda/equipe no Discord antes da publicação. Estado antigo de preparação é corrigido somente após diagnóstico válido; ausência ou divergência informa a equipe e a ação necessária. Nenhum recurso é adotado apenas pelo nome.
- Publicar novamente gera nova mensagem: inscrições atuais e legadas, painel fixo, missões/jogos, ranking e Hall. Atualizações automáticas mantêm o vínculo atual. Entregas incertas precisam ser reconciliadas antes de outro envio.
- Mensagens antigas são preservadas para exclusão manual; controles que exigem a geração atual continuam protegidos contra painéis substituídos.
- Mantida a consulta aos vínculos existentes no provisionamento e no assistente automático; não houve reset nem alteração dos dados reais.
- Verificação curta: `node --test tests/gincana-republish.test.js`, 4/4 passaram (~4,2 s); sintaxe dos módulos alterados. Testes de expectativas antigas do painel fixo foram ajustados, sem execução da suíte completa, conforme pedido do usuário.
- Falta validar visualmente no Discord após reiniciar a instância. Nenhuma chamada real de publicação foi feita neste trabalho.


## 2026-11-22 — Assistente progressivo e padrão de teste
- `zero.config automatica` abre sempre o assistente; a navegação prioritária não é removida para o menu de ações extras. Políticas usa um catálogo e mantém Próximo: revisão final visível. Criação manual usa a gincana atual de cinco equipes.
- `zero.config automatica padrao` prepara e valida os 12 recursos base, cinco equipes com cargos/chat/pedidos privados e os cinco dias com jogos e questões/pistas de exemplo. Reexecução reutiliza vínculos e preserva conteúdo existente. Conclusão só é salva após conferência; falhas preservam etapas concluídas.
- Padrão: 10 vagas/equipe, 50 inscrições, capacidades de liderança para entregas, avisos e agendamentos ativos, apresentador inicial = executor se ainda não houver apresentação configurada. Modo de teste permite menos de cinco apresentadores; líderes e participantes são escolhidos manualmente. Salvar cinco apresentadores distintos retorna ao requisito normal.
- Modelos: prévia privada, edição e publicação de teste explicitamente marcada; o teste não gera DMs. Inscrições da gincana atual disparam os modelos corretos. `zero.gincana anuncios` passa a abrir o painel de agendamentos, mantendo aviso/anuncio no fluxo simples.
- Modelos automáticos acompanham ações reais; configuração não começa competição nem agenda datas fictícias. Abertura dos jogos segue a apresentação. Nenhum envio real ou alteração de guilda foi realizado pelo agente.
- Verificação pontual: `node --test tests/gincana-setup-default.test.js`, 3/3 passaram (~12 s na execução final), incluindo reaproveitamento em segunda execução. Sintaxe dos arquivos alterados conferida. Sem suíte completa/revisão longa.
- Validação no Discord pendente após reiniciar o bot; permissões externas e hierarquia continuam exigidas e são reportadas pelo assistente.


## 2026-11-23 — Erros de inscrição observados na Myroth
- Evidência: registros locais `errors-2026-11-24-0.jsonl` e `commands-2026-11-24-0.jsonl` (UTC; sessão de 23/11 em São Paulo). Falha reproduzida: aviso registration_open acessava registration.closesAt sem registro legado no fluxo de cinco equipes.
- Corrigidas as duas verificações do anúncio para ausência do registro legado. Teste de entrega com webhook simulado confirmou envio.
- Inscrições/entrada/consentimento recebem ACK antes dos middlewares e consultas; ações de modal continuam com resposta inicial disponível. Outbox cede o event loop entre tarefas para reduzir disputa com interações. Isso mitiga 10062; rede/carga real ainda precisam ser observadas após reinício.
- Entrada pública de gincana agora permite abrir sessão própria para outro membro; propriedade e vínculo da mensagem continuam obrigatórios nas sessões privadas. Ajuda compartilhada abre uma cópia privada com as permissões do usuário atual.
- Consentimento repetido retoma a navegação sem reativar preferências revogadas; trava local impede duas gravações concorrentes. Cliques durante operação e confirmação já consumida recebem orientação sem nova mutação.
- Logs também mostraram resets executados via Discord e uso posterior da gincana desativada; não foram tratados como falha de inscrição. Nenhum dado real foi editado nem evento foi reiniciado/recriado pelo agente.
- Verificação: 3 testes em `tests/gincana-myroth-errors.test.js` + 2 testes filtrados de consentimento em `tests/ux-update.test.js`; 5/5 passaram. Apenas sintaxe e regressões focadas, sem revisão/suíte completa.


## 2026-11-24 — Categoria única e sincronização da criação
- Provisionamento atual de equipes (painel/chat/assistente) garante a categoria privada registrada no mesmo estado do assistente automático. Criação restrita da categoria não cria canais públicos ou exige webhooks; sistema é registrado como ator interno.
- Preparação da infraestrutura serializada por guilda; categoria e intenções incertas são reaproveitadas, sem adoção por nome. Canais anteriores gerenciados são organizados preservando suas permissões.
- Novas categorias e canais recebem posição zero; canais de equipe/pedidos e salas de resposta são posicionados no topo dentro da categoria, que também sobe. Recursos alheios não são reparentados.
- Formulário de equipes captura a lista de equipes e quantidade de campos na abertura. Mudança por chat/outro painel exige reabrir o formulário antes de gravar; nomes não são descartados silenciosamente.
- Verificação pontual: regressões de republicação 4/4, testes de categoria concorrente e conflito formulário/chat 2/2; teste adicional de coexistência com assistente automático registrado em `tests/gincana-team-sync.test.js`. Não é uma revisão completa de todos os comandos.
- Nenhuma alteração foi executada nos dados ou canais reais do Discord. Requer reinício da instância para usar o código novo.

## 2026-11-25 — Revisão retomada
- Revisão anterior interrompida não contou como suíte concluída. Relatório consolidado: REVISAO-2026-11-25.md.
- Corrigidos reparo da geração atual de missão, retomada de posicionamento, compatibilidade com categoria manual e reset com criação de recurso sem confirmação.
- npm test passou a descobrir todos os arquivos de teste. Casos antigos de republicação/assistente foram alinhados aos pedidos vigentes, sem remover verificações de autorização.
- Verificação focada: team-sync 6/6, recuperação 2/2, reset 6/6; sintaxe aprovada. Suíte completa ainda em execução, consultar evidencias/revisao-2026-11-25/full.tap.
- Dados e recursos reais preservados. Homologação Discord permanece separada da validação automatizada.

### Fechamento da revisão — 25/11/2026
- Cobertura concluída em segmentos: 827 cenários nos 27 arquivos (720 + 48 + 59).
- Cinco falhas iniciais corrigidas e retestadas: quatro expectativas antigas e confirmação de criação de equipe sem nome. Nenhuma falha conhecida dos testes executados ficou pendente.
- Corrigido deadlock no teste de concorrência do assistente (fila substituiu recusa imediata). Teste verifica execução serializada sem duplicar recursos.
- Evidências: compatibility.tap 4/4, setup-regressions.tap 2/2, remaining.tap 59/59, demais cenários nos arquivos full.tap e setup-final.tap. Rodada única integral não foi repetida; casos afetados foram reexecutados.
- Relatório e inventário de arquivos: REVISAO-2026-11-25.md. Homologação Discord e monitoramento do tamanho do JSON permanecem pendentes.
