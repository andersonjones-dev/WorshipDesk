/* Starting content. Hymns are public domain; contemporary songs and people are made-up samples. */
(function (W) {
  const S = (id, type, title, artist, composer, key, tempo, meter, refs, notes, chart) =>
    ({ id, type, title, artist, composer, key, tempo, meter, refs, notes, chart });
  const songs = [
    S('grace','hymn','Amazing Grace','John Newton','Traditional tune: New Britain','G',72,'3/4',['Ephesians 2:8-9','1 Chronicles 17:16'],'Begin with voices and one instrument. Build from verse 2.',
`# Verse 1
A[G]mazing grace, how [C]sweet the [G]sound
That saved a wretch like [D]me
I [G]once was lost, but [C]now am [G]found
Was [Em]blind, but [D]now I [G]see
# Verse 2
'Twas [G]grace that taught my [C]heart to [G]fear
And grace my fears re[D]lieved
How [G]precious did that [C]grace ap[G]pear
The [Em]hour I [D]first be[G]lieved`),
    S('holy','hymn','Holy, Holy, Holy','Reginald Heber','John B. Dykes','D',92,'4/4',['Revelation 4:8-11','Isaiah 6:3'],'Organ or pad introduction of one line.',
`# Verse 1
[D]Holy, [Bm]holy, [A]holy! [D]Lord [G]God Al[D]mighty!
[A]Early in the [D]morning our [A]song shall [E]rise to [A]Thee
[D]Holy, [Bm]holy, [A]holy! [D]Mer[G]ciful and [D]mighty!
[G]God in [D]three [Bm]Persons, [Em]blessed [A]Trini[D]ty!`),
    S('vision','hymn','Be Thou My Vision','Tr. Mary Byrne and Eleanor Hull','Irish tune: Slane','D',100,'3/4',['Proverbs 29:18','Colossians 3:1-2'],'Let the last verse be unaccompanied.',
`# Verse 1
[D]Be Thou my [Bm]Vision, O [G]Lord of my [A]heart
[G]Naught be all [D]else to me, [A]save that Thou [Bm]art
[G]Thou my best [D]thought, by [A]day or by [G]night
[D]Waking or [Bm]sleeping, Thy [G]presence my [D]light`),
    S('well','hymn','It Is Well with My Soul','Horatio Spafford','Philip P. Bliss','C',68,'4/4',['Psalm 46:1-3','Philippians 4:7'],'Hold back on verse 1.',
`# Verse 1
When [C]peace like a [F]river at[C]tendeth my [G]way
When [Am]sorrows like [D]sea billows [G]roll
What[C]ever my [F]lot, Thou hast [Dm]taught me to [G]say
It is [C]well, it is [G]well with my [C]soul
# Refrain
It is [C]well with my [G]soul
It is [F]well, it is [G]well with my [C]soul`),
    S('faith','hymn','Great Is Thy Faithfulness','Thomas O. Chisholm','William M. Runyan','D',76,'3/4',['Lamentations 3:22-23','James 1:17'],'Good response after the sermon.',
`# Verse 1
[D]Great is Thy [G]faithfulness, [A]O God my [D]Father
[G]There is no [D]shadow of [E]turning with [A]Thee
[A]Thou changest [D]not, Thy com[Bm]passions, they [G]fail not
[D]As Thou hast [G]been Thou for[A]ever wilt [D]be
# Refrain
[A]Great is Thy [D]faithfulness! [B]Great is Thy [Em]faithfulness!
[A]Morning by [D]morning new [E]mercies I [A]see`),
    S('survey','hymn','When I Survey the Wondrous Cross','Isaac Watts','Lowell Mason','F',66,'4/4',['Galatians 6:14'],'Communion. Keep it quiet.',
`# Verse 1
When [F]I sur[C]vey the [F]wondrous [Bb]cross
On [F]which the Prince of [Bb]glory [C]died
My [F]richest [Bb]gain I [F]count but [Bb]loss
And [F]pour con[C]tempt on [C7]all my [F]pride`),
    S('assure','hymn','Blessed Assurance','Fanny J. Crosby','Phoebe P. Knapp','D',84,'9/8',['Hebrews 10:22'],'',
`# Verse 1
[D]Blessed as[A]surance, [G]Jesus is [D]mine!
O what a [E]foretaste of glory di[A]vine!
# Refrain
[D]This is my story, [G]this is my [D]song
[D]Praising my [G]Saviour [A]all the day [D]long`),
    S('morning','contemporary','Mercy Like the Morning','Sample song','WorshipDesk demo','E',76,'4/4',['Lamentations 3:22-23'],'Original sample song. Gentle opener; drums enter at the chorus.',
`# Verse
[E]Before the city [B]wakes You are [C#m]near
[A]Quiet as the [E]light on the [B]floor
# Chorus
[A]Mercy like the [E]morning, [B]new again
[A]Mercy like the [C#m]morning, [B]cover me`),
    S('anchor','contemporary','Anchor in the Deep','Sample song','WorshipDesk demo','G',128,'4/4',['Hebrews 6:19'],'Original sample song. Full band.',
`# Verse
[G]When the water [D]rises, [Em]You remain
[C]When the night is [G]long You hold the [D]line
# Chorus
[C]Anchor in the [G]deep, [D]I will not be [Em]moved
[C]Anchor in the [G]deep, [D]I belong to [G]You`),
    S('house','contemporary','Come and Fill This House','Sample song','WorshipDesk demo','A',70,'6/8',['Acts 2:1-4'],'Original sample song. Repeat the chorus softly.',
`# Verse
[A]Here we are with [E]open [F#m]hands
[D]Waiting on Your [A]gentle [E]wind
# Chorus
[D]Come and fill this [A]house, [E]come and fill this [F#m]heart
[D]Every room is [A]Yours, [E]every part`),
    S('breath','contemporary','Every Breath a Song','Sample song','WorshipDesk demo','C',118,'4/4',['Psalm 150:6'],'Original sample song. Celebration closer.',
`# Verse
[C]Clap for the [F]day that the [C]Lord has [G]made
# Chorus
[F]Every breath a [C]song, [G]every step a [Am]praise
[F]All my whole life [C]long, [G]I will sing Your [C]grace`)
  ];
  const members = [
    { id:'m1', name:'Sample leader', roles:['Worship leader','Vocals'], leader:true },
    { id:'m2', name:'Priya', roles:['Vocals'] },
    { id:'m3', name:'Daniel', roles:['Keys'] },
    { id:'m4', name:'Ruth', roles:['Acoustic guitar','Vocals'] },
    { id:'m5', name:'Samuel', roles:['Drums'] },
    { id:'m6', name:'Grace', roles:['Slides'] }
  ];
  function seed() {
    const sunday = w => { const d = new Date(); d.setDate(d.getDate() + ((7 - d.getDay()) % 7 || 7) + w * 7);
      return [d.getFullYear(), String(d.getMonth() + 1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-'); };
    let n = 0;
    const sec = (title, note) => ({ id:'i' + ++n, type:'section', title, note: note || '' });
    const song = (songId, leaderId, key, note) => ({ id:'i' + ++n, type:'song', songId, leaderId: leaderId || '', key: key || '', note: note || '' });
    const roles = list => list.map((r, i) => ({ id:'r' + i + '-' + ++n, role:r[0], memberId:r[1] }));
    return {
      v:1, me:'m1', theme:'dark', ui:2, nav:'rail', liveSize:1, chords:true, songs: JSON.parse(JSON.stringify(songs)), members: JSON.parse(JSON.stringify(members)),
      services:[
        { id:'s1', title:'Sunday Morning Worship', date:sunday(0), time:'09:30', notes:'Team sound check at 8:45.', items:[
          sec('Welcome and call to worship','Psalm 100'), song('morning','m2'), song('holy','m1','C','Lowered for the congregation.'),
          sec('Scripture reading','Lamentations 3:19-26'), sec('Sermon','New every morning'), song('faith','m1'), sec('Offering'), song('anchor','m4'), sec('Benediction') ],
          roles: roles([['Worship leader','m1'],['Vocals','m2'],['Keys','m3'],['Acoustic guitar','m4'],['Drums','m5'],['Slides','m6']]) },
        { id:'s2', title:'Communion Service', date:sunday(1), time:'09:30', notes:'', items:[ sec('Opening prayer'), song('vision','m1'), sec('Communion'), song('survey','m4') ],
          roles: roles([['Worship leader','m1'],['Keys','m3'],['Vocals','']]) }
      ]
    };
  }
  W.seed = seed;
})(window.W = window.W || {});
