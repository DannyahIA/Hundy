# Savepoint — a fazer

Lista viva do que falta, na ordem combinada com o Dan. Atualizada em 2026-12-22 (lote de ideias executado à noite; análise dos próximos fronts em docs/ANALYSIS-next.md).

## Em andamento

- [x] Feedback do teste no Windows (Dan, 2026-12-26): share resiliente a migração faltando (clipe/visibility/profile degradam com aviso nomeando o arquivo, share não morre seco); audiência padrão Community/Friends/Offline perguntada uma vez após o primeiro save logado, editável nas Settings, auto-post só depois de responder, share manual sempre sobrescreve; Top 4 virou Profile inspecionável; gráfico de barras virou linha dura de finais/mês; nota única no card (notch; hover = título/data/horas); transição do painel unificada (220ms, shell largura+margem juntos, fecha deslizando, estreito vira overlay). Falta: rodar migrações 004+005+006 no Supabase, reteste visual no Windows.
- [x] Complementos do mesmo teste (Dan, 2026-12-26): status picker com coluna fixa pro check (label nunca embaixo); nota virou escala de segmentos quadrados 0–10 passo 0.5 + 11 vazado (log/edição/overlay, sem slider); print como alternativa ao clipe (captura do buffer, anexar imagem, share via 006); nota reativa (difference) no notch/detalhe/hero; painel troca direto sem fechar (confirma só com texto não salvo); player refeito (fullscreen do container, seek com arrasto+buffer, teclado focado, PiP degradando, velocidade/loop/volume); topo sem título repetido + hero do último final no Diary. Falta: validar captura/fullscreen/PiP no Windows/WebView dele
- [ ] Burn da nota sobre o print (mesma arte do score card): adiado — o filtro do burn é um filtergraph de vídeo; a versão estática precisa de passada de layout própria pra não sair torta. Fazer depois do reteste visual


## Estabilidade (revisão, ainda abertos)

- [x] Instância única (`tauri-plugin-single-instance`): autostart + clique não pode abrir dois apps no mesmo diário/buffer (feito 2026-12-23, falta validar no Windows)
- [x] `diary.json` corrompido: backup do arquivo + aviso, nunca panic sem mensagem (feito 2026-12-23, falta validar no Windows)
- [ ] Escolha de monitor: hoje só grava o primário (`output_idx=0`)
- [x] Atalho padrão agora é Ctrl+Alt+F9 (falta validar no Windows)
- [ ] Atalho configurável pela tela de Settings
- [x] Data do formulário em UTC: depois das 21h no Brasil preenche o dia seguinte (feito 2026-12-23, falta validar no Windows)
- [x] Interface pode travar no save: `capture_status`/`set_settings` síncronos no mesmo lock do `save_clip` (feito 2026-12-23, falta validar no Windows)
- [ ] ffmpeg órfão se o app cair: Job Object do Windows
- [x] "Open full log" descarta nota/review digitados: levar junto (feito 2026-12-23, falta validar no Windows)
- [ ] Modal ignorado some em 12s sem entrada: salvar rascunho sem nota pra recuperar depois
- [ ] Editar entrada do diário (hoje só criar e apagar)
- [ ] Clipes acumulam no disco (original, corte, faixas, card); apagar entrada não apaga arquivos

## Benchmark (Dan, 2026-12-26 — docs/BENCHMARK.md)

