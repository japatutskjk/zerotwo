# Kyota — Gincana 2.0: implementação e verificação

O projeto real foi atualizado em `C:\Users\tioja\OneDrive\Desktop\Kyota`. O prefixo é **`ky.`**, sem alias `zero.` e sem comandos slash. A biblioteca continua discord.js 14.28.1, JavaScript ESM e Node.js 22+.

## Arquivos e responsabilidades

| Arquivo ou grupo | Alteração |
| --- | --- |
| `src/index.js` | Inicialização protegida dos dados, migração e encaminhamento das interações. |
| `src/prefixCommands.js` | Prefixo `ky.` e carregamento automático dos comandos. |
| `src/commands/utilitys/gincana.js` | Entrada fina que delega à implementação do módulo. |
| `src/commands/utilitys/config.js` | Configuração CV2 por categorias: ativação, administradores, canais, publicações e logs. |
| `src/commands/utilitys/ajuda.js` | Catálogo atualizado para o prefixo e os novos comandos. |
| `src/modules/gincana/access.js` | Regra única de acesso, perfis, exceção administrativa e canais/threads. |
| `commands.js`, `interactionRouter.js`, `session.js` | Parsing, comandos, botões, selects, modais, confirmações e sessões. |
| `eventService.js`, `missionService.js` | Ciclo de eventos, snapshots, missões, prêmios e correções. |
| `pointsService.js`, `confirmations.js` | Prévia de impacto, pontos individuais, bônus fixo, estorno e confirmações. |
| `rankingService.js`, `ui.js` | Ordenação, paginação e telas CV2 compactas. |
| `auditService.js`, `operationContext.js` | Identificação de operações, autoria e publicação de auditoria. |
| `migration.js`, `startup.js` | Migração idempotente, backups e bloqueio de múltiplas instâncias na mesma pasta. |
| `src/services/jsonStore.js`, `guildConfig.js`, `gincanaStore.js`, `gincanaService.js` | Persistência e APIs de compatibilidade; preservação dos dados existentes. |
| `src/services/panels.js`, `chatPrompt.js` | Sessões vinculadas ao autor/canal/mensagem, erros privados e prefixo corrigido nos coletores. |
| `tests/gincana.test.js` | 14 testes anteriores mantidos e adaptados aos novos fluxos; cobertura ampliada para 30 testes. |

O diretório sugerido na especificação foi usado como referência, sem criar um arquivo vazio para cada tela. As views estão em `ui.js`; regras de acesso, eventos, missões, pontos e ranking estão separadas. O token não foi alterado nem incluído em documentação.

## Configuração e canais

`ky.config` abre o catálogo; `ky.config gincana` abre a configuração específica. Apenas `OWNER_ID` ou o dono do servidor pode configurar. Administradores operacionais da gincana não recebem esse poder.

Telas disponíveis:

- Ativar/desativar, sem apagar dados.
- Administradores: select de usuário e cargo; alternativas por menção/ID no chat; remoção separada de cada autorização.
- Canais permitidos: adição multicanal acumulativa, remoção dos salvos inclusive se apagados, paginação, liberar todos e restringir aos selecionados.
- Publicações/logs: canais separados para anúncios e auditoria; ambos opcionais e independentes dos canais de comandos.

No modo restrito com lista vazia, membros e líderes ficam sem canais autorizados. Ativar esse modo exige confirmação visível. Liberar todos preserva os IDs já salvos.

Administradores de operação — dono do bot, dono do servidor, usuário configurado ou integrante do cargo configurado — podem usar a gincana em qualquer canal. A permissão Administrator do Discord, isoladamente, não concede a exceção.

Threads e posts herdam a autorização do canal pai. Um canal comum não herda autorização de uma categoria. Membros e líderes seguem a mesma regra. O acesso é conferido nos comandos, painéis, páginas, botões e formulários; painéis antigos não contornam revogações. `ky.config`, `ky.ajuda` e `ky.ping` não entram nessa restrição.

### Exemplo de `data/config.json`

