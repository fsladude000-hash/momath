import test from 'node:test';
import assert from 'node:assert/strict';
import { computeWhatIfModel } from './whatIfEngine';

test('Experiment A: Doubling Sun mass tightens semi-major axis and shortens orbital period', () => {
  const model = computeWhatIfModel('sun-mass-double', 2.0);
  assert.equal(model.boundOrbit, true);
  assert.ok(model.modifiedSemiMajorAU < 0.75, `Expected tighter orbit, got ${model.modifiedSemiMajorAU}`);
  assert.ok(model.modifiedPeriodDays < model.originalPeriodDays * 0.6);
});

test('Experiment B: Increasing Earth velocity past sqrt(2)*v0 triggers escape trajectory', () => {
  const bound = computeWhatIfModel('earth-velocity-boost', 1.25);
  assert.equal(bound.boundOrbit, true);
  assert.ok(bound.modifiedSemiMajorAU > 1.5);

  const escape = computeWhatIfModel('earth-velocity-boost', 1.45);
  assert.equal(escape.boundOrbit, false);
  assert.ok(escape.modifiedEccentricity >= 1.0);
});

test('Experiment D: Doubling orbital distance multiplies period by 2^(3/2) ≈ 2.828', () => {
  const model = computeWhatIfModel('double-distance', 2.0);
  const ratio = model.modifiedPeriodDays / model.originalPeriodDays;
  assert.ok(Math.abs(ratio - Math.SQRT2 * 2) < 1e-4, `Expected ~2.8284, got ${ratio}`);
});

test('Experiment E: Halving G reaches escape threshold', () => {
  const weakBound = computeWhatIfModel('weak-gravity', 0.65);
  assert.equal(weakBound.boundOrbit, true);
  assert.ok(weakBound.modifiedSemiMajorAU > 2.0);

  const unbound = computeWhatIfModel('weak-gravity', 0.45);
  assert.equal(unbound.boundOrbit, false);
});
