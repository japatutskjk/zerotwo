# Refinamento de interface e correção do assistente

Rodada adicional autorizada: corrigir criação de canais com categoria preexistente incompatível e refinar visual/uso da gincana. Não altera fases históricas para declarar homologação real.

## Interface

- Containers sem ícones, thumbnails, galerias ou imagens. Cabeçalho com título e subtítulo; texto de apoio com > e -#; comandos em crases; até três divisórias por container, respeitando o orçamento CV2. Botões curtos com emojis. Footer textual identifica quem executou, sem expor ID como fallback.
- Painel principal: quatro acessos rápidos (equipes, ranking, missões, inscrições), menu de outras áreas e linha de consulta pessoal/ajuda/atualização. Pontuação, evento, Voz/Arena, minijogos, resultados e redefinição continuam acessíveis e autorizados como antes. Sair da equipe aparece no menu somente quando aplicável e mantém confirmação visível.
- Ajuda: seis categorias — Administração, Gincana, Missões, Minijogos, Voz/Arena e Resultados. Gincana possui assuntos/paginação, exemplos e instruções curtas; perfil/capacidades são reavaliados a cada clique. zero.gincana ajuda e o botão Ajuda usam o catálogo real. Membros não recebem comandos de escrita da staff.
- Missão: visão geral com ação de entrega e consultas; gerenciamento, avaliação, participantes e resultado em menu próprio. Configuração comum recebe título, descrição, regras, pontos e limite de vencedoras, sem JSON. Opções técnicas de etapas/gabaritos ficam em ação avançada separada, privada, para preservar os modelos existentes. Essa parte avançada ainda aceita JSON; não foi apresentada como formulário guiado completo de cada enigma.
- Minijogos: abas de preparação, partida e resultados; questões/regras ficam na preparação; abertura, rodadas e publicação na partida; classificação e correção no resultado. Regras/motores, inscrições, cartelas e sigilo permanecem.
- Reconhecimento: ações frequentes e menu de ferramentas avançadas. Conquista é selecionada por nome para revogar, sem copiar UUID. Prévia de título e confirmação de Voz/Arena mostram informações organizadas, sem despejo JSON.
- Situações internas como open, draft, pending e scheduled são traduzidas nas telas de operação. IDs/protocolos de entregas são substituídos por registros selecionáveis nas consultas; valores reais permanecem no armazenamento/auditoria. Dados técnicos indispensáveis a correções avançadas/diagnóstico e logs privados não foram apagados.
- Avisos: embed com mensagem destacada, título, contexto da edição e data. Marcador de recuperação fica no identificador interno de um componente desativado, sem hash no footer visível. Inscrições também mantêm seu marcador no identificador interno, preservando reconciliação e evitando códigos visíveis.

Discord controla largura e comportamento responsivo. As linhas agrupam ações horizontalmente; não há promessa de largura fixa de container ou CSS no Discord. A prévia HTML é aproximada, com dados fictícios e os payloads reais serializados, não uma captura homologada do cliente Discord.

## Missão criada → cartão público → concluir

Ao criar missão pela interface/comando, havendo canal configurado, é enfileirado um **embed persistente com botões** no canal de missões. A criação permanece rascunho; não inicia atividade nem pontos. A abertura atualiza a mesma mensagem e habilita Concluir missão. O botão abre formulário privado de entrega e anexos; a submissão recebe resposta efêmera, sem editar o cartão público com conteúdo privado. Autor/equipe, edição, canal, mensagem, prazo, capacidades e elegibilidade são revalidados antes de gravar. Clicar não concede pontos. Avaliação e motores existentes continuam decidindo o prêmio.

A publicação automática nova usa um único cartão, sem anúncio duplicado. Repetição e resposta perdida reutilizam a prova/nonce da publicação. O botão contém marcador de reconciliação não visível no texto. Sem canal: missão é salva e o usuário recebe o caminho zero.config gincana → Missões → Salvar, para publicar depois. A criação lógica e o pedido de publicação são etapas locais consecutivas; interrupção entre elas exige Publicar pelo painel. Falha externa usa a fila/retentativa existente.

O serviço legado de publicação e mensagens já existentes mantêm seu contrato. Não se converte uma mensagem CV2 enviada em embed — Discord não permite remover essa flag. Publicações novas pedidas pelas interfaces usam o formato novo; registros antigos continuam atualizados em seu formato. Importações/planos Myroth permanecem inertes, sem publicação retroativa ou início automático. Nenhum gabarito/resposta é incluído na projeção pública.

## Categoria privada: falha reproduzida e corrigida

