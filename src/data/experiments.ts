import type {
  MathChallengeQuestion,
  TourStep,
  WhatIfExperimentDefinition,
} from '../core/types';

export const WHAT_IF_EXPERIMENTS: WhatIfExperimentDefinition[] = [
  {
    id: 'sun-mass-double',
    code: 'EXPERIMENT A',
    title: "What If the Sun's Mass Doubles?",
    question:
      'How does doubling solar mass M alter orbital velocity, period, and trajectory shape if Earth keeps its instantaneous speed?',
    parameterLabel: 'Solar Mass Multiplier',
    parameterUnit: 'M_☉',
    min: 0.5,
    max: 3.0,
    step: 0.1,
    defaultValue: 2.0,
    originalValue: 1.0,
    assumptions: [
      'Earth starts at r₀ = 1.00 AU with original tangential speed v₀ = 29.78 km/s.',
      'Angular momentum h = r₀ · v₀ is conserved instantaneously at t = 0.',
      'Only two-body Newtonian gravity between Sun and Earth is modeled.',
    ],
    scientificPrinciple:
      'When M doubles instantaneously, gravitational pull doubles at 1 AU while Earth’s initial velocity remains 29.78 km/s. Specific orbital energy drops deeply negative, pulling Earth into a tighter, faster, eccentric orbit with perihelion inside Venus’s orbit!',
  },
  {
    id: 'earth-velocity-boost',
    code: 'EXPERIMENT B',
    title: "What If Earth's Orbital Velocity Increases?",
    question:
      'What happens to Earth’s orbit as tangential velocity rises toward √2 × v₀ (escape velocity = 42.1 km/s)?',
    parameterLabel: 'Initial Velocity Multiplier',
    parameterUnit: 'v₀',
    min: 0.65,
    max: 1.5,
    step: 0.05,
    defaultValue: 1.25,
    originalValue: 1.0,
    assumptions: [
      'Earth starts at perihelion r₀ = 1.00 AU with central solar mass fixed at 1.00 M_☉.',
      'Perturbation multiplies tangential velocity v = k · v₀.',
      'At k ≥ √2 ≈ 1.414, total mechanical energy becomes ≥ 0 (parabolic/hyperbolic escape).',
    ],
    scientificPrinciple:
      'Raising initial speed increases specific orbital energy ε = v²/2 − μ/r. The orbit stretches outward toward Mars and Jupiter, lengthening the year via Kepler’s Third Law until k ≥ 1.414 breaks gravitational binding completely.',
  },
  {
    id: 'high-eccentricity',
    code: 'EXPERIMENT C',
    title: 'What If Orbital Eccentricity Increases?',
    question:
      'How does increasing eccentricity e while holding semi-major axis a = 1 AU transform seasonal velocity and solar flux?',
    parameterLabel: 'Orbital Eccentricity (e)',
    parameterUnit: '',
    min: 0.0,
    max: 0.85,
    step: 0.05,
    defaultValue: 0.6,
    originalValue: 0.017,
    assumptions: [
      'Semi-major axis remains fixed at a = 1.00 AU, so orbital period T stays 365.25 days.',
      'Perihelion shrinks to a(1−e) and aphelion expands to a(1+e).',
      'Solar irradiance scales inversely with distance squared (1/r²).',
    ],
    scientificPrinciple:
      'By Kepler’s Third Law, orbital period depends only on semi-major axis a, not eccentricity e. Yet at e = 0.60, Earth plunges to 0.40 AU (receiving 6.25× solar intensity) and swings out to 1.60 AU (0.39× solar intensity), racing 4× faster at perihelion than aphelion.',
  },
  {
    id: 'double-distance',
    code: 'EXPERIMENT D',
    title: 'What If a Planet Moves Twice as Far?',
    question:
      'If a planet orbits at a′ = 2.00 AU instead of 1.00 AU, how do its orbital speed and year length change?',
    parameterLabel: 'Orbital Distance (a)',
    parameterUnit: 'AU',
    min: 0.5,
    max: 4.0,
    step: 0.1,
    defaultValue: 2.0,
    originalValue: 1.0,
    assumptions: [
      'Planet enters a near-circular orbit at the new semi-major axis a′.',
      'Solar mass remains 1.00 M_☉.',
      'Circular equilibrium velocity scales as v ∝ a^(-1/2), period as T ∝ a^(3/2).',
    ],
    scientificPrinciple:
      'Doubling orbital radius a → 2a does NOT double the year! Kepler’s Third Law (T² ∝ a³) multiplies the orbital period by 2^(3/2) = 2.828× (1,033 days), while equilibrium speed drops by 1/√2 = 0.707× (21.06 km/s).',
  },
  {
    id: 'weak-gravity',
    code: 'EXPERIMENT E',
    title: 'What If Gravitational Attraction Decreases?',
    question:
      'What happens if the universal gravitational constant G weakens while planets retain their current orbital momentum?',
    parameterLabel: 'Gravitational Constant (G)',
    parameterUnit: 'G₀',
    min: 0.45,
    max: 1.5,
    step: 0.05,
    defaultValue: 0.65,
    originalValue: 1.0,
    assumptions: [
      'Effective gravitational constant becomes G′ = k · G₀ instantaneously.',
      'Earth starts at r₀ = 1.00 AU with v₀ = 29.78 km/s.',
      'If G′ drops below 0.50 G₀, v₀ exceeds the new escape velocity √(2G′M/r₀) and Earth escapes.',
    ],
    scientificPrinciple:
      'Weakening G reduces inward centripetal pull. Earth drifts outward into a much larger, slower elliptical orbit; if G drops to half its value (0.50 G₀), Earth’s existing 29.78 km/s speed becomes exact escape velocity!',
  },
];

