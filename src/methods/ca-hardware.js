// All dimensions are metres. These are representative external envelopes and
// teaching cutaways, not pressure-vessel or laboratory fabrication drawings.
import * as THREE from 'three';
import { M } from '../core/materials.js';
import { mesh, roundedBox, rod } from '../core/geom.js';
import { liquidHeight, resinBed } from './caidtims.js';

export function createHardware() {
  const materials = new Set(), stock = new Map();
  const own = (mat) => { materials.add(mat); return mat; };
  const use = (name) => {
    if (!stock.has(name)) stock.set(name, own(M[name]().clone()));
    return stock.get(name);
  };
  const physical = (params) => own(new THREE.MeshPhysicalMaterial(params));
  const pfa = physical({ name: 'translucent PFA', color: 0xdcd9ca, roughness: 0.32, transmission: 0.25, thickness: 0.0006, transparent: true, opacity: 0.82, depthWrite: false });
  const ptfe = physical({ name: 'PTFE', color: 0xe6e4db, roughness: 0.64 });
  const epoxy = physical({ name: 'charcoal epoxy bench', color: 0x25282a, roughness: 0.62, metalness: 0 });
  const polypropylene = physical({ name: 'polypropylene hood deck', color: 0xc7c9c4, roughness: 0.58 });
  const acid = physical({ name: 'colorless acid', color: 0xf0f5f4, roughness: 0.08, transparent: true, opacity: 0.44, depthWrite: false });
  const zircon = physical({ name: 'zircon', color: 0xc6bda2, roughness: 0.18, metalness: 0, transmission: 0.3, thickness: 0.00005 });
  const tag = (obj, name, info = '') => { obj.userData.part = { name, info }; return obj; };
  const group = (parent, name, position = [0, 0, 0]) => {
    const g = new THREE.Group(); g.name = name; g.position.set(...position); parent?.add(g); return g;
  };
  const box = (parent, dims, pos, mat = use('steel'), name = '') => {
    const q = mesh(roundedBox(...dims, Math.min(...dims) * 0.12, 1), mat, { name });
    q.position.set(...pos); parent.add(q); return q;
  };
  const cyl = (parent, radius, height, pos, mat = use('steel'), name = '', rBottom = radius) => {
    const q = mesh(new THREE.CylinderGeometry(radius, rBottom, height, 24), mat, { name });
    q.position.set(...pos); parent.add(q); return q;
  };
  const lathe = (parent, points, mat, name, cut = false) => {
    const q = mesh(new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), 32, cut ? Math.PI * 0.32 : 0, cut ? Math.PI * 1.32 : Math.PI * 2), mat, { name });
    parent.add(q); return q;
  };
  const grain = (parent, pos) => {
    // Square prism with pyramidal terminations: 0.2 mm long, never rescaled.
    const g = group(parent, '0.2 mm zircon (representative)', pos);
    const body = cyl(g, 0.000035, 0.00013, [0, 0.0001, 0], zircon);
    body.geometry.dispose(); body.geometry = new THREE.CylinderGeometry(0.000035, 0.000035, 0.00013, 4);
    for (const sign of [-1, 1]) {
      const tip = mesh(new THREE.ConeGeometry(0.000035, 0.000035, 4), zircon);
      tip.position.y = 0.0001 + sign * 0.0000825; if (sign < 0) tip.rotation.z = Math.PI; g.add(tip);
    }
    tag(g, 'Zircon residue · representative 0.2 mm', 'Sub-millimetre grain at native scale. Camera magnification, rather than an oversized crystal, reveals its prism and terminations.');
    return g;
  };
  const liquid = (parent, radius, volume, bottom, innerRadius = 0) => {
    const g = group(parent, 'liquid meniscus');
    const height = innerRadius ? volume * 1e-9 / (Math.PI * (radius ** 2 - innerRadius ** 2)) : liquidHeight(volume, radius);
    if (innerRadius) lathe(g, [[innerRadius, 0], [radius, 0], [radius, height], [innerRadius, height], [innerRadius, 0]], acid, 'annular moat');
    else cyl(g, radius, height, [0, height / 2, 0], acid);
    // Concave wetting edge, kept small relative to the cylindrical fill height.
    lathe(g, [[radius, height + radius * 0.045], [radius * 0.96, height + radius * 0.025], [radius * 0.8, height], [innerRadius, height]], acid, 'meniscus');
    g.position.y = bottom;
    return { group: g, height, setLevel(f) { g.scale.y = Math.max(0.0001, f); g.visible = f > 0.001; } };
  };
  const cup = (parent, pos, radius = 0.009, height = 0.024, material = pfa) => {
    const g = group(parent, 'clean cup', pos), wall = Math.min(0.001, radius * 0.12);
    lathe(g, [[0, 0], [radius, 0], [radius, height], [radius - wall, height], [radius - wall, wall], [0, wall]], material, 'cup wall and floor');
    return g;
  };
  const capsule = (parent, pos, volume = 120, hasGrain = true) => {
    const g = group(parent, 'PFA microcapsule', pos);
    tag(g, 'PFA microcapsule · approximately 300 µL', '300 µL Savillex PFA microcapsule; representative exterior with a screw cap.');
    lathe(g, [[0, 0], [0.0038, 0], [0.0038, 0.009], [0.00355, 0.010], [0.0032, 0.010], [0.0032, 0.0007], [0, 0.0007]], pfa, 'capsule body');
    for (let i = 0; i < 3; i++) {
      const q = mesh(new THREE.TorusGeometry(0.0036, 0.00012, 4, 24), ptfe); q.rotation.x = Math.PI / 2; q.position.y = 0.0085 + i * 0.0005; g.add(q);
    }
    const cap = group(g, 'screw cap');
    lathe(cap, [[0.00365, 0.0094], [0.0041, 0.0094], [0.0041, 0.013], [0, 0.013], [0, 0.0123], [0.00365, 0.0123], [0.00365, 0.0094]], ptfe, 'hollow cap');
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      cyl(cap, 0.00013, 0.0026, [Math.sin(a) * 0.0041, 0.0112, Math.cos(a) * 0.0041], ptfe);
    }
    const fill = liquid(g, 0.00314, volume, 0.0007);
    const crystal = hasGrain ? grain(g, [0, 0.00072, 0]) : null;
    const setOpen = (amount) => { cap.position.set(amount * 0.008, amount * 0.008, 0); cap.rotation.y = amount * Math.PI * 2; };
    setOpen(1);
    return { group: g, cap, fill, grain: crystal, setOpen };
  };
  const pipette = (parent, pos, small = false) => {
    const g = group(parent, 'micropipette', pos);
    tag(g, 'Micropipette and gel-loading tip', 'Representative handheld pipette. Grain transfer uses approximately 7 µL through a fine gel-loading tip.');
    // Origin at tip outlet, axis along Y.
    lathe(g, [[0.00016, 0], [0.0003, 0.012], [0.0024, 0.032], [0.0027, 0.035], [0.0018, 0.035], [0.0001, 0]], pfa, 'tapered pipette tip');
    cyl(g, 0.002, 0.025, [0, 0.0475, 0], use('steelPolished'));
    cyl(g, 0.007, 0.09, [0, 0.105, 0], use('macor'), 'pipette grip');
    box(g, [0.005, 0.022, 0.001], [0, 0.11, 0.0068], use('black'), 'volume window');
    cyl(g, 0.003, 0.025, [0, 0.164, 0], use('steel'));
    const plunger = cyl(g, 0.007, 0.004, [0, 0.178, 0], use('black'), 'plunger');
    box(g, [0.008, 0.006, 0.004], [0.007, 0.145, 0], use('macor'), 'finger rest');
    if (small) g.rotation.z = -0.18;
    return { group: g, plunger };
  };
  const display = (parent, pos, width, value = '120', digits = value.length) => {
    const g = group(parent, 'digital readout', pos), height = width / digits * 1.7;
    box(g, [width, height, 0.001], [0, 0, 0], use('black'));
    const red = own(new THREE.MeshBasicMaterial({ name: 'red controller digits', color: 0xe95b45, toneMapped: false }));
    const maps = { '0': 'abcdef', '1': 'bc', '2': 'abdeg', '3': 'abcdg', '4': 'bcfg', '5': 'acdfg', '6': 'acdefg', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg', '-': 'g' };
    const cells = [], cw = width / digits * 0.7, ch = height * 0.72, thick = cw * 0.14;
    for (let i = 0; i < digits; i++) {
      const x = (i - (digits - 1) / 2) * width / digits, segs = {};
      for (const [name, xoff, yoff, vertical] of [['a', 0, 0.5, false], ['b', 0.5, 0.25, true], ['c', 0.5, -0.25, true], ['d', 0, -0.5, false], ['e', -0.5, -0.25, true], ['f', -0.5, 0.25, true], ['g', 0, 0, false]])
        segs[name] = box(g, vertical ? [thick, ch * 0.43, 0.0001] : [cw * 0.85, thick, 0.0001], [x + xoff * cw, yoff * ch, 0.0006], red);
      segs.dot = box(g, [thick, thick, 0.0001], [x + cw * 0.68, -ch * 0.5, 0.0006], red);
      cells.push(segs);
    }
    let previous;
    const set = (text) => {
      if (text === previous) return; previous = text; g.userData.displayValue = String(text);
      const chars = [];
      for (const c of String(text)) { if (c === '.' && chars.length) chars.at(-1).dot = true; else chars.push({ c, dot: false }); }
      const padded = Array(Math.max(0, digits - chars.length)).fill({ c: ' ', dot: false }).concat(chars);
      cells.forEach((segs, i) => Object.entries(segs).forEach(([key, obj]) => { obj.visible = key === 'dot' ? !!padded[i]?.dot : (maps[padded[i]?.c] || '').includes(key); }));
    };
    set(value); return { group: g, set };
  };
  const hexBeaker = (parent, pos) => {
    const g = group(parent, '3 mL PFA hex beaker', pos);
    lathe(g, [[0, 0], [0.004, 0.0006], [0.007, 0.002], [0.0092, 0.005], [0.0092, 0.0192], [0.0082, 0.0192], [0.0082, 0.0055], [0.0065, 0.0035], [0.003, 0.002], [0, 0.002]], pfa, 'round-bottom hex beaker');
    const cap = group(g, 'hexagonal screw cap');
    const capMesh = mesh(new THREE.CylinderGeometry(0.0105, 0.0105, 0.006, 6), ptfe); capMesh.position.y = 0.022; cap.add(capMesh);
    cap.position.set(0.024, -0.019, 0);
    tag(g, '3 mL Savillex PFA hex beaker', 'Round-bottom beaker with a hexagonal screw cap. Representative exterior.');
    return { group: g, cap, setOpen(open) { cap.position.set(open ? 0.024 : 0, open ? -0.019 : 0, 0); } };
  };
  const dropper = (parent, pos, reagent, fine = false) => {
    const g = group(parent, reagent + ' dropper bottle', pos);
    lathe(g, [[0, 0], [0.016, 0], [0.017, 0.004], [0.017, 0.047], [0.010, 0.055], [0.006, 0.055], [0.006, 0.052], [0.015, 0.045], [0.015, 0.002], [0, 0.002]], pfa, '30 mL Teflon bottle');
    cyl(g, 0.006, 0.007, [0, 0.057, 0], ptfe, 'threaded neck');
    lathe(g, fine ? [[0.004, 0.06], [0.0012, 0.065], [0.0004, 0.086], [0.00015, 0.086], [0.0007, 0.065], [0.003, 0.06]] : [[0.004, 0.06], [0.0008, 0.072], [0.0003, 0.072], [0.003, 0.06]], pfa, fine ? 'fine spaghetti tip' : 'dropper tip');
    const cap = group(g, 'protective cap');
    cyl(cap, 0.007, fine ? 0.031 : 0.018, [0, fine ? 0.074 : 0.068, 0], ptfe);
    box(g, [0.025, 0.019, 0.0004], [0, 0.027, 0.017], polypropylene, 'reagent label');
    tag(g, reagent + ' · 30 mL Teflon bottle', fine ? 'Capped until dispensing; 2–3 micro-drops (~0.01 g) delivered without touching the capsule. Mass measured by bottle reweighing.' : 'Approximately 30 µL per drop. ' + reagent + '.');
    return { group: g, cap };
  };
  const balance = (parent, pos) => {
    const g = group(parent, 'Analytical balance', pos);
    box(g, [0.18, 0.035, 0.22], [0, 0.0175, 0], use('panel'));
    const glass = use('glass');
    for (const x of [-0.082, 0.082]) box(g, [0.002, 0.18, 0.16], [x, 0.125, -0.017], glass, 'draft shield side');
    box(g, [0.166, 0.18, 0.002], [0, 0.125, -0.097], glass, 'draft shield back');
    box(g, [0.17, 0.002, 0.164], [0, 0.215, -0.017], glass, 'draft shield top');
    for (const x of [-0.085, 0.085]) for (const z of [-0.10, 0.065]) box(g, [0.003, 0.18, 0.003], [x, 0.125, z], use('steelPolished'));
    cyl(g, 0.035, 0.003, [0, 0.045, -0.015], use('steelPolished'), 'weighing pan');
    box(g, [0.080, 0.18, 0.002], [-0.042, 0.125, 0.067], glass, 'draft shield fixed front');
    box(g, [0.080, 0.18, 0.002], [0.122, 0.125, 0.069], glass, 'draft shield sliding door, open');
    const readout = display(g, [0, 0.018, 0.111], 0.085, '0.0000', 6);
    tag(g, 'Analytical balance · mass by difference', 'Weigh the capped spike bottle, dispense above the capsule, then reweigh. Display is an illustrative tare-relative change in grams.');
    return { group: g, readout, pan: [0, 0.0465, -0.015] };
  };
  const hood = (parent, pos, width = 0.5, depth = 0.35, height = 0.42) => {
    const g = group(parent, 'Laminar-flow hood', pos);
    box(g, [width, 0.012, depth], [0, -0.006, 0], polypropylene, 'polypropylene deck');
    box(g, [width, height, 0.012], [0, height / 2, -depth / 2], polypropylene, 'hood back');
    for (const x of [-1, 1]) box(g, [0.012, height, depth], [x * width / 2, height / 2, 0], polypropylene, 'hood side');
    box(g, [width, 0.055, depth], [0, height, 0], polypropylene, 'filter plenum');
    box(g, [width - 0.024, height * 0.28, 0.002], [0, height * 0.8, depth / 2], use('glass'), 'raised sash');
    tag(g, 'Laminar-flow hood', 'Representative polypropylene deck and raised sash.');
    return g;
  };
  const contact = (parent, x, z, rx, rz) => {
    const g = group(parent, 'soft contact shadow', [x, 0.00015, z]);
    for (let i = 0; i < 6; i++) {
      const mat = own(new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.025 + i * 0.008, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }));
      const q = new THREE.Mesh(new THREE.CircleGeometry(1 - i * 0.105, 32), mat); q.rotation.x = -Math.PI / 2; q.scale.set(rx, rz, 1); q.position.y = i * 0.000002; g.add(q);
    }
    return g;
  };
  const heater = (parent, pos, furnace = false) => {
    const g = group(parent, furnace ? 'Muffle furnace' : 'Laboratory oven', pos);
    const [w, d, hgt] = furnace ? [0.23, 0.33, 0.36] : [0.83, 0.75, 0.72];
    const bottom = furnace ? 0.105 : 0.10, wall = furnace ? 0.036 : 0.055;
    const body = group(g, 'heater casing'); body.userData.shell = true;
    const paint = physical({ name: 'neutral oven enamel', color: 0xbfc2be, roughness: 0.42, metalness: 0.1 }), lining = furnace ? physical({ color: 0xd3c5af, roughness: 0.95 }) : use('steelBrushed');
    box(body, [w, bottom, d], [0, bottom / 2, 0], paint);
    box(body, [w, wall, d], [0, hgt - wall / 2, 0], paint);
    for (const side of [-1, 1]) box(body, [wall, hgt - bottom - wall, d], [side * (w - wall) / 2, (hgt + bottom - wall) / 2, 0], paint);
    box(body, [w - wall * 2, hgt - bottom - wall, wall], [0, (hgt + bottom - wall) / 2, -d / 2 + wall / 2], paint);
    for (const side of [-1, 1]) box(g, [0.008, hgt - bottom - wall * 2, d - wall * 2], [side * (w / 2 - wall - 0.004), (hgt + bottom) / 2, 0], lining);
    box(g, [w - wall * 2, 0.012, d - wall * 2], [0, bottom + 0.006, 0], lining, 'chamber hearth');
    box(g, [w - wall * 2, hgt - bottom - wall * 2, 0.01], [0, (hgt + bottom) / 2, -d / 2 + wall], lining);
    const door = group(g, 'hinged door', [-w / 2, bottom, d / 2]); door.userData.shell = true;
    box(door, [w, hgt - bottom, 0.025], [w / 2, (hgt - bottom) / 2, 0], paint);
    box(door, [w - wall * 2, hgt - bottom - wall * 2, furnace ? 0.035 : 0.01], [w / 2, (hgt - bottom) / 2, -0.028], lining, 'door insulation');
    box(door, [0.012, hgt * 0.22, 0.025], [w - 0.02, (hgt - bottom) * 0.55, 0.03], use('black'), 'door handle');
    for (const y of [bottom + 0.025, hgt - 0.025]) cyl(g, 0.006, 0.02, [-w / 2, y, d / 2], use('steel'), 'hinge');
    door.rotation.y = -1.65;
    const readout = display(g, [-w * 0.16, bottom * 0.48, d / 2 + 0.002], w * 0.34, furnace ? '900' : '190');
    cyl(g, 0.008, 0.007, [w * 0.3, bottom * 0.48, d / 2 + 0.005], use('black'), 'controller knob').rotation.x = Math.PI / 2;
    for (const x of [-1, 1]) for (const z of [-1, 1]) box(g, [0.025, 0.015, 0.025], [x * (w / 2 - 0.025), -0.0075, z * (d / 2 - 0.025)], use('rubber'));
    let glow = null;
    if (furnace) {
      glow = physical({ color: 0x4c3329, roughness: 0.9, emissive: 0xd97132, emissiveIntensity: 0.25 });
      for (const side of [-1, 1]) for (let i = 0; i < 5; i++) {
        const x = side * (w / 2 - wall - 0.009), y = bottom + 0.025 + i * 0.033;
        g.add(rod(new THREE.Vector3(x, y, -0.10), new THREE.Vector3(x, y, 0.09), 0.0018, glow));
      }
    } else {
      for (const y of [bottom + 0.028, bottom + 0.25]) {
        box(g, [w - wall * 2 - 0.02, 0.003, d - wall * 2 - 0.02], [0, y, 0], use('steel'), 'oven shelf');
        for (let i = 0; i < 14; i++) box(g, [0.002, 0.002, d - wall * 2], [(i - 6.5) * 0.038, y + 0.003, 0], use('steelPolished'));
      }
      for (let i = 0; i < 8; i++) box(g, [0.11, 0.006, 0.002], [w * 0.3, bottom + 0.15 + i * 0.023, -d / 2 + wall + 0.006], use('black'), 'air return');
    }
    tag(g, furnace ? 'Muffle furnace · representative geometry' : 'Laboratory oven · representative geometry', furnace ? '230 × 330 × 360 mm exterior; insulating brick chamber, resistance elements and controller. Installed make is unverified.' : '830 × 750 × 720 mm exterior; insulated casing, shelves, air return, hinges and latch. Installed make is unverified.');
    return { group: g, door, glow, readout, shelf: bottom + (furnace ? 0.012 : 0.033), size: [w, hgt, d] };
  };
  const vessel = (parent, pos, ex, volume = 120) => {
    const g = group(parent, 'Parr-style vessel', pos);
    const jacket = lathe(g, [[0.043, 0.008], [0.04725, 0.008], [0.04725, 0.126], [0.029, 0.126], [0.029, 0.008]], use('steelBrushed'), 'steel jacket cutaway', true);
    const liner = lathe(g, [[0, 0.012], [0.027, 0.012], [0.027, 0.1066], [0.02225, 0.1066], [0.02225, 0.024], [0, 0.024]], ptfe, 'PTFE liner cutaway', true);
    const moat = liquid(g, 0.022, 7000, 0.024, 0.0174);
    liner.add(moat.group);
    tag(moat.group, '7 mL moat acid', '29 M HF during abrasion and dissolution; 6 M HCl during conversion. The cutaway exposes the moat.');
    const carrier = group(g, 'PTFE capsule carrier', [0, 0.025, 0]);
    const stem = box(carrier, [0.00635, 0.074, 0.012], [0, 0.037, 0], ptfe);
    tag(stem, 'PTFE carrier stem · representative', '12 × 6.35 × 74 mm stem with three Ø34 × 9.525 mm holder levels. Carrier pockets and capsule silhouettes are representative.');
    const capsules = [];
    for (let tier = 0; tier < 3; tier++) {
      const shape = new THREE.Shape(); shape.absarc(0, 0, 0.017, 0, Math.PI * 2, false);
      const hole = new THREE.Path(); hole.moveTo(-0.0033, -0.0061); hole.lineTo(-0.0033, 0.0061); hole.lineTo(0.0033, 0.0061); hole.lineTo(0.0033, -0.0061); hole.closePath(); shape.holes.push(hole);
      const positions = [];
      for (let i = 0; i < 5; i++) {
        const a = (18 + i * 72) * Math.PI / 180, r = 0.0118;
        const x = Math.cos(a) * r, z = Math.sin(a) * r;
        const h = new THREE.Path(); h.absarc(x, z, 0.004, 0, Math.PI * 2, true); shape.holes.push(h); positions.push([x, z]);
      }
      const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.009525, bevelEnabled: false, curveSegments: 16 }); geo.rotateX(-Math.PI / 2);
      const puck = mesh(geo, ptfe); puck.position.y = tier * 0.022025; carrier.add(puck);
      for (const [x, z] of positions) {
        const c = capsule(carrier, [x, tier * 0.022025 + 0.003025, -z], volume); c.setOpen(0); capsules.push(c);
      }
    }
    const lid = group(g, 'six-screw jacket cap');
    cyl(lid, 0.04725, 0.025, [0, 0.1371, 0], use('steelBrushed'));
    const screws = [];
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3, x = Math.sin(a) * 0.036, z = Math.cos(a) * 0.036;
      const screw = group(lid, 'Cap screw ' + (i + 1), [x, 0.1496, z]);
      const head = mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.005, 6), use('steelPolished')); screw.add(head);
      cyl(screw, 0.0025, 0.010, [0, -0.006, 0], use('steel'));
      screws.push(screw);
    }
    const linerCap = group(g, 'PTFE liner screw cap');
    cyl(linerCap, 0.028, 0.009, [0, 0.1111, 0], ptfe);
    const bottom = cyl(g, 0.043, 0.008, [0, 0.004, 0], use('steelBrushed'), 'loose bottom plate');
    const wrench = group(g, 'Torque wrench');
    const head = mesh(new THREE.TorusGeometry(0.005, 0.0016, 6, 20), use('steelPolished')); head.rotation.x = Math.PI / 2; wrench.add(head);
    box(wrench, [0.006, 0.003, 0.074], [0, 0, 0.040], use('steelPolished'), 'torque wrench shaft');
    box(wrench, [0.009, 0.009, 0.035], [0, 0, 0.091], use('black'), 'torque wrench grip');
    const star = [0, 3, 1, 4, 2, 5];
    const torque = (phase, enabled = true) => {
      wrench.visible = enabled;
      g.updateWorldMatrix(true, true);
      const slot = Math.floor(phase * 6) % 6, screw = screws[star[slot]];
      const point = screw.getWorldPosition(new THREE.Vector3()); g.worldToLocal(point);
      wrench.position.copy(point); wrench.position.y += 0.005;
      wrench.rotation.y = Math.PI + Math.sin(phase * 12 * Math.PI) * 0.35;
      screws.forEach((s, i) => { s.rotation.y = i === star[slot] ? Math.sin(phase * 12 * Math.PI) * 0.35 : 0; });
      return star[slot] + 1;
    };
    ex.add(jacket, [-0.060, 0, 0], { name: 'Steel pressure jacket · representative cutaway', info: 'Parr 4748 catalog envelope: 94.5 mm maximum OD, 152.1 mm overall height; representative six-screw closure.', shell: true, order: 0 });
    ex.add(liner, [0.040, 0, 0], { name: 'PTFE liner', info: 'Representative liner with 44.5 mm bore and 82.6 mm interior depth; 7 mL moat.', order: 0.2 });
    ex.add(lid, [-0.020, 0.060, 0], { name: 'Six-screw cap', info: 'Alternating star-pattern tightening: 1–4–2–5–3–6.', shell: true, order: 0.05 });
    ex.add(linerCap, [0.040, 0.045, 0], { name: 'Teflon liner screw cap', info: 'Cap the liner before placing it in the jacket.', order: 0.12 });
    ex.add(bottom, [-0.065, 0, 0], { name: 'Loose bottom plate', info: 'Bottom plate remains loose during jacket loading.', order: 0 });
    return { group: g, carrier, lid, linerCap, bottom, capsules, liner, jacket, moat, wrench, screws, torque };
  };
  const hotplate = (parent, pos) => {
    const g = group(parent, 'dry-down hotplate', pos);
    box(g, [0.18, 0.035, 0.14], [0, 0.0175, 0], use('macor'));
    box(g, [0.17, 0.008, 0.13], [0, 0.039, 0], use('graphite'));
    display(g, [-0.038, 0.019, 0.072], 0.045, '120');
    cyl(g, 0.008, 0.007, [0.049, 0.018, 0.073], use('black')).rotation.x = Math.PI / 2;
    tag(g, 'Hotplate · representative geometry', '120 °C hotplate for drying, rinsing and capsule cleaning. Representative geometry.');
    return g;
  };
  const column = (parent, pos) => {
    const g = group(parent, 'formed PTFE microcolumn', pos);
    lathe(g, [[0.0009, 0], [0.00115, 0], [0.00115, 0.01605], [0.00511, 0.01905], [0.00511, 0.03175], [0.00485, 0.03175], [0.00485, 0.01915], [0.0009, 0.01615], [0.0009, 0]], pfa, 'formed column and reservoir');
    const resin = physical({ color: 0xc6b28d, roughness: 0.85, transparent: true, opacity: 0.72 });
    const profile = resinBed(50);
    const points = [[0, profile.bottom], [profile.radius, profile.bottom]];
    if (profile.top > profile.shoulder) points.push([profile.radius, profile.shoulder]);
    points.push([profile.surfaceRadius, profile.top], [profile.surfaceRadius * 0.7, profile.top + 0.00015], [0, profile.top + 0.00022]);
    const bed = lathe(g, points, resin, '50 µL resin bed');
    cyl(g, profile.radius, 0.0005, [0, profile.bottom - 0.00025, 0], ptfe, 'porous frit');
    tag(g, 'AG1-X8 microcolumn · 50 µL bed', '50 µL AG1-X8, 200–400 mesh, chloride form, water slurry with a convex-up surface. Representative formed-PTFE column geometry.');
    const band = cyl(g, profile.radius * 0.99, 0.0006, [0, profile.top, 0], physical({ color: 0x95877b, transparent: true, opacity: 0.6 }), 'schematic elution band');
    const reservoir = liquid(g, 0.0047, 600, 0.020);
    return { group: g, band, bed, profile, reservoir };
  };
  return { materials, own, use, physical, pfa, ptfe, acid, epoxy, polypropylene, display, hexBeaker, dropper, balance, hood, contact, tag, group, box, cyl, grain, liquid, cup, capsule, pipette, heater, vessel, hotplate, column };
}