- [x] Status de prateleira estilo Backloggd/Goodreads: aba Shelf com Want / Playing / Abandoned sobre o `wishlist.json` existente (`shelf_status` opcional, linhas antigas leem como Want; reviver reseta pra Want), filtros e ações no card. Completed continua sendo o diário, sem status duplicado
- [x] Top 4 favoritos estilo Letterboxd: pin no painel de detalhe, teto de 4 imposto no core (quinto pin recusado com mensagem, nunca despeja outro), faixa no topo do Diary com slots vazios
- [x] Replay estilo Letterboxd/Backloggd: flag por entrada (log + edição), entrada nova datada sem apagar a anterior, chip no card e contagem nas stats
- [x] Horas jogadas manuais estilo HLTB (sem estimativa inventada): campo opcional no log/edição, validado no core, total nas stats só sobre entradas que têm o dado
- [x] Listas personalizadas estilo Letterboxd (versão labels): campo comma-separated por entrada, sanitizado/dedup no core, chips de filtro no Diary. Lista ranqueada/ordenável ficou pra depois (UI de ordenação)
- [x] Stats + Year in review estilo Letterboxd/Wrapped: ano selecionável, zerados, média, clips, replays, horas, mês mais ativo, distribuição de notas, maior nota; card PNG 1080x1350 via canvas local, download pelo usuário, nada sobe
- [x] Kudos estilo Strava no feed: migração `supabase/004_kudos.sql` (um por pessoa/entrada, nunca na própria, visibilidade = a da entrada), botão some se a migração não rodou. Comentários adiados: custo de moderação/bloquear/denunciar antes de abrir texto livre
- [ ] Tempos HLTB (Main/Extras/Completionist) no Discover/Shelf: só com fonte legítima de dados, sem scrape nem número inventado
- [ ] Importar troféus/conquistas (PS/Xbox/Steam achievements): APIs de plataforma + escopo; cerimônia já coberta por burn/celebração/Top 4
- [x] Perfil público com Top 4 dos amigos (Dan, 2026-12-26): Top 4 saiu do Diary pra aba Profile (identidade, stats, recentes); clicar num usuário no feed abre o perfil dele (Top 4, entradas visíveis, kudos recebidos); sync via migração `supabase/005_profile_favorites.sql` — falta rodar a 005 (e a 004) no Supabase do Dan e validar com duas contas

## Design

- [x] Painel à direita no lugar dos modais do app principal (detalhe da entrada e log): sem backdrop, página visível e clicável ao lado, shell encolhe pra nada ficar escondido, Esc/X fecham; overlay de quick-log segue modal por ser janela separada (Dan, 2026-12-24; feito 2026-12-25, aguardando reteste no Windows)
- [x] Community feed geral + aba Friends separada (Dan, 2026-12-26): Community só entradas públicas, Friends só amigos aceitos + código/convites; compartilhar nasce friends, público é escolha explícita; spoiler borrado até revelar; migração `supabase/003_public_feed.sql`. Falta configurar Supabase (config vazia = estado honesto, sem sync) e testar com duas contas reais
- [x] Lote polish/performance dos reels (2026-12-26): origem do toque no painel, celebração exagerada ao salvar, Doherty (pressão responde em 60ms), Fitts/Hick no overlay (Save 48px, poucas opções), frequência de uso (diário curto, celebração longa), alinhamento único (--page-pad), gradiente do hero com easing, botões nowrap, focus ring no painel, overflow-x clip, sem texto fino pequeno, aspas penduradas, skeleton/shimmer em loading e capas. Performance já existia e foi conferida: lazy+async nas capas, debounce 350ms na busca, timeout 8s nas chamadas Steam, cache de populares 30min, cargas iniciais em Promise.all. Adiado: antecipação do overlay e auditoria visual tela a tela (exigem reteste visual no Windows com jogos reais)

- [x] Seleção de jogo no modal: jogo selecionado aparece como seleção fechada; só ao clicar nele abre a lista pra trocar de jogo, nunca a lista aberta por padrão (Dan, 2026-12-22)

- [x] Analytics estilo PostHog local-first (Dan, 2026-12-26): camada própria `src/analytics.js`, taxonomia fechada de eventos nomeados sem conteúdo (sem nome de jogo/appid, review, clipe, caminho, username, query), opt-in explícito com pergunta única no primeiro uso e toggle nas Settings, desligado por padrão, opt-out apaga fila e id anônimo, fila local com retry/descarte, transporte fetch pra API /batch/ sem SDK, chave pública do projeto embutida em `src/posthog-config.js` (2026-12-27; vazia = no-op total), CSP só hosts PostHog. Contrato em docs/ANALYTICS.md. Projeto PostHog criado (US cloud), chave pública embutida no app; falta validar consentimento negado no notebook
- [x] Lições do Linear aplicadas (2026-12-26): command palette Ctrl/Cmd+K (todas as views/ações, setas+Enter, hints), densidade/hierarquia (linhas 13px, números tabulares em contagens/stats/meta), feedback sem modal e optimistic já existentes conferidos, empty states que ensinam. Princípios registrados no docs/DESIGN.md. Adiado: auditoria visual tela a tela de densidade/alinhamento (exige reteste no Windows com jogos reais)

