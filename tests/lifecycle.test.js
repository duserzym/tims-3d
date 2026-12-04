import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { App } from '../src/core/app.js';
import { createMethod } from '../src/core/method.js';
import fractionation from '../src/scenes/fractionation.js';
import { projectBox } from '../src/methods/ca-framing.js';
import caidtims from '../src/scenes/caidtims.js';

// Exercise real scene creation and the shell lifecycle without a GPU or browser.
vi.mock('../src/core/chart.js', () => ({ Chart: class {
  constructor() { this.o = {}; this.wrap = new TestNode(); this.canvas = new TestNode(); }
  setOptions(o) { Object.assign(this.o, o); } setSeries() {} setMarks() {} draw() {} dispose() {}
} }));

class TestNode {
  constructor() {
    this.children = []; this.style = { setProperty() {} }; this.dataset = {};
    this.clientWidth = 900; this.clientHeight = 700; this.firstChild = { textContent: "" };
    const classes = new Set();
    this.classList = { add: (...a) => a.forEach((v) => classes.add(v)), remove: (...a) => a.forEach((v) => classes.delete(v)), contains: (v) => classes.has(v), toggle: (v, force) => { const on = force ?? !classes.has(v); if (on) classes.add(v); else classes.delete(v); return on; } };
  }
  append(...nodes) { this.children.push(...nodes); } prepend(...nodes) { this.children.unshift(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; } remove() {}
  setAttribute() {} addEventListener() {} removeEventListener() {}
  getContext() { return { createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }; }
  getBoundingClientRect() { return { left: 0, top: 0, right: 1512, bottom: 982, width: 1512, height: 982 }; }
  querySelector(selector) { return selector === 'small' ? new TestNode() : null; } querySelectorAll() { return []; }
}

function shell(aspect = 876 / 924) {
  const app = Object.create(App.prototype);
  const camera = new THREE.PerspectiveCamera(40, aspect, 0.01, 100);
  Object.assign(app, {
    camera, controls: new OrbitControls(camera), viewport: new TestNode(), panelEl: new TestNode(),
    scene: new THREE.Scene(), floor: new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial()),
    sun: new THREE.DirectionalLight(), fill: new THREE.DirectionalLight(),
    hoverBox: { visible: false }, selBox: { visible: false },
    state: { labels: true, xray: false, beams: true, bloom: false, explode: 0, animate: false }, ghostCache: new WeakMap(),
    setLoading: vi.fn(), render: vi.fn(), _loadToken: 1, _baseFov: 40,
    label(obj, text) { const label = new THREE.Object3D(); label.element = new TestNode(); label.element.innerHTML = text; obj.add(label); return label; },
  });
  app.viewport.clientWidth = aspect < 0.8 ? 375 : 876;
  app.viewport.clientHeight = aspect < 0.8 ? 704 : 924;
  return app;
}

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.stubGlobal('Node', TestNode); vi.stubGlobal('Element', TestNode);
  vi.stubGlobal('document', { createElement: () => new TestNode(), createTextNode: (s) => s, documentElement: new TestNode() });
  vi.stubGlobal('window', { addEventListener() {}, removeEventListener() {} });
  vi.stubGlobal('history', { replaceState() {} });
});
afterEach(() => vi.unstubAllGlobals());

