import * as THREE from 'three';
import { buildFilamentAssembly } from '../components/filament.js';
import { registerParts, part, tagParts } from '../components/parts.js';
import { Exploder } from '../core/explode.js';
import { mesh, plateWithSlit } from '../core/geom.js';
import { M } from '../core/materials.js';
import { Sparks } from '../core/beam.js';
import { Chart } from '../core/chart.js';
import { h, section, para, note, readouts } from '../core/ui.js';
import { createMethod } from '../core/method.js';
import { illustrativeCycles } from '../physics/fractionation.js';

const PB = '#ffbd6a', U = '#71d6ef', SPIKE = '#71d6ef', SAMPLE = '#ffbd6a';
const SOURCE = {
  emitter: 'Gerstenberger & Haase (1997), Chemical Geology 136, 309–312.',
  oxide: 'Schmitz & Schoene (2007), Geochemistry, Geophysics, Geosystems 8, Q08006; McLean et al. (2015), Geochimica et Cosmochimica Acta 164, 481–501.',
  tracer: 'Condon et al. (2015), Geochimica et Cosmochimica Acta 164, 464–480; McLean et al. (2015), Geochimica et Cosmochimica Acta 164, 481–501.',
  law: 'Russell, Papanastassiou & Tombrello (1978), Geochimica et Cosmochimica Acta 42, 1075–1090.',
  uranium: 'Hiess et al. (2012), Science 335, 1610–1614.',
};

