// "Run now" for the dilution lab: a full headless run, returned as a Compare record (see record.js).
import { runHeadless } from '../campaign.js';
import { createDilutionLab } from './lab.js';
import { toRecord } from './record.js';

/** settings: { surrogate, acquisition, params?, design?, searchRange?, reuse?, noise?, noiseTold?, seed? }.
 *  options: { seed, overrides } (overrides: lab config, for tests); options.seed wins over settings.seed. */
export function runCampaign(settings, { seed, overrides } = {}) {
  const summary = runHeadless(() => createDilutionLab(overrides), settings, { seed: seed ?? settings.seed });
  return toRecord(summary, 'quick');
}
