// Draws every image on the profile from live GitHub data. No dependencies.
// Run: GITHUB_TOKEN=... node studio/generate.mjs
import { readFile, writeFile, mkdir, readdir, rm } from "node:fs/promises";

const LOGIN = "YasushikoX";
const root = new URL("../", import.meta.url);
const here = (path) => new URL(path, import.meta.url);
const config = JSON.parse(await readFile(here("projects.json"), "utf8"));
const font = async (file) => (await readFile(here(`fonts/${file}.woff2`))).toString("base64");
const [display, body, mono] = await Promise.all(["inter-display-500", "inter-400", "studio-mono-400"].map(font));

const C = { page: "#050505", ink: "#f7f7f5", grey: "#b1b1af", quiet: "#949491", line: "#2a2a29", panel: "#121212" };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const r1 = (n) => Math.round(n * 10) / 10;
const fmt = (n) => n.toLocaleString("en-US");
const tau = Math.PI * 2;
// Seeded, so a run without new data gives identical files and no commit.
const random = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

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
  contributionsCollection{ contributionCalendar{ totalContributions weeks{ contributionDays{ date contributionCount weekday } } } }
  repositories(first:100, privacy:PUBLIC, isFork:false, ownerAffiliations:OWNER, orderBy:{field:PUSHED_AT,direction:DESC}){ nodes{
    name description url pushedAt createdAt stargazerCount isArchived
    languages(first:12, orderBy:{field:SIZE,direction:DESC}){ edges{ size node{ name color } } }
  } } } }`);
const repos = user.repositories.nodes;
const calendar = user.contributionsCollection.contributionCalendar;
const weeks = calendar.weeks.map((w) => w.contributionDays);
const days = weeks.flat();

let longest = 0, run = 0;
for (const day of days) longest = Math.max(longest, (run = day.contributionCount ? run + 1 : 0));
// A quiet "today" doesn't end a streak until the day is over.
let current = 0;
for (let i = days.length - 1 - (days.at(-1).contributionCount ? 0 : 1); i >= 0 && days[i].contributionCount; i--) current++;
const best = days.reduce((a, b) => (b.contributionCount > a.contributionCount ? b : a));
const date = (d, options) => new Date(d).toLocaleDateString("en-US", { timeZone: "UTC", ...options });

// ---------- shared drawing ----------
const svg = (w, h, title, css, content) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<style>
@font-face{font-family:D;src:url(data:font/woff2;base64,${display})}
@font-face{font-family:B;src:url(data:font/woff2;base64,${body})}
@font-face{font-family:K;src:url(data:font/woff2;base64,${mono})}
text{fill:${C.grey};font:400 15px "Helvetica Neue",B,Arial,sans-serif;letter-spacing:-.015em}
.h{fill:${C.ink};font-family:"Helvetica Neue",D,Arial,sans-serif;font-weight:500;letter-spacing:-.045em}
.k{font:400 11.5px K,Menlo,Consolas,monospace;letter-spacing:.01em}.q{fill:${C.quiet}}
.g{fill:none;stroke:#fff}
${css}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>
<rect width="${w}" height="${h}" fill="${C.page}"/>
${content}
</svg>
`;

// One path per group of grains. Relative steps between neighbours keep it small.
function grains(points, size) {
  let d = "", px = 0, py = 0;
  for (const [x, y] of points.map((p) => p.map((n) => Math.round(n * 10))).sort((a, b) => a[1] - b[1] || a[0] - b[0])) {
    const dx = (x - px) / 10, dy = (y - py) / 10;
    d += `m${dx}${dy < 0 ? "" : " "}${dy}h${size}`;
    px = x + size * 10; py = y;
  }
  return d.replace(/([ m-])0\./g, "$1.");
}

