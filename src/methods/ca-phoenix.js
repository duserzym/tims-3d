// Method-only representative exterior: the general instrument scene keeps its
// traced, explodable optical layout. Cabinet envelope follows the visual brief.
import * as THREE from 'three';
import { Exploder } from '../core/explode.js';
import { buildTurret } from '../components/turret.js';
import { buildLensStack } from '../components/lens.js';
import { LENS_LAYOUT } from '../physics/sourceLens.js';

export function buildMethodPhoenix(kit) {
  const { group, box, cyl, tag } = kit;
  const root = group(null, 'Phoenix X62 representative exterior');
  const ex = new Exploder();
  const paint = kit.physical({ color: 0xcfd2ce, roughness: 0.72 });
  const dark = kit.physical({ color: 0x30363c, roughness: 0.65, metalness: 0.15 });
  const cabinet = group(root, 'Closed instrument cabinet');
  cabinet.userData.shell = true;
  const w = 2.75, d = 1.04, h = 0.88, t = 0.018;
  box(cabinet, [w, t, d], [0, h - t / 2, 0], paint, 'continuous cabinet deck');
  box(cabinet, [w, t, d], [0, t / 2, 0], dark, 'cabinet base');
  for (const x of [-1, 1]) box(cabinet, [t, h - 2 * t, d], [x * (w - t) / 2, h / 2, 0], paint, 'cabinet end panel');
  box(cabinet, [w - 2 * t, h - 2 * t, t], [0, h / 2, -(d - t) / 2], paint, 'cabinet rear panel');
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * (w - 2 * t) / 4;
    box(cabinet, [(w - 2 * t) / 4 - 0.006, h - 2 * t, t], [x, h / 2, (d - t) / 2], paint, 'front service panel');
    box(cabinet, [0.009, 0.10, 0.013], [x + 0.23, 0.59, d / 2 + 0.004], dark, 'service panel handle');
    for (let j = 0; j < 4; j++) box(cabinet, [0.35, 0.004, 0.002], [x, 0.15 + j * 0.012, d / 2 + 0.001], dark, 'cabinet ventilation slot');
  }
  tag(cabinet, 'Phoenix X62 · panelled cabinet', 'Representative exterior. Vacuum pumps and electronics are enclosed beneath the continuous deck.');
  const services = group(root, 'Enclosed pumps and electronics');
  for (const x of [-0.94, 0.85]) {
    box(services, [0.35, 0.37, 0.40], [x, 0.28, -0.08], dark, 'enclosed electronics');
    cyl(services, 0.09, 0.22, [x, 0.69, -0.08], kit.use('steelBrushed'), 'enclosed vacuum pump');
  }

  const source = group(root, 'Source cover', [-1.00, 1.045, 0.08]);
  box(source, [0.46, 0.33, 0.38], [0, 0, 0], kit.use('steelBrushed'), 'source housing');
  const door = cyl(source, 0.135, 0.019, [0, 0, 0.20], kit.use('steelPolished'), 'source exchange door');
  door.rotation.x = Math.PI / 2;
  const window = cyl(source, 0.032, 0.007, [0, 0, 0.213], dark, 'source door viewport'); window.rotation.x = Math.PI / 2;
  box(source, [0.014, 0.10, 0.024], [0.11, 0, 0.224], dark, 'source door handle');
  ex.add(source, [0, 0.4, -0.06], { shell: true });
  tag(source, 'Phoenix X62 · source housing', 'Representative exterior. Source / turret lifts the cover to reveal the schematic turret and extraction stack.');

  const turret = buildTurret({ n: 20, config: 'single' });
  turret.group.position.set(-1.06, 1.03, 0.08); turret.group.rotation.y = Math.PI / 2;
  root.add(turret.group);
  const lens = buildLensStack({ detail: 'lite', height: 0.02 });
  lens.group.rotation.y = Math.PI / 2;
  lens.group.position.copy(turret.group.position).add(new THREE.Vector3(turret.radius - LENS_LAYOUT.filament.x1, -0.0062 + 0.009, 0));
  root.add(lens.group);
  tag(turret.group, 'Representative 20-position turret', 'Schematic source interior; the installed turret count and detailed dimensions are not confirmed.');
  tag(lens.group, 'Extraction stack', 'Schematic source extraction and focusing electrodes.');
  // Avoid carrying the components' generic operating-number notes into this method.
  for (const component of [turret.group, lens.group]) component.traverse((o) => {
    if (o.userData.part && o !== component) tag(o, o.name || 'Source component', 'Representative source interior; not an as-built drawing.');
  });

  const magnet = group(root, 'Dark magnet housing', [-0.12, 1.08, -0.04]);
  box(magnet, [0.62, 0.40, 0.57], [0, 0, 0], dark, 'magnet enclosure');
  tag(magnet, 'Magnet housing', 'Representative exterior; magnetic separation occurs inside the closed housing.');
  const collector = group(root, 'Collector housing', [0.99, 1.055, -0.08]);
  box(collector, [0.48, 0.35, 0.48], [0, 0, 0], kit.use('steelBrushed'), 'collector enclosure');
  tag(collector, 'Collector housing · 9 adjustable Faradays', 'Phoenix X62 collector count follows the facility source; this exterior is representative.');
  // Supported flight tubes run across the deck between the closed housings.
  const tube = (a, b) => {
    const curve = new THREE.LineCurve3(new THREE.Vector3(...a), new THREE.Vector3(...b));
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 1, 0.025, 16, false), kit.use('steelBrushed'));
    mesh.name = 'deck flight tube'; root.add(mesh);
    tag(mesh, 'Flight tube', 'Representative exterior; ion trajectories and hidden optical layout are schematic.');
    return mesh;
  };
  tube([-0.77, 1.045, 0.08], [-0.43, 1.045, 0.08]);
  tube([0.19, 1.055, -0.08], [0.75, 1.055, -0.08]);
  for (const [x, z] of [[-0.59, 0.08], [0.48, -0.08]]) box(root, [0.045, 0.14, 0.075], [x, 0.95, z], dark, 'flight tube support');
  return { root, exploder: ex, features: { source, turret: turret.group, lens: lens.group } };
}