const starts = [fractionation, caidtims].flatMap((scene) => Array.from({ length: scene.id === 'fractionation' ? 5 : 9 }, (_, i) => [876 / 924, 375 / 704].map((aspect) => ({ scene, id: scene.id, step: i + 1, aspect })))).flat();
describe('fresh method deep links', () => {
  it.each(starts)('initializes $id step $step at aspect $aspect before readiness', async ({ scene, step, aspect }) => {
    vi.stubGlobal('location', { hash: `#scene=${scene.id}&step=${step}` });
    const app = shell(aspect);
    expect(await app._loadScene(scene, {}, 1)).toBe(true);
    expect(app.methodController.id).toBe(scene.id);
    expect(app._fly).toBeNull();
    expect(app.camera.position.distanceTo(app.home.pos)).toBeLessThan(1e-10);
    expect(app.controls.target.distanceTo(app.home.target)).toBeLessThan(1e-10);
    expect(app.camera.position.toArray().every(Number.isFinite)).toBe(true);
    const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(app.camera.projectionMatrix, app.camera.matrixWorldInverse));
    const visible = [];
    app.current.root.traverseVisible((o) => { if (o.isMesh && frustum.intersectsObject(o)) visible.push(o); });
    expect(visible.length).toBeGreaterThan(0);
    if (scene.id === 'caidtims') {
      const station = app.current.root.children.filter((o) => o.isGroup)[step - 1];
      const apparatus = [];
      station.traverseVisible((o) => {
        if (o.isMesh && o.getWorldPosition(new THREE.Vector3()).y > station.position.y + 0.0001 && frustum.intersectsObject(o)) apparatus.push(o);
      });
      expect(apparatus.length).toBeGreaterThan(0);
    } else if (step === 1) {
      let emitter;
      app.current.root.traverse((o) => { if (o.userData.part?.name === 'Silica-gel emitter bead') emitter = o; });
      expect(emitter).toBeDefined();
      expect(frustum.intersectsObject(emitter)).toBe(true);
    }
    expect(app.render).toHaveBeenCalledOnce();
    expect(app.setLoading).toHaveBeenLastCalledWith(null);
    app.unloadScene();
  });

  it('Reset follows the currently selected deep-linked step', async () => {
    vi.stubGlobal('location', { hash: '#scene=fractionation&step=1' });
    const app = shell();
    await app._loadScene(fractionation, {}, 1);
    const first = app.home.pos.clone();
    location.hash = '#scene=fractionation&step=5';
    app.methodController.setFromHash();
    expect(app.home.pos.distanceTo(first)).toBeGreaterThan(0);
    app.resetView();
    expect(app._fly).toBeNull();
    expect(app.camera.position.distanceTo(app.home.pos)).toBeLessThan(1e-10);
    app.unloadScene();
  });

  it.each([4, 5])('keeps step %s focus above the mobile chart card', async (step) => {
    vi.stubGlobal('location', { hash: `#scene=fractionation&step=${step}` });
    const app = shell(375 / 704);
    await app._loadScene(fractionation, {}, 1);
    const corners = step === 4 ? [[0, 0.009, 0]] : [0.0155, 0.0285].flatMap((x) => [0, 0.0075].flatMap((y) => [-0.0045, -0.0035].map((z) => [x, y, z])));
    for (const point of corners) {
      const projected = new THREE.Vector3(...point).project(app.camera);
      const y = (1 - projected.y) * 704 / 2;
      expect(y).toBeGreaterThan(0);
      expect(y).toBeLessThan(230);
      expect(Math.abs(projected.x)).toBeLessThan(1);
    }
    app.unloadScene();
  });

  it('preserves horizontal framing in the 375 × 704 mobile canvas', async () => {
    vi.stubGlobal('location', { hash: '#scene=fractionation&step=1' });
    const app = shell(375 / 704);
    await app._loadScene(fractionation, {}, 1);
    const horizontal = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(app.camera.fov / 2)) * app.camera.aspect);
    expect(THREE.MathUtils.radToDeg(horizontal)).toBeCloseTo(40, 9);
    expect(app.render).toHaveBeenCalledOnce();
    app.unloadScene();
  });
});

