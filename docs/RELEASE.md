# Publicar uma versão

## Site oficial (GitHub Pages)

`site/` é a landing oficial, publicada pelo workflow
`.github/workflows/pages.yml` em
<https://dannyahia.github.io/Hundy/>. Servir do próprio repo é a
defesa anti-cópia: download oficial é só o site e as releases
deste repositório, e a página diz isso no topo. Ativação única:
Settings → Pages → Build and deployment → Source: **GitHub
Actions**; depois, push na main tocando `site/**` (ou rodar o
workflow na mão) publica. Download aponta pra
`releases/latest`, sem versão cravada. Termos e privacidade do
site são gerados de `docs/TERMS.md`/`docs/PRIVACY.md` por
`scripts/generate-legal-text.py`; o deploy roda `--check` e falha
se divergirem. Links internos são relativos, então o domínio
próprio futuro entra sem reescrever página: comprar, apontar o
DNS pro Pages, cadastrar o domínio em Settings → Pages e commitar
`site/CNAME` com o domínio (e atualizar canonical/OG/sitemap).

## v0.6.0 — English / Português (Brasil)

Idioma no instalador (seletor NSIS English/PortugueseBR; MSI
en-US e pt-BR) e em Configurações > Aparência, troca ao vivo sem
reiniciar: UI, popup, bandeja, toasts, modais, página de retorno
do login, burn e year card. Primeira abertura segue a escolha do
instalador, senão o idioma do sistema (pt -> pt-BR, resto inglês).
Datas, números e plurais no locale escolhido; termos/privacidade
mostram a seção completa do idioma escolhido. Escolha do
instalador grava `language` no settings.json só se ainda não
houver uma; atualizar nunca sobrescreve a escolha em
Configurações. Cobertura estática guardada por
`scripts/check-i18n.py`.

## v0.5.0 — Savepoint agora é Hundy (rename completo)

Rename total, sem shim de dados antigos (decisão do Dan,
2026-12-29: ninguém usando com dado salvo que importe; o que tem
que funcionar é o auto-updater). Identifier
`dev.dannyahia.hundy`, productName/exe/pasta `Hundy`,
`Videos\Hundy`, chaves `hundy.*`, eventos `hundy://*`, env
`HUNDY_*`, crates `hundy`/`hundy-core`/`hundy-installer`, comando
Discord `/hundy`. Dados da instalação antiga não migram: o app
abre fresco; a pasta antiga de app data e `Videos\Savepoint`
ficam no disco, intocadas.

O salto do updater, desenhado pra não quebrar: versões antigas
consultam o endpoint gravado nelas
(`DannyahIA/savepoint/releases/latest/download/latest.json`),
verificam a assinatura com a mesma chave de sempre e baixam o
artefato que o `latest.json` aponta — agora
`Hundy_0.5.0_x64-setup.exe`. O setup roda passivo sobre a
instalação Savepoint: o hook mata Savepoint/ffmpeg da pasta
antiga e Hundy/ffmpeg da nova, instala em
`%LOCALAPPDATA%\Hundy` e remove a instalação antiga (pasta,
atalhos, entrada de desinstalação e Run key). O endpoint no
código continua apontando pro repo `savepoint` de propósito:
funciona antes do rename do repo e depois, pelo redirect do
GitHub. Ordem dos flips externos: publicar a v0.5.0 primeiro,
renomear o repo pra `hundy` depois, nunca reusar o nome
`savepoint`. Comando `/hundy` exige registrar no Discord e
redeploy da Edge Function.

## v0.4.1 — instalador mata o ffmpeg órfão de verdade

Correção do update vindo de versão antiga: atualizar 0.2.0 →
0.4.0 pelo auto-update ainda morria com "Error opening file for
writing: ...\Savepoint\ffmpeg\avcodec-62.dll", app fechado e só
o setup aberto. Quem segurava a DLL era o ffmpeg do buffer de
captura órfão (o app antigo não parava a captura ao atualizar, e
o Windows não mata filho com o pai). O hook de pré-instalação que
devia encerrar esse órfão existia desde a v0.1.2, mas filtrava
processos por `Get-Process .Path` — e o instalador NSIS é 32-bit,
então o PowerShell que ele abre também é, e `.Path` volta vazio
para processo 64-bit (Savepoint e ffmpeg embutido são 64-bit). O
hook não casava nada e virava no-op silencioso.

