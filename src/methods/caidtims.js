// Preparation values supplied by the lab procedure; dimensions are representative.
export const CA_SOURCES = {
  procedure: { label: 'Boise State IGL laboratory procedure (unpublished guidebook)' },
  anneal: { label: 'Swanson-Hysell et al. (2021), Geology 49, 185–189, data repository', url: 'https://scholarworks.boisestate.edu/geo_facpubs/566/' },
  abrasion: { label: 'Mattinson (2005), Chemical Geology 220, 47–66' },
  boise: { label: 'Boise State IGL: ID-TIMS U–Pb', url: 'https://www.boisestate.edu/earth-isotope/analytical-capabilities/id-tims-u-pb/' },
  lab: { label: 'Boise State IGL: Phoenix X62', url: 'https://www.boisestate.edu/earth-isotope/igl-infrastructure/thermal-ionization-mass-spectrometry-lab-erb-5116b/' },
  phoenix: { label: 'Isotopx: Phoenix', url: 'https://www.isotopx.com/products/phoenix' },
  parr: { label: 'Parr: sample preparation vessels, Bulletin 4700', url: 'https://www.parrinst.com/wp-content/uploads/downloads/2016/07/4700MB_Parr_Sample-Preparation-Vessels-Literature.pdf' },
  savillex: { label: 'Savillex: fluoropolymer labware catalog', url: 'https://www.ecornd.co.kr/theme/eco/pdf/savillex_catalog.pdf' },
  krogh: { label: 'Krogh (1973), GCA 37, 485–494' },
  emitter: { label: 'Gerstenberger & Haase (1997), Chemical Geology 136, 309–312' },
  tracer: { label: 'Condon et al. (2015), GCA 164, 464–480; McLean et al. (2015), 481–501' },
};
export const CA_CONDITIONS = Object.freeze({
  anneal: { temperatureC: 900, duration: '60 h' },
  abrasion: { temperatureC: 190, duration: '~12 h', acid: '29 M HF' },
  dissolution: { temperatureC: 220, duration: '48 h', acid: '29 M HF', volumeUL: 120 },
  conversion: { temperatureC: 180, duration: 'overnight (12–24 h)', acid: '6 M HCl' },
});
export const CA_DROPPER = Object.freeze({ bottleML: 30, dropUL: 30 });
// Each column action is also the animation's table row and receiving-cup state.
export const CA_COLUMN = [
  { action: 'Clean', reagent: '6 M HCl', amount: 'Full reservoir', collect: false },
  { action: 'Clean', reagent: 'Water', amount: 'Full reservoir', collect: false },
  { action: 'Clean', reagent: '6 M HCl', amount: '20 drops', collect: false },
  { action: 'Clean', reagent: 'Water', amount: '20 drops', collect: false },
  { action: 'Clean', reagent: '6 M HCl', amount: '10 drops', collect: false },
  { action: 'Equilibrate', reagent: '3 M HCl', amount: '8 drops', collect: false },
  { action: 'Load sample', reagent: '3.1 M HCl', amount: '60 µL', collect: false },
  { action: 'Elute Zr, Hf, REE', reagent: '3 M HCl', amount: '100 µL (3–4 drops)', collect: false },
  { action: 'Elute Pb', reagent: '6 M HCl', amount: '200 µL (8 drops)', collect: true },
  { action: 'Elute U', reagent: 'Water', amount: '~250 µL (10 drops)', collect: true },
];
const thermal = (key) => {
  const c = CA_CONDITIONS[key];
  return `${c.temperatureC} °C · ${c.duration}${c.acid ? ` · ${c.acid}` : ''}`;
};
const geometryNote = '<p class="ca-geometry">Representative geometry; installed makes and models are unspecified.</p>';
const drops = '<p>Reagents: 30 mL Teflon dropper bottles; approximately 30 µL per drop. Stated recipe aliquots retain the procedure’s approximate drop equivalents.</p>';
export const CA_STEPS = [
  {
    title: 'Annealing', condition: thermal('anneal'),
    caption: 'Anneal zircon in a quartz crucible at 900 °C for 60 hours. Chemical abrasion then removes the most radiation-damaged domains.',
    info: `<p>Quartz glass beaker or crucible in a muffle furnace: <b>${thermal('anneal')}</b>.</p>${geometryNote}`,
    refs: ['procedure', 'anneal', 'abrasion'],
  },
  {
    title: 'Load and chemical abrasion', condition: thermal('abrasion'),
    caption: 'Transfer the rinsed grain into a microcapsule with HF. Stack the capsules in the lined steel vessel, tighten the six screws in a star pattern, and heat at 190 °C.',
    info: `<p>Fine tweezers transfer annealed zircon from ethanol in a petri dish to a <b>3 mL round-bottom Savillex PFA hex beaker</b>. Under a microscope, rinse twice with <b>10 drops 3.5 M HNO₃</b>. Pipette the grain in <b>~7 µL</b> through a gel-loading tip into a <b>300 µL PFA microcapsule</b>; add <b>4 drops (~120 µL) 29 M HF</b> and cap.</p><p><b>5 capsules per white PTFE puck × 3 pucks = 15 capsules</b> on one stem. Insert into the large Teflon Parr liner with a <b>7 mL 29 M HF moat</b>; cap the liner, slide it into the steel jacket with the bottom plate loose. Torque six cap screws in alternating <b>1–4–2–5–3–6</b> order. Oven: <b>${thermal('abrasion')}</b>.</p>${drops}${geometryNote}`,
    refs: ['procedure', 'abrasion', 'parr', 'savillex'],
  },
  {
    title: 'Leach and rinse', condition: '3.5 M HNO₃ · bath 30 min → 120 °C, 30 min',
    caption: 'After cooling, separate the grain from its leachate. Clean in nitric acid in the ultrasonic bath and on the hotplate, then rinse three times with ultrapure water.',
    info: `<p>Dump cooled capsule contents into its hex beaker containing <b>1 mL water</b>. Pipette out the grain, discard the acid, then add <b>10 drops 3.5 M HNO₃</b>. Refill empty capsules with <b>6 M HCl</b> and clean them on the hotplate.</p><p>Cap the hex beaker; ultrasonic bath <b>30 min</b>, then hotplate <b>120 °C for 30 min</b>. Rinse <b>three times with 10 drops MQ water</b>; return the grain to its capsule.</p>${drops}${geometryNote}`,
    refs: ['procedure', 'savillex'],
  },
  {
    title: 'Spiking by mass difference', condition: 'ET535 / ET2535 · ~0.01 g by difference',
    caption: 'Weigh the capped spike bottle, dispense 2–3 micro-drops without touching the capsule, then reweigh. The mass difference gives the tracer addition.',
    info: `<p>Add <b>4 drops 29 M HF</b> to the capsule. Keep the spike bottle capped until dispensing; weigh it on an analytical balance. Its fine “spaghetti” tip delivers <b>~0.01 g (2–3 micro-drops)</b> above the open capsule without contact; reweigh the capped bottle and calculate the mass difference.</p><p>ET535 contains <b>²⁰⁵Pb–²³³U–²³⁵U</b>; ET2535 adds <b>²⁰²Pb</b>. Balance digits are an illustrative tare-relative mass change, not a measurement.</p>${geometryNote}`,
    refs: ['procedure', 'tracer', 'savillex'],
  },
  {
    title: 'Total dissolution', condition: thermal('dissolution'),
    caption: 'Dissolve the grain and equilibrate it with the tracer at 220 °C for 48 hours. Uncap the capsules and dry them on a 120 °C hotplate.',
    info: `<p>Capsules contain <b>4 drops (~120 µL) 29 M HF</b>. Return pucks and stem to the capped liner with <b>7 mL 29 M HF moat</b>. Close the jacket using star-pattern torque; oven <b>${thermal('dissolution')}</b>. Then uncap and dry on a <b>120 °C hotplate</b>.</p>${geometryNote}`,
    refs: ['procedure', 'parr'],
  },
  {
    title: 'HCl conversion', condition: thermal('conversion'),
    caption: 'Convert to chloride in the sealed vessel overnight at 180 °C. Dry at 120 °C, then redissolve in 60 µL of 3 M HCl before chemistry.',
    info: `<p>Add <b>4 drops 6 M HCl</b> per capsule and recap. Liner: <b>7 mL 6 M HCl moat</b>; close the steel jacket. Oven: <b>${thermal('conversion')}</b>.</p><p>Dry on a <b>120 °C hotplate</b>; redissolve in <b>2 drops (60 µL) 3 M HCl</b> for <b>≥30 min</b> before chemistry. The column recipe separately specifies the sample load as <b>60 µL 3.1 M HCl</b>.</p>${drops}${geometryNote}`,
    refs: ['procedure', 'parr'],
  },
  {
    title: 'Anion exchange', condition: '50 µL AG1-X8 · waste → shared Pb/U beaker',
    caption: 'Wash away the matrix, then collect Pb and U in the same beaker. The table follows the draining reservoir and the switch from waste to the Pb/U cut.',
    info: `<p><b>50 µL AG1-X8, 200–400 mesh, chloride form</b>; slurry in water to a convex-up surface. Follow the animated clean → equilibrate → load → elute table.</p><p>Pb and U enter <b>one collection beaker</b>. Dry under laminar flow with <b>1 micro-drop 0.035 M H₃PO₄</b> on the hotplate. Recipe drop equivalents are approximate: use the stated aliquots in each row.</p>${drops}${geometryNote}`,
    refs: ['procedure', 'krogh'],
  },
  {
    title: 'Filament loading', condition: 'Single degassed Re · slowly warm to ~2.7 A',
    caption: 'Load the mixed sample and silica gel emitter onto the centre of a single Re filament. Slowly raise the current to about 2.7 A until the acid fumes off and a dull glow appears.',
    info: `<p>Redissolve the spot in <b>1 µL 1 M HCl</b>; mix with <b>a few µL silica gel–H₃PO₄ emitter</b>. Load the centre of a single degassed, zone-refined Re ribbon on its bead and posts; air dry, then warm slowly to <b>~2.7 A</b> until residual H₃PO₄ fumes off and a dull glow appears.</p>${geometryNote}`,
    refs: ['procedure', 'emitter'],
  },
  {
    title: 'TIMS · Isotopx Phoenix X62', condition: 'Pb⁺: Daly · UO₂⁺: Faradays',
    caption: 'Measure Pb by Daly peak hopping and U as UO₂⁺ on Faraday cups. Inspect the exterior, then open the source to see the turret and extraction optics.',
    info: '<p>Phoenix X62: <b>62 cm dispersion</b> and <b>9 adjustable Faraday cups</b>. Pb⁺ is measured by Daly peak hopping (or Faraday/Daly dynamic measurement); UO₂⁺ by static collection on <b>three Faradays</b>. Approximate emission ranges: Pb <b>1200–1300 °C</b>; UO₂⁺ <b>1400–1600 °C</b>.</p><p>The reused cabinet, source, flight tube, magnet and collector model has representative exterior and internal geometry. Ion paths are schematic.</p>' + geometryNote,
    refs: ['lab', 'boise', 'phoenix'],
  },
].map((step) => ({ ...step, sources: step.refs.map((id) => CA_SOURCES[id]) }));