describe('responsive method camera', () => {
  it('refreshes the current camera and Reset pose without restarting its cycle', () => {
    vi.stubGlobal('location', { hash: '#scene=example&step=1' });
    const app = shell();
    let position = [1, 2, 3], target = [0, 0, 0];
    const method = createMethod({ app }, { id: 'example', steps: [{ title: 'Example', caption: '', camera: { get position() { return position; }, get target() { return target; } } }] });
    method.onReady(); method.update(5);
    position = [2, 3, 4]; target = [0.5, 0.5, 0.5];
    method.refreshCamera();
    expect(method.elapsed).toBe(5); expect(method.step).toBe(0);
    expect(app.home.pos.toArray()).toEqual(position);
    expect(app.home.target.toArray()).toEqual(target);
    expect(app.camera.position.distanceTo(app.home.pos)).toBeLessThan(1e-10);
    expect(app._fly).toBeNull();
    method.dispose();
  });
});

describe('shared scene readiness', () => {
  it('installs an ordinary scene camera without requiring an animation frame', async () => {
    const app = shell();
    const root = new THREE.Group(); root.add(new THREE.Mesh(new THREE.BoxGeometry()));
    const scene = { title: 'Example', create: async () => ({ root, camera: { position: [3, 2, 4], target: [0, 0, 0] } }) };
    expect(await app._loadScene(scene, {}, 1)).toBe(true);
    expect(app.camera.position.toArray()).toEqual([3, 2, 4]);
    expect(app.render).toHaveBeenCalledOnce();
    app.unloadScene();
  });

  it('clears loading and disposes a scene when readiness throws', async () => {
    const app = shell(); const dispose = vi.fn();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const scene = { title: 'Example', create: async () => ({ root: new THREE.Group(), scale: 1, dispose, onReady() { throw new Error('readiness failed'); } }) };
    expect(await app._loadScene(scene, {}, 1)).toBe(false);
    expect(app.current).toBeNull(); expect(dispose).toHaveBeenCalledOnce();
    expect(app.setLoading).toHaveBeenLastCalledWith(null);
    error.mockRestore();
  });
});

describe('real-scale CA-ID-TIMS isolation and inspection', () => {
  it('keeps active materials bright across step changes and X-ray toggles', async () => {
    vi.stubGlobal('location', { hash: '#scene=caidtims&step=1' });
    const app = shell(); await app._loadScene(caidtims, {}, 1);
    const stations = app.current.root.children;
    const firstPaint = stations[0].getObjectByName('heater casing').children[0];
    const firstColor = firstPaint.material.color.clone();
    const bench = stations[0].children[0].material;
    expect(bench).not.toBe(stations[1].children[0].material);
    location.hash = '#scene=caidtims&step=2'; app.methodController.setFromHash();
    expect(firstPaint.material.color.r).toBeLessThan(firstColor.r);
    app.setXray(true); app.current.update(0);
    location.hash = '#scene=caidtims&step=1'; app.methodController.setFromHash();
    expect(firstPaint.material.color.getHex()).toBe(firstColor.getHex());
    expect(firstPaint.material.opacity).toBeCloseTo(0.14, 10);
    app.setXray(false); app.current.update(0);
    expect(firstPaint.material.color.getHex()).toBe(firstColor.getHex());
    expect(firstPaint.material.opacity).toBe(1);
    app.unloadScene();
  });
  it('opens the actual Phoenix source after the exterior view and yields to orbit input', async () => {
    vi.stubGlobal('location', { hash: '#scene=caidtims&step=9' });
    const app = shell(); await app._loadScene(caidtims, {}, 1);
    let source;
    app.current.root.traverse((o) => { if (o.userData.part?.name === 'Phoenix X62 · source housing') source = o; });
    expect(source).toBeDefined(); const base = source.position.clone();
    app.current.update(5.1);
    expect(source.position.y - base.y).toBeCloseTo(0.4, 8);
    expect(app._fly).not.toBeNull();
    app.current.update(1);
    expect(source.position.y - base.y).toBeCloseTo(0.4, 8); // no accumulating offset
    location.hash = '#scene=caidtims&step=9'; app.methodController.setFromHash();
    app.controls.dispatchEvent({ type: 'start' }); app._fly = null;
    app.current.update(6);
    expect(source.position.distanceTo(base)).toBeLessThan(1e-10);
    expect(app._fly).toBeNull();
    app.unloadScene();
  });
  it('uses zoom-appropriate depth precision and restores shared shadow settings', async () => {
    vi.stubGlobal('location', { hash: '#scene=caidtims&step=9' });
    const app = shell(), initialBias = app.sun.shadow.normalBias;
    await app._loadScene(caidtims, {}, 1);
    expect(app.camera.near).toBeGreaterThan(0.001);
    app.camera.position.copy(app.controls.target).add(new THREE.Vector3(0, 0.0014, 0));
    app.current.update(0);
    expect(app.camera.near).toBeCloseTo(0.0014 / 500, 12);
    app.unloadScene(); expect(app.sun.shadow.normalBias).toBe(initialBias);
  });
  it('keeps geometric workload bounded for the complete nine-stage scene', async () => {
    vi.stubGlobal('location', { hash: '#scene=caidtims&step=1' });
    const app = shell(); await app._loadScene(caidtims, {}, 1);
    let meshes = 0, triangles = 0;
    app.current.root.traverse((o) => { if (o.isMesh) { meshes++; triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; } });
    expect(meshes).toBeLessThan(3500); expect(triangles).toBeLessThan(600000);
    console.log(`CA-ID-TIMS inventory: ${meshes} meshes, ${triangles} triangles (all nine stages; not draw calls or measured FPS)`);
    app.unloadScene();
  });
});


