# Configuração automática e orientação de comandos

Entrega autorizada pelo proprietário após as fases A–L. Implementação validada inicialmente por 39 testes focados; regressão final registrada em PROGRESS.md. Não equivale a homologação no Discord.

## Uso

Execute `zero.config automatica` com o dono do servidor ou OWNER_ID do bot. O prefixo oficial continua `zero.`; `zero,config` recebe orientação para corrigir a digitação.

1. **Ativação:** prévia → Confirmar e salvar, somente nesta guilda.
2. **Administradores:** selecionar cargo ou usuário operacional, ou usar somente donos. Confirmar e salvar. Administrator do Discord sozinho não permite configurar.
3. **Canais/categorias:** conferir os vínculos, selecionar recurso e canal existente, ou Enviar ID no chat. Criar faltantes / validar apresenta prévia e pede confirmação. IDs existentes são reutilizados; canais nunca são adotados pelo nome.
4. **Edição/equipes:** pedir nome no chat, preparar prévia e confirmar. Edição nasce em preparação; equipe usa o provisionamento existente de cargo sem privilégios e canal privado. A lista de edições é paginada. Selecionar edição não apaga histórico.
5. **Políticas:** abrir os editores privados de inscrições, líder/vice, automação, reconhecimento/retencão e placar. Alterações desses editores só persistem com Salvar. Configuração completa dá acesso aos demais campos existentes. Atualizar recarrega os valores no assistente.
6. **Revisão:** validar vínculos e recursos das equipes e salvar a conclusão da base. Apresenta capacidade atual e teto de inscrições para ajuste. Não inicia competição, calendário, minijogos, missões nem publica inscrições automaticamente.

Os prompts aceitam nome de edição (80 caracteres), equipe (60) e ID de canal/categoria, com cancelar e timeout. A solicitação é privada, mas a resposta é escrita pelo dono no chat; não enviar tokens/segredos. A remoção da mensagem de resposta é tentativa condicionada às permissões. Configurações avançadas permanecem nos editores privados existentes.

## Infraestrutura gerada

| Recurso | Nome | Política inicial |
|---|---|---|
| Categoria pública | 🎮・gincana | Visível ao servidor |
| Categoria das equipes | 🔒・equipes | Privada, bot/donos/staff |
| Comandos | 💬・comandos | Membros podem conversar; vira canal selecionado de comandos |
| Inscrições | 🔔・inscrições | Leitura, ações por componentes |
| Missões | 🎯・missões | Leitura |
| Ranking | 🏆・ranking | Leitura |
| Anúncios | 📣・anúncios | Leitura |
| Hall | 🏅・hall-da-fama | Leitura |
| Auditoria | 🛡️・logs | Privado, bot/donos/staff |

São duas categorias e sete canais de texto. Cada equipe recebe posteriormente seu próprio canal privado e cargo pelo motor já existente. Em servidores novos o padrão desse canal passa a `🏠・base-número-nome`; servidores anteriores mantêm seu padrão. Em Configuração completa → Recursos das equipes, o dono pode escolher o padrão e Salvar. Não há renomeação em massa; uma edição/reparação explicitamente autorizada pode atualizar o nome conforme a política atual.

O bot verifica permissões e capacidade antes de criar; não recebe Administrator como atalho. Logs/categoria de equipes rejeitam vínculo público ou com permissões explícitas excessivas. Administrator global continua enxergando canais privados por comportamento do Discord. As ACLs de recursos existentes não são reescritas pelo assistente.

## Persistência por servidor e compatibilidade

Ready e GuildCreate garantem configuração padrão salva por guildId; abrir o assistente também inicializa guilda sem configuração. A operação é idempotente. Configuração existente nunca é reiniciada. Padrão seguro: gincana desativada, IDs vazios, sem edição/time ou tarefa. Ativar e criar recursos exige os passos confirmados acima; adicionar o bot não cria canais sozinho. Fusos, canais, staff, inscrições, prefixo visual de equipe e andamento do assistente ficam independentes entre servidores.

O campo opcional setup fica no config.json existente: versão, identificador da execução, intenções/recibos de recursos e data/autor da revisão. Nenhuma nova dependência, arquivo de dados, migração obrigatória ou slash command. Backup/restore preserva o campo; validadores recusam marcadores de outra guilda. Nomes/números/pontos/histórico e o tratamento de erros privado existente são preservados.

