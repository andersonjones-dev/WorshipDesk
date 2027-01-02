/* Song library, song page and song editor. */
(function (W) {
  const U = () => W.ui;
  const q = { text:'', type:'all' };
  const viewKey = {}; /* preview transposition per song; never saved */

  function results() {
    const { esc } = U(), t = q.text.toLowerCase();
    const list = W.state.songs.filter(s => (q.type === 'all' || (q.type === 'rested' ? W.notLately(s.id) : s.type === q.type)) && W.matches(s, t))
      .sort((a,b) => q.type === 'book' ? a.number - b.number : a.title.localeCompare(b.title));
    if (!list.length) return U().empty(W.state.songs.length ? 'No songs match' : 'Your library is empty',
      W.state.songs.length ? 'Try another title, artist or composer, or change the filter.' : 'Add the first hymn or worship song your team sings.',
      W.canEdit() ? `<button class="btn" data-act="song-new" data-title="${esc(q.text)}">Add a song</button>` : '');
    let letter = '';
    return `<p class="count">${list.length} song${list.length > 1 ? 's' : ''}</p><ul class="index">` + list.map(s => {
      const l = s.title[0].toUpperCase(), head = q.type !== 'book' && l !== letter ? `<li class="letter" aria-hidden="true">${esc(letter = l)}</li>` : '';
      return head + `<li class="row"><a href="#song-${s.id}"><span class="t">${esc(s.title)}</span><span class="s">${esc(s.artist || 'Unknown artist')}${s.composer ? ', ' + esc(s.composer) : ''}${W.sungText(s.id) ? '. ' + W.sungText(s.id) : ''}</span></a>
        <span class="keytag ${s.type}" title="${s.key ? 'Key' : 'Song number'}">${esc(W.tag(s, s.key))}</span>${W.canEdit() ? `<button class="ib" data-act="to-service" data-id="${s.id}" aria-label="Add ${esc(s.title)} to a service">${U().icon('plus')}</button>` : ''}</li>`;
    }).join('') + '</ul>';
  }

  function library() {
    return `<header class="top"><h1>Songs</h1>${W.canEdit() ? `<button class="btn small" data-act="song-new">${U().icon('plus')}New song</button>` : ''}</header>
    <div class="search">${U().icon('search')}<input id="q" type="search" placeholder="Title, number or artist" aria-label="Search songs" autocomplete="off" value="${U().esc(q.text)}"></div>
    <div class="seg3" role="group" aria-label="Filter">${[['all','All'],['hymn','Hymns'],['contemporary','Contemporary'],['book','Song book'],['rested','Not lately']].map(([v,t]) => `<button data-act="filter" data-v="${v}" aria-pressed="${q.type === v}">${t}</button>`).join('')}</div>
    <div id="results">${results()}</div>`;
  }

  function page(id) {
    const s = W.song(id), { esc, icon } = U();
    if (!s) return U().empty('Song not found', 'It may have been deleted.', '<a class="btn" href="#songs">Back to songs</a>');
    const key = viewKey[id] || s.key;
    return `<header class="bar"><a class="ib" href="#songs" aria-label="Back to songs">${icon('back')}</a><span></span>${W.canEdit() ? `<button class="btn quiet small" data-act="song-edit" data-id="${id}">Edit</button>` : ''}</header>
    <div class="split"><div class="side"><div class="hero"><p class="label">${s.type === 'hymn' ? 'Hymn' : s.type === 'book' ? `Song ${s.number}` : 'Contemporary'}</p><h1>${esc(s.title)}</h1><p class="by">${esc(s.artist || 'Unknown artist')}${s.composer ? `<br><span>Music: ${esc(s.composer)}</span>` : ''}${W.sungText(id) ? `<br><span>${W.sungText(id)}</span>` : ''}</p>
      ${s.type === 'book' && !s.key && !s.tempo ? '' : `<dl class="facts"><div><dt>Library key</dt><dd>${esc(s.key || '–')}</dd></div><div><dt>Tempo</dt><dd>${s.tempo ? s.tempo + ' <small>bpm</small>' : '–'}</dd></div><div><dt>Time</dt><dd>${esc(s.meter || '–')}</dd></div><div><dt>Chords</dt><dd>${new Set((s.chart.match(/\[[^\]]+\]/g) || [])).size || '–'}</dd></div></dl>`}</div>
    ${!s.key ? '' : `${U().stepper(key, key === s.key ? 'Transpose to preview. Tap the key to hear it' : `Preview only, library stays in ${s.key}`)}
    <label class="switch"><input type="checkbox" data-change="chords" ${W.state.chords ? 'checked' : ''}><span>Show chords</span></label>
    ${/\[[^\]]+\]/.test(s.chart) ? (W.music.capo(key).fret ? `<label class="switch"><input type="checkbox" data-change="capo" ${W.state.capo ? 'checked' : ''}><span>Guitar capo shapes<br><small>Capo ${W.music.capo(key).fret}, play ${W.music.capo(key).shape} shapes</small></span></label>` : '<p class="hint">Guitar: no capo needed in this key.</p>') : ''}`}</div><div class="main-col">
    ${s.doubt ? `<section class="check"><h2>Please check these words</h2><p>A computer read this song from the book. ${s.doubt.length === 1 ? 'One line' : s.doubt.length + ' lines'} may be wrong:</p><ul>${s.doubt.map(l => `<li>${esc(l)}</li>`).join('')}</ul>${W.canEdit() ? `<button class="btn outline small" data-act="checked" data-id="${id}">Mark as checked</button>` : ''}</section>` : ''}
    ${W.canEdit() && s.chart.trim() ? `<button class="btn outline wide" data-act="chords-pick" data-id="${id}">${/\[[^\]]+\]/.test(s.chart) ? 'Edit chords' : 'Add chords'}</button>` : ''}
    <article class="paper">${U().chart(s, W.state.capo && s.key && W.music.capo(key).fret ? W.music.capo(key).shape : key, W.state.chords)}</article>
    ${W.follow.parts(s).length > 1 ? `<section class="block"><h2>Singing order</h2><p>${W.follow.sequence(s).map(p => esc(p.label)).join(', ')}</p>${W.canEdit() ? `<button class="btn outline small" data-act="order-edit" data-id="${id}">Change the order</button>` : ''}</section>` : ''}
    ${s.refs.length ? `<section class="block"><h2>Scripture</h2><p>${s.refs.map(r => `<span class="ref">${esc(r)}</span>`).join('')}</p></section>` : ''}
    ${s.notes ? `<section class="block"><h2>Notes</h2><p class="pre">${esc(s.notes)}</p></section>` : ''}
    </div></div>
    ${W.canEdit() ? `<div class="dock"><button class="btn wide" data-act="to-service" data-id="${id}">${icon('plus')}Add to a service</button></div>` : ''}`;
  }

  function addToService(id) {
    const s = W.song(id), { esc, fmtDate } = U();
    const list = W.state.services.slice().sort((a,b) => b.date.localeCompare(a.date));
    const today = new Date().toLocaleDateString('en-CA');
    U().sheet({ title:'Add to a service',
      html: () => `<p class="lead">${esc(s.title)}</p><ul class="picks">${list.sort((a,b) => (a.date < today) - (b.date < today) || a.date.localeCompare(b.date)).map(v => `<li><button data-do="pick" data-id="${v.id}"><span><b>${esc(v.title)}</b><small>${fmtDate(v.date)}${v.items.some(i => i.songId === id) ? ', already includes this song' : ''}</small></span>${U().icon('plus')}</button></li>`).join('')}</ul><button class="btn quiet wide" data-do="fresh">New service with this song</button>`,
      on:{
        pick:(b, sh) => { const v = W.service(b.dataset.id), item = { id:W.uid(), type:'song', songId:id, key:viewKey[id] && viewKey[id] !== s.key ? viewKey[id] : '', leaderId:'', note:'' };
          v.items.push(item); W.save(); sh.close(); W.app.render(); U().toast(`Added to ${v.title}`, () => { v.items = v.items.filter(i => i !== item); W.save(); W.app.render(); }); },
        fresh:(b, sh) => { sh.close(); W.services.edit(null, id); }
      } });
  }

  function editor(id, presetTitle) {
    const old = id && W.song(id), { field, select, esc } = U();
    const d = old ? Object.assign({}, old, { refs: old.refs.join(', ') }) : { title:presetTitle || '', artist:'', composer:'', type:'hymn', key:'G', tempo:'', meter:'4/4', refs:'', notes:'', chart:'' };
    const sh = U().sheet({ title: old ? 'Edit song' : 'New song',
      html: () => `<form>${field('Title', 'title', d.title, 'required autocomplete="off"')}${field('Artist or author', 'artist', d.artist)}${field('Composer or tune', 'composer', d.composer)}
        ${select('Kind', 'type', d.type, [['hymn','Traditional hymn'],['contemporary','Contemporary worship']].concat(d.type === 'book' ? [['book','Song book']] : []))}
        <div class="trio">${select('Key', 'key', d.key, [['','Not set']].concat(W.music.MAJOR.concat(W.music.MINOR).map(k => [k,k])))}${field('Tempo (bpm)', 'tempo', d.tempo, 'type="number" inputmode="numeric" min="30" max="260"')}${field('Time', 'meter', d.meter)}</div>
        ${field('Scripture references', 'refs', d.refs, 'placeholder="Psalm 23, John 3:16"')}
        <button type="button" class="btn outline wide" data-do="pick">Add chords by tapping words</button><label class="lab">Lyrics and chords<textarea class="field mono" name="chart" rows="10" placeholder="# Verse 1&#10;[G]Lyrics with [C]chords in brackets">${esc(d.chart)}</textarea></label>
        <p class="hint">Start a section with #. Put each chord in [brackets] just before its syllable.</p>
        <label class="lab">Notes<textarea class="field" name="notes" rows="3">${esc(d.notes)}</textarea></label>
        <p class="error" role="alert"></p><button type="button" class="btn wide" data-do="save">Save song</button>${old ? '<button type="button" class="btn quiet danger-text wide" data-do="del">Delete song</button>' : ''}</form>`,
      ready: b => b.querySelector('form').onsubmit = e => { e.preventDefault(); save(); },
      on:{ pick:() => { const box = sh.body.querySelector('[name=chart]'), sel = sh.body.querySelector('[name=key]');
        W.chords.open({ chart: box.value, key: sel.value, title: sh.body.querySelector('[name=title]').value, onSave: (chart, key) => { box.value = chart; if (/\[[^\]]+\]/.test(chart)) sel.value = key; d.chart = chart; U().toast('Now tap Save song to keep it'); } }); },
        save:() => save(), del:() => remove(old, sh) } });
    function save() {
      const v = U().read(sh.body);
      if (!v.title) { sh.body.querySelector('.error').textContent = 'Give the song a title to save it.'; sh.body.querySelector('[name=title]').focus(); return; }
      v.refs = v.refs.split(',').map(x => x.trim()).filter(Boolean); v.tempo = v.tempo ? Number(v.tempo) : 0;
      v.chart = sh.body.querySelector('[name=chart]').value.replace(/\s+$/, '');
      let song = old;
      if (old) {
        /* A new library key usually means the chart was rewritten; keep service overrides as chosen. */
        const count = W.follow.parts(old).length;
        Object.assign(old, v); delete viewKey[old.id];
        if (W.follow.parts(old).length !== count) { delete old.order; delete old.chorus; }
        if (old.doubt) { old.doubt = old.doubt.filter(l => old.chart.replace(/\[[^\]]*\]/g, '').includes(l)); if (!old.doubt.length) delete old.doubt; }
      } else W.state.songs.push(song = Object.assign({ id:W.uid() }, v));
      W.save(); sh.close(); U().toast(old ? 'Song saved' : 'Song added to the library');
      if (old) W.app.render(); else location.hash = 'song-' + song.id;
    }
  }
  function remove(song, editorSheet) {
    const used = W.state.services.filter(v => v.items.some(i => i.songId === song.id)).length;
    U().confirm('Delete this song?', used ? `${song.title} is in ${used} service${used > 1 ? 's' : ''} and will be removed from ${used > 1 ? 'them' : 'it'} too.` : `${song.title} will be removed from the library.`, 'Delete song', () => {
      const before = JSON.stringify(W.state);
      W.state.songs = W.state.songs.filter(s => s.id !== song.id);
      W.state.services.forEach(v => v.items = v.items.filter(i => i.songId !== song.id));
      W.save(); editorSheet.close(); location.hash = 'songs';
      U().toast('Song deleted', () => { W.state = JSON.parse(before); W.save(); W.app.render(); });
    });
  }

  W.songs = { library, page, results, q, viewKey, editor, addToService };
})(window.W = window.W || {});
