# Política de Privacidade / Privacy Policy — Hundy

> **Aviso honesto / Honest notice:** este texto foi redigido a partir
> do inventário real de dados do app e
> ainda **não passou por revisão jurídica**. Antes de lançamento
> público, o controlador deve revisá-lo, idealmente com advogado.
> This text was drafted from the app's real data inventory and has
> **not had legal review yet**. Before public launch the controller
> should have it reviewed, ideally by a lawyer.
>
> Versão: 2026-12-30.1 (rascunho). Público inicial brasileiro: o
> texto em português é o principal; o inglês é espelho.

## PT-BR

### Quem é o controlador

Hundy é mantido por Daniel Tavares (pessoa física).
Contato do encarregado de dados (DPO): danieltavares.mata@gmail.com.

### O princípio: local primeiro, sincronização ao entrar

Sem login, seu diário, shelf, clipes, prints e configurações ficam
**só no seu PC** e nada sobe.

**Ao entrar com o Discord, a sincronização privada da conta liga
automaticamente** — não é preciso compartilhar nada para isso
acontecer. Enquanto você estiver logado, o app sincroniza na
abertura, ao focar a janela e a cada 5 minutos:

- **Sobe** (e desce, mesclando com o que já está no PC, com a
  alteração mais recente vencendo): os metadados do seu diário
  privado — jogo, IDs do jogo (Steam/IGDB), URL da capa, nota,
  review completa, data em que zerou, replay, favorito, horas
  jogadas, listas, plataforma marcada à mão e link externo de
  mídia que você colou — e os metadados da shelf (jogo, IDs, capa,
  status want/playing/abandoned, plataforma e datas).
- **Não sobe pela sincronização:** arquivos de clipe ou print,
  nem os caminhos locais deles; configurações; e o buffer de
  replay. Uma entrada sincronizada para outro PC simplesmente
  não tem clipe lá — o arquivo fica no PC que o capturou.
- Essa cópia sincronizada é **privada**: fica em tabelas do
  Supabase com acesso só do dono (Row Level Security). Sincronizar
  **não publica** nada: nem amigos, nem a comunidade, nem o bot do
  Discord, nem a página do jogo leem o diário/shelf sincronizados.

Compartilhar é uma ação separada: compartilhar uma entrada (ou o
compartilhamento automático na audiência padrão que você escolheu)
envia uma cópia da entrada — jogo, nota, review resumida, spoiler,
visibilidade, plataforma, capa, link externo, data em que zerou e
horas jogadas (quando registradas) — e, se houver, um
clipe preparado (primeiros 30s, 720p, só áudio do jogo; exceção:
um mp4 anexado de até 5 MiB sobe inteiro se o ffmpeg estiver
ausente, e a interface avisa) e/ou um print. Ligar as estatísticas
anônimas é outra escolha separada, desligada por padrão.

### Aviso: trocar de conta neste PC

O diário e a shelf locais pertencem a esta instalação, não à
conta. Sair da conta apaga só a sessão local — **não apaga o
diário/shelf do PC**. Por isso, ao entrar com uma conta diferente
da que sincronizou por último neste PC, o app avisa antes de
sincronizar: continuar mescla o diário/shelf que estão neste PC
na nova conta (enviando os metadados para ela) e traz os dados
da nova conta para este PC. Não entre com a conta de outra pessoa
num PC com o seu diário, nem com a sua conta no PC de outra
pessoa, se você não quer essa mescla.

### O que tratamos, para quê, com qual base legal (LGPD)

