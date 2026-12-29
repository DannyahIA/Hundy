# Hundy — logo final (brand kit selecionado)

Marca: troféu cream `#F4F1EA` com diamante **negativo** (o fundo
atravessa a marca; o diamante nunca é pintado na versão parada).
Grid 96 · entalhe x69/x27 · base chanfrada 34→42 × 8 · diamante
r14 em (48,38).

## Regras

- **Respiro:** 14 unidades do grid ao redor da marca/lockup.
- **Tamanho mínimo:** 16px (marca sozinha), 24px de altura (lockup).
- Sem contorno, gradiente, brilho ou distorção.
- `cream`/`night` são transparentes; `on-*` têm fundo.
- **Cor no app = acento do usuário** (Dan, 2026-12-29): a marca
  parada é cream/neutra e o cristal da animação carrega a cor do
  acento escolhido em Settings (`src/accent.js`). Não há vermelho
  fixo em nenhuma superfície do app — `#FB3640` é só o acento
  Imperial Red, uma das opções. Quem quiser a animação em outra
  cor troca o acento; variantes de animação por acento além do
  parâmetro de cor são um pedido novo para o autor da logo.
- **Ícone do app/tray é neutro** (`svg/hundy-app-icon-neutral.svg`,
  gerado por `scripts/generate-app-icons.py`): cream com troféu
  night. Raster não recolore em runtime, então o ícone embarcado
  não finge um acento. O ícone vermelho do kit
  (`hundy-app-icon.*`, `hundy-avatar.*`) fica para
  marketing/avatar, onde a cor é escolha editorial.
- **Movimento reduzido:** mostrar o quadro final; tray parado no
  quadro 000; burn com `REDUCED=1`.
- As cores das animações são para fundo escuro.

## Onde a marca vive no app

- **Sidebar:** lockup marca + wordmark HUNDY alinhados.
  Entrance curta uma vez ao abrir
  (`src/hundy-motion.js` + `src/motion.js`), cristal na cor do
  acento atual, reagindo à troca de acento; reduced motion =
  quadro final estático.
- **Titlebar:** só o texto HUNDY, sem marca, branco no grupo
  `mix-blend-mode: difference` (inverte sobre a arte).
- **Ícones:** `src-tauri/icons/` neutros; o tray herda o ícone
  via `app.default_window_icon()` (`src-tauri/src/lib.rs`). Os
  `ico/hundy-tray-*.ico` dedicados estão aqui para quando valer
  ligar um ícone de tray próprio (exige feature `image-png` do
  Tauri ou RGBA cru embutido — não ligado para não arriscar o
  build Rust).
- **Site:** `site/assets/logo.svg` é o ícone neutro (header,
  footer e favicon coerentes, inclusive nas páginas legais
  geradas).
- **Installer:** bitmaps neutros cream/night com a marca,
  gerados por `scripts/generate-installer-assets.py`.

## Arquivos aqui (seleção, não o kit inteiro)

- `svg/` — marca (cream/night/on-night/on-cream), lockup
  horizontal (cream/night/on-night), stacked cream, wordmark
  cream, app icon e avatar do kit, app icon neutro.
- `png/` — app icon, avatar, lockup horizontal
  (cream/night/on-night), marca (cream/night/on-night),
  stacked cream. Lockups em 2048px, marca/ícone em 1024px.
- `ico/` — app do kit (16–256) e tray cream/night (16–48).
- `motion/hundy-motion.js` — `draw(ctx, w, h, segundos, modo,
  accentHex)`: `open`, `entrance`, `unlock`, `loading`, `burn`,
  `tray`. O parâmetro de cor é o acento; sem ele, vale o último
  usado (padrão Ultraviolet, o acento padrão do app). Cópia
  idêntica à de `src/hundy-motion.js` — mexer numa, mexer na
  outra.

O kit completo (146 arquivos: todas as combinações de cor,
quadros do tray, `burn-signature.mov`, páginas de demonstração)
não foi despejado no repo; o original fica com o Dan
(`hundy-final.zip`). Pedir variantes novas (por acento, tray
dedicado, burn/loading em outras cores) é com o autor da logo.
