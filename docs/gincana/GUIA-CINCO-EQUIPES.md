# Zero Two — uma gincana, cinco equipes

Atualização solicitada em 17/11/2026. A gincana é o próprio evento. Não existe uma segunda etapa de criação de “evento” na interface nova.

## Começar no Discord

1. O reset desta reformulação já foi concluído. Inicie o bot com `npm start` na pasta do projeto.
2. Use `zero.config automatica`. Abra o painel privado e ative a gincana, se estiver desativada.
3. Use `zero.gincana abrir Nome da gincana`, ou **Abrir gincana** no painel.
4. Entre em **Equipes → Criar equipes**. Um formulário pede os nomes que faltam até completar cinco equipes. Também existe `zero.gincana equipe criar Flex`, uma por vez.
5. Em **Preparação → Canais**, escolha **Inscrições públicas**, **Pistas e missões** e **Avisos gerais**, depois **Salvar canais**. Só o canal de inscrições é obrigatório para publicar as inscrições.
6. Em **Preparação → Cinco apresentadores**, escolha cinco pessoas diferentes, uma por dia, e salve. Essas pessoas passam a operar a gincana como apresentadores. Donos e administradores configurados podem alterar a configuração; apresentadores não recebem essa autoridade.
7. Use `zero.gincana inscricao publicar`.

Se faltar uma etapa, o painel encaminha a preparação para gincana, equipes ou canal. Com tudo pronto, o comando publica diretamente no canal configurado.

Configurações avançadas continuam acessíveis em `zero.config gincana` e em **Preparação → Outras configurações**. A redefinição de configurações exige confirmação, desativa o sistema e preserva os dados da competição. Ela é diferente do reset de dados autorizado para esta reformulação.

## O que é criado para cada equipe

- **Cargo:** `Equipe Flex °`, substituindo Flex pelo nome escolhido.
- **Chat privado:** `💬・flex`.
- **Canal privado de solicitações:** `📋・pedidos-flex`.

O chat permite acesso aos integrantes. O canal de solicitações não concede acesso ao cargo da equipe: somente líder, vice, administradores configurados, donos e o bot recebem os acessos necessários. A permissão global Administrator do Discord continua seguindo as regras da própria plataforma; ela não concede autoridade administrativa no bot.

O bot precisa Gerenciar cargos/canais, Ver canal, Enviar mensagens, Ler histórico e Inserir links; seu cargo deve ficar acima dos cargos das equipes. Avisos por webhook também precisam Gerenciar webhooks. Ver registro de auditoria é necessário para reconciliar uma criação cuja resposta foi perdida.

Se a preparação ficar pendente, abra a equipe e use **Preparar recursos novamente**. A confirmação permite reconciliar permissões e recriar recursos comprovadamente apagados. Respostas externas incertas continuam protegidas contra duplicação. Recursos de outro servidor ou sem vínculo de propriedade não são adotados.

## Inscrever-se

O container público mostra as cinco equipes, o estado das inscrições e quantos líderes já foram escolhidos.

1. A pessoa escolhe uma equipe no menu.
2. Um painel privado mostra os detalhes.
3. **Solicitar entrada** abre uma confirmação.
4. Ao confirmar, o pedido chega ao canal privado da equipe com **Aceitar** e **Recusar**.
5. Líder, vice ou administrador avalia o pedido. Aceitar salva a participação e sincroniza o cargo e o acesso ao chat.

Uma pessoa só pode pertencer a uma equipe e manter um pedido pendente. Em **Minha inscrição**, ela acompanha a decisão e pode cancelar um pedido pendente. Sair de uma equipe também exige confirmação visível e preserva a pontuação pessoal.

**Quero ser líder** permite candidatar-se a uma equipe sem líder. São cinco vagas ao todo, uma por equipe. Administradores e apresentadores avaliam candidaturas de liderança. O vice não ocupa automaticamente uma vaga de líder; a administração define líder e vice entre os integrantes da equipe, com confirmação.

O painel pessoal oferece próximos caminhos: equipe, pistas, ranking e jogos. Enquanto um pedido está em análise, a pessoa pode conhecer os desafios; a participação efetiva nos jogos segue as regras de elegibilidade do motor existente.

## Cinco dias e cinco mini-jogos

| Dia | Jogo | Comando |
| --- | --- | --- |
| 1 | Quiz | `zero.gincana quiz` |
| 2 | Caça às pistas | `zero.gincana caca` |
| 3 | Anagrama | `zero.gincana anagrama` |
| 4 | Memória | `zero.gincana memoria` |
| 5 | Bingo | `zero.gincana bingo` |

Administradores preparam o jogo em **Dias e jogos**. Um rascunho é vinculado a cada dia; repetir a abertura da preparação reutiliza esse rascunho. Regras, questões, abertura da partida, rodadas e confirmação dos bônus continuam nos controles próprios de cada jogo.

O acesso direto de um jogo filtra sua lista e criação pelo tipo correspondente. A seleção forjada de outro tipo é recusada no servidor. Os cinco jogos continuam usando o motor existente, incluindo respostas/cartelas privadas, limites, recuperação de partidas e confirmação dos resultados.