describe('CA apparatus framing in the unobscured canvas', () => {
  const views = [[1042, 924], [375, 704]];
  it.each(Array.from({ length: 9 }, (_, i) => views.map(([width, height]) => ({ step: i + 1, width, height }))).flat())('fits step $step at $width × $height with at least 25% coverage', async ({ step, width, height }) => {
    vi.stubGlobal('location', { hash: `#scene=caidtims&step=${step}&talk=1` });
    const app = shell(width / height);
    app.viewport.clientWidth = width; app.viewport.clientHeight = height;
    await app._loadScene(caidtims, {}, 1);
    const box = app.current.focusBox(step - 1), region = app.current.visibleRegion();
    const p = projectBox(box, app.camera, width, height);
    expect(p.inDepth).toBe(true);
    expect(p.left).toBeGreaterThanOrEqual(region.left);
    expect(p.right).toBeLessThanOrEqual(region.right);
    expect(p.top).toBeGreaterThanOrEqual(region.top);
    expect(p.bottom).toBeLessThanOrEqual(region.bottom);
    const coverage = (p.right - p.left) * (p.bottom - p.top) / ((region.right - region.left) * (region.bottom - region.top));
    expect(coverage).toBeGreaterThanOrEqual(0.25);
    app.unloadScene();
  });
});

