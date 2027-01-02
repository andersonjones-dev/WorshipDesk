/* Cloud backup: sign in with an emailed code, then this device's library is copied to the cloud
   after changes. It is a backup, not live sync, and never overwrites a newer copy without asking.
   The sign-in is kept apart from the app data, so backups never contain it. */
(function (W) {
  const C = window.WORSHIPDESK_CONFIG || {}, KEY = 'worshipdesk.cloud', TABLE = '/rest/v1/worshipdesk_backups';
  const U = () => W.ui;
  let c = {}; try { c = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
  let timer = 0, busy = false, again = false, problem = '', redraw = null;
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {} redraw && redraw(); };

  const stable = x => Array.isArray(x) ? '[' + x.map(stable).join(',') + ']' : x && typeof x === 'object'
    ? '{' + Object.keys(x).filter(k => x[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + stable(x[k])).join(',') + '}' : JSON.stringify(x);
  const hash = t => { let h = 5381; for (let i = 0; i < t.length; i++) h = (h * 33 ^ t.charCodeAt(i)) >>> 0; return h + ':' + t.length; };
  /* Untouched song book songs are already inside the app, so they are left out. */
  function snapshot() {
    const orig = new Map(W.BOOK.map(s => [s.id, stable(s)])), s = W.state;
    const here = new Set(s.songs.map(x => x.id));
    return Object.assign({}, s, { songs: s.songs.filter(x => orig.get(x.id) !== stable(x)), book: (s.book || []).filter(id => !here.has(id)) });
  }

  async function call(path, { method = 'GET', body, token, prefer } = {}) {
    let r;
    try {
      r = await fetch(C.supabaseUrl + path, { method, body: body && JSON.stringify(body), signal: window.AbortSignal && AbortSignal.timeout ? AbortSignal.timeout(20000) : undefined,
        headers: Object.assign({ apikey: C.supabaseAnonKey, Authorization: 'Bearer ' + (token || C.supabaseAnonKey), 'Content-Type': 'application/json' }, prefer ? { Prefer: prefer } : {}) });
    } catch (e) { throw Object.assign(new Error('No internet. It will try again later.'), { offline: true }); }
    const t = await r.text(); let d = null; try { d = t ? JSON.parse(t) : null; } catch (e) {}
    if (!r.ok) throw Object.assign(new Error((d && (d.msg || d.message || d.error_description)) || 'The cloud did not answer (' + r.status + ').'), { status: r.status });
    return d;
  }
  function session(d) { Object.assign(c, { token: d.access_token, refresh: d.refresh_token, expires: Date.now() + (d.expires_in || 3600) * 1000 }); }
  async function token() {
    if (c.token && Date.now() < c.expires - 60000) return c.token;
    try { session(await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: c.refresh } })); }
    catch (e) { if (e.status === 400 || e.status === 401) { c = {}; keep(); throw new Error('You have been signed out. Sign in again.'); } throw e; }
    keep(); return c.token;
  }
  const signedIn = () => !!c.refresh;
  const row = async () => (await call(TABLE + '?select=data,updated_at', { token: await token() }))[0];
  function done(stamp, h) { Object.assign(c, { stamp, hash: h, at: Date.now(), linked: true, clash: false }); problem = ''; keep(); }

  /* Write only if the cloud copy is still the one this device last saw. */
  async function upload(force) {
    if (!signedIn() || (!c.linked && !force)) return;
    if (busy) { again = true; return; }
    busy = true;
    try {
      const data = snapshot(), h = hash(stable(data));
      if (!force && h === c.hash) { problem = ''; return; }
      const t = await token(), opts = { token: t, prefer: 'return=representation' };
      if (force) { const now = await row(); c.stamp = now ? now.updated_at : ''; }
      let out = [];
      if (c.stamp) out = await call(TABLE + '?updated_at=eq.' + encodeURIComponent(c.stamp), Object.assign({ method: 'PATCH', body: { data } }, opts));
      else try { out = await call(TABLE, Object.assign({ method: 'POST', body: { data } }, opts)); } catch (e) { if (e.status !== 409) throw e; }
      if (out.length) { done(out[0].updated_at, h); W.share && W.share.publish(); } else { c.linked = false; c.clash = true; keep(); U().toast('Backup paused. Open Settings to choose which copy to keep.'); }
    } catch (e) { problem = e.message; keep(); }
    finally { busy = false; if (again) { again = false; changed(); } }
  }
  function changed() { if (!signedIn() || !c.linked) return; clearTimeout(timer); timer = setTimeout(() => upload(), 4000); }
  /* After a reset or a pasted restore, ask before the cloud copy is replaced. */
  function unlink() { if (!signedIn()) return; clearTimeout(timer); Object.assign(c, { linked: false, clash: true }); keep(); }

  async function download() {
    const r = await row(); if (!r) throw new Error('There is no cloud backup yet.');
    const mine = { theme: W.state.theme, nav: W.state.nav, follow: W.state.follow, capo: W.state.capo, speed: W.state.speed, liveSize: W.state.liveSize, chords: W.state.chords };
    c.linked = false; keep();
    W.restore(JSON.stringify(r.data));
    Object.assign(W.state, mine); c.linked = true; W.save();
    done(r.updated_at, hash(stable(snapshot())));
    U().closeAll(); W.app.theme(); location.hash = 'services'; W.app.render(); U().toast('Restored from the cloud');
  }

  async function signedInNow() {
    const r = await row();
    if (r) { Object.assign(c, { linked: false, clash: true }); keep(); }
    else { c.linked = true; await upload(true); }
  }
  function signIn() {
    const { field } = U(); let email = '', step = 'email';
    U().sheet({ title: 'Sign in to back up',
      html: () => step === 'email' ? `<form><p class="hint">We email you a code. There is no password.</p>${field('Email', 'email', email, 'type="email" autocomplete="email" autocapitalize="off" required')}<p class="error" role="alert"></p><button class="btn wide">Email me a code</button></form>`
        : `<form><p class="hint">Enter the code sent to ${U().esc(email)}. Check spam too. The email may mention Let’s Go, which shares the same sign-in service.</p>${field('Code', 'code', '', 'inputmode="numeric" autocomplete="one-time-code" maxlength="10" required')}<p class="error" role="alert"></p><button class="btn wide">Sign in</button><button type="button" class="btn quiet wide" data-do="back">Use a different email</button></form>`,
      ready: (body, sh) => { const f = body.querySelector('form'); if (!f) return; f.onsubmit = async e => { e.preventDefault();
        const err = body.querySelector('.error'), btn = f.querySelector('.btn'); err.textContent = ''; btn.disabled = true;
        try {
          if (step === 'email') { email = f.querySelector('[name=email]').value.trim(); await call('/auth/v1/otp', { method: 'POST', body: { email, create_user: true } }); step = 'code'; sh.render(); }
          else { session(await call('/auth/v1/verify', { method: 'POST', body: { type: 'email', email, token: f.querySelector('[name=code]').value.replace(/\s/g, '') } })); c.email = email; keep(); sh.close(); U().toast('Signed in'); await signedInNow().catch(x => { problem = x.message; keep(); }); }
        } catch (x) { err.textContent = x.message; btn.disabled = false; }
      }; },
      on: { back: (b, sh) => { step = 'email'; sh.render(); } } });
  }

  function panel() {
    const { esc } = U();
    if (!C.supabaseUrl) return '';
    if (!signedIn()) return `<p class="hint">Saved on this device only. Sign in to keep a backup in the cloud.</p><button class="btn wide" data-do="signin">Sign in to back up</button>`;
    const when = c.at ? new Date(c.at).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : 'never';
    return `<p class="hint">Signed in as ${esc(c.email || '')}. Last backed up: ${esc(when)}.</p>${problem ? `<p class="error">${esc(problem)}</p>` : ''}
      ${c.linked ? '<button class="btn wide" data-do="now">Back up now</button><button class="btn outline wide" data-do="fetch">Restore from the cloud</button>'
        : '<p class="hint"><b>The cloud has a different copy</b>, from another device or an earlier backup. Backup is paused until you choose which one to keep.</p><button class="btn wide" data-do="fetch">Use the cloud copy here</button><button class="btn outline wide" data-do="mine">Keep this device’s copy</button>'}
      <button class="btn quiet wide" data-do="signout">Sign out</button>`;
  }
  const fail = e => U().toast(e.message);
  const on = {
    signin: () => signIn(),
    now: () => upload().then(() => U().toast(problem || (c.linked ? 'Backed up' : 'Choose which copy to keep'))),
    fetch: () => U().confirm('Use the cloud copy?', 'Songs, services and team on this device will be replaced with the cloud backup.', 'Restore', () => download().catch(fail)),
    mine: () => U().confirm('Replace the cloud copy?', 'The cloud backup will be replaced with what is on this device.', 'Replace', () => upload(true).then(() => U().toast(problem || 'Backed up'))),
    signout: () => U().confirm('Sign out?', 'Your data stays on this device and in the cloud. New changes will not be backed up.', 'Sign out', () => { const t = c.token; c = {}; W.share.forget(); problem = ''; clearTimeout(timer); keep(); call('/auth/v1/logout?scope=local', { method: 'POST', token: t }).catch(() => {}); })
  };
  addEventListener('online', () => changed());
  addEventListener('load', () => changed());
  document.addEventListener('visibilitychange', () => { if (document.hidden && c.linked) { clearTimeout(timer); upload(); } });
  /* True only if the cloud backup is the one this device last wrote or restored. */
  async function current() { if (!signedIn() || !c.linked) return false; const r = await row(); return !!r && r.updated_at === c.stamp; }
  W.cloud = { panel, on, changed, unlink, snapshot, signIn, signedIn, current, auth: token, request: call, watch: fn => redraw = fn };
})(window.W = window.W || {});