| Tratamento | Dados | Finalidade | Base legal |
|---|---|---|---|
| Conta e comunidade | ID, nome de usuário e avatar do Discord (escopo `identify`, sem e-mail), código de amigo | Login, perfil, amizades | Execução de contrato (art. 7º, V) |
| Sincronização privada da conta | Metadados do diário e da shelf descritos acima (sem arquivos nem caminhos de clipe/print) | Seu diário/shelf acompanharem sua conta entre dispositivos | Execução de contrato (art. 7º, V): é o serviço que o login ativa |
| Entradas compartilhadas | Jogo, nota, review, spoiler, visibilidade, plataforma, capa, link externo, data em que zerou, horas jogadas (quando registradas), clipe preparado (30s) e/ou print que você compartilhou | Feed de amigos/comunidade que você escolheu | Consentimento (art. 7º, I), revogável apagando a entrada/conta |
| Favoritos (Top 10), kudos, amizades, bloqueios e denúncias | Jogo/nota dos favoritos, quem deu kudo, relações de amizade, bloqueios, denúncias enviadas | Perfil inspecionável, interação social e segurança | Execução de contrato / consentimento ao usar o recurso; legítimo interesse (art. 7º, IX) para bloqueios/denúncias |
| Bot do Discord (opcional) | Servidor/canal vinculados (IDs e nomes), código de vínculo de uso único (15 min), e o conteúdo da entrada compartilhada que o bot posta | Anunciar seus compartilhamentos no canal que você vinculou | Consentimento (art. 7º, I), revogável desvinculando o canal ou desligando o anúncio |
| Página do jogo (agregados) | Notas/reviews de posts **públicos** e marcações públicas want/playing que você fez pelo botão da página | Média, distribuição e contagens da comunidade por jogo | Consentimento (art. 7º, I) ao postar publicamente / ao marcar |
| Catálogo IGDB (opcional) | Termos de busca que você digita; logado, a busca passa pelo servidor do Hundy (Supabase) até a IGDB; credenciais próprias opcionais ficam só neste PC | Encontrar qualquer jogo, de qualquer plataforma | Execução do que você pediu ao buscar |
| Estatísticas de uso | Eventos nomeados anônimos (lista completa no fim), UUID aleatório por instalação | Entender quais telas/ações são usadas | Consentimento (art. 7º, I), desligado por padrão, revogável nas Configurações |
| Site oficial (só com aceite no banner de cookies) | Visualizações de página, cliques e rolagem (mapa de calor), replay de sessão mascarado, eventos de download/CTA, IP e dados técnicos do navegador | Entender como o site é usado e onde as pessoas travam antes de baixar | Consentimento (art. 7º, I), nada carrega antes do aceite, revogável em "Configurações de cookies" no rodapé do site |
| Segurança e prevenção de abuso | Registros técnicos dos provedores (ex.: IP nas requisições) | Operar e proteger o serviço | Legítimo interesse (art. 7º, IX), limitado ao necessário |

Não vendemos dados, não fazemos publicidade direcionada, não
coletamos dados sensíveis (art. 5º, II) e não pedimos e-mail.

### Bot do Discord

Vincular é opcional: você gera um código no app e roda o comando
do bot no canal escolhido. A partir daí, **só entradas que você
compartilhou** (manual ou automaticamente na audiência padrão;
nunca entradas offline, nunca o diário privado nem a
sincronização) são postadas pelo bot nos canais vinculados, como
um embed com seu nome de usuário, jogo, nota, trecho da review
(borrado se for spoiler), plataforma, capa e link externo, se
houver. O clipe/print em si não vai pelo bot. Você pode desligar
o anúncio ou desvincular o canal a qualquer momento; isso para
posts futuros, mas **não apaga mensagens que o bot já postou** no
Discord — apagar essas é no próprio Discord/servidor. Apagar a
entrada compartilhada ou a conta também não recolhe a mensagem
já postada.

Separado do bot: se você colar uma URL de webhook do Discord e
clicar em "Send to Discord", o app envia jogo, nota e o clipe
preparado direto para aquele canal.

### Página do jogo: agregados só de posts públicos

A média, a distribuição de notas e as contagens de uma página de
jogo são calculadas **somente a partir de entradas compartilhadas
publicamente** (a mais recente de cada pessoa; a média só aparece
com pelo menos 3 notas; pares bloqueados ficam fora). Posts só
para amigos, o diário privado sincronizado e a shelf privada
**nunca** alimentam esses números. As contagens de want/playing
vêm só da marcação pública explícita feita pelo botão na página
do jogo — não da sua shelf. Notas de amigos podem aparecer
separadas, para amigos, pela visibilidade normal do post.

