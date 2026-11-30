# MeshNewb

Flash and configure a [Meshtastic](https://meshtastic.org) node from your browser. Start with the standard settings the firmware ships with, pick your state and community to get your local mesh's published settings, or set every radio value by hand. Enter your name and PIN, plug in the board, and press one button. The page flashes the official beta firmware, sends your settings to the radio over USB, then reads them back to check they took.

Live at https://meshnewb.com:

- `/` is the whole tool on one page, with six tabs. It opens on "What is Meshtastic?".
- `/radio/`, `/join/`, `/family/`, `/check/`, `/use/` and `/about/` are the same page opening on that tab, so older links keep working. The tab is fixed at build time; the page reads nothing from its address.
- **Set up a radio** flashes and configures one radio.
- **Family or group channel** gives several radios the same private channel, one after another. The key is generated in the tab and kept in memory only; the page offers a one-time QR code to print when the channel is created, and never shows the key again (no link is displayed or accepted). A radio that already has the channel can be read to set up another.
- **See how a radio is set** reads a plugged-in radio and shows how it is set: board, firmware (and whether it is out of date), region and preset, channels, Bluetooth, WiFi, MQTT. It is read-only and sends the radio no settings. Channel keys, WiFi passwords, Bluetooth PINs and admin keys are never displayed, only whether one is set.

- **Use your radio** is for after setup: how to message a private channel and one person in the Meshtastic phone app, what the delivery line under a message means, and a pretend phone to practice on (`src/practice.js`). It talks to no radio and makes no requests, and, with What is Meshtastic?, one of the two tabs that are useful on a phone.
- **What is Meshtastic?** (`/about/`) is for people who don't have a radio yet: what it is and isn't, drawings of how a message travels, a short list of radios people use, and two printable US Letter flyers (`assets/flyers/`, rendered by `node assets/flyers/render.mjs`) whose QR code lands on this tab. No requests, no cable.

All six addresses are built from one commit and share `app.js`. Unofficial. Not affiliated with Meshtastic LLC.

Built by [David Marcantonio](https://github.com/davidmarcantonio).

## Firmware: "Beta" is the one you want

Meshtastic calls its recommended release "Beta". Despite the name, that is the build meant for everyone. "Alpha" is the test build. MeshNewb only installs Beta.

- **Set up my radio** is the one button a newcomer needs. It looks at the radio first. If Meshtastic is running, it applies settings only. If Meshtastic isn't running, it asks before erasing and installing. It never erases on that press alone. "Erase and install fresh" and "Just apply my settings" are still there to choose by hand.
- **A name and a Bluetooth PIN are filled in on arrival** (a made-up name, a random PIN, both made in the tab). Change either. The short name follows the radio name until you type your own.
- **Find my radio** asks the plugged-in radio what it is and which firmware it runs. It works on any board that already has Meshtastic; a blank ESP32 can't be told apart, so the page opens the list and installs nothing until a radio is picked. No model is preselected.
- **Out-of-date firmware stops "Just apply my settings" before anything is changed.** You can update first or apply the settings anyway. If a community preset needs a newer firmware than the radio has, updating is the only option.
- **Factory reset** for a second-hand radio: detects the radio, asks, then counts down 10 seconds inside the confirm button with Cancel beside it. Wipes settings, channels, keys, node list and Bluetooth pairings; the firmware stays.
- **nRF52 boards** (T-Echo, RAK4631 and others) update by drag-and-drop; the page shows the steps and then configures them.

## Before you start

- **Browser:** desktop Chrome, Edge or Opera (Firefox 151+ should work). Not Safari, not iPhone/iPad.
- **Cable:** a USB *data* cable. Charge-only cables look identical but leave out the data wires, and they are the most common reason a board isn't detected. Voltage is not the issue; USB is always 5 V.
- **Driver:** CP210x or CH9102 on some ESP32 boards, if no port appears ([Meshtastic driver page](https://meshtastic.org/docs/getting-started/serial-drivers/esp32/)).
- **Antenna** on before powering the board.
- **Still not detected:** hold BOOT while plugging in.

## Privacy

- No cookies, `localStorage`, analytics, beacons or third-party scripts.
- Loading the page makes no requests beyond its own files (HTML, JS, CSS, fonts, and the community presets under `presets/`).
- The page contacts two hosts, and only after you press a button:
  - `api.meshtastic.org`: which firmware is the current beta.
  - `release.meshtastic.org`: the firmware files, and only for "Erase and install fresh".
- Requests send no referrer and no credentials.
- Names, PIN, WiFi password and channel keys go over USB to your radio and nowhere else.
- A `Content-Security-Policy` in `index.html` enforces all of this: `default-src 'none'`, `script-src 'self'`, and `connect-src` limited to this site itself (for the preset files) and the two hosts above. Any other request is blocked by the browser. `tests/csp_probe.py` checks this.

## Auditing what you're running

1. **Source:** this repo. All of the app's own code is in `src/`. The board list and tested firmware version are in `data/`.
2. **Build:** GitHub Actions builds from a tagged commit (`.github/workflows/pages.yml`, actions pinned to commit SHAs) and deploys to GitHub Pages.
3. **Provenance:** each deploy publishes a signed build attestation for each page's `index.html`, `app.js`, `app.css`, `build.json` and `presets/index.json`. `build.json` names the app commit, the presets commit and date, and the sha256 of every preset file. Check one with:
   ```sh
   curl -sO https://<pages-host>/app.js
   gh attestation verify app.js --repo davidmarcantonio/meshnewb
   ```
4. **Reproduce:** `app.js` contains no timestamps, commit info or preset data, so the same commit always builds to the same bytes, whatever the presets are:
   ```sh
   git checkout <commit shown in the page footer>
   npm ci && npm run build
   sha256sum dist/app.js   # matches the footer and dist/build.json
   ```

## Use it locally

Web Serial needs a secure context (`https://` or `http://localhost`) and desktop Chrome or Edge.

```sh
npm ci
npm run build
npm run serve          # http://localhost:8000
```

## How it works

| Step | What happens |
|---|---|
| Flash | `esptool-js` erases the ESP32, then writes the board's factory image, OTA app and filesystem at the offsets in the official `.mt.json` manifest (the same method as the official flasher). |
| Configure | `@meshtastic/core` (over a small serial transport of our own) reads the node's current config, merge your changes in, and commit them in one edit session. `setConfig` replaces a whole section, so sending only some fields would reset the rest. |
| Verify | After the reboot it reconnects and reads every value back. |

nRF52 boards (T-Echo, RAK4631): flash the UF2 by drag-and-drop, then use "Set up my radio" or "Just apply my settings".

## Community presets

Presets live in their own repository, [davidmarcantonio/meshtastic-us-presets](https://github.com/davidmarcantonio/meshtastic-us-presets) (CC0): one JSON file per US community, each with its source link and the date it was checked. Add or correct a community there.

- **Build time, not run time.** `build.mjs` copies `index.json` and the community files into `dist/presets/`. The page reads them from its own host and never contacts GitHub.
- **`app.js` doesn't change when presets do.** Presets are data files, not bundled code, so the `app.js` hash in the footer stays the same across preset updates.
- **Daily refresh.** The deploy workflow runs once a day. It compares the presets repo's latest `main` commit with the one recorded in the live `build.json`. If it moved, it rebuilds the app commit that is already live with the new presets and redeploys. No token or secret is involved; the presets repo is public.
- **What you're looking at.** The footer shows "Presets as of <date>, commit <sha>". The same values are in `build.json` and covered by the build attestation.
- **Published vs listed.** A community with published settings gets a preset. One that keeps its settings in Discord or similar is shown with a link to the group and no preset.

To build against a local checkout or a specific presets commit:

```sh
node build.mjs --presets ../meshtastic-us-presets
PRESETS_COMMIT=<sha> npm run build
```

## Search engines

- Each tab has its own title, description and canonical address (`/`, `/radio/`, `/join/`, `/family/`, `/check/`, `/use/`); `/about/` points at `/`. Link previews (`og:url`) and the Share button still always use the front door.
- `build.mjs` writes `robots.txt` (allow all, names the sitemap) and `sitemap.xml` (the six canonical addresses, `lastmod` = the app commit's date, so builds stay reproducible).
- Every page carries schema.org JSON-LD: `WebSite` (site name) and `WebApplication` (free, needs Web Serial). No ratings or reviews. A JSON-LD data block is not a script, so the CSP's `script-src 'self'` does not apply to it.
- IndexNow: the key file `assets/indexnow/<key>.txt` is copied to the site root, and a release deploy POSTs the sitemap's addresses to `api.indexnow.org` (shared with Bing, Yandex, Seznam, Naver and Yep). The daily presets refresh does not ping.

## Tests

`npm test` builds the app (with the preset snapshot in `tests/fixtures/presets`) and a fake Meshtastic node (a mocked `navigator.serial` that speaks the real framed protobuf protocol). It then runs end-to-end scenarios in headless Chrome with the CSP enforced, and checks that the CSP blocks unlisted hosts. Needs Python 3 + Playwright and a Chrome at `/usr/bin/google-chrome`.

## License

GPL-3.0-only, because the bundled `@meshtastic/core` is GPL-3.0-only. `esptool-js` and `@bufbuild/protobuf` are Apache-2.0. Inter and JetBrains Mono are OFL-1.1.

## Meshtastic marks

The footer badge (`assets/m-powered.svg`) is Meshtastic's "M-Powered" community project logo, copied unaltered from [meshtastic/design](https://github.com/meshtastic/design/tree/master/Meshtastic%20Powered%20Logo) (commit 8ad6621) and used under their [trademark policy](https://meshtastic.org/docs/legal/licensing-and-trademark/), which allows it for projects that work with Meshtastic without a trademark grant. It is not covered by this repo's license. Meshtastic&reg; is a registered trademark of Meshtastic LLC. This site is not affiliated with or endorsed by the Meshtastic project.
