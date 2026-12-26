import assert from 'node:assert/strict';
import { test } from 'node:test';
import { solveFast, solveExact, heuristic, effectiveProximity, makeRng, renderAssigned, cropRect } from './engine.js';

function scoreOf(source, target, weights, n, prox, assignments) {
  const pe = effectiveProximity(prox, n);
  let sum = 0;
  for (let i = 0; i < n * n; i++) {
    const j = assignments[i];
    sum += heuristic(j % n, Math.floor(j / n), i % n, Math.floor(i / n),
      ...source.slice(j * 3, j * 3 + 3), ...target.slice(i * 3, i * 3 + 3), weights[i], pe);
  }
  return sum;
}

function fixture(n, seed = 7) {
  const count = n * n, rng = makeRng(seed);
  const source = Uint8Array.from({ length: count * 3 }, () => rng() * 256);
  const target = Uint8Array.from({ length: count * 3 }, () => rng() * 256);
  const weights = Uint8Array.from({ length: count }, (_, i) => i % 256);
  return { source, target, weights };
}

test('swapping retains every pixel exactly once and tracks its cost from its original position', () => {
  const n = 16, count = n * n;
  const { source, target, weights } = fixture(n);
  const prox = 3;
  const { assignments, cost } = solveFast({ source, target, weights, n, prox });
  assert.equal(new Set(assignments).size, count);
  assert.equal(cost, scoreOf(source, target, weights, n, prox, assignments));
  assert.ok(cost < scoreOf(source, target, weights, n, prox, Uint32Array.from({ length: count }, (_, i) => i)));
});

test('exact solver returns a permutation and never costs more than the fast solver', () => {
  const n = 8, count = n * n;
  const { source, target, weights } = fixture(n, 11);
  const prox = 2;
  const fast = solveFast({ source, target, weights, n, prox, seed: 5 });
  const exact = solveExact({ source, target, weights, n, prox });
  assert.equal(new Set(exact.assignments).size, count);
  assert.equal(exact.cost, scoreOf(source, target, weights, n, prox, exact.assignments));
  assert.ok(exact.cost <= fast.cost + 1e-6);
});

test('output pixels are a rearrangement of source pixels, never new colours', () => {
  const n = 8, count = n * n;
  const { source, target, weights } = fixture(n, 3);
  const { assignments } = solveFast({ source, target, weights, n, prox: 0 });
  const rgba = renderAssigned(source, assignments, n);
  const key = (r, g, b) => `${r},${g},${b}`;
  const bag = new Map();
  for (let i = 0; i < count; i++) {
    const k = key(source[i * 3], source[i * 3 + 1], source[i * 3 + 2]);
    bag.set(k, (bag.get(k) || 0) + 1);
  }
  for (let i = 0; i < count; i++) {
    const k = key(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]);
    assert.ok(bag.get(k) > 0, `unexpected colour ${k}`);
    bag.set(k, bag.get(k) - 1);
  }
  assert.ok([...bag.values()].every((v) => v === 0));
});

test('fast solver is deterministic for a fixed seed', () => {
  const n = 8;
  const { source, target, weights } = fixture(n, 9);
  const a = solveFast({ source, target, weights, n, prox: 4, seed: 42 });
  const b = solveFast({ source, target, weights, n, prox: 4, seed: 42 });
  assert.deepEqual(a.assignments, b.assignments);
  assert.equal(a.cost, b.cost);
});

test('cropRect stays square, inside the image, and clamps x/y', () => {
  const r = cropRect(960, 1282, 0, -0.25, 1);
  assert.equal(r.size, 960);
  assert.equal(r.x, 0);
  assert.equal(r.y, 121);
  const zoom = cropRect(960, 1282, 0, 0, 2);
  assert.equal(zoom.size, 480);
  assert.equal(zoom.x, 240);
  assert.equal(zoom.y, 401);
  assert.deepEqual(cropRect(960, 1282, 9, -9, 1), cropRect(960, 1282, 1, -1, 1));
  const tiny = cropRect(10, 4, 0, 0, 1);
  assert.equal(tiny.size, 4);
  assert.equal(tiny.y, 0);
});