// ---------- headline ----------
async function hero() {
  const packed = await readFile(here("models/name.bin")), rnd = random(31);
  const columns = 48, variants = 7, groups = Array.from({ length: columns * variants }, () => []);
  for (let i = 0; i < packed.length; i += 4) {
    const x = packed.readUInt16LE(i) / 10, y = packed.readUInt16LE(i + 2) / 10;
    groups[Math.min(columns - 1, Math.floor(x / 790 * columns)) * variants + Math.floor(rnd() * variants)].push([x + 20, y + 74]);
  }
  // The word gathers from dust, holds, and lets go again, left to right.
  const paths = groups.map((points, i) => {
    if (!points.length) return "";
    const column = Math.floor(i / variants), angle = rnd() * tau, reach = 14 + rnd() ** 2 * 54;
    const x = r1(Math.cos(angle) * reach), y = r1(Math.sin(angle) * reach * .8);
    return `<path d="${grains(points, 1.35)}" style="opacity:${[.8, .9, 1, 1][i % 4]};--x:${x}px;--y:${y}px;animation-delay:${Math.round(column * 22 + rnd() * 260)}ms"/>`;
  }).join("");
  const stray = Array.from({ length: 70 }, () => `<path d="M${r1(20 + rnd() * 790)} ${r1(46 + rnd() * 200)}h1.1" opacity="${r1(.2 + rnd() * .5)}" class="s" style="--x:${r1(rnd() * 28 - 14)}px;--y:${r1(rnd() * 28 - 14)}px;animation-duration:${r1(7 + rnd() * 8)}s;animation-delay:${r1(-rnd() * 12)}s"/>`).join("");
  return svg(830, 330, "Yasushiko. I write software for machines, and build some of the machines.",
    `.w path{animation:gather 18s cubic-bezier(.3,0,.2,1) infinite backwards}
@keyframes gather{0%{transform:translate(var(--x),var(--y));opacity:.25}8%,93%{transform:none;opacity:1}100%{transform:translate(var(--x),var(--y));opacity:.25}}
.g .s{animation:stray 9s ease-in-out infinite alternate}@keyframes stray{to{transform:translate(var(--x),var(--y))}}`,
    `<g class="g" stroke-width="1.35">${stray}<g class="w">${paths}</g></g>
<text x="20" y="286" style="font-size:23px">I write software for machines, and build some of the machines.</text>`);
}

// ---------- project models ----------
async function model(name) {
  if (name === "sphere") {
    // For new repos that have no model of their own.
    const rnd = random(5);
    return Array.from({ length: 5200 }, (_, i) => {
      const ring = i % 13, z = ring < 11 ? Math.cos(Math.PI * (ring + 1) / 12) : rnd() * 2 - 1, r = Math.sqrt(1 - z * z), a = rnd() * tau;
      return [Math.cos(a) * r, Math.sin(a) * r, z];
    });
  }
  // Three little-endian words per point; the high 12 bits hold the coordinate.
  const file = await readFile(here(`models/${name}.bin`));
  return Array.from({ length: file.length / 6 }, (_, i) => [0, 2, 4].map((o) => ((file.readUInt16LE(i * 6 + o) >> 4) - 2048) / 2047));
}

const views = { plasma: [.44, .51, .2], bills: [-.38, .31, .42], pulse: [-.31, .19, .42], links: [.06, .05, .38], "ball-buddy": [2.35, .5, .42], pad: [-.24, .28, .42], sphere: [.3, .4, .5] };

