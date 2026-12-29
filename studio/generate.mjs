// Draws the profile from live GitHub data. Nothing to install.
// Run: GITHUB_TOKEN=... node studio/generate.mjs
import { createHash } from "node:crypto";
import { readFile, writeFile, mkdir, readdir, rm } from "node:fs/promises";
import * as opentype from "./vendor/opentype.mjs";
import { scene, W } from "./horizon.mjs";

const LOGIN = "YasushikoX";
const root = new URL("../", import.meta.url);
const here = (path) => new URL(path, import.meta.url);
const config = JSON.parse(await readFile(here("projects.json"), "utf8"));
const parse = opentype.parse ?? opentype.default.parse;
const font = async (file) => {
  const b = await readFile(here(`fonts/${file}.ttf`));
  return parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
};
const [display, bold, regular] = await Promise.all(["archivo-expanded-800", "archivo-600", "archivo-400"].map(font));

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const fmt = (n) => n.toLocaleString("en-US");

// ---------- data ----------
async function github(query) {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { authorization: `bearer ${process.env.GITHUB_TOKEN}`, "content-type": "application/json", "user-agent": "profile-studio" },
    body: JSON.stringify({ query, variables: { login: LOGIN } }),
    signal: AbortSignal.timeout(30_000),
  });
  const body = await res.json();
  if (!res.ok || body.errors) throw new Error(`GitHub API: ${res.status} ${JSON.stringify(body.errors ?? body)}`);
  return body.data.user;
}

const user = await github(`query($login:String!){ user(login:$login){
  contributionsCollection{ contributionCalendar{ totalContributions weeks{ contributionDays{ date contributionCount } } } }
  repositories(first:100, privacy:PUBLIC, isFork:false, ownerAffiliations:OWNER, orderBy:{field:PUSHED_AT,direction:DESC}){ nodes{
    name description url pushedAt createdAt isArchived
    languages(first:2, orderBy:{field:SIZE,direction:DESC}){ edges{ node{ name } } }
  } } } }`);
const repos = user.repositories.nodes;
const calendar = user.contributionsCollection.contributionCalendar;

// Daily totals per machine, sent here by a small job on each one: { days: { date: { model: [dollars, tokens, requests] } } }
const ai = { usd: 0, tokens: 0 };
for (const file of (await readdir(here("ai-usage/"))).filter((f) => f.endsWith(".json")))
  for (const used of Object.values(JSON.parse(await readFile(here(`ai-usage/${file}`), "utf8")).days))
    for (const [usd, tokens] of Object.values(used)) { ai.usd += usd; ai.tokens += tokens; }

function projects() {
  const byName = new Map(repos.map((repo) => [repo.name.toLowerCase(), repo]));
  const listed = config.projects.flatMap((p) => {
    if (!p.repo) return [p];
    const repo = byName.get(p.repo.toLowerCase());
    // A repo that went private or was deleted drops off the page by itself.
    return repo ? [{ ...p, url: p.url ?? repo.url, pushedAt: repo.pushedAt }] : [];
  });
  const known = new Set([...config.projects.map((p) => p.repo?.toLowerCase()), ...config.hiddenRepos.map((r) => r.toLowerCase())]);
  // New public repos with a description get a row without anyone editing anything.
  const fresh = repos.filter((r) => r.description && !r.isArchived && !known.has(r.name.toLowerCase()) && r.createdAt.slice(0, 10) > config.newReposAfter)
    .map((r) => ({ title: r.name.replace(/[-_]+/g, " "), text: r.description, tags: r.languages.edges.map((e) => e.node.name), url: r.url, pushedAt: r.pushedAt }));
  const newest = (a, b) => b.pushedAt.localeCompare(a.pushedAt);
  return [...listed.filter((p) => p.pinned), ...[...fresh, ...listed.filter((p) => !p.pinned)].sort(newest)].slice(0, 7);
}

// ---------- text as outlines, so it looks the same on every computer ----------
const measure = (f, text, size, ls = 0) => f.getAdvanceWidth(text, size, { letterSpacing: ls }) - ls * size;
function write(f, text, size, x, y, { ls = 0, end = false, middle = false, max, attr = "" } = {}) {
  if (max && measure(f, text, size, ls) > max) {
    while (text && measure(f, `${text}…`, size, ls) > max) text = text.slice(0, -1);
    text = `${text.trimEnd()}…`;
  }
  const w = end || middle ? measure(f, text, size, ls) : 0;
  return `<path d="${f.getPath(text, x - (end ? w : w / 2), y, size, { letterSpacing: ls }).toPathData(1)}" ${attr}/>`;
}

const ink = {
  dark: { strong: "#f0f2fa", soft: "#9aa3b8", faint: "#6f788d", line: "#ffffff14" },
  light: { strong: "#1b2140", soft: "#59617a", faint: "#747c93", line: "#1b214018" },
};
const svg = (w, h, title, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(title)}"><title>${esc(title)}</title>${body}</svg>\n`;
const fill = (c) => ({ attr: `fill="${c}"` });

// ---------- pieces: each one in a wide and a phone shape, for dark and light ----------
const phone = 390;