export const DISCOVER_TOUR_STEPS: TourStep[] = [
  {
    id: 'tour-kepler-orbits',
    stepNumber: 1,
    title: 'Elliptical Motion & Kepler’s Laws',
    environment: 'orbital-mechanics',
    discoveryHeadline: 'Planets Do Not Move at Constant Speed',
    equation: 'v = √(GM · (2/r − 1/a))   &   r(θ) = a(1 − e²) / (1 + e cos θ)',
    explanation:
      'Watch the equal-area sweep and velocity vector: as the orbiting body approaches periapsis, gravitational potential energy converts into kinetic energy, accelerating the planet so equal areas are swept in equal times.',
    judgePrompt:
      'Try dragging Eccentricity up to 0.65 in the bottom control bar to see periapsis acceleration jump dramatically.',
  },
  {
    id: 'tour-inverse-square',
    stepNumber: 2,
    title: 'The Inverse-Square Law of Gravity',
    environment: 'gravity-lab',
    discoveryHeadline: 'Doubling Distance Cuts Force by 4×',
    equation: 'F = G · (m₁ · m₂) / r²',
    explanation:
      'Gravity radiates through three-dimensional space across spherical shells of area 4πr². As separation r doubles, gravitational flux dilutes across four times the area, producing the sharp hyperbolic decay curve on the right.',
    judgePrompt:
      'Slide Distance from 1× to 2× and verify that Force drops to exactly 25% of its initial Newton value.',
  },
  {
    id: 'tour-eclipse-geometry',
    stepNumber: 3,
    title: 'Cosmic Angular Coincidence',
    environment: 'geometry-space',
    discoveryHeadline: 'Why Solar Eclipses Are Geometrically Possible',
    equation: 'θ = 2 · arctan(R / d) ≈ 0.52°',
    explanation:
      'The Sun’s diameter is 400× larger than the Moon’s, yet it sits ~390× farther from Earth. By basic right-triangle trigonometry, both subtend ~0.52° in our sky—making total solar eclipses possible only when the Moon crosses an ecliptic node.',
    judgePrompt:
      'Set Inclination to 0° and Lunar Angle to 0° to align the umbra cone directly onto Earth.',
  },
  {
    id: 'tour-galaxy-spiral',
    stepNumber: 4,
    title: 'Logarithmic Spirals in Galaxies',
    environment: 'galaxy-explorer',
    discoveryHeadline: 'Self-Similar Exponential Geometry Across Light-Years',
    equation: 'r(θ) = a · e^(b · θ)',
    explanation:
      'Grand-design spiral galaxies approximate logarithmic spirals because a constant pitch angle ψ = arctan(b) preserves shape across scales. Yet real galaxies deviate due to density waves, central bars, and dark-matter-driven flat rotation curves.',
    judgePrompt:
      'Adjust spiral tightness b and watch both the 3D star arms and the mathematical pitch angle ψ update live.',
  },
  {
    id: 'tour-what-if-gravity',
    stepNumber: 5,
    title: 'Escape Velocity & Cosmic Stability',
    environment: 'what-if-lab',
    whatIfPreset: 'earth-velocity-boost',
    discoveryHeadline: 'A 41.4% Speed Increase Unbinds Earth Forever',
    equation: 'v_escape = √2 · v_circular ≈ 42.12 km/s',
    explanation:
      'Comparing the original cyan orbit against the perturbed gold trajectory proves how delicately balanced our Solar System is: multiplying Earth’s orbital speed by √2 flips specific orbital energy from negative (bound) to zero (escape).',
    judgePrompt:
      'Push the Velocity Multiplier slider past 1.41× to witness Earth transition from a closed ellipse to an escape trajectory.',
  },
];

