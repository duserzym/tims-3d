// Teaching models: Rayleigh light/heavy distillation and Russell exponential law.
// The Rayleigh expression is shared with the total-evaporation workbench.
import { rayleighInstantaneous, exponentialLawCorrect } from './evaporation.js';

function positive(value, name) {
  if (!Number.isFinite(value) || value <= 0) throw new RangeError(`${name} must be finite and positive`);
}
function masses(mi, mj) {
  positive(mi, 'numerator mass'); positive(mj, 'denominator mass');
  if (mi === mj) throw new RangeError('Isotope masses must differ');
}

/** Convention: measured = true * (mi/mj)^beta. */
export function fractionateRatio(trueRatio, mi, mj, beta) {
  positive(trueRatio, 'true ratio'); masses(mi, mj);
  if (!Number.isFinite(beta)) throw new RangeError('beta must be finite');
  return trueRatio * Math.pow(mi / mj, beta);
}

export function recoverBeta(measuredSpike, trueSpike, mi, mj) {
  positive(measuredSpike, 'measured spike ratio'); positive(trueSpike, 'true spike ratio'); masses(mi, mj);
  return Math.log(measuredSpike / trueSpike) / Math.log(mi / mj);
}

export function correctRatio(measuredRatio, mi, mj, measuredSpike, trueSpike, spikeMi, spikeMj) {
  positive(measuredRatio, 'measured ratio'); masses(mi, mj);
  recoverBeta(measuredSpike, trueSpike, spikeMi, spikeMj); // validate reference pair
  return exponentialLawCorrect(measuredRatio, mi, mj, measuredSpike, trueSpike, spikeMi, spikeMj);
}

/** f is the heavy-isotope fraction remaining, not exactly the bulk fraction. */
export function rayleighState({ trueRatio = 1, lightMass = 202, heavyMass = 205, f = 1, perAmu = 0.001 } = {}) {
  positive(trueRatio, 'true ratio'); masses(lightMass, heavyMass);
  if (lightMass >= heavyMass) throw new RangeError('light mass must be below heavy mass');
  if (!(f > 0 && f <= 1) || !Number.isFinite(f)) throw new RangeError('f must be in (0, 1]');
  if (!(perAmu >= 0) || !Number.isFinite(perAmu)) throw new RangeError('perAmu must be finite and nonnegative');
  const alpha = Math.pow(1 + perAmu, heavyMass - lightMass);
  const evaporationExponent = Math.log(alpha) / Math.log(heavyMass / lightMass);
  const reservoir = trueRatio * Math.pow(f, alpha - 1);
  const beam = rayleighInstantaneous(trueRatio, lightMass, heavyMass, f, evaporationExponent);
  return { reservoir, beam, f, alpha };
}

/** Synthetic common exponential bias driven by a Rayleigh 202/205 tracer pair.
 * Nominal masses; ratios, cycle count, scatter and depletion are illustrative.
 * This is not a tracer calibration, full tracer/sample inversion or age reduction.
 */
export function illustrativeCycles(count = 80) {
  if (!Number.isInteger(count) || count < 2 || count > 10000) throw new RangeError('cycle count must be 2–10000');
  const trueSpike = 1, trueSample = 0.5;
  return Array.from({ length: count }, (_, i) => {
    const f = Math.exp(Math.log(0.06) * i / (count - 1));
    const state = rayleighState({ f, trueRatio: trueSpike });
    const beta = recoverBeta(state.beam, trueSpike, 202, 205);
    const scatter = 1 + 0.00002 * Math.sin(i * 2.39996);
    const raw = fractionateRatio(trueSample, 206, 208, beta) * scatter;
    const corrected = correctRatio(raw, 206, 208, state.beam, trueSpike, 202, 205);
    return { cycle: i + 1, f, raw, corrected, spike: state.beam, beta, trueSample, trueSpike };
  });
}
