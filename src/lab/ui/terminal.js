// The terminal: a read-only log of engine events in the formats of src/lab/log.js. Newest line at the bottom; it
// follows new lines unless the visitor has scrolled up. Cleared only when a new run starts. Generic.
import { attachLog } from '../log.js';

const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

export function mountTerminal(lab, pre) {
  const placeholder = 'The log starts when you start a run.';
  pre.textContent = placeholder;
  let empty = true;
  lab.on('started', () => {
    pre.textContent = '';
    empty = false;
  });
  attachLog(lab, ({ tag, line }) => {
    if (empty) {
      pre.textContent = '';
      empty = false;
    }
    const follow = pre.scrollTop + pre.clientHeight >= pre.scrollHeight - 4;
    const rest = line.slice(tag.length + 2);
    // One block per line, so a phone can wrap each line with a hanging indent under its tag.
    pre.insertAdjacentHTML('beforeend', `<span class="ln"><span class="t-${tag}">[${tag}]</span>${esc(rest)}</span>`);
    if (follow) pre.scrollTop = pre.scrollHeight;
  });
  /** The log as plain text, one line per entry. */
  return { text: () => (empty ? '' : pre.textContent) };
}
