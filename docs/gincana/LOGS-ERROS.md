# Logs privados de erros e correção das inscrições

Implementação e testes automatizados concluídos; DM/Discord real ainda não homologados. Pedido: erro técnico em bloco de código, explicação em português abaixo e entrega privada ao dono do bot em todos os comandos.

## Uso

Reiniciar o bot após atualizar os arquivos. O destinatário é exclusivamente OWNER_ID já configurado no ambiente/.env; não usa dono do servidor nem executor como alternativa. O bot precisa conseguir enviar DM a essa conta. Nenhuma credencial foi lida ou alterada nesta rodada e nenhuma DM real foi enviada pelos testes.

A DM contém comando/ação, ID correlacionável, servidor/canal, erro sanitizado em bloco de código e explicação em português embaixo. Conhece 50035 (campos inválidos), 50013 (permissão), 50001 (acesso), 50007 (DM bloqueada), 10062 (interação expirada), 40060 (já respondida), recursos ausentes, rate limit, rede e bloqueios de arquivo. Falha desconhecida recebe orientação genérica, sem inventar diagnóstico.

Cobertura: despachante de todos os comandos de prefixo (inclui comandos futuros registrados), contexto das interações no índice, erros tratados por privateError em todos os painéis, execução de gincana, recusa de consulta da configuração, prompts legados, auditoria/publicação e entregas da outbox/provisionamento. Validações recusadas também são registradas. O usuário continua recebendo feedback apropriado; detalhe técnico não é publicado no canal. Rede para enviar DM não bloqueia a resposta da interação.

Cada ocorrência gera registro JSONL em `data/error-logs/` (ou KYOTA_DATA_DIR/error-logs), com recibo de envio/falha. Arquivos são segmentados por dia e aproximadamente 5 MiB; não há expurgo automático. O mesmo Error atravessando duas fronteiras é registrado uma vez por operação. Erros equivalentes são agrupados na DM por 60 segundos, mas cada ocorrência continua no arquivo local. Fila de DM limitada a 100: excesso fica local com status explícito.

Se DM falhar, não há recursão para tentar relatar a falha da própria DM. O recibo local e o console mostram a falha, inclusive 50007. OWNER_ID ausente ou cliente indisponível também ficam registrados, sem encaminhar a terceiros. Falha de disco não derruba o comando e a DM ainda é tentada. Não se promete DM se o processo estiver morto/offline ou se a API/privacidade do destinatário a impedir.

Proteção: não copia texto completo do comando, argumentos, anexos, corpo REST/requestBody, gabaritos ou auditoria. Redige tokens conhecidos, padrões de token, Authorization/Bearer, chaves/senhas e URLs no erro. SyntaxError omite trecho do JSON privado. Stack mantém só quatro frames, sem a linha de conteúdo da exceção. Logs contêm IDs operacionais e mensagem técnica sanitizada, por isso manter acesso restrito. Não são incluídos automaticamente no backup JSON da gincana; guardar/limpar segundo a política operacional do dono.

## Inscrições / 50035

O log enviado pelo proprietário só continha código/status, sem o campo recusado; portanto não prova sozinho a causa específica daquele envio real. Foi reproduzido um defeito concreto: painel admin com grupos habilitados gerava dois controles `rf1:painel:groups:`. O botão de convites e o botão administrativo de pedidos compartilhavam o custom_id. Correção mantém o controle administrativo e remove o duplicado redundante; participação, convite, pedidos, lista, fila, sorteio, reparação e publicação continuam disponíveis.

Prova anterior em evidencias/correcao-logs-inscricoes/reproducao-antes.json; matriz nova cobre grupos ligados/desligados por perfil/página, ícone, IDs únicos, limites e abertura por interação com envio validado. A API exige custom_id único na mesma mensagem: [documentação oficial Discord](https://github.com/discord/discord-api-docs/blob/main/developers/components/reference.mdx#custom-id). Campos rawError.errors agora são registrados por caminho/código/mensagem, sem valores do payload, para distinguir outras causas de 50035.

## Verificação

15 testes focados passaram: formato/recipiente, redação, limites de mensagem/code fences, DM bloqueada, dedup/repetição, OWNER_ID ausente, SyntaxError, traduções, qualquer comando no prefixo, interação sem aguardar DM, validação, outbox e inscrições com grupos.

**Final: npm.cmd test → 605 aprovados, 0 falhas/skips/cancelled (590 anteriores + 15 novos), exit 0.** npm.cmd run check e node --check tests/error-reporting.test.js → exit 0. Fontes/scripts/testes/package congelados e conferidos por SHA antes/depois. Logs em evidencias/correcao-logs-inscricoes/testes-final.txt e exit-final.json.

Dados reais verificados apenas com verify e migrate sem --apply, com hashes antes/depois. Sem login/startup, DM real, alteração de dados/segredos/backups, dependência/intent/slash novo ou push. Homologar no Discord após reiniciar; não alegar envio real observado a partir de mocks.


## Canal de erros por servidor — 16/11/2026

Além da DM ao OWNER_ID, o dono pode salvar um canal privado em `zero.config gincana` → Publicações e logs → Logs de erros → Salvar alterações. `errorChannelId` é opcional e isolado por guilda. `auditChannelId` continua responsável pelas operações do sistema. O assistente cria ambos com finalidades separadas. A cada entrega, valida servidor, tipo, permissões e privacidade; se falhar, grava recibo local e preserva a tentativa de DM. Repetições equivalentes são agrupadas por canal/servidor durante um minuto, preservando os registros locais. Não publica argumentos do comando, tokens ou conteúdo de evidências. A configuração de erros nova não importa nem redistribui logs antigos.
