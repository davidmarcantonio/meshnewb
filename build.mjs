// Reproducible build: same commit + same package-lock => byte-identical app.js / app.css.
// app.js contains no timestamps or commit info, so its sha256 can be checked by anyone who rebuilds.
//
// Community presets are data, not code: they are copied from the presets repo into dist/presets/ and fetched by the
// page from its own origin. app.js is the same whichever presets commit is used.
//   node build.mjs                      clone the presets repo's main branch
//   node build.mjs --presets <dir>      use a local checkout (tests use tests/fixtures/presets)
//   PRESETS_COMMIT=<sha> node build.mjs  pin a presets commit
import { build } from "esbuild";
import { createHash } from "node:crypto";
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, rmSync, copyFileSync, existsSync, mkdtempSync, readdirSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { tmpdir } from "node:os";

const sha256 = (b) => createHash("sha256").update(b).digest("hex");
const sri = (b) => "sha384-" + createHash("sha384").update(b).digest("base64");

const shim = resolve("shims/node.js");
const out = "dist";
rmSync(out, { recursive: true, force: true });
mkdirSync(`${out}/fonts`, { recursive: true });

const r = await build({
  entryPoints: ["src/main.js"],
  bundle: true, minify: true, format: "esm", target: "chrome110",
  write: false, legalComments: "none", charset: "utf8",
  // @meshtastic/core's npm build inlines tslog's Node flavour; these shims make it browser-safe.
  alias: { os: shim, path: shim, util: shim },
  banner: { js: 'globalThis.process??={env:{},cwd:()=>""};globalThis.Buffer??={isBuffer:()=>false};' },
});
const js = r.outputFiles[0].contents;
const css = readFileSync("src/app.css");
writeFileSync(`${out}/app.js`, js);
writeFileSync(`${out}/app.css`, css);

for (const [pkg, file] of [
  ["@fontsource/inter", "inter-latin-400-normal.woff2"],
  ["@fontsource/inter", "inter-latin-500-normal.woff2"],
  ["@fontsource/jetbrains-mono", "jetbrains-mono-latin-400-normal.woff2"],
]) copyFileSync(`node_modules/${pkg}/files/${file}`, `${out}/fonts/${file}`);
// The "M-Powered" community badge, byte-for-byte from github.com/meshtastic/design ("Meshtastic Powered Logo").
copyFileSync("assets/m-powered.svg", `${out}/m-powered.svg`);
// Link-preview image and icons. Committed files, copied as-is (assets/src/og.html is what og.png was rendered from).
const STATIC = ["og.png", "favicon.ico", "favicon.svg", "apple-touch-icon.png"];
for (const f of STATIC) copyFileSync(`assets/${f}`, `${out}/${f}`);
// Printable flyers for the About tab. Committed files, rendered from assets/flyers/src by assets/flyers/render.mjs.
const FLYERS = ["meshnewb-flyer-a.pdf", "meshnewb-flyer-a.png", "meshnewb-flyer-b.pdf", "meshnewb-flyer-b.png"].map((f) => `flyers/${f}`);
mkdirSync(`${out}/flyers`, { recursive: true });
for (const f of FLYERS) copyFileSync(`assets/${f}`, `${out}/${f}`);
// About-tab photo ("How a message travels"). Committed files; assets/photos/src says how they were made.
const PHOTOS = [768, 1536, 2400].map((w) => `photos/message-travels-${w}.webp`);
mkdirSync(`${out}/photos`, { recursive: true });
for (const f of PHOTOS) copyFileSync(`assets/${f}`, `${out}/${f}`);

