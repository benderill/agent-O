// The dilution lab's robot scene: an SVG view of the rig, ported from docs/reference/robot-scene.html.
// It draws from state and plays robot scripts; it holds no optimization or supply logic. Physical colors (not the
// page tokens), as in the prototype.
//
// createScene(svg, { reducedMotion, capacity, pipetteMax, testVials, targetWater }) returns
//   { play(script), pause(), resume(), step(), setSupplies({dye, water}), setVials(array), reset(), onAction(cb), ... }
import { dilutionRGB, rgbCss } from '../../problems/color-model.js';

const NS = 'http://www.w3.org/2000/svg';

// Geometry of the prototype (viewBox units).
export const GEOM = {
  viewBox: '40 26 600 392',
  dyeX: 95,
  waterX: 155,
  home: 190,
  travel: 80, // z offset of the slide when the pipette is up: tip bottom at 236, above the vial rims (268)
  vialDip: 134, // tip bottom at 290, inside the vial
  camHome: 408,
  resBottom: 352, // reservoir floor
  resFull: 60, // px of liquid in a full reservoir
  tipTop: 124,
  tipBottom: 156,
  vialBottom: 320,
  vialX: (i) => 228 + i * 36,
};
const C = {
  wall: '#eef1f4', deck: '#e4e8ed', post: '#9aa0a8', rail: '#7d838c', railEdge: '#6a7079', floor: '#e3e6ea', base: '#b7bdc5',
  glass: '#f4f8fb', glassLine: '#9aa0a8', dye: '#1c3f9a', dyeTop: '#4a68b8', water: '#cfe6f2', waterTop: '#e4f1f8',
  rack: '#3d4650', rackTop: '#aeb4bc', rackRail: '#cfd4da', vialLine: '#8b919a', head: '#5f6670', headDark: '#4a5058',
  barrel: '#eceef1', band: '#2f5f85', tip: '#f4f6f8', camera: '#1b1f24', lens: '#cfd3d8', ledOk: '#5DCAA5', ledBusy: '#EF9F27',
  text: '#3d4b59', waterTip: 'rgb(207,230,242)',
};

const lite = (rgb) => rgb.map((v) => v + (1 - v) * 0.3);
/** Liquid height in a vial for a given water volume (with 1 ml of dye), as in the prototype. */
export const volH = (water) => 6 + 34 * Math.sqrt(Math.max(0, water) / 30);

function el(name, attrs, parent) {
  const e = document.createElementNS(NS, name);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}

