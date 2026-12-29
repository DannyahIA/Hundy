# Ligar as contas
1. Crie o projeto em supabase.com (2FA na sua conta) e rode `schema.sql`, depois `002_clips.sql`, `003_public_feed.sql`, `004_kudos.sql`, `005_profile_favorites.sql`, `006_screenshots.sql`, `007_identity_privacy.sql`, `008_soft_delete.sql`, `009_search_no_wildcards.sql`, `010_block_report.sql`, `011_sync.sql`, `012_discord_bot_media.sql`, `013_game_page.sql`, `014_audit_fixes.sql`, `015_top_ten_favorites.sql`, `016_favorite_position.sql`, `017_unified_game_identity.sql` e `018_shared_hours.sql`, no SQL Editor.
2. No Discord Developer Portal crie um app; cole Client ID e Secret em Auth > Providers > Discord (o secret fica só lá).
3. Auth > URL Configuration > Redirect URLs: `http://127.0.0.1:43821`
4. Preencha `src/supabase-config.js` com a Project URL e a publishable key.
5. Antes de anunciar: rode o Security Advisor, teste com duas contas e decida sobre o plano (o grátis pausa projetos parados).

Feed: Community mostra só entradas marcadas públicas por quem postou; Friends mostra só amigos aceitos (e as suas). Compartilhar nasce como friends; público é escolha explícita por entrada. Audiência padrão (Community/Friends/Offline) é perguntada uma vez após o primeiro save logado e editável nas Settings; ela governa o auto-post, o share manual por entrada sempre pode sobrescrever — inclusive com padrão Offline.

Kudos: um toque por entrada alheia visível (pública ou de amigo), sem comentários; sem a migração 004 o botão simplesmente não aparece.

