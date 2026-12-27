/* Terms must be accepted before any server feature. The local diary never asks. */
(() => {
  const KEY = 'savepoint.terms', VERSION = '2026-12-27';
  const accepted = () => { try { return localStorage.getItem(KEY) === VERSION; } catch { return false; } };
  const TEXT = [
    ['Who runs it', 'Savepoint is maintained by Daniel Tavares, an individual.'],
    ['Optional community', 'Your diary and full clips stay on your PC. The community only receives what you share, including automatic sharing if you turn it on.'],
    ['Your content', 'You keep your rights. You allow Savepoint to show shared content to the audience you chose, for as long as it stays shared.'],
    ['Rules', 'No illegal content, harassment, spam or material you may not share. Mark spoilers. Content and accounts that break these rules may be removed. You can report and block people.'],
    ['Deleting', 'A deleted shared post leaves the feed at once and can be restored for 7 days, then it is removed from the server. You can delete your account in Settings.'],
    ['No warranty', 'Provided as is. Back up your diary and clips.'],
    ['Age', 'Not for children under 13. Under 18 needs a guardian’s consent.'],
    ['Privacy', 'Data lives with Supabase and Discord, outside your PC and possibly outside your country. Full policy: docs/PRIVACY.md in the repository.'],
  ];
  let pending = null, declined = false;
  function ask(force) {
    if (accepted()) return Promise.resolve(true);
    if (declined && !force) return Promise.resolve(false);
    return (pending ||= new Promise((resolve) => {
      const d = document.createElement('dialog');
      d.className = 'legal';
      const h = document.createElement('h2');
      h.textContent = 'Terms of Use';
      d.append(h);
      TEXT.forEach(([title, body]) => {
        const p = document.createElement('p'), b = document.createElement('strong');
        b.textContent = title + '. ';
        p.append(b, body);
        d.append(p);
      });
      const row = document.createElement('form');
      row.method = 'dialog';
      row.innerHTML = '<button class="btn btn-ghost" value="no">Decline</button><button class="btn btn-ghost" value="yes">Accept</button>';
      d.append(row);
      d.onclose = () => {
        const yes = d.returnValue === 'yes';
        const wasAccepted = accepted();
        try { if (yes) localStorage.setItem(KEY, VERSION); } catch {}
        if (yes && !wasAccepted) window.SPAnalytics?.track('terms_accepted');
        declined = !yes;
        pending = null;
        d.remove();
        resolve(yes);
      };
      document.body.append(d);
      d.showModal();
    }));
  }
  window.SPTerms = { ask, accepted };
})();
