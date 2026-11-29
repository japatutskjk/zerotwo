# Zero Two — do primeiro comando à competição

O prefixo é somente `zero.`. Escreva os comandos em um canal de texto do servidor. Campos entre `< >` são exemplos a substituir; não digite os sinais. Equipes aceitam nome ou número fixo, como `#1`. A quantidade dos pontos fica por último.

## 1. Preparar o servidor

1. Confira a resposta com `zero.ping` e abra `zero.ajuda`. O menu separa Administração, Gincana, Missões, Minijogos, Voz/Arena e Resultados.
2. Como dono do servidor ou do bot, execute `zero.config automatica`. Clique em **Ativar gincana**, confirme a prévia e avance para **Configurações iniciais**.
3. Em **Administradores**, selecione cargo ou pessoa e confirme a alteração no assistente. Nos editores completos, use **Salvar alterações**. Administrator no Discord, sozinho, não concede administração da gincana. A staff opera a competição; somente os donos alteram a configuração.
4. Em **Canais e categorias**, revise **Criar faltantes / validar** e confirme a prévia. Também é possível vincular canais existentes pelo seletor ou ID. Nenhum canal é adotado apenas por ter o mesmo nome.
5. São previstos duas categorias e oito canais: `🎮・gincana`, `🔒・equipes`, `💬・comandos`, `🔔・inscrições`, `🎯・missões`, `🏆・ranking`, `📣・anúncios`, `🏅・hall-da-fama`, `🛡️・logs-sistema` e `⚠️・logs-erros`. Os dois logs e a categoria de equipes são privados. Recursos antigos são preservados; uma substituição exige confirmação.
6. Em **Edição e equipes**, crie uma edição e depois equipes. Informe o nome no chat, revise e confirme. Cargo e canal de cada equipe são criados pelo provisionamento existente.
7. Em **Políticas**, ajuste inscrições, capacidades de líder/vice, placar, automação e retenção. Cada editor possui **Salvar alterações**. Volte ao assistente e atualize para ver os valores salvos.
8. Em **Revisão final**, clique em **Validar e concluir**. A validação confere recursos e permissões; não inicia a competição nem publica inscrições automaticamente.

Para editar depois, use `zero.config gincana`. Em **Publicações e logs**, escolha separadamente anúncios, logs do sistema e logs de erros. Logs do sistema registram operações; erros trazem o bloco técnico e a explicação em português. O dono do bot continua recebendo os erros no privado. Se o canal de erros perder a privacidade, o envio a ele é bloqueado.

Configuração, equipes, edição corrente e canais pertencem a cada servidor. Um servidor novo recebe padrões próprios, com gincana desativada até o dono preparar sua estrutura; ele não recebe IDs de outro servidor.

## 2. Preparar evento e equipes

| Comando | Passo seguinte |
| --- | --- |
| `zero.gincana` ou `zero.gincana painel` | Abre o painel correspondente ao seu perfil. Escolha Equipes, Ranking, Missões ou Inscrições; outras áreas ficam no menu. |
| `zero.gincana evento criar "Festival"` | Cria uma edição em preparação. |
| `zero.gincana evento listar` | Seleciona a edição pelo painel; selecione antes de editar a competição correta. |
| `zero.gincana evento selecionar <ID>` | Troca a edição corrente. Obtenha o ID pela listagem. |
| `zero.gincana criar Vermelha` | Cria a equipe. Confira o estado do cargo e canal. |
| `zero.gincana equipes` | Consulta as equipes e os números fixos. |
| `zero.gincana equipe #1` | Abre os detalhes permitidos do perfil. |
| `zero.gincana equipe #1 adicionar @pessoa` | Adiciona integrante; troque `adicionar` por `remover` para retirar. |
| `zero.gincana equipe #1 transferir @pessoa #2` | Revise a transferência para outra equipe. |
| `zero.gincana lider #1 @pessoa` | Define líder; `zero.gincana vice #1 @pessoa` define vice. |
| `zero.gincana vice #1 remover` | Remove a atribuição de vice. |
| `zero.gincana remover #1` | Revise a exclusão e confirme. O histórico e os canais anteriores são preservados conforme as regras. |
| `zero.gincana equipe #1 sincronizar` | Diagnostica vínculos e permissões. `reparar` apresenta o reparo para confirmação. |

No painel **Evento**, também é possível editar nome, consultar histórico e usar os modelos disponíveis. Um evento encerrado fica para consulta: selecione outro ou crie um novo. Reabrir exige dono, motivo e confirmação; não retoma a competição sozinho.

## 3. Inscrições e início

1. Use `zero.gincana inscricoes` e abra o painel privado. Como staff, configure regras, limite e datas. Para datas, use timestamps do Discord, como `<t:1800000000:F>`, ou intervalos quando o formulário permitir, como `30m` e `2h`. Confira a prévia antes de confirmar; o Discord exibe o horário local de cada pessoa.
2. Use `zero.gincana inscricoes publicar` para publicar no canal configurado e `zero.gincana inscricoes abrir` para abrir. Participantes entram e acompanham pelo botão público, com respostas privadas.
3. Staff: `fechar`, `listar`, `espera`, `exportar`, `sortear`, `configurar` e `reparar` abrem a área correspondente. O sorteio apresenta prévia e confirmação; não distribui pessoas apenas por abrir o painel.
4. Prepare as equipes e revise os participantes. Execute `zero.gincana evento iniciar` quando estiver pronto. `pausar` e `retomar` controlam o andamento.
5. Publique o placar com `zero.gincana ranking publicar`, depois de configurar o canal em `zero.config gincana` → Ranking ao vivo → Salvar alterações.

## 4. Pontos e classificação

