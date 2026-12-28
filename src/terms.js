/* Terms must be accepted before any server feature. The local diary never asks. */
(() => {
  const KEY = 'savepoint.terms', VERSION = '2026-12-27.2';
  const accepted = () => { try { return localStorage.getItem(KEY) === VERSION; } catch { return false; } };
  const TEXT = [
    ['Who runs it', 'Savepoint is maintained by Daniel Tavares, an individual.'],
    ['Account sync', 'Signed out, your diary, shelf and clips stay on your PC. Signing in with Discord turns on private sync automatically: diary and shelf metadata (game, rating, review, dates, platform) upload to your account on Supabase and merge across your devices. Clip and screenshot files and their local paths never sync. The synced copy is private, only you can read it; syncing publishes nothing.'],
    ['Switching accounts', 'The local diary belongs to this PC, and signing out does not erase it. Signing in with a different account here warns first: continuing merges this PC’s diary and shelf into that account. Do not sign in with someone else’s account on a PC holding your diary.'],
    ['Sharing', 'The community only receives what you share, including automatic sharing under the default audience you chose. If you link a Discord channel, the bot posts only shared entries there; messages already posted to Discord are not recalled when you delete a post or account. Public posts also feed game-page averages and counts, computed from public posts only.'],
    ['Your content', 'You keep your rights. You allow Savepoint to show shared content to the audience you chose, post it via the bot to channels you linked, and count public posts in game-page aggregates, for as long as it stays shared.'],
    ['IGDB catalog', 'Optional catalog search uses your own free Twitch/IGDB keys, stored only on this PC and sent only to Twitch/IGDB with your search terms. Keep your Client Secret private.'],
    ['Rules', 'No illegal content, harassment, spam or material you may not share. Mark spoilers. Content and accounts that break these rules may be removed. You can report and block people.'],
    ['Deleting', 'Deleting a diary or shelf entry removes it from your devices, leaving only a content-cleared marker so the deletion propagates. A deleted shared post leaves the feed at once and can be restored for 7 days, then it is removed from the server. You can delete your account and server data, including the synced copy, in Settings; your local diary stays.'],
    ['No warranty', 'Provided as is. Back up your diary and clips; sync is not a backup.'],
    ['Age', 'Not for children under 13. Under 18 needs a guardian’s consent.'],
    ['Privacy', 'Account data lives with Supabase (Americas) and Discord, outside your PC and possibly outside your country. Anonymous usage stats (PostHog, US) are off unless you turn them on. Full policy: docs/PRIVACY.md in the repository.'],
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
  /* Read-only view for Settings > About: same text as the consent
     gate, no acceptance state touched. */
  function show() {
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
    row.innerHTML = '<button class="btn btn-ghost" value="close">Close</button>';
    d.append(row);
    d.onclose = () => d.remove();
    document.body.append(d);
    d.showModal();
  }
  window.SPTerms = { ask, accepted, show };
})();
