import { describe, it, expect } from 'vitest';
import { fractionateRatio, recoverBeta, correctRatio, rayleighState, illustrativeCycles } from '../src/physics/fractionation.js';

describe('exponential-law isotope correction', () => {
  it.each([-2.5, -0.25, 0, 0.7, 3])('recovers beta=%s and a separate sample ratio', (beta) => {
    const spike = fractionateRatio(1.25, 202, 205, beta);
    const sample = fractionateRatio(0.482, 206, 208, beta);
    expect(recoverBeta(spike, 1.25, 202, 205)).toBeCloseTo(beta, 12);
    expect(correctRatio(sample, 206, 208, spike, 1.25, 202, 205)).toBeCloseTo(0.482, 13);
  });
  it('works for uranium reference and sample pairs under the same law', () => {
    const spike = fractionateRatio(0.8, 233, 235, -0.6);
    const sample = fractionateRatio(137.818, 238, 235, -0.6);
    expect(correctRatio(sample, 238, 235, spike, 0.8, 233, 235)).toBeCloseTo(137.818, 10);
  });
  it('rejects invalid ratios, equal masses and nonfinite beta', () => {
    expect(() => fractionateRatio(0, 202, 205, 1)).toThrow(RangeError);
    expect(() => fractionateRatio(1, 202, 202, 1)).toThrow(RangeError);
    expect(() => fractionateRatio(1, 202, 205, NaN)).toThrow(RangeError);
    expect(() => recoverBeta(-1, 1, 202, 205)).toThrow(RangeError);
    expect(() => correctRatio(NaN, 206, 208, 1, 1, 202, 205)).toThrow(RangeError);
  });
});

describe('Rayleigh teaching model', () => {
  it('starts light in the beam and makes both beam and reservoir heavier as f falls', () => {
    const initial = rayleighState({ f: 1 }), middle = rayleighState({ f: 0.5 }), late = rayleighState({ f: 0.06 });
    expect(initial.reservoir).toBe(1);
    expect(initial.beam).toBeGreaterThan(1);
    expect(middle.beam).toBeLessThan(initial.beam);
    expect(late.beam).toBeLessThan(middle.beam);
    expect(late.reservoir).toBeLessThan(middle.reservoir);
    expect(late.beam / late.reservoir).toBeCloseTo(initial.alpha, 12);
  });
  it('has no drift with no fractionation and conserves the integrated ratio', () => {
    expect(rayleighState({ f: 0.1, perAmu: 0 }).beam).toBe(1);
    // Analytical integration of alpha*f^(alpha-1) df from 0 to1 = 1.
    const n = 10000;
    let sum = 0;
    for (let i = 0; i < n; i++) sum += rayleighState({ f: (i + 0.5) / n }).beam / n;
    expect(sum).toBeCloseTo(1, 5);
  });
  it('rejects exhausted/invalid reservoirs and invalid cycle counts', () => {
    for (const f of [0, -1, 1.1, NaN]) expect(() => rayleighState({ f })).toThrow(RangeError);
    expect(() => rayleighState({ perAmu: -0.1 })).toThrow(RangeError);
    expect(() => illustrativeCycles(1)).toThrow(RangeError);
  });
  it('removes synthetic shared mass bias each cycle while retaining scatter', () => {
    const cycles = illustrativeCycles();
    expect(cycles.at(-1).raw).toBeLessThan(cycles[0].raw);
    for (const c of cycles) expect(Math.abs(c.corrected / c.trueSample - 1)).toBeLessThanOrEqual(0.000020001);
    expect(cycles.some((c) => c.corrected !== c.trueSample)).toBe(true);
  });
});