### Catálogo IGDB/Twitch

Buscar no catálogo é opcional. **Logado**, a busca passa pelo
servidor do Hundy (uma função no Supabase que guarda a credencial
da Twitch só no servidor): o termo digitado e sua sessão vão para
essa função, que repassa o termo à IGDB (serviço da Twitch) e
devolve os resultados; buscas repetidas podem vir de um cache
curto no servidor (10 minutos, só resultados públicos do
catálogo). **Deslogado**, você pode colar **suas próprias
credenciais** gratuitas de desenvolvedor Twitch (Client ID e
Client Secret): elas ficam **só no armazenamento local deste
PC**, são enviadas apenas à Twitch (para obter o token de
acesso) e nunca vão para o Supabase nem para nós; remover as
chaves nas Configurações as apaga deste PC. Nos dois caminhos,
as capas são carregadas do CDN da IGDB e nada do seu
diário/shelf é enviado na busca. Buscas e resultados recentes
ficam em cache local por 7 dias. Se você
escolher um jogo do catálogo, o ID IGDB, a capa e a plataforma
que você marcar passam a fazer parte da entrada/shelf — e aí
seguem as regras de sincronização/compartilhamento acima.
Adicionar jogo manualmente não envia nada.

### Cookies e armazenamento local

O app desktop **não usa cookies de navegador**. Ele usa
armazenamento local do WebView (equivalente a cookies): sessão de
login, URL de webhook do Discord que você colou, suas credenciais
IGDB e o cache de buscas do catálogo, a preferência de anúncio do
bot, o aceite dos termos e a escolha/fila das estatísticas
anônimas. Sair da conta apaga a sessão local (não
o diário); desligar as estatísticas apaga a fila e o identificador
anônimo; remover as chaves IGDB as apaga deste PC.

O **site oficial** guarda só a sua escolha do banner de cookies e
o idioma escolhido, no armazenamento local do navegador. **Nada
do PostHog carrega antes do aceite**: sem aceite, nenhuma
requisição vai para o PostHog. Se você aceitar, o PostHog passa a
usar cookies e armazenamento local próprios para medir
visualizações de página, cliques e rolagem (mapa de calor),
eventos de download e de botões principais, e replay de sessão
com **todo o texto e todos os campos mascarados** por padrão.
Você pode mudar de ideia a qualquer momento em "Configurações de
cookies", no rodapé do site: revogar para a coleta na hora, apaga
os cookies e o armazenamento do PostHog neste navegador e
recarrega a página sem o script. Sinal de Global Privacy Control
ou Do Not Track sem escolha guardada é tratado como recusa, sem
banner; um aceite explícito no rodapé pode mudar isso.

### Com quem compartilhamos (operadores)

- **Supabase** — banco, autenticação, sincronização privada e
  armazenamento de clipes/prints da comunidade. Região do
  projeto: Américas (transferência internacional, fora do Brasil).
- **Discord** — login (OAuth), bot nos canais que você vincular
  e, se você configurar, envio de clipe via webhook pro seu canal.
- **PostHog** — estatísticas do app e, com aceite no banner,
  medição do site oficial (visualizações, cliques/mapa de calor,
  replay mascarado), só com seu consentimento. Região: Estados
  Unidos (AWS us-east-1): transferência internacional.
- **IGDB/Twitch** — só quando você busca no catálogo: recebe os
  termos de busca (logado, via servidor do Hundy; deslogado com
  chaves próprias, direto, com suas credenciais para o token).
  Sem buscar, nada vai para lá.
- **Steam (Valve)** — capas e busca de jogos; recebe os termos que
  você digita na busca e IDs de jogos para arte. Sem login Steam.

Toda requisição de rede expõe seu IP ao serviço que a recebe, como
em qualquer app. Não coletamos nem armazenamos IPs por conta própria.

### Retenção e exclusão

