// Solver worker: runs the assignment search off the main thread and streams previews.
import { solveFast, solveExact } from '../engine.js';

self.onmessage = (e) => {
  const { source, target, weights, n, prox, algo, seed } = e.data;
  const t0 = performance.now();
  let lastPost = 0;

  const onProgress = (info) => {
    const now = performance.now();
    const done = !!info.done;
    if (!done && now - lastPost < 60) return;
    lastPost = now;
    const msg = {
      type: 'progress',
      progress: info.progress,
      generation: info.generation,
      swaps: info.swaps || 0,
      elapsed: now - t0,
      done,
    };
    // Exact solver only has a valid full matching at the end; partial rows would render garbage.
    if (done || algo !== 'exact') {
      const copy = info.assignments.slice();
      msg.assignments = copy;
      self.postMessage(msg, [copy.buffer]);
    } else {
      self.postMessage(msg);
    }
  };

  const res = algo === 'exact'
    ? solveExact({ source, target, weights, n, prox, onProgress })
    : solveFast({ source, target, weights, n, prox, seed, onProgress });

  const finalCopy = res.assignments.slice();
  self.postMessage({
    type: 'done',
    assignments: finalCopy,
    generations: res.generations,
    swaps: res.swaps,
    cost: res.cost,
    elapsed: performance.now() - t0,
  }, [finalCopy.buffer]);
};
