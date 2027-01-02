/* Tap a word, pick its chords. Reads and writes the same [G] chart the editor uses. */
(function (W) {
  const U = () => W.ui;
  const SHARP = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'], FLAT = ['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'];
  const ROOTS = ['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
  const TYPES = [['','major'],['m','minor'],['7','7'],['m7','m7'],['maj7','maj7'],['sus4','sus4'],['sus2','sus2'],['add9','add9'],['dim','dim'],['aug','aug']];

  /* Keep a Kannada letter with its vowel signs and joined consonants; split English roughly by syllable. */
  function split(w) {
    if (/[\u0c80-\u0cff]/.test(w)) { const out = [];
      for (const ch of w) { const last = out[out.length - 1];
        if (last && (/[\u0c81-\u0c83\u0cbc\u0cbe-\u0cd6\u0ce2\u0ce3\u200c\u200d]/.test(ch) || /\u0ccd\u200d?$/.test(last))) out[out.length - 1] += ch; else out.push(ch); }
      return out; }
    return w.match(/[^aeiouy]*[aeiouy]+(?:[^aeiouy]+(?![aeiouy]))?|[^aeiouy]+/gi) || [w];
  }
  /* A lyric line becomes its plain words plus chords at character positions, so nothing typed is lost. */
  function readLine(line) {
    let text = '', last = 0, m; const chords = [], re = /\[([^\]]*)\]/g;
    while ((m = re.exec(line))) { text += line.slice(last, m.index); chords.push({ at: text.length, c: m[1] }); last = re.lastIndex; }
    text += line.slice(last);
    const starts = []; text.replace(/\S+/g, (w, i) => { starts.push(i); return w; });
    if (!starts.length) return { raw: line };
    const words = starts.map((s, n) => ({ start: n ? s : 0, from: s, end: n + 1 < starts.length ? starts[n + 1] : text.length + 1 }));
    return { text, chords, words };
  }
  function writeLine(l) {
    if (l.raw !== undefined) return l.raw;
    let out = '', last = 0;
    l.chords.slice().sort((a, b) => a.at - b.at).forEach(x => { out += l.text.slice(last, x.at) + '[' + x.c + ']'; last = x.at; });
    return out + l.text.slice(last);
  }
  const parse = chart => String(chart || '').split('\n').map(line => /^#/.test(line) || !line.trim() ? { raw: line } : readLine(line));
  const write = lines => lines.map(writeLine).join('\n');
  /* The tappable pieces of a word: syllables, plus any place a chord already sits. */
  function pieces(l, w) {
    const word = l.text.slice(w.from, w.end).replace(/\s+$/, ''), end = w.from + word.length, cuts = new Set();
    let p = w.from; split(word).forEach(s => { cuts.add(p); p += s.length; });
    const mine = l.chords.filter(x => x.at >= w.start && x.at < w.end), where = x => x.at < w.from ? w.from : Math.min(x.at, end);
    mine.forEach(x => cuts.add(where(x)));
    const at = [...cuts].sort((a, b) => a - b);
    return at.map((from, i) => ({ at: from, text: l.text.slice(from, Math.min(at[i + 1] === undefined ? end : at[i + 1], end)), chords: mine.filter(x => where(x) === from) }));
  }

  function inKey(key) {
    const minor = /m$/.test(key), root = key.replace(/m$/, ''), flats = /^(F|Bb|Eb|Ab|Db|Gb)$/.test(root) || /^(D|G|C|F|Bb|Eb)m$/.test(key);
    const r = Math.max(SHARP.indexOf(root), FLAT.indexOf(root));
    const set = minor ? [[0,'m','i'],[2,'dim','ii'],[3,'','III'],[5,'m','iv'],[7,'m','v'],[8,'','VI'],[10,'','VII'],[7,'7','V7']]
      : [[0,'','I'],[2,'m','ii'],[4,'m','iii'],[5,'','IV'],[7,'','V'],[9,'m','vi'],[11,'dim','vii'],[7,'7','V7']];
    return set.map(([o, q, n]) => [(flats ? FLAT : SHARP)[(r + o) % 12] + q, n]);
  }

  let el = null;
  function close() { if (el) el.remove(); el = null; }
  /* chart, key in; onSave(chart, key) */
  function open(o) {
    close();
    const { esc, icon, toast, confirm } = U();
    const lines = parse(o.chart), before = write(lines), had = /\[[^\]]+\]/.test(before);
    const all = []; lines.forEach(l => (l.words || []).forEach(w => all.push([l, w])));
    if (!all.length) { toast('Add the lyrics first.'); return; }
    let key = o.key || 'C', cur = -1, sel = 0, type = '', bass = '', view = false;
    el = document.createElement('div'); el.className = 'picker'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Add chords');
    document.getElementById('layers').appendChild(el);
    const label = p => esc(p.chords.map(x => x.c).join(' '));
    const sections = () => { const out = []; let s = null;
      lines.forEach(l => { if (l.raw !== undefined) { if (/^#/.test(l.raw)) out.push(s = { name: l.raw.replace(/^#\s*/, ''), lines: [] }); return; }
        if (!s) out.push(s = { name: '', lines: [] }); s.lines.push(l); });
      return out.filter(x => x.lines.length).map((x, i) => Object.assign(x, { label: x.name || 'Part ' + (i + 1), first: x.lines[0].text.trim(), has: x.lines.some(l => l.chords.length) })); };
    function copyFrom(i) {
      const S = sections(), src = S[i], others = S.map((s, n) => n).filter(n => n !== i);
      U().sheet({ title: 'Copy chords from ' + src.label,
        html: () => `<p class="hint">Chords go on the same line and word. Chords already in the parts you tick are replaced.</p>${others.map(n => `<label class="switch"><input type="checkbox" value="${n}"><span><b>${esc(S[n].label)}</b><br><small>${esc(S[n].first)}</small></span></label>`).join('')}<p class="error" role="alert"></p><button class="btn wide" data-do="go">Copy chords</button>`,
        on: { go: (b, sh) => { const picked = [...sh.body.querySelectorAll('input:checked')].map(x => Number(x.value));
          if (!picked.length) { sh.body.querySelector('.error').textContent = 'Tick at least one part.'; return; }
          let odd = false; picked.forEach(n => { odd = copySection(src, S[n]) || odd; }); sh.close(); draw(); toast(odd ? 'Copied. Some lines differ, so check them.' : 'Chords copied'); } } });
    }
    function copySection(a, b) {
      let odd = a.lines.length !== b.lines.length;
      b.lines.forEach((l, n) => { const from = a.lines[n]; if (!from) return; l.chords = [];
        if (from.words.length !== l.words.length) odd = true;
        from.words.forEach((w, j) => { pieces(from, w).forEach((p, k) => { if (!p.chords.length) return;
          const tw = l.words[Math.min(j, l.words.length - 1)], tp = pieces(l, tw), at = tp[Math.min(k, tp.length - 1)].at;
          p.chords.forEach(x => l.chords.push({ at, c: x.c })); }); }); });
      return odd;
    }

    function draw() {
      const body = el.querySelector('.pk-song'), panel = el.querySelector('.pk-sheet .pk-body');
      const y = body ? body.scrollTop : 0, py = panel ? panel.scrollTop : 0;
      let n = 0, si = -1; const S = sections(), starts = new Map(S.map((s, i) => [s.lines[0], i]));
      const song = view ? U().chart({ chart: write(lines), key }, key, true) : lines.map(l => {
        if (l.raw !== undefined) return /^#/.test(l.raw) ? `<h4>${esc(l.raw.replace(/^#\s*/, ''))}</h4>` : '';
        si = starts.has(l) ? starts.get(l) : si;
        const copy = starts.has(l) && S.length > 1 && S[si].has ? `<button class="pk-copy" data-copy="${si}">Copy these chords to other parts</button>` : '';
        return copy + '<div class="pk-line">' + l.words.map(w => { const i = n++; return `<button class="pk-word${i === cur ? ' on' : ''}" data-word="${i}">${pieces(l, w).map(p => `<span class="pk-u"><b>${label(p)}</b><span>${esc(p.text) || '&nbsp;'}</span></span>`).join('')}</button>`; }).join('') + '</div>';
      }).join('');
      let sheet = '';
      if (cur >= 0) {
        const [l, w] = all[cur], ps = pieces(l, w); sel = Math.min(sel, ps.length - 1);
        const mine = [].concat(...ps.map(p => p.chords));
        sheet = `<div class="pk-sheet"><div class="pk-top"><p>${ps.length > 1 ? 'Tap the part of the word where the chord changes' : 'Chords for this word'}</p><button data-a="done">Done</button></div>
          <div class="pk-body"><div class="pk-syl">${ps.map((p, i) => `<button data-syl="${i}" aria-pressed="${i === sel}"><b>${label(p)}</b><span>${esc(p.text) || '&nbsp;'}</span></button>`).join('')}</div>
          <div class="pk-chips">${mine.length ? mine.map(x => `<button data-remove="${l.chords.indexOf(x)}" aria-label="Remove ${esc(x.c)}">${esc(x.c)}  ✕</button>`).join('') : '<i>No chords on this word yet</i>'}</div>
          <h5>Chords in ${esc(key)}</h5><div class="pk-grid pk-key">${inKey(key).map(([c, r]) => `<button data-chord="${c}">${c}<small>${r}</small></button>`).join('')}</div>
          <h5>Any chord: pick the type, then tap the note</h5><div class="pk-grid pk-types">${TYPES.map(([v, t]) => `<button data-type="${v}" aria-pressed="${v === type}">${t}</button>`).join('')}</div>
          <div class="pk-grid pk-roots">${ROOTS.map(r => `<button data-root="${r}">${r}${type.length < 3 ? type : ''}</button>`).join('')}</div>
          <label class="pk-bass">Bass note<select data-bass><option value="">Same as chord</option>${ROOTS.map(r => `<option${r === bass ? ' selected' : ''}>${r}</option>`).join('')}</select></label></div>
          <div class="pk-nav"><button data-a="prev" ${cur === 0 ? 'disabled' : ''}>Previous word</button><button data-a="next" ${cur === all.length - 1 ? 'disabled' : ''}>Next word</button></div></div>`;
      }
      el.className = 'picker' + (cur >= 0 ? ' picking' : '');
      el.innerHTML = `<header class="pk-head"><button class="ib" data-a="cancel" aria-label="Close without saving">${icon('x')}</button><p><b>Add chords</b><span>${esc(o.title || 'Tap a word')}</span></p><button class="btn small" data-a="save">Save</button></header>
        <div class="pk-bar"><label>Key <select data-key ${had ? 'disabled' : ''}>${W.music.MAJOR.concat(W.music.MINOR).map(k => `<option${k === key ? ' selected' : ''}>${k}</option>`).join('')}</select></label>
          <div><button data-a="edit" aria-pressed="${!view}">Edit</button><button data-a="preview" aria-pressed="${view}">Preview</button></div></div>
        <div class="pk-song">${song}</div>${sheet}`;
      el.querySelector('.pk-song').scrollTop = y;
      const p2 = el.querySelector('.pk-sheet .pk-body'); if (p2) p2.scrollTop = py;
    }
    function go(n) {
      cur = n; sel = 0; type = ''; bass = ''; draw();
      const s = el.querySelector('.pk-song'), w = el.querySelector('.pk-word.on');
      s.scrollTop += w.getBoundingClientRect().top - s.getBoundingClientRect().top - 30;
      el.querySelector('.pk-sheet .pk-body').scrollTop = 0;
    }
    function add(c) { const [l, w] = all[cur]; l.chords.push({ at: pieces(l, w)[sel].at, c }); bass = ''; draw(); }
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
      if (d.word !== undefined) return go(Number(d.word));
      if (d.copy !== undefined) return copyFrom(Number(d.copy));
      if (d.syl !== undefined) { sel = Number(d.syl); return draw(); }
      if (d.remove !== undefined) { all[cur][0].chords.splice(Number(d.remove), 1); return draw(); }
      if (d.chord) return add(d.chord);
      if (d.type !== undefined) { type = d.type; return draw(); }
      if (d.root) return add(d.root + type + (bass && bass !== d.root ? '/' + bass : ''));
      if (d.a === 'done') { cur = -1; draw(); }
      if (d.a === 'prev') go(cur - 1); if (d.a === 'next') go(cur + 1);
      if (d.a === 'edit') { view = false; draw(); } if (d.a === 'preview') { view = true; cur = -1; draw(); }
      if (d.a === 'save') { const now = write(lines); close(); o.onSave(now, key); }
      if (d.a === 'cancel') { if (write(lines) === before) close(); else confirm('Leave without saving?', 'The chord changes will be lost.', 'Discard changes', close); }
    });
    el.addEventListener('change', e => { if (e.target.matches('[data-key]')) { key = e.target.value; draw(); } if (e.target.matches('[data-bass]')) bass = e.target.value; });
    draw();
  }
  /* From a song page: save straight to the song. */
  function forSong(id) {
    const s = W.song(id);
    open({ chart: s.chart, key: s.key, title: s.title, onSave: (chart, key) => {
      const had = /\[[^\]]+\]/.test(chart); s.chart = chart; if (had && !s.key) s.key = key;
      if (had) W.state.chords = true;
      W.save(); W.app.render(); U().toast('Chords saved'); } });
  }
  addEventListener('hashchange', close);
  document.addEventListener('keydown', e => { if (el && e.key === 'Escape' && !el.parentNode.querySelector('.picker ~ .scrim')) { e.stopImmediatePropagation(); el.querySelector('[data-a=cancel]').click(); } }, true);
  W.chords = { open, forSong, close, parse, write };
})(window.W = window.W || {});
