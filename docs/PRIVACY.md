# Política de Privacidade / Privacy Policy — Savepoint

> **Aviso honesto / Honest notice:** este texto foi redigido a partir
> do inventário real de dados do app (docs/DATA-INVENTORY.md) e
> ainda **não passou por revisão jurídica**. Antes de lançamento
> público, o controlador deve revisá-lo, idealmente com advogado.
> This text was drafted from the app's real data inventory and has
> **not had legal review yet**. Before public launch the controller
> should have it reviewed, ideally by a lawyer.
>
> Versão: 2026-12-26 (rascunho). Público inicial brasileiro: o
> texto em português é o principal; o inglês é espelho.

## PT-BR

### Quem é o controlador

Savepoint é mantido por Daniel Tavares (pessoa física).
Contato do encarregado de dados (DPO): ⚠️ **[PENDENTE: e-mail público de contato — caixa no Resend com o nome final do app / PENDING: public contact email — Resend mailbox under the app's final name]**.
Enquanto esse campo não for preenchido, o app não deve ser
lançado publicamente.

### O princípio: local primeiro

Seu diário, seus clipes completos, prints, shelf e configurações
ficam **no seu PC**. Nada disso sobe sem uma ação sua: compartilhar
uma entrada, aceitar o compartilhamento automático na audiência
padrão que você escolheu, ou ligar as estatísticas anônimas.
O inventário completo está em docs/DATA-INVENTORY.md.

### O que tratamos, para quê, com qual base legal (LGPD)

| Tratamento | Dados | Finalidade | Base legal |
|---|---|---|---|
| Conta e comunidade | ID, nome de usuário e avatar do Discord (escopo `identify`, sem e-mail), código de amigo | Login, perfil, amizades | Execução de contrato (art. 7º, V) |
| Entradas compartilhadas | Jogo, nota, review, spoiler, visibilidade, clipe preparado (30s) e/ou print que você compartilhou | Feed de amigos/comunidade que você escolheu | Consentimento (art. 7º, I), revogável apagando a entrada/conta |
| Favoritos (Top 4), kudos, amizades | Jogo/nota dos favoritos, quem deu kudo, relações de amizade | Perfil inspecionável e interação social | Execução de contrato / consentimento ao usar o recurso |
| Estatísticas de uso | Eventos nomeados anônimos (docs/ANALYTICS.md), UUID aleatório por instalação | Entender quais telas/ações são usadas | Consentimento (art. 7º, I), desligado por padrão, revogável nas Configurações |
| Segurança e prevenção de abuso | Registros técnicos dos provedores (ex.: IP nas requisições) | Operar e proteger o serviço | Legítimo interesse (art. 7º, IX), limitado ao necessário |

Não vendemos dados, não fazemos publicidade direcionada, não
coletamos dados sensíveis (art. 5º, II) e não pedimos e-mail.

### Cookies e armazenamento local

O app desktop **não usa cookies de navegador**. Ele usa
armazenamento local do WebView (equivalente a cookies): sessão de
login, URL de webhook do Discord que você colou, e a escolha/fila
das estatísticas anônimas. Detalhes e chaves exatas no inventário.
Sair da conta apaga a sessão local; desligar as estatísticas apaga
a fila e o identificador anônimo.

### Com quem compartilhamos (operadores)

- **Supabase** — banco, autenticação e armazenamento de
  clipes/prints da comunidade. Região do projeto: Américas
  (transferência internacional, fora do Brasil).
- **Discord** — login (OAuth) e, se você configurar, envio de
  clipe via webhook pro seu canal.
- **PostHog** — estatísticas anônimas, só com seu consentimento.
  Região: Estados Unidos (AWS us-east-1): transferência internacional.
- **Steam (Valve)** — capas e busca de jogos; recebe os termos que
  você digita na busca e IDs de jogos para arte. Sem login Steam.

Toda requisição de rede expõe seu IP ao serviço que a recebe, como
em qualquer app. Não coletamos nem armazenamos IPs por conta própria.

### Retenção

Dados locais ficam até você apagar. Dados da comunidade ficam até
você apagar a entrada ou a conta (Configurações → Privacidade →
Apagar conta e dados do servidor). Apagar uma entrada compartilhada
a tira do feed na hora e a guarda numa lixeira ("Recently deleted"
no Perfil) por **7 dias**, pra você poder restaurar; depois disso
a entrada e o clipe/print enviados são apagados definitivamente do
servidor. Apagar no servidor nunca apaga o diário local. Você pode
apagar definitivamente antes dos 7 dias na mesma tela. Backups dos provedores podem
reter cópias por período limitado conforme a política deles:
conforme a política do Supabase para o plano em uso.
Estatísticas anônimas: 1 ano (plano gratuito do PostHog).

### Seus direitos (art. 18 da LGPD)

Acesso, correção, exclusão, portabilidade, informação sobre
compartilhamento e revogação de consentimento. No app:
Configurações → Privacidade tem **Exportar meus dados** (diário
local + dados do servidor em JSON), **Apagar conta e dados do
servidor**, sair da conta e o interruptor das estatísticas.
Para o resto, fale com o encarregado no e-mail acima.

### Menores de idade

O Savepoint não é direcionado a menores de 13 anos. Menores de 18
devem usar com consentimento de um responsável, conforme o
art. 14 da LGPD.

### Segurança

Row Level Security em todas as tabelas; buckets privados com URLs
assinadas; a chave pública do app é pública por desenho e não dá
acesso a dados alheios; a chave administrativa (`service_role`)
nunca vai no app. Clipe compartilhado vai sem metadados e só com
áudio do jogo. Nenhum sistema é perfeito: se algo vazar, você pode
apagar sua conta e dados pelo app a qualquer momento.

---

## EN (mirror)

### Controller

Savepoint is maintained by Daniel Tavares (an individual).
Data protection contact: ⚠️ **[PENDENTE: e-mail público de contato — caixa no Resend com o nome final do app / PENDING: public contact email — Resend mailbox under the app's final name]**. The app should
not launch publicly until this is filled in.

### Local first

Your diary, full clips, screenshots, shelf and settings stay **on
your PC**. Nothing uploads without your action: sharing an entry,
the auto-share default audience you chose, or turning on anonymous
stats. Full inventory: docs/DATA-INVENTORY.md.

### What we process, why, and the LGPD legal basis

Account/community data (Discord id, username, avatar — `identify`
scope, no email; friend code) to run sign-in, profiles and
friendships: contract performance. Entries you share (game, rating,
review, spoiler flag, visibility, prepared 30 s clip and/or
screenshot): consent, revocable by deleting the entry or account.
Top 4 favorites, kudos, friendships: contract/consent when using
the feature. Anonymous usage stats (named events, random
per-install UUID): consent, off by default, revocable in Settings.
Provider technical logs (e.g. request IPs): legitimate interest,
limited to operating and protecting the service. We do not sell
data, run targeted ads, collect sensitive data, or ask for email.

### Cookies and local storage

No browser cookies. The WebView keeps local storage (the desktop
equivalent): sign-in session, your Discord webhook URL, analytics
choice/queue. Sign-out deletes the local session; turning stats
off deletes the queue and anonymous id.

### Processors

Supabase (database, auth, clip/screenshot storage; project region:
the Americas — international transfer, outside Brazil), Discord (OAuth sign-in; webhook only if you configure
it), PostHog (anonymous stats, consent only; region
United States (AWS us-east-1): international transfer), Steam/Valve (cover art and search;
receives your Discover search terms and game ids, no Steam login).
Every network request exposes your IP to the receiving service, as
with any app; we do not collect or store IPs ourselves.

### Retention

Local data until you delete it. Community data until you delete
the entry or the account (Settings → Privacy → Delete account and
server data). Deleting a shared entry removes it from the feed
immediately and keeps it in a trash ("Recently deleted" in
Profile) for **7 days** so you can restore it; after that the
entry and its uploaded clip/screenshot are permanently deleted
from the server. Server deletion never deletes your local diary.
You can delete permanently before the 7 days on the same screen. Provider backups may retain copies for a limited
period: per Supabase’s policy for the plan in use.
Anonymous stats retention: 1 year (PostHog free plan).

### Your rights (LGPD art. 18)

Access, correction, deletion, portability, information about
sharing, and consent revocation. In the app: Settings → Privacy
has **Export my data** (local diary + server data as JSON),
**Delete account and server data**, sign-out, and the stats
toggle. For anything else, contact the DPO above.

### Minors and security

Not directed at children under 13; under-18s need a guardian's
consent (LGPD art. 14). Row Level Security on every table, private
buckets with signed URLs, the app's public key is public by design
and grants no access to others' data, the admin `service_role` key
never ships in the app, shared clips are metadata-stripped and
game-audio-only. No system is perfect; you can delete your account
and data in the app at any time.

## Analytics: exact contents / Conteúdo exato das estatísticas
Sent only after opt-in: event name, a random installation ID, timestamp, and the listed yes/no or category values. Purpose: decide what to improve. Legal basis: consent (LGPD art. 7, I). Turning it off deletes the local ID and queue; events already sent expire after 1 year, or ask by email for deletion (the ID is needed). As with any request, PostHog receives your IP address; location lookup is disabled by the app.
Events: app_opened, tab_viewed, panel_opened, game_logged, overlay_saved, clip_saved, clip_shared, discover_search, want_added, want_removed, settings_changed, community_feed_viewed, friend_invite_sent, capture_toggled, command_palette_used, shelf_status_changed, favorite_pinned, year_card_downloaded, kudos_given, analytics_opted_in.
