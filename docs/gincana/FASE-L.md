# Fase L — Verificação geral e entrega

Status: **PARCIAL — validação automatizada concluída; homologação Discord não realizada**. Escopo L e correções demonstradas pela revisão. Não há Git/HEAD no projeto; snapshots e patch local substituem o diff de branch. Nenhum push, commit ou bot iniciado.

## Correções verificáveis

1. **Schemas futuros e formato de dados:** verifyData normalizava evento via migrateEvent antes de validar versão, permitindo rebaixar schema futuro silenciosamente no caminho de restauração. Configuração futura também passava. O verificador agora recusa formato raiz inválido e versão de evento/configuração não suportada antes da normalização. Planejamento/recuperação de migração verificam o conjunto; journal incompatível não é aplicado nem apagado. Backup com manifesto futuro é recusado antes do restore. Migração legada continua compatível e idempotente.
2. **Ajuda principal acima do limite:** caracterização mediu 4.881 caracteres. Catálogo principal agora tem páginas de blocos, mantendo os textos, atalhos e navegação legados; todas as páginas testadas abaixo de 4.000 caracteres CV2. Não mudou quem pode executar comandos.
3. **Diagnóstico obsoleto/incompleto:** CLI afirmava voz/scheduler pendentes e perdia o intent extraído por função. Agora usa memberIntents/voiceIntents reais, informa modo offline e Portal não verificado, confere armazenamento, evidências, arquivos K, backups, journals e presença de lock. `--data-dir` suporta fixture; dados inválidos dão exit 1. Leitura somente, sem recuperar journal ou criar backup.
4. **Diagnóstico operacional integrado:** `ky.gincana diagnostico` abre entrada pública sem detalhes, seguida de painel privado dg1 só para staff. Checagens paginadas de intents solicitados, gateway, permissões atuais, hierarquia/cargo zero, capacidade de cargos/canais/categoria/overwrites, canais publicados, outbox, scheduler, manutenção, atualização do placar, backup e consistência. Consulta falha mostra estado degradado, não repara, cria ou atribui nada. Revalida ACL após requisições. Contagem não reserva capacidade e API pode recusar novas operações.
5. **Logs:** logger operacional estruturado registra evento/classificação/código/status e IDs operacionais; omite mensagens de erro, stack, corpos REST e conteúdo privado. Redação adicional remove credenciais conhecidas e padrões de token/Bearer. Aplicado aos caminhos que imprimiam erros brutos (prefixo, interação, chat legado, inicialização e manutenção). Avisos constantes anteriores continuam sem payload privado; não se afirma que todos os logs anteriores viraram JSON.
6. **Mensagem de inicialização:** erro de intents privilegiados explica Message Content e Guild Members/opt-in, sem atribuir toda recusa exclusivamente a Message Content. Não houve login nem mudança no Developer Portal.

## Evidências executadas

Execução inicial das 548 provas A–K passou (check exit 0, test exit 0). Ela foi iniciada antes das correções; mudanças de fonte ocorreram enquanto terminava, por isso não é alegada como baseline congelada. Snapshot antes preserva os bytes originais e a entrega K também comprova 548/548. A execução final usa manifesto capturado antes do check e da suíte, conferido ao final.

Caracterização de schemas: 7 testes, 2 passaram/5 falharam antes da correção. Ajuda: um teste falhou com os 4.881 caracteres. Após correção, 8/8; ampliação 17/22 mostrou problemas no fixture (limpeza antes de imports assíncronos concluírem, mock sem fetch da coleção de canais, assert confundindo palavra comum com conteúdo secreto). Corrigidos somente os novos fixtures; rodada seguinte 19/22 ainda revelou a ordem dos imports, corrigida; depois 22/22. Teste adicional de redação CLI 1/1. Falhas intermediárias ficam preservadas.

Final no código congelado: **npm.cmd test → 571 aprovados, 0 falhas/skips/cancelled (548 anteriores + 23 L), exit 0**. npm.cmd run check, node --check tests/gincana-phase-l.test.js, node --check scripts/gincana-maintenance.js e node --check scripts/gincana-diagnose.js → exit 0. Manifesto SHA capturado antes da execução e conferido ao final: fontes/scripts/testes/package não mudaram durante a verificação. Logs testes-final.txt e exit-final.json.

`node scripts/gincana-verify.js`, `node scripts/gincana-migrate.js` sem --apply e `node scripts/gincana-diagnose.js` foram executados no diretório real apenas em leitura. Verificador: 2 eventos válidos, nenhum erro/aviso; migração: dryRun true, changed false. Diagnóstico offline: 2 backups existentes verificados, nenhum inválido; nenhum criado/restaurado/podado. GuildMembers não solicitado neste processo offline, voz solicitada; isso não lê nem certifica o Portal ou os flags efetivos de um bot já conectado. Não foi carregado .env.

