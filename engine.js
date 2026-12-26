// Jokowify engine: pure pixel-rearrangement solver. No DOM, runs in browser, worker, or Node.
// A source image and a Jokowi target are cut into n x n cells. Every target cell gets exactly
// one source pixel, chosen to minimise colour error on the face while keeping pixels near home.

export const DEFAULT_PROXIMITY = 13;
export const MAX_EXACT_SIDE = 32;

/**
 * Square crop of a w x h image. x/y in [-1, 1] slide the square, scale >= 1 zooms in.
 * Returns integer pixel rect { x, y, size }.
 */
export function cropRect(w, h, x = 0, y = 0, scale = 1) {
  const s = Math.max(1, scale);
  const base = Math.min(w, h);
  let size = Math.max(1, Math.floor(base / s));
  size = Math.min(size, w, h);
  const maxX = w - size;
  const maxY = h - size;
  const cx = Math.min(1, Math.max(-1, x));
  const cy = Math.min(1, Math.max(-1, y));
  return {
    x: Math.round(((cx + 1) * 0.5) * maxX),
    y: Math.round(((cy + 1) * 0.5) * maxY),
    size,
  };
}

/** Squared RGB distance weighted by target importance, plus a quartic proximity penalty. */
export function heuristic(ax, ay, bx, by, ar, ag, ab, br, bg, bb, weight, prox) {
  const dx = ax - bx;
  const dy = ay - by;
  const spatial = dx * dx + dy * dy;
  const dr = ar - br;
  const dg = ag - bg;
  const db = ab - bb;
  const color = dr * dr + dg * dg + db * db;
  const s = spatial * prox;
  return color * weight + s * s;
}

/** Proximity is defined at 128 px; rescale so the feel stays constant across resolutions. */
export function effectiveProximity(prox, n) {
  return (prox * 128) / n;
}

/** Deterministic 32-bit PRNG (mulberry32). */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Fast solver: annealed random-swap local search, the same family as obamify's "fast algorithm".
 * Starts from the untouched input (pixel i at cell i) and only accepts swaps that lower total cost.
 *
 * @param {object} opts
 * @param {Uint8Array} opts.source  RGB triples, n*n*3
 * @param {Uint8Array} opts.target  RGB triples, n*n*3
 * @param {Uint8Array} opts.weights importance per target cell, n*n (0..255)
 * @param {number} opts.n
 * @param {number} [opts.prox]
 * @param {number} [opts.seed]
 * @param {number} [opts.attemptsPerPixel]
 * @param {(info:{progress:number, generation:number, assignments:Uint32Array, done:boolean}) => void} [opts.onProgress]
 * @param {() => boolean} [opts.isCancelled]
 * @returns {{assignments: Uint32Array, generations: number, swaps: number, cost: number}}
 */
export function solveFast(opts) {
  const {
    source, target, weights, n,
    prox = DEFAULT_PROXIMITY,
    seed = 12345,
    attemptsPerPixel = 8,
    onProgress,
    isCancelled,
  } = opts;

  const count = n * n;
  const proxEff = effectiveProximity(prox, n);
  const rng = makeRng(seed);

  // pixelAt[cell] = source pixel id currently sitting at that cell. Identity = original image.
  const pixelAt = new Uint32Array(count);
  const h = new Float64Array(count);

  for (let i = 0; i < count; i++) {
    pixelAt[i] = i;
    const x = i % n;
    const y = (i / n) | 0;
    h[i] = heuristic(x, y, x, y, source[i * 3], source[i * 3 + 1], source[i * 3 + 2], target[i * 3], target[i * 3 + 1], target[i * 3 + 2], weights[i], proxEff);
  }

  const assignments = new Uint32Array(count);
  const snapshot = () => {
    assignments.set(pixelAt);
    return assignments;
  };
  snapshot();

  let maxDist = n;
  let generation = 0;
  let totalSwaps = 0;
  let lastReport = 0;

  while (true) {
    let swaps = 0;
    const attempts = attemptsPerPixel * count;
    const range = 2 * maxDist + 1;

    for (let k = 0; k < attempts; k++) {
      const a = (rng() * count) | 0;
      const ax = a % n;
      const ay = (a / n) | 0;

      let bx = ax + ((rng() * range) | 0) - maxDist;
      let by = ay + ((rng() * range) | 0) - maxDist;
      if (bx < 0) bx = 0; else if (bx >= n) bx = n - 1;
      if (by < 0) by = 0; else if (by >= n) by = n - 1;
      const b = by * n + bx;
      if (a === b) continue;

      const pa = pixelAt[a];
      const pb = pixelAt[b];
      const sa = pa * 3, sb = pb * 3;
      const ta = a * 3, tb = b * 3;
      const pax = pa % n, pay = (pa / n) | 0;
      const pbx = pb % n, pby = (pb / n) | 0;

      // Cost of each pixel at the other cell. Proximity is measured from its original home.
      const aOnB = heuristic(pax, pay, bx, by, source[sa], source[sa + 1], source[sa + 2], target[tb], target[tb + 1], target[tb + 2], weights[b], proxEff);
      const bOnA = heuristic(pbx, pby, ax, ay, source[sb], source[sb + 1], source[sb + 2], target[ta], target[ta + 1], target[ta + 2], weights[a], proxEff);

      if (h[a] + h[b] - aOnB - bOnA > 0) {
        pixelAt[a] = pb;
        pixelAt[b] = pa;
        h[a] = bOnA;
        h[b] = aOnB;
        swaps++;
      }
    }

    totalSwaps += swaps;
    generation++;

    const done = maxDist < 4 && swaps < 10;
    const progress = Math.min(1, Math.max(0, 1 - (maxDist - 2) / Math.max(1, n - 2)));
    const now = Date.now();
    if (onProgress && (done || now - lastReport > 70)) {
      lastReport = now;
      onProgress({ progress, generation, swaps: totalSwaps, assignments: snapshot(), done });
    }
    if (isCancelled && isCancelled()) break;
    if (done || generation > 4000) break;

    maxDist = Math.trunc(Math.max(maxDist * 0.99, 2));
  }

  let cost = 0;
  for (let i = 0; i < count; i++) cost += h[i];
  return { assignments: snapshot(), generations: generation, swaps: totalSwaps, cost };
}