Dados locais ficam até você apagar. Dados sincronizados e da
comunidade ficam até você apagar a entrada ou a conta
(Configurações → Privacidade → Apagar conta e dados do servidor;
apagar a conta apaga também a cópia sincronizada, vínculos do bot
e marcações públicas). Apagar no servidor nunca apaga o diário
local — e, se você continuar logado, a sincronização pode enviar
de novo o que ainda estiver no PC.

Apagar uma entrada do diário ou um item da shelf cria um marcador
de exclusão ("tombstone") para a exclusão se propagar aos seus
outros dispositivos: o conteúdo (jogo, nota, review etc.) é
limpo do marcador, restando só o identificador e as datas
necessários para não ressuscitar a entrada; esse marcador mínimo
fica até você apagar a conta. Apagar uma entrada **compartilhada**
a tira do feed na hora e a guarda numa lixeira ("Recently
deleted" no Perfil) por **7 dias**, pra você poder restaurar;
depois disso a entrada e o clipe/print enviados são apagados
definitivamente do servidor. Você pode apagar definitivamente
antes dos 7 dias na mesma tela. Mensagens já postadas pelo bot ou
via webhook no Discord não são apagadas por nós (ver acima).
Backups dos provedores podem reter cópias por período limitado
conforme a política do Supabase para o plano em uso.
Estatísticas anônimas: 1 ano (plano gratuito do PostHog).
Replays de sessão do site: até 30 dias.

### Seus direitos (art. 18 da LGPD)

Acesso, correção, exclusão, portabilidade, informação sobre
compartilhamento e revogação de consentimento. No app:
Configurações → Privacidade tem **Exportar meus dados** (diário
local + dados do servidor, incluindo a cópia sincronizada, em
JSON), **Apagar conta e dados do servidor**, sair da conta e o
interruptor das estatísticas. Para o resto, fale com o encarregado
no e-mail acima.

### Menores de idade

O Hundy não é direcionado a menores de 13 anos. Menores de 18
devem usar com consentimento de um responsável, conforme o
art. 14 da LGPD.

### Segurança

Row Level Security em todas as tabelas (a sincronização é só do
dono); buckets privados com URLs assinadas; a chave pública do
app é pública por desenho e não dá acesso a dados alheios; a
chave administrativa (`service_role`) e o token do bot nunca vão
no app. Clipe compartilhado vai sem metadados e só com áudio do
jogo. Nenhum sistema é perfeito: se algo vazar, você pode apagar
sua conta e dados pelo app a qualquer momento.

---

### Marcas e atribuição

Logos e nomes de plataformas e serviços exibidos no app (Steam,
PlayStation, Xbox, Nintendo, Discord, IGDB e outros) pertencem aos
seus respectivos donos; o Hundy não é afiliado nem endossado por
eles, e as marcas aparecem só para identificar a plataforma de um
registro. Capas e metadados de jogos vêm das fontes de catálogo
(Steam e IGDB.com) e pertencem aos seus detentores. Detalhes na
cláusula de marcas dos Termos de Uso.

## EN (mirror)

### Controller

Hundy is maintained by Daniel Tavares (an individual).
Data protection contact: danieltavares.mata@gmail.com.

### Local first, sync on sign-in

Signed out, your diary, shelf, clips, screenshots and settings
stay **on your PC only** and nothing uploads.

**Signing in with Discord turns on private account sync
automatically** — you do not need to share anything for this to
happen. While you are signed in, the app syncs on launch, when
the window regains focus, and every 5 minutes:

- **Uploaded** (and downloaded, merged with what is already on
  the PC, most recent change wins): your private diary metadata —
  game, game IDs (Steam/IGDB), cover URL, rating, full review,
  finished date, replay flag, favorite and its Top 10 rank, hours played, lists,
  hand-marked platform and any external media link you pasted —
  and your shelf metadata (game, IDs, cover, want/playing/
  abandoned status, platform, dates).
- **Never uploaded by sync:** clip or screenshot files, or their
  local paths; settings; the replay buffer. An entry synced to
  another PC simply has no clip there — the file stays on the PC
  that captured it.
- This synced copy is **private**: Supabase tables readable only
  by the owner (Row Level Security). Syncing **publishes
  nothing**: friends, the community, the Discord bot and game
  pages never read the synced diary/shelf.

Sharing is a separate action: sharing an entry (or auto-share
under the default audience you chose) sends a copy of the entry —
game, rating, shortened review, spoiler flag, visibility,
platform, cover, external link, finished date and hours played
(when recorded) — plus, if present, a prepared
clip (first 30 s, 720p, game audio only; exception: an attached
mp4 up to 5 MiB uploads whole if ffmpeg is missing, and the UI
says so) and/or a screenshot. Turning on anonymous stats is
another separate choice, off by default.

### Warning: switching accounts on this PC

The local diary and shelf belong to this install, not to the
account. Signing out erases only the local session — it does
**not** erase the diary/shelf on the PC. So when you sign in with
a different account than the one that last synced on this PC, the
app warns before syncing: continuing merges the diary/shelf on
this PC into the new account (uploading their metadata to it) and
brings the new account's data onto this PC. Do not sign in with
someone else's account on a PC holding your diary, or with your
account on someone else's PC, unless you want that merge.

### What we process, why, and the LGPD legal basis

Account/community data (Discord id, username, avatar — `identify`
scope, no email; friend code) to run sign-in, profiles and
friendships: contract performance. Private account sync (diary
and shelf metadata above, no clip/screenshot files or paths) so
your diary/shelf follow your account across devices: contract
performance — it is the service signing in activates. Entries you
share (game, rating, review, spoiler flag, visibility, platform,
cover, external link, finished date, hours played when recorded,
prepared 30 s clip and/or screenshot):
consent, revocable by deleting the entry or account. Top 10
favorites, kudos, friendships, blocks and reports: contract/
consent when using the feature, legitimate interest for blocks/
reports. Optional Discord bot (linked guild/channel ids and
names, one-use 15-minute link code, and the shared entry it
posts): consent, revocable by unlinking or turning announcements
off. Game-page aggregates (ratings/reviews from **public** posts
and public want/playing marks you set with the page button):
consent, given by posting publicly / marking. Optional IGDB
catalog (search terms you type; signed in, search passes
through the Hundy server on Supabase to IGDB; optional own
credentials stay on this PC): performing what you asked when you
search. Anonymous usage stats (named events, full list
below, random per-install UUID): consent, off by default,
revocable in Settings. Official website measurement (page
views, clicks/heatmap, masked session replay, download/CTA
events, IP and browser technical data): consent via the cookie
banner, nothing loads before acceptance, revocable under
"Cookie settings" in the site footer. Provider technical logs (e.g. request
IPs): legitimate interest, limited to operating and protecting
the service. We do not sell data, run targeted ads, collect
sensitive data, or ask for email.

### Discord bot

Linking is optional: you generate a code in the app and run the
bot's command in the channel you choose. From then on, **only
entries you shared** (manually or via your default audience;
never offline entries, never the private diary or sync) are
posted by the bot to your linked channels, as an embed with your
username, game, rating, a review excerpt (spoiler-masked if
marked), platform, cover and external link if any. The
clip/screenshot itself does not go through the bot. You can turn
announcements off or unlink at any time; that stops future posts
but does **not** delete messages the bot already posted to
Discord — deleting those happens in Discord/the server. Deleting
the shared entry or your account does not recall an already
posted message either.

Separately from the bot: if you paste a Discord webhook URL and
click "Send to Discord", the app sends the game, rating and
prepared clip straight to that channel.

### Game pages: aggregates from public posts only

A game page's average, rating distribution and counts are
computed **only from publicly shared entries** (each person's
latest; the average appears only with at least 3 ratings; blocked
pairs are excluded). Friends-only posts, the private synced diary
and the private shelf **never** feed these numbers. Want/playing
counts come only from the explicit public mark made with the
button on the game page — not from your shelf. Friends' ratings
may be shown separately, to friends, through normal post
visibility.

### IGDB/Twitch catalog

Catalog search is optional. **Signed in**, search runs through
the Hundy server (a Supabase function holding the Twitch
credential server-side only): the term you typed and your session
go to that function, which forwards the term to IGDB (a Twitch
service) and returns the results; repeat searches may come from
a short server cache (10 minutes, public catalog results only).
**Signed out**, you can paste **your own** free Twitch developer
credentials (Client ID and Client Secret): they are stored
**only in this PC's local storage**, sent only to Twitch (to
obtain the access token), and never go to Supabase or to us;
removing the keys in Settings deletes them from this PC. Either
way, covers load from IGDB's CDN and nothing from your
diary/shelf is sent with a search. Recent searches and results
are cached locally for 7 days. If you pick a catalog game, its IGDB id, cover and the
platform you mark become part of the entry/shelf — and then
follow the sync/share rules above. Adding a game manually sends
nothing.

