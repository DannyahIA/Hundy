/* Discord bot linking (Settings) + notify client.
   Flow: signed-in user generates a short link code here, runs
   `/hundy link code:XXXXXX` in the Discord channel they want,
   the discord-interactions Edge Function consumes the code and
   stores the guild/channel link. Sharing an ending then asks the
   discord-notify Edge Function to post the embed — the bot token
   lives only as a server secret, never in this app.
   Only explicitly shared endings are announced; the private diary
   and account sync never reach Discord. See docs/DISCORD-BOT.md. */
(() => {
  'use strict';
  const cfg = window.SUPABASE || {};
  const NOTIFY_KEY = 'hundy.discord_notify';

  const load = () => {
    try {
      const s = JSON.parse(localStorage.getItem('hundy.session'));
      return s && typeof s.access === 'string' ? s : null;
    } catch { return null; }
  };
  const userId = (s) => {
    try {
      return JSON.parse(atob(s.access.split('.')[1]
        .replace(/-/g, '+').replace(/_/g, '/'))).sub || null;
    } catch { return null; }
  };
  const configured = () => Boolean(cfg.url && cfg.key);
  const notifyEnabled = () => {
    try { return localStorage.getItem(NOTIFY_KEY) !== 'off'; } catch { return true; }
  };

  async function call(path, { method = 'GET', body, headers = {} } = {}) {
    if (!configured() || !load()) throw new Error('signed-out');
    const s = await window.HundySession.fresh();
    const res = await fetch(cfg.url + path, {
      method, signal: AbortSignal.timeout(12000),
      headers: {
        apikey: cfg.key, Authorization: 'Bearer ' + s.access,
        'Content-Type': 'application/json', ...headers,
      },
      body: body && JSON.stringify(body),
    });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { /* status only */ }
    if (!res.ok) {
      const err = new Error(data?.message || ('Server refused (' + res.status + ')'));
      err.status = res.status;
      err.code = data?.code || '';
      throw err;
    }
    return data;
  }

  const missingMigration = (e) =>
    e?.code === 'PGRST205' || e?.code === '42P01' ||
    /discord_links|discord_link_codes/.test(String(e?.message || ''));

  /* Called after an explicit share. Fire-and-forget: a Discord
     failure never fails the share itself. */
  async function notify(payload) {
    if (!notifyEnabled() || !configured() || !load()) return { skipped: true };
    try {
      const data = await call('/functions/v1/discord-notify', {
        method: 'POST', body: payload || {},
      });
      return data || { ok: true };
    } catch (e) {
      console.warn('[discord-bot] notify failed', e?.message || e);
      return { error: e?.message || String(e) };
    }
  }

  function mount() {
    const box = document.getElementById('discordBotMount');
    if (!box) return;
    box.textContent = '';
    const el = (tag, text, cls) => Object.assign(document.createElement(tag),
      { textContent: text || '', className: cls || '' });
    const status = el('p', '', 'settings-card-text');
    status.setAttribute('role', 'status');

    if (!configured()) {
      box.append(el('p', 'Community is not configured in this build, so the bot cannot link yet.', 'settings-card-text'));
      return;
    }
    if (!load()) {
      box.append(el('p', 'Sign in with Discord (Account above) to link a channel.', 'settings-card-text'));
      return;
    }

    const toggleRow = el('label', '', 'settings-toggle');
    const toggle = document.createElement('input');
    toggle.type = 'checkbox';
    toggle.checked = notifyEnabled();
    toggle.onchange = () => {
      window.SPSettings?.saving();
      let persisted = true;
      try { localStorage.setItem(NOTIFY_KEY, toggle.checked ? 'on' : 'off'); }
      catch { persisted = false; }
      window.SPAnalytics?.track('settings_changed', { setting: 'discord_notify' });
      if (persisted) window.SPSettings?.saved();
      else window.SPSettings?.error('Discord announce applies now, but could not be saved on this PC.');
    };
    toggleRow.append(toggle, el('span', 'Announce shared endings in linked channels'));
    box.append(toggleRow);

    const list = el('div');
    const codeBtn = el('button', 'Generate link code', 'btn btn-ghost btn-small');
    codeBtn.type = 'button';
    const codeOut = el('p', '', 'settings-card-text');
    codeBtn.onclick = async () => {
      codeBtn.disabled = true;
      try {
        const s = load();
        const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
        const bytes = crypto.getRandomValues(new Uint8Array(6));
        const code = [...bytes].map((b) => alphabet[b % alphabet.length]).join('');
        await call('/rest/v1/discord_link_codes', {
          method: 'POST',
          body: {
            code, owner: userId(s),
            expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
          },
        });
        codeOut.textContent = 'In the Discord channel you want, run:  /hundy link code:' +
          code + '   (valid 15 minutes, one use)';
        status.textContent = '';
      } catch (e) {
        status.textContent = missingMigration(e)
          ? 'Run supabase/012_discord_bot_media.sql in the Supabase SQL editor first.'
          : 'Could not create a link code. Try again when online.';
      } finally { codeBtn.disabled = false; }
    };
    const row = el('div', '', 'settings-clips-row');
    row.append(codeBtn);
    box.append(list, row, codeOut, status);

    (async () => {
      try {
        const links = await call(
          '/rest/v1/discord_links?select=id,guild_name,channel_name,active&active=eq.true&order=created_at.asc');
        list.textContent = '';
        if (Array.isArray(links) && links.length) {
          /* Link creation happens server-side (slash command); the
             first time this device sees an active link is the
             client-side completion signal, counted once. */
          try {
            if (!localStorage.getItem('hundy.discord_linked_counted')) {
              localStorage.setItem('hundy.discord_linked_counted', '1');
              window.SPAnalytics?.track('discord_bot_linked');
            }
          } catch { /* ignore */ }
        }
        if (!Array.isArray(links) || !links.length) {
          list.append(el('p', 'No channel linked yet.', 'settings-card-text'));
          return;
        }
        links.forEach((link) => {
          const item = el('div', '', 'settings-clips-row');
          item.append(el('span',
            (link.guild_name || 'Discord server') + ' · #' +
            (link.channel_name || 'channel')));
          const off = el('button', 'Unlink', 'btn btn-ghost btn-small');
          off.type = 'button';
          off.onclick = async () => {
            off.disabled = true;
            try {
              await call('/rest/v1/discord_links?id=eq.' + encodeURIComponent(link.id), {
                method: 'PATCH', body: { active: false },
              });
              window.SPAnalytics?.track('discord_bot_unlinked');
              item.remove();
              if (!list.children.length) {
                list.append(el('p', 'No channel linked yet.', 'settings-card-text'));
              }
            } catch {
              status.textContent = 'Could not unlink. Try again when online.';
              off.disabled = false;
            }
          };
          item.append(off);
          list.append(item);
        });
      } catch (e) {
        status.textContent = missingMigration(e)
          ? 'Run supabase/012_discord_bot_media.sql in the Supabase SQL editor first.'
          : '';
      }
    })();
  }

  window.SPDiscordBot = { notify, mount, notifyEnabled };
  addEventListener('DOMContentLoaded', mount);
})();
