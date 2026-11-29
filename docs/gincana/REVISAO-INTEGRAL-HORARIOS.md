# Revisão integral — horários nativos e robustez

Rodada adicional autorizada em 16/11/2026. Pedido: revisar módulos/comandos e retirar a entrada confusa de horários por fuso. Não é uma fase nova nem autorização para modificar segredos, iniciar bot, apagar dados ou publicar código.

## Escopo verificado

Inventário inicial: 112 arquivos JavaScript em src, 5.365 linhas. Com o helper novo: 113 arquivos. Leitura estrutural dos módulos, referências de importação, exports, quatro comandos registrados (ajuda/config/gincana/ping) e varredura de execução dinâmica. Foram conferidas 622 referências relativas no primeiro levantamento, sem caminho ausente. Isso é evidência estrutural; as referências de testes no JSON podem ser diretas ou por nome e não são uma alegação de teste unitário individual de toda função.

Revisão funcional por família:

| Área | Conferência e resultado |
|---|---|
| Inicialização e armazenamento | Lock de escritor, liberação, JSON atômico, migração/restore e recuperação. Corrigido listener de saída que permanecia registrado após liberar a trava. |
| Prefixo e comandos | Registro recursivo, nomes duplicados, prefixo único zero., bloqueio de bots/webhooks/DM e orientação de uso. Quatro comandos preservados; não há slash novo. |
| Configuração e ACL | Donos escrevem; staff consulta conforme política; Administrator não é bypass. Retirada a seleção de fuso, inclusive callbacks e rascunhos antigos. |
| Equipes e recursos | Por guilda, provisionamento recuperável, ACL privada, autorização atual e confirmação. Mantidos os motores e a substituição privada confirmada da rodada anterior. |
| Pontos e ranking | Saldos/ledger, bônus separado, filtros e estornos preservados. Datas visíveis passam ao formato Discord; filtro diário aceita DD/MM/AAAA. |
| Inscrições | Corrigido preenchimento do formulário: limite, regras e horários são valores reais. Alterar só o limite preserva o período. Formulário anterior a outra edição é recusado. |
| Missões e entregas | Restrições de edição, janela, evidências e revisão preservadas. Formulários de missão/evento não sobrescrevem edições posteriores. Edição legada filtra campos de identidade/estado/prêmios/motor e audita o ator no painel privado. |
| Doze minijogos | Pontuação e elegibilidade mantidas. Rodadas mostram apenas controles compatíveis: sorteio para bingo, próxima rodada para quiz/VF e pistas para palavra/Quem sou eu/código. Ações indisponíveis ficam desativadas. |
| Voz e Arena | Conexão observada/arbitragem humana e prova externa preservadas. Intervalos de revisão recebem horários Discord absolutos; não inferem duração humana por texto relativo. |
| Agendamentos | Entrada por intervalo ou horário Discord, prévia e confirmação. O intervalo é resolvido uma vez, não se desloca ao confirmar. A escolha de acompanhar pausa usa botão. |
| Avisos | Prazos usam timestamps Discord. Modelos possuem nomes legíveis; menu, Save e verificador rejeitam chaves herdadas como constructor. |
| Reconhecimento/privacidade/histórico | Consultas, snapshots, máscara de ex-participantes, CSV e prêmios preservados. Datas de consultas normalizadas, sem alterar provas ou saldos. |
| Logs e diagnóstico | Contexto por comando/interação e DM do dono preservados; mensagens técnicas não são colocadas no lugar dos campos de horário. Diagnóstico offline não prova permissões externas. |

Inventário e achados estruturais: evidencias/revisao-integral-horarios/inventario-src.json e auditoria-modulos.json. Alterações reais e hashes constam em comparacao-fontes.json/manifesto-final.json. Módulos sem necessidade de correção não foram reescritos apenas para produzir diff.

## Como informar horários agora

