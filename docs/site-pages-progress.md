# Site pages progress (Checkpoint P)

The task: build the site's main page and the pages it links to, in steps P1 to P8. One commit per step
(`site: P<n> <title>`), `npm test` and `npm run check` green before each push. The lab, the Compare page and the Ax
pages are not changed, except for the link fixes in P1. Decisions are also in [open-issues.md](open-issues.md).

## Status

- Last completed step: P3.
- Step in progress: none.
- Next action: P4, the robot loop visual: `src/site/home-scene.js` with createScene, buildScript and dilutionRGB from the lab (no engine, optimizer or storage), mounted in `#sceneCol`; tests 2, 25, 5, 18, 10.7, 11.3 ml, a 2 s hold, then repeat; Play/Pause, Step under reduced motion, the Design/Make/Test/Analyze row and the status line.

## Steps

| Step | Title | State |
| --- | --- | --- |
| P1 | Move and wire | done |
| P2 | Main page | done |
| P3 | QR code | done |
| P4 | Robot loop visual | next |
| P5 | Problems and Design pages | |
| P6 | Model page | |
| P7 | Acquisition page | |
| P8 | Quality loop and docs | |

## How to continue in a fresh session

- Node is at `$LOCALAPPDATA/Programs/node-v26.13.1-win-x64` (add it to PATH); `gh` at `$LOCALAPPDATA/Programs/gh/bin/gh.exe`.
- After each step: `npm test`, then `npm run check` (add `-- --no-shots` to skip screenshots), then commit and `git push origin main`.
- Shared data: `src/site/site.js` (SITE_URL, STEPS, NAV, SITE_PAGES, PROBLEMS). New page styles: `css/pages.css`.
- The header test in `tests/site.test.js` expects every page in `SITE_PAGES` that exists to have the same header nav: the `NAV` entries whose page exists. When a new page is added, add its nav link to every site page.

## Decisions

1. **The step order differs from the lab's control groups** (left for you to decide; the lab is unchanged). See open-issues.md.
2. **P1 adds a placeholder `index.html`**, because moving the old one leaves every "Home" link broken until P2.
3. **The header is static HTML in each page**, checked by a test, so the nav works without JavaScript.
4. **`app.html` keeps the old header and look**; only its file name changed.
5. **Step cards link only to pages that exist.** P2 comes before the pages it links to (P5 to P7). Until a page exists its card shows the title and "Page coming soon" with no link, as the nav does; each later step turns its card into a link. `tests/site.test.js` checks this, and `npm run check` clicks the corner of every linked card.
6. **"BO in a lab" holds two marked placeholders in P2**, filled by P3 (QR code) and P4 (robot scene).
7. **The card links use the stretched-link pattern**: the title is the only link text; its `::after` covers the card, so the whole card is one target, and the card shows the focus ring.
8. **The visible URL under the QR code is written by `src/site/home.js` from SITE_URL**, so the URL appears only in `src/site/site.js`. Without JavaScript the link reads "Optimization Live". The link is relative (`./`), following the relative-URLs rule.
9. **The decode test renders the PNG with the same qrcode options** (`qrPng` in `scripts/make-qr.mjs`) and decodes it with jsQR (PNG read by pngjs, a third devDependency). The freshness test regenerates the SVG and compares it byte for byte with `assets/qr-site.svg`.
10. **CI now runs `npm ci` before `npm test`**, because the QR tests import the new devDependencies.
