# Termos de Uso / Terms of Use — Hundy

> Rascunho de 2026-12-30.1, sem revisão jurídica. Revisar com
> advogado antes de lançamento público, junto com a Política de Privacidade.
> Draft, no legal review yet; review before public launch.

Responsável / Maintainer: Daniel Tavares (pessoa física / individual).
Contato / Contact: danieltavares.mata@gmail.com.

## PT-BR

1. **O que é.** Hundy é um app local-first para registrar jogos
   zerados, com conta e comunidade opcionais. Sem login, seu
   diário, shelf e clipes ficam só no seu PC.
2. **Conta e sincronização.** O login é opcional, via Discord
   (nome de usuário e avatar; sem e-mail). **Ao entrar, a
   sincronização privada liga automaticamente:** os metadados do
   seu diário (jogo, nota, review, datas, listas, plataforma etc.)
   e da shelf sobem para a sua conta no Supabase (região Américas)
   e são mesclados entre seus dispositivos, para o diário
   acompanhar a conta. Arquivos e caminhos de clipe/print **não**
   sincronizam — ficam no PC que os capturou. A cópia sincronizada
   é privada (só você lê); sincronizar não publica nada.
   Compartilhar com amigos/comunidade é uma ação separada, manual
   ou pelo compartilhamento automático na audiência padrão que
   você escolheu. Você é responsável pela sua conta e pelo que
   compartilha.
3. **Trocar de conta neste PC.** O diário/shelf locais pertencem a
   esta instalação; sair da conta não os apaga. Ao entrar com uma
   conta diferente da que sincronizou por último neste PC, o app
   avisa antes: continuar mescla o diário/shelf deste PC na nova
   conta e traz os dados dela para cá. Não entre com a conta de
   outra pessoa (nem com a sua no PC de outra pessoa) se não quer
   essa mescla — o resultado é responsabilidade sua.
4. **Conteúdo que você compartilha.** Você mantém os direitos sobre
   suas reviews, clipes e prints, e concede ao Hundy uma
   licença não exclusiva e revogável para exibir esse conteúdo a
   quem você escolheu (amigos ou comunidade), para postá-lo pelo
   bot do Discord nos canais que você vinculou e, se o post for
   público, para incluí-lo nos agregados da página do jogo
   (média/distribuição/contagens calculadas só de posts públicos),
   enquanto ele estiver compartilhado. Apagar a entrada ou a conta
   encerra a exibição no Hundy; mensagens que o bot ou um
   webhook já postaram no Discord não são recolhidas — apague-as
   no próprio Discord/servidor.
5. **Bot do Discord e webhook.** Vincular um canal é opcional e só
   entradas compartilhadas são anunciadas nele (nunca o diário
   privado, a sincronização ou entradas offline). Você pode
   desligar o anúncio ou desvincular a qualquer momento. Você é
   responsável por ter permissão para vincular o canal e por
   configurar webhooks apenas em canais seus ou autorizados.
6. **Catálogo IGDB.** A busca no catálogo é opcional. Logado, ela
   roda pelo servidor do Hundy (proxy) e só o termo buscado é
   enviado; nenhuma chave sua é necessária. Deslogado, você pode
   usar suas próprias credenciais gratuitas da Twitch/IGDB,
   guardadas só neste PC e enviadas apenas à Twitch/IGDB junto
   com os termos que você buscar — nesse caso você é responsável
   pelas suas credenciais e por respeitar os termos da
   Twitch/IGDB; não compartilhe seu Client Secret. Adicionar
   jogos manualmente não exige conta nem credenciais.
7. **Exclusão.** Apagar uma entrada do diário/shelf a remove dos
   seus dispositivos via marcador de exclusão com o conteúdo
   limpo (resta só o mínimo para a exclusão se propagar, até você
   apagar a conta). Apagar um post compartilhado o tira do feed
   na hora, com 7 dias para restaurar antes da exclusão
   definitiva no servidor. Apagar a conta (Configurações →
   Privacidade) apaga os dados do servidor, incluindo a cópia
   sincronizada; o diário e os clipes locais continuam no seu PC.
8. **Conduta.** Nada de conteúdo ilegal, assédio, spam, ou material
   de terceiros sem direito de compartilhar. Spoilers devem ser
   marcados como spoiler. Podemos remover conteúdo e contas que
   violem estas regras.
9. **Sem garantia.** O app é fornecido "como está". Faça backup do
   seu diário e clipes; a sincronização não é backup (exclusões e
   a alteração mais recente se propagam), e não garantimos
   recuperação de dados locais nem disponibilidade contínua da
   comunidade.
10. **Idade.** Não é direcionado a menores de 13 anos; menores de
    18 precisam de consentimento de responsável.
11. **Privacidade.** A Política de Privacidade, exibida por completo neste app, faz parte destes termos,
    incluindo as estatísticas anônimas opcionais (PostHog, EUA,
    desligadas por padrão).
12. **Mudanças.** Mudanças relevantes serão avisadas no app ou no
    repositório antes de valerem; uma nova versão dos termos pode
    exigir novo aceite antes de usar recursos de servidor.
