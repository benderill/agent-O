// A headless campaign: a whole run with the real lab engine and no robot, as "Run now" on the Compare tab does.
// Generic. It drives createLab's engine with an instant stand-in for the scene (next, then complete), so the numbers
// are exactly what the Run tab would give. When the bench runs short it refills automatically and counts it, so
// `refills` says how often each reservoir would have needed refilling during the run.

/**
 * makeLab(): a fresh lab (full reservoirs, empty vials).
 * settings: { surrogate, acquisition, params, design: 'fixed' | 'seeded' }.
 * seed: optional; the engine's own first seed (1) otherwise.
 * Returns the engine's summary(): { settings, seed, xs, ys, best, used, refills }.
 */
export function runHeadless(makeLab, settings, { seed } = {}) {
  const lab = makeLab();
  lab.setSettings({
    surrogate: settings.surrogate,
    acquisition: settings.acquisition,
    ...(settings.params ? { params: { ...settings.params } } : {}),
    sameStart: settings.design !== 'seeded',
    ...(settings.equipment ? { equipment: { ...settings.equipment } } : {}),
    ...(settings.bounds ? { bounds: settings.bounds.map((b) => [...b]) } : {}),
    ...(settings.searchRange ? { searchRange: [...settings.searchRange] } : {}),
    ...(settings.noise ? { noise: settings.noise, noiseTold: settings.noiseTold !== false } : {}),
    ...(settings.batch > 1 ? { batch: settings.batch } : {}),
    ...(settings.reuse ? { reuse: { run: settings.reuse.run ?? null, points: settings.reuse.points.map((p) => ({ x: [...p.x], y: p.y })) } } : {}),
  });
  lab.start(seed == null ? {} : { seed });
  for (let guard = 0; lab.state !== 'done'; guard++) {
    if (guard > 1000) throw new Error('The campaign did not finish');
    const r = lab.next();
    if (r.status !== 'waiting') {
      lab.complete();
      continue;
    }
    r.short.forEach((k) => lab.addSupply(k));
    // Still short with full reservoirs: the proposal needs more than a reservoir holds and can never run.
    if (lab.wait) throw new Error(`The run cannot go on: ${lab.wait.message} Even a full reservoir is not enough.`);
  }
  return lab.summary();
}
