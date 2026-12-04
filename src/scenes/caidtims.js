import * as THREE from 'three';
import { M } from '../core/materials.js';
import { mesh, roundedBox, tubeShell, rod, plateWithSlit, cupBucket } from '../core/geom.js';
import { Exploder } from '../core/explode.js';
import { h, section, para, note } from '../core/ui.js';
import { createMethod } from '../core/method.js';
import { buildFilamentAssembly } from '../components/filament.js';
import { registerParts } from '../components/parts.js';

const REFERENCES = [
  'Krogh (1973), Geochim. Cosmochim. Acta 37, 485–494.',
  'Parrish (1987), Chem. Geol. (Isot. Geosci.) 66, 99–102.',
  'Mattinson (2005), Chem. Geol. 220, 47–66.',
  'Widmann, Davies & Schaltegger (2019), Chem. Geol. 511, 1–10.',
  'Gerstenberger & Haase (1997), Chem. Geol. 136, 309–312.',
  'Russell, Papanastassiou & Tombrello (1978), Geochim. Cosmochim. Acta 42, 1075–1090.',
  'Schmitz & Schoene (2007), Geochem. Geophys. Geosyst. 8, Q08006.',
  'McLean, Bowring & Bowring (2011), Geochem. Geophys. Geosyst. 12, Q0AA18.',
  'Hiess, Condon, McLean & Noble (2012), Science 335, 1610–1614.',
  'Condon, Schoene, McLean, Bowring & Parrish (2015), Geochim. Cosmochim. Acta 164, 464–480.',
  'McLean, Condon, Schoene & Bowring (2015), Geochim. Cosmochim. Acta 164, 481–501.',
  'Schoene (2014), Treatise on Geochemistry (2nd ed.) 4, 341–378.',
];