/** Builds the static parts of the rig once and returns the nodes that change. */
function build(svg, n) {
  svg.setAttribute('viewBox', GEOM.viewBox);
  svg.setAttribute('role', 'img');
  svg.textContent = '';
  const defs = el('defs', {}, svg);
  const clip = el('clipPath', { id: 'sceneTipClip' }, defs);
  el('polygon', { points: '-5,124 5,124 1.5,156 -1.5,156' }, clip);
  el('rect', { x: 54, y: 48, width: 572, height: 306, fill: C.wall }, svg);
  el('rect', { x: 54, y: 296, width: 572, height: 58, fill: C.deck }, svg);
  el('rect', { x: 40, y: 30, width: 14, height: 324, fill: C.post }, svg);
  el('rect', { x: 626, y: 30, width: 14, height: 324, fill: C.post }, svg);
  el('rect', { x: 40, y: 30, width: 600, height: 18, rx: 3, fill: C.rail }, svg);
  el('rect', { x: 40, y: 44, width: 600, height: 4, fill: C.railEdge }, svg);
  el('rect', { x: 40, y: 354, width: 600, height: 8, fill: C.floor }, svg);
  el('rect', { x: 40, y: 362, width: 600, height: 18, rx: 2, fill: C.base }, svg);
  const r = {};
  for (const [kind, x, liq, top, hi] of [['dye', 70, C.dye, C.dyeTop, 0.5], ['water', 130, C.water, C.waterTop, 0.7]]) {
    el('rect', { x, y: 284, width: 50, height: 70, rx: 4, fill: C.glass, 'fill-opacity': 0.8, stroke: C.glassLine, 'stroke-width': 1 }, svg);
    r[kind] = {
      liq: el('rect', { x: x + 2, width: 46, fill: liq }, svg),
      surf: el('ellipse', { cx: x + 25, rx: 23, ry: 3, fill: top }, svg),
    };
    el('rect', { x: x + 6, y: 290, width: 3, height: 56, fill: '#ffffff', 'fill-opacity': hi }, svg);
  }
  el('rect', { x: 206, y: 330, width: 404, height: 24, rx: 3, fill: C.rack }, svg);
  el('rect', { x: 206, y: 322, width: 404, height: 8, rx: 2, fill: C.rackTop }, svg);
  el('rect', { x: 206, y: 284, width: 404, height: 6, fill: C.rackRail }, svg);
  el('rect', { x: 206, y: 284, width: 6, height: 46, fill: C.rackTop }, svg);
  el('rect', { x: 604, y: 284, width: 6, height: 46, fill: C.rackTop }, svg);
  const vg = el('g', {}, svg);
  const vials = [];
  for (let i = 0; i < n; i++) {
    const x = GEOM.vialX(i);
    const liq = el('path', {}, vg);
    const surf = el('ellipse', { cx: x, rx: 8.5, ry: 2.5 }, vg);
    el('path', { d: `M${x - 10} 268 V314 Q${x - 10} 322 ${x} 322 Q${x + 10} 322 ${x + 10} 314 V268`, fill: '#ffffff', 'fill-opacity': 0.35, stroke: C.vialLine, 'stroke-width': 1.2 }, vg);
    el('ellipse', { cx: x, cy: 268, rx: 10, ry: 3, fill: 'none', stroke: C.vialLine, 'stroke-width': 1.2 }, vg);
    el('rect', { x: x - 7, y: 274, width: 2, height: 36, fill: '#ffffff', 'fill-opacity': 0.7 }, vg);
    const t = el('text', { x, y: 259, 'text-anchor': 'middle', 'font-size': 16, 'font-weight': 600, fill: C.text, 'font-family': 'IBM Plex Sans, system-ui, sans-serif' }, vg);
    t.textContent = i === 0 ? 'T' : String(i);
    vials.push({ liq, surf, x });
  }
  const cam = el('g', {}, svg);
  const cone = el('polygon', { points: '-3,330 3,330 10,304 -10,304', fill: C.ledBusy, opacity: 0 }, cam);
  el('rect', { x: -22, y: 334, width: 44, height: 16, rx: 3, fill: C.camera, stroke: C.post, 'stroke-width': 0.8 }, cam);
  el('circle', { cx: 0, cy: 334, r: 5, fill: C.lens, stroke: C.camera, 'stroke-width': 1.5 }, cam);
  el('circle', { cx: 0, cy: 334, r: 2, fill: C.camera }, cam);
  const head = el('g', {}, svg);
  el('rect', { x: -26, y: 48, width: 52, height: 8, rx: 2, fill: C.headDark }, head);
  el('rect', { x: -26, y: 28, width: 52, height: 24, rx: 4, fill: C.head }, head);
  const led = el('circle', { cx: 18, cy: 40, r: 3, fill: C.ledOk }, head);
  const rail = el('rect', { x: -3, y: 52, width: 6, height: 160, fill: '#8b919a' }, head);
  const slide = el('g', {}, head);
  el('rect', { x: -13, y: 84, width: 26, height: 16, rx: 3, fill: C.head }, slide);
  const plunger = el('g', {}, slide);
  el('rect', { x: -6, y: 52, width: 12, height: 7, rx: 2, fill: C.band }, plunger);
  el('rect', { x: -2, y: 59, width: 4, height: 11, fill: C.post }, plunger);
  el('rect', { x: -8, y: 70, width: 16, height: 46, rx: 3, fill: C.barrel, stroke: '#8b919a', 'stroke-width': 1 }, slide);
  el('rect', { x: 3, y: 71, width: 4, height: 44, fill: '#d5d9de' }, slide);
  el('rect', { x: -8, y: 104, width: 16, height: 4, fill: C.band }, slide);
  el('rect', { x: -7, y: 75, width: 12, height: 10, fill: '#ffffff', stroke: C.post, 'stroke-width': 0.5 }, slide);
  const display = el('text', { x: -1, y: 82.2, 'text-anchor': 'middle', 'font-size': 5.4, 'font-weight': 600, fill: C.camera, 'font-family': 'IBM Plex Sans, system-ui, sans-serif' }, slide);
  el('rect', { x: -6, y: 116, width: 12, height: 9, rx: 2, fill: '#8b919a' }, slide);
  el('polygon', { points: '-5,124 5,124 1.5,156 -1.5,156', fill: C.tip, stroke: '#8b919a', 'stroke-width': 0.8 }, slide);
  const tipFill = el('rect', { x: -6, y: 156, width: 12, height: 0, 'clip-path': 'url(#sceneTipClip)' }, slide);
  const label = (x, y, text) => {
    const t = el('text', { x, y, 'text-anchor': 'middle', 'font-size': 13, fill: C.text, 'font-family': 'IBM Plex Sans, system-ui, sans-serif' }, svg);
    t.textContent = text;
    return t;
  };
  label(GEOM.dyeX, 396, 'Dye');
  label(GEOM.waterX, 396, 'Water');
  const dyeMl = label(GEOM.dyeX, 412, '');
  const waterMl = label(GEOM.waterX, 412, '');
  label(408, 400, 'Vial rack (T is the target), camera underneath');
  return { r, vials, cam, cone, head, led, rail, slide, plunger, display, tipFill, dyeMl, waterMl };
}

/** Pixel height of a reservoir's liquid for `ml` of `cap`; any liquid at all shows at least 2 px. */
export const levelPx = (ml, cap) => (ml <= 0 ? 0 : Math.max(2, (Math.min(ml, cap) / cap) * GEOM.resFull));

