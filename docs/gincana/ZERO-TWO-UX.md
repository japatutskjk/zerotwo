# Zero Two — anexos, interface e compatibilidade

Entrega de 16/11/2026. Referências do proprietário: `Downloads/message.txt` e `Downloads/COMO EU QUERO.pdf`, lidos integralmente; PDF de uma página também renderizado e inspecionado. Os anexos são referências de produto. Não substituem as regras de segurança, isolamento por servidor e integridade do projeto.

## Mudanças

- Prefixo exclusivo `zero.`. `ky.` e comandos slash não executam estes comandos. A orientação para vírgula usa `zero,` → `zero.`.
- Marca exibida Zero Two em painéis, ajuda, avisos, missões, placar, Hall, auditoria e arquivos CSV novos. O diretório físico existente não foi movido.
- Catálogo de 116 entradas válidas, incluindo os quatro emojis adicionais do PDF. A entrada “unlike/deslike” estava sem código e foi ignorada. Não é necessário solicitar emojis adicionais para os fluxos implementados. Ícones de serviços sem função no bot não foram forçados em ações sem relação.
- Emojis de ação em botões e opções usam o campo próprio do Discord (`id`, `name`, `animated`), com rótulos legíveis. Textos usam a marcação de emoji personalizado. Símbolos de jogos e respostas em emoji são preservados.
- Resumo inicial com nome/estado do evento, número de equipes e participantes, equipe do executor, top 3 animado e atualização com timestamp nativo. O resumo respeita congelamento e privacidade do ranking; não chama uma edição em preparação de competição em andamento.
- Cabeçalho, subtítulos, citações, rodapé textual e divisórias nativas pequenas. Sem imagens nos containers. Botões agrupados horizontalmente dentro das linhas permitidas pelo Discord; o aplicativo controla a largura final e a quebra no celular.
- Painéis temporários têm prazo fixo de cinco minutos desde a abertura, sem prolongar por clique. Na expiração, a mensagem atual é consultada antes de desabilitar controles, preservando a última tela. O rodapé informa que expirou. Se a mensagem estiver indisponível, o prazo ainda impede executar o clique.
- Publicações fixas de inscrições, missões, placares e Hall permanecem operantes. A validade de um painel privado aberto por essas publicações é independente.
- Configuração continua nos editores de `zero.config`, com prévia, salvar/descartar e autorização dos donos. A staff mantém as operações da competição. A configuração automática continua até revisão e validação dos recursos, sem iniciar automaticamente eventos ou importar planos.
- `errorChannelId` opcional por guilda, separado da auditoria. Configuração em Publicações e logs; assistente cria `⚠️・logs-erros` e `🛡️・logs-sistema`. Canal de erros exige privacidade e permissões antes de salvar e em cada entrega. Falha no canal não impede a tentativa de DM ao dono; recibos locais são preservados. Repetições são agrupadas por servidor/canal durante um minuto.
- Tutorial completo: [TUTORIAL-ZERO-TWO.md](TUTORIAL-ZERO-TWO.md), da primeira configuração ao encerramento, incluindo famílias de comandos e capacidades.

## Compatibilidade preservada

Não houve reescrita de dados reais, redefinição de configurações, troca de saldos, migração aplicada, criação de recursos no Discord ou renomeação de canais existentes. O assistente acrescenta o canal de erros ausente apenas após confirmação do dono. Padrões e IDs continuam isolados por servidor.

Variáveis `KYOTA_*` e namespaces internos duráveis continuam aceitos para não quebrar o ambiente e as criações pendentes. A marca anterior só permanece em código de compatibilidade, identificadores internos e documentos históricos. Os contratos e as citações normativas da matriz de requisitos não foram reescritos; a autorização posterior do proprietário está registrada em PROGRESS, REQUISITOS e DECISOES.

Missões, placares e Hall reconhecem marcadores anteriores durante reconciliação. O nonce de missões permanece compatível. A recuperação aceita mensagens antigas do próprio bot, mas não adota mensagens de terceiros; novas publicações exibem a nova marca. Reconciliação de auditoria aceita tanto o marcador do rodapé antigo quanto o identificador interno do componente novo.

## Verificação

