import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { Exploder } from '../src/core/explode.js';
import { CA_CONDITIONS, CA_STEPS, CA_COLUMN, CA_DROPPER, liquidHeight, focusRuler, resinBed } from '../src/methods/caidtims.js';
import { createHardware } from '../src/methods/ca-hardware.js';

const dimensions = (object) => new THREE.Box3().setFromObject(object).getSize(new THREE.Vector3());
const cleanup = (kit, root) => { root.traverse((o) => o.geometry?.dispose()); kit.materials.forEach((m) => m.dispose()); };

describe('CA-ID-TIMS protocol provenance', () => {
  it('keeps all four thermal conditions in agreement with step information', () => {
    for (const [step, key] of [[0, 'anneal'], [1, 'abrasion'], [4, 'dissolution'], [5, 'conversion']]) {
      const c = CA_CONDITIONS[key], text = CA_STEPS[step];
      expect(text.condition).toContain(`${c.temperatureC} °C`);
      expect(text.info).toContain(`${c.temperatureC} °C`);
      expect(text.condition).toContain(c.duration);
      expect(text.info).toContain(c.duration);
      if (c.acid) { expect(text.condition).toContain(c.acid); expect(text.info).toContain(c.acid); }
      expect(text.sources.some((source) => source.label === 'Boise State IGL laboratory procedure (unpublished guidebook)')).toBe(true);
      expect(text.info).not.toMatch(/Typical target|could not be checked|unverified/);
    }
  });
  it('preserves tracer compositions and the sourced Phoenix facts', () => {
    expect(CA_STEPS).toHaveLength(9);
    expect(CA_STEPS[3].info).toContain('²⁰⁵Pb–²³³U–²³⁵U');
    expect(CA_STEPS[3].info).toContain('²⁰²Pb');
    expect(CA_STEPS[8].info).toContain('62 cm');
    expect(CA_STEPS[8].info).not.toContain('0.00205');
    expect(CA_STEPS[8].info).toContain('9 adjustable Faraday cups');
    for (const [i, step] of CA_STEPS.entries()) { expect(step.sources.length).toBeGreaterThan(0); expect(step.info).toContain(i === 8 ? 'Representative exterior' : 'Representative geometry'); }
  });
  it('retains the exact rinse, tracer and conversion recipe instead of substituting generic conditions', () => {
    expect(CA_DROPPER).toEqual({ bottleML: 30, dropUL: 30 });
    for (const value of ['3 mL', '~7 µL', '300 µL', '7 mL 29 M HF', '1–4–2–5–3–6']) expect(CA_STEPS[1].info).toContain(value);
    for (const value of ['1 mL water', '3.5 M HNO₃', '30 min', '120 °C', 'three times with 10 drops MQ water']) expect(CA_STEPS[2].info).toContain(value);
    for (const value of ['~0.01 g', '2–3 micro-drops', 'reweigh']) expect(CA_STEPS[3].info).toContain(value);
    for (const value of ['12–24 h', '2 drops (60 µL) 3 M HCl', '≥30 min']) expect(CA_STEPS[5].info).toContain(value);
    expect(CA_STEPS[7].info).toContain('1 µL 1 M HCl');
    expect(CA_STEPS[7].info).toContain('~2.7 A');
  });
  it('keeps matrix out of the shared Pb/U cut and preserves the specified column aliquots', () => {
    expect(CA_COLUMN.map((row) => row.amount)).toEqual(['Full reservoir', 'Full reservoir', '20 drops', '20 drops', '10 drops', '8 drops', '60 µL', '100 µL (3–4 drops)', '200 µL (8 drops)', '~250 µL (10 drops)']);
    expect(CA_COLUMN.filter((row) => row.collect).map((row) => row.action)).toEqual(['Elute Pb', 'Elute U']);
    expect(CA_COLUMN[6].reagent).toBe('3.1 M HCl');
    expect(CA_STEPS[6].info).toContain('0.035 M H₃PO₄');
  });
});

