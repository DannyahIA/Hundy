/* Hundy official site analytics — consent first, PostHog after.
 *
 * Nothing here talks to PostHog before an explicit yes: the SDK
 * script is only injected after consent is granted (or was granted
 * on a previous visit). Declining stores only the choice itself,
 * in localStorage, and sends zero requests. The choice can be
 * changed any time from "Cookie settings" in the footer; revoking
 * opts out, clears PostHog storage and reloads so no SDK remains.
 *
 * Same PostHog project as the desktop app on purpose: one funnel
 * from site visit to download to app_opened. Every site event
 * carries surface=website so app and site never mix in insights.
 * The key is the public ingest key (send-only), same as the app.
 */
(function () {
  'use strict';

  var POSTHOG_KEY = 'phc_o7722xNbTQPs4XNQUAbaRKUdcrzEr3NpWwgrEuAXfwyk';
  var API_HOST = 'https://us.i.posthog.com';
  var UI_HOST = 'https://us.posthog.com';
  var SDK_URL = 'https://us-assets.i.posthog.com/static/array.js';
  var CONSENT_KEY = 'hundy-site-consent';
  var CONSENT_VERSION = 1;

  var COPY = {
    en: {
      title: 'Cookies on this site',
      body: 'With your permission, PostHog measures how this site is ' +
        'used: page views, clicks (heatmap) and masked session replay ' +
        '(text and inputs hidden). Nothing loads before you choose, ' +
        'and declining changes nothing about the site.',
      accept: 'Accept',
      decline: 'Decline',
      privacy: 'Privacy Policy',
      settings: 'Cookie settings',
      currentOn: 'Currently: accepted.',
      currentOff: 'Currently: declined.'
    },
    'pt-BR': {
      title: 'Cookies neste site',
      body: 'Com sua permissão, o PostHog mede como este site é usado: ' +
        'visualizações de página, cliques (mapa de calor) e replay de ' +
        'sessão mascarado (texto e campos ocultos). Nada carrega antes ' +
        'da sua escolha, e recusar não muda nada no site.',
      accept: 'Aceitar',
      decline: 'Recusar',
      privacy: 'Política de Privacidade',
      settings: 'Configurações de cookies',
      currentOn: 'Agora: aceito.',
      currentOff: 'Agora: recusado.'
    }
  };

  function lang() {
    var saved = null;
    try { saved = localStorage.getItem('hundy-site-language'); } catch (e) {}
    var candidate = saved || document.documentElement.lang ||
      navigator.language || 'en';
    return String(candidate).toLowerCase().indexOf('pt') === 0
      ? 'pt-BR' : 'en';
  }

  function readConsent() {
    try {
      var raw = localStorage.getItem(CONSENT_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (parsed && parsed.v === CONSENT_VERSION &&
          (parsed.choice === 'granted' || parsed.choice === 'denied')) {
        return parsed.choice;
      }
    } catch (e) {}
    return null;
  }

  function storeConsent(choice) {
    try {
      localStorage.setItem(CONSENT_KEY, JSON.stringify({
        v: CONSENT_VERSION, choice: choice, at: new Date().toISOString()
      }));
    } catch (e) {}
  }

  function privacyHref() {
    return /privacy\.html$/.test(location.pathname)
      ? '#cookies-e-armazenamento-local' : 'privacy.html';
  }

  /* ---- banner ---------------------------------------------------- */

  var banner = null;

  function bannerCss() {
    if (document.getElementById('hundy-consent-css')) return;
    var style = document.createElement('style');
    style.id = 'hundy-consent-css';
    style.textContent =
      '.hundy-consent{position:fixed;left:0;right:0;bottom:0;z-index:40;' +
      'background:#0C100E;color:#F4F2EC;border-top:2px solid #F4F2EC;' +
      'font:15px/1.55 Inter,system-ui,sans-serif}' +
      '.hundy-consent .hc-wrap{max-width:1200px;margin:0 auto;' +
      'padding:20px 24px;display:flex;gap:24px;align-items:center;' +
      'flex-wrap:wrap}' +
      '.hundy-consent .hc-text{flex:1 1 420px;min-width:260px}' +
      '.hundy-consent h2{font-family:Anton,Inter,sans-serif;' +
      'text-transform:uppercase;font-weight:400;font-size:24px;' +
      'line-height:1;margin:0 0 8px}' +
      '.hundy-consent p{margin:0;color:#A8B0A9;max-width:62ch}' +
      '.hundy-consent a{color:#CE7BFF;text-underline-offset:3px}' +
      '.hundy-consent .hc-actions{display:flex;gap:12px;flex-wrap:wrap}' +
      '.hundy-consent button{appearance:none;cursor:pointer;' +
      'background:transparent;color:#F4F2EC;border:1px solid #F4F2EC;' +
      'border-radius:2px;font:700 15px Inter,system-ui,sans-serif;' +
      'padding:12px 28px;min-width:140px}' +
      '.hundy-consent button:hover{background:#B84BF0;color:#0A0510;' +
      'border-color:#B84BF0}' +
      '.hundy-consent button:focus-visible{outline:2px solid #F4F2EC;' +
      'outline-offset:2px}' +
      '.hundy-consent .hc-current{font-size:13px;margin-top:6px}';
    document.head.appendChild(style);
  }

  function renderBanner() {
    if (!banner) return;
    var copy = COPY[lang()];
    var choice = readConsent();
    banner.setAttribute('aria-label', copy.title);
    banner.querySelector('[data-hc="title"]').textContent = copy.title;
    banner.querySelector('[data-hc="body"]').textContent = copy.body;
    banner.querySelector('[data-hc="accept"]').textContent = copy.accept;
    banner.querySelector('[data-hc="decline"]').textContent = copy.decline;
    var link = banner.querySelector('[data-hc="privacy"]');
    link.textContent = copy.privacy;
    link.href = privacyHref();
    var current = banner.querySelector('[data-hc="current"]');
    current.textContent = choice === 'granted' ? copy.currentOn
      : choice === 'denied' ? copy.currentOff : '';
    current.hidden = !choice;
  }

  function showBanner() {
    bannerCss();
    if (!banner) {
      banner = document.createElement('section');
      banner.className = 'hundy-consent';
      banner.setAttribute('role', 'region');
      banner.innerHTML =
        '<div class="hc-wrap"><div class="hc-text">' +
        '<h2 data-hc="title"></h2><p data-hc="body"></p>' +
        '<p class="hc-current" data-hc="current" hidden></p>' +
        '<p><a data-hc="privacy" href="privacy.html"></a></p></div>' +
        '<div class="hc-actions">' +
        '<button type="button" data-hc="decline"></button>' +
        '<button type="button" data-hc="accept"></button>' +
        '</div></div>';
      banner.querySelector('[data-hc="accept"]')
        .addEventListener('click', function () { decide('granted'); });
      banner.querySelector('[data-hc="decline"]')
        .addEventListener('click', function () { decide('denied'); });
      document.body.appendChild(banner);
    }
    renderBanner();
    banner.hidden = false;
  }

  function hideBanner() {
    if (banner) banner.hidden = true;
  }

  /* ---- PostHog, only after consent ------------------------------- */

  var posthogReady = false;
  var queued = [];

  function capture(event, properties) {
    if (readConsent() !== 'granted') return;
    if (posthogReady && window.posthog) {
      window.posthog.capture(event, properties || {});
    } else {
      queued.push([event, properties || {}]);
    }
  }

  function loadPostHog() {
    if (posthogReady || document.getElementById('hundy-posthog-sdk')) return;
    var script = document.createElement('script');
    script.id = 'hundy-posthog-sdk';
    script.src = SDK_URL;
    script.async = true;
    script.onload = function () {
      if (!window.posthog || readConsent() !== 'granted') return;
      window.posthog.init(POSTHOG_KEY, {
        api_host: API_HOST,
        ui_host: UI_HOST,
        autocapture: { capture_copied_text: false },
        capture_pageview: false, /* captured below, after register */
        capture_pageleave: true,
        capture_heatmaps: true,
        enable_heatmaps: true,
        disable_session_recording: false,
        enable_recording_console_log: false,
        disable_surveys: true,
        capture_exceptions: false,
        person_profiles: 'identified_only',
        session_recording: {
          maskAllInputs: true,
          maskTextSelector: '*',
          recordCrossOriginIframes: false
        },
        loaded: function (posthog) {
          posthog.register({
            surface: 'website',
            site_language: lang()
          });
          posthogReady = true;
          posthog.capture('$pageview');
          queued.splice(0).forEach(function (item) {
            posthog.capture(item[0], item[1]);
          });
        }
      });
    };
    document.head.appendChild(script);
  }

  function clearPostHogStorage() {
    [localStorage, sessionStorage].forEach(function (store) {
      try {
        Object.keys(store).forEach(function (key) {
          if (/^(ph_|__ph|posthog)/i.test(key)) store.removeItem(key);
        });
      } catch (e) {}
    });
    document.cookie.split(';').forEach(function (pair) {
      var name = pair.split('=')[0].trim();
      if (!/^(ph_|__ph|posthog)/i.test(name)) return;
      ['/', location.pathname].forEach(function (path) {
        document.cookie = name + '=; Max-Age=0; path=' + path +
          '; SameSite=Lax';
      });
    });
  }

  function decide(choice) {
    var previous = readConsent();
    storeConsent(choice);
    hideBanner();
    if (choice === 'granted') {
      loadPostHog();
      capture('site_consent_granted', { placement: 'cookie_banner' });
      return;
    }
    if (previous === 'granted') {
      /* Revoking: stop everything, wipe PostHog storage, reload so
         the SDK is gone and nothing else can be sent. */
      if (window.posthog) {
        try { window.posthog.stopSessionRecording(); } catch (e) {}
        try { window.posthog.opt_out_capturing(); } catch (e) {}
      }
      clearPostHogStorage();
      location.reload();
    }
  }

  /* ---- named download / CTA events ------------------------------- */

  function placementOf(el) {
    if (el.dataset && el.dataset.placement) return el.dataset.placement;
    if (el.closest('header')) return 'header';
    if (el.closest('.hero')) return 'hero';
    if (el.closest('.download')) return 'download_section';
    if (el.closest('footer')) return 'footer';
    if (el.closest('.official')) return 'official_banner';
    return 'page';
  }

  document.addEventListener('click', function (event) {
    if (readConsent() !== 'granted') return;
    var el = event.target.closest('a, button');
    if (!el || el.closest('.hundy-consent')) return;
    var href = el.getAttribute('href') || '';
    var base = {
      placement: placementOf(el),
      site_language: lang(),
      page_path: location.pathname
    };
    if (/github\.com\/DannyahIA\/Hundy\/releases\/(latest|download)/.test(href)) {
      capture('download_clicked', base);
    } else if (el.dataset && el.dataset.lang) {
      base.cta = 'language_switch';
      base.target_language = el.dataset.lang;
      capture('cta_clicked', base);
    } else if (el.dataset && el.dataset.cta) {
      base.cta = el.dataset.cta;
      capture('cta_clicked', base);
    } else if (/github\.com\/DannyahIA\/Hundy\/?$/.test(href)) {
      base.cta = 'github_repo';
      capture('cta_clicked', base);
    } else if (/releases\/?$/.test(href)) {
      base.cta = 'releases';
      capture('cta_clicked', base);
    } else if (/terms\.html$/.test(href)) {
      base.cta = 'terms';
      capture('cta_clicked', base);
    } else if (/privacy\.html$/.test(href)) {
      base.cta = 'privacy';
      capture('cta_clicked', base);
    } else if (href.charAt(0) === '#') {
      base.cta = 'anchor_' + href.slice(1).replace(/[^a-z0-9_-]/gi, '');
      capture('cta_clicked', base);
    }
  }, true);

  /* ---- footer entry point + language following ------------------- */

  function wireSettingsLinks() {
    document.querySelectorAll('[data-cookie-settings]')
      .forEach(function (el) {
        el.textContent = COPY[lang()].settings;
        if (!el.dataset.hcWired) {
          el.dataset.hcWired = '1';
          el.addEventListener('click', function (event) {
            event.preventDefault();
            showBanner();
          });
        }
      });
  }

  new MutationObserver(function () {
    renderBanner();
    wireSettingsLinks();
  }).observe(document.documentElement,
    { attributes: true, attributeFilter: ['lang'] });

  function start() {
    wireSettingsLinks();
    var choice = readConsent();
    if (choice === 'granted') {
      loadPostHog();
    } else if (choice === null &&
               !navigator.globalPrivacyControl &&
               navigator.doNotTrack !== '1') {
      showBanner();
    }
    /* denied, or GPC/DNT with no stored choice: no banner, no SDK,
       zero PostHog requests. Footer link can still open the banner
       and an explicit accept there overrides the signal. */
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
