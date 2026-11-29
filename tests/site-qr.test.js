// P3: the QR code on the main page opens SITE_URL, and the committed SVG matches what make-qr.mjs makes today.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import jsQR from 'jsqr';
import QRCode from 'qrcode';
import { SITE_URL } from '../src/site/site.js';
import { qrSvg, qrPng, QR_FILE, QR_OPTIONS } from '../scripts/make-qr.mjs';

test('the QR code decodes to SITE_URL', async () => {
  const png = PNG.sync.read(await qrPng());
  const code = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
  assert.ok(code, 'decoded');
  assert.equal(code.data, SITE_URL);
});

test('error correction M, 4-module quiet zone, navy on white', async () => {
  assert.equal(QRCode.create(SITE_URL, QR_OPTIONS).errorCorrectionLevel.bit, 0); // M
  const svg = readFileSync(QR_FILE, 'utf8');
  const size = QRCode.create(SITE_URL, QR_OPTIONS).modules.size;
  assert.ok(svg.includes(`viewBox="0 0 ${size + 8} ${size + 8}"`), 'quiet zone of 4 modules on each side');
  assert.ok(svg.includes('fill="#ffffff"') && svg.includes('stroke="#243b53"'), 'navy on white');
  assert.ok(!/https?:\/\/(?!www\.w3\.org)/.test(svg.replace(/<path[^>]*>/g, '')), 'no external references');
});

test('assets/qr-site.svg is up to date with SITE_URL (run node scripts/make-qr.mjs if not)', async () => {
  assert.equal(readFileSync(QR_FILE, 'utf8'), await qrSvg());
});

test('the main page shows the QR code with its caption, alt text and the URL as a link', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('<img class="qr" src="assets/qr-site.svg" alt="QR code that opens Optimization Live"'));
  assert.ok(html.includes('Scan to open the site on your phone'));
  assert.ok(html.includes('<a href="./" id="siteUrl">'), 'the URL link, relative (home.js writes SITE_URL as its text)');
  assert.ok(readFileSync(new URL('../src/site/home.js', import.meta.url), 'utf8').includes('textContent = SITE_URL'));
});