### Cookies and local storage

The desktop app uses no browser cookies. The WebView keeps local
storage (the desktop equivalent): sign-in session, your Discord
webhook URL, your IGDB credentials and catalog search cache, the
bot announcement preference, terms acceptance, and the analytics
choice/queue. Sign-out deletes the local session (not the diary);
turning stats off deletes the queue and anonymous id; removing
the IGDB keys deletes them from this PC.

The **official website** stores only your cookie-banner choice
and chosen language, in the browser's local storage. **Nothing
from PostHog loads before acceptance**: without it, zero
requests go to PostHog. If you accept, PostHog uses its own
cookies and local storage to measure page views, clicks and
scrolling (heatmap), download and main-button events, and session
replay with **all text and all inputs masked** by default. You
can change your mind any time under "Cookie settings" in the
site footer: revoking stops collection immediately, deletes
PostHog cookies and storage in this browser, and reloads the
page without the script. A Global Privacy Control or Do Not
Track signal with no stored choice is treated as a decline,
with no banner; an explicit accept in the footer can override
it.

### Processors

Supabase (database, auth, private sync, community clip/screenshot
storage; project region: the Americas — international transfer,
outside Brazil), Discord (OAuth sign-in; the bot in channels you
link; webhook only if you configure it), PostHog (app stats and, with banner acceptance,
official-site measurement — page views, clicks/heatmap, masked
replay — consent only; region United States (AWS us-east-1):
international transfer), IGDB/Twitch (only when you search the
catalog: receives your search terms — signed in, via the Hundy
server; signed out with your own keys, directly, with your
credentials for the token; otherwise nothing goes there),
Steam/Valve (cover art and search; receives your Discover search
terms and game ids, no Steam login). Every network request
exposes your IP to the receiving service, as with any app; we do
not collect or store IPs ourselves.

