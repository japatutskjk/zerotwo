# Refinamento solicitado em 19/11/2026

Pedido vigente do proprietário: corrigir integração entre configuração e recursos já criados; receber mídia por upload/link; remover imagem da raiz e mostrar perfil; distinguir configuração administrativa de operação por apresentadores; publicar painéis fixos; ajuda completa por tipo; inscrições e respostas privadas de mini-jogos com limpeza do canal; melhorar logs/erros; distribuir avisos por DM sem spam; Ver como exclusivo do owner.

## Contratos preservados

- Prefixo exclusivo `zero.`, uma gincana corrente e cinco equipes no modelo novo.
- Nenhum recurso do Discord será identificado/adotado apenas pelo nome.
- Os testes usam dados isolados. Há um writer real ativo; dados reais, configurações, tokens e recursos Discord não serão limpos/editados por ferramentas nesta etapa.
- Perfis de teste reduzem as permissões do owner somente na execução correspondente; não criam pessoas/equipes fictícias nem mudam cargos Discord.
- Respostas e gabaritos não vão para logs públicos. Respostas encaminhadas aos apresentadores terão armazenamento cifrado por edição.
- Avisos por DM dependem de opção explícita do participante, saída disponível, no máximo 50 destinatários por campanha, uma tentativa por vez com intervalo mínimo de 30 segundos, respeito a retry_after e reconciliação de resultado incerto.
- Nenhuma dependência nova e nenhum push.

## Implementação e contratos

| Pedido | Implementação | Verificação |
| --- | --- | --- |
| Recursos existentes | `setupTeamIntegration` organiza chats/pedidos por vínculos persistidos, sem herdar ACL pública nem adotar nomes | Criar equipes antes do assistente, executar duas vezes, preservar cargos/equipes e ACL |
| Upload/link | `publicationMedia` + coletor no chat + prévias de avisos, pistas/missões e jogos | URL sem extensão, redirecionamento local recusado, limite/hash, anexo até download, revogação durante download |
| Painel raiz/perfis | `profile`, `gincanaFiveView`, `ui` sem mídia na raiz; legenda sob título | Sem galeria/miniatura; apresentador identificado |
| Autoridade | Administrador configurado configura e opera; apresentador opera; perfis simulados não herdam owner | Admin versus apresentador e cinco perfis; cargo administrativo consultado novamente antes de operar/salvar; contratos anteriores preservados no fluxo legado |
| Painéis fixos | Seção em config com três destinos e Salvar; `fixedPanels` e publicação de mini-jogos | Repetir atualiza, POST perdido reconciliado, mensagem alheia recusada, inscrição atualiza cartão |
| Ajuda | `commandCatalog`/`gincanaFiveHelp`, categorias, paginação e três tipos | Filtragem por perfil, opções com descrição/emoji, limites CV2 existentes |
| Jogos/respostas | `gameRooms`, recibos cifrados AES-GCM e efeitos duráveis | Sala restrita, entrega uma vez, encerramento apaga só sala própria; tópico divergente impede exclusão; fechamento durante criação não entrega respostas; desativado mantém efeito em espera |
| Logs/erros | `commandAudit`/`errorPatterns`/`errorReporter`; contexto na outbox | Executor, subcomando, resultado, marcação nativa de hora; 15 testes de erro/redação/entrega |
| Avisos públicos e DM | Adesão própria, fila global por intervalo persistido, botão de saída, acesso ao post público | 30 segundos após conclusão inclusive entrega lenta, duas pessoas, cancelamento, 50007, resultado incerto, canal inacessível, teto de 50 |
| Ver como | Owner apenas; contexto por execução, cinco opções, equipe de referência, sair e TTL | Rebaixa efetivamente a autorização; não afeta outras pessoas/workers nem altera membros/cargos Discord |
| Backup | Manifesto v4 inclui mídia/chave; formatos 1–3 continuam aceitos | Copiar/verificar/recusar adulteração; backup real de fixture, restauração isolada e verificação das chaves |

## Arquivos e evidências

Alterações principais: `src/modules/gincana/{setupTeamIntegration,fixedPanels,publicPanelConfig,commandCatalog,gincanaFiveHelp,profile,previewPanels,publicationMedia,publicationMediaPrompt,missionMedia,privateResponseVault,publicationAssetsBackup,gameDeliveryState,gameRooms,gamePublicPanels,notificationState,notificationService,notificationPanels}.js`; `src/services/{permissionPreview,commandAudit,errorPatterns,errorReporter,guildConfig,gincanaStore,panels,chatPrompt}.js`. Integrações nos comandos/configuração, publicadores, permissões, integridade, backup, router e inicialização. Nenhuma dependência nova.

A lista completa dos 60 arquivos de código/testes/scripts/pacote, com SHA-256 anterior/atual e indicação dos novos, fica em `changed-files.json` da evidência. O guia de uso e os três arquivos de acompanhamento também foram atualizados. A nova suíte `tests/gincana-refinement.test.js` faz parte de `npm test`.

Os snapshots e logs ficam no workspace `work/refinamento-2026-11-19`; a evidência consolidada foi copiada para `docs/gincana/evidencias/refinamento-2026-11-19` ao final da revisão.

