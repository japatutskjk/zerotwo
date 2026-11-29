# Reformulação autorizada — uma gincana, cinco equipes, cinco dias

Solicitação do proprietário em 17/11/2026: a gincana é o próprio evento. A interface não deve pedir para criar outro “evento”. A configuração e os painéis de inscrições/publicações precisam ser guiados, com participação por equipe e aprovação da liderança.

Implementação integrada e verificada em código. Regressão final: 763/763 aprovados; sintaxe e verificador exit 0. A limpeza real foi preparada para a próxima inicialização exclusiva; não foi aplicada enquanto a instância antiga gravava. Homologação no Discord permanece pendente.

## Fluxo decidido

1. Abrir a gincana pelo painel ou `zero.gincana abrir <nome>`.
2. Criar cinco equipes em um formulário, ou adicionar pelo atalho `zero.gincana equipe criar <nome>`. Cargo: `Equipe Flex °`; canal de conversa e canal privado de solicitações criados automaticamente.
3. `zero.gincana inscricao publicar` publica o container de inscrições. Se faltar gincana, equipes ou canal, o painel conduz à etapa pendente. A pessoa escolhe uma equipe e confirma seu pedido; não entra automaticamente.
4. O botão **Quero ser líder** permite solicitar uma das cinco vagas, uma por equipe. Somente administradores escolhem os líderes. Pedidos normais são aceitos/recusados por líder, vice ou administrador; as permissões são revalidadas no clique.
5. Pedidos chegam ao canal privado da equipe, com **Aceitar** e **Recusar**. Colegas comuns não recebem acesso ao canal de revisão. Aceitar sincroniza o cargo e o acesso à conversa da equipe.
6. Dias propostos: Quiz, Caça às pistas, Anagrama, Memória e Bingo. Um responsável por dia, configurado pelo dono no painel. Os nomes das equipes e os cinco responsáveis podem ser definidos no Discord; nenhuma identidade será inventada.
7. Painéis de participação oferecem próximos caminhos: minha equipe, pistas, ranking e mini-jogos. Configuração de canais deve mostrar claramente Inscrições, Pistas/missões e Avisos gerais, com seleção e Salvar em uma tela privada.

O motor interno de histórico/edições pode continuar existindo para integridade e compatibilidade. Isso não deve aparecer como uma segunda etapa `zero.gincana evento` no novo fluxo. Os motores antigos de mini-jogos, pontos, missões e auditoria são reutilizados, sem duplicar suas regras.

## Reset autorizado e segurança

O proprietário pediu para zerar os dados salvos de equipes e gincanas. Será criado um backup verificado antes de limpar os dados ativos. Configurações dos servidores serão preservadas. Não foi solicitado apagar cargos ou canais existentes no Discord; esses recursos não serão removidos automaticamente.

**Bloqueio inicial do reset (resolvido na atualização abaixo):** há uma instância ativa renovando `data/.writer.lock` (PID registrado 14352). A sessão não consegue inspecionar esse processo pelo CIM/Get-Process. Foi solicitado ao proprietário parar o bot com Ctrl+C; não será feita escrita concorrente nem remoção da trava viva. A implementação continua em dados de testes isolados enquanto isso.

## Evidências e versões

A base imediatamente anterior (containers minimal, webhook de avisos e botões privados) passou **735 testes**, além de 101 testes focados e 22 testes novos do aviso. Evidências em `Documents/Codex/2026-11-10/c/work/minimal-avisos/`. A tentativa de verificar o GIF no navegador falhou por timeout duas vezes; não foi marcada como teste visual aprovado. Nenhum aviso real foi publicado.

Snapshot do código antes desta reformulação: `Documents/Codex/2026-11-10/c/work/gincana-five/before-src` e `before-tests`. A implementação nova e seus testes ficam em arquivos `gincanaFive*` e `tests/gincana-five.test.js`; a conexão com comandos, painéis, outbox e reset foi verificada pelos testes finais. O guia de uso está em [GUIA-CINCO-EQUIPES.md](GUIA-CINCO-EQUIPES.md).


## Resultado final

- 763 testes aprovados, incluindo 28 novos; zero falhas/skips/cancelados. Log: work/gincana-five/final-regression.txt no workspace; 536730 ms.
- Sintaxe completa, script de reset e verificador real aprovados. Dados reais ainda têm os avisos anteriores de placar/outbox/recursos; não foram sobrescritos.
- SHA de 163 arquivos de fontes/testes/scripts/package conferido antes/depois da regressão, sem drift. Manifesto dos 33 arquivos alterados em src/tests, mais manutenção, package e documentação.
- Reset preparado em data/.five-reset-request.json, uso único. O CLI gravou somente o pedido. config.json permaneceu igual; gincanas.json mudou entre observações com o bot antigo ativo e foi preservado, sem restauração/sobrescrita pelo agente. O heartbeat do bot antigo continuava ativo; a limpeza aguarda parar e reiniciar o bot. O backup/recibo serão emitidos na execução, e não são alegados como já produzidos nos dados reais.
- Prévia HTML ilustrativa de 15 telas e payloads exportados dos testes. Navegação local validada; não é captura nem homologação do Discord.
- Sem login do bot, publicação/DM real, exclusão de recurso Discord, mudança de segredo ou push pelo agente.


## 17/11/2026 — reset aplicado após confirmação da parada

O proprietário confirmou que parou o bot e escolheu definir nomes das equipes e os cinco apresentadores pelo painel do Discord. A trava anterior estava ausente. O pedido preparado foi consumido sob trava exclusiva: **3 gincanas e 5 equipes limpas em 2 guildas**, com backup fixado e verificado.

Verificador real após a limpeza: **0 gincanas, 0 erros, 0 avisos**. Comparação com o backup confirmou preservação integral das configurações, alterando apenas a seleção corrente e a versão do fluxo. Pedido removido, recibo persistido e trava liberada. A limpeza não será repetida na próxima inicialização. Cargos/canais/mensagens do Discord não foram apagados.

Evidência: `evidencias/reformulacao-cinco/reset-applied.json`. Backup: `data/backups/antes-reformulacao-cinco-1794918719704-825bafd6`. Inicie com `npm start`; use `zero.gincana` → Equipes para os nomes e `zero.gincana apresentadores` para os responsáveis. Nenhum login do bot pelo agente.
