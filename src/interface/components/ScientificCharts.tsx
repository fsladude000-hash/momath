import { useState } from 'react';
import { formatScientific } from '../../core/constants';
import { sampleInverseSquareCurve } from '../../mathematics/gravity';
import { computeVisVivaSpeed, computeConicRadius } from '../../mathematics/kepler';
import { evaluateLogarithmicSpiral } from '../../mathematics/spiral';

interface GravityChartProps {
  mass1Kg: number;
  mass2Kg: number;
  distanceM: number;
}

export function GravityInverseSquareChart({ mass1Kg, mass2Kg, distanceM }: GravityChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const samples = sampleInverseSquareCurve(mass1Kg, mass2Kg, distanceM, 36);
  const maxForce = Math.max(...samples.map((s) => s.forceNewtons), 1e-12);

  const W = 280;
  const H = 132;
  const padL = 34;
  const padR = 12;
  const padT = 12;
  const padB = 22;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const toX = (factor: number) => padL + ((factor - 0.4) / 2.1) * plotW;
  const toY = (force: number) => padT + plotH - (force / maxForce) * plotH;

  const pathD = samples
    .map((s, i) => `${i === 0 ? 'M' : 'L'} ${toX(s.distanceFactor).toFixed(1)} ${toY(s.forceNewtons).toFixed(1)}`)
    .join(' ');

  const currentIdx = samples.findIndex((s) => s.distanceFactor >= 1.0);
  const activePoint = hoverIdx !== null ? samples[hoverIdx] : samples[Math.max(0, currentIdx)];

  return (
    <div className="border border-slate-800 bg-[#080d1a] rounded-md p-2.5">
      <div className="flex items-center justify-between text-[11px] font-mono-tabular text-slate-400 mb-1.5">
        <span>Force vs. Distance (1/r²)</span>
        <span className="text-cyan-300">
          {activePoint ? `${activePoint.distanceFactor.toFixed(2)}r → ${formatScientific(activePoint.forceNewtons, 3)} N` : ''}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-auto overflow-visible"
        onMouseLeave={() => setHoverIdx(null)}
      >
        {/* Grid lines */}
        {[0.25, 0.5, 0.75, 1].map((t) => {
          const y = padT + plotH * (1 - t);
          return (
            <line
              key={t}
              x1={padL}
              y1={y}
              x2={W - padR}
              y2={y}
              stroke="rgba(148,163,184,0.14)"
              strokeDasharray="2 3"
            />
          );
        })}

        {/* Axes */}
        <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#475569" strokeWidth="1" />
        <line x1={padL} y1={padT + plotH} x2={W - padR} y2={padT + plotH} stroke="#475569" strokeWidth="1" />

        {/* Curve */}
        <path d={pathD} fill="none" stroke="#22d3ee" strokeWidth="2" />

        {/* Reference r = 1.0x marker */}
        {currentIdx >= 0 && (
          <circle
            cx={toX(samples[currentIdx].distanceFactor)}
            cy={toY(samples[currentIdx].forceNewtons)}
            r="4"
            fill="#f59e0b"
            stroke="#060911"
            strokeWidth="1.5"
          />
        )}

        {/* Interactive hover targets */}
        {samples.map((s, idx) => (
          <rect
            key={idx}
            x={toX(s.distanceFactor) - 3}
            y={padT}
            width={6}
            height={plotH}
            fill="transparent"
            onMouseEnter={() => setHoverIdx(idx)}
          />
        ))}

        {/* Axis labels */}
        <text x={padL} y={H - 5} fill="#94a3b8" fontSize="9" fontFamily="monospace">
          0.4r
        </text>
        <text x={toX(1.0) - 8} y={H - 5} fill="#f59e0b" fontSize="9" fontFamily="monospace">
          1.0r
        </text>
        <text x={W - padR - 20} y={H - 5} fill="#94a3b8" fontSize="9" fontFamily="monospace">
          2.5r
        </text>
        <text x={4} y={padT + 8} fill="#94a3b8" fontSize="9" fontFamily="monospace">
          Fmax
        </text>
      </svg>
    </div>
  );
}

interface OrbitalVelocityChartProps {
  semiMajorAxisAU: number;
  eccentricity: number;
  centralMassKg: number;
  currentThetaRad: number;
}