### Retention and deletion

Local data until you delete it. Synced and community data until
you delete the entry or the account (Settings → Privacy → Delete
account and server data; deleting the account also deletes the
synced copy, bot links and public marks). Server deletion never
deletes your local diary — and if you stay signed in, sync can
upload again whatever is still on the PC.

Deleting a diary entry or shelf item creates a deletion marker
("tombstone") so the deletion propagates to your other devices:
the content (game, rating, review, etc.) is cleared from the
marker, leaving only the identifier and dates needed to keep the
entry from coming back; that minimal marker stays until you
delete the account. Deleting a **shared** entry removes it from
the feed immediately and keeps it in a trash ("Recently deleted"
in Profile) for **7 days** so you can restore it; after that the
entry and its uploaded clip/screenshot are permanently deleted
from the server. You can delete permanently before the 7 days on
the same screen. Messages already posted by the bot or via
webhook to Discord are not deleted by us (see above). Provider
backups may retain copies for a limited period, per Supabase's
policy for the plan in use. Anonymous stats retention: 1 year
(PostHog free plan). Website session replays: up to 30 days.

### Your rights (LGPD art. 18)

Access, correction, deletion, portability, information about
sharing, and consent revocation. In the app: Settings → Privacy
has **Export my data** (local diary + server data, including the
synced copy, as JSON), **Delete account and server data**,
sign-out, and the stats toggle. For anything else, contact the
DPO above.

