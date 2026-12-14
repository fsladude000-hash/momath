/**
 * Fundamental SI physical and astronomical constants (IAU / CODATA)
 */
export const PHYSICS_CONSTANTS = {
  /** Universal gravitational constant (m^3 kg^-1 s^-2) */
  G: 6.67430e-11,
  /** Astronomical Unit in meters (IAU 2012 exact) */
  AU_METERS: 1.495978707e11,
  /** Solar mass in kg */
  SOLAR_MASS_KG: 1.98847e30,
  /** Standard gravitational parameter of the Sun GM_sun (m^3 s^-2) */
  GM_SUN: 1.32712440018e20,
  /** Earth mass in kg */
  EARTH_MASS_KG: 5.97219e24,
  /** Earth mean radius in meters */
  EARTH_RADIUS_M: 6.371e6,
  /** Moon mean radius in meters */
  MOON_RADIUS_M: 1.7374e6,
  /** Sun radius in meters */
  SUN_RADIUS_M: 6.9634e8,
  /** Earth-Moon mean distance in meters */
  EARTH_MOON_DIST_M: 3.844e8,
  /** Seconds per Julian day */
  SECONDS_PER_DAY: 86400,
  /** Days per Julian year */
  DAYS_PER_YEAR: 365.25,
  /** Parsec in meters */
  PARSEC_METERS: 3.085677581491367e16,
  /** Light year in meters */
  LIGHT_YEAR_METERS: 9.4607304725808e15,
} as const;

export const QUALITY_CONFIG = {
  low: {
    label: 'Low',
    starCount: 2500,
    galaxyStars: 12000,
    sphereSegments: 24,
    orbitSegments: 96,
    enableBloom: false,
    enableShadows: false,
    pixelRatioMax: 1,
  },
  medium: {
    label: 'Medium',
    starCount: 4500,
    galaxyStars: 24000,
    sphereSegments: 36,
    orbitSegments: 144,
    enableBloom: true,
    enableShadows: false,
    pixelRatioMax: 1.5,
  },
  high: {
    label: 'High',
    starCount: 7000,
    galaxyStars: 40000,
    sphereSegments: 48,
    orbitSegments: 192,
    enableBloom: true,
    enableShadows: true,
    pixelRatioMax: 2,
  },
  ultra: {
    label: 'Ultra',
    starCount: 10000,
    galaxyStars: 65000,
    sphereSegments: 64,
    orbitSegments: 256,
    enableBloom: true,
    enableShadows: true,
    pixelRatioMax: 2,
  },
} as const;

/**
 * Formats a physical number in clean scientific notation or fixed decimal.
 */
export function formatScientific(value: number, sigFigs = 4): string {
  if (!Number.isFinite(value)) return '—';
  if (value === 0) return '0';
  const abs = Math.abs(value);
  if (abs >= 1e5 || abs < 1e-2) {
    const expStr = value.toExponential(Math.max(1, sigFigs - 1));
    const [mantissa, exponent] = expStr.split('e');
    const cleanExp = exponent.replace('+', '');
    return `${mantissa} × 10^${cleanExp}`;
  }
  return value.toPrecision(sigFigs).replace(/\.?0+$/, '');
}