// Turning a model seen without perspective moves every point at the same depth by the same
// affine transform. Cut it into thin slices by depth and CSS can turn it in real 3D.
function turntable(points, [yaw, tilt, swing], box, seed) {
  const rnd = random(seed), cos = Math.cos(yaw), sin = Math.sin(yaw), up = Math.sin(tilt), flat = Math.cos(tilt);
  const view = points.map(([x, y, z]) => [cos * x + sin * y, sin * x - cos * y, z]);
  const project = ([a, b, z], t) => [Math.cos(t) * a - Math.sin(t) * b, (Math.sin(t) * a + Math.cos(t) * b) * up - z * flat];
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  for (const t of [-swing, 0, swing]) for (const p of view) {
    const [x, y] = project(p, t);
    left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
  }
  const R = Math.min(box.w * .86 / (right - left), box.h * .84 / (bottom - top));
  const ox = box.x + box.w / 2 - R * (left + right) / 2, oy = box.y + box.h / 2 - R * (top + bottom) / 2;
  const slices = 44, shades = 3, groups = Array.from({ length: slices * shades }, () => []), loose = [];
  const reach = Math.max(...view.map((p) => Math.abs(p[1]))) + 1e-6;
  for (const p of view) {
    const [x, y] = project(p, 0);
    if (rnd() < .035) { loose.push([x * R + (rnd() + rnd() - 1) * 26, y * R + (rnd() + rnd() - 1) * 26]); continue; }
    const slice = Math.min(slices - 1, Math.floor((p[1] / reach + 1) / 2 * slices));
    groups[slice * shades + Math.floor(rnd() * shades)].push([x * R + (rnd() - .5) * .9, y * R + (rnd() - .5) * .9]);
  }
  let css = "", art = "";
  const steps = 14;
  for (let s = 0; s < slices; s++) {
    const own = groups.slice(s * shades, (s + 1) * shades);
    if (!own.some((g) => g.length)) continue;
    const b = ((s + .5) / slices * 2 - 1) * reach * R;
    let frames = "";
    for (let i = 0; i <= steps; i++) {
      const t = swing * Math.sin((i / steps - .5) * Math.PI), c = Math.cos(t), n = Math.sin(t);
      frames += `${r1(i / steps * 100)}%{transform:matrix(${c.toFixed(4)},${(up * n).toFixed(4)},0,1,${(-n * b).toFixed(2)},${(up * b * (c - 1)).toFixed(2)})}`;
    }
    css += `@keyframes t${s}{${frames}}`;
    art += `<g style="animation-name:t${s}">${own.map((g, i) => g.length ? `<path d="${grains(g, 1.1)}" opacity="${[.45, .7, .95][i]}"/>` : "").join("")}</g>`;
  }
  const drift = Array.from({ length: 16 }, (_, i) => `<path class="l" d="${grains(loose.filter((_, j) => j % 16 === i), 1.1)}" opacity="${r1(.3 + rnd() * .4)}" style="--x:${r1(rnd() * 22 - 11)}px;--y:${r1(rnd() * 22 - 11)}px;animation-duration:${r1(5 + rnd() * 6)}s;animation-delay:${r1(-rnd() * 9)}s"/>`).join("");
  css += `.t g{animation:9s linear -4.5s infinite alternate}.l{animation:l 7s ease-in-out infinite alternate}@keyframes l{from{transform:translate(calc(var(--x)*-1),calc(var(--y)*-1))}to{transform:translate(var(--x),var(--y))}}`;
  return { css, art: `<g transform="translate(${r1(ox)} ${r1(oy)})" class="g" stroke-width="1.1"><g class="t">${art}</g>${drift}</g>`,
    at: (x, y, z) => { const q = project([cos * x + sin * y, sin * x - cos * y, z], 0); return [ox + q[0] * R, oy + q[1] * R]; } };
}

function sparks([x, y]) {
  const rnd = random(12);
  return {
    css: `.f{animation:f 1s linear infinite}@keyframes f{0%{transform:none;opacity:1}50%{transform:translate(calc(var(--x)*.6),calc(var(--y)*.6 - 7px))}100%{transform:translate(var(--x),var(--y));opacity:0}}`,
    art: `<g class="g" stroke-width="1.2">${Array.from({ length: 46 }, () => { const a = rnd() * tau, r = 14 + rnd() * 42; return `<path class="f" d="M${r1(x)} ${r1(y)}h1.3" style="--x:${r1(Math.cos(a) * r)}px;--y:${r1(Math.sin(a) * r * .45 + 3)}px;animation-duration:${r1(.5 + rnd() * .7)}s;animation-delay:${r1(-rnd() * 2)}s"/>`; }).join("")}</g>`,
  };
}

// ---------- project cards ----------
function wrap(text, width, lines) {
  const out = [""];
  for (const word of text.split(/\s+/)) {
    if ((out.at(-1) + " " + word).trim().length <= width) out[out.length - 1] = (out.at(-1) + " " + word).trim();
    else out.push(word);
  }
  if (out.length > lines) { out.length = lines; out[lines - 1] = out[lines - 1].slice(0, width - 1).replace(/[\s.,]+$/, "") + "…"; }
  return out;
}