- [ ] Redesenhar overlay e tela de detalhe da entrada (aguardando prints do Dan com jogos de verdade)
- [ ] Erro abaixo de cada campo, padrão do DESIGN.md ainda não cumprido
- [ ] Revisar componentes um a um contra o DESIGN.md
- [ ] Nome: Savepoint já existe no nicho como Letterboxd de jogos; alternativa considerada: "Zerei" (não checado domínio/INPI); alternativas globais Afterboss/Endsave. Decisão do Dan

### Auditoria motion/UX dos dois reels (2026-12-28 — docs/AUDIT-MOTION-UX-2026-12-28.md)

Aplicado na hora: palette nasce da origem, drawer 220ms, toast com saída inversa + pulso duro ao salvar, alvos de 44px via ::before, hover só pointer fine, stagger seco nas grades fora do Diary. Descartado pelo filtro brutalista: scale fofo, blur, arco, rubber band. Restou pra decisão do Dan, em lote:

- [ ] Expandir o mesmo elemento capa→detalhe: continuidade visual da capa da grade pro painel (hoje é slide do painel). Maior ganho de sensação em aberto; custo médio, mexe no painel validado — prototipar antes
- [ ] Odômetro na nota/contadores: rolar dígitos só se não atrasar a leitura; protótipo isolado e julgamento do Dan antes de entrar
- [ ] Stage the focus com painel direito aberto: escurecer o resto muda a decisão de navegar ao lado (Dan, 2026-12-24); só com palavra dele
- [ ] Hick: palette com 13 comandos, Settings densa, OPTIONS do popup com 6 itens — cortar/agrupar é decisão de produto
- [ ] Tooltip customizado, se um dia nascer: primeiro com delay, próximos sem delay e sem animação (hoje só title nativo)
- [ ] Pulso duro também no "Saved" das Settings (hoje só texto)
- [ ] Medir invokes lentos contra o teto Doherty de 400ms (sensação já é otimista; falta número)

## Fechamento e release (só depois do resto)

- [ ] Subir no GitHub sob autoria do Dan (DannyahIA), README final em inglês
- [ ] Embutir ffmpeg no instalador (atenção à licença: build com x264 é GPL)
- [ ] Instalador `.exe` via `cargo tauri build`; sem assinatura, SmartScreen avisa editor desconhecido
- [ ] Post de lançamento (texto exato com aprovação do Dan, card do link, quebras preservadas)

## Comunidade (versão depois desta)

- [ ] Local primeiro, sincronização opcional; app sem conta continua funcionando
- [ ] Backend Supabase (Postgres, login Discord, permissões por linha); vincular Steam depois
- [ ] Clipes ficam no PC; só sobe trecho curto escolhido, storage tipo Cloudflare R2
- [ ] Preparar modelo já: `updated_at`, exclusão lógica, marcador de spoiler
- [ ] Social básico: perfil, amigo por link, feed, "amigos que zeraram este jogo" (clipe borrado pra quem não zerou)
- [ ] Engajamento restante: comentários (só junto com bloquear/denunciar/excluir conta); kudos, listas e retrospectiva feitos no lote benchmark 2026-12-26

## Depois

- [ ] Epic, GOG e jogos adicionados à mão
- [ ] Modularizar `core/lib.rs` (4.300 linhas)
- [ ] Corrigir README: tamanho do buffer de áudio (~138 MB por camada, não 69)

## Feito

- [x] MVP: Library Steam, detecção de jogo, hotkey, diário local, nota 0–10
- [x] Discover com populares + busca
- [x] Áudio 3 faixas com Game isolado por processo, seleção de faixas
- [x] Buffer 5 min, trim, preview player estilo editor, save em segundo plano com estado Processing no Diary
- [x] Burn estilo troféu PS: arco acrílico, box 2D/3D, typewriter, assinatura; texto cortado corrigido
- [x] Tray, autostart, clips em Vídeos\Savepoint configurável
- [x] Buffer liga com o app, poda a cada 5s, vigia do ffmpeg, sem janela de console, hotkey não apaga texto, nota vazia
- [x] Design system Night/Imperial Red + Anton/Inter, polish com animações, identidade Hermes/Apple
- [x] Design system a partir de exemplo visual que o Dan escolheu (2026-12-26): três refs (poster BMTH roxo/preto, fintech de blocos sólidos, Hickory blueprint), direção brutalismo sólido com alma de game. Sistema "Poster & Blueprint" em docs/DESIGN-SYSTEM.md (fonte da verdade; DESIGN.md virou ponteiro + regras de comportamento), tokens em src/tokens.css, camada de componentes em src/system.css aplicada no app inteiro (abas, painel, overlay, palette, toast, Community/Friends). Imperial Red aposentado pelo Ultraviolet #B84BF0 (mesmo significado: nota/gravação/seleção), cantos retos, sombra dura só em superfície flutuante, Anton pôster + mono nos metadados, barcode/grade blueprint como assinatura. Falta o veredito visual: screenshot do Dan no Windows
- [x] Lista "quero jogar": "+ Want" na Library/Discover, aba própria, badge, zerado cai no fluxo de nota/review e sai da lista; `wishlist.json` com `updated_at`/exclusão lógica (2026-12-22)

