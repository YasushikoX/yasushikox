# Studio

`generate.mjs` draws the whole profile from the GitHub API, with nothing to install. The nightly workflow runs it and commits what changed.

- **The landscape** (`horizon.mjs`) is the last year of contributions. Each ridge is 30 days, the newest farthest away, and busier days make higher peaks. It redraws once a week. One loop is 60 seconds: sunset, night, sunrise. In light mode it is daytime.
- **Add or edit a project:** `projects.json`.
- **New public repos** with a description get a row automatically. Put a name in `hiddenRepos` to keep one off.
- **Phones** get their own drawings, so the text stays readable.
- **Run it here:** `GITHUB_TOKEN=$(gh auth token) node studio/generate.mjs`

**AI usage:** `ai-usage/` holds one file per machine with dollars, tokens and requests per day and model. `upload-usage.mjs` runs on each machine every night, reads the totals from T3 Code (`t3 usage cost`) and commits them here. The dollars are what the same tokens would cost at API list prices, not what was paid.

Font: Archivo, under the SIL Open Font License 1.1 (see `fonts/`). Text becomes outlines with opentype.js (MIT, see `vendor/`).