async function card(p, i) {
  const W = 415, box = { x: 20, y: 0, w: 375, h: 242 }, name = p.model ?? "sphere";
  const turn = turntable(await model(name), views[name], box, 100 + i);
  const fire = name === "plasma" ? sparks(turn.at(.004, .059, -.284)) : { css: "", art: "" };
  const meta = p.pushedAt ? `Updated ${date(p.pushedAt, { month: "short", year: "numeric" })}` : "Live";
  const title = p.title.length > 24 ? p.title.slice(0, 23) + "…" : p.title;
  return svg(W, 426, `${p.title}: ${p.text}`, turn.css + fire.css,
    `<clipPath id="c"><rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" rx="6"/></clipPath>
<rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" rx="6" fill="${C.panel}"/><g clip-path="url(#c)">${turn.art}${fire.art}</g>
<text x="20" y="274" class="k">${esc(p.category)}</text><text x="395" y="274" text-anchor="end" class="k q">${meta}</text>
<text x="19" y="309" class="h" style="font-size:28px">${esc(title)}</text>
<path d="M379 306l13-13M382 292.500h10.500V303" fill="none" stroke="${C.ink}" stroke-width="1.6"/>
${wrap(p.text, 52, 2).map((line, n) => `<text x="20" y="${335 + n * 22}">${esc(line)}</text>`).join("")}
<text x="20" y="387" class="k q">${esc(p.tags.join(" · "))}</text>`);
}

// ---------- bars made of grains ----------
// One grain per unit, packed so the tallest bar just fits.
function dustBars({ title, head, bars, seed, W = 830, H = 336, floor = 276, tallest = 134, label = 14 }) {
  const left = 20, width = W - 40, rnd = random(seed);
  const counts = bars.map((b) => Math.round(b.count)), step = width / bars.length, room = step - Math.min(3, step * .2);
  const pitch = Math.min(3, Math.sqrt(room * tallest / Math.max(1, ...counts))), size = r1(Math.max(.8, Math.min(1.5, pitch * .72)));
  const across = Math.max(1, Math.floor(room / pitch));
  const piles = counts.map((count, w) => {
    const shades = [[], [], []];
    for (let i = 0; i < count; i++) shades[Math.floor(rnd() * 3)].push([
      left + w * step + (i % across) * pitch + (rnd() - .5) * pitch * .7,
      floor - 3 - Math.floor(i / across) * pitch - rnd() * pitch * .7]);
    return count ? `<g>${shades.map((g, i) => g.length ? `<path d="${grains(g, size)}" opacity="${[.5, .75, 1][i]}"/>` : "").join("")}</g>` : "";
  }).join("");
  const drift = Array.from({ length: Math.round(W / 14) }, () => {
    const w = Math.floor(rnd() * counts.length), high = Math.ceil(counts[w] / across) * pitch;
    return counts[w] ? `<path class="l" d="M${r1(left + w * step + rnd() * room)} ${r1(floor - high - 2 - rnd() * 14)}h${size}" opacity=".45" style="--x:${r1(rnd() * 14 - 7)}px;--y:${r1(-rnd() * 12)}px;animation-duration:${r1(4 + rnd() * 5)}s;animation-delay:${r1(-rnd() * 8)}s"/>` : "";
  }).join("");
  const months = bars.map((b, w) => ({ w, d: b.date })).filter((x, i, all) => (i ? all[i - 1].d.slice(5, 7) !== x.d.slice(5, 7) : x.d.slice(8) <= "07"))
    .map(({ w, d }) => `<text x="${r1(left + w * step)}" y="${floor + label + 12}" class="k q" style="font-size:${label}px">${date(d, { month: "short" })}</text>`).join("");
  return svg(W, H, title,
    `.l{animation:l 7s ease-in-out infinite alternate}@keyframes l{to{transform:translate(var(--x),var(--y))}}`,
    `${head}
<g class="g" stroke-width="${size}">${piles}${drift}</g>
<path d="M20 ${floor + .5}h${width}" stroke="${C.line}"/>${months}`);
}

