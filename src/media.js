/* External clip links: share without uploading media to a bucket.
   The community sees an embed; the file stays where the person
   posted it. Only allowlisted hosts ever become an iframe — any
   other https link renders as a plain link, never embedded.
   See docs/MEDIA-SHARING.md. */
(() => {
  'use strict';

  const YT_ID = /^[A-Za-z0-9_-]{6,20}$/;

  function parse(raw) {
    if (!raw || typeof raw !== 'string') return null;
    let url;
    try { url = new URL(raw.trim()); } catch { return null; }
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    const host = url.hostname.toLowerCase().replace(/^www\./, '');

    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtu.be') {
      const id = host === 'youtu.be'
        ? url.pathname.slice(1)
        : (url.searchParams.get('v') || url.pathname.split('/').filter(Boolean).pop());
      if (!id || !YT_ID.test(id)) return null;
      return {
        kind: 'youtube',
        url: 'https://www.youtube.com/watch?v=' + id,
        embedUrl: 'https://www.youtube-nocookie.com/embed/' + id,
        thumbnail: 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg',
      };
    }
    if (host === 'streamable.com') {
      const id = url.pathname.split('/').filter(Boolean).pop();
      if (!id || !/^[A-Za-z0-9]{4,16}$/.test(id)) return null;
      return {
        kind: 'streamable',
        url: 'https://streamable.com/' + id,
        embedUrl: 'https://streamable.com/e/' + id,
        thumbnail: null,
      };
    }
    if (host === 'vimeo.com' || host === 'player.vimeo.com') {
      const id = url.pathname.split('/').filter(Boolean).pop();
      if (!id || !/^\d{5,15}$/.test(id)) return null;
      return {
        kind: 'vimeo',
        url: 'https://vimeo.com/' + id,
        embedUrl: 'https://player.vimeo.com/video/' + id,
        thumbnail: null,
      };
    }
    return null;
  }

  /* Valid for saving: empty, or a parseable allowlisted link. Other
     https links are refused at save time so the feed never carries
     a URL we cannot render safely. */
  function validate(raw) {
    const text = String(raw || '').trim();
    if (!text) return { ok: true, value: null, media: null };
    const media = parse(text);
    if (!media) {
      return {
        ok: false, value: null, media: null,
        error: 'Clip link must be a YouTube, Streamable or Vimeo https link.',
      };
    }
    return { ok: true, value: media.url, media };
  }

  function renderEmbed(container, raw) {
    const media = parse(raw);
    container.textContent = '';
    if (!media) return false;
    const frame = document.createElement('iframe');
    frame.src = media.embedUrl;
    frame.loading = 'lazy';
    frame.title = 'Shared ending clip (' + media.kind + ')';
    frame.setAttribute('allow', 'accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen');
    frame.setAttribute('allowfullscreen', '');
    /* Provider frame gets scripts+presentation only: no top
       navigation, no popups, no downloads from an embed. */
    frame.setAttribute('sandbox',
      'allow-scripts allow-same-origin allow-presentation');
    frame.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    frame.style.cssText = 'width:100%;aspect-ratio:16/9;border:0;display:block;background:#000';
    container.appendChild(frame);
    return true;
  }

  window.SPMedia = { parse, validate, renderEmbed };
})();