describe('metre-scale laboratory geometry', () => {
  it('converts microlitres to a physically contained capsule fill', () => {
    expect(liquidHeight(120, 0.00314)).toBeCloseTo(0.00387411, 8);
    expect(liquidHeight(120, 0.00314) / liquidHeight(300, 0.00314)).toBeCloseTo(0.4, 12);
    expect(liquidHeight(0, 0.00314)).toBe(0);
    for (const args of [[-1, 1], [1, 0], [Infinity, 1], [1, NaN]]) expect(() => liquidHeight(...args)).toThrow(RangeError);
    const kit = createHardware(), root = new THREE.Group(), c = kit.capsule(root, [0, 0, 0]);
    expect(c.fill.height + 0.0007 + 0.00314 * 0.045).toBeLessThan(0.010);
    c.setOpen(0); const size = dimensions(c.group);
    expect(size.x).toBeCloseTo(0.00846, 5); expect(size.y).toBeCloseTo(0.013, 6);
    expect(dimensions(c.grain).y).toBeCloseTo(0.0002, 9);
    const topY = c.fill.group.position.y + c.fill.height;
    c.fill.setLevel(0.25);
    expect(c.fill.group.position.y).toBe(0.0007);
    expect(c.fill.group.position.y + c.fill.height * c.fill.group.scale.y).toBeLessThan(topY);
    cleanup(kit, root);
  });
  it('packs the carrier and capsules inside the liner without enlarging them', () => {
    const kit = createHardware(), root = new THREE.Group(), ex = new Exploder();
    const vessel = kit.vessel(root, [0, 0, 0], ex);
    expect(vessel.capsules).toHaveLength(15);
    const carrier = new THREE.Box3().setFromObject(vessel.carrier);
    expect(carrier.max.y).toBeLessThan(0.1066);
    expect(Math.max(Math.abs(carrier.min.x), carrier.max.x)).toBeLessThan(0.02225);
    expect(Math.max(Math.abs(carrier.min.z), carrier.max.z)).toBeLessThan(0.02225);
    const initial = vessel.lid.position.clone(); ex.set(1);
    expect(vessel.lid.position.y).toBeGreaterThan(initial.y);
    ex.set(0); expect(vessel.lid.position.distanceTo(initial)).toBeLessThan(1e-12);
    cleanup(kit, root);
  });
  it('fits a 50 µL resin bed in the column reservoir', () => {
    const kit = createHardware(), root = new THREE.Group(), column = kit.column(root, [0, 0, 0]);
    const p = column.profile, h = p.top - p.shoulder;
    const volume = Math.PI * p.radius ** 2 * (p.shoulder - p.bottom) + Math.PI * h / 3 * (p.radius ** 2 + p.radius * p.surfaceRadius + p.surfaceRadius ** 2);
    expect(volume * 1e9).toBeCloseTo(50, 10);
    expect(p.top).toBeLessThan(0.01915);
    expect(p.surfaceRadius).toBeGreaterThan(p.radius);
    expect(dimensions(column.group).y).toBeCloseTo(0.03175, 7);
    cleanup(kit, root);
  });
  it('solves a small resin bed wholly within the straight bore and rejects overflow', () => {
    const p = resinBed(10);
    expect(p.top).toBeLessThan(p.shoulder);
    expect(Math.PI * p.radius ** 2 * (p.top - p.bottom) * 1e9).toBeCloseTo(10, 10);
    for (const v of [-1, Infinity, 1000]) expect(() => resinBed(v)).toThrow(RangeError);
  });
});

describe('calibrated focus-plane ruler', () => {
  it.each([[0.0014, 40, 1.5, 1000], [0.5, 40, 1, 876], [4, 40, 1.8, 1450]])('projects its physical length at distance %s', (distance, fov, aspect, width) => {
    const scale = focusRuler(distance, fov, aspect, width);
    const projectedPixels = scale.length / (2 * distance * Math.tan(fov * Math.PI / 360) * aspect) * width;
    expect(scale.pixels).toBeCloseTo(projectedPixels, 10);
    expect(scale.pixels).toBeGreaterThan(50); expect(scale.pixels).toBeLessThan(180);
  });
  it('changes units from grain close-ups to the instrument without changing object scale', () => {
    expect(focusRuler(0.0014, 40, 1.5, 1000).label).toContain('µm');
    expect(focusRuler(0.5, 40, 1, 1000).label).toContain('mm');
    expect(focusRuler(15, 40, 2, 1000).label).toContain('m');
  });
});
