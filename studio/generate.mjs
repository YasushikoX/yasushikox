// Draws every image on the profile from live GitHub data. No dependencies.
// Run: GITHUB_TOKEN=... node studio/generate.mjs
import { readFile, writeFile, mkdir, readdir, rm } from "node:fs/promises";

const LOGIN = "YasushikoX";
const root = new URL("../", import.meta.url);
const here = (path) => new URL(path, import.meta.url);
const config = JSON.parse(await readFile(here("projects.json"), "utf8"));
const name = JSON.parse(await readFile(here("name.json"), "utf8"));
const font = async (file) => (await readFile(here(`fonts/${file}`))).toString("base64");
const [display, mono] = await Promise.all([font("unbounded-700.woff2"), font("martian-mono-400.woff2")]);

const C = { bg: "#150d20", panel: "#20142f", line: "#3a2852", text: "#f3ecff", dim: "#a996c4", slime: "#c4f53b", deep: "#5f9e1c", pink: "#ff8fc7", violet: "#a78bfa" };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const r1 = (n) => Math.round(n * 10) / 10;
const fmt = (n) => n.toLocaleString("en-US");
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
const shortDate = (d) => new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

// ---------- shared drawing ----------
// The 4px margin around each image is what spaces them out on the page.
const svg = (w, h, title, css, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 ${w + 8} ${h + 8}" width="${w + 8}" height="${h + 8}" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<style>
@font-face{font-family:U;src:url(data:font/woff2;base64,${display})}
@font-face{font-family:M;src:url(data:font/woff2;base64,${mono})}
text{fill:${C.text};font-family:M,ui-monospace,Menlo,monospace;font-size:12px}
.u{font-family:U,"Arial Black",sans-serif}.d{fill:${C.dim}}.s{fill:${C.slime}}
${css}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>
<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="18" fill="${C.bg}" stroke="${C.line}"/>
${body}
</svg>
`;

// Blur, then harden the edge: nearby shapes melt together. The light makes them wet.
const goo = (id, blur, shine = true) => `<filter id="${id}" x="-10%" y="-10%" width="120%" height="130%" color-interpolation-filters="sRGB">
<feGaussianBlur in="SourceGraphic" stdDeviation="${blur}" result="b"/>
<feColorMatrix in="b" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 22 -9" result="g"/>
<feComposite in="SourceGraphic" in2="g" operator="over" result="m"/>
${shine ? `<feGaussianBlur in="m" stdDeviation="3" result="h"/>
<feSpecularLighting in="h" surfaceScale="5" specularConstant=".9" specularExponent="28" lighting-color="#fff" result="l"><feDistantLight azimuth="235" elevation="52"/></feSpecularLighting>
<feComposite in="l" in2="m" operator="in" result="l2"/><feComposite in="m" in2="l2" operator="arithmetic" k2="1" k3=".75"/>` : ""}</filter>`;

const eye = (x, y, r, cls = "") => `<g class="${cls}" style="transform-origin:${r1(x)}px ${r1(y)}px"><circle cx="${r1(x)}" cy="${r1(y)}" r="${r}" fill="#fff"/><circle class="look" cx="${r1(x)}" cy="${r1(y)}" r="${r1(r * 0.52)}" fill="${C.bg}"/></g>`;
const eyeCss = (reach) => `.blink{animation:blink 5.2s infinite}@keyframes blink{0%,93%,100%{transform:scaleY(1)}96%{transform:scaleY(.06)}}
.look{animation:look 9s ease-in-out infinite}@keyframes look{0%,18%,100%{transform:none}24%,42%{transform:translate(${-reach}px,${reach * 0.4}px)}50%,68%{transform:translate(${reach}px,${reach * 0.2}px)}75%,88%{transform:translate(0,${-reach * 0.7}px)}}`;

// ---------- hero ----------
function hero() {
  const rnd = random(77);
  // Drips start inside solid strokes: [letter index, position across it, length, seconds]
  const drips = [[0, .5, 52, 7], [1, .13, 30, 6], [1, .88, 66, 9], [2, .45, 40, 8], [3, .5, 74, 10], [4, .4, 34, 6.5], [5, .14, 58, 8.5], [5, .86, 28, 7.5], [6, .5, 46, 9.5], [7, .13, 70, 8], [8, .5, 38, 7]];
  const parts = drips.map(([i, at, len, sec], k) => {
    const [x0, , x1, y1] = name[i].box, x = r1(x0 + (x1 - x0) * at), top = r1(y1 - 12), delay = r1(-rnd() * sec);
    return `<g style="transform-origin:${x}px ${top}px;animation:drip ${sec}s ${delay}s ease-in-out infinite"><rect x="${x - 4.5}" y="${top}" width="9" height="${len}" rx="4.5"/><circle cx="${x}" cy="${top + len - 3}" r="6.5"/></g>
<circle cx="${x}" cy="${r1(top + len * .8)}" r="5" style="--f:${r1(262 - top - len * .8)}px;animation:fall ${sec}s ${delay}s infinite"/>`;
  }).join("");
  const wave = (y, a, period) => { let d = `M${-period} 320V${y}`; for (let x = -period; x < 840 + period; x += period) d += `q${period / 4} ${-a} ${period / 2} 0t${period / 2} 0`; return d + "V320Z"; };
  const bubbles = Array.from({ length: 9 }, () => `<circle cx="${r1(30 + rnd() * 780)}" cy="296" r="${r1(2 + rnd() * 4)}" fill="none" stroke="${C.bg}" stroke-opacity=".5" stroke-width="1.5" style="animation:rise ${r1(3 + rnd() * 4)}s ${r1(-rnd() * 6)}s infinite"/>`).join("");
  const motes = Array.from({ length: 34 }, () => `<circle cx="${r1(rnd() * 840)}" cy="${r1(62 + rnd() * 170)}" r="${r1(.6 + rnd() * 1.3)}" fill="${rnd() > .5 ? C.violet : C.pink}" style="animation:mote ${r1(3 + rnd() * 5)}s ${r1(-rnd() * 8)}s ease-in-out infinite"/>`).join("");
  const o = name[8].box, ox = (o[0] + o[2]) / 2, oy = (o[1] + o[3]) / 2;
  return svg(840, 310, "Yasushiko, written in dripping slime",
    `@keyframes drip{0%,100%{transform:scaleY(.35)}55%{transform:scaleY(1)}66%{transform:scaleY(.6)}}
@keyframes fall{0%,52%{transform:none;opacity:0}54%{transform:none;opacity:1}72%{transform:translateY(var(--f));opacity:1}73%,100%{transform:translateY(var(--f));opacity:0}}
@keyframes rise{0%{transform:none;opacity:0}30%{opacity:1}100%{transform:translateY(-32px);opacity:0}}
@keyframes mote{50%{transform:translateY(-12px);opacity:.15}}
@keyframes flow{to{transform:translateX(210px)}}
.w1{animation:flow 9s linear infinite}.w2{animation:flow 14s linear infinite reverse}${eyeCss(4)}`,
    `<defs>${goo("goo", 4)}<clipPath id="c"><rect x="1" y="1" width="838" height="308" rx="17"/></clipPath>
<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="70" x2="0" y2="310"><stop stop-color="#e2ff6b"/><stop offset=".45" stop-color="${C.slime}"/><stop offset="1" stop-color="${C.deep}"/></linearGradient></defs>
<g clip-path="url(#c)">${motes}
<text x="60" y="48" class="d">hardware, software, and whatever oozes out between them</text>
<path class="w2" d="${wave(264, 9, 210)}" fill="${C.deep}" opacity=".45"/>
<g filter="url(#goo)" fill="url(#g)">${name.map((l) => `<path d="${l.d}"/>`).join("")}${parts}<path class="w1" d="${wave(272, 7, 210)}"/></g>
${bubbles}${eye(ox, oy, r1((o[2] - o[0]) * .19), "blink")}</g>`);
}

// ---------- the year as slime ----------
function year() {
  const W = 840, H = 452, hw = 12.4, hh = 4.7, x0 = 112, y0 = 104;
  const max = Math.log1p(best.contributionCount || 1);
  const mix = (a, b, t) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("");
  const at = (w, d) => [x0 + (w - d) * hw, y0 + (w + d) * hh];
  const columns = weeks.map((week, w) => `<g style="animation-delay:${r1(w * .11 - 6)}s">${week.map((day) => {
    const [x, y] = at(w, day.weekday), t = Math.log1p(day.contributionCount) / max, h = day.contributionCount ? 6 + t * t * 70 : 2;
    const top = day.contributionCount ? mix("#4c7a2a", "#dcff63", t) : "#2c1d40", a = hw * .92, b = hh * .92;
    const p = (...v) => v.map(r1).join(" ");
    return `<path fill="${mix(top, C.bg, .32)}" d="M${p(x - a, y - h)}L${p(x, y + b - h)}V${r1(y + b)}L${p(x - a, y)}Z"/><path fill="${mix(top, C.bg, .55)}" d="M${p(x + a, y - h)}L${p(x, y + b - h)}V${r1(y + b)}L${p(x + a, y)}Z"/><path fill="${top}" d="M${p(x, y - b - h)}L${p(x + a, y - h)}L${p(x, y + b - h)}L${p(x - a, y - h)}Z"/>`;
  }).join("")}</g>`).join("\n");
  // The resident slime hops down the front edge, one hop per month, then slides back.
  const hops = 13, [sx, sy] = at(1.6, 8), [ex, ey] = at(weeks.length - 1.5, 8);
  let frames = "", squash = "";
  for (let i = 0; i <= hops; i++) {
    const X = r1((ex - sx) * i / hops), Y = r1((ey - sy) * i / hops), P = i / hops * 92;
    frames += `${r1(P)}%{transform:translate(${X}px,${Y}px)}`; squash += `${r1(P)}%{transform:scale(1.25,.72)}`;
    if (i < hops) { frames += `${r1(P + 46 / hops)}%{transform:translate(${r1(X + (ex - sx) / hops / 2)}px,${r1(Y + (ey - sy) / hops / 2 - 30)}px)}`; squash += `${r1(P + 46 / hops)}%{transform:scale(.88,1.16)}`; }
  }
  frames += `100%{transform:none}`; squash += `100%{transform:scale(1.25,.72)}`;
  const months = weeks.map((week, w) => ({ w, m: week[0].date.slice(5, 7), d: week[0].date })).filter((x, i, all) => i && all[i - 1].m !== x.m)
    .map(({ w, d }) => { const [x, y] = at(w, 9.6); return `<text x="${r1(x)}" y="${r1(y + 6)}" text-anchor="middle" class="d" style="font-size:9px">${new Date(d).toLocaleDateString("en-US", { month: "short", timeZone: "UTC" })}</text>`; }).join("");
  const stat = (x, value, label, sub) => `<text x="${x}" y="376" class="u" style="font-size:25px">${value}</text><text x="${x}" y="398" class="d" style="font-size:11px">${label}</text><text x="${x}" y="416" class="d" style="font-size:11px">${sub}</text>`;
  return svg(W, H, `${fmt(calendar.totalContributions)} contributions in the last year. Current streak ${current} days, longest ${longest} days, best day ${best.contributionCount}.`,
    `.wk g{animation:bob 5s ease-in-out infinite}@keyframes bob{50%{transform:translateY(-4px)}}
.hop{animation:hop 26s infinite ease-in-out}@keyframes hop{${frames}}.sq{animation:sq 26s infinite ease-in-out}@keyframes sq{${squash}}${eyeCss(1.2)}`,
    `<text x="806" y="62" text-anchor="end" class="u s" style="font-size:40px">${fmt(calendar.totalContributions)}</text>
<text x="806" y="86" text-anchor="end" class="d">contributions in the last year</text>
${months}<g class="wk">${columns}</g>
<g class="hop"><g class="sq" style="transform-origin:${r1(sx)}px ${r1(sy)}px"><path d="M${r1(sx - 15)} ${r1(sy)}c0-13 5-24 15-24s15 11 15 24c-5 3-25 3-30 0Z" fill="${C.pink}"/><ellipse cx="${r1(sx - 6)}" cy="${r1(sy - 18)}" rx="3" ry="2" fill="#fff" opacity=".7"/>${eye(sx - 4, sy - 10, 3.6, "blink")}${eye(sx + 6, sy - 10, 3.6, "blink")}</g></g>
${stat(34, current, "day streak", "right now")}${stat(158, longest, "day streak", "longest")}${stat(282, best.contributionCount, "in one day", shortDate(best.date))}`);
}

// ---------- languages in vials ----------
function vials() {
  const sizes = new Map();
  for (const repo of repos) for (const { size, node } of repo.languages.edges) {
    if (config.hiddenLanguages.includes(node.name)) continue;
    sizes.set(node.name, { size: (sizes.get(node.name)?.size ?? 0) + size, color: node.color ?? C.violet });
  }
  const total = [...sizes.values()].reduce((sum, l) => sum + l.size, 0) || 1;
  const top = [...sizes].map(([lang, l]) => ({ lang, ...l, share: l.size / total })).sort((a, b) => b.size - a.size).slice(0, 6);
  const rnd = random(9), step = 772 / Math.max(top.length, 1);
  const tubes = top.map((l, i) => {
    const cx = r1(34 + step * (i + .5)), h = 8 + 112 * l.share / top[0].share, y = r1(200 - h), left = cx - 24;
    let wave = `M${left - 48} 210V${y}`; for (let k = 0; k < 4; k++) wave += "q12 -5 24 0t24 0";
    const bubbles = Array.from({ length: h > 25 ? 4 : 1 }, () => `<circle cx="${r1(cx - 14 + rnd() * 28)}" cy="196" r="${r1(1.5 + rnd() * 2.5)}" fill="#fff" opacity=".45" style="--h:${r1(-h + 8)}px;animation:up ${r1(2.5 + rnd() * 4)}s ${r1(-rnd() * 6)}s infinite"/>`).join("");
    return `<clipPath id="v${i}"><path d="M${left} 70h48v106a24 24 0 0 1-48 0Z"/></clipPath>
<g clip-path="url(#v${i})"><rect x="${left}" y="70" width="48" height="130" fill="${C.panel}"/><path class="wave" style="animation-duration:${r1(3 + rnd() * 2)}s" d="${wave}V210Z" fill="${l.color}"/>${bubbles}<rect x="${left + 7}" y="78" width="5" height="96" rx="2.5" fill="#fff" opacity=".16"/></g>
<path d="M${left} 70v106a24 24 0 0 0 48 0V70M${left - 5} 70h58" fill="none" stroke="${C.dim}" stroke-width="2" stroke-linecap="round"/>
<text x="${cx}" y="226" text-anchor="middle">${esc(l.lang)}</text><text x="${cx}" y="244" text-anchor="middle" class="d" style="font-size:11px">${l.share < .01 ? "&lt;1" : Math.round(l.share * 100)}%</text>`;
  }).join("");
  return svg(840, 268, `Languages in public repos: ${top.map((l) => `${l.lang} ${Math.round(l.share * 100)}%`).join(", ")}`,
    `.wave{animation:slosh 4s linear infinite}@keyframes slosh{to{transform:translateX(48px)}}@keyframes up{0%{transform:none}100%{transform:translateY(var(--h))}}`,
    `<text x="34" y="42" class="u" style="font-size:15px">Specimens</text><text x="806" y="42" text-anchor="end" class="d" style="font-size:11px">share of code in public repos</text>${tubes}`);
}

// ---------- project cards ----------
// Each drawing lives in a 100 x 100 box.
const art = {
  torch: [`.cut{stroke-dasharray:100;animation:cut 7s infinite}.o{animation-name:cut2}@keyframes cut{0%{stroke-dashoffset:100}30%,92%{stroke-dashoffset:0}100%{stroke-dashoffset:0;opacity:0}}@keyframes cut2{0%,34%{stroke-dashoffset:100}88%,92%{stroke-dashoffset:0}100%{stroke-dashoffset:0;opacity:0}}
.t1{animation:t1 7s infinite;transform-origin:50px 50px}@keyframes t1{0%{transform:none}30%{transform:rotate(360deg);opacity:1}31%,100%{transform:rotate(360deg);opacity:0}}.t2{animation:t2 7s infinite;transform-origin:50px 50px}@keyframes t2{0%,33%{transform:none;opacity:0}34%{transform:none;opacity:1}88%{transform:rotate(360deg);opacity:1}89%,100%{transform:rotate(360deg);opacity:0}}`,
    `<circle cx="50" cy="50" r="38" fill="none" stroke="${C.line}" stroke-width="3"/><circle cx="50" cy="50" r="16" fill="none" stroke="${C.line}" stroke-width="3"/><circle class="cut" pathLength="100" cx="50" cy="50" r="16" fill="none" stroke="${C.slime}" stroke-width="3"/><circle class="cut o" pathLength="100" cx="50" cy="50" r="38" fill="none" stroke="${C.slime}" stroke-width="3"/><g class="t1"><circle cx="66" cy="50" r="9" fill="${C.pink}" opacity=".35"/><circle cx="66" cy="50" r="4" fill="#fff"/></g><g class="t2"><circle cx="88" cy="50" r="9" fill="${C.pink}" opacity=".35"/><circle cx="88" cy="50" r="4" fill="#fff"/></g>`],
  pulse: [`.p{stroke-dasharray:30 70;animation:p 2.6s linear infinite}@keyframes p{from{stroke-dashoffset:100}to{stroke-dashoffset:0}}.led{animation:led 2.6s infinite}@keyframes led{50%{opacity:.2}}`,
    [14, 40, 66].map((y, i) => `<rect x="8" y="${y}" width="84" height="21" rx="7" fill="${C.panel}" stroke="${C.line}" stroke-width="2"/><circle class="led" style="animation-delay:${-i * .7}s" cx="20" cy="${y + 10.5}" r="3.5" fill="${i === 2 ? C.pink : C.slime}"/><path class="p" style="animation-delay:${-i * .5}s" pathLength="100" d="M32 ${y + 11}h14l4-7 6 13 5-9 3 3h20" fill="none" stroke="${C.slime}" stroke-width="2" stroke-linejoin="round"/>`).join("")],
  bill: [`.l{animation:l 4.5s ease-in-out infinite}.r{animation:r 4.5s ease-in-out infinite}@keyframes l{0%,25%,100%{transform:none}50%,80%{transform:translate(-9px,3px) rotate(-7deg)}}@keyframes r{0%,25%,100%{transform:none}50%,80%{transform:translate(9px,3px) rotate(7deg)}}.l,.r{transform-origin:50px 90px}`,
    `<g class="l"><path d="M22 12h28v76l-7-6-7 6-7-6-7 6Z" fill="${C.slime}"/><path d="M29 28h14M29 40h10M29 52h14" stroke="${C.bg}" stroke-width="3" stroke-linecap="round"/></g><g class="r"><path d="M50 12h28v76l-7-6-7 6-7-6-7 6Z" fill="${C.violet}"/><path d="M57 28h14M61 40h10M57 52h14" stroke="${C.bg}" stroke-width="3" stroke-linecap="round"/></g>`],
  links: [`.n{animation:n 3.6s ease-in-out infinite}@keyframes n{50%{transform:scale(1.25)}}.e{stroke-dasharray:4 6;animation:e 1.4s linear infinite}@keyframes e{to{stroke-dashoffset:-20}}`,
    `<path class="e" d="M50 50 18 22M50 50 84 28M50 50 24 82M50 50 80 78" stroke="${C.dim}" stroke-width="2"/>${[[18, 22, C.violet, 9], [84, 28, C.pink, 8], [24, 82, C.pink, 8], [80, 78, C.violet, 10], [50, 50, C.slime, 16]].map(([x, y, c, r], i) => `<circle class="n" style="transform-origin:${x}px ${y}px;animation-delay:${-i * .7}s" cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`).join("")}`],
  ball: [`.b{animation:b 1.5s infinite}@keyframes b{0%,100%{transform:translateY(0);animation-timing-function:cubic-bezier(.2,.6,.4,1)}50%{transform:translateY(-44px);animation-timing-function:cubic-bezier(.6,0,.8,.4)}}.sp{transform-origin:50px 68px;animation:sp 3s linear infinite}@keyframes sp{to{transform:rotate(360deg)}}.sh{transform-origin:50px 91px;animation:sh 1.5s ease-in-out infinite}@keyframes sh{50%{transform:scaleX(.45);opacity:.4}}`,
    `<ellipse class="sh" cx="50" cy="91" rx="20" ry="4" fill="#000" opacity=".6"/><g class="b"><g class="sp"><circle cx="50" cy="68" r="21" fill="${C.slime}"/><path d="M35 53q14 15 0 30M65 53q-14 15 0 30" fill="none" stroke="#fff" stroke-width="3"/></g></g>`],
  merge: [`.a{animation:ma 5s ease-in-out infinite}.z{animation:mz 5s ease-in-out infinite}@keyframes ma{50%{transform:translateX(20px)}}@keyframes mz{50%{transform:translateX(-20px)}}`,
    `${goo("mg", 5, false)}<g filter="url(#mg)"><circle class="a" cx="26" cy="50" r="19" fill="${C.slime}"/><circle class="z" cx="74" cy="50" r="19" fill="${C.pink}"/></g><g class="a">${eye(22, 47, 4)}${eye(32, 47, 4)}</g><g class="z">${eye(68, 47, 4)}${eye(78, 47, 4)}</g>`],
  blob: [`.bl{transform-origin:50px 86px;animation:bl 2.8s ease-in-out infinite}@keyframes bl{50%{transform:scale(1.12,.86)}}${eyeCss(2)}`,
    `<g class="bl"><path d="M12 86c0-38 14-66 38-66s38 28 38 66c-12 6-64 6-76 0Z" fill="${C.slime}"/><ellipse cx="35" cy="38" rx="6" ry="4" fill="#fff" opacity=".7"/>${eye(40, 58, 8, "blink")}${eye(62, 58, 8, "blink")}</g>`],
};

function wrap(text, width, lines) {
  const out = [""];
  for (const word of text.split(/\s+/)) {
    if ((out.at(-1) + " " + word).trim().length <= width) out[out.length - 1] = (out.at(-1) + " " + word).trim();
    else out.push(word);
  }
  if (out.length > lines) { out.length = lines; out[lines - 1] = out[lines - 1].slice(0, width - 1).replace(/[\s.,]+$/, "") + "…"; }
  return out;
}

function card(p) {
  const [css, drawing] = art[p.art] ?? art.blob;
  const status = p.pushedAt ? `updated ${new Date(p.pushedAt).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" })}` : "live";
  const stars = p.stars ? ` · ★ ${p.stars}` : "";
  return svg(416, 192, `${p.title}: ${p.text}`, `.live{animation:lv 2s infinite}@keyframes lv{50%{opacity:.25}}${css}`,
    `<g transform="translate(290 24)">${drawing}</g>
<text x="24" y="46" class="u" style="font-size:${p.title.length > 15 ? 14 : 18}px">${esc(p.title.length > 22 ? p.title.slice(0, 21) + "…" : p.title)}</text>
${wrap(p.text, 33, 4).map((line, i) => `<text x="24" y="${74 + i * 18}" class="d" style="font-size:11.5px">${esc(line)}</text>`).join("")}
<circle class="${p.pushedAt ? "" : "live"}" cx="28" cy="168" r="4" fill="${p.pushedAt ? C.violet : C.slime}"/><text x="40" y="172" style="font-size:10.5px">${status}${stars}</text>
<text x="388" y="172" text-anchor="end" class="s" style="font-size:10.5px">${esc(p.tags.join(" · "))}</text>`);
}

function projects() {
  const byName = new Map(repos.map((repo) => [repo.name.toLowerCase(), repo]));
  const listed = config.projects.flatMap((p) => {
    if (!p.repo) return [p];
    const repo = byName.get(p.repo.toLowerCase());
    // A repo that went private or was deleted drops off the page by itself.
    return repo ? [{ ...p, url: p.url ?? repo.url, pushedAt: repo.pushedAt, stars: repo.stargazerCount }] : [];
  });
  const known = new Set([...config.projects.map((p) => p.repo?.toLowerCase()), ...config.hiddenRepos.map((r) => r.toLowerCase())]);
  // New public repos with a description get a card without anyone editing anything.
  const fresh = repos.filter((r) => r.description && !r.isArchived && !known.has(r.name.toLowerCase()) && r.createdAt.slice(0, 10) > config.newReposAfter)
    .map((r) => ({ title: r.name.replace(/[-_]+/g, " "), text: r.description, tags: r.languages.edges.slice(0, 2).map((e) => e.node.name), url: r.url, art: "blob", pushedAt: r.pushedAt, stars: r.stargazerCount }));
  const newest = (a, b) => b.pushedAt.localeCompare(a.pushedAt);
  return [...listed.filter((p) => p.pinned), ...[...fresh, ...listed.filter((p) => !p.pinned)].sort(newest)].slice(0, 8);
}

// ---------- write ----------
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const shown = projects();
const files = new Map([["hero.svg", hero()], ["year.svg", year()], ["languages.svg", vials()], ...shown.map((p) => [`project-${slug(p.title)}.svg`, card(p)])]);
const assets = new URL("assets/", root);
await mkdir(assets, { recursive: true });
for (const file of await readdir(assets)) if (file.endsWith(".svg") && !files.has(file)) await rm(new URL(file, assets));
for (const [file, content] of files) await writeFile(new URL(file, assets), content);

// Fixed widths sit two to a row on a desktop and stack on a phone. A space between a pair would break the row.
const cards = shown.map((p) => `<a href="${esc(p.url)}"><img src="./assets/project-${slug(p.title)}.svg" width="415" align="top" alt="${esc(`${p.title}: ${p.text}`)}"></a>`).join("");
const readme = new URL("README.md", root);
const before = await readFile(readme, "utf8");
if (!/<!-- projects -->[\s\S]*<!-- \/projects -->/.test(before)) throw new Error("README is missing its project markers");
await writeFile(readme, before.replace(/<!-- projects -->[\s\S]*<!-- \/projects -->/, () => `<!-- projects -->\n${cards}\n<!-- /projects -->`));
for (const [file, content] of files) console.log(file, `${Math.round(content.length / 1024)} KB`);
console.log({ total: calendar.totalContributions, current, longest, best: best.contributionCount });
