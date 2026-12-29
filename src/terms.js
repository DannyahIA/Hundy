/* Terms must be accepted before any server feature. The local diary never asks. */
(() => {
  const KEY = 'hundy.terms', VERSION = '2026-12-29.1';
  const accepted = () => { try { return localStorage.getItem(KEY) === VERSION; } catch { return false; } };
  /* Complete text, generated from docs/TERMS.md into
     src/legal-text.js -- never a summary. */
  const blocks = () => window.SPLegal?.terms || [];
  let pending = null, declined = false;
  function ask(force) {
    if (accepted()) return Promise.resolve(true);
    if (declined && !force) return Promise.resolve(false);
    return (pending ||= window.SPDialog.openLegal({
      title: 'Terms of Use',
      blocks: blocks(),
      actions: [
        { label: 'Decline', value: 'no' },
        { label: 'Accept', value: 'yes' },
      ],
    }).then((value) => {
      const yes = value === 'yes';
      const wasAccepted = accepted();
      try { if (yes) localStorage.setItem(KEY, VERSION); } catch {}
      if (yes && !wasAccepted) window.SPAnalytics?.track('terms_accepted');
      declined = !yes;
      pending = null;
      return yes;
    }));
  }
  /* Read-only view for Settings > About: same complete text as
     the consent gate, no acceptance state touched. */
  function show() {
    window.SPDialog.openLegal({
      title: 'Terms of Use',
      blocks: blocks(),
      actions: [{ label: 'Close', value: 'close' }],
    });
  }
  window.SPTerms = { ask, accepted, show };
})();