describe('CA exterior and close-up visual proportions', () => {
  it('closes the full cabinet deck and keeps source inspection local to its cover', async () => {
    vi.stubGlobal('location', { hash: '#scene=caidtims&step=9' });
    const app = shell(); await app._loadScene(caidtims, {}, 1);
    const station = app.current.root.children[8];
    const cabinet = station.getObjectByName('Closed instrument cabinet');
    const deck = cabinet.getObjectByName('continuous cabinet deck');
    const size = new THREE.Box3().setFromObject(deck).getSize(new THREE.Vector3());
    expect(size.x).toBeCloseTo(2.75, 5); expect(size.z).toBeCloseTo(1.04, 5);
    expect(cabinet.children.filter((o) => o.name === 'front service panel')).toHaveLength(4);
    const deckPose = deck.getWorldPosition(new THREE.Vector3());
    expect(station.getObjectByName('20-position sample turret')).toBeDefined();
    expect(station.getObjectByName('Source lens stack')).toBeDefined();
    const sourceBox = new THREE.Box3().setFromObject(station.getObjectByName('source housing'));
    for (const name of ['20-position sample turret', 'Source lens stack']) {
      expect(sourceBox.containsBox(new THREE.Box3().setFromObject(station.getObjectByName(name)))).toBe(true);
    }
    app.current.update(5.1);
    expect(deck.getWorldPosition(new THREE.Vector3()).distanceTo(deckPose)).toBeLessThan(1e-10);
    app.unloadScene();
  });
  it.each([[1042, 924], [375, 704]])('keeps the bench supply secondary at %i × %i', async (width, height) => {
    vi.stubGlobal('location', { hash: '#scene=caidtims&step=8&talk=1' });
    const app = shell(width / height); app.viewport.clientWidth = width; app.viewport.clientHeight = height;
    await app._loadScene(caidtims, {}, 1);
    const station = app.current.root.children[7];
    const supply = station.getObjectByName('Filament current supply');
    const p = projectBox(new THREE.Box3().setFromObject(supply), app.camera, width, height);
    expect((p.right - p.left) * (p.bottom - p.top) / (width * height)).toBeLessThan(0.08);
    const readout = supply.getObjectByName('digital readout');
    const displayBox = projectBox(new THREE.Box3().setFromObject(readout), app.camera, width, height);
    expect((displayBox.right - displayBox.left) * (displayBox.bottom - displayBox.top) / (width * height)).toBeLessThan(0.015);
    expect(displayBox.inDepth).toBe(true);
    const region = app.current.visibleRegion();
    expect(displayBox.left).toBeGreaterThanOrEqual(region.left); expect(displayBox.right).toBeLessThanOrEqual(region.right);
    expect(displayBox.top).toBeGreaterThanOrEqual(region.top); expect(displayBox.bottom).toBeLessThanOrEqual(region.bottom);
    app.current.update(10.2);
    expect(readout.userData.displayValue).toBe('2.70');
    expect(station.getObjectByName('ribbon top').material.emissiveIntensity).toBeGreaterThan(0);
    app.unloadScene();
  });
  it('contrasts the column hood and labels the shared collection beaker', async () => {
    vi.stubGlobal('location', { hash: '#scene=caidtims&step=7' });
    const app = shell(); await app._loadScene(caidtims, {}, 1);
    const station = app.current.root.children[6];
    const hood = station.getObjectByName('Laminar-flow hood');
    expect(hood.getObjectByName('hood back').material.color.r).toBeLessThan(0.15);
    expect(hood.getObjectByName('visible raised sash edge')).toBeDefined();
    let receiver;
    station.traverse((o) => { if (o.userData.part?.name === 'Pb + U cut') receiver = o; });
    expect(receiver.children.some((o) => o.element?.innerHTML === 'Pb + U cut')).toBe(true);
    app.unloadScene();
  });
});

