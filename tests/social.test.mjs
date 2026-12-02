// Link previews and icons: every address of the page carries the same preview tags, and the files they name exist.
// Runs against dist/ (after build.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const SITE = "https://meshnewb.com";
const PAGES = ["index.html", "radio/index.html", "join/index.html", "family/index.html", "check/index.html", "use/index.html", "about/index.html"];
const meta = (html, attr, key) => html.match(new RegExp(`<meta ${attr}="${key}" content="([^"]*)">`))?.[1];

for (const page of PAGES) test(`preview tags: ${page}`, () => {
  const html = readFileSync(`dist/${page}`, "utf8");
  assert.equal(meta(html, "property", "og:image"), `${SITE}/og.png`);
  assert.equal(meta(html, "name", "twitter:image"), `${SITE}/og.png`);
  assert.equal(meta(html, "property", "og:url"), `${SITE}/`);
  assert.equal(meta(html, "name", "twitter:card"), "summary_large_image");
  assert.equal(meta(html, "property", "og:image:width"), "1200");
  assert.equal(meta(html, "property", "og:image:height"), "630");
  for (const k of ["og:title", "og:description", "og:image:alt"]) assert.ok(meta(html, "property", k), k);
  assert.ok(meta(html, "property", "og:title").length <= 60, "og:title fits one line in a preview card");
  assert.ok(meta(html, "property", "og:description").length <= 200, "og:description is not cut mid-thought");
  // Search engines: each tab has its own canonical address, title and description; /about/ is the front door.
  const tab = page === "index.html" || page === "about/index.html" ? "" : page.replace("index.html", "");
  assert.ok(html.includes(`<link rel="canonical" href="${SITE}/${tab}">`), "canonical");
  const title = html.match(/<title>([^<]*)<\/title>/)[1];
  assert.ok(title.includes("MeshNewb") && title.length <= 65, `title: ${title}`);
  const desc = meta(html, "name", "description");
  assert.ok(desc && desc.length >= 100 && desc.length <= 160, `description is ${desc?.length} characters`);
  const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([^<]*)<\/script>/)[1]);
  const types = ld["@graph"].map((n) => n["@type"]);
  assert.deepEqual(types, ["WebSite", "WebApplication"]);
  assert.equal(ld["@graph"][0].url, `${SITE}/`);
  assert.equal(ld["@graph"][1].offers.price, "0");
  // Icons are relative so they work from /radio/ and friends; they must point at the site root.
  const root = page.includes("/") ? "../" : "";
  for (const f of ["favicon.ico", "favicon.svg", "apple-touch-icon.png"]) assert.ok(html.includes(`href="${root}${f}"`), f);
  assert.ok(!html.includes("{{"), "no unrendered placeholder");
});

test("preview image is a 1200x630 PNG under 300 KB", () => {
  const b = readFileSync("dist/og.png");
  assert.equal(b.subarray(1, 4).toString(), "PNG");
  assert.equal(b.readUInt32BE(16), 1200);
  assert.equal(b.readUInt32BE(20), 630);
  assert.ok(b.length < 300_000, `og.png is ${b.length} bytes`);
});

test("apple-touch-icon is 180x180 with no transparency", () => {
  const b = readFileSync("dist/apple-touch-icon.png");
  assert.equal(b.readUInt32BE(16), 180);
  assert.equal(b.readUInt32BE(20), 180);
  assert.ok([0, 2, 3].includes(b[25]), "colour type has no alpha channel (iOS paints transparent pixels black)");
});

test("titles and descriptions differ per tab", () => {
  const seen = new Set();
  for (const page of PAGES.filter((p) => p !== "about/index.html")) {
    const html = readFileSync(`dist/${page}`, "utf8");
    const key = html.match(/<title>([^<]*)<\/title>/)[1] + meta(html, "name", "description");
    assert.ok(!seen.has(key), page); seen.add(key);
  }
});

test("robots.txt allows everything and names the sitemap", () => {
  const r = readFileSync("dist/robots.txt", "utf8");
  assert.match(r, /^User-agent: \*$/m);
  assert.doesNotMatch(r, /^Disallow: \/\s*$/m);
  assert.match(r, new RegExp(`^Sitemap: ${SITE}/sitemap.xml$`, "m"));
});

test("sitemap lists every canonical address once, and nothing else", () => {
  const x = readFileSync("dist/sitemap.xml", "utf8");
  assert.ok(x.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  const locs = [...x.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]);
  const canon = [...new Set(PAGES.map((p) => readFileSync(`dist/${p}`, "utf8").match(/<link rel="canonical" href="([^"]*)">/)[1]))];
  assert.deepEqual([...locs].sort(), canon.sort());
  for (const m of x.matchAll(/<lastmod>([^<]*)<\/lastmod>/g)) assert.match(m[1], /^\d{4}-\d{2}-\d{2}$/);
});

test("IndexNow key file is served at the root and holds its own name", () => {
  const files = readdirSync("dist").filter((f) => /^[0-9a-f]{32}\.txt$/.test(f));
  assert.equal(files.length, 1);
  assert.equal(readFileSync(`dist/${files[0]}`, "utf8"), files[0].slice(0, -4));
});

test("build.json lists the preview files", () => {
  const files = JSON.parse(readFileSync("dist/build.json", "utf8")).files;
  for (const f of ["og.png", "favicon.ico", "favicon.svg", "apple-touch-icon.png", "robots.txt", "sitemap.xml"]) assert.match(files[f], /^[0-9a-f]{64}$/);
});

test("join tab and footer link the presets changelog", () => {
  const html = readFileSync("dist/join/index.html", "utf8");
  const href = "https://github.com/davidmarcantonio/meshtastic-us-presets/blob/main/CHANGELOG.md";
  assert.ok(html.includes(`id="presets-changelog"`) && html.split(`href="${href}"`).length === 3, "one link on the Join tab, one in the footer");
});