### Minors and security

Not directed at children under 13; under-18s need a guardian's
consent (LGPD art. 14). Row Level Security on every table (sync
is owner-only), private buckets with signed URLs, the app's
public key is public by design and grants no access to others'
data, the admin `service_role` key and the bot token never ship
in the app, shared clips are metadata-stripped and
game-audio-only. No system is perfect; you can delete your
account and data in the app at any time.

### Trademarks and attribution

Platform and service logos and names shown in the app (Steam,
PlayStation, Xbox, Nintendo, Discord, IGDB and others) belong to
their respective owners; Hundy is not affiliated with or endorsed
by them, and the marks appear only to identify the platform of a
log entry. Game covers and metadata come from catalog sources
(Steam and IGDB.com) and belong to their rights holders. See the
trademarks clause in the Terms of Use.

## Analytics: exact contents / Conteúdo exato das estatísticas

Sent only after opt-in: event name, a random installation ID,
timestamp, and the listed yes/no or category values (booleans and
short enum/bucket strings only — never game names, reviews,
queries, paths, usernames, exact ratings or counts). Purpose:
decide what to improve. Legal basis: consent (LGPD art. 7, I).
Turning it off deletes the local ID and queue; events already sent
expire after 1 year, or ask by email for deletion (the ID is
needed). As with any request, PostHog (United States) receives
your IP address; location lookup is disabled by the app.

Complete list of events (50) / Lista completa de eventos (50):

- App and navigation / App e navegação: `app_opened`,
  `tab_viewed`, `panel_opened`, `command_palette_used`,
  `settings_changed`, `analytics_opted_in`, `terms_accepted`,
  `update_offered`, `update_accepted`, `update_postponed`.
- Diary, capture and clips / Diário, captura e clipes:
  `game_logged`, `overlay_opened`, `overlay_saved`,
  `overlay_dismissed`, `clip_saved`, `clip_played`, `clip_shared`,
  `capture_toggled`, `draft_created`, `draft_resumed`,
  `draft_completed`, `draft_discarded`, `entry_edited`,
  `entry_deleted`, `shelf_status_changed`, `want_added`,
  `want_removed`, `favorite_pinned`, `year_card_downloaded`.
- Discover and catalog / Descobrir e catálogo: `discover_search`,
  `catalog_search`, `catalog_game_picked`, `catalog_manual_entry`,
  `library_imported`.
- Account, sync and community / Conta, sincronização e
  comunidade: `account_signin_started`,
  `account_signin_completed`, `account_signin_failed`,
  `account_signed_out`, `sync_completed`, `sync_failed`,
  `community_feed_viewed`, `friend_invite_sent`,
  `friend_accepted`, `kudos_given`, `user_blocked`,
  `user_reported`, `discord_bot_linked`, `discord_bot_unlinked`,
  `game_page_viewed`, `game_want_marked`.

Website measurement is separate from the app events above. Only
after cookie-banner acceptance, the official site sends PostHog:
page views and page-leave, autocaptured clicks on public page
elements, heatmap click/scroll coordinates, named
`download_clicked` and `cta_clicked` events (button placement
and language only), `site_consent_granted`, and masked session
replay (all text and inputs hidden; public images and layout
remain visible). Every site event carries `surface=website` so
it never mixes with app events. / A medição do site é separada
dos eventos do app acima. Só depois do aceite no banner de
cookies, o site oficial envia ao PostHog: visualizações de
página e saída, cliques autocapturados em elementos públicos da
página, coordenadas de clique/rolagem do mapa de calor, eventos
nomeados `download_clicked` e `cta_clicked` (só posição do botão
e idioma), `site_consent_granted` e replay de sessão mascarado
(todo texto e campos ocultos; imagens públicas e layout
continuam visíveis). Todo evento do site carrega
`surface=website` para nunca se misturar com eventos do app.