Os valores abaixo são placeholders, não dados reais:

```json
{
  "ID_DO_SERVIDOR": {
    "gincana": {
      "schemaVersion": 2,
      "enabled": true,
      "adminRoleId": "ID_DO_CARGO_OU_NULL",
      "adminUserId": "ID_DO_USUARIO_OU_NULL",
      "activeEventId": "UUID_DO_EVENTO_OU_NULL",
      "commandChannels": {
        "mode": "selected",
        "ids": ["ID_CANAL_1", "ID_CANAL_2"]
      },
      "publicationChannelId": null,
      "auditChannelId": null
    },
    "configAudit": [],
    "configOperations": {}
  }
}
```

Na migração, configuração sem política de canais recebe `{ "mode": "all", "ids": [] }`. IDs são tratados como conjunto e a configuração continua isolada por servidor.

## Painéis e visual

Entrada: `ky.gincana`, `ky.gincana painel` ou `ky.gincana meu`.

Prioridade: administrador > líder > membro/sem equipe.

- Administrador: resumo do evento, três primeiras equipes, quantidade de participantes/missões e botões Equipes, Ranking, Missões, Pontuação, Evento, Resumo, Atualizar e Ajuda.
- Equipes: lista paginada e seleção; detalhes com integrantes, pontos, bônus e gestão de membros/líder.
- Líder: equipe e posição, pontos pessoais e total da equipe; consulta de equipes, ranking e missões, saída e atualização. Sem poderes extras de gestão.
- Membro: consulta de equipes, ranking e missões; saída da própria equipe com confirmação visível. Sem equipe, a saída fica desativada e o bot orienta procurar um administrador.

O estilo permanece rosa `#e85d98`, com ícone do servidor à direita quando existe. Apenas uma divisão separa informações de controles; não há separador automático no cabeçalho ou rodapé. O rodapé é texto pequeno com username, sem thumbnail inferior. O tamanho e a distribuição dos botões são controlados pelo Discord.

CV2 não mistura `content`/`embeds` na mesma mensagem. Anúncios e logs usam embeds separados. Textos curtos de erro de prefixo são mensagens normais; erros de interação são privados.

## Comandos finais

### Consulta

```text
ky.gincana
ky.gincana painel
ky.gincana meu
ky.gincana equipes
ky.gincana equipe 1
ky.gincana equipe Equipe Azul
ky.gincana ranking
ky.gincana ranking equipes
ky.gincana ranking membros
ky.gincana ranking equipe 1
ky.gincana missao listar
ky.gincana missao ver 1
ky.gincana ajuda
ky.ajuda
ky.ping
```

O comando de ranking publica a página 1 como prévia estática. O botão Abrir ranking completo abre uma sessão privada independente para cada usuário. Navegar não edita a mensagem pública nem interfere na página de outra pessoa.

Equipes e participantes são paginados de 10 em 10. Equipes empatadas seguem o menor número fixo; indivíduos empatados seguem o ID. O ranking individual considera apenas participantes que atualmente pertencem a uma equipe do evento. Pontos de pessoas sem equipe permanecem salvos, mas ficam fora desse ranking.

### Equipes, integrantes e líder — administradores

```text
ky.gincana criar Equipe Azul
ky.gincana remover 1
ky.gincana equipe 1 adicionar @pessoa
ky.gincana equipe 1 remover ID_DO_MEMBRO
ky.gincana lider 1 @pessoa
```

Nome, número ou `#número` identificam a equipe. Números fixos não são reutilizados. Uma pessoa só participa de uma equipe por evento; bots não entram. Remoção de integrante/equipe exige confirmação. Ao sair ou ser removido, o líder deixa a equipe sem líder.

Equipes excluídas vão para `deletedTeams`, com integrantes, bônus e timestamp preservados para auditoria; não participam mais da classificação.

### Pontos e histórico — administradores