/**
 * Exact solver: Hungarian / Kuhn–Munkres on the full n^2 x n^2 cost matrix.
 * O(n^6) in grid side n, only practical for small grids (n <= 32).
 */
export function solveExact(opts) {
  const {
    source, target, weights, n,
    prox = DEFAULT_PROXIMITY,
    onProgress,
    isCancelled,
  } = opts;
  const count = n * n;
  const proxEff = effectiveProximity(prox, n);

  // Precompute cost matrix: cost[row * count + col], row = target cell, col = source cell.
  const cost = new Float64Array(count * count);
  for (let row = 0; row < count; row++) {
    const tx = row % n, ty = (row / n) | 0;
    const tr = target[row * 3], tg = target[row * 3 + 1], tb = target[row * 3 + 2];
    const w = weights[row];
    const base = row * count;
    for (let col = 0; col < count; col++) {
      const sx = col % n, sy = (col / n) | 0;
      cost[base + col] = heuristic(tx, ty, sx, sy, tr, tg, tb, source[col * 3], source[col * 3 + 1], source[col * 3 + 2], w, proxEff);
    }
  }

  // Hungarian algorithm for minimum-cost perfect matching (1-indexed potentials).
  const u = new Float64Array(count + 1);
  const v = new Float64Array(count + 1);
  const p = new Int32Array(count + 1);
  const way = new Int32Array(count + 1);
  const minv = new Float64Array(count + 1);
  const used = new Uint8Array(count + 1);
  const assignments = new Uint32Array(count);

  for (let i = 1; i <= count; i++) {
    p[0] = i;
    let j0 = 0;
    minv.fill(Infinity);
    used.fill(0);
    do {
      used[j0] = 1;
      const i0 = p[j0];
      let delta = Infinity;
      let j1 = 0;
      const rowBase = (i0 - 1) * count;
      for (let j = 1; j <= count; j++) {
        if (used[j]) continue;
        const cur = cost[rowBase + j - 1] - u[i0] - v[j];
        if (cur < minv[j]) { minv[j] = cur; way[j] = j0; }
        if (minv[j] < delta) { delta = minv[j]; j1 = j; }
      }
      for (let j = 0; j <= count; j++) {
        if (used[j]) { u[p[j]] += delta; v[j] -= delta; }
        else minv[j] -= delta;
      }
      j0 = j1;
    } while (p[j0] !== 0);
    do {
      const j1 = way[j0];
      p[j0] = p[j1];
      j0 = j1;
    } while (j0 !== 0);

    if (onProgress && (i % 8 === 0 || i === count)) {
      // Partial matching: rows already matched are final for those rows.
      assignments.fill(0);
      for (let j = 1; j <= count; j++) {
        if (p[j] > 0) assignments[p[j] - 1] = j - 1;
      }
      onProgress({ progress: i / count, generation: i, swaps: 0, assignments, done: i === count });
    }
    if (isCancelled && isCancelled()) break;
  }

  // p[j] = row matched to column j. Invert to target row -> source column.
  for (let j = 1; j <= count; j++) {
    if (p[j] > 0) assignments[p[j] - 1] = j - 1;
  }
  let total = 0;
  for (let row = 0; row < count; row++) total += cost[row * count + assignments[row]];
  return { assignments, generations: count, swaps: 0, cost: total };
}

/** Paint the rearranged pixels: output cell i receives source pixel assignments[i]. */
export function renderAssigned(source, assignments, n) {
  const out = new Uint8ClampedArray(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    const s = assignments[i] * 3;
    const o = i * 4;
    out[o] = source[s];
    out[o + 1] = source[s + 1];
    out[o + 2] = source[s + 2];
    out[o + 3] = 255;
  }
  return out;
}

/** RGB bytes -> RGBA bytes. */
export function rgbToRgba(rgb, count) {
  const out = new Uint8ClampedArray(count * 4);
  for (let i = 0; i < count; i++) {
    out[i * 4] = rgb[i * 3];
    out[i * 4 + 1] = rgb[i * 3 + 1];
    out[i * 4 + 2] = rgb[i * 3 + 2];
    out[i * 4 + 3] = 255;
  }
  return out;
}

/** RGBA bytes -> RGB bytes. */
export function rgbaToRgb(rgba, count) {
  const out = new Uint8Array(count * 3);
  for (let i = 0; i < count; i++) {
    out[i * 3] = rgba[i * 4];
    out[i * 3 + 1] = rgba[i * 4 + 1];
    out[i * 3 + 2] = rgba[i * 4 + 2];
  }
  return out;
}