| Comando | Efeito |
| --- | --- |
| `zero.gincana ranking equipes` | Classificação das equipes; `membros` mostra a individual. |
| `zero.gincana ranking equipe #1` | Classificação filtrada da equipe. |
| `zero.gincana pontos add #1 10` | Acrescenta 10 pontos **por integrante**; revise o impacto antes de confirmar. |
| `zero.gincana pontos remover @pessoa 5` | Retira pontos individuais, com a validação e justificativa necessárias. |
| `zero.gincana pontos bonus #1 10` | Dá 10 pontos fixos à equipe, sem multiplicar por integrantes. |
| `zero.gincana pontos bonusremover #1 5` | Retira bônus fixo. |
| `zero.gincana pontos historico` | Consulta lançamentos e motivos em privado. Pode filtrar por equipe ou pessoa. |
| `zero.gincana pontos estornar <ID>` | Revise o estorno de um lançamento; o original continua no histórico. |

O painel inicial mostra o top 3 conforme as regras de visibilidade do ranking. **Atualizar** consulta os dados atuais; alterações recebidas também atualizam painéis abertos enquanto válidos. Um ranking congelado preserva o resultado permitido pela política, sem revelar saldos privados.

## 5. Missões e entregas

1. Staff: `zero.gincana missao criar` abre o criador guiado. Escolha tipo, regras, prêmio e prazo; revise e confirme. `zero.gincana missao modelos` mostra modelos disponíveis; o planejamento Myroth continua exigindo revisão explícita.
2. A criação prepara o card no canal de missões configurado. Se o canal faltar, a missão é salva e a mensagem orienta a configurá-lo; não anuncia uma publicação inexistente.
3. Abra a missão no painel quando o evento estiver em andamento. **Concluir missão** abre a entrega privada para quem tem autorização. Clicar no botão, sozinho, não concede pontos.
4. Participantes: `zero.gincana missao listar` e `zero.gincana missao ver <número ou ID>` consultam regras e situação. **Minhas entregas** acompanha o protocolo.
5. Staff: `zero.gincana entregas` consulta entregas; `zero.gincana entregas avaliar <protocolo>` abre uma avaliação. Respostas, arquivos e notas privadas não são publicados no card.
6. Use o painel para editar, agendar, pausar, retomar, encerrar, cancelar e premiar conforme o tipo e o estado da missão. A revisão impede salvar formulários abertos antes de alterações concorrentes.

O atalho simples `zero.gincana missao criar "Título" 10` permanece disponível. Para detalhes avançados e correções de prêmios, prefira o painel, que apresenta os campos e pede confirmação.

## 6. Minijogos, voz e Arena

1. `zero.gincana minijogo criar`: staff escolhe o jogo e configura regras na aba Preparação. Rodadas e Resultados têm áreas próprias.
2. `zero.gincana minijogo listar`: participantes abrem o jogo e se inscrevem quando permitido. Use as alternativas ou o formulário indicado. Cartelas, respostas e tabuleiros privados continuam privados.
3. Staff usa `abrir`, `encerrar`, `resultado` ou `cancelar` nessa família para abrir os controles correspondentes. Confira e confirme os bônus: placar do minijogo e pontos da gincana são separados.
4. `zero.gincana presenca status` consulta presença; staff usa `diagnostico`, `configurar`, `criar` e `validar <equipe>` conforme a atividade. Voz registra presença, sem gravação de áudio.
5. `zero.gincana arena listar` consulta desafios. Staff usa `criar`, `abrir`, `encerrar`, `resultado` e `cancelar`; o resultado depende da arbitragem e confirmação.

## 7. Liderança e participação

`zero.gincana meu` abre o painel próprio; `zero.gincana lideranca` consulta a liderança. O dono habilita capacidades em Configuração → Liderança → Salvar alterações. Com capacidade, use `zero.gincana lider entregar`, `representantes`, `solicitar-substituicao` ou `avisar` para abrir a ação privada. Staff consulta solicitações com `zero.gincana solicitacoes`. Capacidades são restritas à própria equipe; não concedem administração global.

Para sair, use **Sair da equipe** ou `zero.gincana sair` e confirme a mensagem visível. A consulta ao painel não remove o integrante.

## 8. Avisos e automação

`zero.gincana anuncios` abre a escrita, prévia e publicação de avisos. Os aliases `automacao` e `agendamentos` abrem essa área. Configure o canal de anúncios e salve antes. Para agendar, o dono habilita a automação nas configurações; a staff confirma cada plano. Marcar a ativação não importa nem executa calendários antigos. Pausa da competição e manutenção têm efeitos diferentes: leia a prévia dos cronômetros antes de confirmar.

## 9. Encerrar e revisar

1. Confira `zero.gincana estatisticas`, `zero.gincana conquistas`, `zero.gincana premios` e `zero.gincana revisao`. Essas consultas exibem somente os dados permitidos para seu perfil.
2. `zero.gincana evento finalizar` encerra a competição conforme as confirmações do fluxo. Consulte `zero.gincana historico`, `zero.gincana evento historico` e `zero.gincana hall` para os resultados.
3. `zero.gincana evento arquivar` preserva a edição para consulta. Uma edição encerrada não aceita criar/editar equipes. Prepare uma nova edição para a próxima competição.
4. Se houver falha, use `zero.gincana diagnostico`. Confira também os logs de erros; para placar ausente, `zero.gincana ranking reparar` abre a revisão. Nenhum reparo deve ser interpretado como alteração automática de pontos.

Painéis temporários valem cinco minutos desde a abertura. Após expirar, reabra pelo comando; os controles são desabilitados quando a mensagem continua acessível. Inscrições publicadas, cards de missão, placares e Hall permanecem fixos. Salvar é necessário nos editores de configuração; prévias e confirmações das operações não são aplicadas apenas ao abrir um painel.
