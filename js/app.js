/* Routing, rendering and one place for every tap. */
(function (W) {
  const view = document.getElementById('view'), tabs = document.getElementById('tabs'), app = document.getElementById('app'), pill = document.getElementById('livepill');
  const scroll = {}; let shown = '';
  const route = () => { const h = location.hash.slice(1) || 'services', m = h.match(/^(song|service|live|project)-(.+)$/); return m ? { name:m[1], id:m[2], hash:h } : { name:['songs','team'].includes(h) ? h : 'services', hash:h }; };
  const MARK = '<svg viewBox="0 0 40 40" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11l7 19 9-15 9 15 7-19"/><path d="M13 11l7 10 7-10" opacity=".55"/></svg>';
  function theme() {
    const dark = W.state.theme === 'dark' || (W.state.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.dataset.mode = dark ? 'dark' : 'light';
    const color = dark ? '#08090D' : '#F5F5F7', meta = document.querySelector('meta[name=theme-color]');
    if (meta.content !== color) meta.content = color;
  }
  function chrome(r) {
    const v = W.services.next(), sv = v ? v.id : '';
    app.dataset.mood = r.name === 'services' ? 'amber' : r.name === 'live' || r.name === 'team' ? 'mono' : 'electric';
    app.dataset.art = r.name === 'services' ? 'dawn' : r.name === 'live' || r.name === 'team' ? 'smoke' : 'aurora';
    app.classList.toggle('nav-bottom', W.state.nav === 'bottom');
    app.classList.toggle('is-live', r.name === 'live');
    const cur = r.name === 'song' ? 'songs' : r.name === 'service' ? 'set' : r.name;
    const link = (key, href, icon, label, cls) => `<a href="#${href}" class="${cls || ''}" aria-label="${label}" title="${label}" ${cur === key ? 'aria-current="page"' : ''}>${W.ui.icon(icon)}</a>`;
    tabs.innerHTML = `<a class="mark" href="#services" aria-label="WorshipDesk home">${MARK}</a>
      ${link('services', 'services', 'home', 'Home')}${link('songs', 'songs', 'note', 'Songs')}${v ? link('set', 'service-' + sv, 'list', 'Setlist') : ''}${link('team', 'team', 'team', 'Team')}
      ${v ? `<button class="extra" data-act="present" aria-label="Presentation preview" title="Presentation preview">${W.ui.icon('screen')}</button>` : ''}
      <button data-act="settings" aria-label="Settings" title="Settings">${W.ui.icon('gear')}</button><span class="space"></span>
      ${v ? link('live', 'live-' + sv, 'wave', 'Live worship', 'extra') : ''}`;
    pill.hidden = !v;
    pill.innerHTML = `<i class="eq" aria-hidden="true"><i></i><i></i><i></i></i><span>Live Worship</span>${W.ui.icon('up')}`;
  }
  function render() {
    const r = route(), fresh = r.hash !== shown;
    if (!fresh) scroll[r.hash] = view.scrollTop;
    const stageY = !fresh && document.getElementById('stage') ? document.getElementById('stage').scrollTop : 0;
    if (r.name === 'project') { shown = r.hash; W.project.open(r.id); return; }
    W.project.close();
    view.innerHTML = r.name === 'songs' ? W.songs.library() : r.name === 'song' ? W.songs.page(r.id) : r.name === 'service' ? W.services.planner(r.id) : r.name === 'live' ? W.live.view(r.id) : r.name === 'team' ? W.team.view() : W.services.home();
    if (!W.canEdit() && r.name !== 'live') view.insertAdjacentHTML('afterbegin', `<div class="memberbar" role="status"><span><b>Member view</b>Adding and editing are off.</span>${W.state.members.some(x => x.leader) ? '<button data-act="switch-back">Switch back</button>' : ''}</div>`);
    if (r.name === 'services' && W.share.joined()) view.insertAdjacentHTML('afterbegin', '<button class="btn outline wide" data-act="team-open">Open your team’s service</button>');
    chrome(r);
    if (fresh) { view.classList.remove('enter'); void view.offsetWidth; view.classList.add('enter'); }
    view.scrollTop = scroll[r.hash] || 0;
    const st = document.getElementById('stage'); if (st) st.scrollTop = stageY;
    shown = r.hash;
  }
  /* The Live Worship pill opens the running order, ready to start from any point. */
  function livePanel() {
    const v = W.services.next(); if (!v) return;
    const { esc, sheet, icon } = W.ui;
    sheet({ title:'Live Worship', html: () => `<p class="lead">${esc(v.title)}</p>
      <a class="btn wide" href="#live-${v.id}">${icon('play')}Start from the beginning</a>
      <ul class="picks">${v.items.map(i => `<li><button data-do="from" data-id="${i.id}"><span><b>${esc(i.type === 'song' ? W.song(i.songId).title : i.title)}</b><small>${i.type === 'song' ? 'Key ' + esc(W.itemKey(i)) : 'Moment'}</small></span>${icon('next')}</button></li>`).join('')}</ul>`,
      on:{ from:b => { W.live.restart(); W.live.startAt(b.dataset.id); location.hash = 'live-' + v.id; } } });
  }
  const svc = () => W.service(route().id);
  const actions = {
    filter:b => { W.songs.q.type = b.dataset.v; render(); },
    'song-new':b => W.songs.editor(null, b.dataset.title), 'song-edit':b => W.songs.editor(b.dataset.id),
    'to-service':b => W.songs.addToService(b.dataset.id),
    'key-down':b => transpose(-1), 'key-up':b => transpose(1),
    'service-new':() => W.services.edit(), 'service-edit':() => W.services.edit(route().id),
    stab:b => { W.services.tabOf[route().id] = b.dataset.v; render(); },
    'add-song':() => W.services.addSong(svc()), 'add-section':() => W.services.addSection(svc()),
    item:b => W.services.item(svc(), b.dataset.id), 'open-song':b => location.hash = 'song-' + b.dataset.id,
    role:b => W.services.role(svc(), b.dataset.id), 'role-new':() => W.services.role(svc()),
    preview:() => W.services.preview(svc()), send:() => W.project.send(svc()), hear:b => W.hear(b.dataset.key),
    'live-go':b => W.live.go(Number(b.dataset.v)), 'live-key':b => W.live.key(Number(b.dataset.v)), 'live-list':() => W.live.list(),
    'live-chords':() => { W.state.chords = !W.state.chords; W.save(); render(); },
    'follow-choose':() => W.follow.choose(), 'follow-run':() => W.follow.run(), 'follow-speed':b => W.follow.speed(Number(b.dataset.v)), 'follow-chorus':() => W.follow.chorus(),
    'follow-part':b => W.follow.part(W.live.song(), Number(b.dataset.v)), 'follow-next':() => W.follow.next(W.live.song()),
    capo:() => { W.state.capo = !W.state.capo; if (W.state.capo) W.state.chords = true; W.save(); render(); }, share:() => W.services.share(svc()), 'team-link':() => W.share.leaderSheet(), 'team-open':() => W.share.open(),
    'switch-back':() => { const m = W.state.members.find(x => x.leader); if (!m) return; W.state.me = m.id; W.save(); render(); W.ui.toast('Planner view is back'); },
    'chords-pick':b => W.chords.forSong(b.dataset.id), 'order-edit':b => W.follow.editOrder(b.dataset.id), checked:b => { delete W.song(b.dataset.id).doubt; W.save(); render(); W.ui.toast('Marked as checked'); },
    'live-size':b => { W.state.liveSize = Math.round(Math.max(.8, Math.min(1.8, W.state.liveSize + Number(b.dataset.v))) * 10) / 10; W.save(); render(); },
    member:b => W.team.member(b.dataset.id), settings:() => W.team.settings(),
    pick:b => W.services.pick(Number(b.dataset.v)),
    present:() => W.services.preview(W.service(route().name === 'service' ? route().id : W.services.next().id))
  };
  function transpose(n) { const r = route(), s = W.song(r.id); W.songs.viewKey[r.id] = W.music.shiftKey(W.songs.viewKey[r.id] || s.key, n); render(); }
  view.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled && actions[b.dataset.act]) actions[b.dataset.act](b); });
  tabs.addEventListener('click', e => { const b = e.target.closest('button[data-act]'); if (b) actions[b.dataset.act](b); });
  pill.addEventListener('click', livePanel);
  view.addEventListener('click', e => { const a = e.target.closest('[data-from]'); if (a) { W.live.restart(); W.live.startAt(a.dataset.from); } });
  view.addEventListener('input', e => {
    if (e.target.dataset.input === 'pick') W.services.pick(Number(e.target.value), true);
    if (e.target.id === 'q') { W.songs.q.text = e.target.value; document.getElementById('results').innerHTML = W.songs.results(); }
    if (e.target.dataset.input === 'notes') { svc().notes = e.target.value; W.save(); }
  });
  view.addEventListener('change', e => {
    if (e.target.dataset.change === 'seek') W.live.seek(Number(e.target.value));
    if (e.target.dataset.change === 'capo') { W.state.capo = e.target.checked; W.save(); render(); }
    if (e.target.dataset.change === 'chords') { W.state.chords = e.target.checked; W.save(); render(); }
    if (e.target.dataset.change === 'me') { W.state.me = e.target.value; W.save(); render(); W.ui.toast(W.canEdit() ? 'Viewing as a planner' : 'Viewing as a team member'); }
  });
  view.addEventListener('pointerdown', e => { const g = e.target.closest('.grip'); if (g) W.services.drag(e, g); });
  view.addEventListener('keydown', e => { const g = e.target.closest('.grip'); if (g && /^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); W.services.keyMove(g, e.key === 'ArrowUp' ? -1 : 1); } });
  addEventListener('hashchange', () => { if (location.hash.startsWith('#get=')) { W.project.receive(); return; } if (shown) scroll[shown] = view.scrollTop; const r = route(); W.ui.closeAll(); if (r.name === 'live' && !/^live-/.test(shown)) W.live.enter(); W.live.awake(r.name === 'live'); theme(); render(); });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => theme());
  W.app = { render, route, theme };
  theme(); if (location.hash.startsWith('#get=')) W.project.receive(); else render();
  W.share.start();
})(window.W = window.W || {});
