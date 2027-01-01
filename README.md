# WorshipDesk
Song library, service planner and live worship mode for worship teams. No build step.

- css/tokens.css: colours, type and the three moods (amber, electric, monochrome)
- css/app.css: layout, rail and components
- art/: original background artwork
- js/: screens; js/store.js is the place to add sync later
- sw.js: offline cache; bump VERSION on every release

Cloud backup: Settings → Sign in to back up (emailed code). It uses tables in the "Let's Go" Supabase project (see supabase/setup.sql) and is a backup, not live sync between phones. Contemporary songs and team names are made-up samples.

- js/book.js: songs 1 to 10 of the DJNC New Book (trial, lyrics only). The songs and lyrics remain the property of their writers and copyright holders.

- js/project.js: projector view for a laptop (lyrics only) and "To laptop", which sends one service and its songs inside a link. No account or server.

- js/extras.js: last sung, each leader's usual key, and the starting chord, all worked out on the device.