Inventário estático: 114 arquivos de fonte e 630 imports relativos, nenhum alvo ausente. A referência anterior era de 697 testes. Foram acrescentados 16 testes em `tests/zero-two-ux.test.js`, incluindo exclusividade do prefixo, formato dos emojis, expiração, preservação da tela atual, isolamento e privacidade dos logs, DM preservada e recuperação de publicações anteriores.

Expectativas antigas de marca, prefixo, rótulos decorativos e contagem de canais foram adaptadas nas suítes existentes; verificações de autorização, idempotência, privacidade, pontuação, limites CV2 e recuperação foram preservadas. A primeira regressão registrou duas expectativas antigas, corrigidas antes da rodada final. Os logs dessa rodada permanecem como evidência, sem serem apresentados como aprovação final.

Resultado final e hashes: ver `evidencias/zero-two-ux/` após a conclusão da verificação. Snapshots anteriores e manifestos também estão em `Documents/Codex/2026-11-10/c/work/zero-two-ux/`. Não há repositório Git/HEAD neste diretório; a comparação utiliza os snapshots e SHA-256, sem inicializar Git.

## Pendências reais

1. Reiniciar a instância do bot para carregar o código e testar no Discord desktop e celular.
2. Confirmar acesso aos emojis personalizados pelo bot. Cadastrar um ID no catálogo não concede acesso ao emoji no Discord.
3. No servidor, usar `zero.config automatica` → Canais e categorias → Criar faltantes / validar → confirmar, ou salvar manualmente um canal privado de erros.
4. Conferir Developer Portal/intents, permissões e a entrega real de logs e DM. Nenhuma conexão ou mensagem real foi feita por esta tarefa.
5. O verificador offline encontrou dados válidos (duas edições), com avisos preexistentes de placar, outbox e recursos externos que precisam de validação no runtime. Eles não foram apagados nem tratados como corrigidos por uma mudança visual.

