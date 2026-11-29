// "The four strategies" on initialize.html: the card data and their HTML (pure, no DOM).
import { designs } from './init-designs.js';
import { strategyPlotSvg } from './init-figure.js';

const WORDS = { 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six' };
export const nWord = (n) => WORDS[n] || String(n);

/** The four strategies, in order. desc and slices may depend on N. */
export const STRATEGIES = [
  { id: 'fixed', name: 'Fixed', tags: [['BUILT', 'built']], desc: () => 'The same four tests every time.',
    pro: 'Repeatable, so methods can be compared fairly. Works very well if the tests bracket the best spot.',
    con: 'Only as good as where you put it. The same blind spots every time.' },
  { id: 'random', name: 'Random', tags: [['TO ADD', 'to-add']], desc: () => 'Each test is a random spot on the axis.',
    pro: 'Simplest. Needs no knowledge of the problem.',
    con: 'Tests can pile up and leave a large gap. The least reliable with few tests.' },
  { id: 'lhs', name: 'Latin hypercube', tags: [['BUILT', 'built']], slices: true, desc: (n) => `${n} equal slices of the axis (dashed lines), one random test in each.`,
    pro: 'Random, but spread out: every slice gets a test, so big gaps are rare.' },
  { id: 'sobol', name: 'Sobol', tags: [['BEST FOR MANY INPUTS', 'many'], ['PLANNED', 'planned']], slices: true, desc: () => 'Evenly spaced tests from a fixed pattern. Nothing is picked at random inside the slices.',
    pro: 'Very even coverage across all the inputs at once, and more first tests can be added later without moving the earlier ones. The best choice when there are many inputs.' },
];

/** The four cards for N tests, Random and Latin hypercube drawn with `seed`, and the student's picks overlaid. */
export function cardsHtml(n, seed, student = []) {
  const tests = designs(n, seed);
  return STRATEGIES.map((s) => {
    const fixedDesc = s.id === 'fixed' ? `The same ${nWord(n)} tests every time.` : s.desc(n);
    const tags = s.tags.map(([t, cls]) => `<span class="s-tag ${cls}">${t}</span>`).join('');
    return `<article class="strategy-card" data-strategy="${s.id}" aria-labelledby="h-${s.id}">
      <div class="s-head"><h3 id="h-${s.id}">${s.name}</h3>${tags}</div>
      <p class="s-desc">${fixedDesc}</p>
      <div class="init-fig">${strategyPlotSvg({ waters: tests[s.id], slices: s.slices ? n : 0, student, name: s.name })}</div>
      <p class="s-text"><strong>Advantage:</strong> ${s.pro}</p>
      ${s.con ? `<p class="s-text"><strong>Disadvantage:</strong> ${s.con}</p>` : ''}
    </article>`;
  }).join('');
}
