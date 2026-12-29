/* Shared legal/consent dialog: fixed header, scrolling body,
   fixed actions. The body owns the only scrollbar and starts at
   the top; initial focus goes there without scrolling, so the
   action buttons at the end never pull the opening view down. */
(() => {
  let sequence = 0;

  /* Inline **bold** and `code` from the generated legal text,
     built as DOM nodes only -- never innerHTML. */
  function appendInline(parent, text) {
    const parts = String(text).split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    parts.forEach((part) => {
      if (!part) return;
      if (part.startsWith('**')) {
        const strong = document.createElement('strong');
        strong.textContent = part.slice(2, -2);
        parent.append(strong);
      } else if (part.startsWith('`')) {
        const code = document.createElement('code');
        code.textContent = part.slice(1, -1);
        parent.append(code);
      } else {
        parent.append(part);
      }
    });
  }

  function openLegal({ title, paragraphs = [], blocks = null, actions = [] }) {
    return new Promise((resolve) => {
      sequence += 1;
      const titleId = 'legalDialogTitle' + sequence;
      const dialog = document.createElement('dialog');
      dialog.className = blocks ? 'legal legal-wide' : 'legal';
      dialog.setAttribute('aria-labelledby', titleId);

      const head = document.createElement('header');
      head.className = 'legal-head';
      const heading = document.createElement('h2');
      heading.id = titleId;
      heading.textContent = title;
      head.append(heading);

      const body = document.createElement('div');
      body.className = 'legal-body';
      body.tabIndex = 0;
      body.setAttribute('aria-label', title + ' text');
      if (blocks) {
        blocks = window.SPI18n ? window.SPI18n.filterLegalBlocks(blocks) : blocks;
        let list = null;
        blocks.forEach(([kind, value]) => {
          if (kind === 'li') {
            if (!list) { list = document.createElement('ul'); list.className = 'legal-list'; body.append(list); }
            const li = document.createElement('li');
            appendInline(li, value);
            list.append(li);
            return;
          }
          list = null;
          if (kind === 'h2' || kind === 'h3' || kind === 'h4') {
            const h = document.createElement(kind);
            h.className = 'legal-' + kind;
            appendInline(h, value);
            body.append(h);
          } else if (kind === 'row') {
            const row = document.createElement('div');
            row.className = 'legal-row';
            const head = document.createElement('strong');
            appendInline(head, value[0] || '');
            row.append(head);
            value.slice(1).forEach((cell) => {
              const span = document.createElement('span');
              appendInline(span, cell);
              row.append(span);
            });
            body.append(row);
          } else {
            const p = document.createElement('p');
            appendInline(p, value);
            body.append(p);
          }
        });
      }
      paragraphs.forEach((paragraph) => {
        const p = document.createElement('p');
        if (Array.isArray(paragraph)) {
          const [lead, text] = paragraph;
          if (lead) {
            const strong = document.createElement('strong');
            strong.textContent = lead + '. ';
            p.append(strong, text || '');
          } else {
            p.textContent = text || '';
          }
        } else {
          p.textContent = paragraph;
        }
        body.append(p);
      });

      const form = document.createElement('form');
      form.className = 'legal-foot';
      form.method = 'dialog';
      actions.forEach(({ label, value }) => {
        const button = document.createElement('button');
        button.className = 'btn btn-ghost';
        button.value = value;
        button.textContent = label;
        form.append(button);
      });

      dialog.append(head, body, form);
      dialog.addEventListener('close', () => {
        const value = dialog.returnValue;
        dialog.remove();
        resolve(value);
      }, { once: true });
      document.body.append(dialog);
      dialog.showModal();
      dialog.scrollTop = 0;
      body.scrollTop = 0;
      body.focus({ preventScroll: true });
      body.scrollTop = 0;
    });
  }

  window.SPDialog = { openLegal };
})();
