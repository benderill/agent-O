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
  { id: 'mixing', title: 'Mixing materials', status: 'notebook', inputs: 1, blurb: 'Mix blue and yellow to match a target green. Two objectives: the color now and after aging.', description: 'Match a target color with two dyes that fade at different speeds, with two objectives: the color now and the color after aging.',
    notebook: {
    "file": "color_mixing_fading.ipynb",
    "heading": "Run it in Colab: two dyes that fade",
    "paragraphs": [
      "Mix two dye stocks, blue and yellow, in a 4 ml vial. The one input is the share of blue. The goal is to match a target green. The catch is that yellow fades faster than blue, so the mix that matches today drifts after 48 hours under a lamp.",
      "That gives two objectives: the color distance now, and the color distance after aging. No recipe wins on both, so the answer is a set of trade-offs, called the Pareto set. The notebook finds it with Bayesian optimization and shows it against the true curves."
    ],
    "figures": [
      {
        "src": "assets/notebooks/mixing-fading.png",
        "alt": "Left: a line chart of how much yellow dye is left over 168 hours under a lamp, falling more slowly when more blue is present. Right: two green swatches, a fresh mix and the same mix after 48 hours, which is paler and bluer.",
        "caption": "Yellow fades faster than blue, and blue shields it a little."
      },
      {
        "src": "assets/notebooks/mixing-landscape.png",
        "alt": "Line chart of color distance against the share of blue. The distance now is lowest, at zero, at 0.40 blue. The distance after aging is lowest, at about 7, near 0.27 blue. The band between the two is shaded.",
        "caption": "The two objectives pull in different directions. Every blue share between 0.27 and 0.40 is a good compromise."
      },
      {
        "src": "assets/notebooks/mixing-pareto.png",
        "alt": "Scatter plot of the color distance now against the color distance after aging for 14 experiments. The best trade-offs are orange stars near the lower left, and the target recipe is a green cross.",
        "caption": "Each dot is one experiment. The stars are the trade-offs that nothing beats on both objectives."
      },
      {
        "src": "assets/notebooks/mixing-swatches.png",
        "alt": "Two rows of green swatches. The top row shows nine recipes when fresh, the bottom row the same recipes after aging, with the target color at the left.",
        "caption": "Fresh colors (top) and aged colors (bottom) of the best recipes."
      }
    ],
    "note": "The fading model is invented for teaching: the rates, the 48 hours and the dye strength are not from real dyes. The notebook also runs with three dyes, and with four dyes plus water (four inputs)."
  } },
  { id: 'tenD', title: '10D optimization', status: 'notebook', inputs: 10, blurb: 'Mix up to ten dyes to match a target color. A template for many inputs and several objectives.', description: 'A general notebook template for problems with many inputs and several objectives.',
    notebook: {
    "file": "color_mixing_template.ipynb",
    "heading": "Run it in Colab: a template for many inputs",
    "paragraphs": [
      "One notebook structure covers 1 to 10 inputs. You mix up to 10 dyes to match a target color while optimizing several objectives at once: the color distance, the dye cost and the amount of dye used. It is meant as a general template for higher-dimensional problems.",
      "Every setting is in one control panel: bounds, number of experiments, batch size, the model, the acquisition function and its parameters, noise, data standardization and the multi-objective weights. Presets run the website's dilution problem, 3 dyes, 4 dyes and 10 dyes. A map at the top shows what each block does."
    ],
    "figures": [
      {
        "src": "assets/notebooks/template-map.png",
        "alt": "A block diagram of the notebook. A control panel sits on top. Below it, in a row: problem, search space, standardization, surrogate model and multi-objective tools. Under that, in a row: acquisition, batch, experiment loop and results. A dashed arrow returns from the experiment loop to the surrogate model.",
        "caption": "The map at the top of the notebook."
      },
      {
        "src": "assets/notebooks/template-pareto.png",
        "alt": "Three scatter plots of the experiments of the ten-dye problem, one for each pair of objectives: color distance, dye cost and dye used. The best trade-offs are orange stars in the lower left of each plot.",
        "caption": "The ten-dye problem has three objectives, so the Pareto set is shown for each pair."
      },
      {
        "src": "assets/notebooks/template-compare.png",
        "alt": "Two charts for the ten-dye problem. The first shows the mean hypervolume of EI, PI, UCB and random search as experiments are done. The second is a box plot of the final hypervolumes. The three acquisition functions end near 1.0 and random search stays near 0.2.",
        "caption": "The notebook compares settings from several starts. This is one simulated problem and three starts: a first look, not a general result."
      }
    ],
    "note": "The color model, the prices and the objectives are made up for teaching."
  } },
];