export default {
  id: 'caidtims', title: 'CA-ID-TIMS zircon method', group: 'Method', icon: '◈',
  blurb: 'From zircon annealing to corrected U–Pb ratios',
  async create(ctx) {
    const root = new THREE.Group();
    const exploder = new Exploder();
    const labels = [];
    const ownedMaterials = new Set();
    const stations = [];
    const stationColors = [0x586c84, 0x536e69, 0x4a687e, 0x7a6247, 0x635e7c, 0x496e70, 0x536b83, 0x79664d, 0x615b7a];
    const colored = (color, options = {}) => {
      const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...options });
      ownedMaterials.add(mat); return mat;
    };
    const adopt = (group) => {
      const clones = new Map();
      group.traverse((o) => {
        if (!o.isMesh) return;
        const clone = (m) => {
          if (!clones.has(m)) { const c = m.clone(); clones.set(m, c); ownedMaterials.add(c); }
          return clones.get(m);
        };
        o.material = Array.isArray(o.material) ? o.material.map(clone) : clone(o.material);
      });
    };
    const station = (index) => {
      const group = new THREE.Group();
      group.position.set((index % 3 - 1) * 1.8, 0.08, (Math.floor(index / 3) - 1) * 1.8);
      root.add(group); stations.push(group);
      const tray = mesh(roundedBox(1.4, 0.06, 1.3, 0.02), colored(stationColors[index], { roughness: 0.65 }));
      tray.position.y = -0.025; group.add(tray);
      const rim = mesh(roundedBox(1.42, 0.018, 1.32, 0.02), colored(stationColors[index], { emissive: stationColors[index], emissiveIntensity: 0.25 }));
      rim.position.y = -0.055; group.add(rim);
      return group;
    };
    const tag = (obj, name, info) => { obj.userData.part = { name, info }; return obj; };
    const box = (parent, dimensions, position, material, name, info = '') => {
      const obj = mesh(roundedBox(...dimensions, 0.025, 2), material);
      obj.position.set(...position); parent.add(obj);
      if (name) tag(obj, name, info); return obj;
    };
    const cylinder = (parent, r, height, position, material) => {
      const obj = mesh(new THREE.CylinderGeometry(r, r, height, 20), material);
      obj.position.set(...position); parent.add(obj); return obj;
    };
    const label = (index, text, position, sub = '') => {
      const anchor = new THREE.Object3D(); anchor.position.set(...position); stations[index].add(anchor);
      const lbl = ctx.label(anchor, text, { sub, className: 'method-callout' });
      labels.push({ index, lbl }); return lbl;
    };
    const grain = (parent, position, size = 0.075, damaged = false) => {
      const group = new THREE.Group(); group.position.set(...position); parent.add(group);
      const crystal = mesh(new THREE.OctahedronGeometry(size, 0), colored(0xc5b8ff, { metalness: 0.1 }));
      crystal.scale.set(0.65, 1.7, 0.65); group.add(crystal);
      let dark = null;
      if (damaged) {
        dark = mesh(new THREE.OctahedronGeometry(size * 0.76, 0), colored(0x4c3a66));
        dark.scale.set(0.74, 0.5, 0.8); dark.position.set(size * 0.25, size * 0.55, 0.02); group.add(dark);
      }
      return { group, crystal, dark };
    };
    const beaker = (parent, position, radius = 0.2, height = 0.3) => {
      const group = tag(new THREE.Group(), 'Clean collection beaker', 'Schematic clean vessel. Pb and U are often collected together.');
      group.position.set(...position); parent.add(group);
      group.add(mesh(tubeShell(radius, radius * 0.84, height, 20), M.quartz()));
      cylinder(group, radius * 0.84, 0.025, [0, -height / 2, 0], M.quartz());
      return group;
    };
    const pipette = (parent, x, z, color = 0x5ab0ff) => {
      const group = new THREE.Group(); group.position.set(x, 0.72, z); parent.add(group);
      cylinder(group, 0.045, 0.32, [0, 0, 0], M.macor());
      const tip = mesh(new THREE.ConeGeometry(0.04, 0.24, 12), colored(color, { transparent: true, opacity: 0.65 }));
      tip.rotation.z = Math.PI; tip.position.y = -0.26; group.add(tip);
      return group;
    };
    const bomb = (parent, controller = exploder) => {
      const group = new THREE.Group(); parent.add(group);
      const jacket = mesh(new THREE.LatheGeometry([
        new THREE.Vector2(0.31, 0), new THREE.Vector2(0.4, 0), new THREE.Vector2(0.4, 0.6),
        new THREE.Vector2(0.31, 0.6), new THREE.Vector2(0.31, 0),
      ], 24, Math.PI * 0.32, Math.PI * 1.3), M.steelBrushed());
      group.add(jacket);
      const liner = mesh(new THREE.LatheGeometry([
        new THREE.Vector2(0.23, 0.04), new THREE.Vector2(0.3, 0.04), new THREE.Vector2(0.3, 0.58),
        new THREE.Vector2(0.23, 0.58), new THREE.Vector2(0.23, 0.04),
      ], 20, Math.PI * 0.32, Math.PI * 1.3), M.macor());
      group.add(liner);
      const capsules = new THREE.Group(); capsules.position.y = 0.13; group.add(capsules);
      const capsuleGrains = [];
      for (let i = 0; i < 3; i++) {
        const capsule = new THREE.Group(); capsule.position.y = i * 0.18; capsules.add(capsule);
        // Open cups, rather than solid cylinders, reveal acid and one grain per capsule.
        capsule.add(mesh(tubeShell(0.15, 0.128, 0.12, 20), M.macor()));
        cylinder(capsule, 0.128, 0.018, [0, -0.05, 0], M.macor());
        cylinder(capsule, 0.123, 0.045, [0, -0.015, 0], colored(0x63c5bd, { transparent: true, opacity: 0.48 }));
        capsuleGrains.push(grain(capsule, [0, 0.018, 0], 0.034, true));
        controller.add(capsule, [(i - 1) * 0.25, i * 0.08, i * 0.04], { order: 0.3 });
        tag(capsule, 'PFA microcapsule · HF + zircon', 'One zircon grain or fragment in HF per clean PFA microcapsule; schematic stack (Parrish, 1987).');
      }
      const lid = cylinder(group, 0.4, 0.09, [0, 0.65, 0], M.steel());
      const spring = new THREE.Group(); spring.position.y = 0.74; group.add(spring);
      for (let i = 0; i < 4; i++) {
        const ring = mesh(new THREE.TorusGeometry(0.11, 0.018, 6, 18), M.steelPolished());
        ring.rotation.x = Math.PI / 2; ring.position.y = i * 0.04; spring.add(ring);
      }
      controller.add(jacket, [-0.68, 0, -0.1], { name: 'Steel jacket (schematic cutaway)', info: 'Pressure-vessel jacket around the PTFE liner. Geometry is a teaching cutaway, not a vessel design.', shell: true, order: 0 });
      controller.add(liner, [0.6, 0.08, -0.16], { name: 'PTFE liner', info: 'PTFE liner isolates the acid-bearing microcapsules from the steel jacket.', order: 0.15 });
      controller.add(lid, [-0.56, 0.36, -0.12], { name: 'Bomb lid', info: 'Schematic lid above the capsule stack.', shell: true, order: 0.05 });
      controller.add(spring, [-0.56, 0.48, -0.12], { name: 'Lid spring', info: 'Schematic spring in the lid assembly.', order: 0.1 });
      controller.add(capsules, [0, 0.15, 0.22], { name: 'Stacked PFA microcapsules', info: 'Schematic microcapsule stack in the liner; use Explode to inspect.', order: 0.25 });
      return { group, capsules, capsuleGrains };
    };

    // One shared bench with nine small, consistently scaled teaching stations.
    box(root, [5.5, 0.12, 5.5], [0, -0.09, 0], M.panel(0x495466));
    for (let i = 0; i < 9; i++) station(i);

    // 1. Open muffle furnace; quartz crucible and zircon domains.
    const furnace = stations[0];
    const furnaceHousing = tag(new THREE.Group(), 'Muffle furnace', 'Typical annealing: approximately 900 °C for 48–60 h. Mattinson (2005) investigated 800–1100 °C.');
    furnace.add(furnaceHousing);
    box(furnaceHousing, [1.05, 0.1, 0.75], [0, 0.72, -0.08], M.panel(0xd8dde3));
    box(furnaceHousing, [1.05, 0.1, 0.75], [0, 0.05, -0.08], M.panel(0xd8dde3));
    box(furnaceHousing, [0.1, 0.6, 0.75], [-0.48, 0.39, -0.08], M.panel(0xd8dde3));
    box(furnaceHousing, [0.1, 0.6, 0.75], [0.48, 0.39, -0.08], M.panel(0xd8dde3));
    box(furnaceHousing, [0.9, 0.6, 0.08], [0, 0.39, -0.4], M.panel(0xd8dde3));
    const furnaceGlow = colored(0x672c22, { emissive: 0xff6d23, emissiveIntensity: 0.5 });
    box(furnace, [0.76, 0.48, 0.05], [0, 0.38, -0.34], furnaceGlow);
    const crucible = beaker(furnace, [0, 0.2, 0.08], 0.19, 0.16);
    tag(crucible, 'Quartz crucible', 'Annealing repairs radiation damage in less-damaged zircon domains before selective dissolution.');
    const annealGrains = [-1, 0, 1].map((i) => grain(furnace, [i * 0.1, 0.2, 0.08], 0.045, true));
    label(0, 'Quartz crucible + zircon', [-0.1, 0.7, 0.48]);
    label(0, '~900 °C · 48–60 h', [0, 1.0, -0.1], 'typical annealing');

    // 2. Cutaway pressure vessel and an enlarged grain inset.
    const abrasionExploder = new Exploder();
    const abrasionBomb = bomb(stations[1], abrasionExploder);
    const abrasionGrain = grain(stations[1], [0.48, 0.36, 0.28], 0.15, true);
    label(1, 'PFA capsules · HF + zircon', [0, 0.98, 0.28], 'jacket, lid, spring and PTFE liner separated');
    label(1, '190 °C · 12 h', [0.65, 0.38, 0.35], 'default partial dissolution');

    // 3. Leachate transfer and oscillating rinse bath.
    const bath = box(stations[2], [1.0, 0.2, 0.65], [0, 0.1, 0], M.steelBrushed(), 'Ultrasonic rinse bath', 'Residues are repeatedly rinsed in ultrapure water and warm acid; procedures vary among labs.');
    beaker(stations[2], [-0.24, 0.32, 0.05], 0.16, 0.28);
    const discarded = beaker(stations[2], [0.4, 0.25, 0.12], 0.14, 0.23);
    tag(discarded, 'Removed leachate', 'Leachate is removed from residues and may be retained separately for analysis.');
    grain(stations[2], [-0.24, 0.26, 0.05], 0.055);
    const rinsePipette = pipette(stations[2], -0.24, 0.05);
    const rinseDrop = mesh(new THREE.SphereGeometry(0.034, 10, 8), colored(0x5ab0ff)); stations[2].add(rinseDrop);
    label(2, 'Residue stays · leachate leaves', [0, 1.02, 0]);
    label(2, 'Rinse + ultrasonicate', [0, 0.52, -0.3], 'water / warm acid · labs vary');

    // 4. Balance, weighed tracer aliquot, clean microcapsule.
    box(stations[3], [0.75, 0.14, 0.7], [0, 0.07, 0], M.panel(0xe3e7ed), 'Tracer aliquot balance', 'A weighed aliquot of ET2535 is added before dissolution (Condon et al., 2015).');
    cylinder(stations[3], 0.24, 0.035, [0, 0.17, 0], M.steel());
    const spikeCapsule = beaker(stations[3], [0, 0.28, 0], 0.12, 0.2);
    tag(spikeCapsule, 'Clean microcapsule + grain', 'Tracer and sample must equilibrate during dissolution.');
    grain(stations[3], [0, 0.23, 0], 0.045);
    pipette(stations[3], 0, 0, 0xffb24a);
    const spikeDrop = mesh(new THREE.SphereGeometry(0.04, 10, 8), colored(0xffb24a)); stations[3].add(spikeDrop);
    label(3, 'Weighed ET2535 aliquot', [0.02, 0.96, 0]);
    label(3, 'Add before dissolution', [0, 0.22, 0.3]);

    // 5. A second vessel: residue and spike fully dissolve together.
    const dissolutionBomb = bomb(stations[4]);
    const dissolvedGrain = grain(stations[4], [0.48, 0.35, 0.27], 0.13);
    const equilibrated = [];
    for (let i = 0; i < 12; i++) {
      const marker = mesh(new THREE.SphereGeometry(0.023, 8, 6), colored(i % 2 ? 0xffb24a : 0xc5b8ff));
      marker.position.set(0.44 + Math.cos(i * 2.4) * 0.13, 0.23 + (i % 4) * 0.06, 0.26 + Math.sin(i * 2.4) * 0.12);
      stations[4].add(marker); equilibrated.push(marker);
    }
    label(4, '220 °C · 48 h', [0, 1.18, 0], 'total dissolution');
    label(4, 'Tracer + sample equilibrate', [0.43, 0.72, 0.3]);

    // 6. Drydown and HCl conversion, shown as a schematic changing liquid level.
    box(stations[5], [0.9, 0.12, 0.7], [0, 0.06, 0], M.graphite(), 'Drydown / HCl conversion', 'Dry down, convert fluorides using 6 M HCl in the bomb (typically ~180 °C overnight), then take up in ~3 M HCl.');
    beaker(stations[5], [0, 0.3, 0], 0.23, 0.35);
    const conversionLiquid = cylinder(stations[5], 0.18, 0.18, [0, 0.25, 0], colored(0x63c5bd, { transparent: true, opacity: 0.6 }));
    const conversion = label(5, 'Dry → HCl conversion → ~3 M HCl', [0, 0.85, 0]);
    label(5, '6 M HCl · ~180 °C · overnight', [0, 1.0, -0.1], 'typical bomb conversion');

    // 7. Resin column: matrix exits first, followed by Pb and U.
    box(stations[6], [0.9, 0.06, 0.6], [0, 0.03, 0], M.steel());
    stations[6].add(rod(new THREE.Vector3(-0.38, 0.06, -0.12), new THREE.Vector3(-0.38, 0.95, -0.12), 0.025, M.steel()));
    stations[6].add(rod(new THREE.Vector3(-0.38, 0.79, -0.12), new THREE.Vector3(0.08, 0.79, -0.12), 0.018, M.steel()));
    const column = mesh(tubeShell(0.11, 0.085, 0.6, 16), M.quartz()); column.position.y = 0.68; stations[6].add(column);
    tag(column, 'AG1-X8 microcolumn', 'Approximately 50 µL resin scale after Krogh (1973) and Parrish (1987); apparatus and bands are schematic.');
    cylinder(stations[6], 0.078, 0.4, [0, 0.67, 0], colored(0xc9a77a, { transparent: true, opacity: 0.45 }));
    const bands = [0x8ed4bf, 0x5ab0ff, 0xffb24a].map((color) => cylinder(stations[6], 0.082, 0.055, [0, 0.82, 0], colored(color)));
    const waste = beaker(stations[6], [0, 0.2, 0], 0.16, 0.25);
    tag(waste, 'Matrix wash to waste', 'The matrix fraction is removed separately. It is not collected with purified Pb and U.');
    const wasteLiquid = cylinder(waste, 0.12, 0.035, [0, -0.09, 0], colored(0x8ed4bf, { transparent: true, opacity: 0.75 }));
    const receiver = beaker(stations[6], [0.4, 0.2, 0], 0.16, 0.25);
    tag(receiver, 'Clean Pb + U collection beaker', 'After the matrix wash is removed to waste, Pb and then U are collected in a separate clean beaker, often together.');
    const eluate = cylinder(receiver, 0.12, 0.035, [0, -0.09, 0], colored(0x5ab0ff, { transparent: true, opacity: 0.75 }));
    label(6, 'AG1-X8 · ~50 µL resin', [-0.1, 1.22, 0]);
    const columnStage = label(6, 'Matrix → Pb → U', [0.38, 0.83, 0.25]);

    // 8. The same single-filament geometry as the filament workbench.
    const filament = buildFilamentAssembly({ config: 'single', compact: true });
    filament.group.scale.setScalar(45); filament.group.position.set(0, 0.04, 0); stations[7].add(filament.group);
    registerParts(exploder, filament.parts);
    const loadingPipette = pipette(stations[7], 0, 0.04);
    loadingPipette.position.y = 1.05;
    const loadingDrop = mesh(new THREE.SphereGeometry(0.027, 10, 8), colored(0xdad4c3)); stations[7].add(loadingDrop);
    label(7, 'Silica gel + dilute H₃PO₄', [0, 1.25, 0]);
    label(7, 'Single zone-refined Re ribbon', [0, 0.66, 0.3], 'outgas · load · dry with small current');

    // 9. Open source end: a real Re assembly on a turret, extraction slit,
    // a schematic magnetic bend and a graphite-lined collector block.
    const turret = tag(new THREE.Group(), 'Filament turret and loaded Re filament', 'The loaded single filament faces the extraction slit. Source, magnet and collector spacing is schematic.');
    turret.position.set(-0.56, 0, 0.04); stations[8].add(turret);
    cylinder(turret, 0.28, 0.07, [0, 0.16, 0], M.steelBrushed());
    cylinder(turret, 0.09, 0.13, [0, 0.08, 0], M.steel());
    const measurementFilament = buildFilamentAssembly({ config: 'single', compact: true });
    measurementFilament.group.scale.setScalar(28);
    measurementFilament.group.rotation.y = Math.PI / 2;
    measurementFilament.group.position.set(0.14, 0.22, 0.12); turret.add(measurementFilament.group);
    for (let i = 1; i < 5; i++) {
      const a = i / 5 * Math.PI * 2;
      const header = cylinder(turret, 0.055, 0.04, [Math.cos(a) * 0.2, 0.22, Math.sin(a) * 0.2], M.alumina());
      tag(header, 'Waiting filament position', 'Other turret positions wait under vacuum; only the selected loaded filament emits into the source slit.');
    }
    const sourceSlit = mesh(plateWithSlit(0.3, 0.42, 0.025, 0.07, 0.17, { bevel: 0 }), M.steelPolished());
    sourceSlit.rotation.y = Math.PI / 2; sourceSlit.position.set(-0.16, 0.472, 0.16); stations[8].add(sourceSlit);
    tag(sourceSlit, 'Source extraction slit', 'Ions leave the glowing loaded filament through the slit toward the magnetic sector.');
    // A low rear source wall leaves the filament and beam in clear view.
    box(stations[8], [0.62, 0.13, 0.05], [-0.48, 0.26, -0.25], M.steelBrushed(), 'Open source cutaway');
    const magnet = new THREE.Group(); stations[8].add(magnet);
    const magnetMat = colored(0x6c6498, { metalness: 0.35 });
    box(magnet, [0.46, 0.09, 0.44], [0.24, 0.66, 0.27], magnetMat);
    box(magnet, [0.46, 0.09, 0.44], [0.24, 0.28, 0.27], magnetMat);
    box(magnet, [0.12, 0.38, 0.44], [0.48, 0.47, 0.27], magnetMat);
    tag(magnet, 'Simplified sector magnet', 'A magnetic sector bends and separates the ion beam by mass-to-charge ratio. Geometry is illustrative, not a solved optical path.');
    const collectorBlock = new THREE.Group(); stations[8].add(collectorBlock);
    box(collectorBlock, [0.5, 0.08, 0.28], [0.38, 0.3, 0.7], M.steel());
    for (let i = 0; i < 3; i++) {
      const cup = mesh(cupBucket(0.052, 0.038, 0.18, 0.014, 16), M.graphite());
      cup.position.set(0.22 + i * 0.15, 0.472, 0.59); collectorBlock.add(cup);
    }
    tag(collectorBlock, 'Collector block', 'Simplified graphite-lined Faraday cups; the method may instead use an ion counter with peak hopping.');
    const beamPath = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.42, 0.472, 0.16), new THREE.Vector3(-0.16, 0.472, 0.16),
      new THREE.Vector3(0.13, 0.472, 0.16), new THREE.Vector3(0.33, 0.472, 0.3),
      new THREE.Vector3(0.37, 0.472, 0.59),
    ]);
    const beamDots = [];
    const ionMat = colored(0x5ab0ff, { emissive: 0x5ab0ff, emissiveIntensity: 0.8 });
    for (let i = 0; i < 28; i++) {
      const dot = mesh(new THREE.SphereGeometry(0.016, 6, 5), ionMat);
      dot.userData.beam = true; stations[8].add(dot); beamDots.push(dot);
    }
    const measurementPhase = label(8, 'Pb⁺ ~1150–1300 °C', [-0.35, 1.02, 0.04], 'lower-temperature Pb phase · typical range');
    label(8, 'Source slit → magnet → collectors', [0.22, 0.85, 0.65], 'schematic TIMS ion path');

    stations.forEach(adopt);
    // Re-point changing materials after the per-station material isolation.
    const glowMat = furnace.children.find((o) => o.isMesh && o.material.emissive?.getHex() === 0xff6d23)?.material;
    const materialStates = new Map();
    stations.forEach((group) => group.traverse((o) => {
      if (!o.isMesh) return;
      for (const mat of (Array.isArray(o.material) ? o.material : [o.material])) {
        if (!materialStates.has(mat)) materialStates.set(mat, { color: mat.color.clone(), opacity: mat.opacity, transparent: mat.transparent, depthWrite: mat.depthWrite });
      }
    }));
    let activeStep = 0;
    let lastXray = ctx.app.state.xray;
    const focus = (index) => {
      activeStep = index;
      // The abrasion teaching view starts open even when the global slider is zero.
      abrasionExploder.set(index === 1 ? Math.max(0.85, ctx.app.state.explode) : ctx.app.state.explode);
      stations.forEach((group, i) => group.traverse((o) => {
        if (!o.isMesh) return;
        for (const mat of (Array.isArray(o.material) ? o.material : [o.material])) {
          // X-ray can substitute a ghost material after creation. Preserve its own
          // appearance rather than assuming every material is the original clone.
          if (!materialStates.has(mat)) materialStates.set(mat, { color: mat.color.clone(), opacity: mat.opacity, transparent: mat.transparent, depthWrite: mat.depthWrite });
          const saved = materialStates.get(mat), active = i === index;
          mat.color.copy(saved.color).multiplyScalar(active ? 1 : 0.35);
          mat.transparent = active ? saved.transparent : true;
          mat.opacity = saved.opacity * (active ? 1 : 0.24);
          mat.depthWrite = active ? saved.depthWrite : false;
          mat.needsUpdate = true;
        }
      }));
      labels.forEach(({ index: i, lbl }) => { lbl.visible = i === index; });
    };
    const cameraFor = (index) => {
      const [x, , z] = stations[index].position.toArray();
      if (index === 1) return { position: [x + 1.55, 2.0, z + 2.15], target: [x, 0.68, z] };
      if (index === 3) return { position: [x + 0.68, 1.05, z + 1.24], target: [x, 0.54, z] };
      if (index === 5) return { position: [x + 1.25, 1.65, z + 2.1], target: [x, 0.65, z] };
      if (index === 8) return { position: [x + 1.05, 1.5, z + 2.1], target: [x - 0.1, 0.53, z + 0.16] };
      return { position: [x + 1.35, 1.35, z + 1.85], target: [x, 0.57, z] };
    };
    const steps = [
      {
        title: 'Annealing',
        caption: 'Heat the zircon to repair radiation damage in the less-damaged domains. The later HF step can then remove the highly damaged domains that lost Pb.',
        info: '<p>Zircon grains sit in a quartz crucible in a muffle furnace at <b>~900 °C for 48–60 h (typical common practice)</b>. Mattinson (2005) investigated annealing at 800–1100 °C. Conditions vary among laboratories.</p><p>Annealing repairs radiation damage in the less-damaged domains, preparing the grain for selective removal of high-damage, Pb-loss domains during chemical abrasion.</p>',
        sources: ['Mattinson (2005)', 'Schoene (2014)'],
      },
      {
        title: 'Chemical abrasion (partial dissolution)',
        caption: 'Concentrated HF dissolves the most damaged zircon domains. The less-damaged residue stays in its microcapsule.',
        info: '<p>Each grain is held in a PFA/Teflon microcapsule with concentrated HF (± trace HNO₃); capsules are stacked in a PTFE-lined steel Parr-type bomb in an oven. The default shown is <b>190 °C for 12 h</b>. Published conditions range approximately <b>180–210 °C, 12 h or longer</b>; labs vary.</p><p>Dark zones represent highly damaged domains dissolving away. The enlarged grain inset, cutaway and spring geometry are schematic. This step automatically separates the steel jacket, lid, spring and PTFE liner to expose the HF-bearing capsule stack. The capsule stack remains exposed in this step; <b>X-ray</b> also reveals internal parts.</p>',
        sources: ['Parrish (1987)', 'Mattinson (2005)', 'Widmann, Davies & Schaltegger (2019)'],
      },
      {
        title: 'Leach and rinse',
        caption: 'Pipette the leachate away from the residue, then rinse repeatedly. The residue is the material carried forward.',
        info: '<p>Remove the leachate; it may be retained separately for analysis. Rinse residues repeatedly with ultrapure water and warm acid, with ultrasonication.</p><p>Examples include <b>6 M HCl and/or 3.5 M HNO₃</b>. These are illustrative laboratory procedures, not a universal rinse recipe; the acid sequence, temperature and repetitions vary among labs.</p>',
        sources: ['Mattinson (2005)', 'Widmann, Davies & Schaltegger (2019)', 'Schoene (2014)'],
      },
      {
        title: 'Spiking',
        caption: 'Add a weighed ET2535 tracer aliquot before dissolution. Sample and tracer must equilibrate together.',
        info: '<p>Place each grain or fragment in a clean microcapsule. Add a <b>weighed aliquot of ET2535 before dissolution</b> so the tracer and sample equilibrate. The gold drop is a schematic tracer marker; no calibrated tracer amount or ratio is displayed.</p>',
        sources: ['Condon et al. (2015)'],
      },
      {
        title: 'Total dissolution',
        caption: 'Dissolve the remaining zircon completely with the tracer. This joins sample and tracer U and Pb in one solution.',
        info: '<p>Use concentrated HF (± trace HNO₃) in the Parr bomb at <b>220 °C for 48 h</b>, the method conditions shown here. The surviving residue now dissolves fully and equilibrates with the tracer. Procedures can vary among laboratories.</p>',
        sources: ['Parrish (1987)', 'Schoene (2014)'],
      },
      {
        title: 'HCl conversion',
        caption: 'Dry down, convert fluorides to chlorides with HCl, then prepare the solution for the resin column.',
        info: '<p>After drydown, add <b>6 M HCl</b> and return the sample to the bomb at <b>~180 °C overnight (typical)</b> to convert fluorides to chlorides. Dry again and take up in <b>~3 M HCl</b> for the column. Conditions vary among laboratories; the changing liquid level is schematic.</p>',
        sources: ['Parrish (1987)', 'Schoene (2014)'],
      },
      {
        title: 'Anion-exchange column chemistry',
        caption: 'Wash the matrix away while Pb and U stay on the resin. Then collect Pb followed by U, often in the same beaker.',
        info: '<p>A <b>~50 µL AG1-X8 anion-exchange resin microcolumn</b> is shown at the scale of methods after Krogh (1973) and Parrish (1987). In HCl, Pb and U form anionic chloride complexes and are retained on the resin while Zr, Hf, REE and other matrix wash off with <b>~3 M HCl</b>.</p><p>Elute <b>Pb with 6 M HCl</b>, then <b>U with H₂O</b>. Collect both, often into the same beaker. Green = matrix, blue = Pb, gold = U; band speeds and column dimensions are schematic. Column recipes vary among labs.</p>',
        sources: ['Krogh (1973)', 'Parrish (1987)'],
      },
      {
        title: 'Filament loading',
        caption: 'Load purified Pb and U in silica gel on one clean Re filament. A small current dries the central emitter bead.',
        info: '<p>Dry with a drop of dilute H₃PO₄, take up in silica-gel emitter, and load on a <b>single outgassed, zone-refined Re filament</b>. Dry using a small filament current. The bead, pipette and ribbon are enlarged schematically.</p><p><a class="btn" href="#scene=fractionation&step=1">See Scene A step 1: emitter and filament</a></p>',
        sources: ['Gerstenberger & Haase (1997)'],
      },
      {
        title: 'TIMS measurement',
        caption: 'Measure Pb⁺ first, then U as UO₂⁺ at higher temperature. Correct fractionation, blank and common Pb before reducing the U–Pb data.',
        info: '<p>Insert the filament turret into the source. Measure <b>Pb⁺ first at ~1150–1300 °C</b> using an ion counter or Faraday cups, then <b>U as UO₂⁺ at ~1300–1450 °C</b>. These are typical, load-dependent ranges, not calibrated thresholds.</p><p>Double-spike fractionation correction, blank correction, common-Pb correction and data reduction convert the measurements into sample U–Pb ratios. The open source, magnetic bend, collectors and ion markers are schematic.</p><div class="btn-row"><a class="btn" href="#scene=fractionation&step=2">Pb emission and fractionation</a><a class="btn" href="#scene=instrument">Explore the instrument</a></div>',
        sources: ['Schmitz & Schoene (2007)', 'McLean, Bowring & Bowring (2011)', 'McLean et al. (2015)'],
      },
    ].map((step, index) => ({ ...step, camera: cameraFor(index) }));
    const method = createMethod(ctx, { id: 'caidtims', steps, onStep: focus });
    const about = section('About this method', { open: true });
    about.body.append(
      note('Schematic teaching diorama. Geometry, colours and animation timing are illustrative; named method conditions are shown explicitly. Laboratory procedures vary.'),
      para('CA = chemical abrasion; ID = isotope dilution; TIMS = thermal ionization mass spectrometry.'),
      h('div', { class: 'src' }, h('b', {}, 'Full reference list'),
        h('ul', {}, REFERENCES.map((ref) => h('li', {}, ref)))),
    );
    return {
      root, exploder, scale: 5.5,
      onExplode(t) { abrasionExploder.set(activeStep === 1 ? Math.max(0.85, t) : t); },
      camera: steps[method.initialStep].camera,
      panel: [...method.panel, about.el],
      onReady: method.onReady,
      update(dt) {
        method.update(dt);
        const t = method.elapsed, u = (t % 6) / 6;
        if (lastXray !== ctx.app.state.xray) { lastXray = ctx.app.state.xray; focus(activeStep); }
        if (activeStep === 0) {
          if (glowMat) glowMat.emissiveIntensity = 0.55 + 0.18 * Math.sin(t * 1.7);
          annealGrains.forEach(({ dark }) => { dark.scale.y = 0.5 - 0.2 * (0.5 + 0.5 * Math.sin(t)); });
        } else if (activeStep === 1) {
          abrasionGrain.dark.scale.setScalar(Math.max(0.03, 1 - u));
          abrasionGrain.dark.visible = u < 0.95;
          abrasionBomb.capsules.rotation.y = Math.sin(t) * 0.025;
          abrasionBomb.capsuleGrains.forEach(({ dark }) => { dark.scale.setScalar(Math.max(0.03, 1 - u)); dark.visible = u < 0.95; });
        } else if (activeStep === 2) {
          const phase = (t % 4) / 4;
          rinsePipette.position.x = -0.24 + 0.64 * Math.sin(Math.PI * phase) ** 2;
          rinseDrop.position.set(rinsePipette.position.x, 0.42 + 0.2 * ((t * 1.5) % 1), 0.05);
          bath.position.x = Math.sin(t * 32) * 0.009;
        } else if (activeStep === 3) {
          spikeDrop.position.set(0, 0.5 - 0.27 * ((t * 0.7) % 1), 0);
          spikeDrop.scale.setScalar(0.65 + 0.35 * Math.sin(Math.PI * ((t * 0.7) % 1)));
        } else if (activeStep === 4) {
          dissolvedGrain.group.scale.setScalar(Math.max(0.015, 1 - u * 1.35));
          equilibrated.forEach((marker, i) => { marker.visible = u > 0.15; marker.position.y = 0.3 + 0.09 * Math.sin(t * 1.3 + i); });
          dissolutionBomb.capsules.rotation.y = Math.sin(t * 0.7) * 0.025;
        } else if (activeStep === 5) {
          const level = u < 0.3 ? 1 - u / 0.3 : u < 0.65 ? (u - 0.3) / 0.35 : 1 - (u - 0.65) / 0.35;
          conversionLiquid.scale.y = Math.max(0.025, level);
          conversionLiquid.material.color.setHex(u < 0.3 ? 0xaaaad8 : 0x63c5bd);
          conversion.element.style.opacity = 0.8 + 0.2 * Math.sin(t);
        } else if (activeStep === 6) {
          const stage = Math.min(2, Math.floor(u * 3));
          const progress = u * 3 - stage;
          bands.forEach((band, i) => {
            band.visible = i >= stage;
            band.position.y = i === stage ? 0.83 - progress * 0.56 : 0.82 - i * 0.08;
          });
          // The matrix goes to waste before a clean Pb/U beaker replaces it.
          waste.position.x = stage === 0 ? 0 : -0.4;
          receiver.position.x = stage === 0 ? 0.4 : 0;
          wasteLiquid.scale.y = stage === 0 ? 1 + progress * 2 : 3;
          eluate.visible = stage > 0;
          eluate.material.color.setHex(stage === 1 ? 0x5ab0ff : 0xffb24a);
          eluate.scale.y = stage === 1 ? 1 + progress : 2 + progress;
          columnStage.element.firstChild.textContent = ['Matrix → waste · ~3 M HCl', 'Pb → clean beaker · 6 M HCl', 'U → same beaker · H₂O'][stage];
        } else if (activeStep === 7) {
          filament.setTemperature(0, 700 + 120 * Math.sin(t * 1.5));
          // The builder's temperature material predates isolation; copy just its glow.
          const visibleRibbonMat = filament.ribbons[0].top.material;
          visibleRibbonMat.emissive.copy(filament.ribbons[0].mat.emissive);
          visibleRibbonMat.emissiveIntensity = filament.ribbons[0].mat.emissiveIntensity;
          loadingDrop.position.set(0, 0.62 - ((t * 0.5) % 1) * 0.18, 0.04);
          loadingDrop.visible = (t % 4) < 2;
        } else if (activeStep === 8) {
          const uranium = (t % 10) >= 5;
          const temperatureC = uranium ? 1375 : 1225;
          measurementFilament.setTemperature(0, temperatureC + 273.15);
          const ribbon = measurementFilament.ribbons[0];
          ribbon.top.material.emissive.copy(ribbon.mat.emissive);
          ribbon.top.material.emissiveIntensity = ribbon.mat.emissiveIntensity;
          measurementPhase.element.firstChild.textContent = uranium ? 'UO₂⁺ ~1300–1450 °C' : 'Pb⁺ ~1150–1300 °C';
          measurementPhase.element.querySelector('small').textContent = uranium ? 'higher-temperature U phase · typical range' : 'lower-temperature Pb phase · typical range';
          for (let i = 0; i < beamDots.length; i++) {
            const dot = beamDots[i], p = ((t * 0.35 + i / beamDots.length) % 1);
            dot.visible = ctx.app.state.beams;
            dot.material.color.setHex(uranium ? 0xffb24a : 0x5ab0ff);
            dot.material.emissive.setHex(uranium ? 0xffb24a : 0x5ab0ff);
            beamPath.getPoint(p, dot.position);
          }
        }
      },
      dispose() { method.dispose(); ownedMaterials.forEach((mat) => mat.dispose()); [filament, measurementFilament].forEach((assembly) => assembly.ribbons.forEach(({ mat }) => mat.dispose())); },
    };
  },
};
