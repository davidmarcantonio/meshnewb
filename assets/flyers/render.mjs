// Renders the printable flyers: assets/flyers/src/flyer-*.html -> assets/flyers/meshnewb-flyer-*.pdf (US Letter) and an
// 816 x 1056 .png preview for the About tab.
// Outputs are committed and copied by build.mjs as-is.
//   node assets/flyers/render.mjs     (needs Chrome or Chromium; set CHROME=/path/to/chrome if it isn't /usr/bin/google-chrome)
// The QR codes are drawn here from a fixed address, so a printed flyer always lands on the About tab.
import qrcode from "qrcode-generator";
import { readFileSync, writeFileSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

const CHROME = process.env.CHROME || "/usr/bin/google-chrome";
const URL = "https://meshnewb.com/about/";
const URL_SHOWN = "meshnewb.com/about";
const dir = resolve("assets/flyers");

const q = qrcode(0, "Q"); // Q: survives a crease, a staple or a bit of rain
q.addData(URL); q.make();
const qr = q.createSvgTag({ cellSize: 8, margin: 2, scalable: true }).replace(/fill="white"/g, 'fill="#fff"');

// Flyer A's doodle: a message hopping between little radios, drawn like a pen sketch in the margin of a note.
const pts = [[20, 82], [150, 62], [270, 52], [400, 62], [530, 30]];
const DOODLE = `<svg viewBox="0 -14 560 128" preserveAspectRatio="xMinYMid meet" font-family="Caveat" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="A doodle of a message hopping from my radio to yours">
<path d="M20 82 C80 22 120 22 150 62 S230 102 270 52 S360 12 400 62 S480 92 530 30" fill="none" stroke="#5d5294" stroke-width="3.5" stroke-dasharray="2 9"/>
${pts.map(([x, y]) => `<path d="M${x - 9} ${y + 8} h18 v-16 h-18 z M${x} ${y - 8} v-14" fill="#fff" stroke="#1d2a5c" stroke-width="3"/>`).join("")}
<text x="12" y="108" font-size="26" font-weight="700" fill="#1d2a5c">me</text><text x="486" y="10" font-size="26" font-weight="700" fill="#1d2a5c">you?</text></svg>`;

// Flyer B's tear-off tabs: each carries the address and its own small QR code.
const qrTab = q.createSvgTag({ cellSize: 4, margin: 1, scalable: true }).replace(/fill="white"/g, 'fill="#fff"');
const TABS = Array.from({ length: 8 }, () => `<div><div class="qr">${qrTab}</div><p><b>Text off-grid!</b><span>${URL_SHOWN}</span></p></div>`).join("");

const fill = (html) => html.replaceAll("{{QR}}", qr).replaceAll("{{URL_SHOWN}}", URL_SHOWN).replaceAll("{{DOODLE}}", DOODLE)
  .replaceAll("{{TABS}}", TABS);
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

