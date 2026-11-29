# Site pages progress (Checkpoint P)

The task: build the site's main page and the pages it links to, in steps P1 to P8. One commit per step
(`site: P<n> <title>`), `npm test` and `npm run check` green before each push. The lab, the Compare page and the Ax
pages are not changed, except for the link fixes in P1. Decisions are also in [open-issues.md](open-issues.md).

## Status

- Last completed step: P1.
- Step in progress: none.
- Next action: P2, build the main page (`index.html`) from the mockup's "Page: Bayesian optimization" board: the hero with the Wikipedia quote, "How to use BO" (steps 1 to 5 as whole-card links, steps 6 to 8 on a sage band), "BO in a lab" (two columns, filled in P3 and P4), and the "Compare them yourself" band.

## Steps

| Step | Title | State |
| --- | --- | --- |
| P1 | Move and wire | done |
| P2 | Main page | next |
| P3 | QR code | |
| P4 | Robot loop visual | |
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
