# Security policy

MeshNewb is a static site that runs entirely in your browser. It talks to your radio over Web Serial and fetches only from this site and the two hosts listed in the README's Content-Security-Policy section. There is no server, account, cookie or analytics to attack, but the code it serves and the firmware it flashes still matter.

## Supported versions

Only the version live at https://meshnewb.com is supported. Fixes ship as a new tagged release.

## Reporting a vulnerability

Please report privately through GitHub: **Security → Report a vulnerability** on this repository (private vulnerability reporting). Do not open a public issue for a security problem.

Useful things to include:

- What an attacker could do, and what they need (a malicious page, a tampered preset, a compromised dependency, physical access to the radio, and so on).
- Steps or a proof of concept, and the browser, OS and radio model you used.
- The release you tested, from the site footer or `https://meshnewb.com/build.json`.

You should get a reply within a week. Once a fix is released, the advisory will be published with credit, unless you ask not to be named.

## In scope

- The site's own code in `src/`, the build (`build.mjs`) and the deploy workflow.
- Ways around the Content-Security-Policy, or anything that makes the site send data somewhere other than the hosts it lists.
- Problems with the build attestations or `build.json` that would let a tampered build pass verification.

## Out of scope

- Bugs in Meshtastic firmware, its protocol or `api.meshtastic.org`: report those to the [Meshtastic project](https://github.com/meshtastic).
- Problems in the presets data itself: report those in [meshtastic-us-presets](https://github.com/davidmarcantonio/meshtastic-us-presets).