Agora o hook (`src-tauri/windows/hooks.nsh`) consulta via CIM
(`Win32_Process.ExecutablePath`, correto entre bitness), encerra
só Savepoint/ffmpeg de dentro da pasta de instalação (ffmpeg
alheio nunca é tocado), Savepoint primeiro para o guard não
reviver o ffmpeg, e espera em polling limitado até nenhum
processo travando restar antes de copiar arquivo. Caminho com
apóstrofo (usuário O'Brien) também não quebra mais o comando. O
lado do app já estava certo desde a 0.4.0: para a captura antes
de instalar update e em toda saída. MSI continua sem hook
equivalente.

Se um instalador já estiver travado nesse erro: encerre o
`ffmpeg.exe` cuja pasta é `%LOCALAPPDATA%\Savepoint\ffmpeg` no
Gerenciador de Tarefas (Detalhes, coluna "Nome do caminho da
imagem") ou no PowerShell, e clique em Repetir.

## v0.4.0 — rebranding completo (release normal, não pre-release)

Fecha a nova direção visual (B+C: brutalismo editorial com
organização de launcher) em todas as superfícies e sai como
release normal — é a versão que o updater oferece como
`latest`. As frentes 0.3.0–0.3.3 abaixo foram os passos
validados tela a tela; a 0.4.0 junta tudo com as superfícies
restantes e o acabamento do sistema:

- Diary com hero pôster full-bleed (banner largo dissolvendo em
  quadrados que respiram, inicial vazada invertendo, piso de
  legibilidade), agrupamento Months/Years/All pendurado na
  linha branca e Log acompanhando a rolagem.
- Popup quick-log (`Ctrl+Alt+F9`) refeito: 9 posições em grade
  3×3 nas Settings, peso médio de animação, hero escuro com
  bleed, preview/trim ao lado do formulário.
- Library, Discover e Shelf na família de grades editorial
  (notch diagonal nas capas, hero do Discover na receita do
  Diary, busca estilo Steam, filtros pendurados na regra).
- Profile pôster de identidade (Top 10 reordenável por drag,
  resumo da Shelf no hero, gráfico do ano em quadrados, year
  card PNG), Community mídia-primeira com kudos/spoiler/soft
  delete com desfazer, Friends com ticket de friend code e
  barcode contido.
- Settings no protótipo aprovado: linhas em regras, sem cards,
  picker de acento com as 7 massas oficiais, posição do popup,
  hotkey editável, estado de salvamento sempre nomeado.
- Página de retorno do login Discord no navegador, na cor de
  acento das Settings (sucesso com contagem tentando fechar a
  aba e texto honesto quando o navegador recusa, cancelado e
  erro com textos próprios, sem inventar identidade antes da
  troca do código).
- Selo queimado no clipe (card burn): massa de nota com notch,
  slab Night, barcode do registro, entra como carimbo e sai
  antes do último frame; preview no popup igual ao clipe.
- Janela com chrome próprio: titlebar mínima de 32px como
  conceito dentro do layout, estilo Discord, sem faixa
  translúcida sobre o app (drag, duplo clique, controles
  quadrados, fechar vermelho sólido no hover), heros de Diary,
  Discover e Profile fluindo até o topo da janela e marca,
  nome e controles invertendo contra o fundo como as fontes
  sobre o hero, com feather de legibilidade só no canto dos
  controles; painel direito
  encaixado abaixo dela, scrollbars do sistema em toda
  superfície e uma barra só por vez.
- Superfícies restantes auditadas contra o design system:
  painel direito (fecha deslizando na mesma curva de 220ms em
  que a shell reflui), command palette, toasts com kicker mono,
  year card com grade blueprint e fonte garantida, estados
  vazios com marcas de registro e janela estreita (≤900px,
  painel sobrepõe sem espremer).
- Notificação de auto-update: o app avisa quando há versão nova
  e pergunta antes de instalar; a checagem manual continua em
  Settings → About. Publicar como release normal é o que faz o
  endpoint `latest.json` apontar pra cá — pre-release não é
  oferecida pelo updater.

Instalador NSIS com a cara do protótipo sem forkar o template
do Tauri (forkar obrigaria a ressincronizar a cada release do
tauri-bundler e colocaria o caminho silencioso/passivo do
updater na nossa mão): pôster lateral no Welcome/Finish
(`src-tauri/windows/sidebar.bmp`), faixa de marca nas páginas
internas (`header.bmp`, também no desinstalador), textos das
páginas em `src-tauri/windows/hooks.nsh` (o hook que mata
Savepoint/ffmpeg travando DLL continua verbatim), instalação só
pro usuário atual, sem admin.

Passo de termos: `bundle.licenseFile` aponta pra
`src-tauri/windows/LICENSE.rtf`, gerado de `docs/TERMS.md`
+ `docs/PRIVACY.md` por `scripts/generate-installer-license.py`
(rodar de novo ao editar qualquer um dos dois, junto com `scripts/generate-legal-text.py`, que gera o texto completo exibido no app em `src/legal-text.js`; `--check` acusa divergência). O arquivo é RTF
ASCII puro (ansicpg1252, acento como escape `\'xx`): o WiX monta o
banco do MSI em cp1252 e qualquer caractere fora dela derruba a
release no `light.exe` com LGHT0311 — foi o que aconteceu duas
vezes na tag v0.4.0, primeiro a seta de "Settings → Privacy",
depois o BOM invisível do txt UTF-8, que a conversão txt→RTF do
Tauri carregava como U+FEFF. Gerando o RTF aqui, não há conversão,
BOM nem UTF-8 cru no caminho. O gerador normaliza caracteres fora
da cp1252 pra equivalente ASCII e recusa gerar nomeando o caractere
se um novo entrar nos documentos, em vez de quebrar no workflow. No NSIS é a página
de licença logo depois do Welcome — só avança no "I Agree", antes
da pasta e antes de copiar arquivo. O MSI mostra a mesma página do
mesmo arquivo. Update silencioso/passivo pula páginas, como antes:
aceite é ato da instalação interativa, não reperguntado a cada
update.

Opções honestas: atalho na área de trabalho e "abrir ao terminar"
são os checkboxes da página final do próprio Tauri; "iniciar com o
Windows" NÃO é ligado pelo instalador (NSIS stock não tem página
de opções pra perguntar, e quem manda nisso é o app —
bandeja/Settings, desligado por padrão); os textos apontam onde
ligar. A tela de progresso é a nativa do MUI com linhas no tom do
protótipo; quadrados acendendo + porcentagem em Anton exigiriam
página customizada (template forkado, recusado acima).

Desinstalador: a página de confirmação do Tauri já traz o checkbox
"Delete the application data" desmarcado por padrão — desmarcado é
"Keep my endings", marcado apaga
`%APPDATA%\dev.dannyahia.savepoint` (diário, shelf, settings,
buffer, clipes legados). Clipes prontos moram fora
(`Videos\Savepoint` ou a pasta das Settings, capturada antes da
remoção), então o pós-desinstalação pergunta por essa pasta à
parte, só quando os dados foram apagados, caminho exato na tela,
padrão manter; desinstalação silenciosa nunca apaga clipes
(`/DELETEAPPDATA` cobre só os dados do app). A entrada "iniciar
com o Windows" apontando pra pasta removida é limpa. Desinstalar
pelo MSI não pergunta nada e mantém todos os dados.

Limites honestos da 0.4.0: páginas internas do instalador são
nativas do Windows (sem fork de template); o flyout de snap do
Win11 no botão maximizar se perde com a titlebar própria (snap
por drag e Win+setas continuam); o selo queimado usa Anton só
se houver TTF instalado, senão Impact (o preview mostra Anton
de verdade).

Antes de publicar: rodar `supabase/015_top_ten_favorites.sql` e
`supabase/016_favorite_position.sql` se ainda não rodaram (sem
elas o Top 10 degrada sem perder favoritos), esperar o
cache-warm da `main` ficar verde antes da tag, e testar no
Windows: instalação limpa (pôster, "I Agree", pasta, checkboxes
finais), update sobre a versão anterior (caminho
silencioso/passivo + ffmpeg órfão + notificação), página de
licença do MSI, desinstalar mantendo dados, desinstalar apagando
dados + pergunta dos clipes, e pasta de clipes customizada.
Publicar o draft como release **normal** (não marcar
pre-release), senão o updater não oferece a 0.4.0.

## v0.3.3 — Rebranding Profile, Community and Friends

Terceira frente de telas fechada e validada pelo mantenedor em
2026-12-28, fiéis ao protótipo aprovado. Profile virou pôster de
identidade com o mesmo bleed do Diary/Discover (banner do favorito
nº 1 dissolvendo em quadrados atrás do nome, inicial vazada
invertendo, média onde fica a nota, contadores acima da linha
branca, abas penduradas abaixo dela), Top 10 reordenável por drag
com posição em cada card (5 slots até cinco pinados, 10 ao pinar o
sexto), resumo da Shelf no hero ao lado do avatar e saída da
sidebar: a única porta é o card do usuário no rodapé. Community é
feed público mídia-primeiro sem caixa, filtros pendurados na regra
branca, nota branca no canto da mídia 16:9, kudos, spoiler e soft
delete com desfazer. Friends traz o ticket de friend code com
barcode contido, busca única por username ou código, convites e
strip do círculo antes do feed. Correção junto: dois itens da
sidebar podiam ficar marcados como selecionados ao mesmo tempo
(seleção pintava de classe e de `aria-selected` dessincronizados
entre os dois sistemas de navegação); agora exatamente um item
ativo por vez em qualquer rota. Migrações novas do Top 10:
`supabase/015_top_ten_favorites.sql` (capacidade pública 10) e
`supabase/016_favorite_position.sql` (ordem no sync privado); sem
elas o app degrada sem perder favoritos.

## v0.3.2 — Library, Discover e Shelf

Família de grades fechada e validada pelo mantenedor em 2026-12-28:
Library, Discover e Shelf na direção editorial, sidebar fixa com
usuário no rodapé (só o conteúdo rola), notch diagonal como
assinatura das capas, hover em X nos cantos cortados, hero do
Discover na receita do Diary (banner largo dissolvendo em
quadrados, bleed atrás do cabeçalho e da busca, hero inteiro
clicável), busca estilo Steam com dropdown e página só no Enter,
filtros pendurados na barra como no Diary. Junto: workflow de
release com cache semeado na `main` e limpeza da documentação do
repositório, mantendo só o que serve a quem usa e avalia.

## Workflow de release — cache (2026-12-28)

As runs de release duravam cerca de 6–9 minutos compilando todas
as dependências Rust do zero e baixando o ffmpeg de novo. Agora
`release.yml` restaura dois caches: dependências Rust
(`Swatinem/rust-cache`, registry/git + `target/` só com artefatos
de dependência) e a pasta do ffmpeg empacotado (chave pelo
SHA-256 pinado em `scripts/fetch-ffmpeg.ps1`).

O detalhe que decide se isso funciona: cache do GitHub Actions é
escopado pelo ref que salvou. Cache salvo pela tag `v0.3.1` é
invisível pra `v0.3.2`; só cache da branch padrão é lido por
qualquer ref. Por isso existe `.github/workflows/cache-warm.yml`:
roda em push na `main` que toque lockfile/manifests/script,
semanalmente (cache sem acesso por 7 dias é despejado) e sob
demanda, compilando o app em release sem bundle nem assinatura,
só pra semear os caches com as mesmas chaves. Sem secrets,
permissão de leitura apenas.

Ganho esperado, honesto: a primeira run depois desta mudança
ainda é fria no que importa, porque o seed precisa rodar na
`main` antes da próxima tag. Com o seed quente, a etapa de build
deixa de recompilar dependência e passa a compilar só os crates
do workspace mais o bundling NSIS+MSI e a assinatura; a
expectativa é a run cair pra casa de 2–4 minutos, mas isso só a
próxima tag prova, comparando o tempo da etapa do tauri-action
com e sem "Cache restored" no log. Se o log mostrar miss, o
seed não rodou ou a chave divergiu.

O cache-warm compila com `--locked` de propósito: seed de outro
lockfile é miss com passos extras. Isso expôs um defeito do
processo de bump: dependência nova entrava no manifest e o
`Cargo.lock` era editado na mão só nas versões dos crates do
workspace, então `tauri-plugin-single-instance` e
`tauri-plugin-updater` nunca entraram no lock e três runs do
cache-warm falharam iguais, enquanto o release passava porque o
tauri-action não usa `--locked` e atualizava o lock em silêncio
no runner. Regra: bump de versão ou dependência nova termina com
`cargo update --workspace` e o `Cargo.lock` commitado junto;
`python scripts/check-lock.py` confere manifest contra lock e
falha nomeando o que falta, antes do workflow.

Segurança: pins por SHA mantidos nas actions novas; a chave de
assinatura do updater continua só no env da etapa do
tauri-action, depois do restore, e o rust-cache limpa do
`target/` tudo que não é dependência antes de salvar, então
bundle e assinatura não entram no cache. O risco residual é o
de sempre em cache compartilhado: quem pode pushar na `main`
pode envenenar o seed que a release restaura; hoje esse alguém é
só o mantenedor. Proposta não aplicada: dropar o MSI
economizaria a etapa de bundling WiX (minutos ou fração disso,
sem medição), mas muda o produto.

## v0.3.1 — popup rebranded

Popup quick-log refeito: 9 posições em grade 3×3 nas Settings (todas ligadas às
bordas, centro como exceção com fade expandindo de ponto central),
peso médio de animação (card 380/190ms, linhas 1100/400ms
crescendo do card), silhueta HUD preenchida com faixa preta entre
parede e linha e transparência fora das linhas, hero com bleed
escuro e título fixo contido, preview/trim expandindo o card
horizontalmente com o clip em 16:9 ao lado do formulário,
pendentes do Diary colapsados num slab com número, e os gaps da
auditoria de motion/UX aplicados (palette nascendo da origem,
alvos de 44px, stagger seco nas grades, pulso de confirmação).
Patch sobre a v0.3.0 porque é a segunda tela da nova direção, sem
mudança de dados.

## v0.3.0 — nova visão visual (B+C)

Brutalismo editorial com organização de launcher,
fundamento de hierarquia visual, grade de 8 pontos, escala
tipográfica 1.25 com degraus nomeados e hero full-bleed em
camadas. Diary:
hero full-bleed com o banner largo do jogo (Steam library_hero /
artwork do IGDB, capa como fallback, sempre qualidade cheia)
dissolvendo em quadrados de fileiras variadas que respiram de
leve, sem costura na emenda, inicial vazada grande e nota
invertendo com piso de legibilidade sobre qualquer arte; botão
"+ Log a finished game" acompanha a rolagem; grade com
separadores Months/Years/All (padrão All, escolha salva) pendurados
na linha branca; gráfico do ano saiu do Diary e virou colunas de
quadrados no Profile; sidebar com Capture Game (triângulo/quadrado,
status Recording/Not recording). Barcode só em ticket, blueprint
só como tempero. As demais telas seguem na atualização gradual.
Bump minor porque é a nova cara do app, não correção.

Antes de publicar: rodar `supabase/014_audit_fixes.sql` e validar
com duas contas, conferir o draft do workflow e testar o instalador
antes de publicar o release.

## v0.1.2 — instalador não trava mais no ffmpeg

O auto-update fechava o app, mas o ffmpeg do buffer de captura
continuava rodando órfão segurando as DLLs em
`%LOCALAPPDATA%\Savepoint\ffmpeg\`, e o instalador NSIS falhava com
"Error opening file for writing: ...\avcodec-62.dll". Correções em
três camadas: o app para a captura antes de baixar/instalar o
update (e retoma se a instalação falhar), toda saída do app para a
captura (`RunEvent::ExitRequested`/`Exit`, não só o Quit da
bandeja), e o hook `NSIS_HOOK_PREINSTALL`/`PREUNINSTALL`
(`src-tauri/windows/hooks.nsh`, ligado em `tauri.conf.json`) encerra
processos Savepoint/ffmpeg de dentro da pasta de instalação antes
de copiar/remover arquivos — essa camada é a que salva o update
vindo de uma versão antiga ou de um órfão de crash. O MSI não tem
hook equivalente; instalação manual via MSI depende da parada na
saída do app e do prompt do Windows Installer.

Se um instalador antigo já estiver travado nesse erro: encerre o
`ffmpeg.exe` no Gerenciador de Tarefas (Detalhes) e clique em
Repetir.

## v0.1.1 (com auto-update)

A v0.1.1 liga o auto-update. O workflow de release
(`.github/workflows/release.yml`) builda com
`--config src-tauri/tauri.release.conf.json` (ffmpeg embutido) **e**
`--config src-tauri/tauri.updater.conf.json` (updater), usando os
secrets `TAURI_SIGNING_PRIVATE_KEY` e
`TAURI_SIGNING_PRIVATE_KEY_PASSWORD`. O app só registra o plugin de
update e verifica atualização se a config `updater` existir no build
(`src-tauri/src/lib.rs`: `plugins.contains_key("updater")` →
`spawn_update_check`); sem ela, nada quebra e não há verificação.
Quem instalou a v0.1.0 (sem updater) atualiza na mão uma vez para a
v0.1.1; daí em diante o app pergunta antes de instalar a próxima.

### Passos do mantenedor (uma vez, antes da tag v0.1.1) — chave pública já commitada

> Estado atual: a chave pública real já está em
> `src-tauri/tauri.updater.conf.json` no repo. Não substitua por
> placeholder nem regenere o par sem necessidade: trocar a chave
> quebra a atualização automática de quem já instalou.

1. Gere o par de chaves do signer (na sua máquina, fora do repo):
   `cargo tauri signer generate -w ~/.tauri/savepoint.key`
   Defina uma senha e guarde a chave privada (`~/.tauri/savepoint.key`)
   e a senha fora do repo, em local seguro. Perder a chave ou a senha
   = ninguém mais recebe atualização automática.
2. Cole a chave **pública** que o comando imprime em
   `src-tauri/tauri.updater.conf.json`, no campo
   `plugins.updater.pubkey`. (Já feito: a chave real está commitada.)
   Confira o endpoint:
   `https://github.com/DannyahIA/savepoint/releases/latest/download/latest.json`.
3. No GitHub (repo `DannyahIA/savepoint` → Settings → Secrets and
   variables → Actions), crie os secrets:
   - `TAURI_SIGNING_PRIVATE_KEY`: conteúdo do arquivo
     `~/.tauri/savepoint.key` (a chave privada inteira).
   - `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`: a senha definida no passo 1.
4. Confira a versão `0.1.1` em `src-tauri/tauri.conf.json`,
   `src-tauri/Cargo.toml` e `crates/savepoint-core/Cargo.toml`
   (já bumpada). `supabase-config.js` e `posthog-config.js` precisam
   estar no commit do build com as chaves públicas, senão o
   instalador sai sem comunidade/analytics.
5. Commit na sua autoria e tag:
   `git add -A && git commit -m "Savepoint v0.1.1" && git push`
   depois `git tag v0.1.1 && git push origin v0.1.1`.
   O workflow roda em `windows-latest`, baixa o ffmpeg pinado
   (`scripts/fetch-ffmpeg.ps1`) e cria um release **draft** com os
   instaladores NSIS/MSI, os artefatos de update assinados e o
   `latest.json`.
6. Confira o draft no GitHub, baixe o instalador, teste numa máquina
   limpa e só então publique o release. O repositório (ou ao menos
   os releases) precisa ser público para o app baixar atualizações
   do endpoint `latest.json`.

Sem assinatura de código, o SmartScreen do Windows pode mostrar o
aviso de app desconhecido: "Mais informações" → "Executar assim
mesmo". Isso é separado da assinatura do updater acima.

## Histórico: v0.1.0 (sem auto-update)

A v0.1.0 saiu sem auto-update porque a pubkey ainda era placeholder.
Quem a instalou atualiza manualmente para a v0.1.1.
