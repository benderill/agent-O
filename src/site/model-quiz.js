// model.html, section 4 "Check yourself": the five questions (data) and the scoring (pure, no DOM).
// Wording from the brief's Appendix B. correct is the index of the right option (A = 0).

export const QUESTIONS = [
  {
    id: 'q1',
    text: 'You have tests at 0.4, 2.3, 6.8 and 17.5 ml, and you add one at 12 ml. Where does the band shrink most?',
    options: ['Near 12 ml, and a little in the gaps next to it', 'Near 0.4 ml, the first test', 'Everywhere by the same amount'],
    correct: 0,
    why: 'A new test is very similar to points close to it and not to points far away, so the doubt falls near 12 ml and barely changes at 0.4 ml. How far the reach goes is set by the length scale.',
    review: { id: 'hSandbox', label: '1 More tests, less uncertainty' },
  },
  {
    id: 'q2',
    text: 'Two models see the same noisy reading at 6.8 ml. One is told the noise (sd 4 ΔE) and one is not. Which has the narrower band right at 6.8 ml?',
    options: ['The one told about the noise', 'The one not told about the noise', 'Both the same, since they see the same reading'],
    correct: 1,
    why: 'Not told, the model trusts every reading, so the curve is forced through it and the band pinches to almost zero. Told sd 4, it knows the reading could be off, so the band stays wider and the curve does not bend to hit it.',
    review: { id: 'hNoise', label: 'Noise increases uncertainty' },
  },
  {
    id: 'q3',
    text: 'The weights w = K⁻¹k* come out negative for one test. What does that mean?',
    options: ['That test measured a negative ΔE', 'The model made an error and should be refit', 'That test mostly repeats a test closer to x*, so the model subtracts a little of it'],
    correct: 2,
    why: 'Two tests close together carry nearly the same information. The closer one takes most of the weight, and the other gets a small negative weight so the same information is not counted twice.',
    review: { id: 'hMechanics', label: '2 The mechanics of a Gaussian process' },
  },
  {
    id: 'q4',
    text: 'You add a fifth test. What happens to the covariance matrix K?',
    options: ['It gains one new row and column, and the old entries stay, because K depends only on where the tests are', 'Every entry is recomputed from the new average ΔE', 'Only the new test\'s row changes, and all the old weights stay the same'],
    correct: 0,
    why: 'K uses the test positions, not the measured values, so the old entries do not change. The factorization and every weight are still recomputed, because the new row and column change the solution of K w = k*.',
    review: { id: 'hMechanics', label: '2 The mechanics of a Gaussian process' },
  },
  {
    id: 'q5',
    text: 'The length scale is very short. What does the model do between tests?',
    options: ['It draws a smooth curve through all the tests', 'It matches each test exactly but falls back toward the average, and the band balloons', 'It matches the true curve exactly'],
    correct: 1,
    why: 'A very short length scale lets each test influence only its immediate neighbourhood. The model reproduces the tests, and it knows almost nothing in between, so the band is wide there. The marginal likelihood scores this setting poorly.',
    review: { id: 'hLength', label: 'Length scale defines how much each measurement impacts the overall model' },
  },
];

export const LETTERS = ['A', 'B', 'C'];

/** The result of checking question q with option index `chosen`: { right, html } (the live region's content). */
export function check(q, chosen) {
  const right = chosen === q.correct;
  const html = `<strong>${right ? 'Right.' : 'Not quite.'}</strong> ${q.why}` + (right ? '' : ` <a href="#${q.review.id}">Review: ${q.review.label}</a>`);
  return { right, html };
}

/** The score of the checked answers ({ q1: true, ... }): { checked, right, done, text }. */
export function score(results) {
  const vals = QUESTIONS.map((q) => results[q.id]).filter((v) => v !== undefined);
  const right = vals.filter(Boolean).length;
  const done = vals.length === QUESTIONS.length;
  return { checked: vals.length, right, done, text: done ? `You got ${right} of ${QUESTIONS.length}.` : '' };
}