Referência técnica consultada: [Component Reference — Discord](https://docs.discord.com/developers/components/reference), para limites, separadores, linhas, botões e formato de emojis. Renderização serializada é verificação de payload; não equivale a homologação visual dentro do Discord. Nenhum push foi realizado.


### Proteção adicional de tamanho

Um teste de fronteira reproduziu `Invalid string length` ao expandir muitos emojis no texto. Corrigido sem cortar o conteúdo: se uma expansão exceder o limite de um campo, preserva os símbolos originais; se a soma dos textos ultrapassar 4000, usa os símbolos compactos correspondentes. Os emojis dos botões continuam no campo próprio. O caso cobre tanto o limite individual quanto o total da mensagem. Essa correção posterior ao primeiro congelamento foi submetida à repetição das suítes de apresentação, placar, configuração e dos testes novos; manifestos separados registram o ponto anterior e o final.


## Distribuição dos emojis

| Área | Ícones principais |
| --- | --- |
| Gincana e placar | trofeurosa, setapng, pontinhorosabrilhante, ranking1/2/3 |
| Equipes e pessoas | friends, user, adminpink, leave |
| Missões e entregas | espada, receipt, confirmacao |
| Minijogos | dancing, estrela; símbolos funcionais do jogo preservados |
| Configurações e permissões | configuracaocoracao, escudoadmin, canaltrancado, cadeadoaberto/trancado |
| Criar e remover | add, unadd, lixeira, x2 |
| Navegação e consulta | home, left, right, search, read, atualizar |
| Agenda e avisos | calendario, despertadorrosa, ampulheta, megafone, sino |
| Estado e manutenção | on, off, warningtransp, manutencao |

O catálogo mantém os demais itens fornecidos disponíveis para novas funções, sem inventar funcionalidades para usar ícones de redes sociais ou serviços que o bot não integra. Os botões não recebem códigos de emoji no rótulo; a marcação fica somente no texto e o campo nativo é usado nos controles.


### Atualização ao vivo

O runtime ativa um observador de commits de `gincanas.json` e `config.json`. Alterações da própria guilda são agrupadas em dois segundos e atualizam somente Início/Ranking de sessões abertas e válidas. Antes de editar, revalida o acesso do executor. Telas de confirmação e formulários não são substituídos. Alterações recebidas durante uma atualização ficam para o próximo lote. O observador pode ser encerrado com remoção do listener e dos timers; não é ativado apenas ao importar o módulo em testes. Teste com emissor e relógio de agendamento controlados verifica agrupamento, isolamento, expiração e preservação de formulários.


## Resultado final verificado

- Regressão completa: **713/713**, zero falhas, skips ou cancelamentos; 589,6 segundos; exit 0.
- Repetição focada de interface/placar/configuração/limites: **85/85**, exit 0.
- Testes finais de runtime/novo escopo: **16/16**, exit 0.
- Sintaxe de todas as fontes: exit 0. A checagem da sessão foi repetida após o reforço final de conferência de página depois da espera de autorização: exit 0.
- Verificador: duas edições válidas, zero erros e três avisos preexistentes. Dry-run de migração: `changed:false`. Hashes dos JSONs reais iguais aos iniciais.
- 114 fontes, 630 imports relativos e nenhum destino ausente. 54 arquivos de fonte/testes/package alterados, listados abaixo; documentação atualizada à parte.

Os manifestos antes/depois registram uma única mudança durante a última regressão: a defesa adicional em `session.js` que reconfere página, trava e expiração depois de aguardar a autorização. Ela recebeu os 16 testes de runtime e checagem de sintaxe após o ajuste. Os demais arquivos de fonte, testes e package permaneceram iguais no período. Não se apresenta o primeiro congelamento como se nenhuma correção posterior tivesse ocorrido.

Evidências completas em `evidencias/zero-two-ux/summary.json` e nos logs acompanhados de exit code. As rodadas intermediárias permanecem no workspace, com seus resultados originais, e não são contadas como aprovações finais. A prévia ilustrativa de nove telas está em `Documents/Codex/2026-11-10/c/outputs/Zero-Two-Previa-Interface.html`; não houve inspeção do bot real no Discord.

### Fontes, testes e package alterados

- `src/commands/utilitys/config.js`
- `src/index.js`
- `src/modules/gincana/access.js`
- `src/modules/gincana/announcementsService.js`
- `src/modules/gincana/auditService.js`
- `src/modules/gincana/automationConfig.js`
- `src/modules/gincana/commandGuidance.js`
- `src/modules/gincana/commands.js`
- `src/modules/gincana/configDraft.js`
- `src/modules/gincana/configReader.js`
- `src/modules/gincana/diagnosticService.js`
- `src/modules/gincana/editionPanels.js`
- `src/modules/gincana/eventService.js`
- `src/modules/gincana/gamePanels.js`
- `src/modules/gincana/hallService.js`
- `src/modules/gincana/helpContent.js`
- `src/modules/gincana/interactionRouter.js`
- `src/modules/gincana/leadershipPanels.js`
- `src/modules/gincana/livePanels.js`
- `src/modules/gincana/missionPanels.js`
- `src/modules/gincana/missionPublication.js`
- `src/modules/gincana/pointsService.js`
- `src/modules/gincana/prizeDelivery.js`
- `src/modules/gincana/provisioningService.js`
- `src/modules/gincana/recognitionPanels.js`
- `src/modules/gincana/registrationPanels.js`
- `src/modules/gincana/registrationPublisher.js`
- `src/modules/gincana/schedulerPanels.js`
- `src/modules/gincana/scoreboardInteractions.js`
- `src/modules/gincana/scoreboardService.js`
- `src/modules/gincana/session.js`
- `src/modules/gincana/setupInfrastructure.js`
- `src/modules/gincana/setupSchema.js`
- `src/modules/gincana/setupWizard.js`
- `src/modules/gincana/ui.js`
- `src/modules/gincana/verifyService.js`
- `src/prefixCommands.js`
- `src/services/chatPrompt.js`
- `src/services/emojis.js`
- `src/services/errorReporter.js`
- `src/services/gincanaService.js`
- `src/services/guildConfig.js`
- `src/services/panels.js`
- `tests/error-reporting.test.js`
- `tests/gincana-config-help.test.js`
- `tests/gincana-phase-a.test.js`
- `tests/gincana-phase-e.test.js`
- `tests/gincana-phase-l.test.js`
- `tests/gincana.test.js`
- `tests/interface-refinement.test.js`
- `tests/setup-wizard.test.js`
- `tests/system-review.test.js`
- `tests/zero-two-ux.test.js`
- `package.json`
