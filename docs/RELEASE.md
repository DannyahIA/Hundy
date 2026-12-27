# Publicar uma versão

## v0.1.0 (sem auto-update)

A v0.1.0 sai **sem auto-update**: `src-tauri/tauri.updater.conf.json`
ainda tem a pubkey placeholder (`COLE_AQUI_A_CHAVE_PUBLICA`), então o
workflow de release (`.github/workflows/release.yml`) builda só com
`--config src-tauri/tauri.release.conf.json` (ffmpeg embutido). O app
só registra o plugin de update se a config `updater` existir no build
(`src-tauri/src/lib.rs`), então sem ela nada quebra — só não há
verificação de atualização. Quem instalar a v0.1.0 atualiza na mão
baixando o instalador novo.

Passos:

1. Confira a versão (`0.1.0`) em `src-tauri/tauri.conf.json`,
   `src-tauri/Cargo.toml` (ambos já em `0.1.0`).
2. `supabase-config.js` e `posthog-config.js` precisam estar no commit
   do build com as chaves públicas, senão o instalador sai sem
   comunidade/analytics.
3. Crie e envie a tag: `git tag v0.1.0 && git push origin v0.1.0`.
   O workflow roda em `windows-latest`, baixa o ffmpeg pinado
   (`scripts/fetch-ffmpeg.ps1`) e cria um release **draft** com os
   instaladores NSIS/MSI.
4. Confira o draft no GitHub, baixe o instalador, teste numa máquina
   limpa e só então publique o release.

Sem assinatura de código, o SmartScreen do Windows mostra o aviso de
app desconhecido: "Mais informações" → "Executar assim mesmo".

## v0.2 em diante (ligar o auto-update)

1. Uma vez: `cargo tauri signer generate -w ~/.tauri/savepoint.key`.
   Guarde a chave privada e a senha fora do repo (perder = ninguém
   mais recebe atualização).
2. Cole a chave pública em `src-tauri/tauri.updater.conf.json` e
   confira o nome do repositório no endpoint.
3. No GitHub, crie os secrets `TAURI_SIGNING_PRIVATE_KEY` e
   `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`.
4. No workflow, restaure as duas envs `TAURI_SIGNING_*` e adicione
   `--config src-tauri/tauri.updater.conf.json` aos `args` do
   tauri-action (os comentários no YAML marcam os dois lugares).
5. Suba a versão, crie a tag, confira o rascunho e publique. O
   repositório (ou ao menos os releases) precisa ser público para o
   app baixar atualizações.
