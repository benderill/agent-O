// Bench controls: a gauge per liquid plus free vials (number, bar and a word, never color alone), then the buttons
// Add <liquid>, Empty vials, Start run, Pause/Resume and Cancel run, and the banner when the run waits for supplies.
// Generic over the experiment's liquids.
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const ACTIVE = ['running', 'paused', 'waiting'];

/**
 * options.onStep: when given, a Step button appears next to Resume while paused and calls it (one robot action).
 * options.speed: { options: [{ value, label }], value, onChange(value) } adds a Speed select.
 * options.onStart / options.onCancel: what Start run and Cancel run do (the run line asks before cancelling).
 */
export function mountBenchControls(lab, el, { onStep, speed, onStart, onCancel } = {}) {
  const { gauges, buttons, banner } = el;
  const kinds = lab.supplies.kinds;
  const testVials = lab.config.testVials;

  gauges.innerHTML = [...kinds.map((k) => ({ id: k, label: cap(k) })), { id: 'vials', label: 'Free vials' }]
    .map((g) => `<div class="gauge" data-g="${g.id}" data-status="ok"><div class="top"><span>${g.label}</span><b></b></div><div class="bar" aria-hidden="true"><div class="fill"></div></div><div class="state"></div></div>`)
    .join('');
  buttons.innerHTML = kinds.map((k) => `<button type="button" class="btn" data-add="${k}">Add ${k}</button>`).join('') +
    '<button type="button" class="btn" data-act="empty">Empty vials</button>' +
    '<button type="button" class="btn primary" data-act="start">Start run</button>' +
    '<button type="button" class="btn" data-act="pause" aria-pressed="false">Pause</button>' +
    '<button type="button" class="btn danger" data-act="cancel" aria-controls="runLine">Cancel run</button>' +
    (onStep ? '<button type="button" class="btn" data-act="step" hidden>Step</button>' : '') +
    '';
  const speedHost = el.speedBox || buttons;
  if (speed) speedHost.insertAdjacentHTML('beforeend', `<span class="field speed"><label for="speedSel">Speed</label><select id="speedSel">${speed.options.map((o) => `<option value="${o.value}"${o.value === speed.value ? ' selected' : ''}>${o.label}</option>`).join('')}</select></span>`);
  if (speed) speedHost.querySelector('#speedSel').addEventListener('change', (e) => speed.onChange(e.target.value));

  function setGauge(id, text, fraction, status, word) {
    const g = gauges.querySelector(`[data-g="${id}"]`);
    g.dataset.status = status;
    g.querySelector('b').textContent = text;
    g.querySelector('.fill').style.width = `${Math.max(0, Math.min(1, fraction)) * 100}%`;
    g.querySelector('.state').textContent = word;
  }

  function render() {
    const pend = lab.pending;
    const wait = lab.wait; // the engine's current wait for supplies, if any
    const short = wait ? wait.short : [];
    for (const k of kinds) {
      const level = lab.supplies.level(k);
      const need = pend ? pend.needs[k] || 0 : 0;
      let status = lab.supplies.status(k, need);
      if (short.includes(k)) status = 'empty';
      const forWhat = wait && wait.proposal.kind === 'start' ? 'the starting tests' : 'the next test';
      const word = status === 'empty' ? (short.includes(k) || need > 0 ? `Too little for ${forWhat}` : 'Empty') : status === 'low' ? 'Low' : '';
      setGauge(k, `${level.toFixed(1)} of ${lab.supplies.capacity[k]} ml`, lab.supplies.fraction(k), status, word);
    }
    const free = lab.freeVials();
    const vStatus = free === 0 ? 'empty' : free / testVials <= lab.config.lowFraction ? 'low' : 'ok';
    setGauge('vials', `${free} of ${testVials}`, free / testVials, vStatus, free === 0 ? 'None free: press Empty vials' : vStatus === 'low' ? 'Low' : '');
    for (const b of buttons.querySelectorAll('[data-add]')) {
      const alert = short.includes(b.dataset.add);
      b.classList.toggle('alert', alert);
      b.setAttribute('aria-describedby', alert ? banner.id : '');
    }
    const st = lab.state;
    const p = buttons.querySelector('[data-act="pause"]');
    p.textContent = st === 'paused' ? 'Resume' : 'Pause';
    p.setAttribute('aria-pressed', String(st === 'paused'));
    const active = ACTIVE.includes(st);
    p.disabled = !active;
    buttons.querySelector('[data-act="start"]').disabled = active;
    buttons.querySelector('[data-act="cancel"]').disabled = !active;
    const stepBtn = buttons.querySelector('[data-act="step"]');
    if (stepBtn) stepBtn.hidden = st !== 'paused';
    banner.textContent = wait ? wait.message : '';
    banner.hidden = !wait;
  }

  for (const ev of ['short', 'supplied', 'aspirate', 'dispense', 'added', 'emptied', 'tell', 'started', 'cancelled', 'done', 'paused', 'resumed']) lab.on(ev, render);

  buttons.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.add) lab.addSupply(b.dataset.add); else if (b.dataset.act === 'empty') lab.emptyVials();
    else if (b.dataset.act === 'pause') {
      if (lab.state === 'running' || lab.state === 'waiting') lab.pause();
      else if (lab.state === 'paused') lab.resume();
    } else if (b.dataset.act === 'step' && onStep) onStep();
    else if (b.dataset.act === 'start' && onStart) onStart();
    else if (b.dataset.act === 'cancel' && onCancel) onCancel();
  });

  render();
  return { render };
}
