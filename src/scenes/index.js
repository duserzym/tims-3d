// Navigation metadata stays small; geometry and physics are imported on demand.
const scene = (id, title, group, icon, blurb, load) => ({ id, title, group, icon, blurb, load });
export const SCENES = [
  scene('instrument', 'TIMS instruments', 'Instruments', '⌬', 'Explodable instruments with traced ion optics', () => import('./instrument.js')),
  scene('nuBrochure', 'Nu TIMS brochure', 'Instruments', '❶', 'Feature tour and Zoom Optics demonstration', () => import('./nuBrochure.js')),
  scene('source', 'Source potentials & selector tuning', 'Ion source', '⚡', 'Lens fields, ion trajectories and auto-tuning', () => import('./source.js')),
  scene('filaments', 'Filaments: 1, 2, 3 & element usage', 'Ion source', '♨', 'Filament configurations, thermal glow and element usage', () => import('./filaments.js')),
  scene('faraday', 'Faraday cup & Johnson noise', 'Detectors', '⊔', 'Cup assembly, amplifier and noise budget', () => import('./faraday.js')),
  scene('amplifier', 'Inside the amplifiers', 'Detectors', '∫', 'Resistor feedback and capacitor integration', () => import('./amplifier.js')),
  scene('daly', 'Daly detector', 'Detectors', '◎', 'Ion conversion, scintillator and photomultiplier', () => import('./daly.js')),
  scene('ionCounter', 'Ion counter (SEM)', 'Detectors', '⋰', 'Dynode cascade, counting efficiency and ageing', () => import('./ionCounter.js')),
  scene('detectorSignal', 'Inside the detector signal chain', 'Detectors', '⋱', 'Step through signal conversion and counting', () => import('./detectorSignal.js')),
  scene('compare', 'Daly vs ion counter', 'Detectors', '⇄', 'Compare detection, mass bias and yield drift', () => import('./compare.js')),
  scene('totalEvap', 'Total evaporation (total ionization)', 'Method', '∑', 'Rayleigh fractionation and integrated collection', () => import('./totalEvap.js')),
  scene('fractionation', 'Where U/Pb fractionates in TIMS', 'Method', '↗', 'Pb, uranium oxides and double-spike correction', () => import('./fractionation.js')),
  scene('caidtims', 'CA-ID-TIMS zircon method', 'Method', '◇', 'Nine steps from annealing to TIMS measurement', () => import('./caidtims.js')),
];
