# Studio

`generate.mjs` draws every image on the profile from the GitHub API, with no dependencies. The nightly workflow runs it and commits what changed.

- **Add or edit a project:** `projects.json`. `model` is one of `plasma`, `bills`, `pulse`, `links`, `ball-buddy`, `pad`, `sphere`.
- **New public repos** with a description get a card automatically. Put a name in `hiddenRepos` to keep one off.
- **Run it here:** `GITHUB_TOKEN=$(gh auth token) node studio/generate.mjs`

**AI usage:** `ai-usage/` holds one file per machine with dollars, tokens and requests per day and model. `upload-usage.mjs` runs on each machine every night, reads the totals from T3 Code (`t3 usage cost`) and commits them here. The dollars are what the same tokens would cost at API list prices, not what was paid.

**How the models turn:** without perspective, every point at the same depth moves by the same affine transform. Each point cloud is cut into 44 slices by depth, and CSS animates one matrix per slice.

Fonts: a subset of Inter, and Studio Mono, a renamed subset of IBM Plex Mono. Both are under the SIL Open Font License 1.1 (see `fonts/`).