const year = () => dustBars({
  title: `${fmt(calendar.totalContributions)} contributions in the last year, week by week`,
  head: `<path d="M20 .5h790" stroke="${C.line}"/>
<text x="15" y="86" class="h" style="font-size:84px;letter-spacing:-.06em">${fmt(calendar.totalContributions)}</text>
<text x="20" y="120" style="font-size:20px">contributions in the last year. Each grain is one.</text>`, seed: 8,
  bars: weeks.map((week) => ({ date: week[0].date, count: week.reduce((sum, d) => sum + d.contributionCount, 0) })),
});

// ---------- languages and streaks: two lists that sit side by side ----------
const row = (i) => 84 + i * 46;
const list = (title, heading, rows, css = "") => svg(415, 276, title, css, `<text x="20" y="38" class="k">${heading}</text>${rows}`);
const rule = (i) => `<path d="M20 ${row(i) + 16.5}h375" stroke="${C.line}"/>`;

function languages() {
  const sizes = new Map();
  for (const repo of repos) for (const { size, node } of repo.languages.edges)
    if (!config.hiddenLanguages.includes(node.name)) sizes.set(node.name, (sizes.get(node.name) ?? 0) + size);
  const total = [...sizes.values()].reduce((a, b) => a + b, 0) || 1;
  const top = [...sizes].map(([lang, size]) => ({ lang, share: size / total })).sort((a, b) => b.share - a.share).slice(0, 4);
  return dustList("Languages in public repos", "Languages, share of public code", top.map((l) => ({ label: l.lang, share: l.share })), 21);
}

function dustList(title, heading, items, seed) {
  const rnd = random(seed), full = 190, x0 = 148;
  const rows = items.map((item, i) => {
    const y = row(i), width = full * item.share / items[0].share, shades = [[], [], []];
    for (let n = 0; n < width * 3.6; n++) shades[n % 3].push([x0 + rnd() * width, y - 11 + rnd() * 11]);
    const edge = Array.from({ length: 6 }, () => `<path class="l" d="M${r1(x0 + width + rnd() * 5)} ${r1(y - 11 + rnd() * 11)}h1.200" opacity=".6" style="--x:${r1(2 + rnd() * 10)}px;--y:${r1(rnd() * 10 - 5)}px;animation-duration:${r1(4 + rnd() * 4)}s;animation-delay:${r1(-rnd() * 7)}s"/>`).join("");
    return `<text x="20" y="${y}" class="h" style="font-size:19px;letter-spacing:-.03em">${esc(item.label)}</text><g class="g" stroke-width="1.2">${shades.map((g, n) => g.length ? `<path d="${grains(g, 1.2)}" opacity="${[.45, .7, .95][n]}"/>` : "").join("")}${edge}</g><text x="395" y="${y}" text-anchor="end" class="k">${item.share < .01 ? "&lt;1" : Math.round(item.share * 100)}%</text>${rule(i)}`;
  }).join("");
  return list(`${title}: ${items.map((item) => `${item.label} ${Math.round(item.share * 100)}%`).join(", ")}`, heading, rows,
    `.l{animation:l 7s ease-in-out infinite alternate}@keyframes l{to{transform:translate(var(--x),var(--y))}}`);
}

const factList = (heading, facts) => {
  const tight = facts.length > 4, y = (i) => (tight ? 76 + i * 38 : row(i));
  return list(facts.map((f) => f.join(": ")).join(". "), heading, facts.map(([label, value], i) =>
    `<text x="20" y="${y(i)}">${esc(label)}</text><text x="395" y="${y(i)}" text-anchor="end" class="h" style="font-size:${tight ? 20 : 22}px">${value}</text><path d="M20 ${y(i) + (tight ? 13.5 : 16.5)}h375" stroke="${C.line}"/>`).join(""));
};

function streaks() {
  const active = days.filter((d) => d.contributionCount).length;
  return factList("Activity, last year", [["Current streak", `${current} days`], ["Longest streak", `${longest} days`], [`Best day, ${date(best.date, { month: "short", day: "numeric" })}`, fmt(best.contributionCount)], ["Active days", fmt(active)]]);
}

