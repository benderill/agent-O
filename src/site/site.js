// Site-wide data for the main page and the pages it links to (docs/site-pages-progress.md).
// SITE_URL is written here only: the QR code (scripts/make-qr.mjs) and its tests read it from this module.

export const SITE_URL = 'https://benderill.github.io/agent-O/';

/** The five steps of the path, in this order, with the page each one opens (relative to the site root).
 *  ready: the page exists (tests/site.test.js keeps this true to the files); a step that is not ready is shown without a link. */
export const STEPS = [
  { n: 1, id: 'define', title: 'Define', href: 'problems.html?step=define', ready: true },
  { n: 2, id: 'initialize', title: 'Initialize', href: 'initialize.html', ready: true },
  { n: 3, id: 'model', title: 'Choose your model', href: 'model.html', ready: true },
  { n: 4, id: 'acquisition', title: 'Choose your acquisition function', href: 'acquisition.html', ready: true },
  { n: 5, id: 'design', title: 'Design', href: 'design.html', ready: true },
];

/** Steps 6 to 8 of the loop: text only, no pages. */
export const LOOP_STEPS = [
  { n: 6, title: 'Make' },
  { n: 7, title: 'Test' },
  { n: 8, title: 'Analyze' },
];

/** The header nav of the site pages, in this order. A page lists only the entries whose page exists (tests/site.test.js). */
export const NAV = [
  { label: 'Problems', href: 'problems.html' },
  { label: 'Model', href: 'model.html' },
  { label: 'Acquisition', href: 'acquisition.html' },
  { label: 'Lab', href: 'lab/dilution.html' },
  { label: 'Take it to Ax', href: 'ax/dilution.html' },
];

/** The site pages that use the shared header and footer (root-level, new in Checkpoint P). */
export const SITE_PAGES = ['index.html', 'problems.html', 'initialize.html', 'design.html', 'model.html', 'acquisition.html'];

/** The problems shown on the Problems and Design pages (src/site/problem-list.js). */
export const PROBLEMS = [
  { id: 'dilution', title: '1D dilution problem', status: 'built', inputs: 1, blurb: '1 ml of blue dye. How much water gives the target shade?', description: 'Match a target shade by adding water to 1 ml of dye.', lab: 'lab/dilution.html' },
  { id: 'mixing', title: 'Mixing materials', status: 'planned', inputs: 2, blurb: 'Mix two dyes to match a target color. Two pipettes, one heatmap.', description: 'Match a target color by mixing two dyes.' },
  { id: 'tenD', title: '10D optimization', status: 'planned', inputs: 10, blurb: 'Ten inputs. Where the curse of dimensionality starts to bite.', description: 'Ten inputs at once: where the curse of dimensionality starts to bite.' },
];
