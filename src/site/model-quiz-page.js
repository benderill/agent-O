// model.html, section 4: the five questions as a carousel, one at a time, then a score slide.
// Only the visible slide is in the page's focus order (the others are hidden). Answers are not stored.
import { QUESTIONS, LETTERS, check, score } from './model-quiz.js';

const $ = (id) => document.getElementById(id);
const N = QUESTIONS.length;
const results = {}; // q.id -> true / false once checked
let current = 0; // 0..N-1 the questions, N the score slide

function questionHtml(q, i) {
  const opts = q.options.map((o, k) => `<label class="quiz-opt"><input type="radio" name="${q.id}" value="${k}"><span><strong>${LETTERS[k]}.</strong> ${o}</span></label>`).join('');
  return `<form class="quiz-card quiz-slide" data-i="${i}" data-q="${q.id}" hidden>` +
    `<p class="quiz-q" id="qt-${q.id}" tabindex="-1"><span class="quiz-n">Q${i + 1}.</span> ${q.text}</p>` +
    `<fieldset aria-labelledby="qt-${q.id}">${opts}</fieldset>` +
    `<button type="submit" class="btn" disabled>Check answer</button><div class="quiz-result" aria-live="polite"></div></form>`;
}

function summaryHtml() {
  return `<div class="quiz-card quiz-slide quiz-summary" data-i="${N}" hidden>` +
    `<p class="quiz-big" id="quizScore" tabindex="-1"></p><ol class="quiz-dots quiz-final" id="quizFinal" aria-label="Your answers"></ol>` +
    `<button type="button" class="btn primary" id="quizAgain">Try again</button></div>`;
}

/** The progress dots: the current one filled, answered ones with a check (and their state in words). */
function drawDots() {
  $('quizDots').innerHTML = QUESTIONS.map((q, i) => {
    const answered = results[q.id] !== undefined;
    const cls = `${i === current ? ' current' : ''}${answered ? ' answered' : ''}`;
    const words = `Question ${i + 1}: ${answered ? 'answered' : 'not answered'}${i === current ? ', showing' : ''}`;
    return `<li class="quiz-dot${cls}"><span aria-hidden="true">${answered ? '✓' : ''}</span><span class="visually-hidden">${words}</span></li>`;
  }).join('');
}

function drawSummary() {
  const s = score(results);
  $('quizScore').textContent = s.done ? s.text : `Answer all ${N} questions to see your score (${s.checked} of ${N} so far).`;
  $('quizFinal').innerHTML = QUESTIONS.map((q, i) => {
    const r = results[q.id];
    const mark = r === undefined ? '–' : r ? '✓' : '✗';
    const words = `Question ${i + 1}: ${r === undefined ? 'not answered' : r ? 'right' : 'wrong'}`;
    return `<li class="quiz-dot ${r === undefined ? '' : r ? 'right' : 'wrong'}"><span aria-hidden="true">${mark}</span><span class="visually-hidden">${words}</span></li>`;
  }).join('');
}

/** Shows slide i (dir: 1 forward, -1 back, 0 none), moves focus to its text and announces it. */
function show(i, dir = 0, { focus = true } = {}) {
  current = i;
  for (const slide of $('quiz').querySelectorAll('.quiz-slide')) {
    const on = Number(slide.dataset.i) === i;
    slide.hidden = !on;
    slide.classList.remove('enter-next', 'enter-back');
    if (on && dir) {
      void slide.offsetWidth; // restart the animation
      slide.classList.add(dir > 0 ? 'enter-next' : 'enter-back');
    }
  }
  const onSummary = i === N;
  if (onSummary) drawSummary();
  $('quizPos').textContent = onSummary ? 'Your score' : `Question ${i + 1} of ${N}`;
  $('quizBack').disabled = i === 0;
  $('quizNext').disabled = onSummary;
  drawDots();
  if (focus) {
    (onSummary ? $('quizScore') : $('quiz').querySelector(`.quiz-slide[data-i="${i}"] .quiz-q`)).focus();
    $('modelStatus').textContent = onSummary ? `Your score. ${$('quizScore').textContent}` : `Question ${i + 1} of ${N}`;
  }
}

function mount() {
  for (const k of Object.keys(results)) delete results[k];
  $('quiz').innerHTML = QUESTIONS.map(questionHtml).join('') + summaryHtml();
  for (const form of $('quiz').querySelectorAll('form.quiz-card')) {
    const q = QUESTIONS.find((x) => x.id === form.dataset.q);
    const button = form.querySelector('button');
    form.addEventListener('change', () => (button.disabled = !form.querySelector('input:checked')));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const chosen = form.querySelector('input:checked');
      if (!chosen) return;
      const r = check(q, Number(chosen.value));
      results[q.id] = r.right;
      form.querySelector('.quiz-result').innerHTML = r.html;
      form.dataset.result = r.right ? 'right' : 'wrong';
      drawDots();
    });
  }
  $('quizAgain').addEventListener('click', () => {
    mount();
    show(0, -1, { focus: false });
    $('quiz').querySelector('.quiz-slide[data-i="0"] input').focus();
    $('modelStatus').textContent = `Answers cleared. Question 1 of ${N}`;
  });
}

$('quizBack').addEventListener('click', () => current > 0 && show(current - 1, -1));
$('quizNext').addEventListener('click', () => current < N && show(current + 1, 1));
mount();
show(0, 0, { focus: false });
