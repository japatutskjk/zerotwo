# Complemento da Fase L — Consulta da configuração e ajuda por perfil

Status: **IMPLEMENTAÇÃO E TESTES AUTOMATIZADOS CONCLUÍDOS; homologação Discord pendente**. Continuação autorizada pelo proprietário após a entrega L. Escopo desta rodada: duas pendências funcionais, sem fase nova no contrato. Homologação Discord permanece **NÃO REALIZADA**; não declara toda a Gincana 4.0 concluída.

## Configuração em somente leitura

`ky.config` e `ky.config gincana` mantêm o editor dos donos. Administrador operacional por usuário/cargo pode abrir uma entrada pública neutra e, pelo botão, consultar valores salvos em painel **efêmero cfgview**, sem controles de escrita. Administrator do Discord isolado, usuário comum e bot não ganham acesso.

`adminsVeemConfig` é booleano, **true por padrão**, opcional no JSON existente. Dono muda em Configuração → Administradores → Permitir consulta/Ocultar config da staff → **Salvar alterações**. Sem Salvar o rascunho não muda a política. Commit e verificador validam o tipo. Nenhuma migração aplicada ou novo schema necessário.

Leitura cobre visão geral, administradores, whitelist paginada (10 canais), recursos das equipes, líder/vice, ranking, inscrições, missões, automação, reconhecimento e publicações. Não mostra respostas/gabaritos/provas, auditoria/configAudit nem texto privado de modelos de anúncio. Configurações novas ainda em rascunho do dono não são visíveis até salvar.

Navegação permite somente abrir, seção, atualizar e páginas. A cada interação: sessão/autor/guild/canal/mensagem/TTL, membro humano atual por fetch forçado, política e cargo/usuário atuais. Perda de staff ou política false revoga a próxima consulta. Configuração é independente da whitelist e da gincana ligada/desligada. Custom ID forjado de escrita é recusado; trocar namespace para config não converte a sessão em editor. commitConfig continua exclusivo dos donos.

## Ajuda por perfil

`ky.ajuda` preserva catálogo → Administração → Gincana e subtelas Voz/Arena, Minijogos e Estatísticas/Hall, agora renderizadas por perfil atual: dono > staff configurada > líder > vice > membro. Perfil é reconsultado em cada clique, sem usar Administrator como bypass ou autorização antiga de sessão.

Membro vê consultas/inscrições/jogos e, se pertencer a um clã, próprios pontos/equipe/saída. Líder e vice recebem só os atalhos de capacidades concedidas ao respectivo perfil; saída do clã ou revogação tira os extras. Staff vê gestão de equipes/eventos/pontos/missões e consulta de configuração quando permitida, sem anunciar reabertura/autorização de cargo como poder próprio. Dono vê editor e ações exclusivas.

Gincana desativada: não apresenta comandos operacionais como disponíveis; preserva ajuda/ping independentes e configuração acessível ao perfil. A ajuda continua independente da whitelist. Ajustes por pessoa e bônus fixos são explicados separadamente para staff, com motivo/confirmacão. Páginas agrupam blocos em até 1.800 caracteres para preservar conforto e margem CV2; botões máximos por linha e flags/menções continuam protegidos.

Filtros desta rodada são por perfil/capacidades/política e ativação do módulo. Estados específicos da edição/missão e IDs dos canais continuam sendo revalidados no fluxo operacional; a ajuda não antecipa todas as transições e usa orientação genérica de canais autorizados. Não alegar todos os detalhes de S20-L612 encerrados por este filtro.

## Compatibilidade e testes

Baseline documental/verificável da L: 571/571, preservada em evidencias/fase-l/. Snapshot completo antes deste complemento em evidencias/fase-l-complemento/antes. Dois testes antigos tinham expectativas incompatíveis com a correção pedida:

- gincana.test.js: o usuário comum via comandos de criar/pontos/config mesmo com módulo desativado. Expectativa agora exige ausência desses atalhos e conserva navegação/terceiro bloqueado.
- gincana-phase-l.test.js: o catálogo completo era implicitamente de qualquer perfil; agora explicita dono com gincana ativa e verifica páginas/comandos desse perfil. A expectativa de representantes de líder foi substituída por nomeação de vice da staff; controles não são delegados indevidamente.

Nenhum teste foi removido ou ignorado. Demais suítes/helpers/scripts e lockfile são preservados por hash. Falhas das duas expectativas antigas foram registradas antes da adaptação. Rodada inicial 18/18 novos; acrescentada prova específica de vice, 19/19. Regressão da ajuda inicialmente apontou a necessidade de explicitar perfil/paginação; limite de agrupamento reduzido e depois **8/8** focados passaram. Logs anteriores ficam no pacote.

Final no código congelado: **npm.cmd test → 590 aprovados, 0 falhas/skips/cancelled (571 anteriores + 19 novos), exit 0**. npm.cmd run check e node --check tests/gincana-config-help.test.js → exit 0. Manifesto capturado antes da execução comprova fontes/scripts/testes/package inalterados até o final. Logs testes-final.txt/exit-final.json.

Nenhum bot iniciado, segredo lido, dependência/intent/slash novo, publicação, recurso Discord, backup/restore/poda real ou push. Verificador e migrate dry-run no diretório real apenas em leitura; hashes de config/eventos conferidos antes/depois.

## Pendências restantes

- Homologar cfgview e ajuda em Discord desktop/celular, incluindo perda de cargo/política durante navegação, configurações desativadas, whitelist, todos os perfis e cliques forjados.
- Anonimização irreversível e expurgo de cópias externas/backups não foram introduzidos: auditabilidade privada e pseudônimos K continuam. Configuração avançada de provisionamento e estrutura pública sugerida Myroth ficam conforme FASE-L.md.
- Não há Fase M. Próximo passo é homologação controlada e tratamento das pendências restantes; não confundir estes dois avanços com aceite global.
