# Site pages progress (Checkpoint P)

The task: build the site's main page and the pages it links to, in steps P1 to P8. One commit per step
(`site: P<n> <title>`), `npm test` and `npm run check` green before each push. The lab, the Compare page and the Ax
pages are not changed, except for the link fixes in P1. Decisions are also in [open-issues.md](open-issues.md).

## Status

- Last completed step: P4.
- Step in progress: none.
- Next action: P5, `src/site/problem-list.js` (one list component, data from PROBLEMS in site.js), `problems.html` (step band from ?step=, list of buttons with aria-current, 16:10 visual placeholder, ?problem= in the URL, arrow keys) and `design.html` (built problems as links, planned ones aria-disabled, the visual follows hover/focus, "All problems" link). Both end with "Next: <next step>" and "Back to the main page". Add Problems to the nav of every site page, and turn step cards 1, 2 and 5 on the main page into links.

## Steps

| Step | Title | State |
| --- | --- | --- |
| P1 | Move and wire | done |
| P2 | Main page | done |
| P3 | QR code | done |
| P4 | Robot loop visual | done |
| P5 | Problems and Design pages | next |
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
11. **Robot loop speed: 3x as asked.** A test with one water trip (2 or 5 ml) takes about 5 s including the 0.8 s Design and Analyze waits; the 25 ml test needs five pipette trips and takes about 10 s; the six tests average about 7 s.
12. **The loop controller has its own clock for the waits** (Design 0.8 s, Analyze 0.8 s, hold 2 s), separate from the scene's robot clock, so Pause, Step and a hidden tab stop both. Analyze starts when the robot heads home after the camera.
13. **Step is always shown and is enabled while paused**, also without reduced motion. Under reduced motion the loop starts paused on the finished rack; Step first empties the rack, then runs the next wait or one robot action.
14. **The import check allows what buildScript brings along**: its constants import the lab's shared config, which reads the GP's jitter, so gp.js and two core helpers load too (about 5 KB). The test forbids the engine, optimizer, runs, supplies, campaign and lab UI modules and any storage use, and caps the lab code at 40 KB (about 30 KB today).
15. **The scene is aria-hidden**; the section heading, the Pause/Play and Step buttons are the accessible parts. The stage row is aria-hidden and the status line has aria-live="off".
