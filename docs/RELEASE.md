# Publicar uma versão

## v0.3.0 — nova visão visual (B+C)

Direção híbrida aprovada na página viva do design system em
2026-12-27: brutalismo editorial com organização de launcher,
fundamento de hierarquia visual, grade de 8 pontos, escala
tipográfica 1.25 com degraus nomeados e hero full-bleed em
camadas. Diary fechado e validado por screenshot em 2026-12-28:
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
só como tempero. As demais telas seguem na atualização gradual
acompanhada em `docs/REDESIGN-CHECKLIST.md` (popup quick-log é a
próxima). Bump minor porque é a nova cara do app, não correção.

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

### Passos do Dan (uma vez, antes da tag v0.1.1)

1. Gere o par de chaves do signer (na sua máquina, fora do repo):
   `cargo tauri signer generate -w ~/.tauri/savepoint.key`
   Defina uma senha e guarde a chave privada (`~/.tauri/savepoint.key`)
   e a senha fora do repo, em local seguro. Perder a chave ou a senha
   = ninguém mais recebe atualização automática.
2. Cole a chave **pública** que o comando imprime em
   `src-tauri/tauri.updater.conf.json`, substituindo o placeholder
   `COLE_AQUI_A_CHAVE_PUBLICA` no campo `plugins.updater.pubkey`.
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
