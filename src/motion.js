/* Presentation only: tab ink, stagger, cover tilt. The old
   "last ending" banner that lived here was removed 2026-12-27:
   the Diary hero in app.js carries that information now, and the
   banner only repeated it below the poster. */
(() => {
  /* Logo animations (brand kit, docs/brand/LEIAME.md; Dan,
     2026-12-29: only the logo animations, the rest of the app
     stays as it was). Every mode of src/hundy-motion.js wired
     where the logo already lives, crystal in the user's accent
     read fresh every frame, settled mark cream, no fixed red:
       open     -- full-window opening on a visible cold start
                   (skip on click/key; an autostarted, minimized
                   launch never shows it, and restoring from the
                   tray does not replay it);
       entrance -- sidebar lockup mark, right after the opening
                   (or on its own when there is no opening), and
                   once as a preview when the accent changes;
       unlock   -- sidebar mark when a finished game lands in
                   the diary (the celebrate toast);
       loading  -- mark looping inside each loading state while
                   it is on screen.
     Reduced motion: no opening, final frame static everywhere.
     The tray frames animate in Rust while recording
     (src-tauri/src/lib.rs); burn stays unwired -- the approved
     score seal already signs the clip and the kit's burn movie
     is fixed red against the user's accent. */
  const logoCanvas = document.getElementById('logoCanvas');
  if (logoCanvas && window.HundyMotion) {
    const ctx = logoCanvas.getContext('2d');
    const still = () => window.SPMotion
      ? window.SPMotion.reduced()
      : matchMedia('(prefers-reduced-motion: reduce)').matches;
    const accentHex = () => window.SPAccent
      ? window.SPAccent.current().hex : undefined;
    const FINAL_T = 2; /* entrance is settled well before this */
    let raf = 0;
    let interacted = false;
    let busy = false; /* a sidebar animation is running */
    const drawFinal = () => window.HundyMotion.draw(
      ctx, logoCanvas.width, logoCanvas.height, FINAL_T, 'entrance', accentHex());
    const playLogo = (mode, seconds) => {
      cancelAnimationFrame(raf);
      if (still()) { drawFinal(); return; }
      busy = true;
      let start = 0;
      const frame = (now) => {
        if (!start) start = now;
        const t = (now - start) / 1000;
        window.HundyMotion.draw(
          ctx, logoCanvas.width, logoCanvas.height, t, mode, accentHex());
        if (t < seconds) raf = requestAnimationFrame(frame);
        else { busy = false; drawFinal(); }
      };
      raf = requestAnimationFrame(frame);
    };
    const playEntrance = () => playLogo('entrance', 1.3);
    logoCanvas.closest('.brand')?.addEventListener('pointerenter', () => {
      if (!busy) playLogo('hover', 0.9);
    });

    /* End of the opening: the trophy flies from the middle of the
       splash to its place in the sidebar and celebrates there. */
    const OPENING_END = 5; /* seconds: the opening has settled */
    const handOff = (splash, sctx, accent) => {
      const w = innerWidth, h = innerHeight;
      const u = Math.min(w * 0.6, h * 0.44) / 96;
      window.HundyMotion.draw(sctx, w, h, OPENING_END, 'open', accent);
      const target = logoCanvas.getBoundingClientRect();
      const land = () => {
        logoCanvas.style.visibility = '';
        splash.remove();
        playLogo('unlock', 1.8);
      };
      splash.classList.add('is-leaving');
      if (!target.width) { setTimeout(land, 320); return; }
      /* Same framing as the sidebar canvas (150 units wide), so
         the flying copy lands pixel on pixel. */
      const size = 150 * u;
      const left = w / 2 - size / 2;
      const top = h * 0.39 - size / 2;
      const d = Math.min(window.devicePixelRatio || 1, 2);
      const flyer = document.createElement('canvas');
      flyer.className = 'logo-flyer';
      flyer.width = flyer.height = Math.round(size * d);
      Object.assign(flyer.style, {
        left: left + 'px', top: top + 'px', width: size + 'px', height: size + 'px',
      });
      window.HundyMotion.draw(
        flyer.getContext('2d'), flyer.width, flyer.height, FINAL_T, 'entrance', accent);
      document.body.appendChild(flyer);
      sctx.fillStyle = '#000F08'; /* no ghost under the flying copy */
      sctx.fillRect(w / 2 - 48 * u, h * 0.39 - 48 * u, 96 * u, 87 * u);
      const done = () => { flyer.remove(); land(); };
      flyer.animate(
        [
          { transform: 'translate(0, 0) scale(1)' },
          { transform: 'translate(' + (target.left - left) + 'px, ' +
              (target.top - top) + 'px) scale(' + target.width / size + ')' },
        ],
        { duration: 750, easing: 'cubic-bezier(.65,-0.15,.25,1.1)', fill: 'forwards' },
      ).finished.then(done, done);
    };

    /* Opening: only a cold start the user can see. The main
       window starts hidden and Rust shows it on a normal launch,
       so a short grace waits for visibility; still hidden after
       it means autostart minimized to the tray -- no opening
       then, and none when the tray later restores the window. */
    let openingDone = false;
    const playOpening = () => {
      if (openingDone) return;
      /* No purple flash (Dan, 2026-12-29): with no mirrored accent
         the splash waits for settings to land (accent-changed)
         instead of painting the default and swapping mid-open.
         The window ground shows meanwhile; a short cap keeps a
         settings failure from eating the opening entirely. */
      if (window.SPAccent && !window.SPAccent.known() && !still()) {
        openingDone = true;
        let started = false;
        const begin = () => {
          if (started) return;
          started = true;
          removeEventListener('hundy:accent-changed', begin);
          openingDone = false;
          playOpening();
        };
        addEventListener('hundy:accent-changed', begin);
        setTimeout(begin, 700);
        return;
      }
      openingDone = true;
      if (still()) { drawFinal(); return; }
      /* Freeze the opening colour for the whole splash: even if
         settings land mid-animation with a different accent
         (stale mirror, first run), the splash never changes
         colour halfway through. The app behind it takes the
         settings accent; the entrance after the splash reads
         it fresh. */
      const openingAccent = accentHex();
      const splash = document.createElement('div');
      splash.className = 'logo-opening';
      splash.setAttribute('aria-hidden', 'true');
      const canvas = document.createElement('canvas');
      splash.appendChild(canvas);
      document.body.appendChild(splash);
      logoCanvas.style.visibility = 'hidden';
      const sctx = canvas.getContext('2d');
      const size = () => {
        const d = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(innerWidth * d);
        canvas.height = Math.round(innerHeight * d);
        sctx.setTransform(d, 0, 0, d, 0, 0);
      };
      size();
      addEventListener('resize', size);
      let sraf = 0;
      let start = 0;
      let dismissed = false;
      const dismiss = () => {
        if (dismissed) return;
        dismissed = true;
        cancelAnimationFrame(sraf);
        removeEventListener('resize', size);
        handOff(splash, sctx, openingAccent);
      };
      const frame = (now) => {
        if (!start) start = now;
        const t = (now - start) / 1000;
        window.HundyMotion.draw(
          sctx, innerWidth, innerHeight, t, 'open', openingAccent);
        if (t < OPENING_END) sraf = requestAnimationFrame(frame);
        else dismiss();
      };
      sraf = requestAnimationFrame(frame);
      splash.addEventListener('pointerdown', dismiss, { once: true });
      addEventListener('keydown', dismiss, { once: true });
    };
    if (!document.hidden) {
      playOpening();
    } else {
      drawFinal();
      const grace = setTimeout(() => { openingDone = true; }, 1500);
      document.addEventListener('visibilitychange', function onVis() {
        if (document.hidden) return;
        document.removeEventListener('visibilitychange', onVis);
        clearTimeout(grace);
        playOpening();
      });
    }

    addEventListener('pointerdown', () => { interacted = true; }, { once: true });
    addEventListener('keydown', () => { interacted = true; }, { once: true });
    addEventListener('hundy:accent-changed', () => {
      if (interacted) playEntrance();
      else if (still()) drawFinal();
    });

    /* Unlock: a finished game kept -- the celebrate toast is the
       signal, the sidebar mark does the celebrating. */
    const toastRegion = document.getElementById('toastRegion');
    if (toastRegion) {
      new MutationObserver((records) => {
        for (const record of records) {
          for (const node of record.addedNodes) {
            if (node.classList?.contains('is-celebrate')) {
              playLogo('unlock', 1.8);
            }
          }
        }
      }).observe(toastRegion, { childList: true });
    }

    /* Loading: the mark loops inside each loading state, only
       while that state is actually on screen. */
    document.querySelectorAll('.loading-state').forEach((host) => {
      const canvas = document.createElement('canvas');
      canvas.className = 'logo-loading';
      canvas.width = 144;
      canvas.height = 144;
      canvas.setAttribute('aria-hidden', 'true');
      host.prepend(canvas);
      const lctx = canvas.getContext('2d');
      let lraf = 0;
      let start = 0;
      const frame = (now) => {
        if (!start) start = now;
        window.HundyMotion.draw(
          lctx, canvas.width, canvas.height,
          (now - start) / 1000, 'loading', accentHex());
        lraf = requestAnimationFrame(frame);
      };
      const sync = () => {
        const visible = !host.hidden && host.offsetParent !== null;
        if (visible && !lraf) {
          if (still()) {
            window.HundyMotion.draw(
              lctx, canvas.width, canvas.height, 0, 'loading', accentHex());
          } else {
            start = 0;
            lraf = requestAnimationFrame(frame);
          }
        } else if (!visible && lraf) {
          cancelAnimationFrame(lraf);
          lraf = 0;
        }
      };
      new MutationObserver(sync).observe(host, {
        attributes: true, attributeFilter: ['hidden', 'class'],
      });
      sync();
    });
  }

  const tabs = document.querySelector('.tabs');
  const ink = () => {
    const a = tabs?.querySelector('.is-active');
    if (!a) return;
    tabs.style.setProperty('--ink-w', a.offsetWidth + 'px');
    tabs.style.setProperty('--ink-x', a.offsetLeft + 'px');
  };
  if (tabs) {
    new MutationObserver(ink).observe(tabs, { subtree: true, childList: true, characterData: true, attributeFilter: ['class'] });
    addEventListener('resize', ink);
    document.fonts?.ready?.then(ink).catch(() => {});
  }

  document.querySelectorAll('.cover-grid').forEach((grid) => {
    const index = () => [...grid.children].forEach((c, i) => c.style.setProperty('--i', Math.min(i, 14)));
    new MutationObserver(index).observe(grid, { childList: true });
    index();
  });

  addEventListener('pointermove', (e) => {
    const card = e.target.closest?.('.card');
    const still = window.SPMotion
      ? window.SPMotion.reduced()
      : matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!card || still) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty('--ry', ((e.clientX - r.left) / r.width - .5) * 10 + 'deg');
    card.style.setProperty('--rx', (.5 - (e.clientY - r.top) / r.height) * 8 + 'deg');
  });
  addEventListener('pointerout', (e) => {
    const card = e.target.closest?.('.card');
    if (!card || card.contains(e.relatedTarget)) return;
    card.style.removeProperty('--rx');
    card.style.removeProperty('--ry');
  });

})();
