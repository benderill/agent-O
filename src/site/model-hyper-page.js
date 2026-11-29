// model.html, section 3: the kernel plot (live ℓ), prior samples, the three length scale panels (the sandbox's tests,
// or the example tests), the two noise panels, and the controls that set the sandbox's ℓ.
import { onChange, state, render, setLengthscale } from './model-page.js';
import { kernelPlotSvg, priorSamplesSvg, fitPanelSvg } from './model-figure.js';
import { lengthTests, lengthPanels, relText, noisyExample, NOISE_EXAMPLE_SD } from './model-hyper.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

$('samplesFig').innerHTML = priorSamplesSvg();
const noisy = noisyExample();
$('noisePlots').innerHTML = [
  [0, 'Noise ignored. The curve is forced through every noisy reading.'],
  [NOISE_EXAMPLE_SD, `Noise told to the model (sd ${NOISE_EXAMPLE_SD} ΔE). Smoother, and the band no longer pinches to zero.`],
].map(([sd, caption]) => `<figure class="hyper-fig">${fitPanelSvg({ tests: noisy, lengthscale: 0.25, noiseSd: sd, label: caption })}<figcaption>${esc(caption)}</figcaption></figure>`).join('');

let best = null;
function draw(s, c) {
  $('kernelFig').innerHTML = kernelPlotSvg(s.lengthscale);
  const { tests, example } = lengthTests(c.tests);
  $('lengthNote').textContent = example ? 'With fewer than three tests in the sandbox, these panels use example tests at 0.4, 2.3, 6.8, 17.5 and 12 ml.' : `These panels use your ${tests.length} tests from the sandbox.`;
  const panels = lengthPanels(tests, { noiseSd: s.noiseSd, kernel: s.kernel });
  best = panels[1].lengthscale;
  $('lengthPlots').innerHTML = panels.map((p) => {
    const caption = `ℓ = ${p.lengthscale}, ${p.title}: ${relText(p.rel)}. ${p.id === 'chosen' ? 'The marginal likelihood picks this one.' : `It ${p.text}.`}`;
    return `<figure class="hyper-fig" data-panel="${p.id}">${fitPanelSvg({ tests, lengthscale: p.lengthscale, noiseSd: s.noiseSd, kernel: s.kernel, label: caption })}<figcaption>${esc(caption)}</figcaption></figure>`;
  }).join('');
  $('lengthscale2').value = String(s.lengthscale);
  $('lengthscale2Val').textContent = Number(s.lengthscale).toFixed(2);
}

onChange(draw);
$('lengthscale2').addEventListener('input', (e) => setLengthscale(Number(e.target.value), ''));
$('letDataChoose').addEventListener('click', () => setLengthscale(best, `The data chose ℓ = ${best}. The sandbox now uses it.`));
render();