- [x] Share >30s + responsividade (Dan, 2026-12-26): comunidade recebe só os primeiros 30s, 720p, ~4MB, sempre preparado (nunca o original; preparação falhou = share sem clipe com aviso, progresso + cancelar no botão); shell não encolhe duas vezes com painel aberto (padding legado removido), abas sem scrollbar visível, header/picker por container query, picker de opções com largura mínima 158px e quebra de coluna, Settings compacta (card = altura do conteúdo). Falta: teste dele com clipe real >30s e screenshot com painel aberto/Settings.

## Ideias do Dan (2026-12-22, noite — coletar e trabalhar de uma vez)

- [x] Layout do Want to play quebrado nos cards: badge "WANT TO PLAY" e pílula "✓ Want" sobrepostos/cortados no topo da capa (print Discover Resident Evil)
- [x] Capas faltando em jogos que têm capa na Steam (Resident Evil Requiem, Veronica): investigar cadeia de fallback/CDN — provavelmente appid novo sem `library_600x900` ainda, ou arte só em outro formato; melhorar fallback (capsule/header do storesearch, appdetails)
- [x] Discover inicial sem jogos de verdade: populares vieram com hardware (Steam Machine, Deck, Frame, Controller) — filtrar hardware/não-jogos do top_sellers e/ou trocar fonte de populares
- [ ] Login com Steam: listar TODOS os jogos da conta, separados instalados × não instalados
- [x] Diary editável: editar registro, clipe, nota, review depois de salvo
- [x] Clipe vindo do PC: anexar vídeo existente, não só o que o Savepoint grava
- [x] Remover box 3D do burn (caixa ficou horrorosa, Dan) — manter só 2D
- [x] Tempo de gravação customizável (buffer além dos 5 min fixos)
- [ ] Controle de áudio avançado estilo Windows mixer (analisar a fundo antes: volumes por camada/app)
- [ ] Comunidade necessária: aba pra ver os finais/clipes dos amigos e eles verem os nossos; importar amigos da Steam ou conectar grupo do Discord; Savepoint enviar clipe no Discord igual o Medal
- [x] CORREÇÃO (Dan, 2026-12-22): Requiem lançou em maio, ele comprou e fez 100%; Veronica anunciado há meses; ambos TÊM arte vertical na Steam. Capa faltando é bug nosso (appid da busca × CDN ou cadeia de fallback), investigar de verdade
- [x] Capas hash-folder de verdade (2026-12-22 noite, reteste do Dan): assets novos vivem sob subpasta hash por asset, todo caminho adivinhado dá 404; primário persistido virou a URL exata do payload e a cadeia sempre termina nela; frontend parou de descartar cover_urls do backend. ~~Sem capa vertical pública~~ — superado no item abaixo
- [x] Título "Discover" cortado sob a topbar: foco da busca rolava a página; preventScroll + scroll pro topo ao trocar de aba + scroll-margin
- [x] Capa vertical de verdade (2026-12-22 noite): GetItems sem chave devolve `library_capsule_2x` com hash (Requiem/Veronica provados 200, 600x900); Discover/Library enriquecem via endpoint com cache de sessão, instalados usam antes o cache local do cliente (`appcache/librarycache`, layouts canônico/hash/flat); CSP liberou o host shared.akamai; frontend tenta candidatos exatos do backend antes dos palpites

## Release (não é MVP)