**Iniciar gincana** exige cinco equipes prontas, cinco líderes, cinco apresentadores e nenhum pedido pendente. A confirmação fecha as inscrições. Cada partida ainda precisa ser preparada e aberta por um administrador. Pausar, retomar e encerrar ficam na mesma área e exigem confirmação.

Não existe entrada obrigatória de fuso horário nesse fluxo. Quando um horário é exibido, são usados os timestamps nativos do Discord.

## Pistas, missões e avisos

**Pistas e missões** é o destino das publicações de desafios. **Avisos gerais** é outro canal, para recados da administração.

Em **Pistas e avisos → Criar pista / missão**, o motor de missões existente permite preparar e publicar o desafio. O botão **Concluir missão** abre a entrega privada conforme as regras da missão; clicar sozinho não concede pontos.

Em **Escrever aviso**, a administração escreve o texto, vê uma prévia com o canal de destino e confirma. A publicação usa webhook da aplicação com nome e avatar de quem enviou, container minimal e os botões **Entendido**, **Não entendi** e **Não posso ajudar**. Respostas são privadas e persistidas. Alterar o canal depois da prévia invalida aquela confirmação.

## Republicação e mensagens antigas

Repetir `zero.gincana inscricao publicar` atualiza a publicação atual. Não deve criar uma mensagem extra quando a publicação existente continua válida.

Depois de mudar o canal de inscrições, o mesmo comando cria uma publicação vinculada ao novo destino. O painel anterior deixa de aceitar interações. Uma mensagem comprovadamente apagada pode ser recriada por publicação explícita. Uma entrega incerta sem confirmação continua exigindo reconciliação para evitar duplicatas.

Os painéis administrativos e pessoais têm sessão de cinco minutos. O container público de inscrições e os pedidos privados usam vínculos persistidos de gincana, canal e mensagem; continuam válidos após reiniciar o bot, enquanto a publicação e a gincana correspondentes forem as atuais.

## Reset desta reformulação

**Concluído em 17/11/2026 após a parada confirmada pelo proprietário.** Backup e recibo verificados, configurações preservadas e pedido consumido. A próxima inicialização não repetirá a limpeza.

O pedido do proprietário autoriza limpar **todos os dados ativos de gincanas/equipes**, em todas as guildas salvas. Isso inclui o estado associado às gincanas antigas: inscrições, missões, jogos e pontos. O backup preserva esse estado para recuperação.

Foi criado um mecanismo de reset preparado para a próxima inicialização. Ele só executa depois de adquirir a trava exclusiva, antes de conectar ao Discord:

1. Validar os dados atuais.
2. Criar e verificar um backup fixado em `data/backups/antes-reformulacao-cinco-*`, com manifesto e SHA-256, incluindo arquivos de evidência/histórico referenciados.
3. Gravar um journal de recuperação.
4. Limpar as listas ativas de gincanas, remover a seleção corrente e ativar a versão nova do fluxo.
5. Preservar as configurações de cada guilda.
6. Verificar os JSONs e emitir um recibo local da operação.

O resultado fica em `data/.five-reset-receipt.json`, incluindo a data de conclusão e o caminho do backup. O pedido é consumido uma única vez. Um reinício posterior não repete a limpeza. Uma queda durante a gravação é recuperada pelo journal. Cargos, canais, mensagens e webhooks existentes no Discord não são apagados automaticamente.

Manutenção local: `node scripts/gincana-reset-five.js` mostra a prévia; `--queue` prepara o pedido para a inicialização; `--apply` exige a instância parada e aplica a operação sob trava exclusiva. Não use `--queue` novamente depois de concluída a limpeza, a menos que queira autorizar outro reset.

## Aparência e verificação manual

Os cards usam títulos diretos, agrupamento por assunto, separadores nativos, emojis personalizados também nos textos, footer com o executor e até cinco botões por container. Ações adicionais preservam seu destino em um menu, com rótulo, descrição e emoji. A galeria usa um GIF horizontal da Zero Two na página inicial; o Discord controla largura, fonte e formato externos.

Há uma prévia HTML ilustrativa e os payloads usados pelos testes na pasta de outputs do workspace. A prévia não publica mensagens e não reproduz integralmente o aplicativo Discord.

Antes de abrir para os participantes, valide no servidor de teste:

- Cargo do bot e permissões; emoji personalizado disponível para a aplicação.
- Aparência no aplicativo e no navegador, incluindo o GIF horizontal.
- Cinco equipes e cinco líderes; uma conta de membro e uma de vice.
- Pedido normal e candidatura a líder; aceitar, recusar e cancelar.
- Ausência de acesso de integrantes comuns ao canal de solicitações.
- Publicar inscrição, repetir, mudar o canal e apagar/republicar a mensagem.
- Publicar missão/pista e aviso; conferir respostas privadas.
- Preparar e jogar uma partida curta de cada tipo; revisar os bônus.

Os testes automatizados usam dados e Discord simulados. Nenhuma publicação real, DM, login do bot ou teste visual nativo deve ser declarado aprovado com base apenas nesses testes.


