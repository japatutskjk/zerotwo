# Kyota — revisão do código

Foram revisados os comandos, parser de prefixo, roteamento de interações, construção das telas, sessões, permissões, configuração, persistência/migração, eventos, integrantes, missões, pontos, ranking, auditoria, inicialização e testes do projeto em `C:\Users\tioja\OneDrive\Desktop\Kyota`.

As correções abaixo foram implementadas. Os testes usaram arquivos temporários e objetos simulados do Discord, sem alterar a competição real, o token ou enviar mensagens ao servidor.

| Prioridade | Problema encontrado | Correção |
| --- | --- | --- |
| P1 | A troca do evento corrente durante uma consulta assíncrona de membro/permissão podia deixar uma gravação apontada ao evento anterior. | Revalidação do evento imediatamente antes da alteração; formulários usam o ID do contexto original. |
| P1 | Ações simultâneas do mesmo painel podiam substituir o contexto de uma confirmação ou seleção que ainda estava sendo processada. | Exclusão mútua por painel e conferência da confirmação original antes de gravar. A segunda ação recebe orientação para aguardar. |
| P1 | O seletor de integrante usava apenas o estado mutável do painel; uma seleção antiga podia ser interpretada como outra ação. | Token por seleção, validação do alvo/evento e invalidação após voltar ou concluir. |
| P2 | Formulários de edição abriam em branco, favorecendo a perda involuntária de descrições e campos opcionais. | Nome, descrição, pontos, limite e datas existentes aparecem preenchidos. |
| P2 | A auditoria marcava uma publicação como enviada antes de confirmar o envio; uma falha impedia nova tentativa. | Controle separado para envio em andamento e envio concluído; falhas podem ser tentadas novamente. Cache de envios concluídos limitado. |
| P2 | Havia chamada redundante à publicação de auditoria em confirmações e comandos de integrantes. | Uma publicação de auditoria por operação; falhas geram um único aviso por confirmação. |
| P2 | Um JSON UTF-8 com BOM podia passar pela inicialização e falhar depois na leitura normal. | A leitura aceita esse marcador; migrações usam a mesma gravação atômica com repetição para bloqueios temporários do Windows. |
| P2 | A tela de missão podia apresentar um prêmio estornado como se ainda estivesse ativo. | O prêmio aparece identificado como estornado; o saldo permanece o efetivamente registrado. |
| P2 | Datas ambíguas, sem fuso ou dias inexistentes podiam ser aceitos por `Date.parse`. | Validação de formato ISO com fuso, calendário, horário e ordem de abertura/fechamento. |
| P2 | Histórico solicitado sem evento podia produzir erro interno. | Mensagem clara orientando criar um evento. |
| P2 | Resumos de histórico podiam cortar IDs/valores ao truncar caracteres. | Resumos limitados por quantidade de itens, com indicação dos restantes, e cinco lançamentos por página. |
| P2 | A atualização de um painel após revogar acesso podia manter uma página administrativa de histórico/confirmar. | Retorno à página inicial para perfis que perderam autorização; o handler continua revalidando o acesso. |
| P3 | Buscar o evento corrente relia a configuração uma vez para cada evento candidato. | Uma única leitura da seleção por busca. |
| P3 | Menções de usuário incompletas podiam ser aceitas como referência válida. | Parser aceita apenas ID completo ou menção completa. |

A gravação de rascunhos de configuração também verifica explicitamente o servidor da sessão. Não houve mudança de contrato na pontuação: pontos individuais acompanham a pessoa, enquanto bônus continua na equipe.

## Validação

- `npm.cmd run check`: sintaxe de todos os arquivos JavaScript de `src`.
- `npm.cmd test`: suíte ampliada para **45 testes**, incluindo os testes anteriores.
- `npm.cmd audit --omit=dev --json`: **zero vulnerabilidades conhecidas reportadas** nas dependências instaladas no momento da revisão.
- Conferência de telas nos cinco estados do evento, três perfis e categorias de configuração: IDs únicos, até 40 componentes, até 25 opções por select, até cinco controles por linha e limite de texto.
- Testes de troca de evento durante consulta, concorrência de painel, tokens de seleção, preenchimento de modais, JSON com BOM, falha/repetição de publicação, datas e histórico.

## Limites da revisão

Os testes locais verificam regras, persistência e estrutura das mensagens, mas não substituem a inspeção dos clientes Discord desktop/celular e das permissões reais dos canais.

O projeto continua usando uma instância por pasta de JSON. Os snapshots completos de auditoria fazem o arquivo crescer com o uso; para vários processos ou histórico volumoso, será necessária persistência transacional em banco de dados. Essa limitação permanece documentada, sem migração automática nesta revisão.

Após atualizar, encerre a instância antiga, execute `npm.cmd start` e abra painéis novos. Painéis anteriores ao reinício expiram por projeto.
