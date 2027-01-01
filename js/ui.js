/* Shared components: escaping, icons, sheets, toasts, confirm, chart. */
(function (W) {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const P = {
    home:'<path d="M4 11.5L12 5l8 6.5V20h-5.5v-5h-5v5H4z"/>', screen:'<rect x="3.5" y="5.5" width="17" height="13" rx="3"/><path d="M16 15h.5"/>', wave:'<path d="M7 19v-7M12 19V5M17 19V9"/>',
    prev:'<path d="M17.5 6v12L9 12zM6.5 6v12"/>', fwd:'<path d="M6.5 6v12L15 12zM17.5 6v12"/>',
    back:'<path d="M15 5l-7 7 7 7"/>', plus:'<path d="M12 5v14M5 12h14"/>', search:'<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    grip:'<path d="M5 9h14M5 15h14"/>', more:'<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>', x:'<path d="M6 6l12 12M18 6L6 18"/>',
    play:'<path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none"/>', eye:'<path d="M2.5 12S6 5.5 12 5.5 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/>',
    cal:'<rect x="4" y="5.500" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v5M15 3v5"/>', note:'<path d="M9 18V5l11-2v13"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="17.500" cy="16" r="2.500"/>',
    team:'<circle cx="9" cy="8.500" r="3.500"/><path d="M2.500 20c.6-3.600 3-5.500 6.500-5.500s5.900 1.900 6.500 5.500M16 5.500a3.300 3.300 0 010 6.400M18 14.800c2 .7 3.200 2.500 3.600 5.200"/>',
    gear:'<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2.200"/><circle cx="8" cy="17" r="2.200"/>',
    list:'<path d="M9 6h11M9 12h11M9 18h11M4.500 6h.01M4.500 12h.01M4.500 18h.01"/>', next:'<path d="M9 5l7 7-7 7"/>', up:'<path d="M6 14l6-6 6 6"/>', down:'<path d="M6 10l6 6 6-6"/>'
  };
  const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${P[n]}</svg>`;
  const fmtDate = (d, long) => { const [y,m,day] = d.split('-').map(Number); return new Date(y, m-1, day).toLocaleDateString('en-GB', long ? { weekday:'long', day:'numeric', month:'long' } : { weekday:'short', day:'numeric', month:'short' }); };
  const fmtTime = t => { if (!t) return ''; const [h,m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2,'0')} ${h < 12 ? 'am' : 'pm'}`; };
  const empty = (title, text, btn) => `<div class="empty"><svg viewBox="0 0 120 70" aria-hidden="true"><path d="M60 14C48 5 30 6 14 12v48c16-6 34-6 46 3 12-9 30-9 46-3V12C90 6 72 5 60 14zM60 14v49" fill="none" stroke="currentColor" stroke-width="1.5"/></svg><h3>${esc(title)}</h3><p>${esc(text)}</p>${btn || ''}</div>`;

  function chart(song, key, chords) {
    const secs = W.music.parse(song.chart);
    chords = chords && /\[[^\]]+\]/.test(song.chart); /* no chord row for lyrics-only songs */
    if (!secs.length) return empty('No lyrics yet', 'Edit the song to add lyrics and chords.');
    return `<div class="chart${chords ? '' : ' nochords'}">` + secs.map(s =>
      `<section>${s.name ? `<h4>${esc(s.name)}</h4>` : ''}` + s.lines.map(line => {
        if (!chords) return `<p>${esc(line.map(x => x[1]).join(''))}</p>`;
        /* group pieces into words so a line never wraps in the middle of a word */
        let words = [], word = '';
        line.forEach(([c, t]) => (t.match(/\S+\s*|\s+/g) || ['']).forEach((bit, i) => {
          word += `<span class="seg"><b>${i === 0 && c ? esc(W.music.chord(c, song.key || key, key)) : ''}</b><span>${esc(bit) || '&nbsp;'}</span></span>`;
          if (/\s$/.test(bit)) { words.push(word); word = ''; }
        }));
        if (word) words.push(word);
        return `<p>${words.map(w => `<span class="word">${w}</span>`).join('')}</p>`;
      }).join('') + '</section>').join('') + '</div>';
  }

  /* Layers: bottom sheets stacked inside the app. */
  const layers = () => document.getElementById('layers');
  const stack = [];
  function sheet(o) {
    const el = document.createElement('div'); el.className = 'scrim';
    el.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(o.title)}"><header><h2>${esc(o.title)}</h2><button class="ib" data-x aria-label="Close">${icon('x')}</button></header><div class="sbody"></div></div>`;
    const api = { el, body: el.querySelector('.sbody'), opener: document.activeElement,
      render() { const y = api.body.scrollTop; api.body.innerHTML = o.html(); o.ready && o.ready(api.body, api); api.body.scrollTop = y; },
      close() { const i = stack.indexOf(api); if (i < 0) return; stack.splice(i, 1); el.classList.add('out'); setTimeout(() => el.remove(), 220); o.closed && o.closed(); if (api.opener && api.opener.isConnected) api.opener.focus({ preventScroll:true }); } };
    el.addEventListener('click', e => { if (e.target === el || e.target.closest('[data-x]')) return api.close();
      const b = e.target.closest('[data-do]'); if (b && o.on && o.on[b.dataset.do]) o.on[b.dataset.do](b, api, e); });
    stack.push(api); layers().appendChild(el); api.render();
    el.querySelector('[data-x]').focus({ preventScroll:true });
    return api;
  }
  const closeAll = () => stack.slice().forEach(s => s.close());
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && stack.length) stack[stack.length - 1].close(); });

  function toast(msg, undo) {
    const box = document.getElementById('toasts'); box.innerHTML = '';
    const t = document.createElement('div'); t.className = 'toast'; t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button>Undo</button>' : ''}`;
    if (undo) t.querySelector('button').onclick = () => { t.remove(); undo(); };
    box.appendChild(t); setTimeout(() => t.remove(), undo ? 6000 : 2600);
  }
  function confirm(title, text, yes, run) {
    sheet({ title, html: () => `<p class="lead">${esc(text)}</p><button class="btn danger wide" data-do="yes">${esc(yes)}</button><button class="btn quiet wide" data-x>Cancel</button>`,
      on:{ yes:(b, s) => { s.close(); run(); } } });
  }
  async function copy(text, done) {
    try { await navigator.clipboard.writeText(text); toast(done); }
    catch (e) { sheet({ title:'Copy this text', html: () => `<textarea class="field" rows="10" readonly>${esc(text)}</textarea><p class="hint">Press and hold, choose Select All, then Copy.</p>` }); }
  }
  /* Simple field helpers for forms inside sheets */
  const field = (label, name, value, extra) => `<label class="lab">${esc(label)}<input class="field" name="${name}" value="${esc(value)}" ${extra || ''}></label>`;
  const select = (label, name, value, options) => `<label class="lab">${esc(label)}<select class="field" name="${name}">${options.map(([v,t]) => `<option value="${esc(v)}"${v === value ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
  const read = root => Object.fromEntries([...root.querySelectorAll('[name]')].map(i => [i.name, i.value.trim()]));
  const stepper = (key, note) => `<div class="stepper"><button class="ib" data-do="down" data-act="key-down" aria-label="Lower key by a semitone">−</button><div><button class="hear" type="button" data-do="hear" data-act="hear" data-key="${esc(key)}" aria-label="Hear the chord of ${esc(key)}"><strong>${esc(key)}</strong></button><small>${esc(note)}</small></div><button class="ib" data-do="up" data-act="key-up" aria-label="Raise key by a semitone">+</button></div>`;

  W.ui = { esc, icon, fmtDate, fmtTime, empty, chart, sheet, closeAll, toast, confirm, copy, field, select, read, stepper };
})(window.W = window.W || {});
