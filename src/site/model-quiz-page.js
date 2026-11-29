// model.html, section 4: the five question cards. Answers are not stored.
import { QUESTIONS, LETTERS, check, score } from './model-quiz.js';

const $ = (id) => document.getElementById(id);
const results = {};

function cardHtml(q, i) {
  const opts = q.options.map((o, k) => `<label class="quiz-opt"><input type="radio" name="${q.id}" value="${k}"><span><strong>${LETTERS[k]}.</strong> ${o}</span></label>`).join('');
  return `<form class="quiz-card" data-q="${q.id}"><fieldset><legend><span class="quiz-n">Q${i + 1}.</span> ${q.text}</legend>${opts}</fieldset>` +
    `<button type="submit" class="btn" disabled>Check answer</button><div class="quiz-result" aria-live="polite"></div></form>`;
}

function mount() {
  $('quiz').innerHTML = QUESTIONS.map(cardHtml).join('');
  $('quizScore').textContent = '';
  $('quizAgain').hidden = true;
  for (const k of Object.keys(results)) delete results[k];
  for (const form of $('quiz').querySelectorAll('.quiz-card')) {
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
      const s = score(results);
      if (s.done) {
        $('quizScore').textContent = s.text;
        $('quizAgain').hidden = false;
      }
    });
  }
}

$('quizAgain').addEventListener('click', () => {
  mount();
  $('quiz').querySelector('input').focus();
});
mount();
