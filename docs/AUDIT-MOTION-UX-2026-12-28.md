# Auditoria motion/UX — dois reels (2026-12-28)

Pedido do Dan: auditar o Savepoint contra o reel do Charles Liu
(20 regras de animação de UI) e o do David Feldman (10 dicas
UX/UI), aplicar seletivamente. Filtro dele, não contestado:
descartar o que briga com o brutalismo duro e reto — scale fofo
em botão, blur em crossfade/ícone, arco com sombra crescendo,
rubber band de celular. Odômetro na nota só se não atrasar a
leitura. Diary fechado e popup idêntico ao protótipo aprovado
são intocáveis em geometria; microinteração sem mudança de
layout pode entrar.

Vereditos: **já cumpre** / **gap aplicado** (nesta passada) /
**TODO** (lote em `docs/TODO.md`, decisão do Dan) /
**descartado** (filtro) / **não se aplica**.

## Reel 1 — Charles Liu, 20 regras

| # | Regra | Veredito | Evidência |
|---|-------|----------|-----------|
| 1 | Botão scale 0.97 no :active | Descartado | Active é `translate(1px,1px)` duro (`system.css`); scale fofo fora do filtro |
| 2 | Entrada scale 0.95 + opacity, nunca scale 0 | Já cumpre | `rise` parte de `translateY(6px) scale(.985)` (`base.css`); nenhum `scale(0)` em arquivo carregado; popup entra por clip da parede |
| 3 | Tooltip: após o primeiro, próximos sem delay/animação | Não se aplica hoje | Não há tooltip customizado; só `title` nativo (capture, grade de posições). Se nascer tooltip próprio, a regra entra junto — TODO |
| 4 | Popover com transform-origin no botão | Gap aplicado | Palette não tinha origem nem entrada; agora cresce da borda superior em 160ms (`editorial.css`, camada da auditoria). Painel direito já nasce da borda dele |
| 5 | UI abaixo de 300ms | Gap aplicado | Tokens 90/140/220ms (`tokens.css`); o drawer de detalhe era o único a 320ms (`layout.css`), agora 220ms. Exceções aprovadas: celebração 400ms (momento pôster) e peso médio do popup (380/1100ms, escolha do Dan) |
| 6 | Sem animação no que as setas movem | Já cumpre + reforço | Palette, escala de nota (`score.js`) e grade (`keyboard.js`) respondem sem transição; linhas da palette ganharam `transition: none` explícito |
| 7 | Uso diário sem hover animation | Já cumpre | `system.css` mata transform de hover em botão/capa; hover é tom, outline de 2px e underline |
| 8 | Hover flicker: mover filho, não o hoverado | Já cumpre | Hover de card mexe em outline/nome, não no card; botão hover sem transform |
| 9 | Alvos ≥44px com ::before invisível | Gap aplicado | Controles pequenos (btn-small, icon-button, modal-close, chips, segmented, post/shelf action, capture-toggle) ganharam área clicável de 44px via `::before`, sem mover layout; linhas da palette a 44px. Exceção nomeada: células 32×24 da grade de posições são o seletor do protótipo aprovado, verbatim |
| 10 | Entrando/saindo ease-out, nunca ease-in | Gap aplicado | `--ease: cubic-bezier(.2,.7,.2,1)` já é ease-out customizado; restavam o exit do notify em ease-in (corrigido) e o toast da janela principal sumindo num frame (saída inversa de 140ms, `app.js` + CSS) |
| 11 | Movendo na tela ease-in-out | Já cumpre | Respiro do hero e spinner em ease-in-out; painel usa a curva única de 220ms do contrato |
| 12 | Hover só em pointer fine | Gap aplicado | Nenhum `@media (hover:hover)` existia; bloco coarse novo mantém wishlist visível sem hover e impede tom de hover grudado após toque |
| 13 | Easing customizado sobre built-in | Já cumpre | Tokens e curvas do popup são cubic-bezier próprios |
| 14 | Crossfade estranho: 2px de blur | Descartado | Blur fora do filtro |
| 15 | Grupos com stagger | Gap aplicado | `motion.js` já indexava `--i`, mas `system.css` matava a animação da grade; stagger seco de 22ms/item (teto ~400ms) em Library/Discover/Shelf/Profile. Diary fora: grade sob o hero validado |
| 16 | Troca de elemento assume o lugar (popLayout) | Já cumpre no essencial | Painel troca direto sem fechar; detalhe aberto sincroniza no lugar (`syncOpenDetail`) |
| 17 | Coisas que viajam em arco | Descartado | Arco fora do filtro |
| 18 | Pico do arco scale 1.3 + sombra | Descartado | Idem |
| 19 | Números rolando tipo odômetro | TODO | Nota e contadores trocam seco hoje; protótipo isolado pra julgar leitura antes de entrar |
| 20 | will-change onde treme | Gap aplicado parcial | Hero dissolve já tinha; palette e drawer ganharam. Sem blanket will-change: só onde anima transform/opacity |

