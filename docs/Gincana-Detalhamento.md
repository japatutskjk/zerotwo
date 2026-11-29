# Kyota — detalhamento da gincana para revisão e melhoria

## Objetivo deste documento

Descrever o que já está implementado no bot Kyota para que outra IA possa elaborar um prompt de melhoria visual e de experiência de uso. Este documento descreve o comportamento atual; sugestões futuras não devem ser tratadas como funcionalidades existentes.

O projeto está em `C:\Users\tioja\OneDrive\Desktop\Kyota`. Usa JavaScript ESM, Node.js 22 ou superior e discord.js 14.28.1. Os comandos são por prefixo `ky.`; não há registro de comandos slash. Os painéis usam Discord Components V2, e não embeds tradicionais.

## 1. Configuração e ativação

- `ky.config` abre um container com menu de comandos configuráveis. Atualmente há apenas Gincana, mas o catálogo pode receber outros comandos.
- `ky.config gincana` abre diretamente a configuração da gincana.
- Cada servidor começa com a gincana desativada.
- Somente o dono do bot, definido por `OWNER_ID` no `.env`, ou o dono do servidor pode alterar a configuração.
- Ter a permissão Administrador do Discord não concede, por si só, acesso à configuração.
- Ao ativar, o container passa a exibir os botões para configurar cargo administrador e usuário administrador por ID.
- O botão de cargo pede uma menção de cargo ou ID no chat; o de usuário aceita ID ou menção de uma pessoa do servidor.
- Cargo e usuário podem coexistir. Qualquer uma das autorizações é suficiente para administrar a gincana.
- @everyone e cargos gerenciados por integrações não podem ser configurados como cargo administrador.
- Limpar administradores revoga os dois acessos configurados. Os donos continuam autorizados.
- Desativar bloqueia o módulo sem apagar eventos, equipes, pontos ou administradores configurados.
- Orientações enviadas após os botões de configuração são privadas; as respostas pedidas no chat são públicas até o bot apagá-las, caso tenha Gerenciar mensagens.

## 2. Escolha automática de painel

`ky.gincana` e `ky.gincana painel` abrem o mesmo tipo de entrada, adaptado a quem executa.

| Prioridade | Perfil | Painel |
| --- | --- | --- |
| 1 | Dono do bot, dono do servidor, usuário administrador configurado ou membro do cargo configurado | Administrador |
| 2 | Líder de uma equipe no evento ativo | Líder |
| 3 | Membro de uma equipe, ou pessoa do servidor sem equipe | Membro |

A gincana precisa estar ativada para qualquer perfil acessar. Um líder que também seja administrador recebe o painel de administrador.

Cada painel pertence à pessoa que executou o comando. Outros usuários não podem usar seus botões; devem abrir o próprio painel. As permissões são reavaliadas a cada clique, e alterações de gestão pedidas no chat também são verificadas antes de salvar.

### Painel do administrador

- Menu de equipes identificadas por número e nome.
- Quando há vários eventos antigos, menu para selecionar o evento ativo do servidor.
- Equipe selecionada: número, nome, líder, pontuação total, membros e pontuação individual.
- Botões organizados em pares:
  - Criar equipe / Remover equipe.
  - Adicionar membro / Remover membro.
  - Adicionar pontos / Remover pontos.
  - Definir líder / Atualizar.
- Remover equipe exige confirmação.
- Comandos de gestão e painel usam o mesmo serviço de regras de negócio.

### Painel do membro

- Mostra a própria equipe, seu papel, seus pontos, total da equipe e quantidade de participantes.
- Botões Visualização e Ranking na primeira linha.
- Botão Sair da equipe em uma linha separada, com estilo de perigo.
- Uma pessoa sem equipe recebe o painel de membro, com a saída desabilitada. Pode consultar equipes e ranking.
- Não há botão para entrar em equipe; a inclusão continua sob administração.

### Painel do líder

- Título e identificação específicos de líder, mostrando sua equipe e pontuação.
- Possui os mesmos três recursos do membro: Visualização, Ranking e Sair da equipe.
- Não recebe autorização para adicionar/remover outras pessoas, editar equipes ou alterar pontos. Nenhum poder adicional de líder foi definido pelo usuário até agora.

## 3. Visualização e ranking

- Visualização abre um container privado para a pessoa que clicou.
- Mostra equipe, número, nome, líder, total e integrantes com pontos individuais.
- Um select menu permite consultar as outras equipes do evento ativo sem alterá-las.
- Ranking pelo botão também abre um container privado.
- O comando `ky.gincana ranking` publica o ranking no canal e está disponível aos participantes enquanto o módulo estiver ativo.
- Ordenação: maior pontuação total primeiro. Em empate, menor número fixo de equipe primeiro.
- A posição do ranking é diferente do número fixo da equipe. Uma equipe #7 pode estar na posição 1.
- Nomes muito longos são abreviados no ranking para respeitar os limites de texto do Discord; o nome completo permanece na visualização.

