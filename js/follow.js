/* Following a song while playing: singing order, auto-scroll and big part buttons.
   The follow choice is each musician's own (saved on their device); the singing order belongs to the song. */
(function (W) {
  const U = () => W.ui;
  const CHORUS = /chorus|pallavi|ಪಲ್ಲವಿ/i;
  function parts(song) {
    const out = []; let b = null, n = 0;
    String(song.chart || '').split('\n').forEach(line => {
      if (/^#/.test(line)) { b = { name: line.replace(/^#\s*/, ''), lines: [] }; out.push(b); return; }
      if (!line.trim()) return;
      if (!b) { b = { name: '', lines: [] }; out.push(b); }
      b.lines.push(line);
    });
    return out.filter(p => p.lines.length).map((p, i) => {
      const chorus = song.chorus === i || CHORUS.test(p.name);
      const label = chorus ? 'Chorus' : p.name || 'Part ' + (++n);
      return { i, chorus, label, raw: (p.name ? '# ' + p.name + '\n' : '') + p.lines.join('\n'), first: p.lines[0].replace(/\[[^\]]*\]/g, '').trim() };
    });
  }
  /* The order it is sung in; as written until someone sets one. */
  function order(song, list) {
    const P = list || parts(song), o = [].concat(song.order || []).filter(i => P[i]);
    return o.length ? o : P.map(p => p.i);
  }
  const sequence = song => { const P = parts(song); return order(song, P).map(i => P[i]); };

  const mode = () => W.state.follow || 'off';
  let pos = 0, item = '', running = false, raf = 0, last = 0, acc = 0;

  function chart(song, key, chords) {
    const list = mode() === 'scroll' ? sequence(song) : parts(song);
    const cp = W.state.capo && song.key && key ? W.music.capo(key) : null, src = song.key; if (cp && cp.fret) key = cp.shape;
    if (!list.length) return U().chart(song, key, chords);
    return '<div class="flow">' + list.map((p, n) => `<div class="spart${p.chorus ? ' chorus' : ''}" data-n="${n}" data-i="${p.i}">${U().chart({ chart: p.raw, key: song.key }, key, chords)}</div>`).join('') + '</div>';
  }
  function bar(song, itemId) {
    if (item !== itemId) { item = itemId; pos = 0; stop(); }
    const { esc } = U(), P = parts(song);
    if (mode() === 'scroll') return `<div class="followbar"><button class="go" data-act="follow-run" aria-pressed="${running}">${running ? 'Pause' : 'Start'}</button>
      <button data-act="follow-speed" data-v="-1" aria-label="Scroll slower">Slower</button><span aria-label="Speed">${W.state.speed || 2}</span><button data-act="follow-speed" data-v="1" aria-label="Scroll faster">Faster</button>
      ${P.some(p => p.chorus) ? '<button class="amber" data-act="follow-chorus">Chorus</button>' : ''}</div>`;
    if (mode() === 'buttons') {
      const o = order(song, P); pos = Math.min(pos, o.length - 1); const nx = o[pos + 1];
      return `<div class="followbar parts"><div>${P.map(p => `<button class="${p.chorus ? 'amber' : ''}" data-act="follow-part" data-v="${p.i}" aria-pressed="${o[pos] === p.i}">${esc(p.label)}</button>`).join('')}</div>
        <button class="go" data-act="follow-next" ${nx === undefined ? 'disabled' : ''}>${nx === undefined ? 'Last part' : 'Next: ' + esc(P[nx].label)}</button></div>`;
    }
    return '';
  }

  const stage = () => document.getElementById('stage');
  const topOf = el => { const st = stage(); return el.getBoundingClientRect().top - st.getBoundingClientRect().top + st.scrollTop - 18; };
  function label() { const b = document.querySelector('[data-act="follow-run"]'); if (b) { b.textContent = running ? 'Pause' : 'Start'; b.setAttribute('aria-pressed', running); } }
  function stop() { running = false; cancelAnimationFrame(raf); label(); }
  function tick(t) {
    const st = stage(); if (!running || !st || !/^#live-/.test(location.hash)) return stop();
    if (last) acc += (W.state.speed || 2) * 8 * Math.min(100, t - last) / 1000;
    last = t;
    const max = st.scrollHeight - st.clientHeight;
    st.scrollTop = Math.min(acc, max);
    if (acc >= max) return stop();
    raf = requestAnimationFrame(tick);
  }
  function run() { if (running) return stop(); const st = stage(); if (!st) return; running = true; last = 0; acc = st.scrollTop; label(); raf = requestAnimationFrame(tick); }
  function speed(n) { W.state.speed = Math.max(1, Math.min(6, (W.state.speed || 2) + n)); W.save(); W.app.render(); }
  function jump(el) { const st = stage(); if (!st || !el) return; acc = Math.max(0, topOf(el)); last = 0; if (running) st.scrollTop = acc; else st.scrollTo({ top: acc, behavior: 'smooth' }); }
  function chorus() { const all = [...document.querySelectorAll('.spart.chorus')], st = stage(); jump(all.find(e => topOf(e) > st.scrollTop + 40) || all[all.length - 1]); }
  const show = i => jump(document.querySelector(`.spart[data-i="${i}"]`));
  function part(song, i) { const o = order(song); let n = o.indexOf(i, pos); if (n < 0) n = o.indexOf(i); if (n >= 0) pos = n; W.app.render(); show(i); }
  function next(song) { const o = order(song); if (pos + 1 >= o.length) return; pos++; W.app.render(); show(o[pos]); }
  /* A finger on the words means the musician has taken over. */
  ['touchstart', 'mousedown', 'wheel'].forEach(n => document.addEventListener(n, e => { if (running && e.target.closest && e.target.closest('#stage')) stop(); }, { passive: true }));

  function choose() {
    const pick = [['off', 'Neither', 'Just the words and chords; you scroll by hand.'], ['scroll', 'Auto-scroll', 'The song moves by itself, in singing order.'], ['buttons', 'Big buttons', 'Tap a part, or Next, to jump there.']];
    U().sheet({ title: 'How do you want to follow?', html: () => `<p class="hint">This is your choice on this device only.</p><ul class="picks">${pick.map(([v, t, d]) => `<li><button data-do="pick" data-v="${v}" class="${mode() === v ? 'current' : ''}"><span><b>${t}</b><small>${d}</small></span></button></li>`).join('')}</ul>`,
      on: { pick: (b, sh) => { stop(); W.state.follow = b.dataset.v; pos = 0; W.save(); sh.close(); W.app.render(); } } });
  }

  function editOrder(id) {
    const s = W.song(id), { esc } = U(), P = parts(s);
    let o = order(s, P), ch = (P.find(p => p.chorus) || {}).i;
    const view = () => parts({ chart: s.chart, chorus: ch });
    U().sheet({ title: 'Singing order',
      html: () => { const V = view(); return `<p class="hint">${o.length ? 'Tap a step to remove it.' : 'Add the parts below in the order you sing them.'}</p>
        <div class="steps">${o.map((i, n) => `<button data-do="drop" data-n="${n}" class="${V[i].chorus ? 'amber' : ''}" aria-label="Remove step ${n + 1}, ${esc(V[i].label)}">${esc(V[i].label)}</button>`).join('')}</div>
        <h3 class="h">Parts of this song</h3><ul class="picks">${V.map(p => `<li class="partrow"><button data-do="add" data-v="${p.i}"><span><b>${esc(p.label)}</b><small>${esc(p.first)}</small></span>${U().icon('plus')}</button>
          <button class="mk" data-do="mark" data-v="${p.i}" aria-pressed="${ch === p.i}">Chorus</button></li>`).join('')}</ul>
        ${ch === undefined ? '<p class="hint">Mark the chorus to repeat it after every part.</p>' : '<button class="btn outline wide" data-do="repeat">Chorus after every part</button>'}
        <button class="btn quiet wide" data-do="clear">Clear and start again</button><button class="btn wide" data-do="save">Save order</button>`; },
      on: {
        add: (b, sh) => { if (o.length < 60) o.push(Number(b.dataset.v)); sh.render(); },
        drop: (b, sh) => { o.splice(Number(b.dataset.n), 1); sh.render(); },
        mark: (b, sh) => { const v = Number(b.dataset.v); ch = ch === v ? undefined : v; sh.render(); },
        repeat: (b, sh) => { const rest = P.map(p => p.i).filter(i => i !== ch); o = rest.length ? [].concat(...rest.map((i, n) => n === 0 && ch < i ? [ch, i, ch] : [i, ch])) : [ch]; sh.render(); },
        clear: (b, sh) => { o = []; sh.render(); },
        save: (b, sh) => { if (ch === undefined) delete s.chorus; else s.chorus = ch;
          if (!o.length || o.join() === P.map(p => p.i).join()) delete s.order; else s.order = o;
          W.save(); sh.close(); W.app.render(); U().toast('Singing order saved'); }
      } });
  }
  W.follow = { parts, order, sequence, mode, chart, bar, run, speed, chorus, part, next, stop, choose, editOrder };
})(window.W = window.W || {});