// Cylindrical bore approximation; 1 µL = 1e-9 m³.
export function liquidHeight(volumeUL, radiusM) {
  if (!Number.isFinite(volumeUL) || volumeUL < 0 || !Number.isFinite(radiusM) || radiusM <= 0) throw new RangeError('Invalid liquid volume or bore radius');
  return volumeUL * 1e-9 / (Math.PI * radiusM ** 2);
}

// Formed-column internal profile: cylindrical outlet then a conical shoulder.
// Solve packed volume, rather than drawing a nominal 50 µL bed of arbitrary size.
export function resinBed(volumeUL = 50) {
  const radius = 0.0009, bottom = 0.001, shoulder = 0.01615, end = 0.01915, topRadius = 0.00485;
  const volumeAt = (top) => {
    const cylinder = Math.PI * radius ** 2 * (Math.min(top, shoulder) - bottom);
    if (top <= shoulder) return cylinder;
    const h = top - shoulder, r = radius + (topRadius - radius) * h / (end - shoulder);
    return cylinder + Math.PI * h / 3 * (radius ** 2 + radius * r + r ** 2);
  };
  const volume = volumeUL * 1e-9;
  if (!Number.isFinite(volume) || volume < 0 || volume > volumeAt(end)) throw new RangeError('Resin volume outside lower column capacity');
  let lo = bottom, hi = end;
  for (let i = 0; i < 50; i++) { const mid = (lo + hi) / 2; if (volumeAt(mid) < volume) lo = mid; else hi = mid; }
  const top = (lo + hi) / 2;
  return { bottom, top, radius, shoulder, surfaceRadius: radius + (top > shoulder ? (topRadius - radius) * (top - shoulder) / (end - shoulder) : 0) };
}

// A screen-space ruler calibrated at the camera target plane (not an arbitrary
// constant pixel width). Recompute when orbiting/zooming or changing viewport.
export function focusRuler(distance, verticalFovDeg, aspect, viewportWidth) {
  const metresPerPixel = 2 * distance * Math.tan(verticalFovDeg * Math.PI / 360) * aspect / viewportWidth;
  const raw = metresPerPixel * 110;
  const decade = 10 ** Math.floor(Math.log10(raw));
  const length = [1, 2, 5, 10].map((n) => n * decade).reduce((a, b) => Math.abs(a - raw) < Math.abs(b - raw) ? a : b);
  const unit = length < 0.001 ? 'µm' : length < 1 ? 'mm' : 'm';
  const factor = unit === 'µm' ? 1e6 : unit === 'mm' ? 1e3 : 1;
  return { length, pixels: length / metresPerPixel, label: `${Number((length * factor).toPrecision(4))} ${unit}` };
}