## 4. Saída da equipe com confirmação visível

1. O participante clica em Sair da equipe.
2. O próprio container público é substituído por uma confirmação visível no canal, com username, número e nome da equipe.
3. São exibidos Confirmar saída e Continuar na equipe.
4. Cancelar restaura o painel sem modificar a equipe.
5. Confirmar remove somente o autor do painel, independentemente de qualquer alvo enviado pelo cliente.
6. O bot verifica novamente o evento e a equipe; confirmações antigas não removem alguém de uma equipe diferente.
7. Se quem sair for o líder, a equipe fica sem líder. Não é escolhido um sucessor automaticamente.
8. Os pontos individuais são preservados. O total da equipe é recalculado com os membros restantes.
9. Os painéis abertos são atualizados e o autor recebe uma confirmação privada.

## 5. Número fixo das equipes

- A primeira equipe recebe #1; a segunda, #2, e assim por diante, dentro de cada evento.
- Os números ficam salvos e não são reutilizados após excluir uma equipe.
- Exemplo: excluir #1 não transforma #2 em #1; a próxima equipe recebe #3.
- Equipes antigas sem numeração recebem números pela ordem armazenada na primeira leitura após a atualização. Não é possível reconstruir equipes já apagadas antes dessa migração.
- Os comandos aceitam nome, número simples ou número com #.
- Números curtos são tratados como referência de equipe. IDs Discord de 17 a 20 dígitos continuam identificando pessoas nos comandos de pontos.
- Se o nome de uma equipe for um número, a resolução por número fixo tem prioridade.

## 6. Comandos existentes

```text
ky.config
ky.config gincana

ky.gincana
ky.gincana painel
ky.gincana criar Vermelha
ky.gincana remover 1

ky.gincana equipe Vermelha adicionar @pessoa
ky.gincana equipe 1 adicionar @pessoa
ky.gincana equipe #1 remover ID_DO_MEMBRO
ky.gincana lider 1 @pessoa

ky.gincana pontos add Vermelha 10
ky.gincana pontos add 1 10
ky.gincana pontos remover 1 5
ky.gincana pontos add @pessoa 10
ky.gincana pontos remover ID_DO_MEMBRO 5

ky.gincana ranking
ky.gincana ajuda
ky.ping
```

Os comandos de criação, remoção, membros, líder e pontos são exclusivos de administradores. Os nomes de equipe podem ter espaços e são comparados sem diferenciar maiúsculas e minúsculas. A quantidade de pontos sempre vem no final.

## 7. Regras de equipes e pontos

- A primeira equipe cria automaticamente uma gincana se ainda não houver evento.
- Uma pessoa só pode integrar uma equipe por evento.
- Bots não são participantes. Novos participantes e líderes precisam estar no servidor.
- Remover um membro que já saiu do servidor continua sendo possível por ID.
- Definir líder também inclui a pessoa como membro, se necessário.
- Trocar o líder mantém o anterior como membro.
- Os pontos pertencem à pessoa, separados por evento e servidor.
- Total de equipe = soma dos saldos dos membros atuais.
- Dar 10 pontos a uma equipe com três membros adiciona 10 a cada um, totalizando +30 na equipe.
- Remover pontos pode deixar o saldo negativo.
- A quantidade precisa ser inteira e maior que ky.
- Equipes vazias e pessoas sem equipe não recebem pontos.
- Troca de equipe, saída e exclusão da equipe preservam os pontos individuais no mesmo evento.
- Limites atuais: 25 equipes por evento, 50 membros por equipe, nome em uma linha com até 60 caracteres e saldo individual entre -1 trilhão e +1 trilhão.

## 8. Identidade visual implementada

- Container com cor de destaque rosa `#e85d98`.
- Cabeçalho com título e ícone do servidor à direita, por Section + Thumbnail.
- Se o servidor não possuir ícone, o cabeçalho é exibido sem imagem.
- Separadores nativos do Components V2 dividem cabeçalho, informações, controles e rodapé.
- Os controles administrativos ficam em linhas de dois botões. O alinhamento e a largura finais são definidos pelo cliente do Discord; não há CSS ou larguras arbitrárias.
- Rodapé com `Comando executado por: username` e foto de quem executou.
- Components V2 não oferece o footer nativo dos embeds. O rodapé foi construído com Section, Text Display e Thumbnail; a foto aparece como acessório à direita da seção inferior.
- A identificação é de quem abriu o painel, não do último administrador que alterou os dados.
- Menções automáticas estão desabilitadas: exibir um membro não deve notificá-lo.

