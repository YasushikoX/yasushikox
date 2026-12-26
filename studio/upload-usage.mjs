// Sends this machine's daily AI usage totals to the GitHub profile, which draws them.
// Only dates, model names, dollars, tokens and request counts leave this machine.
// Run nightly on each machine: node upload-usage.mjs <a|b|c> [--dry]. T3_BIN and GH_BIN override where the tools are.
import { execFileSync } from "node:child_process";
import { homedir } from "node:os";

const REPO = "YasushikoX/yasushikox";
const source = process.argv[2];
if (!/^[a-z]$/.test(source ?? "")) throw new Error("Say which machine this is: a, b or c");
const PATH = `studio/ai-usage/${source}.json`;
// On Windows t3 is a .cmd file, which only starts through a shell. Every argument here is a fixed string.
const start = (cmd, args, options) => (/\.cmd$/i.test(cmd) ? execFileSync(`"${cmd}"`, args, { ...options, shell: true }) : execFileSync(cmd, args, options));
const find = (list) => list.find((p) => { try { start(p, ["--version"], { stdio: "ignore", windowsHide: true }); return true; } catch { return false; } });
const gh = find([process.env.GH_BIN, "/opt/homebrew/bin/gh", "/usr/local/bin/gh", "gh"].filter(Boolean));
const t3 = find([process.env.T3_BIN, `${homedir()}/.t3/bin/t3`, `${homedir()}/.t3/bin/t3.exe`, "t3"].filter(Boolean));
if (!gh || !t3) throw new Error(`missing ${gh ? "t3" : "gh"}`);
const run = (cmd, args, input) => start(cmd, args, { input, encoding: "utf8", maxBuffer: 1e8, timeout: 120_000, windowsHide: true });

const since = new Date(Date.now() - 91 * 86_400_000).toISOString().slice(0, 10);
const usage = JSON.parse(run(t3, ["usage", "cost", "--since", since]));
// "missing" only means that tool was never used on this machine.
if (usage.costKind !== "api-equivalent" || !usage.buckets?.length || usage.sources.some((s) => s.status !== "ok" && s.status !== "missing")) throw new Error("T3 returned incomplete usage; keeping the last upload");

const fresh = {};
for (const b of usage.buckets) {
  const t = b.totals, day = (fresh[b.day] ??= {}), entry = (day[b.model] ??= [0, 0, 0]);
  entry[0] += b.costUsd;
  entry[1] += t.uncachedInputTokens + t.cachedInputTokens + t.cacheCreationTokens + t.outputTokens;
  entry[2] += b.records;
}

let old = null;
try { old = JSON.parse(run(gh, ["api", `repos/${REPO}/contents/${PATH}`])); } catch (e) { if (!/404/.test(String(e.stderr))) throw e; }
const before = old ? JSON.parse(Buffer.from(old.content, "base64")) : { days: {} };
// T3 forgets after 92 days and old chats get deleted, so a day never shrinks once it is recorded.
const cost = (day) => Object.values(day ?? {}).reduce((sum, m) => sum + m[0], 0);
const days = { ...before.days };
for (const [date, models] of Object.entries(fresh)) if (cost(models) >= cost(days[date])) days[date] = models;
const sorted = Object.fromEntries(Object.keys(days).sort().map((d) => [d, Object.fromEntries(Object.entries(days[d]).sort().map(([m, [usd, tokens, requests]]) => [m, [Math.round(usd * 100) / 100, tokens, requests]]))]));
const text = "{\n  \"days\": {\n" + Object.entries(sorted).map(([d, m]) => `    "${d}": ${JSON.stringify(m)}`).join(",\n") + "\n  }\n}\n";
const total = Math.round(Object.values(sorted).reduce((sum, d) => sum + cost(d), 0));
const stamp = new Date().toISOString();
if (process.argv.includes("--dry")) { process.stdout.write(text); process.exit(0); }
if (old && Buffer.from(old.content, "base64").toString() === text) { console.log(stamp, "nothing new", total); process.exit(0); }
// Committed as the bot, so this job doesn't add to the contribution count it sits next to.
const bot = { name: "github-actions", email: "github-actions@github.com" };
run(gh, ["api", "-X", "PUT", `repos/${REPO}/contents/${PATH}`, "--input", "-"], JSON.stringify({ message: "Update AI usage", content: Buffer.from(text).toString("base64"), sha: old?.sha, author: bot, committer: bot }));
console.log(stamp, "uploaded", total);