13. **Marcas, logos e conteúdo de terceiros.** Hundy é um projeto
    independente, sem afiliação, patrocínio ou endosso de Valve
    (Steam), Sony Interactive Entertainment (PlayStation),
    Microsoft (Xbox, Windows), Nintendo, Discord, Twitch/IGDB,
    Epic Games, GOG, Electronic Arts, Ubisoft, Sega ou de qualquer
    outra empresa citada. Todos os nomes, marcas, logos e símbolos
    de plataformas, lojas e serviços exibidos no app e no site
    pertencem aos seus respectivos donos e aparecem apenas para
    identificar a plataforma ou a origem de um jogo que você
    registrou. Capas, artes, títulos e metadados de jogos pertencem
    aos seus respectivos detentores e são exibidos a partir das
    fontes de catálogo (Steam e IGDB) para identificar os jogos;
    dados de catálogo do IGDB são fornecidos via IGDB.com. Nada
    nestes termos transfere qualquer direito sobre esse material, e
    o uso dele pelo Hundy não implica licença ou parceria. Se você
    é detentor de direitos e acredita que algo aqui infringe seus
    direitos, escreva para o contato acima e o material será
    removido ou corrigido.

## EN

1. **What it is.** A local-first app for logging finished games,
   with an optional account and community. Signed out, your diary,
   shelf and clips stay on your PC only.
2. **Account and sync.** Sign-in is optional, via Discord
   (username and avatar; no email). **Signing in turns on private
   sync automatically:** your diary metadata (game, rating,
   review, dates, lists, platform, etc.) and shelf metadata upload
   to your account on Supabase (Americas region) and merge across
   your devices, so the diary follows the account. Clip/screenshot
   files and their local paths do **not** sync — they stay on the
   PC that captured them. The synced copy is private (only you can
   read it); syncing publishes nothing. Sharing with friends/the
   community is a separate action, manual or via auto-share under
   the default audience you chose. You are responsible for your
   account and what you share.
3. **Switching accounts on this PC.** The local diary/shelf belong
   to this install; signing out does not erase them. When you sign
   in with a different account than the one that last synced on
   this PC, the app warns first: continuing merges this PC's
   diary/shelf into the new account and brings that account's data
   here. Do not sign in with someone else's account (or yours on
   someone else's PC) unless you want that merge — the result is
   your responsibility.
4. **Your content.** You keep your rights to your reviews, clips
   and screenshots, and grant Hundy a non-exclusive, revocable
   license to display shared content to the audience you chose, to
   post it via the Discord bot to channels you linked, and, if the
   post is public, to include it in game-page aggregates (average/
   distribution/counts computed from public posts only), while it
   stays shared. Deleting the entry or account ends display in
   Hundy; messages the bot or a webhook already posted to
   Discord are not recalled — delete those in Discord/the server.
5. **Discord bot and webhook.** Linking a channel is optional, and
   only shared entries are announced there (never the private
   diary, sync, or offline entries). You can turn announcements
   off or unlink at any time. You are responsible for having
   permission to link the channel and for configuring webhooks
   only in channels that are yours or authorized.
6. **IGDB catalog.** Catalog search is optional. Signed in, it
   runs through the Hundy server (proxy) and only the search term
   is sent; no key of yours is needed. Signed out, you may use
   your own free Twitch/IGDB credentials, stored only on this PC
   and sent only to Twitch/IGDB together with the terms you
   search — then you are responsible for your credentials and for
   following Twitch/IGDB terms; do not share your Client Secret.
   Adding games manually needs no account or credentials.
7. **Deletion.** Deleting a diary/shelf entry removes it from your
   devices via a content-cleared deletion marker (only the minimum
   needed for the deletion to propagate remains, until you delete
   the account). Deleting a shared post removes it from the feed
   at once, with 7 days to restore before permanent server
   deletion. Deleting your account (Settings → Privacy) deletes
   server data, including the synced copy; your local diary and
   clips stay on your PC.
8. **Conduct.** No illegal content, harassment, spam, or material
   you have no right to share. Mark spoilers as spoilers. We may
   remove content and accounts that break these rules.
9. **No warranty.** Provided "as is". Back up your diary and clips;
   sync is not a backup (deletions and the most recent change
   propagate), and local data recovery and community uptime are
   not guaranteed.
10. **Age.** Not directed at children under 13; under-18s need a
    guardian's consent.
11. **Privacy.** The Privacy Policy, shown in full in this app, is part of these terms, including
    the optional anonymous stats (PostHog, US, off by default).
12. **Changes.** Material changes will be announced in the app or
    repository before taking effect; a new terms version may
    require re-acceptance before using server features.
13. **Trademarks, logos and third-party content.** Hundy is an
    independent project, not affiliated with, sponsored or endorsed
    by Valve (Steam), Sony Interactive Entertainment (PlayStation),
    Microsoft (Xbox, Windows), Nintendo, Discord, Twitch/IGDB,
    Epic Games, GOG, Electronic Arts, Ubisoft, Sega or any other
    company mentioned. All platform, store and service names,
    trademarks, logos and symbols shown in the app and on the site
    belong to their respective owners and appear only to identify
    the platform or source of a game you logged. Game covers, art,
    titles and metadata belong to their respective rights holders
    and are shown from catalog sources (Steam and IGDB) to identify
    games; IGDB catalog data is provided via IGDB.com. Nothing in
    these terms transfers any right in that material, and Hundy's
    use of it implies no license or partnership. If you are a
    rights holder and believe something here infringes your rights,
    write to the contact above and the material will be removed or
    corrected.
