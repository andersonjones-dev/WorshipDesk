/* One saved document in this browser. A sync layer can replace load/save later. */
(function (W) {
  const KEY = 'worshipdesk.v1';
  let memory = null, ok = true;
  function load() { try { const t = localStorage.getItem(KEY); if (t) { const s = JSON.parse(t); if (s && s.v === 1) return s; } } catch (e) { ok = false; } return null; }
  W.state = load() || W.seed();
  /* the redesign is dark first: move saved data over once, keeping everything else */
  if (W.state.ui !== 2) { W.state.ui = 2; W.state.theme = 'dark'; W.state.nav = W.state.nav || 'rail'; }
  /* Add song book songs this phone has not had yet. Edits and deletions are respected. */
  function addBook() { const had = new Set(W.state.book || []);
    W.BOOK.forEach(s => { if (!had.has(s.id) && !W.state.songs.some(x => x.id === s.id)) W.state.songs.push(JSON.parse(JSON.stringify(s))); had.add(s.id); });
    W.state.book = [...had]; }
  W.save = () => { try { localStorage.setItem(KEY, JSON.stringify(W.state)); ok = true; } catch (e) { ok = false; W.ui && W.ui.toast('This browser is not saving changes. Copy a backup from Settings.'); } memory = W.state; W.cloud && W.cloud.changed(); return ok; };
  addBook();
  W.uid = () => 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  W.song = id => W.state.songs.find(s => s.id === id);
  W.service = id => W.state.services.find(s => s.id === id);
  W.member = id => W.state.members.find(m => m.id === id);
  W.me = () => W.member(W.state.me) || W.state.members[0];
  W.canEdit = () => { const m = W.me(); return !m || !!m.leader; };
  W.itemKey = it => it.key || (W.song(it.songId) || {}).key || '';
  W.restore = text => { const s = JSON.parse(text); if (!s || s.v !== 1 || !Array.isArray(s.songs) || !Array.isArray(s.services) || !Array.isArray(s.members)) throw new Error('bad'); W.state = s; addBook(); W.save(); };
  W.reset = () => { W.state = W.seed(); addBook(); W.save(); };
})(window.W = window.W || {});
