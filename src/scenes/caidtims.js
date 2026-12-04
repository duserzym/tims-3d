import * as THREE from 'three';
import { Exploder } from '../core/explode.js';
import { h, section, para, note } from '../core/ui.js';
import { createMethod } from '../core/method.js';
import { buildFilamentAssembly } from '../components/filament.js';
import { registerParts } from '../components/parts.js';
import { buildMethodPhoenix } from '../methods/ca-phoenix.js';
import { CA_STEPS, CA_CONDITIONS, CA_COLUMN, focusRuler } from '../methods/caidtims.js';
import { caVisibleRegion, frameApparatus } from '../methods/ca-framing.js';
import { createHardware } from '../methods/ca-hardware.js';

export default {
  id: 'caidtims', title: 'CA-ID-TIMS zircon method', group: 'Method', icon: '◈',
  blurb: 'Boise laboratory procedure · real-scale apparatus · Phoenix X62',
  async create(ctx) {
    const { app } = ctx, kit = createHardware();
    const root = new THREE.Group(), stations = [], labels = [], vesselViews = [], focusItems = [];
    const localEx = Array.from({ length: 9 }, () => new Exploder());
    const previousLighting = { normalBias: app.sun.shadow.normalBias, bias: app.sun.shadow.bias, exposure: app.renderer?.toneMappingExposure, background: app.scene.background, environmentIntensity: app.scene.environmentIntensity, hemi: app.hemi?.intensity, fill: app.fill.intensity, fillColor: app.fill.color.clone(), sun: app.sun.intensity };
    app.sun.shadow.normalBias = 0.00003; app.sun.shadow.bias = -0.00001;
    if (app.renderer) app.renderer.toneMappingExposure = 0.85;
    app.scene.background = new THREE.Color(0x626665);
    app.scene.environmentIntensity = 0.7;
    if (app.hemi) app.hemi.intensity = 0.32;
    app.sun.intensity = 0.95; app.fill.intensity = 0.3; app.fill.color.set(0xffffff);
    let active = 0, method, heating = false, heatElapsed = 0, sourceOpen = false, sourceAuto = true, grainInspect = false;
    const stopSourceTour = () => { sourceAuto = false; };
    app.controls.addEventListener('start', stopSourceTour);
    const { box, cyl, group, tag } = kit;
    for (let i = 0; i < 9; i++) {
      const station = group(root, `Step ${i + 1}`, [(i % 3 - 1) * 3.5, 0, (Math.floor(i / 3) - 1) * 3.5]);
      stations.push(station);
      // A neutral bench surface, never an enlarged colored station tile.
      box(station, [i === 8 ? 3.2 : 1.25, 0.025, i === 8 ? 2.2 : 1.15], [0, -0.013, 0], [2, 5, 6].includes(i) ? kit.polypropylene : kit.epoxy);
    }
    const label = (i, text, position, sub = '') => {
      const anchor = group(stations[i], text, position);
      const lbl = ctx.label(anchor, text, { sub, className: 'method-callout' });
      labels.push({ i, lbl }); return lbl;
    };
    const adopt = (obj) => {
      // Shared component materials must never be dimmed or disposed globally.
      const clones = new Map();
      obj.traverse((o) => {
        if (!o.material) return;
        const copy = (mat) => {
          // Component-local emitters, beam materials and indicator materials
          // have no cache owner; retain them for disposal after cloning.
          if (!mat.name || ['filament ribbon', 'sample + activator', 'liquid nitrogen'].includes(mat.name)) kit.own(mat);
          if (!clones.has(mat)) clones.set(mat, kit.own(mat.clone()));
          return clones.get(mat);
        };
        o.material = Array.isArray(o.material) ? o.material.map(copy) : copy(o.material);
      });
      return clones;
    };
    const addVesselOven = (i, volume = 120) => {
      const oven = kit.heater(stations[i], [0.65, 0, -0.65]);
      oven.group.visible = false;
      const cell = kit.vessel(stations[i], [-0.17, 0, 0.15], localEx[i], volume);
      const home = cell.group.position.clone();
      const dock = new THREE.Vector3(0.65, oven.shelf, -0.55);
      const inspection = kit.capsule(stations[i], [-0.080, 0, 0.16], volume);
      vesselViews[i] = { oven, cell, home, dock, inspection };
      focusItems[i] = [cell.group, inspection.group];
      kit.contact(stations[i], -0.17, 0.15, 0.075, 0.070);
      return vesselViews[i];
    };

    const furnace = kit.heater(stations[0], [0, 0, -0.07], true);
    const crucible = kit.cup(stations[0], [0, furnace.shelf, -0.03], 0.0125, 0.015, kit.use('quartz'));
    tag(crucible, 'Quartz crucible · representative Ø25 × 15 mm', 'Quartz glass holds sub-millimetre zircon for annealing; installed vessel dimensions are not public.');
    focusItems[0] = [furnace.group];
    kit.contact(stations[0], 0, -0.04, 0.16, 0.19);
    const annealGrain = kit.grain(crucible, [0, 0.0012, 0]);
    label(0, 'Quartz crucible', [0.08, 0.29, 0.045], 'zircon stays at native scale');

    addVesselOven(1, 120);
    label(1, '15 capsules · 3 × 5', [-0.18, 0.26, 0.15], '7 mL HF moat · six-screw jacket');
    const loadHex = kit.hexBeaker(stations[1], [-0.32, 0.008, 0.055]);
    const petri = kit.cup(stations[1], [-0.35, 0, 0.15], 0.026, 0.007, kit.use('glass'));
    kit.liquid(petri, 0.0248, 1000, 0.001);
    const dishGrain = kit.grain(petri, [0, 0.0011, 0]);
    tag(petri, 'Petri dish · ethanol', 'Annealed grain transferred with fine tweezers into the 3 mL hex beaker.');
    const tweezers = group(stations[1], 'Fine tweezers', [-0.35, 0.004, 0.15]);
    for (const sign of [-1, 1]) {
      const arm = box(tweezers, [0.0011, 0.0012, 0.075], [sign * 0.002, 0, -0.035], kit.use('steelPolished'));
      arm.rotation.y = sign * 0.045;
    }
    const loadPipette = kit.pipette(stations[1], [-0.08, 0.019, 0.16], true);
    // Low-power stereo microscope at the loading position.
    const scope = group(stations[1], 'Stereo microscope', [-0.32, 0, 0.03]);
    box(scope, [0.075, 0.008, 0.085], [0, 0.004, 0], kit.use('black'));
    cyl(scope, 0.006, 0.11, [0, 0.06, -0.025], kit.use('steelPolished'));
    box(scope, [0.040, 0.025, 0.045], [0, 0.095, 0.005], kit.use('black'));
    for (const x of [-0.012, 0.012]) cyl(scope, 0.007, 0.035, [x, 0.12, 0.02], kit.use('black')).rotation.x = 0.45;
    cyl(scope, 0.008, 0.025, [0, 0.068, 0.020], kit.use('black'), 'microscope objective');
    tag(scope, 'Stereo microscope', 'Rinse twice with 10 drops 3.5 M HNO₃; transfer with a ~7 µL gel-loading tip. Representative geometry.');
    focusItems[1].push(loadHex.group, petri, scope, loadPipette.group);

    const bath = group(stations[2], 'Ultrasonic bath', [0.08, 0, -0.12]);
    box(bath, [0.24, 0.02, 0.14], [0, 0.01, 0], kit.use('steelBrushed'));
    for (const x of [-1, 1]) box(bath, [0.012, 0.13, 0.14], [x * 0.114, 0.085, 0], kit.use('steelBrushed'));
    for (const z of [-1, 1]) box(bath, [0.216, 0.13, 0.012], [0, 0.085, z * 0.064], kit.use('steelBrushed'));
    box(bath, [0.209, 0.004, 0.105], [0, 0.035, 0], kit.use('steel'), 'basket floor');
    for (const x of [-1, 1]) box(bath, [0.003, 0.11, 0.11], [x * 0.09, 0.09, 0], kit.use('steel'), 'basket');
    box(bath, [0.216, 0.003, 0.11], [0, 0.087, 0], kit.physical({ color: 0xc9d4d1, transparent: true, opacity: 0.3, depthWrite: false }), 'bath water');
    box(bath, [0.06, 0.018, 0.002], [0, 0.04, 0.071], kit.use('black'), 'bath controller');
    tag(bath, 'Ultrasonic bath · representative geometry', 'Capped hex beaker: ultrasonic bath 30 min, then 120 °C hotplate 30 min. Representative geometry.');
    const rinsePlate = kit.hotplate(stations[2], [-0.075, 0, 0.08]);
    const rinseHex = kit.hexBeaker(stations[2], [-0.075, 0.043, 0.08]);
    const rinseCup = rinseHex.group;
    tag(rinseCup, '3 mL hex beaker · grain retained', 'Receive leachate in 1 mL water; isolate grain, discard acid, add 10 drops 3.5 M HNO₃, cap, ultrasonic clean and heat.');
    kit.display(bath, [0, 0.04, 0.073], 0.05, '30');
    const rinseGrain = kit.grain(rinseCup, [0, 0.0022, 0]);
    const rinseFill = kit.liquid(rinseCup, 0.008, 300, 0.004);
    const waste = kit.cup(stations[2], [0.055, 0.004, 0.08]);
    tag(waste, 'Removed leachate', 'Separate receiver for the removed solution; no real sample identifiers or analytical data.');
    const rinsePipette = kit.pipette(stations[2], [-0.075, 0.068, 0.08], true);
    label(2, 'HNO₃ rinse · capped hex beaker', [-0.03, 0.29, 0.09], 'bath 30 min → 120 °C, 30 min');
    const cleanCapsule = kit.capsule(stations[2], [-0.015, 0.043, 0.08], 120, false);
    tag(cleanCapsule.group, 'Empty capsule · 6 M HCl clean', 'Refill emptied capsules with 6 M HCl and clean on the hotplate.');
    kit.hood(stations[2], [0.02, 0, -0.03], 0.68, 0.50, 0.64);
    focusItems[2] = [bath, rinsePlate, rinseCup, rinsePipette.group];
    kit.contact(stations[2], -0.075, 0.08, 0.12, 0.09);
    const addReagents = (i, values, z) => values.forEach((reagent, j) => {
      const x = -0.19 + j * 0.060;
      const bottle = kit.dropper(stations[i], [x, 0.001, z], reagent);
      label(i, reagent, [x, 0.098, z], '30 mL Teflon');
      return bottle;
    });
    addReagents(2, ['3.5 M HNO₃', '6 M HCl', 'MQ water'], -0.18);

    const rack = box(stations[3], [0.055, 0.005, 0.025], [0, 0.0025, 0], kit.ptfe);
    tag(rack, 'Capsule support · representative', '55 × 25 mm bench support.');
    const spiking = kit.capsule(stations[3], [0, 0.005, 0], 120);
    const balance = kit.balance(stations[3], [-0.13, 0, -0.035]);
    const tracerBottle = kit.dropper(stations[3], [-0.13, 0.0465, -0.05], 'ET535 / ET2535', true);
    const spikeDrop = meshDrop(stations[3], kit, 0.0005);
    label(3, 'Spike bottle · mass by difference', [-0.10, 0.25, -0.03], 'Δm ≈ 0.01 g · 2–3 micro-drops');
    focusItems[3] = [balance.group, spiking.group, tracerBottle.group];
    kit.contact(stations[3], -0.13, -0.035, 0.12, 0.13);

    const dissolution = addVesselOven(4, CA_CONDITIONS.dissolution.volumeUL);
    label(4, 'Closed-vessel dissolution', [-0.15, 0.27, 0.15], '220 °C · 48 h → uncap and dry at 120 °C');
    const dissolutionPlate = kit.hotplate(stations[4], [-0.35, 0, 0.15]);
    const postDissolution = kit.capsule(stations[4], [-0.35, 0.043, 0.15], 120, false);
    focusItems[4].push(dissolutionPlate, postDissolution.group);

    addVesselOven(5, 120);
    const conversionPlate = kit.hotplate(stations[5], [-0.32, 0, 0.14]);
    focusItems[5].push(conversionPlate);
    kit.hood(stations[5], [-0.19, 0, 0.11], 0.58, 0.40, 0.60);
    addReagents(5, ['6 M HCl', '3 M HCl', 'MQ water'], -0.03);
    const dryCapsule = kit.capsule(stations[5], [-0.32, 0.043, 0.14], 120, false);
    label(5, 'Dry down → HCl conversion', [-0.25, 0.27, 0.14], '4 drops 6 M HCl · 7 mL moat');

    const columnHood = kit.hood(stations[6], [0, 0, 0], 0.46, 0.34, 0.36);
    const hoodWall = kit.physical({ color: 0x555e62, roughness: 0.96 });
    const hoodDeck = kit.physical({ color: 0x919a97, roughness: 0.94 });
    columnHood.traverse((o) => {
      if (['hood back', 'hood side'].includes(o.name)) o.material = hoodWall;
      if (['polypropylene deck', 'filter plenum'].includes(o.name)) o.material = hoodDeck;
    });
    box(columnHood, [0.436, 0.009, 0.009], [0, 0.2376, 0.17], kit.use('black'), 'visible raised sash edge');
    addReagents(6, ['6 M HCl', '3 M HCl', 'MQ water'], -0.085);
    const columns = group(stations[6], 'Microcolumn rack');
    focusItems[6] = [columns];
    kit.contact(stations[6], 0, 0, 0.07, 0.048);
    box(columns, [0.105, 0.004, 0.065], [0, 0.002, 0], kit.use('steelBrushed'));
    for (const x of [-0.042, 0.042]) cyl(columns, 0.0018, 0.075, [x, 0.040, -0.018], kit.use('steelPolished'));
    // Holder strip with a real outlet hole rather than a solid bar through the tube.
    const strip = new THREE.Shape(); strip.moveTo(-0.04445, -0.0079375); strip.lineTo(0.04445, -0.0079375); strip.lineTo(0.04445, 0.0079375); strip.lineTo(-0.04445, 0.0079375); strip.closePath();
    for (const x of [-0.025, 0, 0.025]) { const hole = new THREE.Path(); hole.absarc(x, 0, 0.0015, 0, Math.PI * 2, true); strip.holes.push(hole); }
    const stripGeo = new THREE.ExtrudeGeometry(strip, { depth: 0.0015875, bevelEnabled: false, curveSegments: 16 }); stripGeo.rotateX(-Math.PI / 2);
    const stripMesh = new THREE.Mesh(stripGeo, kit.ptfe); stripMesh.position.y = 0.046; columns.add(stripMesh);
    tag(stripMesh, 'PTFE holder strip · representative', '88.9 × 15.875 × 1.5875 mm; outlets pass through the strip.');
    const column = kit.column(columns, [0, 0.033, 0]);
    for (const x of [-0.025, 0.025]) kit.column(columns, [x, 0.033, 0]);
    const receiver = kit.cup(columns, [0, 0.004, 0], 0.006, 0.017);
    const columnWaste = kit.cup(columns, [-0.025, 0.004, 0.027], 0.006, 0.017);
    tag(receiver, 'Pb + U cut', 'After the matrix wash, U and Pb are co-collected and dried with dilute H₃PO₄.');
    tag(columnWaste, 'Matrix waste receiver', 'Kept separate from the purified U + Pb fraction.');
    const eluate = kit.liquid(receiver, 0.0048, 450, 0.001);
    label(6, 'AG1-X8 · 50 µL resin', [0, 0.094, 0], '200–400 mesh · chloride form');

    const filament = buildFilamentAssembly({ config: 'single', compact: true });
    filament.group.position.set(-0.035, 0.008, 0.028); stations[7].add(filament.group);
    registerParts(localEx[7], filament.parts);
    box(stations[7], [0.025, 0.008, 0.022], [-0.035, 0.004, 0.028], kit.use('black'), 'filament loading stand');
    const loadingPipette = kit.pipette(stations[7], [-0.035, 0.021, 0.028], true);
    loadingPipette.group.rotation.z = -1.15;
    const currentSupply = group(stations[7], 'Filament current supply', [-0.20, 0, -0.50]);
    currentSupply.scale.setScalar(4); // 128 × 64 × 96 mm bench enclosure, behind the close-up.
    box(currentSupply, [0.032, 0.016, 0.024], [0, 0.008, 0], kit.physical({ color: 0x555c60, roughness: 0.7 }), 'bench supply casing');
    const currentReadout = kit.display(currentSupply, [-0.003, 0.010, 0.0125], 0.014, '0.00', 3);
    const currentKnob = cyl(currentSupply, 0.0025, 0.002, [0.011, 0.007, 0.013], kit.use('black'), 'current adjustment knob');
    currentKnob.rotation.x = Math.PI / 2;
    const ampUnit = group(currentSupply, 'A display unit', [0.007, 0.010, 0.0134]);
    for (const x of [-0.00065, 0.00065]) box(ampUnit, [0.0003, 0.0026, 0.0002], [x, 0, 0], kit.use('macor'));
    for (const y of [0, 0.0012]) box(ampUnit, [0.0013, 0.00025, 0.0002], [0, y, 0], kit.use('macor'));
    for (const x of [-0.012, 0.012]) {
      const wire = new THREE.LineCurve3(new THREE.Vector3(-0.20 + x * 2, 0.016, -0.448), new THREE.Vector3(-0.035 + x / 5, 0.010, 0.028));
      currentSupply.parent.add(new THREE.Mesh(new THREE.TubeGeometry(wire, 1, 0.0006, 5), kit.use('rubber')));
    }
    tag(currentSupply, 'Filament loading supply · amperes', 'Air dry, then slowly warm to about 2.7 A until H₃PO₄ fumes off and a dull glow appears.');
    // Frame the bead/posts and the fine tip; the supply is a secondary bench object.
    focusItems[7] = [filament.group];
    kit.contact(stations[7], -0.06, 0.028, 0.07, 0.055);
    const loadingDrop = meshDrop(stations[7], kit, 0.00035);
    for (const p of filament.parts) tag(p.obj, p.name, 'Representative single Re filament on two posts through a ceramic/glass header. Load U + Pb together in silica gel + H₃PO₄; air dry, then slowly warm to about 2.7 A.');
    label(7, 'Re ribbon · silica gel + H₃PO₄', [-0.035, 0.035, 0.028], 'single filament · two posts · ceramic bead');
    adopt(filament.group);
    // Filament builders keep their private temperature materials; update the
    // visible clone directly and dispose originals when unloading this scene.
    for (const r of filament.ribbons) kit.own(r.mat);

    const phoenix = buildMethodPhoenix(kit);
    stations[8].add(phoenix.root);
    focusItems[8] = [phoenix.root];
    kit.contact(stations[8], 0, 0, 1.5, 0.65);
    adopt(phoenix.root);
    const sourcePart = phoenix.exploder.parts.find((p) => p.obj === phoenix.features.source);
    const instrumentBox = new THREE.Box3().setFromObject(phoenix.root);
    const instrumentCenter = instrumentBox.getCenter(new THREE.Vector3());
    label(8, 'Isotopx Phoenix X62', [instrumentCenter.x, instrumentBox.max.y + 0.08, instrumentCenter.z], 'cabinet · source · flight tube · magnet · collectors');
    const sourceLabel = label(8, 'Source · filament turret', new THREE.Box3().setFromObject(phoenix.features.turret).getCenter(new THREE.Vector3()).toArray(), 'housing lifted for inspection');
    // Kit materials are shared while building. Isolate them by station before
    // dimming so an inactive station cannot darken an active one's surfaces.
    stations.forEach((station, i) => {
      const clones = adopt(station);
      if (i === 0) furnace.glow = clones.get(furnace.glow);
    });

    const hud = h('div', { class: 'ca-hud' });
    const condition = h('div', { class: 'ca-condition' });
    const scaleText = h('span'), scaleLine = h('span', { class: 'ca-scale-line' });
    hud.append(condition, h('div', { class: 'ca-ruler' }, scaleLine, scaleText), h('small', {}, 'Scale at focus plane'));
    app.viewport.append(hud);

    // Aim below the work so it sits above the caption, including in talk mode.
    // Preserve one physical unit even when a camera spans micrometres or metres.
    const viewAt = (i, point, distance, direction = [0.65, 0.65, 1]) => {
      const center = new THREE.Vector3(...point).add(stations[i].position);
      const dir = new THREE.Vector3(...direction).normalize();
      const target = center.clone(); target.y -= distance * (app.camera.aspect < 0.8 ? 0.12 : 0.09);
      return { position: target.clone().addScaledVector(dir, distance).toArray(), target: target.toArray() };
    };
    const focusBox = (i) => {
      root.updateMatrixWorld(true);
      const bounds = new THREE.Box3();
      for (const item of focusItems[i]) bounds.union(new THREE.Box3().setFromObject(item));
      if (i === 7) {
        // Include the first 12 mm of the real tapered tip, leaving the grip
        // outside this bead/posts close-up. Coordinates remain in metres.
        for (const y of [0, 0.012]) {
          const point = loadingPipette.group.localToWorld(new THREE.Vector3(0, y, 0));
          bounds.expandByPoint(point.clone().addScalar(0.00035));
          bounds.expandByPoint(point.clone().addScalar(-0.00035));
        }
      }
      if (i === 3) bounds.union(new THREE.Box3(new THREE.Vector3(-0.23, 0, -0.145).add(stations[i].position), new THREE.Vector3(0.07, 0.218, 0.08).add(stations[i].position)));
      return bounds;
    };
    const visibleRegion = () => {
      const width = app.viewport.clientWidth, height = app.viewport.clientHeight;
      const top = app.viewport.getBoundingClientRect().top;
      const hudBottom = hud.offsetHeight ? hud.getBoundingClientRect().bottom - top : undefined;
      const caption = app.viewport.querySelector('.method-caption');
      const captionTop = caption?.offsetHeight ? caption.getBoundingClientRect().top - top : undefined;
      return caVisibleRegion(width, height, { hudBottom, captionTop });
    };
    const apparatus = (i) => frameApparatus(focusBox(i), app.viewport.clientWidth, app.viewport.clientHeight, visibleRegion(), i === 8 ? [0.26, 0.45, 1] : i === 6 ? [0.06, 0.25, 1] : i === 7 ? [0.12, 0.12, 1] : [0.25, 0.36, 1]);
    const fly = (camera) => app.flyTo(camera.position, camera.target, 1000);
    const detailView = () => {
      if (active === 8) { showSource(); return; }
      if (active === 7) { fly(viewAt(7, [-0.035, 0.017, 0.028], 0.055)); return; }
      const point = active === 0 ? [0, furnace.shelf + 0.007, -0.03]
        : active === 2 ? [-0.075, 0.057, 0.08]
          : active === 3 ? [0, 0.011, 0] : active === 6 ? [0, 0.061, 0]
            : active === 5 ? [-0.32, 0.05, 0.14] : [-0.080, 0.007, 0.16];
      fly(viewAt(active, point, active === 0 ? 0.090 : active === 6 ? 0.070 : 0.047, [0.5, 1, 1]));
    };
    const grainView = () => {
      const grain = active === 0 ? annealGrain : active === 2 ? rinseGrain : active === 3 ? spiking.grain : vesselViews[active]?.inspection.grain;
      if (!grain) return;
      grainInspect = true;
      if (active === 2) rinseHex.setOpen(true);
      const center = grain.getWorldPosition(new THREE.Vector3()); center.y += 0.0001;
      const local = center.sub(stations[active].position);
      fly(viewAt(active, local.toArray(), 0.0014, [0, 1, 0.12]));
    };
    const inspect = section('Inspect apparatus');
    const overviewBtn = h('button', { class: 'btn', onclick: () => {
      heating = false; sourceOpen = false; sourceAuto = false; grainInspect = false;
      sourceLabel.visible = false;
      const v = vesselViews[active];
      if (v) { v.cell.group.position.copy(v.home); v.oven.group.visible = false; v.oven.door.rotation.y = -1.65; v.inspection.setOpen(1); }
      exploder.set(app.state.explode);
      const camera = apparatus(active);
      app.home = { pos: new THREE.Vector3(...camera.position), target: new THREE.Vector3(...camera.target) };
      condition.textContent = CA_STEPS[active].condition;
      fly(camera);
    } }, 'Apparatus');
    const detailBtn = h('button', { class: 'btn', onclick: detailView }, 'Capsule close-up');
    const grainBtn = h('button', { class: 'btn', onclick: grainView }, 'Grain close-up');
    const heatBtn = h('button', { class: 'btn', onclick: () => {
      heating = true; heatElapsed = 0;
      const v = vesselViews[active];
      v.oven.group.visible = true;
      v.cell.wrench.visible = false;
      const bounds = new THREE.Box3().setFromObject(v.oven.group).union(new THREE.Box3().setFromObject(v.cell.group));
      const camera = frameApparatus(bounds, app.viewport.clientWidth, app.viewport.clientHeight, visibleRegion(), [0.25, 0.35, 1]);
      app.home = { pos: new THREE.Vector3(...camera.position), target: new THREE.Vector3(...camera.target) };
      fly(camera);
      v.inspection.setOpen(0);
    } }, 'Show oven cycle');
    inspect.body.append(h('div', { class: 'btn-row' }, overviewBtn, detailBtn, grainBtn, heatBtn), para('Drag to orbit · scroll or pinch to zoom. Close-ups move the camera; object dimensions stay fixed. Reset view returns to this step.'));

    const sequence = section('Column sequence');
    const table = h('table', { class: 'tbl ca-column-table' });
    const tbody = h('tbody');
    table.append(h('thead', {}, h('tr', {}, ...['Action', 'Reagent', 'Aliquot'].map((text) => h('th', {}, text)))), tbody);
    const columnRows = CA_COLUMN.map((row) => {
      const tr = h('tr', {}, h('td', {}, row.action), h('td', {}, row.reagent), h('td', {}, row.amount));
      tbody.append(tr); return tr;
    });
    sequence.body.append(table, para('Highlighted row runs now. Waste receives cleaning and matrix; the same Pb/U beaker receives both final cuts.'));
    const columnStatus = label(6, 'Waste', [0, 0.032, 0.015], 'clean → equilibrate → load → elute');
    const cutLabel = ctx.label(receiver, 'Pb + U cut', { offset: [0, 0.023, 0], className: 'method-callout' });
    labels.push({ i: 6, lbl: cutLabel });
    let lastColumnRow = -1;
    const matStates = new Map();
    const remember = (mat) => {
      if (!matStates.has(mat)) matStates.set(mat, { color: mat.color?.clone(), opacity: mat.opacity, transparent: mat.transparent, depthWrite: mat.depthWrite });
      return matStates.get(mat);
    };
    const applyFocus = () => {
      stations.forEach((station, i) => {
        station.visible = i === active;
        station.traverse((o) => {
          if (!o.material) return;
          for (const mat of Array.isArray(o.material) ? o.material : [o.material]) {
            // A ghost may have been created from an already dimmed station.
            // Recover its original color before saving the ghost's own opacity.
            const original = o.userData._mat;
            if (original && original !== mat && !matStates.has(mat) && matStates.has(original) && mat.color) mat.color.copy(matStates.get(original).color);
            const saved = remember(mat), on = i === active;
            if (saved.color) mat.color.copy(saved.color).multiplyScalar(on ? 1 : 0.28);
            mat.opacity = saved.opacity * (on ? 1 : 0.12);
            mat.transparent = on ? saved.transparent : true;
            mat.depthWrite = on ? saved.depthWrite : false;
            mat.needsUpdate = true;
          }
        });
      });
      labels.forEach(({ i, lbl }) => { lbl.visible = i === active; });
      sourceLabel.visible = active === 8 && sourceOpen;
    };
    const exploder = { set(t) {
      localEx.forEach((ex, i) => ex.set(vesselViews[i] && !heating && active === i ? Math.max(0.45, t) : t));
      phoenix.exploder.set(t);
    } };
    const focus = (i) => {
      // Reset moved assemblies when leaving a step or returning by deep link.
      heating = false; heatElapsed = 0; active = i; sourceOpen = false; sourceAuto = true; grainInspect = false;
      vesselViews.forEach((v) => { if (!v) return; v.cell.group.position.copy(v.home); v.oven.group.visible = false; v.oven.door.rotation.y = -1.65; v.inspection.setOpen(1); });
      tracerBottle.group.position.set(-0.13, 0.0465, -0.05); tracerBottle.group.rotation.z = 0; tracerBottle.cap.visible = true;
      rinseHex.group.position.set(-0.075, 0.043, 0.08); rinseHex.setOpen(true);
      rinsePipette.group.position.set(-0.075, 0.068, 0.08); rinsePipette.group.visible = true;
      condition.textContent = CA_STEPS[i].condition;
      lastColumnRow = -1;
      sequence.el.hidden = i !== 6;
      detailBtn.textContent = i === 8 ? 'Source / turret' : i === 7 ? 'Filament close-up' : i === 0 ? 'Crucible close-up' : i === 6 ? 'Resin close-up' : 'Capsule close-up';
      grainBtn.hidden = ![0, 1, 2, 4].includes(i); heatBtn.hidden = !vesselViews[i];
      exploder.set(app.state.explode);
      if (vesselViews[i]) {
        vesselViews[i].cell.torque(0, false);
        const key = i === 1 ? 'abrasion' : i === 4 ? 'dissolution' : 'conversion';
        vesselViews[i].oven.readout.set(String(CA_CONDITIONS[key].temperatureC));
      }
      app.select?.(null);
      applyFocus();
      // Tighten shadow bounds around the active apparatus instead of the whole
      // widely spaced workbench; the shell already supplies PMREM and ACES.
      const s = i === 8 ? 3 : i === 0 ? 0.7 : [3, 6, 7].includes(i) ? 0.25 : 1.4;
      const c = new THREE.Vector3(...apparatus(i).target);
      app.sun.position.copy(c).add(new THREE.Vector3(s, s * 2, s)); app.sun.target.position.copy(c);
      app.fill.position.copy(c).add(new THREE.Vector3(-s, s, s * 0.2));
      const sc = app.sun.shadow.camera;
      Object.assign(sc, { left: -s, right: s, top: s, bottom: -s, near: 0.001, far: s * 8 }); sc.updateProjectionMatrix();
    };
    function showSource() {
      sourceOpen = true; sourceAuto = false;
      sourceLabel.visible = true;
      const bounds = new THREE.Box3().setFromObject(phoenix.features.turret).union(new THREE.Box3().setFromObject(phoenix.features.lens));
      fly(frameApparatus(bounds, app.viewport.clientWidth, app.viewport.clientHeight, visibleRegion(), [0.25, 0.75, 1]));
    }
    const steps = CA_STEPS.map((step, i) => ({ ...step, get camera() { return apparatus(i); } }));
    method = createMethod(ctx, { id: 'caidtims', steps, onStep: focus });
    const about = section('About this reconstruction', { open: false });
    about.body.append(note('Preparation conditions follow the Boise State IGL laboratory procedure (unpublished guidebook). Instrument facts link to the public facility pages.'), para('CA = chemical abrasion; ID = isotope dilution; TIMS = thermal ionization mass spectrometry. Motions and elapsed times are accelerated teaching animations.'));
    let lastXray = app.state.xray;
    return {
      root, exploder, scale: 2.5, camera: steps[method.initialStep].camera,
      panel: [method.panel[0], sequence.el, method.panel[1], inspect.el, about.el],
      focusBox, visibleRegion,
      onResize() { if (method) { focus(active); method.refreshCamera(); } },
      onReady() {
        // Sub-millimetre grains require a near plane and orbit limit appropriate
        // to the close-up camera, while instrument dimensions remain metres.
        app.controls.minDistance = 0.0003; app.controls.maxDistance = 15;
        if (app.grid) app.grid.visible = false;
        app.floor.visible = false;
        method.onReady(); focus(active);
      },
      onExplode() { exploder.set(app.state.explode); if (method && !heating) method.refreshCamera(); },
      update(dt) {
        method.update(dt);
        const t = method.elapsed, u = (t % 6) / 6;
        if (lastXray !== app.state.xray) { lastXray = app.state.xray; applyFocus(); }
        if (active === 0) furnace.glow.emissiveIntensity = 0.22 + 0.08 * Math.sin(t * 1.6);
        if (active === 1 && !heating) {
          const cycle = t % 16;
          const tightening = cycle >= 3 && cycle < 9 && app.state.explode === 0;
          if (app.state.explode === 0) {
            const opening = cycle < 3 ? 1 - THREE.MathUtils.smoothstep(cycle, 2, 3) : THREE.MathUtils.smoothstep(cycle, 11, 12);
            localEx[1].set(opening * 0.45);
          }
          const number = vesselViews[1].cell.torque(Math.max(0, cycle - 3) / 6, tightening);
          condition.textContent = CA_STEPS[1].condition + (tightening ? ` · torque screw ${number}/6` : '');
        }
        if (active === 1) {
          const phase = (t % 8) / 8;
          tweezers.position.x = -0.35 + 0.06 * Math.sin(Math.PI * phase) ** 2;
          dishGrain.visible = phase < 0.5;
        }
        if (active === 2) {
          const cycle = t % 18;
          if (!grainInspect) {
            const inBath = THREE.MathUtils.smoothstep(cycle, 3, 4) * (1 - THREE.MathUtils.smoothstep(cycle, 7, 8));
            rinseHex.group.position.set(-0.075 + 0.155 * inBath, 0.043 + 0.022 * inBath, 0.08 - 0.20 * inBath);
            rinseHex.setOpen(cycle < 3 || cycle >= 12);
            rinsePipette.group.visible = cycle < 3 || cycle >= 12;
            const rinsePhase = cycle < 3 ? cycle / 3 : ((cycle - 12) % 2) / 2;
            rinsePipette.group.position.x = -0.075 + 0.13 * Math.sin(Math.PI * rinsePhase) ** 2;
            rinseFill.setLevel(1 - Math.min(0.75, rinsePhase));
          } else rinsePipette.group.visible = false;
        }
        if (active === 3) {
          const phase = (t % 10) / 10;
          const dispensing = phase >= 0.2 && phase < 0.65;
          tracerBottle.cap.visible = !dispensing;
          if (dispensing) {
            const move = THREE.MathUtils.smoothstep(phase, 0.2, 0.3) * (1 - THREE.MathUtils.smoothstep(phase, 0.55, 0.65));
            tracerBottle.group.position.lerpVectors(new THREE.Vector3(-0.13, 0.0465, -0.05), new THREE.Vector3(0.045, 0.10, 0), move);
            tracerBottle.group.rotation.z = 2.65 * move;
          } else {
            tracerBottle.group.position.set(-0.13, 0.0465, -0.05);
            tracerBottle.group.rotation.z = 0;
          }
          // The inverted fine tip sits over, without touching, the open capsule.
          spikeDrop.visible = phase >= 0.3 && phase < 0.55 && (t % 1.4) < 0.5;
          spikeDrop.position.set(0.004, 0.018 + (1 - (t % 1.4) / 0.5) * 0.010, 0);
          const loss = phase < 0.65 ? 0 : 0.01 * THREE.MathUtils.smoothstep(phase, 0.65, 0.82);
          balance.readout.set((loss ? '-' : '') + loss.toFixed(4));
        }
        if (active === 4) {
          const fraction = Math.max(0.001, 1 - u * 1.5);
          dissolution.inspection.grain.scale.setScalar(fraction);
          dissolution.cell.capsules.forEach((c) => c.grain.scale.setScalar(fraction));
          postDissolution.fill.setLevel(1 - u);
        }
        if (active === 5 && !heating) dryCapsule.fill.setLevel(1 - u);
        if (active === 6) {
          const rowIndex = Math.floor((t % 40) / 4), row = CA_COLUMN[rowIndex], drain = (t % 4) / 4;
          column.reservoir.setLevel(1 - drain);
          column.band.position.y = column.profile.top - drain * (column.profile.top - column.profile.bottom);
          receiver.position.x = row.collect ? 0 : 0.025;
          columnWaste.position.set(row.collect ? -0.025 : 0, 0.004, row.collect ? 0.027 : 0);
          eluate.setLevel(row.collect ? (rowIndex === 8 ? 200 * drain : 200 + 250 * drain) / 450 : 0);
          if (lastColumnRow !== rowIndex) {
            lastColumnRow = rowIndex;
            columnRows.forEach((tr, i) => { tr.classList.toggle('active', i === rowIndex); tr.setAttribute('aria-current', i === rowIndex ? 'step' : 'false'); });
            columnStatus.element.innerHTML = row.collect ? 'Pb + U collection' : 'Waste';
            condition.textContent = `${row.action} · ${row.amount} ${row.reagent}`;
          }
        }
        if (active === 7) {
          const f = filament.ribbons[0];
          const cycle = t % 12;
          const current = 2.7 * THREE.MathUtils.smoothstep(cycle, 3, 10);
          currentReadout.set(current.toFixed(2));
          f.top.material.emissive.setRGB(0.75, 0.12, 0.015); f.top.material.emissiveIntensity = current > 2.4 ? 0.65 : 0;
          loadingDrop.position.set(-0.035, 0.021 - Math.min(1, cycle / 1.2) * 0.004, 0.028); loadingDrop.visible = cycle < 1.2;
        }
        if (heating && vesselViews[active]) {
          heatElapsed = Math.min(heatElapsed + dt, 7);
          const v = vesselViews[active], p = THREE.MathUtils.smoothstep(heatElapsed, 1, 4);
          localEx[active].set((1 - THREE.MathUtils.smoothstep(heatElapsed, 0, 1)) * 0.45);
          v.cell.group.position.lerpVectors(v.home, v.dock, p);
          v.oven.door.rotation.y = -1.65 * (1 - THREE.MathUtils.smoothstep(heatElapsed, 4, 5));
          v.inspection.setOpen(0);
          const key = active === 1 ? 'abrasion' : active === 4 ? 'dissolution' : 'conversion';
          const target = CA_CONDITIONS[key].temperatureC;
          const reading = Math.round(target * THREE.MathUtils.smoothstep(heatElapsed, 5, 7));
          v.oven.readout.set(String(target));
          condition.textContent = `${reading} → ${target} °C · ${CA_CONDITIONS[key].duration} · accelerated display`;
        }
        phoenix.exploder.set(app.state.explode);
        if (active === 8) {
          if (sourceAuto && t > 5) showSource();
          if (sourcePart && sourceOpen) sourcePart.obj.position.copy(sourcePart.base).add(new THREE.Vector3(0, 0.4, -0.06));
        }
        const distance = app.camera.position.distanceTo(app.controls.target);
        // Match depth precision to the current zoom instead of retaining a
        // micrometre near plane while looking across the metre-size cabinet.
        app.camera.near = Math.max(0.000001, distance / 500);
        app.camera.far = Math.max(15, distance * 20);
        app.camera.updateProjectionMatrix();
        const ruler = focusRuler(distance, app.camera.fov, app.camera.aspect, app.viewport.clientWidth);
        scaleText.textContent = ruler.label; scaleLine.style.width = `${ruler.pixels}px`;
      },
      dispose() {
        method.dispose(); hud.remove();
        app.controls.removeEventListener('start', stopSourceTour);
        app.sun.shadow.normalBias = previousLighting.normalBias; app.sun.shadow.bias = previousLighting.bias;
        if (app.renderer) app.renderer.toneMappingExposure = previousLighting.exposure;
        app.scene.background = previousLighting.background; app.scene.environmentIntensity = previousLighting.environmentIntensity;
        if (app.hemi) app.hemi.intensity = previousLighting.hemi;
        app.fill.intensity = previousLighting.fill; app.fill.color.copy(previousLighting.fillColor); app.sun.intensity = previousLighting.sun;
        app.floor.visible = true; if (app.grid) app.grid.visible = true;
        const materials = new Set(kit.materials);
        root.traverse((o) => {
          for (const value of [o.material, o.userData._mat]) {
            for (const mat of Array.isArray(value) ? value : value ? [value] : []) materials.add(mat);
          }
        });
        materials.forEach((mat) => mat.dispose());
      },
    };
  },
};

function meshDrop(parent, kit, radius) {
  const drop = new THREE.Mesh(new THREE.SphereGeometry(radius, 10, 8), kit.acid);
  drop.scale.y = 1.3; parent.add(drop); return drop;
}
