// Writes assets/qr-site.svg, the QR code for SITE_URL (src/site/site.js) shown on the main page.
//   node scripts/make-qr.mjs
// Error correction M, a quiet zone of 4 modules, navy on white. Runs offline (the qrcode package draws it locally).
// tests/site-qr.test.js decodes the same code and fails if the committed SVG is out of date.
import { writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';
import { SITE_URL } from '../src/site/site.js';

export const QR_OPTIONS = { errorCorrectionLevel: 'M', margin: 4, color: { dark: '#243b53', light: '#ffffff' } };
export const QR_FILE = fileURLToPath(new URL('../assets/qr-site.svg', import.meta.url));

/** The SVG text for `text` (SITE_URL by default). */
export async function qrSvg(text = SITE_URL) {
  return QRCode.toString(text, { ...QR_OPTIONS, type: 'svg' });
}

/** A PNG of the same code, for the decode test. */
export async function qrPng(text = SITE_URL, scale = 8) {
  return QRCode.toBuffer(text, { ...QR_OPTIONS, type: 'png', scale });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  await mkdir(new URL('../assets/', import.meta.url), { recursive: true });
  await writeFile(QR_FILE, await qrSvg());
  console.log(`wrote ${QR_FILE} for ${SITE_URL}`);
}
