/* Keys, transposition and chart parsing. Pure functions. */
(function (W) {
  const SHARP = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
  const FLAT  = ['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'];
  const MAJOR = ['C','Db','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
  const MINOR = ['Cm','C#m','Dm','Ebm','Em','Fm','F#m','Gm','G#m','Am','Bbm','Bm'];
  const FLATKEYS = new Set(['F','Bb','Eb','Ab','Db','Gb','Dm','Gm','Cm','Fm','Bbm','Ebm']);
  const idx = n => { const i = SHARP.indexOf(n); return i >= 0 ? i : FLAT.indexOf(n); };
  const root = k => (k.match(/^[A-G][#b]?/) || ['C'])[0];
  const keysLike = k => /m$/.test(k) ? MINOR : MAJOR;
  const steps = (from, to) => (idx(root(to)) - idx(root(from)) + 12) % 12;
  const shiftKey = (k, n) => keysLike(k)[((idx(root(k)) + n) % 12 + 12) % 12];
  const note = (n, by, flats) => (flats ? FLAT : SHARP)[(idx(n) + by) % 12];
  function chord(c, from, to) {
    const by = steps(from, to); if (!by) return c;
    return c.replace(/(^|\/)([A-G][#b]?)/g, (m, p, n) => idx(n) < 0 ? m : p + note(n, by, FLATKEYS.has(to)));
  }
  /* "# Verse 1" starts a section; [G] marks a chord. */
  function parse(chart) {
    const out = []; let sec = null;
    String(chart || '').split('\n').forEach(line => {
      if (/^#/.test(line)) { sec = { name: line.replace(/^#\s*/, ''), lines: [] }; out.push(sec); return; }
      if (!line.trim()) return;
      if (!sec) { sec = { name: '', lines: [] }; out.push(sec); }
      const segs = []; const re = /\[([^\]]*)\]/g; let last = 0, m, ch = '';
      while ((m = re.exec(line))) { if (m.index > last || ch) segs.push([ch, line.slice(last, m.index)]); ch = m[1]; last = re.lastIndex; }
      segs.push([ch, line.slice(last)]);
      sec.lines.push(segs);
    });
    return out;
  }
  W.music = { MAJOR, MINOR, steps, shiftKey, chord, parse, keysLike };
})(window.W = window.W || {});