export const MATH_CHALLENGE_QUESTIONS: MathChallengeQuestion[] = [
  {
    id: 'q1-kepler-period',
    category: "Kepler's Third Law",
    difficulty: 'Standard',
    question:
      'A newly discovered exoplanet orbits a Sun-like star (1.0 M_☉) at a semi-major axis of a = 4.0 AU. What is its orbital period?',
    givenData: ['Central mass M = 1.0 M_☉', 'Semi-major axis a = 4.0 AU', 'Kepler III: T² = a³ (in years & AU)'],
    options: [
      { id: 'a', label: '4.0 Earth years' },
      { id: 'b', label: '8.0 Earth years' },
      { id: 'c', label: '16.0 Earth years' },
      { id: 'd', label: '64.0 Earth years' },
    ],
    correctOptionId: 'b',
    solutionSteps: [
      'Use Kepler’s Third Law in solar units: T² = a³.',
      'Substitute a = 4.0 AU: T² = 4.0³ = 64.',
      'Take the square root: T = √64 = 8.0 Earth years.',
    ],
    takeaway:
      'Orbital period grows faster than distance (T ∝ a^(3/2)) because larger orbits both cover a longer circumference and move slower.',
  },
  {
    id: 'q2-inverse-square',
    category: 'Universal Gravitation',
    difficulty: 'Standard',
    question:
      'Two asteroids attract each other with gravitational force F₀ at distance r. If both masses double and their separation triples (3r), what is the new force?',
    givenData: ['F = G(m₁m₂)/r²', 'm₁′ = 2m₁,  m₂′ = 2m₂', 'r′ = 3r'],
    options: [
      { id: 'a', label: '(4 / 9) F₀' },
      { id: 'b', label: '(2 / 3) F₀' },
      { id: 'c', label: '(4 / 3) F₀' },
      { id: 'd', label: '(1 / 9) F₀' },
    ],
    correctOptionId: 'a',
    solutionSteps: [
      'Numerator scales by 2 × 2 = 4.',
      'Denominator scales by r′² = (3r)² = 9r².',
      'Therefore F′ = (4 / 9) · F₀ ≈ 0.444 F₀.',
    ],
    takeaway:
      'Distance enters Newton’s law squared, so tripling separation weakens gravity by 9×—easily overpowering doubling both masses.',
  },
  {
    id: 'q3-escape-velocity',
    category: 'Orbital Energy',
    difficulty: 'Advanced',
    question:
      'Earth orbits the Sun at ~29.78 km/s in a near-circular orbit. Roughly what minimum speed at 1 AU is required to escape the Solar System completely?',
    givenData: ['v_circ = √(GM/r) = 29.78 km/s', 'v_esc = √(2GM/r) = √2 · v_circ'],
    options: [
      { id: 'a', label: '35.4 km/s' },
      { id: 'b', label: '42.1 km/s' },
      { id: 'c', label: '59.6 km/s' },
      { id: 'd', label: '89.3 km/s' },
    ],
    correctOptionId: 'b',
    solutionSteps: [
      'Zero specific orbital energy occurs when ½v² = GM/r, giving v_esc = √(2GM/r).',
      'Since v_circ = √(GM/r), we have v_esc = √2 × v_circ.',
      'v_esc ≈ 1.4142 × 29.78 km/s ≈ 42.12 km/s.',
    ],
    takeaway:
      'From any circular orbit, adding only 41.4% more speed (multiplying by √2) unbinds an object onto a parabolic escape trajectory.',
  },
  {
    id: 'q4-parallax',
    category: 'Space Geometry',
    difficulty: 'Advanced',
    question:
      'Proxima Centauri exhibits an annual trigonometric parallax angle of p = 0.7685 arcseconds from a 1 AU baseline. How far away is it in light-years?',
    givenData: ['d(pc) = 1 / p(arcsec)', '1 parsec ≈ 3.2616 light-years', 'p = 0.7685″'],
    options: [
      { id: 'a', label: '1.30 light-years' },
      { id: 'b', label: '2.51 light-years' },
      { id: 'c', label: '4.24 light-years' },
      { id: 'd', label: '8.60 light-years' },
    ],
    correctOptionId: 'c',
    solutionSteps: [
      'Compute distance in parsecs: d = 1 / 0.7685 ≈ 1.3012 pc.',
      'Convert parsecs to light-years: 1.3012 × 3.2616 ≈ 4.244 light-years.',
    ],
    takeaway:
      'Trigonometric parallax forms the very first rung of the cosmic distance ladder without any assumptions about a star’s brightness.',
  },
  {
    id: 'q5-spiral',
    category: 'Galactic Geometry',
    difficulty: 'Olympiad',
    question:
      'A spiral arm follows r(θ) = a · e^(bθ) with growth rate b = 0.22. By what factor does radius r increase after one full 2π radian revolution?',
    givenData: ['r(θ) = a · e^(bθ)', 'b = 0.22', 'Δθ = 2π ≈ 6.2832 rad'],
    options: [
      { id: 'a', label: '1.38×' },
      { id: 'b', label: '2.72×' },
      { id: 'c', label: '3.98×' },
      { id: 'd', label: '6.28×' },
    ],
    correctOptionId: 'c',
    solutionSteps: [
      'Ratio r(θ + 2π) / r(θ) = e^(b · 2π).',
      'Exponent: 0.22 × 6.2832 ≈ 1.3823.',
      'e^1.3823 ≈ 3.984×.',
    ],
    takeaway:
      'Unlike an Archimedean spiral (constant spacing), a logarithmic spiral expands geometrically by a constant multiplier e^(2πb) each turn.',
  },
];