```text
ky.gincana pontos add 1 10
ky.gincana pontos remover 1 5
ky.gincana pontos add @pessoa 10
ky.gincana pontos remover ID_DO_MEMBRO 5
ky.gincana pontos bonus 1 10
ky.gincana pontos bonusremover 1 5
ky.gincana pontos historico
ky.gincana pontos historico 1
ky.gincana pontos historico @pessoa
ky.gincana pontos estornar ID_DO_LANCAMENTO
```

Antes de confirmar, o bot mostra o impacto. Exemplo: `+10 por integrante × 3 integrantes = +30 no total da equipe`.

O contrato antigo foi preservado: pontos por equipe alteram cada integrante. Bônus é um saldo fixo independente: bônus de 10 aumenta o total em 10, sem alterar indivíduos.

Total da equipe = saldos dos integrantes atuais + bônus próprio. Ao mudar de equipe, a pessoa leva seus pontos individuais, mas não leva bônus do time anterior. Bônus fixo pode ser aplicado a equipe vazia; distribuição individual para equipe vazia é recusada.

Quantidade normal: inteiro maior que zero. Saldos individuais e bônus permanecem entre -1 trilhão e +1 trilhão. Saldos negativos são permitidos. Operações sobre vários integrantes são gravadas integralmente ou rejeitadas integralmente.

Se participantes, saldos, bônus ou estado mudarem entre prévia e confirmação, o bot exige refazer a prévia. Cada confirmação tem ID próprio; repetir interação ou receber novamente a mesma mensagem de comando não repete o lançamento.

Histórico guarda autoria, data, evento, alvo, operação, antes/depois e transactionId. A tela é paginada e mostra o resumo das alterações. Saldos anteriores à migração não ganham transações fictícias.

Estorno cria lançamento compensatório, sem apagar o original. Prêmio que já recebeu correção deve ser ajustado pelo comando de correção da missão, evitando estornar um valor antigo que não representa mais o prêmio atual.

### Missões — gestão por administradores

```text
ky.gincana missao criar "Caça ao tesouro" 10
ky.gincana missao abrir 1
ky.gincana missao encerrar 1
ky.gincana missao premiar 1 Equipe Azul
ky.gincana missao cancelar 1
ky.gincana missao corrigir 1 Equipe Azul 15
ky.gincana missao corrigir 1 Equipe Azul 0
```

Cada missão tem ID/número fixo no evento, título, descrição, pontos em bônus, estado, limite opcional de vencedores, janela opcional de datas e prêmios distribuídos.

O painel oferece criação/edição por modal, limite de vencedores e campo `abertura ISO | fechamento ISO`. As datas são janelas de validação para premiar; não há agendador que altere o estado automaticamente. Abrir e encerrar são ações explícitas do administrador.

Estados internos: `draft`, `open`, `closed`, `cancelled`. Uma equipe só recebe um prêmio por missão. Clique duplo não duplica bônus. Cancelar/encerrar preserva prêmios anteriores. Missão premiada não pode ter seu formulário estrutural editado; o prêmio pode ser corrigido pelo comando explícito acima, com confirmação e auditoria. Correção para zero remove o prêmio atual por compensação.

### Eventos — administradores, com reabertura restrita aos donos

```text
ky.gincana evento listar
ky.gincana evento criar "Guerra de Clãs"
ky.gincana evento editar "Guerra de Clãs — Final"
ky.gincana evento selecionar ID_OU_INDICE
ky.gincana evento iniciar
ky.gincana evento pausar
ky.gincana evento retomar
ky.gincana evento finalizar
ky.gincana evento arquivar
ky.gincana evento reabrir
ky.gincana evento historico
```

Nome e descrição também podem ser editados por modal no painel. Apenas um evento é corrente por servidor.

| Estado | Comportamento |
| --- | --- |
| Preparação | Montagem de equipes e missões, sem pontos ou premiação. |
| Em andamento | Gestão, pontuação e premiações liberadas conforme acesso. |
| Pausado | Pontuação e premiações bloqueadas; estrutura ainda pode ser gerenciada. |
| Finalizado / arquivado | Somente leitura, inclusive composição das equipes. |

