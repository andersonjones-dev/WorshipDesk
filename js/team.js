/* Team list and settings. */
(function (W) {
  const U = () => W.ui;
  function view() {
    const { esc, icon } = U(), edit = W.canEdit();
    return `<header class="top"><h1>Team</h1>${edit ? `<button class="btn small" data-act="member">${icon('plus')}Add person</button>` : ''}</header>
    ${W.state.members.length ? `<ul class="list people">${W.state.members.map(m => `<li class="row"><span class="avatar" aria-hidden="true">${esc(m.name.split(/\s+/).map(x => x[0]).slice(0,2).join(''))}</span>
      <button class="main" data-act="member" data-id="${m.id}" ${edit ? '' : 'disabled'}><span class="t">${esc(m.name)}${m.id === W.state.me ? ' <em>you</em>' : ''}</span><span class="s">${esc(m.roles.join(', ') || 'No usual role')}${m.leader ? '. Can plan services' : ''}</span></button></li>`).join('')}</ul>`
      : U().empty('No one on the team yet', 'Add the people who serve with you.')}
    <section class="block"><h2>See what your team sees</h2>${U().select('Viewing as', 'me', W.state.me, W.state.members.map(m => [m.id, m.name + (m.leader ? ' (planner)' : ' (member)')])).replace('name="me"', 'name="me" data-change="me"')}
    <p class="hint">Planners can change everything. Members can read services, songs and charts. The team list is saved on this device and in your cloud backup; it is not shared live between phones.</p></section>`;
  }
  function member(id) {
    const old = id && W.member(id), { field, esc } = U();
    const d = old || { name:'', roles:[], leader:false };
    U().sheet({ title: old ? 'Edit person' : 'Add person',
      html: () => `${field('Name', 'name', d.name, 'autocomplete="off"')}${field('Usual roles', 'roles', d.roles.join(', '), 'placeholder="Vocals, Keys"')}
        <label class="switch"><input type="checkbox" id="lead" ${d.leader ? 'checked' : ''}><span>Can plan services and edit songs</span></label><p class="error" role="alert"></p>
        <button class="btn wide" data-do="save">Save</button>${old && old.id !== W.state.me ? '<button class="btn quiet danger-text wide" data-do="del">Remove from team</button>' : ''}`,
      on:{ save:(b, sh) => { const f = U().read(sh.body), leader = sh.body.querySelector('#lead').checked, err = sh.body.querySelector('.error');
          if (!f.name) { err.textContent = 'Add a name.'; return; }
          if (old && old.leader && !leader && W.state.members.filter(m => m.leader).length === 1) { err.textContent = 'Keep at least one planner on the team.'; return; }
          const v = { name:f.name, roles:f.roles.split(',').map(x => x.trim()).filter(Boolean), leader };
          if (old) Object.assign(old, v); else W.state.members.push(Object.assign({ id:W.uid() }, v));
          W.save(); sh.close(); W.app.render(); U().toast('Team saved'); },
        del:(b, sh) => U().confirm('Remove from team?', `${old.name} will be unassigned from every service.`, 'Remove', () => {
          const before = JSON.stringify(W.state);
          W.state.members = W.state.members.filter(m => m !== old);
          W.state.services.forEach(v => { v.roles.forEach(r => { if (r.memberId === old.id) r.memberId = ''; }); v.items.forEach(i => { if (i.leaderId === old.id) i.leaderId = ''; }); });
          W.save(); sh.close(); W.app.render(); U().toast(`${old.name} removed`, () => { W.state = JSON.parse(before); W.save(); W.app.render(); }); }) } });
  }
  function settings() {
    const { esc } = U();
    const sh = U().sheet({ title:'Settings',
      html: () => `<h3 class="h">Appearance</h3><div class="seg3">${[['auto','Automatic'],['light','Light'],['dark','Dark']].map(([v,t]) => `<button data-do="theme" data-v="${v}" aria-pressed="${W.state.theme === v}">${t}</button>`).join('')}</div>
        <h3 class="h">Phone navigation</h3><div class="seg3">${[['rail','Side rail'],['bottom','Bottom bar']].map(([v,t]) => `<button data-do="nav" data-v="${v}" aria-pressed="${W.state.nav === v}">${t}</button>`).join('')}</div>
        ${W.share.panel()}<h3 class="h">Cloud backup</h3>${W.cloud.panel()}<h3 class="h">Your data</h3><button class="btn outline wide" data-do="backup">Copy a backup</button><button class="btn outline wide" data-do="restore">Restore from a backup</button><button class="btn quiet danger-text wide" data-do="reset">Reset to sample content</button>
        <button class="abt-link" data-about-open>© 2026 Anderson Jones · About</button>`,
      on:{ ...W.cloud.on, ...W.share.on, nav:b => { W.state.nav = b.dataset.v; W.save(); W.app.render(); sh.render(); }, theme:b => { W.state.theme = b.dataset.v; W.save(); W.app.theme(); sh.render(); },
        backup:() => U().copy(JSON.stringify(W.state), 'Backup copied. Paste it somewhere safe.'),
        restore:() => U().sheet({ title:'Restore a backup', html: () => `<label class="lab">Paste the backup<textarea class="field mono" rows="7"></textarea></label><p class="error" role="alert"></p><button class="btn wide" data-do="go">Replace my data</button>`,
          on:{ go:(b, s) => { try { W.cloud.unlink(); W.restore(s.body.querySelector('textarea').value); U().closeAll(); W.app.theme(); location.hash = 'services'; W.app.render(); U().toast('Backup restored'); } catch (e) { s.body.querySelector('.error').textContent = 'That is not a complete WorshipDesk backup. Copy all of it and paste again.'; } } } }),
        reset:() => U().confirm('Reset everything?', 'Your songs, services and team will be replaced with the sample content.', 'Reset', () => { W.cloud.unlink(); W.reset(); U().closeAll(); W.app.theme(); location.hash = 'services'; W.app.render(); U().toast('Sample content restored'); }) } });
    W.cloud.watch(() => sh.render());
  }
  W.team = { view, member, settings };
})(window.W = window.W || {});