export function OrbitalSpeedProfileChart({
  semiMajorAxisAU,
  eccentricity,
  centralMassKg,
  currentThetaRad,
}: OrbitalVelocityChartProps) {
  const W = 280;
  const H = 128;
  const padL = 34;
  const padR = 12;
  const padT = 12;
  const padB = 22;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const aM = semiMajorAxisAU * 1.495978707e11;
  const points: Array<{ deg: number; vKmS: number }> = [];
  for (let deg = 0; deg <= 360; deg += 10) {
    const th = (deg * Math.PI) / 180;
    const rAU = computeConicRadius(semiMajorAxisAU, eccentricity, th);
    const vKmS = computeVisVivaSpeed(rAU * 1.495978707e11, aM, centralMassKg) / 1000;
    points.push({ deg, vKmS });
  }

  const minV = Math.min(...points.map((p) => p.vKmS)) * 0.9;
  const maxV = Math.max(...points.map((p) => p.vKmS)) * 1.08 + 0.1;

  const toX = (deg: number) => padL + (deg / 360) * plotW;
  const toY = (v: number) => padT + plotH - ((v - minV) / (maxV - minV)) * plotH;

  const pathD = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(p.deg).toFixed(1)} ${toY(p.vKmS).toFixed(1)}`)
    .join(' ');

  const normDeg = (((currentThetaRad * 180) / Math.PI) % 360 + 360) % 360;
  const currR = computeConicRadius(semiMajorAxisAU, eccentricity, (normDeg * Math.PI) / 180);
  const currV = computeVisVivaSpeed(currR * 1.495978707e11, aM, centralMassKg) / 1000;

  return (
    <div className="border border-slate-800 bg-[#080d1a] rounded-md p-2.5">
      <div className="flex items-center justify-between text-[11px] font-mono-tabular text-slate-400 mb-1.5">
        <span>Orbital Speed v(θ)</span>
        <span className="text-amber-300">{currV.toFixed(2)} km/s</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
        <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#475569" strokeWidth="1" />
        <line x1={padL} y1={padT + plotH} x2={W - padR} y2={padT + plotH} stroke="#475569" strokeWidth="1" />
        <path d={pathD} fill="none" stroke="#f59e0b" strokeWidth="2" />
        <circle
          cx={toX(normDeg)}
          cy={toY(currV)}
          r="4"
          fill="#22d3ee"
          stroke="#060911"
          strokeWidth="1.5"
        />
        <text x={padL} y={H - 5} fill="#94a3b8" fontSize="9" fontFamily="monospace">
          0° (Peri)
        </text>
        <text x={toX(180) - 18} y={H - 5} fill="#94a3b8" fontSize="9" fontFamily="monospace">
          180° (Apo)
        </text>
        <text x={W - padR - 22} y={H - 5} fill="#94a3b8" fontSize="9" fontFamily="monospace">
          360°
        </text>
      </svg>
    </div>
  );
}

interface SpiralGrowthChartProps {
  scaleA: number;
  b: number;
}

export function SpiralExponentialChart({ scaleA, b }: SpiralGrowthChartProps) {
  const W = 280;
  const H = 122;
  const padL = 34;
  const padR = 12;
  const padT = 12;
  const padB = 22;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const maxTh = Math.PI * 3.0;
  const pts: Array<{ th: number; r: number }> = [];
  for (let i = 0; i <= 30; i++) {
    const th = (i / 30) * maxTh;
    pts.push({ th, r: evaluateLogarithmicSpiral(scaleA, b, th) });
  }
  const maxR = Math.max(...pts.map((p) => p.r), 1);

  const toX = (th: number) => padL + (th / maxTh) * plotW;
  const toY = (r: number) => padT + plotH - (r / maxR) * plotH;

  const pathD = pts
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(p.th).toFixed(1)} ${toY(p.r).toFixed(1)}`)
    .join(' ');

  return (
    <div className="border border-slate-800 bg-[#080d1a] rounded-md p-2.5">
      <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular text-slate-400 mb-1.5">
        <span>Spiral Curve r(θ) = a·e^(bθ)</span>
        <span className="text-cyan-300 shrink-0">b = {b.toFixed(2)}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
        <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#475569" strokeWidth="1" />
        <line x1={padL} y1={padT + plotH} x2={W - padR} y2={padT + plotH} stroke="#475569" strokeWidth="1" />
        <path d={pathD} fill="none" stroke="#e5b85c" strokeWidth="2" />
        <text x={padL} y={H - 5} fill="#94a3b8" fontSize="9" fontFamily="monospace">
          0 rad
        </text>
        <text x={W - padR - 26} y={H - 5} fill="#94a3b8" fontSize="9" fontFamily="monospace">
          3π rad
        </text>
      </svg>
    </div>
  );
}
