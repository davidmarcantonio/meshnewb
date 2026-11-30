// Renders the printable flyers: assets/flyers/src/flyer-*.html -> assets/flyers/meshnewb-flyer-*.pdf (US Letter) and a
// small .png preview for the About tab. The outputs are committed and copied by build.mjs as-is, like og.png.
//   node assets/flyers/render.mjs     (needs Google Chrome; set CHROME=/path/to/chrome if it isn't /usr/bin/google-chrome)
// The QR code is drawn here from a fixed address, so a printed flyer always lands on the About tab.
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

for (const name of ["a", "b"]) {
  const html = readFileSync(`${dir}/src/flyer-${name}.html`, "utf8").replaceAll("{{QR}}", qr).replaceAll("{{URL_SHOWN}}", URL_SHOWN);
  const tmp = `${dir}/src/.render-${name}.html`;
  writeFileSync(tmp, html);
  const common = [ "--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files" ];
  execFileSync(CHROME, [...common, "--no-pdf-header-footer", `--print-to-pdf=${dir}/meshnewb-flyer-${name}.pdf`, `file://${tmp}`], { stdio: "ignore" });
  // Preview: the page at 816 x 1056, shown at 408 x 528 so it stays sharp on high-density screens.
  execFileSync(CHROME, [...common, "--window-size=816,1056", "--force-device-scale-factor=1", `--screenshot=${dir}/meshnewb-flyer-${name}.png`, `file://${tmp}`], { stdio: "ignore" });
  rmSync(tmp);
  console.log(`meshnewb-flyer-${name}.pdf / .png`);
}
