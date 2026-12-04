import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { App } from '../src/core/app.js';
import { createMethod } from '../src/core/method.js';
import fractionation from '../src/scenes/fractionation.js';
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
        if (o.isMesh && o.getWorldPosition(new THREE.Vector3()).y > station.position.y + 0.1 && frustum.intersectsObject(o)) apparatus.push(o);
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
