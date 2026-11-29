# Zero Two — Supabase + Railway

Projeto Supabase autorizado: **lmvjjlotfumqluvwtrol**.

Esta instalação começa vazia. Nada de `data/` é importado ou apagado automaticamente. O comando `zero.arcanjo` foi removido.

## O que está preparado

- `npm start`: usa `.env` se existir; Railway recebe variáveis pelo painel.
- `ZERO_TWO_STORAGE=json`: modo local anterior (padrão).
- `ZERO_TWO_STORAGE=supabase`: PostgreSQL e bucket privado passam a ser a fonte persistente. Cada inicialização recupera os dados em um cache temporário novo.
- Estado separado por guilda em JSONB, incluindo configurações, equipes, pontos, ledger, solicitações, tarefas e referências de painéis. Esta versão mantém a estrutura de domínio existente, ainda sem normalizá-la em tabelas de integrantes/equipes.
- Arquivos, chaves de respostas privadas, evidências, logs e backups são enviados ao bucket privado. Arquivos antigos só entram na fila de remoção depois que deixam de ser referenciados no manifesto confirmado. Backups que ainda os referenciam são preservados.
- Publicações e alterações REST no Discord aguardam a gravação no banco. ACKs de interações não ficam esperando a rede do banco. Falha de persistência interrompe o bot, sem continuar apenas no cache.
- Uma conexão PostgreSQL exclusiva por instância. É obrigatório usar conexão direta ou **Session Pooler**, não Transaction Pooler.

## 1. Preencher as credenciais localmente

No VS Code, abra `.env.supabase` (arquivo ignorado pelo Git). Se estiver usando um clone novo, copie `.env.supabase.example` para `.env.supabase`.

Preencha:

| Variável | Origem / finalidade |
| --- | --- |
| `SUPABASE_URL` | Já preenchida: `https://lmvjjlotfumqluvwtrol.supabase.co` |
| `SUPABASE_SECRET_KEY` | Secret key do NOVO projeto; a chave publishable enviada no chat não serve para o backend privado |
| `SUPABASE_ADMIN_DATABASE_URL` | Em Connect, copie a conexão administrativa; substitua a senha. Prefira Session Pooler/5432 se a rede não tiver IPv6 |
| `ZERO_TWO_DB_PASSWORD` | Crie uma senha nova e forte, de 24+ caracteres, para o usuário restrito do bot |
| `ZERO_TWO_CONFIRM_NEW_PROJECT` | Já preenchida com `lmvjjlotfumqluvwtrol`; protege contra executar o instalador no projeto errado |
| `DISCORD_TOKEN` | Token atual do bot, somente em variáveis privadas |
| `OWNER_ID` | Já preenchido: `552998514154799115` |

A senha em uma URL precisa de percent-encoding quando contém caracteres como `@`, `#`, `/`, `%` ou `:`. A senha em `ZERO_TWO_DB_PASSWORD` é o valor original, não codificado. Não envie essas variáveis pelo chat.

Se houver erro de certificado, baixe a CA em SSL Configuration do Supabase e coloque seu conteúdo codificado em base64 em `SUPABASE_DB_CA_BASE64`. A validação TLS não é desativada pelo código.

## 2. Preparar somente o novo projeto

No terminal da pasta do bot:

```powershell
npm ci
npm run supabase:setup
```

O instalador cria o schema privado `zero_two`, suas tabelas e políticas, o usuário restrito `zero_two_bot` e o bucket privado `zero-two-private`. Não precisa expor o schema na Data API nem criar políticas públicas de Storage. O instalador se recusa a alterar um schema já em uso.

Em seguida, preencha `DATABASE_URL` com a conexão do **usuário do bot**, usando a senha `ZERO_TWO_DB_PASSWORD`:

- Direta: usuário `zero_two_bot`, host `db.lmvjjlotfumqluvwtrol.supabase.co`, porta 5432.
- Session Pooler: mantenha o host que o Supabase forneceu, porta 5432, usuário `zero_two_bot.lmvjjlotfumqluvwtrol`.

Não use o usuário `postgres` para executar o bot.

```powershell
npm run supabase:check
```

Esse comando verifica conexão, privilégios de escrita em transação com rollback, exclusividade e upload/download/remoção de um arquivo temporário privado. Execute com o bot parado; uma instância já ativa recusará a segunda conexão exclusiva.

## 3. Testar sem hospedar ainda

