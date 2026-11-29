// acquisition.html: mounts the live figure (src/site/acq-figure.js).
import { mountFigure } from './acq-figure.js';

window.__acq = mountFigure(document.getElementById('figure'));