// The checked-out commit, not GITHUB_SHA: the daily presets refresh rebuilds the already-deployed app commit.
const git = (cwd, args) => execSync(`git ${args}`, { cwd, stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
let commit;
try { commit = git(".", "rev-parse HEAD"); } catch { commit = process.env.GITHUB_SHA || "uncommitted"; }

// ---------- community presets ----------
const PRESETS_REPO = process.env.PRESETS_REPO || "davidmarcantonio/meshtastic-us-presets";
const argDir = process.argv.includes("--presets") ? process.argv[process.argv.indexOf("--presets") + 1] : null;
let presetsDir = argDir && resolve(argDir);
if (!presetsDir) {
  presetsDir = mkdtempSync(join(tmpdir(), "presets-"));
  const ref = process.env.PRESETS_COMMIT || "main";
  execSync(`git init -q && git fetch -q --depth 1 https://github.com/${PRESETS_REPO}.git ${ref} && git checkout -q FETCH_HEAD`, { cwd: presetsDir, stdio: "inherit" });
}
let presetsCommit = "fixture", presetsDate = "fixture";
try {
  // Only trust git if the folder is its own repository; a fixture folder inside this repo would report this repo's commit.
  if (resolve(git(presetsDir, "rev-parse --show-toplevel")) === presetsDir) {
    presetsCommit = git(presetsDir, "rev-parse HEAD"); presetsDate = git(presetsDir, "log -1 --format=%cs");
  }
} catch { /* a plain folder (test fixture) */ }
if (!existsSync(join(presetsDir, "index.json"))) throw new Error(`No index.json in presets (${PRESETS_REPO} @ ${presetsCommit}). Refusing to build a site with no communities.`);
const indexBytes = readFileSync(join(presetsDir, "index.json"));
const index = JSON.parse(indexBytes);
if (!index.communities?.length) throw new Error("presets index.json lists no communities");
const presetFiles = { "index.json": sha256(indexBytes) };
mkdirSync(`${out}/presets`, { recursive: true });
writeFileSync(`${out}/presets/index.json`, indexBytes);
for (const c of index.communities) {
  if (!/^us\/[a-z]{2}\/[a-z0-9-]+\.json$/.test(c.path)) throw new Error(`unexpected preset path ${c.path}`);
  const bytes = readFileSync(join(presetsDir, c.path));
  const d = JSON.parse(bytes);
  if (d.id !== c.id || d.status !== c.status) throw new Error(`${c.path} doesn't match index.json (index is stale?)`);
  mkdirSync(dirname(`${out}/presets/${c.path}`), { recursive: true });
  writeFileSync(`${out}/presets/${c.path}`, bytes);
  presetFiles[c.path] = sha256(bytes);
}
const repo = process.env.GITHUB_REPOSITORY || "davidmarcantonio/meshnewb";
const fw = JSON.parse(readFileSync("data/firmware.json", "utf8"));

// Link-preview tags need absolute addresses: the services that draw previews do not resolve relative ones reliably.
const SITE = (process.env.SITE || "https://meshnewb.com").replace(/\/+$/, "");
const vars = {
  SITE, SITE_ENC: encodeURIComponent(SITE),
  APP_SRI: sri(js), CSS_SRI: sri(css), APP_SHA256: sha256(js),
  VERSION: JSON.parse(readFileSync("package.json", "utf8")).version,
  COMMIT: commit, COMMIT_SHORT: commit.slice(0, 7), REPO: repo, FW_TESTED: fw.tested,
  PRESETS_REPO, PRESETS_COMMIT: presetsCommit, PRESETS_COMMIT_SHORT: presetsCommit.slice(0, 7), PRESETS_DATE: presetsDate,
  PRESETS_COUNT: String(index.communities.length),
};
// ---------- search engines ----------
// Each tab gets its own title, description and canonical address, so a search for "flash a Meshtastic radio" can land on
// /radio/ rather than the front door. / and /about/ are the same tab, so /about/ points search engines at /.
// og:url stays the front door on every address: link previews and the Share button always hand out the same link.
const SEO = {
  about: {
    path: "/",
    title: "MeshNewb — get your Meshtastic radios talking, from your browser",
    description: "What Meshtastic is, which radio to buy, and how to set one up from your browser over USB. US community presets. No install, no account, no cookies.",
  },
  radio: {
    path: "/radio/",
    title: "Set up a Meshtastic radio from your browser | MeshNewb",
    description: "Flash firmware and set up a new Meshtastic radio over USB in Chrome or Edge. Region and local mesh settings are picked for you. Nothing to install.",
  },
  join: {
    path: "/join/",
    title: "Join a local Meshtastic mesh in the US | MeshNewb",
    description: "Pick a US Meshtastic community near you and apply its mesh settings to your radio over USB, without touching the rest of its setup.",
  },
  family: {
    path: "/family/",
    title: "Private Meshtastic channel for family or a group | MeshNewb",
    description: "Create one private, encrypted Meshtastic channel and put it on several radios from your browser, so your family or group can text without cell service.",
  },
  check: {
    path: "/check/",
    title: "See how a Meshtastic radio is set | MeshNewb",
    description: "Read a Meshtastic radio's region, preset, channels and firmware over USB from your browser. It changes nothing, and never shows keys or PINs.",
  },
  use: {
    path: "/use/",
    title: "Send your first Meshtastic message | MeshNewb",
    description: "Practice on a pretend phone, then message your group or one person with the Meshtastic app, and learn what the marks under a message mean.",
  },
};
// Structured data (schema.org JSON-LD): WebSite gives Google the site name; WebApplication says what the page is.
// No ratings or reviews: there are none to report, and made-up ones break Google's rules.
const jsonld = (page) => JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebSite", "@id": `${SITE}/#website`, name: "MeshNewb", alternateName: ["meshnewb.com", "Mesh Newb"], url: `${SITE}/`, inLanguage: "en-US" },
    {
      "@type": "WebApplication", "@id": `${SITE}/#app`, name: "MeshNewb", url: `${SITE}/`,
      description: SEO.about.description, applicationCategory: "UtilitiesApplication",
      operatingSystem: "Windows, macOS, Linux, ChromeOS (desktop Chrome or Edge with Web Serial)",
      browserRequirements: "Requires Web Serial: desktop Chrome, Edge or Opera.",
      softwareVersion: vars.VERSION, isAccessibleForFree: true, license: "https://www.gnu.org/licenses/gpl-3.0.html",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      image: `${SITE}/og.png`, isPartOf: { "@id": `${SITE}/#website` },
      sameAs: [`https://github.com/${repo}`],
    },
  ],
}).replace(/</g, "\\u003c"); // a "</script>" inside a string can't close the tag early