- [ ] **Instalador bem feito, referência: instalador do Hydra Neo** (Dan, 2026-12-26): animação bonitinha e acabamento caprichado, porque o instalador é a primeira impressão do app. Seguir o design system Poster & Blueprint, incluir o ffmpeg sidecar empacotado (docs/FFMPEG.md), atalhos (menu iniciar/desktop opcional), desinstalador limpo que pergunta sobre os dados locais (diário/clipes: manter ou apagar, nunca apagar sem perguntar), e assinatura de código como etapa posterior (certificado + SmartScreen). Tarefa de release, não de MVP.
- [ ] Build enxuta própria do ffmpeg (só ddagrab/gdigrab, NVENC/AMF/QSV/OpenH264, AAC, scale/crop, muxers mp4/ts) pra cortar o instalador; hoje BtbN LGPL-shared estima +40–55 MB comprimidos (docs/FFMPEG.md). Só com auditoria de licença do build próprio.
- [ ] Amigos do Discord importados: exige escopo `relationships.read`, restrito e com aprovação do Discord — investigar custo/prazo antes de prometer. Caminho atual sem ele: código de amigo + busca por username (007), funcionando.
- [ ] Comentários no feed: só junto com moderação (bloquear/denunciar/excluir conta — excluir conta já existe via 007; falta bloquear/denunciar).
- [ ] Print compartilhado: remover EXIF de imagem anexada antes do upload (hoje sobe como está; registrado no inventário de dados).
- [ ] Soft delete no servidor (Dan): rodar `supabase/008_soft_delete.sql`, deploy da Edge Function `purge-deleted-entries` + secret `PURGE_CRON_SECRET` + agendamento pg_cron/pg_net (passo a passo em supabase/README.md). Sem isso o app expurga a lixeira vencida do próprio usuário ao abrir/compartilhar, mas post de quem nunca volta fica na lixeira.
- [ ] LGPD, pendências só do Dan: preencher controlador + e-mail do encarregado em docs/PRIVACY.md, confirmar região dos projetos Supabase e PostHog (transferência internacional), retenção de backups no Supabase e de eventos no PostHog, escopos do provedor Discord no dashboard só `identify`, revisar PRIVACY/TERMS com advogado antes de lançar publicamente.

## Sync entre dispositivos (Dan, 2026-12-27)
- [x] Gráfico "Your year in endings" corrigido: `preserveAspectRatio="none"` esticava o viewBox de 720px pela largura toda do painel (texto/pontos borrados na horizontal), pico colado no topo com label cortado e JAN/DEC clipados. Agora aspecto real (altura automática, largura máx. 880px), eixo inteiro com folga, âncoras de borda. Validar no Windows
- [x] Sync de conta: diário (metadados + capa, sem clipe/print nem caminhos) e shelf via tabelas privadas `diary_entries`/`shelf_items` (migração `supabase/011_sync.sql`, RLS só do dono), merge last-write-wins por `updated_at` com tombstones no core (`merge_remote`), `src/sync.js` no boot/foco/5min, UI recarrega ao aplicar. Delete do diário virou lógico. Settings ficam por dispositivo. Falta: Dan rodar a 011 no Supabase, validar notebook → desktop no Windows (cargo não rodou aqui)
- [ ] Sync restante, se o Dan quiser: settings não-máquina (accent, audiência padrão), drafts/rascunhos, Top 4 já sincroniza via 005 mas favorito local agora também via 011; clipes entre dispositivos continuam fora (arquivo local, decisão de privacidade/custo)

## Antes do anúncio (2026-12-27)
- [x] Rascunho quando o overlay é ignorado (validar no Windows)
- [x] Aviso quando a gravação cai (validar no Windows)
- [x] Atualização automática e workflow de release (falta gerar chaves, ver RELEASE.md)
- [ ] Privacidade: preencher responsável, e-mail, região do Supabase, retenção de backups e do PostHog
- [ ] Testar o instalador num PC limpo, com duas contas
- [ ] Nome: escolher em inglês (candidatos: Cleared, Endgame, Credits, Final Save, Game Clear, Beat It) e checar INPI e domínio antes de renomear
- [ ] SmartScreen: assinatura de código (verificar SignPath para open source e certificado pago)
- [ ] Sessão no Gerenciador de Credenciais do Windows em vez de localStorage
- [ ] Rotina de moderação das denúncias