## 9. Arquitetura e persistência

```text
src/
  index.js                         eventos do Discord e conexão
  prefixCommands.js                parser e carregamento automático de comandos
  commands/utilitys/
    config.js                      configuração CV2
    gincana.js                     painéis, interações e comandos da gincana
    ping.js                        comando de conexão
  services/
    jsonStore.js                   leitura e gravação de JSON
    guildConfig.js                 ativação e permissões
    gincanaStore.js                persistência de eventos
    gincanaService.js              equipes, numeração, membros e pontuação
    panels.js                     componentes compartilhados e sessões
    chatPrompt.js                 solicitações privadas com resposta no chat
data/
  config.json                      configurações por servidor
  gincanas.json                    eventos, equipes, membros e pontos
tests/
  gincana.test.js                  testes automatizados
scripts/
  check.js                        verificação de sintaxe
```

O token fica apenas no `.env`, ignorado pelo Git. Não incluir credenciais em prompts, capturas ou documentação.

As alterações de dados são síncronas e usam arquivo temporário com renomeação para evitar salvar JSON parcial. A pasta `data/` precisa ser preservada. O modelo atual prevê uma instância do bot por pasta de dados; múltiplos processos exigiriam outro mecanismo de persistência.

Sessões de painel são mantidas em memória e expiram após uma hora sem interação ou ao reiniciar o processo. Os dados permanecem no disco. Solicitações de chat expiram em 60 segundos e aceitam `cancelar`.

## 10. Validação realizada

Foram executados 13 testes locais, todos aprovados, cobrindo:

- Ativação por servidor e autorização por dono, cargo e ID.
- Criação de equipes, líder, exclusividade e membros.
- Pontos individuais, pontos por equipe, remoção e preservação de saldos.
- Atualização por comandos e painéis usando os mesmos dados.
- Bloqueio de ações após desativação e perda de acesso de administrador.
- Configuração por chat, cancelamento e tempo esgotado.
- Persistência, compatibilidade com dados antigos e numeração estável.
- Escolha entre painéis de administrador, líder e membro.
- Saída com confirmação pública, cancelamento e remoção somente do autor.
- Visualização e ranking privados por botão.
- Estrutura CV2 com separadores, imagens, footer e limites de componentes.

A aparência real ainda precisa de inspeção manual no Discord após reiniciar o bot. Testes locais verificam regras e estrutura da API, não garantem o resultado visual em todos os clientes e tamanhos de tela.

## 11. Orientação à outra IA para elaborar um prompt melhorado

Usar este documento como descrição da base existente. O prompt de melhoria deve:

1. Preservar prefixo, componentes V2, papéis e verificações de acesso.
2. Preservar dados existentes, números fixos e saldos individuais.
3. Propor hierarquia visual, títulos, textos curtos, cores, estados vazios, mensagens de sucesso e erros mais claros.
4. Considerar uso em celular, limites oficiais de componentes/texto e tamanho de custom IDs.
5. Não prometer footer de embed, CSS, largura fixa ou alinhamentos que o CV2 não permite.
6. Não conceder poderes extras a líderes sem solicitação explícita.
7. Manter saída e exclusão com confirmação, sem alterar o comportamento dos pontos silenciosamente.
8. Separar melhorias propostas de comportamento já implementado e indicar critérios verificáveis de aceitação.
9. Prever inspeção manual no Discord para validar o acabamento visual.

Melhorias futuras ainda não implementadas: poderes adicionais para líderes, entrada autônoma em equipes, histórico detalhado de pontos, auditoria de ações, paginação para eventos com mais de 25 equipes, gestão completa do ciclo de eventos e migração para banco de dados.

## Atualização: ajuda e visual compacto

- `ky.ajuda` abre Catálogo (select menu) → Administração → botão Gincana → lista de comandos, com navegação de volta.
- A consulta da ajuda funciona mesmo com a gincana desativada e informa o estado e as permissões; não concede acesso à gestão.
- O layout foi simplificado: sem separador automático no cabeçalho ou rodapé e com apenas uma divisão entre informações e controles nos painéis da gincana.
- A thumbnail inferior foi removida. O rodapé atual contém apenas `Comando executado por: username`, em texto pequeno. Isso substitui a descrição anterior de footer com foto: CV2 não possui footer nativo nem tamanho configurável da thumbnail. Foto pequena de footer exige usar embed tradicional.
- Arquivo novo: `src/commands/utilitys/ajuda.js`. O evento InteractionCreate agora também encaminha as interações de ajuda.
- A suíte passou com 14 testes, incluindo navegação de ajuda e layout compacto.