describe('CA procedure animation witnesses', () => {
  it('keeps the tracer bottle capped on the pan, dispenses with clearance, and reweighs by 0.01 g', async () => {
    vi.stubGlobal('location', { hash: '#scene=caidtims&step=4' });
    const app = shell(1042 / 924); app.viewport.clientWidth = 1042;
    await app._loadScene(caidtims, {}, 1);
    const station = app.current.root.children[3];
    const fill = station.getObjectByName('PFA microcapsule').getObjectByName('liquid meniscus').children[0];
    expect(fill.geometry.parameters.height * Math.PI * 0.00314 ** 2 * 1e9).toBeCloseTo(120, 8);
    const bottle = station.getObjectByName('ET535 / ET2535 dropper bottle');
    const cap = bottle.getObjectByName('protective cap');
    const initial = bottle.position.clone();
    expect(cap.visible).toBe(true);
    app.current.update(3.5);
    expect(cap.visible).toBe(false);
    const tip = new THREE.Vector3(0, 0.086, 0); bottle.updateWorldMatrix(true, true); bottle.localToWorld(tip);
    expect(tip.y).toBeGreaterThan(station.position.y + 0.015);
    expect(Math.abs(tip.x - station.position.x)).toBeLessThan(0.006);
    const region = app.current.visibleRegion(), p = projectBox(app.current.focusBox(3), app.camera, 1042, 924);
    expect(p.left).toBeGreaterThan(region.left); expect(p.right).toBeLessThan(region.right);
    app.current.update(5);
    expect(cap.visible).toBe(true); expect(bottle.position.distanceTo(initial)).toBeLessThan(1e-10);
    const display = station.getObjectByName('Analytical balance').getObjectByName('digital readout');
    expect(display.userData.displayValue).toBe('-0.0100');
    app.unloadScene();
  });
  it('switches to one shared Pb/U beaker only after the matrix wash', async () => {
    vi.stubGlobal('location', { hash: '#scene=caidtims&step=7' });
    const app = shell(); await app._loadScene(caidtims, {}, 1);
    let receiver, waste;
    app.current.root.traverse((o) => { if (o.userData.part?.name === 'Pb + U cut') receiver = o; if (o.userData.part?.name === 'Matrix waste receiver') waste = o; });
    expect(receiver.position.x).not.toBe(0); expect(waste.position.x).toBe(0);
    app.current.update(31.5); // matrix elution remains waste
    expect(receiver.position.x).not.toBe(0);
    app.current.update(1); // Pb cut
    expect(receiver.position.x).toBe(0); expect(waste.position.x).not.toBe(0);
    app.current.update(4); // U cut uses the same beaker
    expect(receiver.position.x).toBe(0);
    app.unloadScene();
  });
  it('runs all six torque positions and reaches the approximately 2.7 A loading endpoint', async () => {
    vi.stubGlobal('location', { hash: '#scene=caidtims&step=2' });
    const app = shell(); await app._loadScene(caidtims, {}, 1);
    const station = app.current.root.children[1], wrench = station.getObjectByName('Torque wrench');
    const screws = Array.from({ length: 6 }, (_, i) => station.getObjectByName('Cap screw ' + (i + 1)));
    const visited = [];
    app.current.update(3); // close the cap before the torque sequence
    for (let i = 0; i < 6; i++) {
      if (i) app.current.update(1);
      const nearest = screws.map((s, index) => ({ index, distance: s.getWorldPosition(new THREE.Vector3()).distanceTo(wrench.getWorldPosition(new THREE.Vector3())) })).sort((a, b) => a.distance - b.distance)[0];
      visited.push(nearest.index + 1);
      expect(wrench.visible).toBe(true);
      expect(station.getObjectByName('six-screw jacket cap').position.y).toBe(0);
    }
    expect(visited).toEqual([1, 4, 2, 5, 3, 6]);
    location.hash = '#scene=caidtims&step=8'; app.methodController.setFromHash();
    app.current.update(10.2);
    const current = app.current.root.children[7].getObjectByName('Filament current supply').getObjectByName('digital readout');
    expect(current.userData.displayValue).toBe('2.70');
    app.unloadScene();
  });
  it('restores lighting on unload and refits the current apparatus after a portrait resize', async () => {
    vi.stubGlobal('location', { hash: '#scene=caidtims&step=2' });
    const app = shell(), intensity = app.scene.environmentIntensity, background = app.scene.background;
    await app._loadScene(caidtims, {}, 1);
    app.viewport.clientWidth = 375; app.viewport.clientHeight = 704; app.camera.aspect = 375 / 704; app._updateProjection();
    app.current.onResize();
    const p = projectBox(app.current.focusBox(1), app.camera, 375, 704), region = app.current.visibleRegion();
    expect(p.top).toBeGreaterThan(region.top); expect(p.bottom).toBeLessThan(region.bottom);
    app.unloadScene(); expect(app.scene.environmentIntensity).toBe(intensity); expect(app.scene.background).toBe(background);
  });
});