Pare a instância antiga do bot. A trava no Supabase não bloqueia uma cópia antiga usando JSON em outro computador.

```powershell
npm run start:supabase
```

Confira os logs de conexão e teste `zero.ping`, `zero.config automatica` e a criação/publicação em um servidor de teste. O banco começa vazio; os canais e cargos antigos do Discord não são apagados nem adotados por nome. Use o fluxo de configuração para vincular recursos ou criar os novos.

## 4. Railway

1. Crie um projeto/serviço conectado ao repositório GitHub `japatutskjk/zerotwo`.
2. Use a raiz do repositório. O `Dockerfile` prepara Node 24 e instala dependências de produção com `npm ci`.
3. Em Variables, copie apenas as variáveis de execução abaixo.
4. Mantenha **uma réplica** e desative Serverless/App Sleep. Não configure cron.
5. Não precisa criar domínio, porta pública ou healthcheck HTTP: este é um worker conectado ao Gateway do Discord.
6. Faça o deploy e confira `Supabase conectado` seguido de `Bot conectado` nos logs.

Variáveis no Railway:

```dotenv
NODE_ENV=production
ZERO_TWO_STORAGE=supabase
ZERO_TWO_INSTANCE=zero-two
SUPABASE_URL=https://lmvjjlotfumqluvwtrol.supabase.co
SUPABASE_STORAGE_BUCKET=zero-two-private
SUPABASE_SECRET_KEY=<secret key privada>
DATABASE_URL=<conexao Session Pooler do usuario zero_two_bot>
OWNER_ID=552998514154799115
DISCORD_TOKEN=<token atual>
KYOTA_GUILD_MEMBERS_INTENT=false
KYOTA_VOICE_ENABLED=true
```

Inclua `SUPABASE_DB_CA_BASE64` se necessário. **Não copie** a conexão administrativa nem `ZERO_TWO_DB_PASSWORD` separadamente para o Railway; a senha de execução já está em `DATABASE_URL`.

Neste modo, o volume Railway não é necessário para os dados persistidos: PostgreSQL e Storage guardam o estado. O cache do container é descartável. Se usar `ZERO_TWO_STORAGE=json`, será obrigatório um volume e a configuração anterior correspondente; isso é outro modo de execução.

Mantenha Message Content Intent ativado no Developer Portal. Guild Members Intent só deve ser ativado na variável depois de habilitado/autorizado no portal. A hierarquia de cargos e as permissões de canais/webhooks continuam necessárias.

## 5. Atualizações e recuperação

- Faça backup do projeto Supabase e monitore consumo de banco/Storage e logs Railway.
- Não edite os registros JSONB diretamente enquanto o bot estiver rodando. As alterações devem passar pelos comandos do bot.
- Não aumente réplicas ou use Transaction Pooler: a conexão exclusiva protege os dados de dois escritores.
- Depois de falha de rede/commit, reinicie. O bot relê a versão confirmada; a outbox retoma ações incertas conforme as regras existentes.
- Uma queda pode deixar um upload sem referência, caso ocorra antes do commit do manifesto. Ele é privado; a limpeza dessa situação excepcional deve ser feita com o bot parado após inventário do bucket. Não apagar hashes por nome sem conferir referências e backups.
- Esta adaptação ainda trabalha com snapshots JSONB. É adequada à transição do bot atual; não é uma alegação de escala ilimitada ou migração relacional concluída.

## Validação e situação atual

Testes locais cobrem PostgreSQL embarcado (PGlite), RLS/privilégios, rollback, revisão concorrente, arquivos, falhas e a barreira antes do Discord. Docker Desktop não estava em execução durante a preparação; a imagem precisa ser construída pelo Railway ou testada com Docker ativo.

A conexão MCP deste chat retornou `Unknown tool` ao consultar o projeto. Nenhum SQL remoto foi executado por essa conexão. A ativação só está comprovada depois de `supabase:setup`, `supabase:check` e um teste do bot no novo projeto. Credenciais privadas permanecem fora do Git.

Referências oficiais consultadas em 25/11/2026:

- https://supabase.com/docs/guides/database/connecting-to-postgres
- https://supabase.com/docs/guides/database/postgres/roles
- https://supabase.com/docs/guides/storage/uploads/standard-uploads
- https://docs.railway.com/config-as-code/reference
- https://docs.railway.com/deployments/serverless
