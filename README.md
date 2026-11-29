# Zero Two · Gincana

Bot em JavaScript ESM, Node.js 22+ e discord.js 14.28.1. **Prefixo: `zero.`**. Não há comandos slash.

## Hospedagem com Supabase e Railway

Siga o [guia de implantação](docs/HOSPEDAGEM-SUPABASE-RAILWAY.md). O Supabase começa vazio; os dados locais não são importados automaticamente.

## Iniciar

Encerre a instância anterior com Ctrl+C antes de iniciar a nova versão. No terminal do VS Code, dentro desta pasta:

```powershell
npm.cmd install
npm.cmd start
```

O token e `OWNER_ID` ficam no `.env` (veja `.env.example`). Não publique esse arquivo. Habilite **Message Content Intent** no Discord Developer Portal. O bot precisa ver o canal, enviar mensagens e ler histórico. Para anúncios/logs, precisa de Embed Links; Gerenciar mensagens é opcional para apagar entradas solicitadas no chat.

## Começar

1. `zero.config gincana`: ativação, administradores, canais permitidos, publicações e auditoria. Apenas donos do bot/servidor podem configurar.
2. `zero.gincana`: painel adaptado a administrador, líder ou membro.
3. `zero.gincana evento criar "Guerra de Clãs"`: cria um evento em preparação.
4. `zero.gincana criar Equipe Azul`: cria equipe com número fixo.
5. `zero.gincana equipe 1 adicionar @pessoa`: adiciona integrante.
6. `zero.gincana evento iniciar`: solicita confirmação para iniciar.
7. `zero.gincana pontos add 1 10`: solicita confirmação de +10 por integrante.
8. `zero.gincana pontos bonus 1 10`: solicita confirmação de +10 fixo para a equipe.
9. `zero.gincana ranking`: prévia pública com abertura de ranking completo privado.
10. `zero.ajuda`: catálogo independente da ativação e whitelist da gincana.

Líderes não têm poderes administrativos extras. Membros e líderes obedecem os canais autorizados, incluindo autorização herdada pelo pai de threads/posts. Administradores configurados têm exceção para operar a gincana, sem acesso adicional à configuração.

O total da equipe soma pontos dos integrantes atuais + bônus próprio. Saldo individual acompanha a pessoa ao trocar/sair de equipe. Pontuação e prêmios são bloqueados em preparação/pausa. Finalizado/arquivado é somente leitura; reabrir exige confirmação de um dono.

## Missões e eventos

```text
zero.gincana missao criar "Caça ao tesouro" 10
zero.gincana missao abrir 1
zero.gincana missao premiar 1 Equipe Azul
zero.gincana missao corrigir 1 Equipe Azul 15
zero.gincana missao encerrar 1
zero.gincana evento pausar
zero.gincana evento retomar
zero.gincana evento finalizar
zero.gincana evento historico
zero.gincana pontos historico
zero.gincana pontos estornar ID_DO_LANCAMENTO
```

A descrição completa dos comandos, regras, arquivos, migração e roteiro de inspeção está em **`docs/Gincana-2.0-Entrega.md`**. Documentação anterior deve ser considerada histórica.

## Persistência e desenvolvimento

Preserve `data/` e `backups/`. O próximo início executa migração idempotente com backup, mantendo IDs, equipes, líderes e saldos. Há bloqueio para uma instância por pasta; múltiplas instâncias exigem banco transacional.

- `npm.cmd run check`: verifica a sintaxe de todos os JS de src.
- `npm.cmd test`: testes isolados, sem conectar ao Discord ou alterar os dados reais.
- `npm.cmd run dev`: reinicia ao alterar código.
- Comandos: `src/commands/<categoria>/<nome>.js`.
- Módulo da competição: `src/modules/gincana/`.
- Configurações: `data/config.json`.
- Eventos, saldos, missões e auditoria: `data/gincanas.json`.

Painéis e confirmações precisam ser reabertos após reiniciar. O rodapé dos containers CV2 é textual, sem avatar inferior; o Discord não oferece footer de embed nesse formato.

## Redefinir configurações

No painel inicial de administrador, os donos do bot e do servidor veem **Redefinir configurações**. Após confirmar, a gincana fica desativada e administradores, política de canais, seleção do evento corrente e canais de publicação/logs voltam ao padrão. Eventos, equipes, integrantes, missões, pontos, lançamentos e snapshots são preservados. A alteração fica na auditoria de configuração. Reative em `zero.config gincana`.

## Salvamento explícito das configurações

Nas telas de `zero.config gincana`, seleções de cargo, usuário, canais, publicações/logs e ativação ficam em rascunho. Clique em **Salvar alterações** para aplicar, ou **Descartar** para recuperar o que está salvo. Navegar entre as categorias mantém o rascunho; expirar/reiniciar o bot descarta alterações não salvas.

O salvamento revalida autor, usuários, cargos e novos canais. Se outra sessão modificar os mesmos campos, o bot recusa a sobrescrita e pede para descartar/recarregar. Remover o último canal no modo restrito exige confirmação antes de salvar. Operações de equipes, eventos e pontos continuam sendo gravadas pelo envio do formulário ou confirmação da ação; telas de consulta não possuem botão Salvar sem função.


## Interface Zero Two

Comece por `zero.ajuda` ou, como dono, `zero.config automatica`. Consulte o [tutorial completo](docs/gincana/TUTORIAL-ZERO-TWO.md). O prefixo anterior não executa comandos. Painéis temporários duram cinco minutos; publicações fixas permanecem. Os emojis personalizados precisam estar acessíveis ao bot no Discord.
