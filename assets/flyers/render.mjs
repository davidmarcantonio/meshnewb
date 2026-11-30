// Renders the printable flyers: assets/flyers/src/flyer-*.html -> assets/flyers/meshnewb-flyer-*.pdf (US Letter) and an
// 816 x 1056 .png preview for the About tab.
// Outputs are committed and copied by build.mjs as-is.
//   node assets/flyers/render.mjs     (needs Chrome or Chromium; set CHROME=/path/to/chrome if it isn't /usr/bin/google-chrome)
// The QR codes are drawn here from a fixed address, so a printed flyer always lands on the About tab.
// The neighborhood maps are drawn by map.mjs from fixed seeds, so a re-render gives the same picture.
import qrcode from "qrcode-generator";
import { readFileSync, writeFileSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { townMap } from "./map.mjs";

const CHROME = process.env.CHROME || "/usr/bin/google-chrome";
const URL = "https://meshnewb.com/about/";
const URL_SHOWN = "meshnewb.com/about";
const dir = resolve("assets/flyers");

const q = qrcode(0, "Q"); // Q: survives a crease, a staple or a bit of rain
q.addData(URL); q.make();
const qr = q.createSvgTag({ cellSize: 8, margin: 2, scalable: true }).replace(/fill="white"/g, 'fill="#fff"');

const font = "Public Sans, sans-serif";
const MAP_A = townMap({ id: "a", w: 816, h: 300, seed: 11, angle: -9, park: [460, 70], hops: true, ends: true, font,
  title: "A street map of a neighborhood. A phone sends \"Everyone OK?\" through the radio on one house; the message hops across five more radios on rooftops to a house across town, which answers \"All good here.\"",
  radios: [[70, 250], [205, 186], [335, 240], [470, 160], [600, 206], [735, 110]],
  bubbles: [[0, "Everyone OK?", "right", "ink"], [-1, "All good here.", "left", "accent"]], bubbleSize: 16,
  notes: [[2, "Each radio passes it along", 0, 30, "middle"]], noteSize: 12,
  streets: [["OAK ST", "x", 6, 0.04], ["ELM ST", "x", 8, 0.72], ["3RD AVE", "y", 8, 0.1]], avenueName: "MISSION BLVD", avenueAt: 0.27 });
const MAP_B = townMap({ id: "b", w: 816, h: 164, seed: 4, angle: 7, park: [130, 60], ring: 62, inkRadios: [3], font,
  avenue: [[-300, 164 * 0.15], [1100, 164 * 0.9]],
  title: "A street map of a neighborhood with eight radios on rooftops. Each radio has a circle showing how far it reaches; the circles overlap, so a message can travel the whole map.",
  radios: [[60, 105], [170, 52], [270, 118], [390, 75], [500, 122], [600, 48], [700, 110], [790, 45]],
  notes: [[3, "Your radio", 12, 4, "start"]], noteSize: 12, streets: [["PINE ST", "x", 7, 0.36], ["LAKE AVE", "y", 9, 0.05]] });
// Flyer B's tear-off tabs: each carries the address and its own small QR code.
const qrTab = q.createSvgTag({ cellSize: 4, margin: 1, scalable: true }).replace(/fill="white"/g, 'fill="#fff"');
const TABS = Array.from({ length: 8 }, () => `<div><div class="qr">${qrTab}</div><p><b>Text off-grid</b><span>${URL_SHOWN}</span></p></div>`).join("");

const fill = (html) => html.replaceAll("{{QR}}", qr).replaceAll("{{URL_SHOWN}}", URL_SHOWN).replaceAll("{{MAP_A}}", MAP_A)
  .replaceAll("{{MAP_B}}", MAP_B).replaceAll("{{TABS}}", TABS);
const common = ["--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files"];

for (const name of ["a", "b"]) {
  const tmp = `${dir}/src/.render-${name}.html`;
  writeFileSync(tmp, fill(readFileSync(`${dir}/src/flyer-${name}.html`, "utf8")));
  execFileSync(CHROME, [...common, "--no-pdf-header-footer", `--print-to-pdf=${dir}/meshnewb-flyer-${name}.pdf`, `file://${tmp}`], { stdio: "ignore" });
  // Preview: the page at 816 x 1056, shown at 408 x 528 so it stays sharp on high-density screens.
  execFileSync(CHROME, [...common, "--window-size=816,1056", "--force-device-scale-factor=1", `--screenshot=${dir}/meshnewb-flyer-${name}.png`, `file://${tmp}`], { stdio: "ignore" });
  rmSync(tmp);
  console.log(`meshnewb-flyer-${name}.pdf / .png`);
}

