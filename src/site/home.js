// The main page (index.html). Shows SITE_URL under the QR code (the URL is written only in src/site/site.js) and
// mounts the robot loop in "BO in a lab".
import { SITE_URL } from './site.js';
import { mountHomeScene } from './home-scene.js';

const link = document.getElementById('siteUrl');
if (link) link.textContent = SITE_URL;

const col = document.getElementById('sceneCol');
if (col) window.__homeLoop = mountHomeScene(col);
