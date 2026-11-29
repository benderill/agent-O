// The main page (index.html). Shows SITE_URL under the QR code; the URL is written only in src/site/site.js.
import { SITE_URL } from './site.js';

const link = document.getElementById('siteUrl');
if (link) link.textContent = SITE_URL;
