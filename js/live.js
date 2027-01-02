/* Live worship mode: one item at a time, large, dark, swipeable. */
(function (W) {
  const U = () => W.ui;
  let at = 0, sid = '', local = {}, lock = null, from = '';
  const chorded = s => /\[[^\]]+\]/.test(s.chart);
  const keyFor = i => local[i.id] || W.itemKey(i);
  const name = i => i.type === 'song' ? (W.song(i.songId) || {}).title : i.title;

  function view(id) {
    if (sid !== id) { sid = id; at = 0; local = {}; }
    const v = W.service(id), { esc, icon } = U();
    if (!v || !v.items.length) return `<div class="live"><header><a class="ib" href="#service-${id}" aria-label="Leave live mode">${icon('x')}</a></header>${U().empty('Nothing to lead yet', 'Add songs or sections to this service first.', `<a class="btn gold" href="#service-${id}">Back to the service</a>`)}</div>`;
    if (from) { const i = v.items.findIndex(x => x.id === from); if (i >= 0) at = i; from = ''; }
    at = Math.max(0, Math.min(at, v.items.length - 1));
    const it = v.items[at], nx = v.items[at + 1], s = it.type === 'song' && W.song(it.songId), who = it.leaderId && W.member(it.leaderId);
    const pct = v.items.length > 1 ? at / (v.items.length - 1) * 100 : 100;
    return `<div class="live" style="--live:${W.state.liveSize}">
      <header><a class="ib" href="#service-${id}" aria-label="Leave live mode">${icon('x')}</a><p><b>${esc(v.title)}</b><span>${at + 1} of ${v.items.length}</span></p><button class="ib" data-act="live-list" aria-label="Jump to an item">${icon('list')}</button></header>
      ${s ? `<button class="followpick" data-act="follow-choose">Follow: ${({ off:'neither', scroll:'auto-scroll', buttons:'big buttons' })[W.follow.mode()]}</button>` : ''}
      <div class="stage${s && W.follow.mode() !== 'off' ? ' following' : ''}" id="stage">${s ? '' : `<div class="big" aria-hidden="true">${String(at + 1).padStart(2, '0')}</div>`}<h1>${esc(name(it))}</h1>
        ${s ? `<p class="meta">${keyFor(it) ? 'Key ' + esc(keyFor(it)) : 'Song ' + esc(W.tag(s, ''))}${s.tempo ? ` · ${s.tempo} bpm` : ''}${s.meter ? ' · ' + esc(s.meter) : ''}${who ? ` · ${esc(who.name)} leads` : ''}</p>` : who ? `<p class="meta">${esc(who.name)} leads</p>` : ''}
        ${s && s.key && chorded(s) && W.music.capo(keyFor(it)).fret ? `<button class="capo" data-act="capo" aria-pressed="${!!W.state.capo}">${W.state.capo ? `Showing ${W.music.capo(keyFor(it)).shape} shapes, capo ${W.music.capo(keyFor(it)).fret}` : `Guitar: show capo ${W.music.capo(keyFor(it)).fret} shapes`}</button>` : ''}
        ${it.note ? `<p class="cue">${esc(it.note)}</p>` : ''}
        ${s ? W.follow.chart(s, keyFor(it), W.state.chords) : ''}</div>
      ${s ? W.follow.bar(s, it.id) : ''}
      <div class="console">
        <input type="range" min="0" max="${Math.max(1, v.items.length - 1)}" value="${at}" data-change="seek" aria-label="Move through the service" style="--p:${pct}%">
        <div class="transport">
          <button class="skip prev" data-act="live-go" data-v="-1" ${at === 0 ? 'disabled' : ''} aria-label="Previous">${icon('prev')}</button>
          ${s && !keyFor(it) ? `<button class="ring" data-act="live-list" aria-label="Song ${esc(W.tag(s, ''))}, order of service"><strong>${esc(W.tag(s, ''))}</strong></button>` : s ? `<button class="kbtn" data-act="live-key" data-v="-1" aria-label="Lower key">−</button><button class="ring" data-act="hear" data-key="${esc(keyFor(it))}" aria-label="Hear the chord of ${esc(keyFor(it))}"><strong>${esc(keyFor(it))}</strong></button><button class="kbtn" data-act="live-key" data-v="1" aria-label="Raise key">+</button>`
            : `<button class="ring" data-act="live-list" aria-label="Order of service">${icon('list')}</button>`}
          ${nx ? `<button class="skip nextb" data-act="live-go" data-v="1" aria-label="Next: ${esc(name(nx))}">${icon('fwd')}</button>` : `<a class="skip nextb" href="#service-${id}" aria-label="Finish service">${icon('x')}</a>`}
        </div>
        <div class="under">${s && keyFor(it) ? `<button data-act="live-chords" aria-pressed="${W.state.chords}">Chords</button>` : '<span></span>'}
          <span class="upnext">${nx ? 'Next: ' + esc(name(nx)) : 'Last item'}</span>
          ${s ? `<span><button data-act="live-size" data-v="-0.1" aria-label="Smaller text">A−</button><button data-act="live-size" data-v="0.1" aria-label="Larger text">A+</button></span>` : '<span></span>'}</div>
      </div></div>`;
  }
  const go = n => { W.follow.stop(); at += n; W.app.render(); const st = document.getElementById('stage'); if (st) { st.scrollTop = 0; st.classList.add(n > 0 ? 'from-r' : 'from-l'); } };
  function key(n) {
    const v = W.service(sid), it = v.items[at], s = W.song(it.songId), k = W.music.shiftKey(keyFor(it), n);
    if (W.canEdit()) { it.key = k === s.key ? '' : k; W.save(); U().toast(`Key of ${k} for this service`); } else { local[it.id] = k; U().toast(`Key of ${k} on your screen only`); }
    W.app.render();
  }
  function list() {
    const v = W.service(sid), { esc } = U();
    U().sheet({ title:'Order of service', html: () => `<ul class="picks">${v.items.map((i, n) => `<li><button data-do="pick" data-n="${n}" class="${n === at ? 'current' : ''}"><span><b>${esc(name(i))}</b>${i.type === 'song' ? `<small>${keyFor(i) ? 'Key of ' + esc(keyFor(i)) : 'Song ' + esc(W.tag(W.song(i.songId), ''))}</small>` : ''}</span></button></li>`).join('')}</ul>`,
      on:{ pick:(b, s) => { s.close(); at = Number(b.dataset.n); W.app.render(); } } });
  }
  async function awake(on) {
    try {
      if (on && !lock && navigator.wakeLock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => lock = null); }
      if (!on && lock) { await lock.release(); lock = null; }
    } catch (e) { lock = null; }
  }
  let sx = 0, sy = 0;
  document.addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive:true });
  document.addEventListener('touchend', e => {
    if (!e.target.closest || !e.target.closest('#stage')) return;
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 2) { const v = W.service(sid), n = dx < 0 ? 1 : -1; if (at + n >= 0 && at + n < v.items.length) go(n); }
  }, { passive:true });
  document.addEventListener('keydown', e => { if (!/^#live-/.test(location.hash) || document.querySelector('.scrim')) return; const v = W.service(sid); const n = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (n && v && at + n >= 0 && at + n < v.items.length) go(n); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && /^#live-/.test(location.hash)) awake(true); });

  const song = () => { const v = W.service(sid), it = v && v.items[at]; return it && W.song(it.songId); };
  W.live = { song, view, startAt: id => from = id, seek: n => go(n - at), go, key, list, awake, restart: () => { sid = ''; }, enter: () => { sid = ''; } };
})(window.W = window.W || {});
