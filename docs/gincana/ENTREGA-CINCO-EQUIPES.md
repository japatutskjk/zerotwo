# Zero Two — entrega da reformulação

## Resultado

A gincana é o próprio evento. O fluxo novo abre uma gincana, prepara cinco equipes, publica inscrições por escolha e encaminha cada pedido à liderança/administração da equipe. Não há segunda etapa de criação de evento na interface nova.

Os cinco dias usam Quiz, Caça às pistas, Anagrama, Memória e Bingo, com comandos próprios e cinco apresentadores configurados pelo dono. Canais públicos, avisos e a preparação ficam em telas privadas com seleção, prévia/confirmação e Salvar quando há configuração pendente. Os motores anteriores foram reutilizados e continuam cobertos pela regressão.

## Verificação concluída

- `npm test`: **763/763 aprovados**, 0 falhas, 0 cancelamentos, 0 skips; exit 0; 536730 ms. Inclui **28 testes novos** da reformulação e os 735 anteriores.
- `npm run check`: sintaxe de todos os arquivos em src aprovada; exit 0. Script de reset também validado com `node --check`.
- Verificador dos dados reais: aprovado. Os avisos anteriores de placar, outbox e recursos não conferidos offline continuam presentes enquanto o bot antigo usa esses dados.
- Inicialização em dois processos isolados: primeiro boot consumiu o reset, fez backup/recibo e preservou a configuração; segundo boot não repetiu a limpeza. Nenhum login Discord nesses processos.
- SHA-256 de 163 arquivos de fontes/testes/scripts/package conferido antes/depois da regressão, sem mudança do código durante a validação.
- Prévia HTML de 15 telas exportadas dos payloads; navegação local validada. É uma ilustração, não captura nem homologação do aplicativo Discord.

## Reset real

**Aplicado após o proprietário confirmar a parada do bot.** O pedido foi consumido, o backup/recibo foram verificados e a limpeza não será repetida. O texto abaixo registra a preparação anterior.

**Estado anterior: preparado.** O pedido de uso único está em `data/.five-reset-request.json`. A instância antiga continuava renovando `data/.writer.lock`; não foi removida a trava nem foi feita limpeza concorrente.

Ao parar essa instância e iniciar o bot novamente, a inicialização adquire a trava exclusiva e aplica o reset antes do login: backup fixado/verificado, journal, limpeza das gincanas/equipes ativas, preservação das configurações por guilda e recibo em `data/.five-reset-receipt.json`.

O comando usado pelo agente foi somente `--queue`. `config.json` permaneceu igual entre as observações; `gincanas.json` mudou com o escritor antigo ativo e foi preservado, sem restauração/sobrescrita pelo agente. A escrita da preparação foi restrita ao arquivo de pedido. Cargos, canais, mensagens e webhooks existentes no Discord não foram apagados.

## Arquivos

O manifesto `evidencias/reformulacao-cinco/changed-files.json` lista os 33 arquivos alterados em src/tests e seus hashes. Os principais são:

- `gincanaFiveService/State/Integrity`: gincana única, equipes, inscrições e regras.
- `gincanaFiveView/Panels/Help`: painéis, comandos, confirmação e ajuda.
- `gincanaFiveDelivery`: publicação persistida, canal privado, avaliação e reparo.
- `gincanaFiveReset`, `startup`, `instanceLock`: reset de uso único e proteção contra outro escritor.
- `guildConfig`, `access`, `provisioningService`, `auditService`, `gamePanels`, `eventService`: integração com os motores existentes.
- `tests/gincana-five.test.js`: 28 testes novos; fixtures históricas explicitam versão 0.
- `scripts/gincana-reset-five.js`, `scripts/gincana-maintenance.js` e `package.json`: manutenção, recuperação e inclusão da suíte nova.

Código, documentação, manifests e logs finais foram preservados em `evidencias/reformulacao-cinco`. O workspace também mantém os snapshots anteriores em `Documents/Codex/2026-11-10/c/work/gincana-five`.

## Próximo uso

Pare o bot com Ctrl+C e execute `npm start` na pasta do projeto. O reset autorizado já foi aplicado; a próxima inicialização não repetirá a limpeza. Depois siga [GUIA-CINCO-EQUIPES.md](GUIA-CINCO-EQUIPES.md), começando por `zero.config automatica` e `zero.gincana abrir <nome>`.

A homologação com contas e permissões reais no aplicativo/navegador Discord permanece pendente. Não houve login do bot, mensagem/DM real, alteração de segredo ou push pelo agente.


## 17/11/2026 — reset aplicado após confirmação da parada

O proprietário confirmou que parou o bot e escolheu definir nomes das equipes e os cinco apresentadores pelo painel do Discord. A trava anterior estava ausente. O pedido preparado foi consumido sob trava exclusiva: **3 gincanas e 5 equipes limpas em 2 guildas**, com backup fixado e verificado.

Verificador real após a limpeza: **0 gincanas, 0 erros, 0 avisos**. Comparação com o backup confirmou preservação integral das configurações, alterando apenas a seleção corrente e a versão do fluxo. Pedido removido, recibo persistido e trava liberada. A limpeza não será repetida na próxima inicialização. Cargos/canais/mensagens do Discord não foram apagados.

Evidência: `evidencias/reformulacao-cinco/reset-applied.json`. Backup: `data/backups/antes-reformulacao-cinco-1794918719704-825bafd6`. Inicie com `npm start`; use `zero.gincana` → Equipes para os nomes e `zero.gincana apresentadores` para os responsáveis. Nenhum login do bot pelo agente.