export default {
  id: 'fractionation', title: 'Where U/Pb fractionates in TIMS', group: 'Method', icon: '∿',
  blurb: 'Pb, uranium oxide, Rayleigh drift & double spike',
  async create(ctx) {
    const { app } = ctx, root = new THREE.Group(), exploder = new Exploder();
    const asm = buildFilamentAssembly({ config: 'single', compact: true, sample: true });
    // Isolate material changes from other scenes' cached materials.
    const ownMaterials = new Map();
    asm.group.traverse((o) => {
      if (!o.isMesh) return;
      if (!ownMaterials.has(o.material)) ownMaterials.set(o.material, o.material.clone());
      o.material = ownMaterials.get(o.material);
    });
    asm.ribbons[0].mat = ownMaterials.get(asm.ribbons[0].mat);
    root.add(asm.group);
    registerParts(exploder, asm.parts);
    // Replace the generic header note with this scene's explicitly schematic note.
    asm.parts[0].obj.userData.part.info = 'Insulated post assembly; geometry and extraction field are schematic. A single zone-refined Re ribbon carries both Pb and U in the emitter.';
    const ribbon = asm.ribbons[0], bead = ribbon.spot;
    bead.scale.multiplyScalar(1.7);
    tagParts([part(bead, [0, 0.003, 0], 'Silica-gel emitter bead', 'Pb and U are loaded together with silica gel and dilute H₃PO₄. Bead size is exaggerated. Sources: Gerstenberger & Haase (1997).')]);
    const beadScale = bead.scale.clone();
    const slit = mesh(plateWithSlit(0.012, 0.011, 0.0005, 0.0015, 0.005, { bevel: 0 }), M.steelBrushed().clone());
    slit.position.set(0, 0.009, 0.014);
    root.add(slit);
    const slitPart = part(slit, [0, 0, 0.009], 'Extraction plate / source slit', 'Schematic extraction direction, not a solved field or a vendor-specific electrode. Positive ions accelerate from the emitter towards the slit.');
    registerParts(exploder, [slitPart]);
    const arrow = new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0.009, 0.003), 0.009, 0x7ba8d8, 0.002, 0.001);
    root.add(arrow);

    const labels = [];
    function labelAt(parent, text, offset, stepList, sub = '') {
      const label = ctx.label(parent, text, { offset, sub, className: 'callout' });
      labels.push({ label, stepList });
      return label;
    }
    labelAt(ribbon.top, 'Zone-refined Re ribbon', [-0.006, 0.004, 0], [0]);
    labelAt(bead, 'Pb + U emitter bead', [0.005, 0.002, 0], [0], 'silica gel + dilute H₃PO₄');
    labelAt(asm.group, 'Posts', [-0.005, 0.003, 0], [0]);
    labelAt(slit, 'Extraction → source slit', [0, 0.008, 0], [0, 1, 2]);
    const ionLabel = labelAt(bead, 'Pb⁺', [0, 0.004, 0], [1, 2]);

    const reservoirLabel = labelAt(bead, 'Pb remaining on filament, f = 100 %', [-0.004, 0.005, 0], [3]);

    const spectrum = new THREE.Group(); spectrum.position.set(0.016, 0, -0.004); root.add(spectrum);
    const barMaterials = [SAMPLE, SPIKE].map((color) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.15 }));
    const barGeometry = new THREE.BoxGeometry(0.001, 1, 0.001);
    const bars = Array.from({ length: 6 }, (_, i) => {
      const b = mesh(barGeometry, barMaterials[0]); b.position.x = i * 0.0024; spectrum.add(b); return b;
    });
    const spectrumLabels = bars.map((b) => ctx.label(b, '', { offset: [0, 0, 0], className: 'mass-label' }));
    labelAt(spectrum, 'Mass spectrum', [0.006, 0.013, 0], [1, 2, 4], 'schematic peak heights');
    tagParts([part(spectrum, [0, 0, 0], 'Sequential mass measurement', 'Schematic mass spectrum: Pb masses first, then UO₂⁺ masses. Relative peak heights are illustrative and are not tracer calibration or natural abundances.')]);

    const ions = new Sparks({ color: PB, max: 120, size: 0.00065 });
    ions.userData.beam = true; root.add(ions);
    const cycles = illustrativeCycles();
    let active = 0, emission = 0, lastCycle = -1;

    const dataCard = section('Live measurement · illustrative');
    const ro = readouts([{ id: 'temperature', label: 'Heating stage' }, { id: 'reservoir', label: 'Fraction of sample Pb remaining (f)' }, { id: 'spike', label: '²⁰²Pb/²⁰⁵Pb · measured / known' }, { id: 'beta', label: 'β · this cycle' }]);
    dataCard.body.append(ro.el);
    const spectrumHolder = h('div'), driftHolder = h('div');
    dataCard.body.append(spectrumHolder, driftHolder);
    const spectrumChart = new Chart(spectrumHolder, { height: 200, xLabel: 'Nominal mass / charge', yLabel: 'relative signal', yMin: 0, yMax: 1.15, legend: false });
    const driftChart = new Chart(driftHolder, { height: 235, xLabel: 'Illustrative cycle', yLabel: '²⁰²Pb/²⁰⁵Pb', xMin: 1, xMax: 80, legendPos: 'bl' });
    const demoNote = note('Synthetic teaching data only. Illustrated spike ²⁰²Pb/²⁰⁵Pb = 1.000; sample ²⁰⁶Pb/²⁰⁸Pb = 0.500. Neither is an ET2535 calibration. Nominal masses; 80 cycles and noise are illustrative.');
    dataCard.body.append(demoNote);

    // A viewport card keeps the teaching plot readable without opening the panel.
    const chartTitle = h('strong');
    const chartReadout = h('div', { class: 'method-chart-readout' });
    const gaugeFill = h('span');
    const gauge = h('div', { class: 'method-pb-gauge', 'aria-hidden': 'true' }, gaugeFill);
    const chartHolder = h('div', { class: 'method-chart-plot' });
    const chartCard = h('aside', { class: 'method-chart-card', 'aria-label': 'Live illustrative isotope ratios', hidden: true }, chartTitle, chartReadout, gauge, chartHolder);
    app.viewport.append(chartCard);
    const overlayChart = new Chart(chartHolder, { height: 190, fitHeight: true, fontSize: 16, talkScale: 1.35,
      xLabel: 'Cycle (illustrative)', xMin: 1, xMax: 80, legendPos: 'bl', yFmt: (v) => v.toFixed(4) });
    const spectrumKey = h('div', { class: 'method-spectrum-key', hidden: true });
    app.viewport.append(spectrumKey);
    // Observe the rendered caption, including wrapping/talk/mobile changes, so cards cannot cover it.
    let presentationReady = false, presentationDisposed = false, layoutSignature = '';
    const positionCard = () => {
      if (presentationDisposed) return;
      const currentCaption = app.viewport.querySelector('.method-caption');
      if (currentCaption) chartCard.style.setProperty('--caption-height', `${currentCaption.offsetHeight}px`);
      const narrow = app.viewport.clientWidth < 700;
      chartCard.classList.toggle('compact-card', narrow);
      overlayChart.setOptions({ fontSize: narrow ? 12 : 16, talkScale: narrow ? 1 : 1.35 });
      const signature = `${app.viewport.clientWidth}/${app.viewport.clientHeight}/${document.documentElement.classList.contains('talk')}`;
      if (signature !== layoutSignature) {
        layoutSignature = signature;
        if (presentationReady && active >= 3 && app.current?.def.id === 'fractionation') method.refreshCamera();
      }
    };
    const cardObserver = new ResizeObserver(positionCard);
    cardObserver.observe(app.viewport);

    const camera = (position, target, chartFocus = null) => {
      const pose = () => {
        if (!chartFocus) return { position, target };
        const direction = new THREE.Vector3(...position).sub(new THREE.Vector3(...target));
        const distance = direction.length(); direction.normalize();
        const width = app.viewport.clientWidth, height = app.viewport.clientHeight;
        const focus = new THREE.Vector3(...chartFocus);
        if (width < 700) {
          // The full-width phone/tablet plot sits below the model.
          const right = new THREE.Vector3(direction.z, 0, -direction.x).normalize();
          const up = new THREE.Vector3().crossVectors(direction, right).normalize();
          const halfHeight = distance * Math.tan(THREE.MathUtils.degToRad(20)) * Math.max(1, height / width);
          focus.addScaledVector(up, -halfHeight * 0.58);
        } else {
          const talk = document.documentElement.classList.contains('talk');
          const cardWidth = talk ? 567 : 420;
          const right = new THREE.Vector3(direction.z, 0, -direction.x).normalize();
          const halfWidth = distance * Math.tan(THREE.MathUtils.degToRad(20)) * Math.max(1, width / height);
          // Center the focus in the actual space left of the card, including talk mode.
          focus.addScaledVector(right, halfWidth * (cardWidth + 36) / width);
        }
        return { target: focus.toArray(), position: focus.clone().addScaledVector(direction, distance).toArray() };
      };
      return { get position() { return pose().position; }, get target() { return pose().target; } };
    };
    const steps = [
      {
        title: 'Re filament with silica-gel emitter',
        caption: 'Pb and U share a small emitter bead on one Re ribbon. Heating releases ions towards the source slit.',
        info: '<p>A single outgassed, zone-refined Re ribbon carries Pb and U together in a silica-gel emitter with dilute H₃PO₄. The central bead, posts and extraction plate show the path into the source.</p><p>Bead size, hardware dimensions and field arrow are schematic. The filament geometry and thermal glow are reused from the filament workbench.</p>',
        sources: SOURCE.emitter, camera: camera([0.024, 0.024, 0.043], [0, 0.007, 0.004]),
      },
      {
        title: 'Pb⁺ at the lower filament temperature',
        caption: 'Pb is measured first, typically at ≈1150–1300 °C. The required temperature varies with the load and the lab.',
        info: '<p>As filament current rises, the ribbon glows and Pb⁺ leaves the bead into the extraction field. Pb isotope masses 202, 204, 205, 206, 207 and 208 are measured by peak-hopping on a Daly/SEM ion counter or with Faraday cups.</p><p><b>Typical, load- and lab-dependent:</b> ≈1150–1300 °C is an illustrative operating range, not a universal emission threshold or a calibration. Heating rate, ion speed and peak heights in this animation are schematic.</p>',
        sources: [SOURCE.emitter, SOURCE.oxide], camera: camera([0.04, 0.027, 0.054], [0.009, 0.007, 0.003]),
      },
      {
        title: 'U as UO₂⁺ at the higher temperature',
        caption: 'After Pb, the hotter ribbon emits uranium mainly as UO₂⁺. Oxygen isotopologues overlap uranium oxide masses.',
        info: '<p>After the Pb measurement, temperature is raised to a typical ≈1300–1450 °C, again load- and lab-dependent. The spectrum switches to ²³³U¹⁶O₂⁺ at nominal mass 265, ²³⁵U¹⁶O₂⁺ at 267 and ²³⁸U¹⁶O₂⁺ at 270.</p><p>²³³U¹⁶O¹⁸O⁺ also contributes at mass 267. Reduction therefore requires an oxide-isotopologue correction using an appropriate ¹⁸O/¹⁶O value; no oxygen ratio or quantitative correction is assumed in this schematic spectrum.</p>',
        sources: SOURCE.oxide, camera: camera([0.043, 0.026, 0.05], [0.012, 0.008, 0.002]),
      },
      {
        title: 'Time-dependent mass fractionation through a run',
        caption: 'Lighter isotopes evaporate slightly faster. As Pb leaves the emitter bead on the Re ribbon, the remaining sample and its beam become isotopically heavier.',
        info: '<p>Rayleigh-type distillation makes the measured light/heavy ratio drift through a run. For Pb on silica gel, fractionation is typically of order 0.1 %/amu and varies from run to run.</p><p>The chart tracks a synthetic ²⁰²Pb/²⁰⁵Pb ratio. R<sub>beam</sub> = α R₀ f<sup>α−1</sup>; R<sub>reservoir</sub> = R₀ f<sup>α−1</sup>. The reservoir is the sample in the emitter bead on the Re ribbon. The gauge shows fraction of sample Pb remaining (f), approximated by the heavy-isotope fraction in this toy Rayleigh model. Bead shrinkage is schematic, not a calibrated volume.</p><p>The toy run uses 0.1 %/amu as the initial preferential light-isotope emission, f from 1 to 0.06 and 80 arbitrary cycles. This extends the total-evaporation Rayleigh model; it does not predict a particular laboratory run.</p>',
        sources: [SOURCE.emitter, SOURCE.oxide, SOURCE.tracer], camera: camera([0.036, 0.027, 0.052], [0.013, 0.007, 0.002], [0, 0.009, 0]),
      },
      {
        title: 'How the double spike corrects it (ET2535)',
        caption: 'The Pb spike pair measures mass fractionation in each cycle. Applying that correction removes the synthetic drift from sample Pb ratios.',
        info: '<p><b>ET2535</b> contains ²⁰²Pb, ²⁰⁵Pb, ²³³U and ²³⁵U. ²⁰²Pb and ²⁰⁵Pb do not occur in nature: both are synthetic, radioactive and long-lived. Comparing measured ²⁰²Pb/²⁰⁵Pb with its calibrated ratio gives Pb fractionation each cycle.</p><p>The exponential law uses R<sub>measured</sub> = R<sub>true</sub>(mᵢ/mⱼ)<sup>β</sup>. Recover β from the Pb spike pair, then correct the sample Pb ratios with (mᵢ/mⱼ)<sup>−β</sup>. The chart shows raw and corrected synthetic ²⁰⁶Pb/²⁰⁸Pb with small retained scatter.</p><p>²³³U/²³⁵U likewise constrains U fractionation, after accounting for sample–tracer mixing, with assumed sample ²³⁸U/²³⁵U = <b>137.818</b>. The toy chart demonstrates the law only; it does not implement that full inversion.</p><p>Isotope dilution uses ²⁰⁶Pb/²⁰⁵Pb and ²³⁸U/²³⁵U with known spike amounts to obtain moles of ²⁰⁶Pb and ²³⁸U, and hence ²⁰⁶Pb/²³⁸U after blank and common-Pb correction.</p><p><b>ET535</b> (²⁰⁵Pb–²³³U–²³⁵U) corrects U internally, but Pb needs an external per-amu fractionation value from standard runs, with larger uncertainty. ET2535 provides internal Pb correction. No ET2535 calibrated ratio is shown here.</p>',
        sources: [SOURCE.tracer, SOURCE.law, SOURCE.uranium], camera: camera([0.061, 0.026, 0.055], [0.040, 0.007, 0.002], [0.022, 0.004, -0.004]),
      },
    ];

    function setSpectrum(uranium) {
      const masses = uranium ? [265, 267, 270] : [202, 204, 205, 206, 207, 208];
      const heights = uranium ? [0.55, 0.65, 1] : [0.65, 0.15, 0.65, 1, 0.7, 0.85];
      bars.forEach((b, i) => {
        b.visible = i < masses.length;
        if (!b.visible) return;
        b.material = barMaterials[uranium ? (i < 2 ? 1 : 0) : (masses[i] === 202 || masses[i] === 205 ? 1 : 0)];
        b.scale.y = heights[i] * 0.007; b.position.y = b.scale.y / 2;
        spectrumLabels[i].element.textContent = masses[i];
        spectrumLabels[i].position.y = 0.62;
      });
      // The label is a child of a Y-scaled bar, hence local label offset is dimensionless.
      spectrumChart.setOptions({ xMin: masses[0] - 1, xMax: masses.at(-1) + 1 });
      spectrumChart.setSeries([false, true].map((spike) => {
        const selected = masses.map((mass, i) => ({ mass, height: heights[i], spike: uranium ? i < 2 : [202, 205].includes(mass) })).filter((peak) => peak.spike === spike);
        return { color: spike ? SPIKE : SAMPLE, type: 'bar', barWidth: 0.18, x: selected.map((peak) => peak.mass), y: selected.map((peak) => peak.height) };
      }));
    }
    const method = createMethod(ctx, {
      id: 'fractionation', steps,
      onStep(index) {
        active = index; lastCycle = -1; ions.clear(); emission = 0;
        labels.forEach(({ label, stepList }) => { label.visible = stepList.includes(index); });
        ionLabel.element.innerHTML = index === 2 ? 'UO₂⁺<small>higher temperature</small>' : 'Pb⁺<small>lower temperature</small>';
        ions.pts.material.color.set(index === 2 ? U : PB);
        spectrum.visible = index === 1 || index === 2 || index === 4;
        chartCard.hidden = index < 3;
        spectrumKey.hidden = index !== 2 && index !== 4;
        spectrumKey.replaceChildren(
          h('div', { style: { color: SPIKE } }, index === 2 ? 'Spike: ²³³UO₂⁺ + ²³⁵UO₂⁺' : 'ET2535 spike (²⁰²Pb + ²⁰⁵Pb)'),
          h('div', { style: { color: SAMPLE } }, index === 2 ? 'Sample: ²³⁸UO₂⁺' : 'sample (²⁰⁴, ²⁰⁶, ²⁰⁷, ²⁰⁸Pb)'),
          index === 4 ? h('small', {}, 'Peak heights and changing mass tilt are illustrative') : null);
        gauge.hidden = index !== 3;
        chartTitle.textContent = index === 4 ? 'Double-spike correction · illustrative' : 'Measured light/heavy ratio · illustrative';
        arrow.visible = index <= 2;
        slit.material.transparent = true; slit.material.opacity = index >= 3 ? 0.18 : 0.65;
        asm.parts[0].obj.traverse((o) => { if (o.isMesh) { o.material.transparent = true; o.material.opacity = index >= 3 ? 0.3 : 1; } });
        spectrumHolder.hidden = index !== 1 && index !== 2 && index !== 4;
        driftHolder.hidden = index < 3; demoNote.hidden = index !== 4;
        setSpectrum(index === 2);
        const rangeValues = cycles.flatMap((c) => index === 4 ? [c.raw, c.corrected] : [c.spike]);
        const lo = Math.min(...rangeValues), hi = Math.max(...rangeValues), pad = (hi - lo) * 0.1;
        driftChart.setOptions({ yLabel: index === 4 ? '²⁰⁶Pb/²⁰⁸Pb' : '²⁰²Pb/²⁰⁵Pb', yMin: lo - pad, yMax: hi + pad });
        overlayChart.setOptions({ yLabel: index === 4 ? '²⁰⁶Pb/²⁰⁸Pb' : '²⁰²Pb/²⁰⁵Pb', yMin: lo - pad, yMax: hi + pad });
        driftChart.setSeries([]); overlayChart.setSeries([]);
        chartReadout.textContent = '';
        positionCard();
        ro.temperature.set(index === 0 ? 'Load · low current' : index === 1 ? 'Pb · typical 1150–1300 °C' : index === 2 ? 'UO₂⁺ · typical 1300–1450 °C' : 'Illustrative Pb run');
        ro.reservoir.set(index < 3 ? '—' : '100 %');
        ro.spike.set('—'); ro.beta.set('—');
      },
    });
    cardObserver.observe(app.viewport.querySelector('.method-caption'));
    const link = section('Continue the method', { open: false });
    link.body.append(para('<a class="btn" href="#scene=caidtims&step=8">CA-ID-TIMS: filament loading</a>'), note('All spectra, timing, inventory, scatter and geometry are schematic. Typical temperature ranges are load- and lab-dependent.'));
    return {
      root, exploder, scale: 0.055, camera: steps[method.initialStep].camera,
      panel: [method.panel[0], dataCard.el, method.panel[1], link.el],
      onReady() { method.onReady(); presentationReady = true; positionCard(); },
      update(dt) {
        method.update(dt);
        const elapsed = method.elapsed, phase = (elapsed % 12) / 12;
        const T = active === 0 ? 550 : active === 2 ? 1300 + 150 * phase : 1150 + 150 * phase;
        asm.setTemperature(0, T + 273.15);
        bead.scale.copy(beadScale).multiplyScalar(active === 0 ? 1 + 0.08 * Math.sin(elapsed * 2) : 1);
        if (active >= 1 && app.state.beams) {
          root.updateMatrixWorld(true);
          emission += dt * 30;
          const origin = bead.getWorldPosition(new THREE.Vector3());
          while (emission >= 1) {
            emission--;
            ions.spawn(origin, new THREE.Vector3((Math.random() - 0.5) * 0.001, (Math.random() - 0.5) * 0.001, 0.004), 1.9, (p, v, age, d) => { v.z += 0.006 * d; });
          }
        }
        const idx = Math.min(79, Math.floor(phase * 80)), c = cycles[idx];
        if (active >= 3) {
          bead.scale.copy(beadScale).multiplyScalar(Math.cbrt(c.f));
          if (active === 4) {
            // The small tilt follows the same exponential law as the ratio readout.
            const masses = [202, 204, 205, 206, 207, 208], base = [0.65, 0.15, 0.65, 1, 0.7, 0.85];
            bars.forEach((bar, i) => {
              bar.scale.y = base[i] * Math.pow(masses[i] / 205, c.beta) * 0.007;
              bar.position.y = bar.scale.y / 2;
            });
          }
          if (idx !== lastCycle) {
            lastCycle = idx;
            ro.reservoir.set(`${(c.f * 100).toFixed(1)} %`);
            reservoirLabel.element.textContent = `Pb remaining on filament, f = ${(c.f * 100).toFixed(0)} %`;
            gaugeFill.style.width = `${c.f * 100}%`;
            chartReadout.textContent = active === 3 ? `Pb remaining on filament, f = ${(c.f * 100).toFixed(0)} %` : `²⁰²/²⁰⁵ measured ${c.spike.toFixed(5)} · known ${c.trueSpike.toFixed(3)} · β ${c.beta.toFixed(4)}`;
            ro.spike.set(active === 4 ? `${c.spike.toFixed(5)} / ${c.trueSpike.toFixed(3)} (illustrative)` : '—');
            ro.beta.set(active === 4 ? c.beta.toFixed(4) : '—');
            const slice = cycles.slice(0, idx + 1), x = slice.map((p) => p.cycle);
            const series = active === 3 ? [{ name: 'Beam · light/heavy', color: PB, x, y: slice.map((p) => p.spike) }] : [
              { name: 'Raw · drifting', color: PB, x, y: slice.map((p) => p.raw) },
              { name: 'Double-spike corrected', color: '#33bba5', x, y: slice.map((p) => p.corrected) },
            ];
            driftChart.setSeries(series); overlayChart.setSeries(series);
          }
        }
      },
      dispose() {
        presentationDisposed = true;
        method.dispose(); spectrumChart.dispose(); driftChart.dispose(); overlayChart.dispose();
        cardObserver.disconnect(); chartCard.remove(); spectrumKey.remove();
        ownMaterials.forEach((mat) => mat.dispose());
        slit.material.dispose(); barMaterials.forEach((mat) => mat.dispose()); ions.pts.material.dispose();
      },
    };
  },
};