// ---------- AI usage ----------
// Daily totals per machine, sent here by a small job on each one: { days: { date: { model: [dollars, tokens, requests] } } }
async function readAi() {
  const spend = new Map(), models = new Map(), sum = { usd: 0, tokens: 0, requests: 0 };
  for (const file of (await readdir(here("ai-usage/"))).filter((f) => f.endsWith(".json")).sort())
    for (const [day, used] of Object.entries(JSON.parse(await readFile(here(`ai-usage/${file}`), "utf8")).days))
      for (const [id, [usd, tokens, requests]] of Object.entries(used)) {
        spend.set(day, (spend.get(day) ?? 0) + usd);
        models.set(id, (models.get(id) ?? 0) + usd);
        sum.usd += usd; sum.tokens += tokens; sum.requests += requests;
      }
  const dates = [...spend.keys()].sort(), first = dates[0], last = dates.at(-1), daily = [];
  for (let t = Date.parse(first); t <= Date.parse(last); t += 86_400_000) {
    const day = new Date(t).toISOString().slice(0, 10);
    daily.push({ date: day, usd: spend.get(day) ?? 0 });
  }
  return { ...sum, first, daily, models: [...models].sort((a, b) => b[1] - a[1]), top: daily.reduce((a, b) => (b.usd > a.usd ? b : a)) };
}
const ai = await readAi();
const usd = (n) => `$${fmt(Math.round(n))}`;
const since = date(ai.first, { month: "long", ...(ai.daily.length > 300 ? { year: "numeric" } : {}) });

function spending() {
  // Days while they fit, then weeks.
  const span = ai.daily.length > 120 ? 7 : 1, bars = [];
  for (let i = 0; i < ai.daily.length; i += span) bars.push({ date: ai.daily[i].date, usd: ai.daily.slice(i, i + span).reduce((s, d) => s + d.usd, 0) });
  // Few enough grains for a small picture, however large the bill gets.
  const grain = [1, 2, 5, 10, 20, 50, 100, 500, 1000].find((g) => ai.usd / g <= 2500) ?? 5000;
  return dustBars({
    title: `AI slop report: ${usd(ai.usd)} burned since ${since}, at API prices`, seed: 17,
    W: 415, H: 276, floor: 238, tallest: 92, label: 11.5,
    head: `<text x="20" y="38" class="k">AI slop report</text><text x="395" y="38" text-anchor="end" class="k q">Each grain is ${grain === 1 ? "a dollar" : usd(grain)}</text>
<text x="17" y="96" class="h" style="font-size:56px;letter-spacing:-.06em">${usd(ai.usd)}</text>
<text x="20" y="122">burned since ${since}, at API prices</text>`,
    bars: bars.map((b) => ({ date: b.date, count: b.usd / grain })),
  });
}

// claude-opus-5-5 -> Opus 5.5, gpt-6.3-astra -> GPT 6.3 Astra
function modelName(id) {
  const words = id.replace(/^claude-/, "").replace(/-\d{8}$/, "").replace(/(\d)-(?=\d)/g, "$1.").split("-");
  return words.map((w) => (w === "gpt" ? "GPT" : w[0].toUpperCase() + w.slice(1))).join(" ");
}

function slop() {
  // Only contributions from the same days, or the ratio would flatter itself.
  const made = days.filter((d) => d.date >= ai.first).reduce((sum, d) => sum + d.contributionCount, 0);
  const tokens = ai.tokens >= 1e9 ? `${(ai.tokens / 1e9).toFixed(1)}B tokens` : `${Math.round(ai.tokens / 1e6)}M tokens`;
  return factList("Key takeaways", [
    ["Slop processed", tokens],
    ["Requests for \"one last fix\"", fmt(ai.requests)],
    ["Slop cost per contribution", `$${(ai.usd / Math.max(1, made)).toFixed(2)}`],
    [`Peak slop, ${date(ai.top.date, { month: "short", day: "numeric" })}`, usd(ai.top.usd)],
    ["Main suspect", modelName(ai.models[0][0])],
  ]);
}