## Painéis fixos e perfis — atualização de 19/11/2026

Em `zero.config gincana` → **Painéis fixos**, escolha os destinos da gincana, inscrições e mini-jogos. Clique **Salvar alterações** antes de publicar. **Publicar gincana** cria o ponto de entrada permanente; o botão **Abrir meu painel** abre uma resposta privada com o perfil da pessoa. O prefixo `zero.gincana` continua funcionando. Abaixo do título aparece **Visualizando como**; a raiz não tem imagem.

Para publicar pelo chat: `zero.gincana painel publicar`, `zero.gincana inscricao publicar` e `zero.gincana minijogo publicar <número>`. Cada um dos cinco atalhos também publica o próprio jogo: por exemplo, `zero.gincana quiz publicar`. Repetir a publicação atualiza a mensagem vinculada; não cria outra sem necessidade.

A configuração automática reaproveita vínculos salvos e organiza os chats e canais de pedidos já criados na categoria das equipes, preservando as permissões. Não reconhece recursos externos somente pelo nome. Se um recurso vinculado foi apagado, o painel informa o caminho de reparo.

## Mini-jogos públicos e entregas

Prepare o jogo, publique seu painel e permita as inscrições antes de **Abrir** a partida. O cartão público oferece **Participar**, **Não participar** e **Entregar resposta**, habilitados conforme a fase. A resposta abre em privado, usando a mecânica do jogo: alternativa no quiz, texto nas pistas/anagrama e os controles próprios de memória/bingo. É preciso pertencer realmente a uma equipe.

Ao abrir a partida, o bot cria uma sala temporária privada para apresentadores e administradores. As entregas aceitas chegam nessa sala; não são publicadas no cartão. Ao encerrar/cancelar o mini-jogo, o bot remove apenas essa sala comprovadamente vinculada. Os registros de resposta persistem cifrados nos dados e seus arquivos entram no backup verificado. A exclusão do canal remove o histórico de mensagens desse canal no Discord; consulte os registros de operação para rastrear o jogo.

## Imagens por upload ou link

Nos avisos e na publicação de pistas/mini-jogos, use **Adicionar imagem**. A solicitação é privada, mas a resposta deve ser enviada no chat: anexe um arquivo ou mande o link direto. O bot tenta apagar essa resposta após baixar e validar a imagem. PNG, JPG/JPEG, GIF e WebP são aceitos em hosts públicos, inclusive URLs com parâmetros ou sem extensão. O arquivo deve respeitar o limite de upload informado pelo Discord. Links para páginas HTML, recursos locais e arquivos incompatíveis são recusados. Revise a prévia e confirme a publicação.

## Avisos por DM

O participante abre **Meu painel → Avisos por DM** (também disponível nos jogos), ativa o recebimento e pode testar sua própria DM. A inscrição na equipe, sozinha, não autoriza mensagens privadas. Cada aviso permanece no canal público configurado e é enfileirado para participantes elegíveis que optaram por receber. Avisos de mini-jogo alcançam somente seus inscritos ativos.

A fila realiza uma tentativa por vez e respeita intervalo mínimo de 30 segundos após concluir cada tentativa, inclusive entregas lentas e após reiniciar. Campanhas com mais de 50 destinatários não são enviadas por DM; essa pendência aparece na gestão de publicações. A pessoa pode cancelar no painel ou no próprio aviso recebido. DM bloqueada aparece no seu painel e no relatório de erro do dono; habilite mensagens diretas do servidor e desbloqueie o bot, se necessário, depois teste/ative novamente. Nenhuma entrega de resultado incerto é repetida sem reconciliação.

## Ajuda, auditoria e Ver como

`zero.gincana ajuda` lista as categorias e os tipos **[Painel]**, **[Comando por chat]** e **[Comando/Painel]**, conforme a autoridade atual. Logs registram executor, comando/subcomando, resultado e data/hora com marcação nativa do Discord; respostas privadas, anexos e conteúdo dos formulários não são copiados para logs públicos.

Erros enviados ao dono incluem bloco técnico, tradução curta, causa, solução e destinatário quando uma DM falha. Um erro desconhecido pede análise do bloco técnico.

Somente o owner do bot tem **Ver como** nos painéis privados e `zero.gincana vercomo`. As opções são Administrador, Apresentador, Líder, Vice-líder e Membro participante. A simulação reduz as permissões reais dos comandos naquele contexto por até 30 minutos, e pode ser encerrada em **Sair da simulação**. Escolha uma equipe para testar liderança. Ela não muda cargos Discord nem inscreve uma pessoa fictícia no motor dos jogos; para jogar, o owner ainda precisa de vínculo real com uma equipe.

## Validar depois de reiniciar

O processo que já estava rodando não recarrega todos esses módulos. Reinicie uma única instância do bot para carregar a atualização. Teste no servidor de teste: reexecutar configuração, salvar/publicar destinos, abrir o painel como membro, cadastrar-se em jogo, entregar resposta, encerrar e conferir exclusão da sala. Confira imagens e GIFs no aplicativo e no navegador. Esses testes reais de Discord ainda dependem desse reinício; os testes automatizados usam transportes simulados.
