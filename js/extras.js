/* Last sung, each leader's usual key, and a starting chord. All worked out on this device. */
(function (W) {
  const today = () => new Date().toLocaleDateString('en-CA');
  const past = () => W.state.services.filter(v => v.date < today()).sort((a, b) => b.date.localeCompare(a.date));
  const days = d => Math.round((new Date(today() + 'T12:00') - new Date(d + 'T12:00')) / 864e5);
  /* Days since a past service included the song, or null if none did. */
  W.lastSung = id => { const v = past().find(x => x.items.some(i => i.songId === id)); return v ? days(v.date) : null; };
  W.sungText = id => { const n = W.lastSung(id); if (n === null) return ''; return n === 1 ? 'Sung yesterday' : n < 14 ? `Sung ${n} days ago` : `Sung ${Math.round(n / 7)} weeks ago`; };
  W.notLately = id => { const n = W.lastSung(id); return n === null || n > 56; };
  /* The key this person has led the song in most often; a tie goes to the latest. */
  W.usualKey = (songId, leaderId) => {
    if (!leaderId) return '';
    const count = new Map();
    past().forEach(v => v.items.forEach(i => { if (i.songId === songId && i.leaderId === leaderId) { const k = W.itemKey(i); if (k) count.set(k, (count.get(k) || 0) + 1); } }));
    let best = '', n = 0; count.forEach((c, k) => { if (c > n) { best = k; n = c; } }); return best;
  };
  let ac;
  W.hear = key => {
    const m = String(key).match(/^([A-G][#b]?)(m?)$/); if (!m) return;
    const semis = { C:0,'C#':1,Db:1,D:2,'D#':3,Eb:3,E:4,F:5,'F#':6,Gb:6,G:7,'G#':8,Ab:8,A:9,'A#':10,Bb:10,B:11 };
    const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return;
    if (navigator.audioSession) navigator.audioSession.type = 'playback'; /* lets newer iPhones play in silent mode */
    ac = ac || new Ctx(); ac.resume();
    const root = 261.63 * 2 ** (semis[m[1]] / 12), now = ac.currentTime;
    [0, m[2] ? 3 : 4, 7].forEach((step, i) => {
      const o = ac.createOscillator(), g = ac.createGain(), t = now + i * .18;
      o.type = 'triangle'; o.frequency.value = root * 2 ** (step / 12);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.18, t + .05); g.gain.exponentialRampToValueAtTime(.001, t + 2);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 2.1);
    });
  };
})(window.W = window.W || {});