// ---------- contact ----------
const contacts = [["Telegram", "https://t.me/yasushiko"], ["Twitter", "https://twitter.com/_yasushiko_"], ["Instagram", "https://instagram.com/_yasushiko_"], ["How this page draws itself", "./studio"]];
const contact = ([label], i) => svg(415, 66, label, "", `<text x="20" y="40" class="h" style="font-size:20px;letter-spacing:-.035em">${label}</text><path d="M381 40l12-12M383.500 27.500h10V37.500" fill="none" stroke="${C.ink}" stroke-width="1.5"/>${i < 2 ? `<path d="M20 65.500h375" stroke="${C.line}"/>` : ""}`);

// ---------- which projects ----------
function projects() {
  const byName = new Map(repos.map((repo) => [repo.name.toLowerCase(), repo]));
  const listed = config.projects.flatMap((p) => {
    if (!p.repo) return [p];
    const repo = byName.get(p.repo.toLowerCase());
    // A repo that went private or was deleted drops off the page by itself.
    return repo ? [{ ...p, url: p.url ?? repo.url, pushedAt: repo.pushedAt }] : [];
  });
  const known = new Set([...config.projects.map((p) => p.repo?.toLowerCase()), ...config.hiddenRepos.map((r) => r.toLowerCase())]);
  // New public repos with a description get a card without anyone editing anything.
  const fresh = repos.filter((r) => r.description && !r.isArchived && !known.has(r.name.toLowerCase()) && r.createdAt.slice(0, 10) > config.newReposAfter)
    .map((r) => ({ title: r.name.replace(/[-_]+/g, " "), text: r.description, category: "New", tags: r.languages.edges.slice(0, 3).map((e) => e.node.name), url: r.url, pushedAt: r.pushedAt }));
  const newest = (a, b) => b.pushedAt.localeCompare(a.pushedAt);
  const all = [...listed.filter((p) => p.pinned), ...[...fresh, ...listed.filter((p) => !p.pinned)].sort(newest)].slice(0, 8);
  // Keep the last row full.
  return all.slice(0, all.length - (all.length % 2));
}

// ---------- write ----------
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const shown = projects();
const files = new Map([["header.svg", await hero()]]);
for (const [i, p] of shown.entries()) files.set(`project-${slug(p.title)}.svg`, await card(p, i));
files.set("year.svg", year()).set("languages.svg", languages()).set("streaks.svg", streaks())
  .set("ai-cost.svg", spending()).set("ai-slop.svg", slop());
for (const [i, c] of contacts.entries()) files.set(`link-${slug(c[0])}.svg`, contact(c, i));
const assets = new URL("assets/", root);
await mkdir(assets, { recursive: true });
for (const file of await readdir(assets)) if (file.endsWith(".svg") && !files.has(file)) await rm(new URL(file, assets));
for (const [file, content] of files) await writeFile(new URL(file, assets), content);

// One unbroken line: any space between the images would open a gap in the black sheet.
// Fixed widths sit two to a row on a desktop and stack on a phone.
const image = (file, width) => `<img src="./assets/${file}.svg" width="${width}" align="top" alt="${esc(files.get(`${file}.svg`).match(/<title>(.*)<\/title>/)[1].replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&"))}">`;
const link = (url, inner) => `<a href="${esc(url)}">${inner}</a>`;
const page = image("header", 830) + shown.map((p) => link(p.url, image(`project-${slug(p.title)}`, 415))).join("")
  + image("year", 830) + image("languages", 415) + image("streaks", 415)
  + image("ai-cost", 415) + image("ai-slop", 415) + contacts.map(([label, url]) => link(url, image(`link-${slug(label)}`, 415))).join("");
await writeFile(new URL("README.md", root), `<!-- Written by studio/generate.mjs. Edit studio/projects.json instead. -->\n<div align="center">${page}</div>\n`);
let sum = 0;
for (const [file, content] of files) { sum += content.length; console.log(file, `${Math.round(content.length / 1024)} KB`); }
console.log({ total: calendar.totalContributions, current, longest, best: best.contributionCount, KB: Math.round(sum / 1024) });