## Falhas e retomada

Antes de cada POST há intenção durável com marcador único por guilda/execução/recurso. Se a resposta for perdida, a retomada procura na auditoria ChannelCreate o marcador e executor exatos. Sem prova única, não repete criação: o dono verifica e vincula o ID. Pode ser necessário Ver registro de auditoria. Respostas definitivas 400/403/429 deixam tentativa pendente para nova confirmação. Não existe promessa de transação entre JSON e Discord.

Há exclusão mútua por guilda e por sessão, conferência atual de dono, contexto/expiração de interação e revalidação contra prévias antigas. Mudança de configuração durante POST preserva o recurso criado sem sobrescrever o novo vínculo. Recurso configurado removido/inválido exige seleção/vínculo explícito; não é recriado cegamente. Não há exclusão/rollback automático de canais/cargos existentes. Restaurar backup antigo continua exigindo reconciliação externa; recibos anteriores ao backup não são prova absoluta do estado atual.

## Orientação no chat

Argumentos faltantes recebem sintaxe e exemplo antes de mutações. Mensagens de erro explicam o pré-requisito e o caminho pertinente: ativação, autoridade, canal, edição/equipe, inscrição, missão e automação; comandos inexistentes e prefixo vazio apontam ajuda. O caminho informa quem deve agir quando o usuário não tem autoridade. Atalhos interativos e equipes com nomes semelhantes a verbos são preservados. Prefixos respondem no chat; componentes privados preservam a resposta privada. Erros técnicos continuam no log e DM do dono, sem incluir argumentos brutos/segredos na orientação.

## Verificação e limites

39 testes novos: guildas independentes, idempotência, owners/ACL/contexto, prévia/Save/cancelamento, chat, paginação, provisionamento, estilos de nome novos/legados, criação parcial/retomada/auditoria, concorrência e corridas, backup/restore isolado, limites CV2 e orientação de uso. Suítes anteriores permanecem intactas. Resultados finais, hashes e patch: evidencias/configuracao-automatica/.

Pendências: teste real de painéis no desktop/celular, permissões/hierarquia e intents do Developer Portal, criação e retomada reais e publicação de inscrições na guilda de teste. O resumo Validar e concluir confirma a base observada, não valida o Portal ou todas as políticas/eventos futuros. Nenhum bot foi iniciado ou API Discord real acionada nesta execução. Reiniciar o processo para carregar a versão.

**Final: npm.cmd test → 644 aprovados, 0 falhas/skips/cancelled (605 anteriores + 39 novos), exit 0.** npm.cmd run check e node --check tests/setup-wizard.test.js → exit 0. Manifesto SHA confirma fontes/scripts/testes/package congelados. Verificador real: 2 eventos válidos, sem erros/avisos. Migração dry-run: changed false; dados reais intactos. Evidências em evidencias/configuracao-automatica/.

## Complemento: recurso privado incompatível

Criar faltantes / validar agora pode propor, na prévia, substituir o vínculo de categoria/log incompatível por novo recurso privado. Confirmação é obrigatória; recurso anterior e seus canais ficam preservados. Não move equipes existentes. Recurso removido/tipo errado/falta de acesso continuam exigindo vínculo explícito, sem substituição cega. Detalhes e evidências em REFINAMENTO-INTERFACE.md.

## Horários — revisão de 16/11/2026

Não há mais campo para configurar fuso. Agendamentos recebem horários nativos do Discord ou intervalos como 30m/2h; a data exibida é adaptada pelo cliente. Dados antigos continuam legíveis. Guia e limites: REVISAO-INTEGRAL-HORARIOS.md.


## Atualização Zero Two — 16/11/2026

O prefixo passa a ser exclusivamente `zero.`. O assistente cria **duas categorias e oito canais**, com logs do sistema (`🛡️・logs-sistema`) e de erros (`⚠️・logs-erros`) separados e privados. Instalações anteriores mantêm seus vínculos: o recurso de erros é acrescentado ao executar Criar faltantes / validar e confirmar; canais antigos não são renomeados nem apagados. A conclusão exige validar também esse novo canal. O tutorial atual completo é [TUTORIAL-ZERO-TWO.md](TUTORIAL-ZERO-TWO.md).