function hero(theme, small) {
  const ls = .02, size = 100 * 600 / measure(display, "YASUSHIKO", 100, ls);
  const name = write(display, "YASUSHIKO", size, W / 2, 154, { ls, middle: true, attr: 'fill="url(#nm)"' });
  const view = small ? [95, 14, 640, 426] : [0, 18, W, 422];
  return scene({
    // Only finished weeks, so these big files change weekly instead of every night.
    days: calendar.weeks.slice(0, -1).flatMap((w) => w.contributionDays), theme, name, view,
    label: "Yasushiko. A mountain range drawn from the last year of contributions: each ridge is 30 days, and busier days make higher peaks.",
  });
}

const stats = [
  [fmt(calendar.totalContributions), "contributions this year", "contributions"],
  [`${(ai.tokens / 1e9).toFixed(1)}B`, "AI tokens, allegedly useful", "AI tokens"],
  [`$${fmt(Math.round(ai.usd))}`, "of AI slop, at API prices", "of AI slop"],
];
function numbers(theme, small) {
  const c = ink[theme], w = small ? phone : W, pad = small ? 14 : 24, h = small ? 86 : 96;
  return svg(w, h, stats.map((s) => `${s[0]} ${s[1]}`).join(", "), stats.map(([value, long, short], i) => {
    const x = small ? pad + i * 132 : pad + i * 280;
    return write(bold, value, small ? 23 : 28, x, small ? 42 : 48, { ls: -.02, ...fill(c.strong) }) + write(regular, small ? short : long, small ? 13 : 14.5, x, small ? 62 : 71, fill(c.soft));
  }).join(""));
}

function project(p, theme, small) {
  const c = ink[theme], tags = p.tags.slice(0, 2).join(" · ");
  if (small) return svg(phone, 66, `${p.title}: ${p.text}`, `<path d="M14 .5h362" stroke="${c.line}"/>`
    + write(bold, p.title, 18, 14, 29, { ls: -.01, max: 220, ...fill(c.strong) }) + write(regular, tags, 12.5, 376, 28, { end: true, max: 140, ...fill(c.faint) })
    + write(regular, p.text, 14.5, 14, 51, { max: 362, ...fill(c.soft) }));
  return svg(W, 48, `${p.title}: ${p.text}`, `<path d="M24 .5h782" stroke="${c.line}"/>`
    + write(bold, p.title, 19, 24, 31, { ls: -.01, max: 190, ...fill(c.strong) }) + write(regular, p.text, 15.5, 226, 30.5, { max: 400, ...fill(c.soft) })
    + write(regular, tags, 13.5, 806, 30, { end: true, max: 165, ...fill(c.faint) }));
}

const contacts = [["Telegram", "https://t.me/yasushiko"], ["Twitter", "https://twitter.com/_yasushiko_"], ["Instagram", "https://instagram.com/_yasushiko_"]];
const contact = (label, theme) => {
  const w = Math.ceil(measure(bold, label, 15.5)) + 24;
  return svg(w, 48, label, write(bold, label, 15.5, 12, 32, fill(ink[theme].strong)));
};

// ---------- write ----------
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const files = new Map(), themes = ["dark", "light"];
// GitHub shows a visitor the picture that matches their theme and window width.
function picture(name, alt, draw, attrs = 'width="100%"') {
  for (const theme of themes) {
    files.set(`${name}-${theme}.svg`, draw(theme, false));
    if (draw.length > 1) files.set(`${name}-${theme}-phone.svg`, draw(theme, true));
  }
  // GitHub keeps serving an old picture for minutes, unless its address changes with its content.
  const address = (file) => `./assets/${file}.svg?v=${createHash("sha256").update(files.get(`${file}.svg`)).digest("hex").slice(0, 8)}`;
  const source = (media, file) => `<source media="${media}" srcset="${address(file)}">`;
  const narrow = draw.length > 1 ? source("(max-width: 900px) and (prefers-color-scheme: light)", `${name}-light-phone`) + source("(max-width: 900px)", `${name}-dark-phone`) : "";
  return `<picture>${narrow}${source("(prefers-color-scheme: light)", `${name}-light`)}<img src="${address(`${name}-dark`)}" ${attrs} align="top" alt="${esc(alt)}"></picture>`;
}
const link = (url, inner) => `<a href="${esc(url)}">${inner}</a>`;
const page = picture("horizon", "Yasushiko. A mountain range drawn from the last year of contributions.", (t, s) => hero(t, s))
  + picture("numbers", stats.map((s) => `${s[0]} ${s[1]}`).join(", "), (t, s) => numbers(t, s))
  + projects().map((p) => link(p.url, picture(`project-${slug(p.title)}`, `${p.title}: ${p.text}`, (t, s) => project(p, t, s)))).join("")
  + contacts.map(([label, url]) => link(url, picture(`link-${slug(label)}`, label, (t) => contact(label, t), 'height="48"'))).join("");

const assets = new URL("assets/", root);
await mkdir(assets, { recursive: true });
for (const file of await readdir(assets)) if (file.endsWith(".svg") && !files.has(file)) await rm(new URL(file, assets));
for (const [file, content] of files) await writeFile(new URL(file, assets), content);
await writeFile(new URL("README.md", root), `<!-- Written by studio/generate.mjs. Edit studio/projects.json instead. -->\n<div align="center">${page}</div>\n`);
console.log({ files: files.size, KB: Math.round([...files.values()].reduce((s, f) => s + f.length, 0) / 1024), hero: Math.round(files.get("horizon-dark.svg").length / 1024), contributions: calendar.totalContributions });
