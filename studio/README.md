# Studio

`generate.mjs` draws every image on the profile from the GitHub API. The nightly workflow runs it and commits what changed.

- **Add or edit a project:** `projects.json`. `art` is one of `torch`, `pulse`, `bill`, `links`, `ball`, `merge`, `blob`.
- **New public repos** with a description get a card automatically. Put a name in `hiddenRepos` to keep one off.
- **Run it here:** `GITHUB_TOKEN=$(gh auth token) node studio/generate.mjs`

Fonts: subsets of [Unbounded](https://github.com/google/fonts/tree/main/ofl/unbounded) and [Martian Mono](https://github.com/google/fonts/tree/main/ofl/martianmono), under the SIL Open Font License 1.1 (see `fonts/`).