## Reel 2 — David Feldman, 10 dicas

| # | Dica | Veredito | Evidência |
|---|------|----------|-----------|
| 1 | Pulso confirmando sucesso | Gap aplicado | Salvar final já tinha toast celebrate; agora com pulso duro único (sombra de acento cresce e assenta em 400ms), sem scale fofo. "Saved" das Settings continua texto — candidato menor no TODO |
| 2 | Expandir o mesmo elemento | TODO | Capa da grade → painel de detalhe ainda é troca (slide do painel), sem continuidade da capa. É a maior sensação em aberto; custo médio, decisão do Dan |
| 3 | Crossfade de ícones com blur | Descartado | Blur fora do filtro |
| 4 | Rubber band no scroll | Descartado | Linguagem de celular, fora do filtro |
| 5 | Revelar com máscaras | Já cumpre | Dissolução em quadrados do hero (máscara SVG), clip-path do popup, chanfros |
| 6 | Stage the focus (fundo recua) | Parcial / TODO | Palette e detalhe têm backdrop escuro; painel direito é sem backdrop por decisão do Dan (navegar ao lado). Escurecer o resto com painel aberto muda sensação — decisão dele |
| 7 | Frequência de uso anima menos | Já cumpre | Tokens curtos no diário, celebração longa só no pôster, popup em peso médio aprovado |
| 8 | Fitts: alvos grandes e perto | Gap aplicado | Mesmo item 9 do reel 1; Save já é massa grande |
| 9 | Hick: menos escolhas | TODO | Palette tem 13 comandos, Settings é densa, OPTIONS do popup tem 6 itens. Status picker já é 4 opções visíveis. Auditoria de menus é decisão de produto, não microinteração |
| 10 | Doherty: responder <400ms | Já cumpre, sem medição | Save otimista em background, entrada aparece processando, busca com debounce; nenhum invoke bloqueia a UI no caminho de salvar. Falta medir os invokes lentos de verdade — TODO de instrumentação, não de sensação |

## Aplicado nesta passada

Tudo na camada final de `src/editorial.css` + saída do toast em
`src/app.js`. Nenhuma geometria aprovada mudou: hero do Diary e
silhueta do popup intocados, layout idêntico, só sensação.

1. Palette nasce da borda superior, 160ms ease-out, linhas a
   44px e sem transição de teclado.
2. Drawer de detalhe 320ms → 220ms, a curva do contrato.
3. Toast da janela principal sai com inversa de 140ms;
   celebrate pulsa duro uma vez ao salvar.
4. Exit do notify sem ease-in.
5. Áreas clicáveis de 44px via ::before nos controles pequenos.
6. Bloco pointer coarse: wishlist visível, hover não gruda.
7. Stagger seco nas grades fora do Diary.
8. will-change pontual em palette e drawer.

## Pro TODO em lote

Odômetro da nota (protótipo), expandir capa→detalhe, stage
focus com painel aberto, Hick em palette/Settings/OPTIONS,
tooltip customizado se nascer, pulso no "Saved" das Settings,
medir invokes contra o teto Doherty. Detalhe e custo em
`docs/TODO.md`.