Iniciar e finalizar exigem confirmação. Finalizar congela snapshot com classificação, integrantes, pontos, bônus, missões/prêmios e timestamp. Reabrir exige confirmação de um dono e retorna o evento a pausado, preservando o snapshot anterior.

Novos eventos começam em preparação. Criar a primeira equipe ainda cria automaticamente uma gincana se não existir nenhuma, sem iniciar pontuação. Eventos legados migram para em andamento, preservando a capacidade anterior de operação.

## Backup, migração e integridade

- Antes das alterações foi criado `backups/gincana-pre-v2-20261110-235104/`, com cópias dos JSONs existentes.
- No próximo início do bot, `startup.js` verifica necessidade de migração e cria outro backup em `data/backups/pre-v2-<timestamp>/` antes de escrever.
- A migração é idempotente e usa `schemaVersion: 2` no namespace da configuração e em cada evento.
- IDs, números, membros, líderes e saldos anteriores são preservados. Bônus novo começa em zero.
- `transactions`, `operations`, `deletedTeams`, `missions` e snapshots são adicionados sem inventar lançamentos anteriores.
- Escritas de dados são síncronas, em arquivo temporário + renomeação, sem intercalar alterações no mesmo processo.
- `data/.writer.lock` impede iniciar duas instâncias atualizadas na mesma pasta. Um lock de processo já encerrado é recuperado no próximo início.
- Para múltiplas instâncias ou grande volume de transações, migrar para banco de dados com transações. O JSON contém snapshots de auditoria e crescerá com o uso.
- `data/`, `backups/` e `.env` continuam fora do Git.

As sessões duram uma hora sem interação e expiram no reinício. Formulários têm token próprio, validade de dez minutos e proteção contra reenvio. Seleções e confirmações são vinculadas ao servidor, autor, canal, mensagem e contexto do evento.

## Validação executada

- `npm.cmd run check`: aprovado para todos os arquivos JS em `src`.
- `npm.cmd test`: **30 testes aprovados**, incluindo os 14 testes anteriores, ajustados aos fluxos explicitamente novos de confirmação, preparação de eventos e sub-telas.
- Cobertura adicionada: whitelist multicanal e exceções, threads, revogação em painel antigo, catálogo independente, ranking 10/10/5, 50 membros, sessões privadas independentes, bônus, idempotência, missão/prêmios/correções, ciclo do evento, modais paralelos, estorno, limites CV2 com lotação máxima, migração real em fixtures com backup, concorrência em processo único e ações falsificadas.

Os testes usam diretório temporário isolado e não conectam ao Discord nem usam o token. Não foram enviadas mensagens ao servidor durante a implementação.

## Inspeção manual necessária

1. Encerre o processo anterior com Ctrl+C e execute `npm.cmd start` na pasta Kyota. Painéis antigos precisam ser reabertos.
2. Use `ky.config gincana`; confira ativação, cargo/usuário e seleção acumulativa de dois canais. Teste um membro em cada canal e em um terceiro bloqueado.
3. Confira a herança de uma thread, a exceção do administrador e a recusa de configuração para quem não é dono.
4. Em desktop e celular, confira telas, botões, ícone do servidor, rodapé compacto, nomes longos, modais e paginação privada.
5. Em um evento de teste, confira pontos por integrante, bônus, confirmação, missão premiada uma vez, pausa, finalização e histórico.
6. Se configurar publicação/logs, confira permissões de envio e Embed Links nos canais. Anúncios são enviados apenas nas ações reais de início/fim confirmadas; auditoria é enviada após operações reais.

## Limites e pendências

Falta a inspeção visual nos clientes reais e o teste de publicação com as permissões do seu servidor. O código e os fluxos descritos estão integrados e verificados localmente; não foi afirmada validação visual ao vivo.

Datas de missão delimitam quando se pode premiar, mas não substituem os comandos de abrir/encerrar. Liderança continua sem poderes extras. A persistência é de uma instância por pasta. Não há integração externa de premiações — recompensas de missão são os bônus registrados na gincana.
