/* Projector view for a volunteer's laptop, and sending one service to another device. */
(function (W) {
  /* ---- Send and receive: the service travels inside the link itself, no account needed. */
  const b64 = bytes => { let s = ''; bytes.forEach(b => s += String.fromCharCode(b)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64 = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
  async function pack(v) {
    const ids = new Set(v.items.map(i => i.songId));
    const raw = new TextEncoder().encode(JSON.stringify({ service:v, songs:W.state.songs.filter(s => ids.has(s.id)) }));
    return window.CompressionStream ? 'z' + b64(await pipe(raw, new CompressionStream('deflate-raw'))) : 'p' + b64(raw);
  }
  async function unpack(code) {
    let bytes = unb64(code.slice(1));
    if (code[0] === 'z') bytes = await pipe(bytes, new DecompressionStream('deflate-raw'));
    return clean(JSON.parse(new TextDecoder().decode(bytes)));
  }
  /* A link can come from anyone, so keep only known fields in the expected shape. */
  function clean(d) {
    const str = x => String(x == null ? '' : x).slice(0, 20000), id = x => { if (!/^[\w-]{1,40}$/.test(x)) throw new Error('bad id'); return String(x); };
    const ref = x => x ? id(x) : '', key = x => W.music.MAJOR.concat(W.music.MINOR).includes(x) ? x : '';
    const songs = d.songs.map(s => ({ id:id(s.id), type:['hymn','contemporary','book'].includes(s.type) ? s.type : 'contemporary', number:Number(s.number) || undefined,
      title:str(s.title), artist:str(s.artist), composer:str(s.composer), key:key(s.key), tempo:Number(s.tempo) || 0, meter:str(s.meter),
      refs:[].concat(s.refs || []).map(str), notes:str(s.notes), chart:str(s.chart),
      ...(Array.isArray(s.order) ? { order:s.order.slice(0, 100).filter(Number.isInteger) } : {}), ...(Number.isInteger(s.chorus) ? { chorus:s.chorus } : {}), ...(Array.isArray(s.doubt) ? { doubt:s.doubt.slice(0, 100).map(str) } : {}) }));
    const v = d.service;
    const service = { id:id(v.id), title:str(v.title), date:/^\d{4}-\d\d-\d\d$/.test(v.date) ? v.date : '', time:/^\d\d:\d\d$/.test(v.time) ? v.time : '', notes:str(v.notes),
      items:v.items.map(i => i.type === 'song' ? { id:id(i.id), type:'song', songId:id(i.songId), key:key(i.key), leaderId:ref(i.leaderId), note:str(i.note) }
        : { id:id(i.id), type:'section', title:str(i.title), leaderId:ref(i.leaderId), note:str(i.note) }),
      roles:[].concat(v.roles || []).map(r => ({ id:id(r.id), role:str(r.role), memberId:ref(r.memberId) })) };
    if (!service.date || service.items.some(i => i.type === 'song' && !songs.some(s => s.id === i.songId))) throw new Error('incomplete');
    return { service, songs };
  }
  const put = (list, x) => { const i = list.findIndex(y => y.id === x.id); if (i < 0) list.push(x); else list[i] = x; };
  async function send(v) {
    const url = location.href.split('#')[0] + '#get=' + await pack(v);
    if (navigator.share) { try { await navigator.share({ title:v.title, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    W.ui.copy(url, 'Link copied. Open it on the laptop.');
  }
  async function receive() {
    const code = location.hash.slice(5);
    history.replaceState(null, '', '#services'); W.app.render();
    let d; try { d = await unpack(code); } catch (e) { W.ui.toast('That link is incomplete. Send it again.'); return; }
    W.ui.confirm('Get this service?', `${d.service.title}, ${W.ui.fmtDate(d.service.date)}. It replaces this device's copy of that service and its songs.`, 'Get service', () => {
      d.songs.forEach(s => put(W.state.songs, s)); put(W.state.services, d.service); W.save(); location.hash = 'service-' + d.service.id; });
  }

  /* ---- Projector: lyrics only, up to four lines a slide, a blank slide between songs. */
  function slidesFor(v) {
    const out = [{ song:-1, name:'Blank', lines:[] }]; let n = 0;
    v.items.filter(i => i.type === 'song' && W.song(i.songId)).forEach(it => {
      const s = W.song(it.songId), k = n++;
      W.follow.sequence(s).forEach(p0 => { const sec = W.music.parse(p0.raw)[0];
        const L = sec.lines.map(l => l.map(x => x[1]).join('').replace(/\s+/g, ' ').trim()).filter(Boolean); if (!L.length) return;
        const name = p0.label, parts = Math.ceil(L.length / 4), size = Math.ceil(L.length / parts);
        for (let p = 0; p < parts; p++) out.push({ song:k, title:s.title, name:name + (parts > 1 ? ` ${p + 1}/${parts}` : ''), lines:L.slice(p * size, (p + 1) * size) });
      });
      out.push({ song:-1, name:'Blank', lines:[] });
    });
    return out;
  }
  let el = null, slides = [], at = 0, black = false, sid = '', idle = 0, lock = null;
  function draw() {
    const s = slides[at], box = el.querySelector('.pj-text'), { esc } = W.ui;
    box.innerHTML = black ? '' : s.lines.map(l => `<span>${esc(l)}</span>`).join('');
    let z = Math.round(el.clientHeight / 8); box.style.fontSize = z + 'px';
    while (z > 14 && (box.scrollHeight > el.clientHeight * .84 || box.scrollWidth > el.clientWidth * .94)) box.style.fontSize = (z -= 2) + 'px';
    const next = slides[at + 1];
    el.querySelector('.pj-where').textContent = black ? 'Screen is blank' : s.song < 0 ? (next ? 'Blank. Next: ' + next.title : 'End') : `${s.title}. ${s.name}`;
    el.querySelector('.pj-jump').value = at;
  }
  const move = n => { at = Math.max(0, Math.min(slides.length - 1, at + n)); black = false; draw(); };
  const song = n => { const cur = slides[at].song >= 0 ? slides[at].song : (slides[at + 1] ? slides[at + 1].song - (n > 0 ? 1 : 0) : 99);
    const i = slides.findIndex(s => s.song === cur + n); if (i >= 0) { at = i; black = false; draw(); } };
  const full = () => document.fullscreenElement ? document.exitFullscreen() : el.requestFullscreen && el.requestFullscreen().catch(() => {});
  function wake() { if (!el) return; el.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => el && el.classList.add('idle'), 2500); }
  function close() { if (!el) return; el.remove(); el = null; clearTimeout(idle); if (document.fullscreenElement) document.exitFullscreen(); if (lock) lock.release().catch(() => {}); lock = null; }
  function open(id) {
    const v = W.service(id); if (!v) { location.hash = 'services'; return; }
    if (el && sid === id) return; close(); sid = id; at = 0; black = false; slides = slidesFor(v);
    const { esc } = W.ui; el = document.createElement('div'); el.className = 'projector';
    el.innerHTML = `<div class="pj-text" aria-live="polite"></div><div class="pj-bar"><p class="pj-where"></p>
      <div><button data-p="back">Back</button><button data-p="next">Next</button><button data-p="blank">Blank</button><select class="pj-jump" aria-label="Jump to a slide">${slides.map((s, i) => `<option value="${i}">${s.song < 0 ? '— blank —' : esc(s.title + ': ' + s.name)}</option>`).join('')}</select><button data-p="full">Full screen</button><button data-p="exit">Close</button></div>
      <p class="pj-help">Space or arrows: next and back. N and P: next and previous song. B: blank. F: full screen.</p></div>`;
    document.getElementById('app').appendChild(el);
    el.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (!b) { if (!e.target.closest('.pj-bar')) { move(1); wake(); } return; }
      const a = b.dataset.p; if (a === 'back') move(-1); if (a === 'next') move(1); if (a === 'blank') { black = !black; draw(); } if (a === 'full') full(); if (a === 'exit') location.hash = 'service-' + sid; b.blur(); wake(); });
    el.querySelector('select').addEventListener('change', e => { at = Number(e.target.value); black = false; draw(); e.target.blur(); });
    el.addEventListener('pointermove', wake);
    draw(); wake();
    if (navigator.wakeLock) navigator.wakeLock.request('screen').then(l => lock = l).catch(() => {});
  }
  document.addEventListener('keydown', e => {
    if (!el || e.metaKey || e.ctrlKey || e.altKey || e.target.tagName === 'SELECT') return;
    const k = e.key.toLowerCase();
    if ([' ', 'arrowright', 'arrowdown', 'pagedown', 'enter'].includes(k)) move(1);
    else if (['arrowleft', 'arrowup', 'pageup', 'backspace'].includes(k)) move(-1);
    else if (k === 'n') song(1); else if (k === 'p') song(-1); else if (k === 'b') { black = !black; draw(); } else if (k === 'f') full();
    else if (k === 'escape') location.hash = 'service-' + sid; else return;
    e.preventDefault();
  });
  addEventListener('resize', () => { if (el) draw(); });
  W.project = { send, receive, open, close };
})(window.W = window.W || {});