Perfil: clicar num usuário no feed abre o perfil dele (Top 10 + entradas visíveis + kudos recebidos). Top 10 sincroniza via `profile_favorites` (005; capacidade 10 pede a 015 — sem ela, sincronizam os 4 primeiros e o resto fica local). Cinco slots aparecem até o sexto pin, depois expande pra dez; cada card mostra sua posição (#1–#10) e o dono reorganiza arrastando ou pelos botões de mover — a ordem pública vive em `profile_favorites.position` e a privada em `diary_entries.favorite_position` (016; sem ela, a ordem persiste local e pública, só não segue a conta no sync privado). sem a migração, o perfil local funciona e o alheio mostra as entradas com um aviso honesto. Sem a 002, share vai sem clipe; sem a 003, share público cai pra friends — o app avisa qual arquivo rodar em vez de falhar seco.

Print/screenshot: com a 006, o print sobe pro bucket privado `screenshots` (URL assinada, mesma visibilidade do clipe, spoiler borra). Sem a 006, o share vai sem o print e o app avisa que ele ficou local nomeando o arquivo.

Clipe da comunidade: no máximo os **primeiros 30 segundos**, 720p, comprimido pra ~4 MB (teto de bitrate 1000k vídeo + 64k áudio, só áudio do jogo), sempre preparado pelo app — o arquivo local completo nunca sobe. O bucket `clips` da 002 tem `file_size_limit` de 6 MiB, folgado acima do arquivo preparado; se você criou o bucket na mão com outro limite, alinhe rodando: `update storage.buckets set file_size_limit = 6291456 where id = 'clips';` Print sobe como imagem no mesmo share (bucket `screenshots`, 10 MiB); entrada com clipe e print sobe os dois.

Identidade/privacidade (007): `display_name`/`avatar_url` em profiles (só escopo `identify` do Discord — confira no dashboard Auth > Providers > Discord que nenhum escopo extra, como email, está configurado), busca por username, pedido de amizade por id e `delete_my_account` (o app apaga os objetos de storage antes; a função apaga o usuário e cascateia o resto). Sem a 007, avatar/busca/exclusão degradam com aviso nomeando o arquivo.

Clipe anexado sem ffmpeg: mp4 até 5 MiB sobe inteiro como o usuário escolheu (a UI avisa que foi sem o corte de 30s); clipe capturado nunca sobe cru, porque carrega faixas de Discord/microfone.

Soft delete (008): apagar um post compartilhado tira ele do feed na hora e guarda por 7 dias em Profile → Recently deleted (restaurar ou apagar pra sempre); o diário local nunca é afetado, e recompartilhar restaura a mesma linha sem duplicar. A 008 também fecha as policies de storage (amigo só lê mídia através de entrada viva, não mais a pasta inteira) e esconde do Top 10 jogo cuja entrada compartilhada está na lixeira. Sem a 008, soft delete/restore já funcionam e o app expurga a lixeira vencida do próprio usuário ao abrir/compartilhar; o que espera a 008 é o fechamento das policies e o expurgo no servidor com o app fechado.

Expurgo definitivo após 7 dias: arquivo de storage só sai pela Storage API (apagar linha de `storage.objects` no SQL deixa o arquivo órfão), então o job é uma Edge Function agendada, não um delete em SQL:

1. `supabase functions deploy purge-deleted-entries --no-verify-jwt`
2. `supabase secrets set PURGE_CRON_SECRET=<string longa e aleatória>` (a função exige esse segredo no header `x-cron-secret`; `SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY` o Supabase injeta).
3. Agende com pg_cron + pg_net (Database → Extensions: habilite `pg_cron` e `pg_net`; guarde a URL da função e o segredo no Vault como `purge_function_url` e `purge_cron_secret`):

```sql
select cron.schedule(
  'purge-deleted-entries', '17 4 * * *',
  $$ select net.http_post(
       url := (select decrypted_secret from vault.decrypted_secrets where name = 'purge_function_url'),
       headers := jsonb_build_object(
         'Content-Type', 'application/json',
         'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'purge_cron_secret')),
       body := '{}'::jsonb) $$);
```

Sem pg_cron no plano: qualquer agendador externo que faça POST na URL da função com o header serve; sem agendador nenhum, o expurgo oportunista do app cobre quem abre o Hundy, e posts de quem nunca volta ficam na lixeira até o job existir — por isso o agendamento faz parte do lançamento, não é opcional.

Sync entre dispositivos (011): diário (metadados, sem arquivos nem caminhos de clipe/print) e shelf sincronizam pras tabelas privadas `diary_entries`/`shelf_items`, RLS só do dono — sincronizar não publica nada; compartilhar continua sendo ação explícita nas tabelas de comunidade. Merge last-write-wins por `updated_at`, exclusão via tombstone. Sem a 011, o app avisa uma vez nomeando o arquivo e cada dispositivo fica com seu diário/shelf local. Settings não sincronizam (pasta de clips, captura e atalho são fatos da máquina).


Página do jogo (013): `igdb_id` vira a identidade estável do catálogo (entries/sync/favoritos), posts compartilhados ganham `cover_url` com allowlist de host, e a RPC `game_stats` calcula média/distribuição/contagens só de posts públicos (média nula até 3 notas, última nota por pessoa, pares bloqueados fora). Want/playing públicos vêm só da tabela `game_wants`, escrita pelo botão explícito na página do jogo — a shelf privada (`shelf_items`) nunca é lida por agregado. Sem a 013, share/sync retiram igdb_id/cover_url e seguem; a página do jogo nomeia o arquivo.

Correções de auditoria (014): tombstone de sync perde o conteúdo ao deletar (trigger + limpeza dos existentes; casca vazia expurgada em 90 dias pela purge), trigger recusa `updated_at` mais antigo que o gravado, perfil do alvo só é legível após aceitar amizade, e a cota diária de pedidos conta um ledger append-only (apagar o pedido não zera). Depois de rodar a 014, redeploy das Edge Functions `discord-interactions` (--no-verify-jwt), `discord-notify` e `purge-deleted-entries` (unlink apaga a linha, link pede confirmação nomeando a conta, embed escapa markdown).

Proxy do catálogo IGDB (`igdb-search`): logado, a busca do catálogo roda pelo servidor e ninguém precisa de chave Twitch própria; a credencial da Twitch do Hundy vive só como segredo da função. Setup uma vez: criar o app de desenvolvedor da Twitch do Hundy, `supabase secrets set TWITCH_CLIENT_ID=... TWITCH_CLIENT_SECRET=...`, `supabase functions deploy igdb-search` (JWT verification ligada). Sem os segredos, a função responde 501 `proxy_unconfigured`; sem deploy, o gateway responde 404 — o app trata os dois igual e cai pra chave própria do usuário quando existir, ou avisa honestamente. Detalhes e desenho em docs/CATALOG.md.

Identidade unificada (017): `steam_appid` (preferido) e `igdb_id` convivem em entries/sync/favoritos, com backfill do `appid` legado e trigger espelhando as duas grafias; `game_stats_v2(steam, igdb)` agrega a página do jogo pelos dois ids sem contar a mesma pessoa duas vezes, e `game_wants` aceita marca pública só com Steam, só com IGDB ou com os dois. Sem a 017, o app retira `steam_appid` nas escritas, a página com IGDB usa o agregado da 013 e a página só-Steam lista reviews pelo `appid` nomeando a 017 pra média. Nada é apagado: registros existentes só ganham a coluna nova preenchida.

Horas/data compartilhadas (018): `entries.hours_played` (numeric(6,1), > 0 e ≤ 10000) e `entries.finished_at` (texto `YYYY-MM-DD`, mesmo formato do diário/sync) passam a viajar no share, sob a mesma visibilidade/RLS do post — é o que alimenta as horas do perfil público, do feed e do finished-by da página do jogo (antes zerava, porque a cópia compartilhada não carregava os campos). Não há backfill em SQL a partir do `diary_entries` privado: o cliente, uma vez por sessão, preenche só os nulos de linhas já compartilhadas a partir do diário local, sem mudar a audiência e sem republicar entrada privada; esse preenchimento não sobe o post no feed (o trigger de `updated_at` ignora update que só mexe nesses dois campos). Sem a 018, o share retira os dois campos, nomeia o arquivo na nota e segue funcionando; o backfill só avisa no console.
