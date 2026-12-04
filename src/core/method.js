// Shared presenter controls for method scenes. Step numbers in URLs are one-based.
import { h, section } from './ui.js';

export function createMethod(ctx, { id, steps, onStep = () => {}, secondsPerStep = 12 }) {
  const { app } = ctx;
  let index = 0, elapsed = 0, playing = false, ready = false, disposed = false;
  const readStep = () => {
    const value = Number(new URLSearchParams(location.hash.slice(1)).get('step'));
    return Number.isFinite(value) ? Math.max(0, Math.min(steps.length - 1, Math.trunc(value) - 1)) : 0;
  };
  const initialStep = readStep();
  const caption = h('div', { class: 'method-caption', 'aria-live': 'polite' });
  const count = h('div', { class: 'method-count' });
  const title = h('div', { class: 'method-title' });
  const text = h('p');
  caption.append(count, title, text);
  app.viewport.append(caption);
  app.viewport.classList.add('method-view');

  const controls = section('Method steps');
  const stepper = h('div', { class: 'method-stepper', role: 'group', 'aria-label': 'Choose method step' });
  const stepButtons = steps.map((s, i) => h('button', {
    class: 'btn', title: `${i + 1}. ${s.title}`, 'aria-label': `Step ${i + 1}: ${s.title}`,
    onclick: () => setStep(i),
  }, i + 1));
  stepper.append(...stepButtons);
  const prev = h('button', { class: 'btn', onclick: () => setStep(index - 1) }, '← Prev');
  const play = h('button', { class: 'btn primary', onclick: () => setPlaying(!playing) }, 'Play');
  const next = h('button', { class: 'btn', onclick: () => setStep(index + 1) }, 'Next →');
  const stepTitle = h('p', { class: 'method-panel-title' });
  controls.body.append(stepper, stepTitle, h('div', { class: 'btn-row' }, prev, play, next),
    h('p', { class: 'method-keys' }, '← / → or PageUp / PageDown · Space: play / pause · Home: first step'));
  const info = section('Info & sources', { open: true });

  function setPlaying(value) {
    playing = value;
    if (value) elapsed = 0;
    play.textContent = value ? 'Pause' : 'Play';
    play.setAttribute('aria-pressed', String(value));
  }
  function stepCamera(fly = true) {
    const camera = steps[index].camera;
    if (!camera) return;
    // Reset view follows the current step, including after a deep-linked start.
    app.home = {
      pos: app.camera.position.clone().fromArray(camera.position),
      target: app.controls.target.clone().fromArray(camera.target),
    };
    if (fly) app.flyTo(camera.position, camera.target);
    else app.resetView();
  }
  function setStep(value, { fly = true } = {}) {
    index = Math.max(0, Math.min(steps.length - 1, Math.trunc(value)));
    elapsed = 0;
    const s = steps[index];
    count.textContent = `STEP ${index + 1} / ${steps.length}`;
    title.textContent = s.title;
    text.textContent = s.caption;
    stepTitle.textContent = `${index + 1}. ${s.title}`;
    stepButtons.forEach((b, i) => {
      b.classList.toggle('primary', i === index);
      b.setAttribute('aria-current', i === index ? 'step' : 'false');
    });
    prev.disabled = index === 0;
    next.disabled = index === steps.length - 1;
    info.body.replaceChildren();
    if (s.info instanceof Node) info.body.append(s.info);
    else info.body.append(h('div', { html: s.info || '' }));
    const refs = h('div', { class: 'src' }, h('b', {}, 'Sources: '));
    const list = Array.isArray(s.sources) ? s.sources : [s.sources || 'See About this method.'];
    list.forEach((source, i) => {
      if (i) refs.append(' · ');
      if (typeof source === 'string') refs.append(source);
      else refs.append(source.url
        ? h('a', { href: source.url, target: '_blank', rel: 'noopener' }, source.label)
        : source.label);
    });
    info.body.append(refs);
    const hash = new URLSearchParams(location.hash.slice(1));
    if (!hash.get('scene') || hash.get('scene') === id) {
      hash.set('scene', id); hash.set('step', String(index + 1));
      history.replaceState(null, '', '#' + hash.toString());
    }
    onStep(index);
    if (ready) stepCamera(fly);
  }
  function keydown(event) {
    const target = event.target;
    if (event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey ||
      (target instanceof Element && target.closest('input,select,textarea,[contenteditable]:not([contenteditable="false"])'))) return;
    const keys = ['ArrowRight', 'ArrowLeft', 'PageDown', 'PageUp', ' ', 'Home'];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    if (event.key === ' ') setPlaying(!playing);
    else if (event.key === 'Home') setStep(0);
    else setStep(index + (['ArrowRight', 'PageDown'].includes(event.key) ? 1 : -1));
  }
  window.addEventListener('keydown', keydown);
  const controller = { id, setFromHash: () => setStep(readStep()) };
  app.methodController = controller;
  setStep(initialStep, { fly: false });
  return {
    panel: [controls.el, info.el], initialStep,
    get step() { return index; }, get elapsed() { return elapsed; },
    setStep,
    refreshCamera() {
      if (ready && !disposed) stepCamera(false);
    },
    onReady() {
      ready = true;
      // A fresh deep link must have its final pose before loading is dismissed.
      // Do not make readiness depend on a later animation frame.
      stepCamera(false);
    },
    update(dt) {
      elapsed += dt;
      if (playing && elapsed >= secondsPerStep) {
        if (index === steps.length - 1) { setPlaying(false); elapsed = 0; }
        else setStep(index + 1);
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      window.removeEventListener('keydown', keydown);
      caption.remove();
      app.viewport.classList.remove('method-view');
      if (app.methodController === controller) app.methodController = null;
    },
  };
}