Uma categoria de equipes já configurada pode ser pública ou possuir permissões incompatíveis. O botão anterior tentava reutilizar todo ID existente e interrompia o assistente com erro de privacidade genérico. O caso foi reproduzido em teste que falhou antes da correção e passou depois.

Agora Criar faltantes / validar inspeciona os recursos privados já vinculados. Se estiverem incompatíveis, a prévia identifica o recurso e propõe **substituir somente o vínculo por um novo recurso privado**, após Confirmar e salvar. Não apaga/renomeia o recurso anterior, não modifica suas permissões e não move canais/equipes existentes. Categoria e logs podem receber substituto. Sem confirmação, recurso exposto continua rejeitado. Outro servidor não é afetado. Tipo errado, recurso ausente e erro de acesso não são tratados como permissão para substituição cega; continuam exigindo vínculo válido.

Cada substituição tem attemptId no marcador durável e replacementFrom com o vínculo anterior. Uma resposta perdida busca a tentativa exata na auditoria; não confunde com a criação original e não duplica sem prova. Validadores aceitam os campos opcionais e rejeitam formato/marcador inválido. Capacidade conta os substitutos antes de criar. Prévia antiga, desativação ou troca de vínculo durante validação não autorizam POST desatualizado. A mensagem identifica o recurso e o caminho de resolução, sem empilhar dicas de autoridade não relacionadas.

## Compatibilidade, evidências e limites

Regras, pontos, IDs, números fixos, dados e provas existentes preservados; nenhuma dependência/slash adicionado. Lockfile, helpers e scripts anteriores intactos. Oito suítes antigas tiveram expectativas de UI atualizadas: gincana.test (menus/divisórias/sem imagens), C (pendência traduzida), E (sem imagens), G (situações e confirmação de entrega em português), H (aviso com marcador interno), I/J/K (entrada via menu). As verificações de autorização, pontuação, sigilo, persistência e limites continuam; novas verificações cobrem a entrega originada do cartão público.

Novos testes: nove casos adicionais do assistente e de corridas; dezoito casos de interface/publicação/privacidade. Testes intermediários revelaram expectativas antigas de botões/códigos; os caminhos de navegação foram atualizados, incluindo um teste de concorrência cujo clique antigo não acionava o bloqueio. Execuções intermediárias superadas foram interrompidas; seus logs e o diagnóstico com timeout permanecem como evidência, não como aprovação. Resultado final em PROGRESS.md e evidencias/correcao-privacidade-setup/.

**Verificação concluída: 671 casos distintos com evidência de aprovação após retestes.** Execução integral dos 17 arquivos: 666 aprovados e cinco falhas de expectativas visuais antigas, exit 1. Após ajustar navegação/rótulos e restaurar a informação de pseudônimos na ajuda, reteste de integração 31/31 e Voz 2/2, exit 0, incluindo os cinco casos afetados. Não foi alegada nova execução integral verde depois desses ajustes. npm.cmd run check final e sintaxe: exit 0. Manifestos SHA registram a execução integral e a revisão final coberta pelos retestes. Verificador real: duas edições válidas, zero erros e 3 avisos offline. Migração dry-run changed false. Logs em evidencias/correcao-privacidade-setup/.

Sem bot iniciado/reiniciado pelas ferramentas, API Discord real, edição de segredo, alteração intencional de dados reais ou push. Pendências: homologar no Discord desktop/celular; conferir largura, rótulos e permissões reais; executar a substituição confirmada da categoria na guilda do usuário e publicar uma missão de teste. Dados atuais são verificados offline; avisos de placar/outbox e existência/permissões externas podem exigir reconciliação no runtime.

## Referências consultadas

- [Guia oficial discord.js — Display Components](https://discordjs.guide/legacy/popular-topics/display-components): hierarquia de texto, separadores, linhas e orçamento CV2.
- [Discord — Component Reference](https://github.com/discord/discord-api-docs/blob/main/developers/components/reference.mdx): tipos, limites e flag persistente de Components V2.

Compatibilidade conferida com a instalação local discord.js 14.28.1. Referências visuais foram usadas para organização, sem copiar painéis de terceiros ou adicionar imagens.

Os hashes reais mudaram entre o início e a pré-regressão, com registros de interação nas guildas reais durante uso do bot (configuração, entrada em jogo e criação de atividade). Não houve restauração ou sobrescrita desse estado mais novo. Os hashes permaneceram iguais entre a pré-regressão e a entrega. Os testes usaram diretórios isolados. Ver dados-integridade.json; os avisos offline atuais exigem conferir placar/outbox e recursos no runtime.