// One template, seven addresses. / opens on the "What is Meshtastic?" (about) tab; /radio/, /join/, /family/, /check/, /use/ and /about/ are the same page
// opening on their own tab, so links from before the tabs keep working.
const render = (file, extra) => readFileSync(file, "utf8").replace(/\{\{(\w+)\}\}/g, (m, k) => {
  const v = { ...vars, ...extra }; if (!(k in v)) throw new Error(`unknown placeholder ${m}`); return v[k];
});
const esc = (t) => t.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const seoVars = (page) => ({
  TITLE: esc(SEO[page].title), DESCRIPTION: esc(SEO[page].description), CANONICAL: SITE + SEO[page].path, JSONLD: jsonld(page),
});
const PAGES = ["index.html", "radio/index.html", "join/index.html", "family/index.html", "check/index.html", "use/index.html", "about/index.html"];
writeFileSync(`${out}/index.html`, render("src/index.html", { PAGE: "about", ROOT: "", ...seoVars("about") }));
for (const page of ["radio", "join", "family", "check", "use", "about"]) {
  mkdirSync(`${out}/${page}`, { recursive: true });
  writeFileSync(`${out}/${page}/index.html`, render("src/index.html", { PAGE: page, ROOT: "../", ...seoVars(page) }));
}

// robots.txt and sitemap.xml. lastmod is the app commit's date, so the build stays reproducible and the date only moves
// when the page does (Google uses lastmod only when it is consistently accurate; it ignores priority and changefreq).
let lastmod;
try { lastmod = git(".", "log -1 --format=%cs"); } catch { lastmod = "1970-01-01"; }
writeFileSync(`${out}/robots.txt`, `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
const urls = Object.values(SEO).map((p) => `  <url>\n    <loc>${SITE}${p.path}</loc>\n    <lastmod>${lastmod}</lastmod>\n  </url>\n`).join("");
writeFileSync(`${out}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}</urlset>\n`);
// IndexNow (Bing, Yandex, Seznam, Naver, Yep): the key file proves this site owns the key. The key is public by design.
const INDEXNOW = readdirSync("assets/indexnow").filter((f) => /^[0-9a-f]{32}\.txt$/.test(f));
if (INDEXNOW.length !== 1) throw new Error("expected exactly one IndexNow key file in assets/indexnow");
copyFileSync(`assets/indexnow/${INDEXNOW[0]}`, `${out}/${INDEXNOW[0]}`);
const SEOFILES = ["robots.txt", "sitemap.xml", INDEXNOW[0]];

writeFileSync(`${out}/.nojekyll`, "");

const manifest = {
  version: vars.VERSION,
  commit, repo, files: {},
  presets: { repo: PRESETS_REPO, commit: presetsCommit, date: presetsDate, count: index.communities.length, files: presetFiles },
};
for (const f of [...PAGES, "app.js", "app.css", "m-powered.svg", ...STATIC, ...FLYERS, ...SEOFILES]) manifest.files[f] = sha256(readFileSync(`${out}/${f}`));
writeFileSync(`${out}/build.json`, JSON.stringify(manifest, null, 2) + "\n");
console.log(`app.js ${js.length} bytes  sha256 ${vars.APP_SHA256}\ncommit ${commit}\npresets ${index.communities.length} communities, ${PRESETS_REPO} @ ${presetsCommit} (${presetsDate})`);