`npm.cmd audit --offline --json` retornou exit 0 e zero alertas **no cache local**. Não atualizou a base e não é garantia de ausência de vulnerabilidades atuais. Nenhuma dependência foi instalada/atualizada; lockfile preservado. Revisão de caminhos de evidências/CSV/arquivos, SSRF, ACL, permissões, outbox e privacidade foi acompanhada pelas suítes B–K. É revisão de engenharia com testes, não pentest nem certificação externa.

## Compatibilidade e limitações abertas

- Prefixo continua ky., sem alias zero. ou slash. Sintaxe de pontos por integrante, bônus fixo, saldo após saída/transferência, números fixos e desempate legado continuam protegidos pelos testes A–K intactos.
- Estrutura sugerida do contrato é adaptada aos módulos existentes. Mímica/Stop continuam arbitragem I, sem análise de áudio. Modelos Myroth são opt-in e não armam tarefas retroativas. Não houve seed/importação real.
- **Configuração em somente leitura para administradores operacionais (adminsVeemConfig) ainda não implementada.** O contrato legado de configuração só por dono continua; a matriz I-01/S5-L157 permanece parcial. Não ampliar autorização silenciosamente na entrega.
- **Ajuda contextual filtrada por perfil ainda parcial:** o catálogo legado inclui sintaxe de staff/dono para consulta, com indicação de ACL, inclusive para membro. Teste original exige esse catálogo; preservado pela precedência do legado. Paginação corrigida, mas não alegar filtro integral. Navegação pública legada de informações não sensíveis também foi preservada; fluxos sensíveis são privados.
- **Retenção/pseudonimização:** K cobre consultas públicas e novos CSVs K, mantém ledger/backups privados. Não é anonimização irreversível nem apagamento de cópias externas; exportador legado de inscrições F conserva acesso administrativo e não recebe retroativamente expurgo completo. Matriz conserva o requisito parcial.
- **Configurações avançadas de provisionamento/estrutura Myroth:** cargo/canal privado de equipe são implementados e testados; padrões avançados de nomes/descritivos, voz de equipe e criação global da categoria/canais públicos sugeridos não são apresentados como provisionamento completo. Canais públicos existentes são configurados pelo dono.
- **Observabilidade:** diagnóstico novo confirma privacidade básica/capacidade e acesso do bot, não substitui sincronizar/diagnóstico C de cada vínculo. Intent solicitado não prova recebimento do gateway/Portal. Estado de lock de outro processo não é declarado vivo/morto sem prova. Administração global do Discord continua vendo canais privados.
- **Operação:** instance lock protege instância local; OneDrive/remoto exige cuidado, KYOTA_DATA_DIR fora de sincronização continua recomendado, sem movimentação automática. Arquivo K mantém edição/ledger no JSON e aumenta uso de disco; sem promessa de rotação/escala ilimitada. Restore regressivo exige reconciliação de efeitos externos antes de habilitar jobs.

## Homologação manual

**NÃO REALIZADA no Discord — todos os cenários abaixo pendentes.** Mocks não comprovam experiência desktop/celular, gateway, intenções do Portal, latência ou execução externa real. Não existe Fase M no contrato; próximo passo é homologação controlada e resolução das pendências listadas, não marcar globalmente 4.0 pronta.

Checklist registrável em HOMOLOGACAO.md, com 14 itens literais do Apêndice A mais cenários K/L. Usar servidor controlado e participantes de teste; salvar evidência de cada cenário sem respostas/credenciais. Não executar restauração ou limpeza em produção durante homologação.

## Referências de limites

Consulta em 15/11/2026 às fontes oficiais: [códigos da API Discord](https://github.com/discord/discord-api-docs/blob/main/developers/topics/opcodes-and-status-codes.mdx) (30005: 250 cargos; 30013: 500 canais; 30060: 1.000 overwrites/canal), [objeto Channel](https://github.com/discord/discord-api-docs/blob/main/developers/resources/channel.mdx) (categoria até 50 filhos). Valores são diagnóstico consultivo, sem prometer reserva nem ignorar resposta real da API. API/typings utilizados continuam os instalados de discord.js 14.28.1.

## Atualização — Complemento de configuração e ajuda

A continuação autorizada implementou adminsVeemConfig e consulta privada da staff sem escrita, além de filtro da ajuda por perfil/capacidades atuais. As duas pendências citadas acima deixam de descrever o código atual nesses escopos. Detalhes, mudanças justificadas em duas expectativas de teste, resultado atual e limitações restantes em COMPLEMENTO-L-CONFIG-AJUDA.md e PROGRESS.md. A entrega L anterior fica como registro histórico; homologação e demais lacunas continuam pendentes.