- `30m`, `2h`, `1h 30m`, `1d 2h` ou `daqui a 10 minutos` em agendamentos.
- Horário nativo do Discord: `<t:1794855600:F>`; todos os nove estilos documentados são aceitos. O valor é em segundos, não milissegundos.
- O bot mostra a data como timestamp Discord, que o cliente adapta a quem está lendo. Não pede IANA, UTC, offset nem YYYY-MM-DD HH:mm.
- Inscrições e missões continuam permitindo abertura/fechamento opcionais; campo vazio remove o agendamento explicitamente. Campos existentes são preenchidos, preservando inclusive milissegundos quando não alterados.
- A configuração comum não oferece fuso; um botão antigo ou um formulário/rascunho antigo dessa opção é rejeitado, sem salvar.
- A contagem pode acompanhar a pausa do evento ou manter o horário marcado. A escolha fica em botão no painel da missão, sem digitar calendar/remaining.
- O filtro diário do ranking aceita DD/MM/AAAA, com validação de calendário. YYYY-MM-DD permanece aceito por compatibilidade.

Intervalos são limitados a um ano e precisam ser positivos. Abertura/fechamento iguais ou invertidos não são aceitos. A confirmação revalida o prazo; horário que venceu enquanto o usuário revisava não é deslocado silenciosamente. Revisão de prova de presença exige instante absoluto, sem intervalos relativos.

Os dados continuam armazenados como instantes UTC. Datas ISO explícitas anteriores e o resolvedor de calendários locais antigos permanecem internamente para ler dados/jobs/backups existentes. O campo timeZone de dados antigos não foi apagado nem os ledgers reescritos; ele deixa de ser uma opção editável dos comandos. Novos fluxos nativos/relativos não criam dependência de calendário local (localOpens/localCloses nulos). Isso substitui, por pedido do proprietário, a exigência anterior de configuração pública de fuso; não se declara que o histórico foi convertido ou apagado.

## Correções de integridade

1. Inscrições: placeholders antigos não eram valores; editar limite podia limpar horários. Agora são valores reais e o formulário captura a versão da configuração para recusar edição concorrente.
2. Evento/missão legados: formulário captura os campos editados e recusa sobrescrever uma revisão posterior. As mudanças de evento não restauram placar/membros antigos.
3. Edição de missão: somente título, descrição, pontos, regras, limite e janela podem ser aplicados. ID, número, estado, motor e prêmios não são copiados de objetos de entrada.
4. Agendamento: dois intervalos iguais usam a mesma referência de tempo e não viram uma janela de poucos milissegundos por duas chamadas de relógio.
5. Modelos: Object.hasOwn fecha a lista de tipos permitidos no menu, validação de Save e verificação dos JSONs.
6. Trava de instância: liberação remove timer e listener de saída, sem desligar recursos de outra instância e sem alterar o teste de PID/nonce.

## Verificação

26 casos novos cobrem formatos/estilos, intervalos inválidos, referência única, precisão, filtro diário, remoção da opção antiga, callbacks/Save obsoletos, modelos inválidos, conservação e concorrência de inscrições, confirmação de horários, edição concorrente de evento/missão, campos reservados, doze minijogos, registro dos quatro comandos, integridade e liberação da trava.

Integração preliminar: 176/176 aprovados (suíte da gincana, F, H e os primeiros 25 casos novos). Foco final: 26/26 aprovados. Duas expectativas da antiga UI de fuso na suíte H foram adaptadas ao pedido atual; os testes de leitura dos calendários locais históricos continuam. Helpers, scripts e lockfile não alterados. Nova suíte adicionada ao script npm test.

**Regressão final: 697/697 aprovados, zero falhas/cancelamentos/skips, exit 0.** Todos os 18 arquivos do npm test executados com node --test --test-concurrency=4; 671 anteriores + 26 novos. npm.cmd run check e sintaxe da suíte nova: exit 0. Fontes/testes/scripts/package conferidos por SHA antes/depois, sem mudança durante a execução. Verificador real: duas edições válidas, zero erros e 3 avisos offline. Migração somente dry-run: changed false. Hashes dos dados reais iguais desde o início. Evidências em evidencias/revisao-integral-horarios/.

Limites: sem login/reinício de bot, chamadas reais à API Discord ou homologação desktop/celular pelas ferramentas. Nenhum segredo lido/editado ou push. Pendência operacional: reiniciar o bot e reabrir painéis para usar os novos campos. Validar uma inscrição e um agendamento de teste no servidor; conferir cargos/canais e Portal no runtime. Não se promete ausência absoluta de bugs a partir de testes offline.

Referência: [Discord — Message Formatting / Timestamp Styles](https://github.com/discord/discord-api-docs/blob/main/developers/reference.mdx#message-formatting). Documentação oficial conferida em 16/11/2026; nove estilos, valores em segundos e exibição no horário/idioma do leitor.