## Testes

- Base antes das integrações: **763 passaram**, sem falhas (`baseline.txt`).
- Integração inicial (equipes e assistente): **83 passaram** (`first-focused.txt`).
- Erros após preservar a privacidade dos argumentos: **15 passaram** (`errors-recheck.txt`).
- Integrações dos novos serviços: **18 passaram** (`refinement-recheck.txt`).
- Coletor de imagens, auditoria, publicação de jogos e teto de DM: **5 passaram** (`extra-integration.txt`).
- Verificação final focada de refinamento + erros + avisos: **61 passaram**, sem falhas (`final-focused.txt`). Inclui backup v4/restauração isolada.
- QA de menus de ajuda/Ver como: **1 passou** (`menu-qa.txt`).
- Sintaxe de todos os arquivos de `src`: passou (`syntax.txt`).
- Verificação offline dos dados reais, somente leitura: **ok**, 2 gincanas; avisos de IDs externos não conferidos offline e outbox a reconciliar (`real-data-verify.txt`). Não altera nem repara a fila automaticamente.
- Primeira regressão completa: 787 testes, 784 aprovados e três regressões identificadas (`regression.txt`): contexto ausente no Ver como e duas expectativas de orientação/erro. Corrigidas; Fase A novamente com 9 aprovados, apresentadores com 1 aprovado e UX/erros incluídos no reteste dos módulos afetados.
- Segunda regressão completa: **791 cenários, 789 aprovados e duas falhas** (`regression-final.txt`). Os processos F/G já tinham `guildConfig` antigo em cache quando receberam `configDraft` com o export novo; essa execução atravessou uma edição. As duas verificações passaram em processos novos após estabilizar os arquivos (`config-legacy-final.txt`). Este log é preservado com suas falhas, sem apresentá-lo como uma rodada integral verde.
- Revalidação após os ajustes finais: **87 aprovados, zero falhas** (`affected-final.txt`): refinamento (28), configuração/ajuda, erros, UX e Fase A. Inclui revogação de cargo consultada no Discord, selecionar/salvar canais e 30 segundos após entrega lenta.
- Revalidação isolada das configurações legadas de inscrições e missões: **2 aprovados, zero falhas** (`config-legacy-final.txt`).
- Sintaxe e dados reais novamente verificados ao final (`syntax-final.txt`, `real-data-verify-final.txt`).
- Salas após o último ajuste de fechamento/desativação: **3 aprovados** (`room-race-final.txt`): entrega/exclusão normal, recusa de recurso alterado e encerramento durante criação. A nova suíte tem 29 testes; os 28 anteriores passaram na regressão/retestes, e o cenário adicional passou neste último ensaio.
- Resultado consolidado: todos os 792 cenários atuais tiveram aprovação na regressão ou nos retestes correspondentes. Não houve uma terceira execução integral depois dos ajustes localizados; os resultados de cada rodada estão discriminados acima. Nenhuma falha automatizada conhecida ficou sem correção/reteste.

Falhas dos primeiros ensaios e suas correções ficam nos logs brutos; não foram mascaradas nem consideradas aprovação. Os testes simulam erros REST/rede deliberadamente, por isso linhas estruturadas de erro no log de teste não equivalem a testes reprovados.

## Limites e próxima validação

- Não houve login, mensagens reais, alterações de recursos Discord ou push por ferramentas. Configurações e competição reais foram preservadas; não houve novo reset.
- Há uma instância anterior do bot. Reiniciar uma única instância é necessário para carregar os módulos alterados. Repetir a configuração automática depois do reinício organiza os canais existentes.
- Validar manualmente no servidor de teste, aplicativo e navegador: renderização/emojis, GIF por upload, canal privado/ACL, painel fixo após reinício, participar/responder/encerrar jogo e entrega/saída de DM. Não declarar essa homologação como realizada offline.
- A marcação `<t:...:F>`/`<t:...:T>` usa o horário local do leitor no Discord. A moldura/fonte do Container seguem a plataforma.
- Adesão é obrigatória para DM. O intervalo não substitui consentimento nem dispensa rate limits; 50007 representa bloqueio/privacidade/indisponibilidade, e o bot informa essas possibilidades sem inventar a causa exata.
- A simulação não cria participantes ou cargos; interações de jogos continuam exigindo inscrição real. Expira em 30 minutos ou ao reiniciar.
- Respostas cifradas continuam retidas no arquivo da gincana/backup mesmo após apagar a sala temporária. Nenhuma resposta privada ou chave é copiada para logs.
- Na reconciliação, somente provas de geração, IDs, autoria e registros de auditoria permitem recuperar envios; ausência de prova deixa pendência explícita para revisão em vez de reenviar cegamente.

Fontes oficiais consultadas: [Política do Discord](https://support-dev.discord.com/hc/en-us/articles/8563934450327-Discord-Developer-Policy), [componentes](https://github.com/discord/discord-api-docs/blob/main/developers/components/reference.mdx), [limites e uploads](https://github.com/discord/discord-api-docs/blob/main/developers/reference.mdx). Atrasar mensagens sozinho não substitui consentimento nem elimina os limites retornados pela API.