export function createScene(svg, { reducedMotion = false, capacity = { dye: 20, water: 120 }, pipetteMax = 5, testVials = 10, targetWater = 11 } = {}) {
  const nodes = build(svg, testVials + 1);
  // S: everything the picture shows. The engine's levels and vials, plus what the current action has moved so far.
  const S = {
    hx: GEOM.home, hy: GEOM.travel, camx: GEOM.camHome, flash: 0, busy: false, waiting: false,
    tipMl: 0, tipLiquid: 'water', plunger: 0,
    supplies: { dye: capacity.dye, water: capacity.water }, // from the engine
    shown: { dye: capacity.dye, water: capacity.water }, // what the reservoirs show (tweens after a refill)
    drawing: { dye: 0, water: 0 }, // ml taken by an aspirate that has not ended yet
    vials: [{ dye: 1, water: targetWater }, ...Array.from({ length: testVials }, () => ({}))],
    pour: null, // { vial, liquid, ml } a dispense in progress
    label: 'Ready.',
  };
  nodes.display.textContent = `${pipetteMax} ml`;

  function draw() {
    const g = GEOM;
    nodes.head.setAttribute('transform', `translate(${S.hx.toFixed(1)},0)`);
    nodes.slide.setAttribute('transform', `translate(0,${S.hy.toFixed(1)})`);
    nodes.rail.setAttribute('height', (54 + S.hy).toFixed(1));
    nodes.plunger.setAttribute('transform', `translate(0,${(S.plunger * 5).toFixed(1)})`);
    const th = (Math.min(S.tipMl, pipetteMax) / pipetteMax) * (g.tipBottom - g.tipTop);
    nodes.tipFill.setAttribute('y', (g.tipBottom - th).toFixed(2));
    nodes.tipFill.setAttribute('height', th.toFixed(2));
    nodes.tipFill.setAttribute('fill', S.tipLiquid === 'dye' ? C.dye : C.waterTip);
    for (const k of ['dye', 'water']) {
      const ml = Math.max(0, S.shown[k] - S.drawing[k]);
      const h = levelPx(ml, capacity[k]);
      nodes.r[k].liq.setAttribute('y', (g.resBottom - h).toFixed(2));
      nodes.r[k].liq.setAttribute('height', h.toFixed(2));
      nodes.r[k].surf.setAttribute('cy', (g.resBottom - h).toFixed(2));
      nodes.r[k].surf.setAttribute('opacity', h > 0 ? 1 : 0);
    }
    nodes.dyeMl.textContent = `${Math.max(0, S.shown.dye - S.drawing.dye).toFixed(1)} ml`;
    nodes.waterMl.textContent = `${Math.max(0, S.shown.water - S.drawing.water).toFixed(1)} ml`;
    nodes.vials.forEach((v, i) => {
      const c = { ...S.vials[i] };
      if (S.pour && S.pour.vial === i) c[S.pour.liquid] = (c[S.pour.liquid] || 0) + S.pour.ml;
      const dye = c.dye || 0;
      const water = c.water || 0;
      const on = dye + water > 0.001;
      // Height as in the prototype; while the 1 ml of dye is being poured it rises to its share.
      const h = on ? volH(water) * Math.min(1, dye) : 0;
      const top = g.vialBottom - h;
      // A vial holds 1 ml of dye and `water` ml of water, so its color is dilutionRGB(water) at every moment.
      const rgb = dilutionRGB(water);
      v.liq.setAttribute('d', `M${v.x - 8.5} ${top.toFixed(1)} H${v.x + 8.5} V${g.vialBottom - 5} Q${v.x + 8.5} ${g.vialBottom} ${v.x} ${g.vialBottom} Q${v.x - 8.5} ${g.vialBottom} ${v.x - 8.5} ${g.vialBottom - 5} Z`);
      v.liq.setAttribute('fill', rgbCss(rgb));
      v.liq.setAttribute('opacity', on ? 1 : 0);
      v.surf.setAttribute('cy', top.toFixed(1));
      v.surf.setAttribute('fill', rgbCss(lite(rgb)));
      v.surf.setAttribute('opacity', on ? 1 : 0);
    });
    nodes.cam.setAttribute('transform', `translate(${S.camx.toFixed(1)},0)`);
    nodes.cone.setAttribute('opacity', (S.flash * 0.4).toFixed(2));
    nodes.led.setAttribute('fill', S.busy || S.waiting ? C.ledBusy : C.ledOk);
    svg.setAttribute('aria-label', S.label);
  }

  const api = {
    state: S,
    draw,
    /** The engine's reservoir levels, in ml. */
    setSupplies({ dye, water }) {
      S.supplies = { dye, water };
      S.shown = { dye, water };
      S.drawing = { dye: 0, water: 0 };
      draw();
    },
    /** The engine's vials: [{ dye, water }] with the target first. */
    setVials(vials) {
      S.vials = vials.map((v) => ({ ...v }));
      S.pour = null;
      draw();
    },
    setLabel(text) {
      S.label = text;
      draw();
    },
    reset() {
      Object.assign(S, { hx: GEOM.home, hy: GEOM.travel, camx: GEOM.camHome, flash: 0, busy: false, tipMl: 0, plunger: 0, pour: null, drawing: { dye: 0, water: 0 } });
      draw();
    },
  };
  draw();
  return api;
}
