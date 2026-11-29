// acquisition.html: mounts the live figure (src/site/acq-figure.js).
import { mountFigure, LOG_AXIS_NOTE } from './acq-figure.js';

document.getElementById('axisNote').textContent = LOG_AXIS_NOTE;

window.__acq = mountFigure(document.getElementById('figure'));
