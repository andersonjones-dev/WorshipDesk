/* Service list, planner, assignments and preview. */
(function (W) {
  const U = () => W.ui;
  const today = () => new Date().toLocaleDateString('en-CA');
  const tabOf = {};
  const SECTIONS = ['Welcome','Opening prayer','Scripture reading','Sermon','Offering','Intercessions','Communion','Announcements','Benediction'];
  const sorted = () => W.state.services.slice().sort((a,b) => (a.date + a.time).localeCompare(b.date + b.time));
  const songCount = v => v.items.filter(i => i.type === 'song').length;
  const titleOf = i => i.type === 'song' ? (W.song(i.songId) || {}).title || 'Missing song' : i.title;

  function mine(v) {
    const me = W.me(); if (!me) return { roles:[], leads:[] };
    return { roles: v.roles.filter(r => r.memberId === me.id).map(r => r.role), leads: v.items.filter(i => i.leaderId === me.id).map(titleOf) };
  }
  function yourPart(v) {
    const m = mine(v), { esc } = U();
    if (!m.roles.length && !m.leads.length) return '<p class="part none">You are not assigned to this service.</p>';
    return `<p class="part"><b>Your part:</b> ${esc(m.roles.join(', ') || 'Leading')}${m.leads.length ? `. You lead ${esc(m.leads.join(', '))}` : ''}.</p>`;
  }
  const next = () => sorted().find(v => v.date >= today());
  const parts = d => { const [y,m,day] = d.split('-').map(Number); return new Date(y, m-1, day); };
  function dateBlock(v) {
    const d = parts(v.date);
    return `<div class="date"><b>${d.getDate()}</b><span>${d.toLocaleDateString('en-GB', { weekday:'long' })}<br>${d.toLocaleDateString('en-GB', { month:'long' })}<br>${U().fmtTime(v.time)}</span></div>`;
  }
  /* Time left until the service begins, from its own date and time. */
  function countdown(v) {
    const [h,m] = (v.time || '00:00').split(':').map(Number), at = parts(v.date); at.setHours(h, m, 0, 0);
    let mins = Math.ceil((at - Date.now()) / 60000);
    if (mins <= 0) return '<p class="label">Service time</p><div class="digits"><div><b>Now</b></div></div>';
    const two = n => String(n).padStart(2, '0'), far = mins >= 1440;
    const a = far ? Math.floor(mins / 1440) : Math.floor(mins / 60), b = far ? Math.floor(mins % 1440 / 60) : mins % 60;
    return `<p class="label">Service begins in</p><div class="digits" role="timer"><div><b>${two(a)}</b><small>${far ? 'days' : 'hours'}</small></div><i>:</i><div><b>${two(b)}</b><small>${far ? 'hours' : 'mins'}</small></div></div>`;
  }
  const picked = {};
  const songsOf = v => v.items.filter(i => i.type === 'song');
  /* The "up first" player: scrub or skip through the setlist, then lead from that song. */
  function nowBlock(v) {
    const list = songsOf(v), { esc, icon } = U();
    if (!list.length) return `<div class="rule">Setlist</div><div class="now"><h2>No songs yet</h2><p>Add songs to start this service</p></div>`;
    const k = Math.max(0, Math.min(picked[v.id] || 0, list.length - 1)), it = list[k], s = W.song(it.songId), who = W.member(it.leaderId);
    return `<div class="rule">${k === 0 ? 'Up first' : 'In the set'}</div>
      <div class="now"><h2><a href="#song-${s.id}">${esc(s.title)}</a></h2><p>${esc(who ? who.name + ' leads' : s.artist)}</p></div>
      <input type="range" min="0" max="${Math.max(1, list.length - 1)}" value="${k}" data-input="pick" aria-label="Choose a song in the set" style="--p:${list.length > 1 ? k / (list.length - 1) * 100 : 0}%" ${list.length < 2 ? 'disabled' : ''}>
      <div class="marks"><span>${k + 1} of ${list.length}</span><span>${W.itemKey(it) ? 'Key ' + esc(W.itemKey(it)) : 'Song ' + esc(W.tag(s, ''))}${s.tempo ? ` · ${s.tempo} bpm` : ''}</span></div>
      <div class="transport"><button class="skip" data-act="pick" data-v="-1" aria-label="Previous song" ${k === 0 ? 'disabled' : ''}>${icon('prev')}</button>
        <a class="ring" href="#live-${v.id}" data-from="${it.id}" aria-label="Lead live from ${esc(s.title)}">${icon('play')}</a>
        <button class="skip" data-act="pick" data-v="1" aria-label="Next song" ${k === list.length - 1 ? 'disabled' : ''}>${icon('fwd')}</button></div>`;
  }
  function pick(n, absolute) {
    const v = next(); if (!v) return;
    picked[v.id] = Math.max(0, Math.min(absolute ? n : (picked[v.id] || 0) + n, songsOf(v).length - 1));
    const box = document.getElementById('now');
    if (!absolute) { box.innerHTML = nowBlock(v); return; }
    /* while dragging, keep the slider itself in place so the finger is not dropped */
    const t = document.createElement('div'); t.innerHTML = nowBlock(v);
    ['.rule','.now','.marks','.transport'].forEach(q => box.querySelector(q).replaceWith(t.querySelector(q)));
    box.querySelector('input').style.setProperty('--p', t.querySelector('input').style.getPropertyValue('--p'));
  }
  setInterval(() => { const c = document.getElementById('clock'), v = next(); if (c && v) c.innerHTML = countdown(v); }, 20000);

  function home() {
    const { esc, icon, fmtDate, fmtTime } = U(), all = sorted();
    const up = all.filter(v => v.date >= today()), past = all.filter(v => v.date < today()).reverse(), v = up[0];
    const row = x => `<li class="row"><a href="#service-${x.id}"><span class="t">${esc(x.title)}</span><span class="s">${fmtDate(x.date)}${x.time ? ', ' + fmtTime(x.time) : ''}. ${songCount(x)} song${songCount(x) === 1 ? '' : 's'}</span></a>${icon('next')}</li>`;
    const head = '<header class="top"><p class="brand">Worship<b>Desk</b></p></header>';
    const create = W.canEdit() ? `<button class="btn wide outline" data-act="service-new">${icon('plus')}New service</button>` : '';
    const more = `${up.length > 1 ? `<h2 class="h">Later</h2><ul class="list">${up.slice(1).map(row).join('')}</ul>` : ''}${past.length ? `<h2 class="h">Past services</h2><ul class="list">${past.map(row).join('')}</ul>` : ''}`;
    if (!v) return head + U().empty('No service coming up', W.canEdit() ? 'Plan the next one and it will appear here.' : 'Your worship leader has not planned the next one yet.') + create + more;
    let n = 0;
    return `${head}<div class="split"><div class="side">
      <section class="clock"><div id="clock">${countdown(v)}</div><p class="when">${fmtDate(v.date, true)}${v.time ? ' at ' + fmtTime(v.time) : ''}</p></section>
      <section id="now">${nowBlock(v)}</section></div>
      <div class="main-col"><section class="session"><header><div><h3>${esc(v.title)}</h3><p>${songCount(v)} songs, ${v.items.length - songCount(v)} moments</p></div><a class="link" href="#service-${v.id}">${W.canEdit() ? 'Plan service' : 'View service'}${icon('next')}</a></header>
      <ol class="flow">${songsOf(v).map(i => { const s = W.song(i.songId); return `<li><a href="#song-${s.id}"><em>${String(++n).padStart(2, '0')}</em><span><b>${esc(s.title)}</b><small>${esc((W.member(i.leaderId) || {}).name || s.artist)}</small></span><span class="k">${esc(W.tag(s, W.itemKey(i)))}</span></a></li>`; }).join('')}</ol>
      ${yourPart(v)}</section>${create}${more}</div></div>`;
  }

  function orderTab(v) {
    const { esc, icon, fmtDate } = U(), edit = W.canEdit(); let n = 0;
    const list = v.items.map(i => {
      const who = i.leaderId && W.member(i.leaderId);
      if (i.type === 'section') return `<li class="item section" data-id="${i.id}">${edit ? `<button class="ib grip" aria-label="Drag to reorder ${esc(i.title)}">${icon('grip')}</button>` : ''}
        <button class="main" data-act="item" data-id="${i.id}" ${edit ? '' : 'disabled'}><span class="t">${esc(i.title)}</span>${i.note || who ? `<span class="s">${esc([who && who.name, i.note].filter(Boolean).join('. '))}</span>` : ''}</button></li>`;
      const s = W.song(i.songId) || {};
      return `<li class="item song" data-id="${i.id}">${edit ? `<button class="ib grip" aria-label="Drag to reorder ${esc(s.title)}">${icon('grip')}</button>` : ''}
        <button class="main" data-act="${edit ? 'item' : 'open-song'}" data-id="${edit ? i.id : i.songId}"><span class="slip">${++n}</span><span><span class="t">${esc(s.title)}</span><span class="s">${esc([who && who.name, i.note].filter(Boolean).join('. ') || s.artist)}</span></span></button>
        <span class="keytag ${i.key && i.key !== s.key ? 'changed' : ''}">${esc(W.tag(s, W.itemKey(i)))}</span></li>`;
    }).join('');
    return `${v.items.length ? `<ol class="order" id="order">${list}</ol>` : U().empty('An empty service', edit ? 'Add songs and sections, then drag them into order.' : 'Nothing has been added yet.')}
      ${edit ? `<div class="pair"><button class="btn" data-act="add-song">${icon('plus')}Song</button><button class="btn outline" data-act="add-section">${icon('plus')}Section</button></div>` : ''}`;
  }
  function teamTab(v) {
    const { esc, icon } = U(), edit = W.canEdit();
    return `${v.roles.length ? `<ul class="list roles">${v.roles.map(r => { const m = W.member(r.memberId); return `<li class="row"><button class="main" data-act="role" data-id="${r.id}" ${edit ? '' : 'disabled'}><span class="s">${esc(r.role)}</span><span class="t ${m ? '' : 'open'}">${m ? esc(m.name) : 'Not assigned'}</span></button>${edit ? icon('next') : ''}</li>`; }).join('')}</ul>`
      : U().empty('No responsibilities yet', edit ? 'Add who leads, sings, plays and runs slides.' : 'No one has been assigned yet.')}
      ${edit ? `<button class="btn wide outline" data-act="role-new">${icon('plus')}Add responsibility</button>` : ''}`;
  }
  function notesTab(v) {
    const { esc } = U();
    return W.canEdit() ? `<label class="lab">Service notes<textarea class="field" rows="9" data-input="notes" placeholder="Sound check time, dress, anything the team should know.">${esc(v.notes)}</textarea></label><p class="hint" id="saved">Saved as you type.</p>`
      : v.notes ? `<p class="paper pre">${esc(v.notes)}</p>` : U().empty('No notes', 'Notes from your worship leader will show here.');
  }

  function planner(id) {
    const v = W.service(id), { esc, icon, fmtDate, fmtTime } = U();
    if (!v) return U().empty('Service not found', 'It may have been deleted.', '<a class="btn" href="#services">Back to services</a>');
    const tab = tabOf[id] || 'order';
    return `<header class="bar"><a class="ib" href="#services" aria-label="Back to services">${icon('back')}</a><span></span>${W.canEdit() ? `<button class="ib" data-act="service-edit" aria-label="Edit, duplicate or delete service">${icon('more')}</button>` : ''}</header>
    <div class="split"><div class="side"><div class="hero">${dateBlock(v)}<h1>${esc(v.title)}</h1></div>
    <div class="pair"><button class="btn outline" data-act="preview">${icon('eye')}Preview</button><a class="btn gold" href="#live-${id}">${icon('play')}Lead live</a></div>
    <div class="pair"><a class="btn outline" href="#project-${id}">${icon('screen')}Project</a><button class="btn outline" data-act="send">${icon('next')}To laptop</button></div>
    ${W.canEdit() ? '<div class="pair"><button class="btn outline" data-act="share">Share setlist</button><button class="btn outline" data-act="team-link">Team link</button></div>' : '<button class="btn outline wide" data-act="share">Share setlist</button>'}
    ${W.canEdit() ? '' : yourPart(v)}</div><div class="main-col">
    <div class="seg3" role="tablist">${[['order','Order'],['team','Team'],['notes','Notes']].map(([k,t]) => `<button role="tab" data-act="stab" data-v="${k}" aria-pressed="${tab === k}">${t}</button>`).join('')}</div>
    ${tab === 'order' ? orderTab(v) : tab === 'team' ? teamTab(v) : notesTab(v)}</div></div>`;
  }

  function edit(id, withSong) {
    const old = id && W.service(id), { field, esc } = U();
    const nextSunday = () => { const d = new Date(); d.setDate(d.getDate() + ((7 - d.getDay()) % 7 || 7)); return d.toLocaleDateString('en-CA'); };
    const d = old || { title:'Sunday Worship', date:nextSunday(), time:'09:30' };
    const sh = U().sheet({ title: old ? 'Service details' : 'New service',
      html: () => `${field('Name', 'title', d.title)}<div class="duo">${field('Date', 'date', d.date, 'type="date"')}${field('Time', 'time', d.time, 'type="time"')}</div><p class="error" role="alert"></p>
        <button class="btn wide" data-do="save">${old ? 'Save details' : 'Create service'}</button>${old ? '<button class="btn outline wide" data-do="dup">Duplicate for next week</button><button class="btn quiet danger-text wide" data-do="del">Delete service</button>' : ''}`,
      on:{
        save:() => { const v = U().read(sh.body); if (!v.title || !v.date) { sh.body.querySelector('.error').textContent = 'Add a name and a date.'; return; }
          if (old) { Object.assign(old, v); W.save(); sh.close(); W.app.render(); U().toast('Details saved'); return; }
          const n = Object.assign({ id:W.uid(), notes:'', items: withSong ? [{ id:W.uid(), type:'song', songId:withSong, key:'', leaderId:'', note:'' }] : [], roles: W.me() ? [{ id:W.uid(), role:'Worship leader', memberId:W.me().id }] : [] }, v);
          W.state.services.push(n); W.save(); sh.close(); location.hash = 'service-' + n.id; U().toast('Service created'); },
        dup:() => { const c = JSON.parse(JSON.stringify(old)); const [y,m,day] = c.date.split('-').map(Number); c.id = W.uid(); c.date = new Date(y, m-1, day + 7).toLocaleDateString('en-CA');
          c.items.forEach(i => i.id = W.uid()); W.state.services.push(c); W.save(); sh.close(); location.hash = 'service-' + c.id; U().toast('Copied to the following week'); },
        del:() => U().confirm('Delete this service?', `${old.title} on ${U().fmtDate(old.date)} will be removed. Songs stay in the library.`, 'Delete service', () => {
          const before = W.state.services.slice(); W.state.services = before.filter(x => x !== old); W.save(); sh.close(); location.hash = 'services';
          U().toast('Service deleted', () => { W.state.services = before; W.save(); W.app.render(); }); })
      } });
  }

  function addSong(v) {
    const { esc, icon } = U(); let text = '', added = 0;
    const rows = () => { const t = text.toLowerCase(); const l = W.state.songs.filter(s => W.matches(s, t)).sort((a,b) => a.title.localeCompare(b.title));
      return l.length ? l.map(s => { const n = v.items.filter(i => i.songId === s.id).length; return `<li><button data-do="pick" data-id="${s.id}"><span><b>${esc(s.title)}</b><small>${esc(s.artist)}, ${s.key ? 'key ' + esc(s.key) : 'song ' + esc(W.tag(s, ''))}${W.sungText(s.id) ? '. ' + W.sungText(s.id) : ''}${n ? '. In this service' : ''}</small></span>${icon('plus')}</button></li>`; }).join('') : '<li class="hint">No songs match. Add new songs from the Songs tab.</li>'; };
    const sh = U().sheet({ title:'Add songs',
      html: () => `<div class="search">${icon('search')}<input type="search" placeholder="Title, number or artist" aria-label="Search songs" value="${esc(text)}"></div><ul class="picks">${rows()}</ul><button class="btn wide sticky" data-x>Done</button>`,
      ready: b => b.querySelector('input').oninput = e => { text = e.target.value; b.querySelector('.picks').innerHTML = rows(); },
      on:{ pick:b => { v.items.push({ id:W.uid(), type:'song', songId:b.dataset.id, key:'', leaderId:'', note:'' }); W.save(); added++; W.app.render(); sh.render(); U().toast(`${W.song(b.dataset.id).title} added`); } } });
  }
  function addSection(v) {
    const { esc, field } = U();
    const push = t => { v.items.push({ id:W.uid(), type:'section', title:t, note:'', leaderId:'' }); W.save(); W.app.render(); U().toast(`${t} added`); };
    U().sheet({ title:'Add a section',
      html: () => `<div class="chips">${SECTIONS.map(s => `<button data-do="pick">${esc(s)}</button>`).join('')}</div>${field('Or name your own', 'title', '', 'placeholder="Testimony"')}<button class="btn wide" data-do="own">Add section</button>`,
      on:{ pick:(b, s) => { s.close(); push(b.textContent); }, own:(b, s) => { const t = U().read(s.body).title; if (!t) { s.body.querySelector('[name=title]').focus(); return; } s.close(); push(t); } } });
  }

  function item(v, itemId) {
    const it = v.items.find(i => i.id === itemId); if (!it) return;
    const { esc, select, field, icon } = U(), song = it.type === 'song' && W.song(it.songId);
    const at = () => v.items.indexOf(it);
    const keep = b => { const f = U().read(b); if ('note' in f) it.note = f.note; if ('leaderId' in f) it.leaderId = f.leaderId; if ('title' in f && f.title) it.title = f.title; W.save(); };
    const bump = (sh, n) => { keep(sh.body); const k = W.music.shiftKey(W.itemKey(it), n); it.key = k === song.key ? '' : k; W.save(); W.app.render(); sh.render(); };
    const move = (sh, n) => { keep(sh.body); const i = at(), j = i + n; if (j < 0 || j >= v.items.length) return; v.items.splice(i, 1); v.items.splice(j, 0, it); W.save(); W.app.render(); sh.render(); };
    U().sheet({ title: titleOf(it),
      html: () => `${song ? !W.itemKey(it) ? select('Key for this service', 'setkey', '', [['','Not set']].concat(W.music.MAJOR.concat(W.music.MINOR).map(k => [k,k]))) : `${U().stepper(W.itemKey(it), it.key ? (song.key ? `This service only. Library key is ${song.key}` : 'This service only') : 'Same as the library')}${it.key ? `<button class="btn quiet wide" data-do="libkey">${song.key ? 'Use library key' : 'Remove key'}</button>` : ''}` : field('Name', 'title', it.title)}
        ${select('Led by', 'leaderId', it.leaderId || '', [['','No one yet']].concat(W.state.members.map(m => [m.id, m.name])))}
        ${song && W.usualKey(song.id, it.leaderId) && W.usualKey(song.id, it.leaderId) !== W.itemKey(it) ? `<button class="btn outline wide usual" data-do="usual">Use ${esc(W.usualKey(song.id, it.leaderId))}, ${esc((W.member(it.leaderId) || {}).name || 'their')}'s usual key</button>` : ''}
        <label class="lab">Note for this service<textarea class="field" name="note" rows="2" placeholder="Repeat the refrain, keys only for verse 1">${esc(it.note)}</textarea></label>
        <div class="pair"><button class="btn outline" data-do="earlier" ${at() === 0 ? 'disabled' : ''}>${icon('up')}Move up</button><button class="btn outline" data-do="later" ${at() === v.items.length - 1 ? 'disabled' : ''}>${icon('down')}Move down</button></div>
        ${song ? '<button class="btn outline wide" data-do="open">Open song</button>' : ''}<button class="btn wide" data-x>Done</button><button class="btn quiet danger-text wide" data-do="del">Remove from service</button>`,
      ready: (b, sh) => b.querySelectorAll('[name]').forEach(el => el.addEventListener('input', () => { keep(b); if (el.name === 'setkey') { it.key = el.value; W.save(); } W.app.render(); if (el.name === 'setkey' || el.name === 'leaderId') sh.render(); })),
      on:{ hear:b => W.hear(b.dataset.key), usual:(b, sh) => { keep(sh.body); const k = W.usualKey(song.id, it.leaderId); it.key = k === song.key ? '' : k; W.save(); W.app.render(); sh.render(); }, down:(b, sh) => bump(sh, -1), up:(b, sh) => bump(sh, 1), libkey:(b, sh) => { keep(sh.body); it.key = ''; W.save(); W.app.render(); sh.render(); },
        earlier:(b, sh) => move(sh, -1), later:(b, sh) => move(sh, 1),
        open:(b, sh) => { sh.close(); location.hash = 'song-' + song.id; },
        del:(b, sh) => { const i = at(), label = titleOf(it); v.items.splice(i, 1); W.save(); sh.close(); W.app.render(); U().toast(`${label} removed`, () => { v.items.splice(i, 0, it); W.save(); W.app.render(); }); } } });
  }

  function role(v, roleId) {
    const r = v.roles.find(x => x.id === roleId), { select, field, esc } = U();
    const roleName = r ? r.role : '';
    U().sheet({ title: r ? r.role : 'Add responsibility',
      html: () => `${r ? '' : `${field('Responsibility', 'role', '', 'list="rolelist" placeholder="Keys, vocals, slides"')}<datalist id="rolelist">${['Worship leader','Vocals','Keys','Acoustic guitar','Electric guitar','Bass','Drums','Slides','Sound','Reader'].map(x => `<option value="${x}">`).join('')}</datalist>`}
        ${select('Person', 'memberId', r ? r.memberId : '', [['','Not assigned']].concat(W.state.members.map(m => [m.id, m.name + (m.roles.includes(roleName) ? ' (usually does this)' : '')])))}
        <p class="error" role="alert"></p><button class="btn wide" data-do="save">Save</button>${r ? '<button class="btn quiet danger-text wide" data-do="del">Remove responsibility</button>' : ''}`,
      on:{ save:(b, sh) => { const f = U().read(sh.body); if (!r && !f.role) { sh.body.querySelector('.error').textContent = 'Name the responsibility.'; return; }
          if (r) r.memberId = f.memberId; else v.roles.push({ id:W.uid(), role:f.role, memberId:f.memberId }); W.save(); sh.close(); W.app.render(); U().toast('Team updated'); },
        del:(b, sh) => { const i = v.roles.indexOf(r); v.roles.splice(i, 1); W.save(); sh.close(); W.app.render(); U().toast(`${r.role} removed`, () => { v.roles.splice(i, 0, r); W.save(); W.app.render(); }); } } });
  }

  function asText(v) {
    let n = 0;
    return [v.title, U().fmtDate(v.date, true) + (v.time ? ', ' + U().fmtTime(v.time) : ''), '',
      ...v.items.map(i => { if (i.type !== 'song') return `• ${i.title}${i.note ? ': ' + i.note : ''}`;
        const k = W.itemKey(i), who = i.leaderId && W.member(i.leaderId);
        return `${++n}. ${titleOf(i)}${k ? ' (' + k + ')' : ''}${who ? ', ' + who.name : ''}`; }), '',
      ...v.roles.map(r => `${r.role}: ${(W.member(r.memberId) || {}).name || 'open'}`), v.notes ? '\n' + v.notes : ''].join('\n').trim();
  }
  /* The phone's own share menu (WhatsApp and so on); copying where there is none. */
  async function share(v) {
    const text = asText(v) + (W.share.link() ? '\n\nLive plan: ' + W.share.link() : '');
    if (navigator.share) try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; }
    U().copy(text, 'Setlist copied. Paste it into WhatsApp.');
  }
  function preview(v) {
    const { esc } = U(); let words = false;
    const sh = U().sheet({ title:'Preview',
      html: () => { let n = 0; return `<label class="switch"><input type="checkbox" ${words ? 'checked' : ''}><span>Include lyrics</span></label>
        <article class="program"><h3>${esc(v.title)}</h3><p class="when">${U().fmtDate(v.date, true)}${v.time ? ' at ' + U().fmtTime(v.time) : ''}</p>
        <ol>${v.items.map(i => { if (i.type === 'section') return `<li class="sec"><b>${esc(i.title)}</b>${i.note ? `<span>${esc(i.note)}</span>` : ''}</li>`;
          const s = W.song(i.songId); return `<li><b>${++n}. ${esc(s.title)}</b><span>Key of ${esc(W.itemKey(i))}${i.leaderId && W.member(i.leaderId) ? ', led by ' + esc(W.member(i.leaderId).name) : ''}</span>${words ? U().chart(s, W.itemKey(i), false) : ''}</li>`; }).join('')}</ol>
        ${v.roles.length ? `<h4>Serving</h4><dl>${v.roles.map(r => `<div><dt>${esc(r.role)}</dt><dd>${esc((W.member(r.memberId) || {}).name || 'Open')}</dd></div>`).join('')}</dl>` : ''}
        ${v.notes ? `<h4>Notes</h4><p class="pre">${esc(v.notes)}</p>` : ''}</article><button class="btn wide" data-do="copy">Copy order to share</button>`; },
      ready: b => b.querySelector('input').onchange = e => { words = e.target.checked; sh.render(); },
      on:{ copy:() => U().copy(asText(v), 'Order copied. Paste it into your team chat.') } });
  }

  /* Drag to reorder, by the handle. Works with touch, pencil and mouse. */
  function drag(e, handle) {
    const list = handle.closest('.order'), li = handle.closest('.item'), v = W.service(W.app.route().id);
    if (!list || !v || (e.button && e.button !== 0)) return;
    e.preventDefault();
    const scroller = document.getElementById('view'), items = [...list.children], from = items.indexOf(li);
    const tops = items.map(x => x.offsetTop), hs = items.map(x => x.offsetHeight), gap = items[1] ? tops[1] - tops[0] - hs[0] : 0;
    const startY = e.clientY, startScroll = scroller.scrollTop; let y = startY, to = from, raf;
    li.classList.add('dragging'); list.classList.add('sorting');
    try { handle.setPointerCapture(e.pointerId); } catch (_) {}
    const paint = () => {
      const dy = y - startY + scroller.scrollTop - startScroll, mid = tops[from] + hs[from] / 2 + dy;
      li.style.transform = `translateY(${dy}px)`;
      to = 0; items.forEach((x, i) => { if (i !== from && mid > tops[i] + hs[i] / 2) to++; });
      items.forEach((x, i) => { if (i === from) return; const shift = i > from && i <= to ? -(hs[from] + gap) : i < from && i >= to ? hs[from] + gap : 0; x.style.transform = shift ? `translateY(${shift}px)` : ''; });
    };
    const loop = () => { const r = scroller.getBoundingClientRect(); const s = y < r.top + 70 ? -8 : y > r.bottom - 110 ? 8 : 0; if (s) { scroller.scrollTop += s; paint(); } raf = requestAnimationFrame(loop); };
    const move = ev => { y = ev.clientY; paint(); };
    const end = ev => {
      cancelAnimationFrame(raf); handle.removeEventListener('pointermove', move); handle.removeEventListener('pointerup', end); handle.removeEventListener('pointercancel', end);
      if (ev.type === 'pointerup' && to !== from) { const [m] = v.items.splice(from, 1); v.items.splice(to, 0, m); W.save(); U().toast('Order saved'); }
      W.app.render();
    };
    handle.addEventListener('pointermove', move); handle.addEventListener('pointerup', end); handle.addEventListener('pointercancel', end); raf = requestAnimationFrame(loop);
  }
  function keyMove(handle, n) {
    const v = W.service(W.app.route().id), id = handle.closest('.item').dataset.id, i = v.items.findIndex(x => x.id === id), j = i + n;
    if (j < 0 || j >= v.items.length) return;
    const [m] = v.items.splice(i, 1); v.items.splice(j, 0, m); W.save(); W.app.render();
    document.querySelector(`.item[data-id="${id}"] .grip`).focus();
  }

  W.services = { home, pick, next, dateBlock, planner, edit, addSong, addSection, item, role, preview, share, drag, keyMove, tabOf, sorted, asText };
})(window.W = window.W || {});
