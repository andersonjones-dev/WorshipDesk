/* The team link. A signed-in planner publishes the coming services; anyone holding the
   secret link sees them, view only. A member's view is kept apart from their own app data. */
(function (W) {
  const U = () => W.ui, LEAD = 'worshipdesk.share', TEAM = 'worshipdesk.team', SHARES = '/rest/v1/worshipdesk_shares';
  const read = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  let L = read(LEAD), T = read(TEAM);
  const saveL = () => write(LEAD, L), saveT = () => write(TEAM, T);
  const today = () => new Date().toLocaleDateString('en-CA');
  const linkFor = code => location.origin + location.pathname + '#t=' + code;
  const newCode = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18)))).replace(/\+/g, '-').replace(/\//g, '_');
  const hash = t => { let h = 5381; for (let i = 0; i < t.length; i++) h = (h * 33 ^ t.charCodeAt(i)) >>> 0; return h + ':' + t.length; };

  /* ---------- the planner's side ---------- */
  function build() {
    const services = W.state.services.filter(v => v.date >= today()).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).slice(0, 8)
      .map(v => ({ id: v.id, title: v.title, date: v.date, time: v.time, notes: v.notes, roles: v.roles.map(r => ({ role: r.role, memberId: r.memberId })),
        items: v.items.map(i => ({ id: i.id, type: i.type, title: i.title, note: i.note, songId: i.songId, leaderId: i.leaderId, key: i.type === 'song' ? W.itemKey(i) : '' })) }));
    const used = new Set([].concat(...services.map(v => v.items.map(i => i.songId))));
    return { v: 1, services, songs: W.state.songs.filter(s => used.has(s.id)).map(s => ({ id: s.id, type: s.type, number: s.number, title: s.title, artist: s.artist, key: s.key, chart: s.chart, order: s.order, chorus: s.chorus })),
      members: W.state.members.map(m => ({ id: m.id, name: m.name, roles: m.roles })) };
  }
  const authed = async (path, opts) => W.cloud.request(path, Object.assign({ token: await W.cloud.auth() }, opts));
  let sending = false, again = false;
  /* Only a device holding the newest backup may publish, so an old phone cannot undo the leader's changes. */
  async function publish(force) {
    if (!L.code || !W.cloud.signedIn()) return false;
    if (sending) { again = true; return false; }
    sending = true;
    try {
      const data = build(), h = hash(JSON.stringify(data));
      if (!force && h === L.sent && !L.dirty) return true;
      if (!await W.cloud.current()) return false;
      const out = await authed(SHARES + '?code=eq.' + L.code, { method: 'PATCH', body: { data, updated_at: new Date().toISOString() }, prefer: 'return=representation' });
      if (!out.length) { L = {}; saveL(); return false; }
      L.sent = h; L.at = out[0].updated_at; L.dirty = false; saveL(); return true;
    } catch (e) { L.dirty = true; saveL(); if (force) throw e; return false; }
    finally { sending = false; if (again) { again = false; publish(); } }
  }
  async function send(text, done) {
    if (navigator.share) try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; }
    U().copy(text, done);
  }
  const message = () => 'Worship team, here is our service plan. Open it, pick your name and you are set.\n' + linkFor(L.code);
  const when = t => t ? new Date(t).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '';

  function leaderSheet() {
    const { esc } = U(); let busy = W.cloud.signedIn(), error = '';
    const sh = U().sheet({ title: 'Team link',
      html: () => {
        if (!W.cloud.signedIn()) return '<p class="hint">Sign in once to create a link for your team. They will not need to sign in.</p><button class="btn wide" data-do="signin">Sign in</button>';
        if (busy) return '<p class="hint">One moment…</p>';
        const err = error ? `<p class="error" role="alert">${esc(error)}</p>` : '';
        if (!L.code) return `${err}<p class="hint">One permanent link that always shows your coming services. Anyone who has it can see them, with names and lyrics, but cannot change anything.</p><button class="btn wide" data-do="create">Create team link</button>`;
        return `${err}<p class="hint">Your changes reach the team by themselves when you are online. Last sent: ${esc(when(L.at) || 'not yet')}.</p><p class="teamlink">${esc(linkFor(L.code))}</p>
          <button class="btn wide" data-do="share">Share on WhatsApp</button><button class="btn outline wide" data-do="now">Send changes now</button>
          <button class="btn quiet wide" data-do="reset">Reset link</button><button class="btn quiet danger-text wide" data-do="stop">Stop sharing</button>`;
      },
      on: {
        signin: () => { sh.close(); W.cloud.signIn(); },
        create: () => act(async () => { if (!await W.cloud.current()) throw new Error('Open Settings and choose which backup to keep first.');
          const code = newCode(), data = build(), out = await authed(SHARES, { method: 'POST', body: { code, data }, prefer: 'return=representation' });
          L = { code, sent: hash(JSON.stringify(data)), at: out[0].updated_at }; saveL(); }),
        share: () => send(message(), 'Link copied. Paste it into WhatsApp.'),
        now: () => act(async () => { if (!await publish(true)) throw new Error('Not sent. Open Settings and check your backup, then try again.'); U().toast('Sent to your team'); }),
        reset: () => U().confirm('Reset the link?', 'The old link stops working. You will need to share the new one with your team.', 'Reset link', () => act(async () => {
          const code = newCode(); await authed(SHARES + '?code=eq.' + L.code, { method: 'PATCH', body: { code } }); L.code = code; saveL(); })),
        stop: () => U().confirm('Stop sharing?', 'Your team will no longer see your services.', 'Stop sharing', () => act(async () => { await authed(SHARES + '?code=eq.' + L.code, { method: 'DELETE' }); L = {}; saveL(); }))
      } });
    async function act(fn) { busy = true; error = ''; sh.render(); try { await fn(); } catch (e) { error = e.message; } busy = false; sh.render(); }
    if (busy) act(async () => { const row = (await authed(SHARES + '?select=code,updated_at'))[0];
      if (!row) L = {}; else if (row.code !== L.code) L = { code: row.code, at: row.updated_at }; saveL(); });
  }

  /* ---------- a team member's side ---------- */
  let el = null, timer = 0, song = null, service = null, offline = false, dead = false, picking = false;
  const who = () => T.data && T.who && (T.data.members.find(m => m.id === T.who) || (T.who === 'guest' ? { id: 'guest', name: 'Guest', roles: [] } : null));
  const coming = () => T.data ? T.data.services.filter(v => v.date >= today()) : [];
  function wantsChords(m) { if (!m || m.id === 'guest') return false; return !m.roles.length || m.roles.some(r => !/vocal|sing|drum|slide|sound|projec/i.test(r)); }

  async function refresh() {
    const code = T.code; if (!code) return;
    try {
      const d = await W.cloud.request('/rest/v1/rpc/worshipdesk_team', { method: 'POST', body: { p_code: code } });
      if (T.code !== code) return;
      offline = false; dead = !d;
      if (d) { T.data = d.data; T.at = Date.now(); T.seen = T.seen || {};
        d.data.services.forEach(v => v.items.forEach(i => { if (i.type === 'song' && !(i.id in T.seen)) T.seen[i.id] = i.key; })); }
      else delete T.data;
      saveT();
    } catch (e) { offline = true; }
    draw();
  }

  const roleLine = (v, m) => v.roles.filter(r => r.memberId === m.id).map(r => r.role).join(', ');
  function chartFor(s, key) {
    const { esc } = U(), cp = T.capo && s.key && key ? W.music.capo(key) : null, shown = cp && cp.fret ? cp.shape : key;
    return W.follow.sequence(s).map(p => `<div class="spart${p.chorus ? ' chorus' : ''}">${p.label && !/^#/.test(p.raw) ? `<h4>${esc(p.label)}</h4>` : ''}${U().chart({ chart: p.raw, key: s.key }, shown, T.chords)}</div>`).join('');
  }
  function draw() {
    if (!el) return;
    const { esc, icon, fmtDate, fmtTime } = U(), y = el.scrollTop, m = who(), list = coming();
    const leave = '<button class="btn quiet wide" data-t="close">Use my own WorshipDesk</button><button class="btn quiet danger-text wide" data-t="leave">Leave this team</button>';
    if (dead) el.innerHTML = `<h1>This link no longer works</h1><p class="hint">Ask your worship leader for the new one.</p>${leave}`;
    else if (!T.data) el.innerHTML = `<h1>${offline ? 'No internet' : 'Opening your team…'}</h1><p class="hint">${offline ? 'Connect once to load the service. After that it stays on this phone.' : 'One moment.'}</p>${offline ? '<button class="btn wide" data-t="retry">Try again</button>' : ''}${leave}`;
    else if (!m || picking) {
      const next = list[0];
      el.innerHTML = `<h1>Who are you?</h1><p class="hint">Pick once. This phone remembers.</p><ul class="picks">${T.data.members.map(p => `<li><button data-t="who" data-v="${esc(p.id)}"><span><b>${esc(p.name)}</b><small>${esc((next && roleLine(next, p)) || p.roles.join(', '))}</small></span></button></li>`).join('')}</ul><button class="btn outline wide" data-t="who" data-v="guest">I’m not on the list</button>${leave}`;
    } else {
      const v = list.find(x => x.id === service) || list[0];
      const status = offline ? 'Offline. Last updated ' + when(T.at) : 'Updated ' + when(T.at);
      const item = v && v.items.find(i => i.id === song), s = item && T.data.songs.find(x => x.id === item.songId);
      if (s) {
        const key = item.key, cp = s.key && key ? W.music.capo(key) : null, has = /\[[^\]]+\]/.test(s.chart), lead = T.data.members.find(x => x.id === item.leaderId);
        el.innerHTML = `<div class="tv-top"><button class="ib" data-t="back" aria-label="Back to the order">${icon('back')}</button><span>${esc(status)}</span></div><h1>${esc(s.title)}</h1><p class="hint">${[key && 'Key of ' + esc(key), lead && 'Led by ' + esc(lead.name)].filter(Boolean).join('. ')}</p>
          <div class="tv-tools">${has ? `<button data-t="chords" aria-pressed="${!!T.chords}">${T.chords ? 'Chords on' : 'Show chords'}</button>` : ''}${has && T.chords && cp && cp.fret ? `<button data-t="capo" aria-pressed="${!!T.capo}">${T.capo ? `${cp.shape} shapes, capo ${cp.fret}` : 'Guitar capo ' + cp.fret}</button>` : ''}</div>${chartFor(s, key)}`;
      } else {
        let n = 0;
        const mine = v && (roleLine(v, m) || v.items.some(i => i.leaderId === m.id));
        el.innerHTML = `<div class="tv-top"><span>${esc(status)}</span><button data-t="rename">${esc(m.name)} · change</button></div>` + (!v ? '<h1>No service planned yet</h1><p class="hint">It will appear here when your leader adds it.</p>' :
          `<h1>${esc(v.title)}</h1><p class="hint">${fmtDate(v.date, true)}${v.time ? ', ' + fmtTime(v.time) : ''}</p>
          ${m.id === 'guest' ? '' : `<p class="tv-part"><b>${mine ? 'Your part: ' + esc(roleLine(v, m) || 'Leading') : 'You are not assigned to this service.'}</b>${v.items.some(i => i.leaderId === m.id) ? '<br>Songs you lead are marked.' : ''}</p>`}
          <h3 class="h">Order of service</h3><ul class="tv-list">${v.items.map(i => { if (i.type !== 'song') return `<li class="sec">${esc(i.title)}${i.note ? `<small>${esc(i.note)}</small>` : ''}</li>`;
            const sg = T.data.songs.find(x => x.id === i.songId) || { title: 'Song' }, lead = T.data.members.find(x => x.id === i.leaderId), changed = T.seen && T.seen[i.id] !== undefined && T.seen[i.id] !== i.key;
            return `<li><button class="${i.leaderId === m.id ? 'mine' : ''}" data-t="song" data-v="${esc(i.id)}"><em>${++n}</em><span><b>${esc(sg.title)}</b><small>${esc([lead && 'Led by ' + lead.name, i.note].filter(Boolean).join('. '))}${changed ? ' <i>Key changed</i>' : ''}</small></span><strong>${esc(i.key)}</strong></button></li>`; }).join('')}</ul>
          ${v.roles.length ? `<h3 class="h">Serving</h3><dl class="tv-roles">${v.roles.map(r => `<div><dt>${esc(r.role)}</dt><dd>${esc((T.data.members.find(x => x.id === r.memberId) || {}).name || 'Open')}</dd></div>`).join('')}</dl>` : ''}
          ${v.notes ? `<h3 class="h">Notes</h3><p class="pre">${esc(v.notes)}</p>` : ''}`) +
          (list.length > 1 ? `<h3 class="h">Other services</h3>${list.filter(x => x !== v).map(x => `<button class="btn outline wide" data-t="service" data-v="${esc(x.id)}">${esc(x.title)}, ${fmtDate(x.date)}</button>`).join('')}` : '') +
          '<p class="hint">View only. Only your leader can change this.</p>' + leave;
      }
    }
    el.scrollTop = y;
  }
  function tap(e) {
    const b = e.target.closest('button[data-t]'); if (!b) return;
    const a = b.dataset.t, v = b.dataset.v; let top = true;
    if (a === 'who') { T.who = v; picking = false; saveT(); T.chords = wantsChords(who()); saveT(); }
    if (a === 'rename') picking = true;
    if (a === 'song') song = v; if (a === 'back') song = null; if (a === 'service') service = v;
    if (a === 'chords') { T.chords = !T.chords; top = false; saveT(); }
    if (a === 'capo') { T.capo = !T.capo; top = false; saveT(); }
    if (a === 'retry') { offline = false; refresh(); }
    if (a === 'close') return close();
    if (a === 'leave') return U().confirm('Leave this team?', 'You can join again with the link.', 'Leave', () => { close(); T = {}; saveT(); W.app.render(); });
    draw(); if (top) el.scrollTop = 0;
  }
  function open() {
    if (!T.code) return;
    if (!el) { el = document.createElement('div'); el.className = 'teamview'; el.addEventListener('click', tap); document.getElementById('app').insertBefore(el, document.getElementById('layers')); }
    T.open = true; saveT(); song = null; picking = false; draw(); refresh();
    clearInterval(timer); timer = setInterval(() => { if (!document.hidden) refresh(); }, 60000);
  }
  function close() { clearInterval(timer); if (el) el.remove(); el = null; T.open = false; saveT(); W.app.render(); }
  /* Accepts the whole link or just its code. */
  function join(input) {
    const m = String(input).trim().match(/(?:#t=)?([A-Za-z0-9_-]{20,40})\s*$/);
    if (!m) return false;
    if (T.code !== m[1]) { T = { code: m[1] }; dead = false; }
    U().closeAll(); open(); return true;
  }

  function panel() {
    return T.code ? '<h3 class="h">Your team</h3><button class="btn outline wide" data-do="teamopen">Open the team’s service</button>'
      : '<h3 class="h">Your team</h3><button class="btn outline wide" data-do="teamjoin">Join with a team link</button>';
  }
  function joinSheet() {
    U().sheet({ title: 'Join your team',
      html: () => `<p class="hint">Copy the link your leader sent, then paste it here.</p>${U().field('Team link', 'link', '', 'autocapitalize="off" autocomplete="off"')}<p class="error" role="alert"></p><button class="btn wide" data-do="go">Join</button>`,
      on: { go: (b, sh) => { if (!join(sh.body.querySelector('[name=link]').value)) sh.body.querySelector('.error').textContent = 'That does not look like a team link.'; } } });
  }
  const on = { teamopen: () => { U().closeAll(); open(); }, teamjoin: () => joinSheet() };

  function fromAddress() {
    const m = location.hash.match(/^#t=(.+)$/); if (!m) return false;
    history.replaceState(null, '', location.pathname); return join(m[1]);
  }
  addEventListener('hashchange', fromAddress);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (el) refresh(); else if (L.dirty) publish(); } });
  addEventListener('online', () => { if (el) refresh(); else if (L.dirty) publish(); });
  function start() { if (!fromAddress() && T.code && T.open && !location.hash) open(); }
  W.share = { build, publish, leaderSheet, panel, on, join, start, open, joined: () => !!T.code,
    link: () => L.code && W.cloud.signedIn() ? linkFor(L.code) : '', forget: () => { L = {}; saveL(); } };
})(window.W = window.W || {});
