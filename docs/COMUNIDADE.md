# Plano da Comunidade (rascunho para decidir)

Objetivo: ver o que os amigos zeraram, com nota e, se quiserem, o final. O app continua 100% usável sem conta.

## Arquitetura
- Backend: Supabase (Postgres, Auth com Discord, RLS). Confirmar limites e preço do plano antes.
- O `diary.json` local é a fonte; o servidor recebe cópia só do que for compartilhado.
- Sync: id estável por entrada, `updated_at`, `deleted_at`; fila offline, vence a alteração mais recente.

## Tabelas
`profiles` (id, apelido, avatar, codigo_amigo) · `friendships` (de, para, status) ·
`entries` (id, dono, appid, nome, nota, review, spoiler, visibilidade, updated_at, deleted_at) ·
`reactions` · `comments` · `blocks` · `reports`

## Fases
0. **Preparar o app:** `updated_at`, exclusão lógica, spoiler, editar entrada.
1. **Amigos:** login, perfil, adicionar por código, feed, "amigos que zeraram este jogo".
2. **Conversa:** reações, comentários, bloquear e denunciar.
3. **Clipes:** enviar trecho curto escolhido à mão (até 30 s), em storage de objetos.
4. **Extras:** listas, retrospectiva, comparar notas.

## Regras
- Nada é enviado sem a pessoa escolher. Padrão: só amigos. Clipe de final sempre borrado para quem não zerou.
- LGPD: excluir conta e dados dentro do app, política de privacidade.
- Sem feed público na primeira versão (menos moderação).

## Em aberto
1. Compartilhar por entrada (botão) ou automático para amigos?
2. Login só Discord, ou Discord e e-mail?
3. Fase 1 já com clipe, ou só nota e review?