## Depois do beta
- [ ] Teste no primeiro uso (monitor, gravar 10 s, conferir som)
- [ ] Card de compartilhamento (capa, nota, frase)
- [ ] Importar histórico (Steam, CSV do Backloggd)
- [ ] "Amigos que zeraram", spoiler por progresso, aviso no Discord, retrospectiva, limpeza de clipes
- [x] Consentimento de analytics e aceite dos termos (validar no Windows)
- [ ] PRIVACY.md: faltam e-mail de contato e região do Supabase
- [ ] PostHog: ligar "Discard client IP data" no projeto

## Pacote de 2026-12-27 (auditoria pendente)
- [x] Eventos PostHog do plano (26 novos, taxonomia fechada, sem conteúdo; consentimento intacto) — validar no Windows, inclusive teste de consentimento negado no notebook
- [x] Cache de capas WebP (thumbnail 300px, Cache Storage, TTL 90d, tamanho/limpar nas Settings) + busca Discover já tinha debounce/cache 30min, catálogo com cache de resultados/índice local
- [x] Catálogo IGDB em Discover (busca → plataforma na mão → log/shelf), entrada manual sem chave, chave própria do usuário nas Settings (docs/CATALOG.md). Dan criou o app Twitch e colou a chave (2026-12-27); busca falhava com "Could not reach IGDB" porque IGDB/Twitch não mandam CORS pro webview — corrigido roteando pelo comando Rust `igdb_search` (ureq, token em memória, erros auth/network/rate-limit distintos). Falta: retestar no desktop e no notebook; proxy pra chave embutida é decisão futura
- [x] Bot Discord: migração 012 (links + códigos), Edge Functions discord-notify/discord-interactions, Settings link/unlink + toggle. Falta Dan: criar bot no Developer Portal, secrets, deploy das functions, registrar slash command (docs/DISCORD-BOT.md), nome final antes do convite público
- [x] Mídia sem bucket: link externo YouTube/Streamable/Vimeo no log, embed no detalhe/feed, coluna external_media_url (012); R2 documentado como upgrade (docs/MEDIA-SHARING.md)
- [ ] Rodar supabase/012_discord_bot_media.sql; validar tudo no Windows (cargo não rodou na VM)
- [x] Camada Letterboxd fatia 1 (Dan, 2026-12-27): igdb_id persistido (core/sync/share/favoritos, dedup por IGDB), página do jogo (média/distribuição só de posts públicos, média oculta até 3 notas, amigos no topo, reviews públicas, want/playing só via marca pública explícita game_wants — shelf privada nunca alimenta agregado), migração 013 (índices, cover_url allowlist, RPC game_stats). Falta: rodar 013, validar no Windows com duas contas
- [x] Passada de segurança (docs/SECURITY.md): auditoria XSS completa (nenhum XSS explorável; allowlist de hosts de imagem cliente+DB, sandbox nos embeds, CSP script/object/base/form), SQLi/RLS/CSP/segredos auditados. Restam itens de auditoria listados no SECURITY.md
- [ ] Letterboxd fatias seguintes: comentários com moderação, popular da semana, recomendação explicável, insights vs comunidade (desenho em proactivity/savepoint-social-letterboxd-2026-12-27)

## Auditoria externa da v0.1.1 → correções na v0.1.2 (2026-12-27)
- [x] Termos/privacidade cobrindo sync, bot, agregado público e IGDB; lista completa de eventos (50); VERSION dos termos bumpada (novo aceite); textos de login/privacidade corrigidos
- [x] Troca de conta: guardar último dono do sync e perguntar antes de mesclar/enviar pra outra conta
- [x] Tombstone sem conteúdo (cliente + migração 014) e expurgo das cascas vazias em 90 dias
- [x] Unlink do moderador apaga a linha; link code mostra a conta e pede confirmação; embed do bot escapa markdown
- [x] Sync: comparação por instante, paginação, linha inválida isolada, trigger contra updated_at velho (014)
- [x] Actions do release pinadas por SHA; pedido pendente não expõe perfil; apagar pedido não zera cota (014)
- [ ] Dan: rodar supabase/014_audit_fixes.sql, redeploy discord-interactions (--no-verify-jwt), discord-notify e purge-deleted-entries, validar v0.1.2 no Windows com duas contas, tag v0.1.2
