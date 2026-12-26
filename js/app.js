import { cropRect, rgbaToRgb, DEFAULT_PROXIMITY } from '../engine.js';

const $ = (id) => document.getElementById(id);

const stage = $('stage');
const stageCtx = stage.getContext('2d');
const cropCanvas = $('crop-preview');
const cropCtx = cropCanvas.getContext('2d');
const CROP_PREVIEW = 360;

const els = {
  file: $('file'), dropzone: $('dropzone'), samples: $('samples'),
  cropEmpty: $('crop-empty'),
  cropX: $('crop-x'), cropXOut: $('crop-x-out'),
  cropY: $('crop-y'), cropYOut: $('crop-y-out'),
  cropScale: $('crop-scale'), cropScaleOut: $('crop-scale-out'),
  cropReset: $('crop-reset'),
  res: $('res'), resOut: $('res-out'), resHint: $('res-hint'),
  prox: $('prox'), proxOut: $('prox-out'),
  algoBtns: [...document.querySelectorAll('[data-algo]')],
  langBtns: [...document.querySelectorAll('[data-lang]')],
  i18nEls: [...document.querySelectorAll('[data-i18n]')],
  algoHint: $('algo-hint'),
  run: $('run'), cancel: $('cancel'), replay: $('replay'), download: $('download'),
  stageLabel: $('stage-label'), stageDims: $('stage-dims'), stageOverlay: $('stage-overlay'),
  progressFill: $('progress-fill'), status: $('status'), stats: $('stats'),
  provenance: $('provenance'), announce: $('announce'),
};

const I18N = {
  id: {
    title: 'JOKOWI-FY · Susun Ulang Piksel Foto',
    subtitle: 'Susun ulang piksel foto Anda hingga menyerupai potret Joko Widodo.',
    step1: 'Pilih Foto',
    dzMain: 'Jatuhkan foto di sini',
    dzSub: 'klik untuk pilih · tempel dari clipboard',
    step2: 'Jalankan',
    run: 'Proses Foto',
    cancel: 'Batal',
    replay: 'Putar Ulang',
    download: 'Unduh PNG',
    cropTitle: 'Potong Foto (1:1)',
    cropEmpty: 'BELUM ADA FOTO',
    shiftX: 'Geser X',
    shiftY: 'Geser Y',
    zoom: 'Perbesar',
    cropReset: 'Reset potongan',
    paramsTitle: 'Pengaturan',
    resLabel: 'Resolusi',
    proxLabel: 'Kedekatan',
    proxHint: 'Seberapa banyak susunan asli foto dipertahankan. 0 = paling mirip · 13 = default · 50 = piksel hampir tidak bergeser.',
    algoLabel: 'Algoritma',
    algoFast: 'Cepat',
    algoExact: 'Akurat',
    algoFastHint: 'Cepat: pencarian tukar acak, ~1–2 detik di 128².',
    algoExactHint: 'Akurat: penugasan Hungarian optimal. Maksimal 32×32, butuh beberapa detik.',
    resHint: (count) => `${count.toLocaleString('id-ID')} piksel · semua piksel foto asli dipakai sekali`,
    overlayTitle: 'PANDUAN TARGET',
    overlaySub: 'pilih atau jatuhkan foto',
    stageTarget: 'PANDUAN TARGET',
    stageSource: 'FOTO ASLI',
    stageSolving: 'MEMPROSES',
    stageResult: 'HASIL',
    statusWaiting: 'MENUNGGU FOTO',
    statusReady: 'SIAP',
    statusSolving: 'MEMPROSES',
    statusGen: (g) => `MEMPROSES · GEN ${g}`,
    statusDone: 'SELESAI',
    statusError: 'GALAT',
    statsReady: (n, count) => `${n}×${n} · ${count.toLocaleString('id-ID')} piksel`,
    statsProgress: (swaps, sec) => `${swaps.toLocaleString('id-ID')} tukar · ${sec}d`,
    statsDone: (gens, swaps, sec) => `${gens} generasi · ${swaps.toLocaleString('id-ID')} tukar · ${sec}d`,
    statsErrorRead: 'foto tidak bisa dibaca',
    statsErrorSolver: 'gagal memproses, lihat konsol',
    provenanceOk: (count) => `${count.toLocaleString('id-ID')} / ${count.toLocaleString('id-ID')} piksel foto asli dipakai tepat satu kali · 0 piksel dari target`,
    provenanceFail: 'pemeriksaan permutasi gagal',
    announceReady: 'Foto siap diproses',
    announceSolving: 'Sedang memproses',
    announceDone: 'Selesai',
    announceCancelled: 'Dibatalkan',
    stageNote: 'Potret ini adalah permutasi: setiap piksel hasil adalah piksel dari foto Anda yang dipindahkan posisinya. Foto Jokowi hanya menjadi panduan warna, tidak ada pikselnya yang masuk ke hasil.',
    credit: 'Panduan potret: Joko Widodo (2019, domain publik) · Terinspirasi oleh obamify (MIT)',
  },
  en: {
    title: 'JOKOWI-FY · Pixel Portrait Rearrangement',
    subtitle: 'Rearrange your own pixels until they resemble Joko Widodo.',
    step1: 'Choose Photo',
    dzMain: 'Drop an image',
    dzSub: 'click to browse · paste from clipboard',
    step2: 'Run',
    run: 'Run',
    cancel: 'Cancel',
    replay: 'Replay morph',
    download: 'Download PNG',
    cropTitle: 'Crop (1:1)',
    cropEmpty: 'NO SOURCE',
    shiftX: 'Shift X',
    shiftY: 'Shift Y',
    zoom: 'Zoom',
    cropReset: 'Reset crop',
    paramsTitle: 'Settings',
    resLabel: 'Resolution',
    proxLabel: 'Proximity',
    proxHint: 'How much of your photo\'s original layout survives. 0 = strongest likeness · 13 = default · 50 = pixels barely move.',
    algoLabel: 'Algorithm',
    algoFast: 'Fast',
    algoExact: 'Exact',
    algoFastHint: 'Fast: annealed swap search, ~1–2 s at 128².',
    algoExactHint: 'Exact: optimal Hungarian assignment. Capped at 32×32, takes a few seconds.',
    resHint: (count) => `${count.toLocaleString('en-US')} cells · every source pixel used once`,
    overlayTitle: 'TARGET GUIDE',
    overlaySub: 'choose or drop a photo',
    stageTarget: 'TARGET GUIDE',
    stageSource: 'SOURCE',
    stageSolving: 'SOLVING',
    stageResult: 'RESULT',
    statusWaiting: 'AWAITING SOURCE',
    statusReady: 'READY',
    statusSolving: 'SOLVING',
    statusGen: (g) => `SOLVING · GEN ${g}`,
    statusDone: 'COMPLETE',
    statusError: 'ERROR',
    statsReady: (n, count) => `${n}×${n} · ${count.toLocaleString('en-US')} pixels`,
    statsProgress: (swaps, sec) => `${swaps.toLocaleString('en-US')} swaps · ${sec}s`,
    statsDone: (gens, swaps, sec) => `${gens} generations · ${swaps.toLocaleString('en-US')} swaps · ${sec}s`,
    statsErrorRead: 'could not read that image',
    statsErrorSolver: 'solver failed, see console',
    provenanceOk: (count) => `${count.toLocaleString('en-US')} / ${count.toLocaleString('en-US')} source pixels used exactly once · 0 pixels from the target`,
    provenanceFail: 'permutation check failed',
    announceReady: 'Image ready',
    announceSolving: 'Solving',
    announceDone: 'Complete',
    announceCancelled: 'Cancelled',
    stageNote: 'The portrait is a permutation: every output pixel is one of your input pixels, moved. The Jokowi target is only a guide for where colours should go, none of its pixels ever appear in the result.',
    credit: 'Portrait guide: Joko Widodo (2019, public domain) · Inspired by obamify (MIT)',
  },
};

const SAMPLES = [
  { name: 'kucing', label: 'Kucing', src: 'samples/kucing.jpg', crop: { x: 0, y: -0.25, scale: 1 } },
  { name: 'bromo', label: 'Bromo', src: 'samples/bromo.jpg', crop: { x: 0, y: 0, scale: 1 } },
  { name: 'kopi', label: 'Kopi', src: 'samples/kopi.jpg', crop: { x: 0, y: 0, scale: 1 } },
  { name: 'batik', label: 'Batik', src: 'samples/batik.jpg', crop: { x: 0, y: 0, scale: 1 } },
];

const state = {
  lang: 'id',
  img: null, name: '', url: null,
  crop: { x: 0, y: 0, scale: 1 },
  n: 128, prox: DEFAULT_PROXIMITY, algo: 'fast',
  sourceRGB: null,
  assignments: null,
  lastDone: null,
  lastUnique: true,
  status: 'idle',
  worker: null,
  morphRaf: 0,
};

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let targetBitmap = null;
let weightsBitmap = null;
const targetCache = new Map();
const scramble = { raf: 0, disp: null, goal: null, src: null, n: 0, last: 0, settling: false };

function t() {
  return I18N[state.lang];
}

function setLang(lang) {
  if (!I18N[lang]) return;
  state.lang = lang;
  document.documentElement.lang = lang;
  const dict = t();
  document.title = dict.title;
  for (const b of els.langBtns) b.setAttribute('aria-checked', String(b.dataset.lang === lang));
  for (const el of els.i18nEls) {
    const key = el.dataset.i18n;
    if (typeof dict[key] === 'string') el.textContent = dict[key];
  }
  syncResLabels();
  updateAlgoHint();
  if (state.status === 'idle') {
    updateIdleUI();
  } else if (state.status === 'done' && state.lastDone) {
    els.status.textContent = dict.statusDone;
    els.stageLabel.textContent = dict.stageResult;
    els.stats.textContent = dict.statsDone(state.lastDone.generations, state.lastDone.swaps, (state.lastDone.elapsed / 1000).toFixed(1));
    els.provenance.textContent = state.lastUnique ? dict.provenanceOk(state.n * state.n) : dict.provenanceFail;
  }
}

function buildSamples() {
  for (const s of SAMPLES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sample';
    b.dataset.name = s.name;
    b.setAttribute('aria-pressed', 'false');
    b.innerHTML = `<img src="${s.src}" alt="" loading="lazy"><span>${s.label}</span>`;
    b.addEventListener('click', () => loadImage(s.src, s.name, s.crop));
    els.samples.appendChild(b);
  }
}

function bindEvents() {
  els.dropzone.addEventListener('click', () => els.file.click());
  els.dropzone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); els.file.click(); }
  });
  els.file.addEventListener('change', () => {
    const f = els.file.files?.[0];
    if (f) loadFile(f);
    els.file.value = '';
  });

  ['dragenter', 'dragover'].forEach((ev) => document.addEventListener(ev, (e) => {
    e.preventDefault();
    els.dropzone.classList.add('drag');
  }));
  ['dragleave', 'drop'].forEach((ev) => document.addEventListener(ev, (e) => {
    e.preventDefault();
    els.dropzone.classList.remove('drag');
  }));
  document.addEventListener('drop', (e) => {
    const f = e.dataTransfer?.files?.[0];
    if (f) loadFile(f);
  });

  window.addEventListener('paste', (e) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const it of items) {
      if (it.type.startsWith('image/')) {
        const f = it.getAsFile();
        if (f) { e.preventDefault(); loadFile(f); break; }
      }
    }
  });

  els.cropX.addEventListener('input', () => {
    state.crop.x = +els.cropX.value;
    els.cropXOut.textContent = state.crop.x.toFixed(2);
    onCropChange();
  });
  els.cropY.addEventListener('input', () => {
    state.crop.y = +els.cropY.value;
    els.cropYOut.textContent = state.crop.y.toFixed(2);
    onCropChange();
  });
  els.cropScale.addEventListener('input', () => {
    state.crop.scale = +els.cropScale.value;
    els.cropScaleOut.textContent = state.crop.scale.toFixed(2) + '×';
    onCropChange();
  });
  els.cropReset.addEventListener('click', () => {
    state.crop = { x: 0, y: 0, scale: 1 };
    syncCropInputs();
    onCropChange();
  });

  els.res.addEventListener('input', () => {
    state.n = +els.res.value;
    syncResLabels();
    resetResult();
    refreshSource(false);
  });

  els.prox.addEventListener('input', () => {
    state.prox = +els.prox.value;
    els.proxOut.textContent = String(state.prox);
    resetResult();
    if (state.img) paintSource(); else paintGhost();
    updateIdleUI();
  });

  for (const b of els.algoBtns) b.addEventListener('click', () => setAlgo(b.dataset.algo));
  for (const b of els.langBtns) b.addEventListener('click', () => setLang(b.dataset.lang));

  els.run.addEventListener('click', run);
  els.cancel.addEventListener('click', cancel);
  els.replay.addEventListener('click', replay);
  els.download.addEventListener('click', download);
}

function syncCropInputs() {
  els.cropX.value = state.crop.x;
  els.cropXOut.textContent = state.crop.x.toFixed(2);
  els.cropY.value = state.crop.y;
  els.cropYOut.textContent = state.crop.y.toFixed(2);
  els.cropScale.value = state.crop.scale;
  els.cropScaleOut.textContent = state.crop.scale.toFixed(2) + '×';
}

function syncResLabels() {
  const n = state.n;
  const count = n * n;
  els.res.value = n;
  els.resOut.textContent = `${n}×${n}`;
  els.resHint.textContent = t().resHint(count);
  els.stageDims.textContent = `${n} × ${n}`;
}

function updateAlgoHint() {
  els.algoHint.textContent = state.algo === 'exact' ? t().algoExactHint : t().algoFastHint;
}

function setAlgo(algo) {
  if (state.algo === algo) return;
  state.algo = algo;
  for (const b of els.algoBtns) b.setAttribute('aria-checked', String(b.dataset.algo === algo));
  if (algo === 'exact') {
    els.res.min = 16;
    els.res.max = 32;
    els.res.step = 8;
    if (state.n > 32) state.n = 32;
  } else {
    els.res.min = 64;
    els.res.max = 256;
    els.res.step = 16;
    if (state.n < 64) state.n = 128;
  }
  updateAlgoHint();
  syncResLabels();
  resetResult();
  refreshSource(false);
}

function onCropChange() {
  resetResult();
  refreshSource(true);
}

function loadFile(file) {
  if (!file || !file.type.startsWith('image/')) return;
  const url = URL.createObjectURL(file);
  const name = (file.name || 'clipboard')
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32) || 'image';
  loadImage(url, name, null);
}

function loadImage(src, name, cropHint) {
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    if (state.url) { URL.revokeObjectURL(state.url); state.url = null; }
    state.img = img;
    state.name = name;
    state.url = src.startsWith('blob:') ? src : null;
    state.crop = cropHint ? { ...cropHint } : { x: 0, y: 0, scale: 1 };
    syncCropInputs();
    for (const el of [els.cropX, els.cropY, els.cropScale, els.cropReset]) el.disabled = false;
    for (const b of els.samples.children) b.setAttribute('aria-pressed', String(b.dataset.name === name));
    resetResult();
    refreshSource(true);
    els.run.disabled = false;
    els.announce.textContent = t().announceReady;
  };
  img.onerror = () => {
    els.status.textContent = t().statusError;
    els.stats.textContent = t().statsErrorRead;
  };
  img.src = src;
}

function resizeStage(n) {
  if (stage.width !== n) { stage.width = n; stage.height = n; }
}

function extractSource() {
  const { img, crop, n } = state;
  const r = cropRect(img.naturalWidth, img.naturalHeight, crop.x, crop.y, crop.scale);
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, r.x, r.y, r.size, r.size, 0, 0, n, n);
  return rgbaToRgb(ctx.getImageData(0, 0, n, n).data, n * n);
}

function updateCropPreview() {
  cropCtx.clearRect(0, 0, CROP_PREVIEW, CROP_PREVIEW);
  if (!state.img) { els.cropEmpty.hidden = false; return; }
  els.cropEmpty.hidden = true;
  const r = cropRect(state.img.naturalWidth, state.img.naturalHeight, state.crop.x, state.crop.y, state.crop.scale);
  cropCtx.imageSmoothingEnabled = true;
  cropCtx.imageSmoothingQuality = 'high';
  cropCtx.drawImage(state.img, r.x, r.y, r.size, r.size, 0, 0, CROP_PREVIEW, CROP_PREVIEW);
}

function paintGhost() {
  stageCtx.clearRect(0, 0, stage.width, stage.height);
  if (!targetBitmap) return;
  stageCtx.globalAlpha = 0.16;
  stageCtx.imageSmoothingEnabled = false;
  stageCtx.drawImage(targetBitmap, 0, 0, stage.width, stage.height);
  stageCtx.globalAlpha = 1;
}

function paintSource() {
  if (!state.img || !state.sourceRGB) { paintGhost(); return; }
  const n = state.n, count = n * n, s = state.sourceRGB;
  const img = new ImageData(n, n);
  const d = img.data;
  for (let i = 0; i < count; i++) {
    const o = i * 4, q = i * 3;
    d[o] = s[q]; d[o + 1] = s[q + 1]; d[o + 2] = s[q + 2]; d[o + 3] = 255;
  }
  stageCtx.putImageData(img, 0, 0);
}

function paintAssignments(src, assignments, n) {
  const count = n * n;
  const img = new ImageData(n, n);
  const d = img.data;
  for (let i = 0; i < count; i++) {
    const o = i * 4, q = assignments[i] * 3;
    d[o] = src[q]; d[o + 1] = src[q + 1]; d[o + 2] = src[q + 2]; d[o + 3] = 255;
  }
  stageCtx.putImageData(img, 0, 0);
}

function getTargetFor(n) {
  if (targetCache.has(n)) return targetCache.get(n);
  const count = n * n;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(targetBitmap, 0, 0, n, n);
  const target = rgbaToRgb(ctx.getImageData(0, 0, n, n).data, count);
  ctx.clearRect(0, 0, n, n);
  ctx.drawImage(weightsBitmap, 0, 0, n, n);
  const wd = ctx.getImageData(0, 0, n, n).data;
  const weights = new Uint8Array(count);
  for (let i = 0; i < count; i++) weights[i] = wd[i * 4];
  const entry = { target, weights };
  targetCache.set(n, entry);
  return entry;
}

function updateIdleUI() {
  if (state.status !== 'idle') return;
  const dict = t();
  if (!state.img) {
    els.status.textContent = dict.statusWaiting;
    els.stats.textContent = '';
    els.stageLabel.textContent = dict.stageTarget;
    els.stageOverlay.hidden = false;
  } else {
    els.status.textContent = dict.statusReady;
    els.stats.textContent = dict.statsReady(state.n, state.n * state.n);
    els.stageLabel.textContent = dict.stageSource;
    els.stageOverlay.hidden = true;
  }
}

function resetResult() {
  stopWorker();
  stopMorph();
  stopScramble();
  state.assignments = null;
  state.lastDone = null;
  state.status = 'idle';
  els.progressFill.style.width = '0%';
  els.replay.disabled = true;
  els.download.disabled = true;
  els.cancel.hidden = true;
  els.run.disabled = !state.img;
  els.run.textContent = t().run;
  els.provenance.hidden = true;
}

function refreshSource(updatePreview = true) {
  resizeStage(state.n);
  if (state.img) {
    state.sourceRGB = extractSource();
    paintSource();
  } else {
    state.sourceRGB = null;
    paintGhost();
  }
  if (updatePreview) updateCropPreview();
  updateIdleUI();
}

function stopWorker() {
  if (state.worker) { state.worker.terminate(); state.worker = null; }
}

function stopMorph() {
  if (state.morphRaf) { cancelAnimationFrame(state.morphRaf); state.morphRaf = 0; }
  if (stage.width !== state.n) resizeStage(state.n);
}

// Live preview: each cell's colour eases toward the latest solver snapshot every frame,
// so the scramble flows instead of jumping between worker messages.
function stopScramble() {
  if (scramble.raf) { cancelAnimationFrame(scramble.raf); scramble.raf = 0; }
  scramble.disp = null;
  scramble.goal = null;
  scramble.settling = false;
}

function startScramble(src, n) {
  stopScramble();
  const count = n * n;
  const disp = new Float32Array(count * 3);
  for (let i = 0; i < count * 3; i++) disp[i] = src[i];
  const goal = new Uint8Array(count * 3);
  goal.set(src);
  scramble.disp = disp;
  scramble.goal = goal;
  scramble.src = src;
  scramble.n = n;
  scramble.last = 0;
  scramble.settling = false;
  resizeStage(n);
  const img = new ImageData(n, n);
  const data = img.data;
  const paint = () => {
    for (let i = 0, o = 0, q = 0; i < count; i++, o += 4, q += 3) {
      data[o] = disp[q]; data[o + 1] = disp[q + 1]; data[o + 2] = disp[q + 2]; data[o + 3] = 255;
    }
    stageCtx.putImageData(img, 0, 0);
  };
  const tick = (now) => {
    const dt = scramble.last ? Math.min(0.05, (now - scramble.last) / 1000) : 1 / 60;
    scramble.last = now;
    const alpha = 1 - Math.exp(-dt / 0.05);
    let maxDiff = 0;
    for (let i = 0; i < count * 3; i++) {
      const d = goal[i] - disp[i];
      disp[i] += d * alpha;
      const ad = d < 0 ? -d : d;
      if (ad > maxDiff) maxDiff = ad;
    }
    paint();
    if (scramble.settling && maxDiff < 0.5) {
      disp.set(goal);
      paint();
      scramble.raf = 0;
      return;
    }
    scramble.raf = requestAnimationFrame(tick);
  };
  scramble.raf = requestAnimationFrame(tick);
}

function setScrambleGoal(assignments) {
  if (!scramble.goal) return;
  const { goal, src, n } = scramble;
  const count = n * n;
  for (let i = 0; i < count; i++) {
    const q = assignments[i] * 3, o = i * 3;
    goal[o] = src[q]; goal[o + 1] = src[q + 1]; goal[o + 2] = src[q + 2];
  }
}

function settleScramble() {
  if (scramble.goal) scramble.settling = true;
}

function run() {
  if (!state.img || state.status === 'solving') return;
  stopMorph();
  stopScramble();
  stopWorker();
  const dict = t();
  const n = state.n;
  const src = extractSource();
  state.sourceRGB = src;
  startScramble(src, n);
  const { target, weights } = getTargetFor(n);
  state.assignments = null;
  state.lastDone = null;
  state.status = 'solving';
  els.run.disabled = true;
  els.cancel.hidden = false;
  els.replay.disabled = true;
  els.download.disabled = true;
  els.provenance.hidden = true;
  els.progressFill.style.width = '0%';
  els.status.textContent = dict.statusSolving;
  els.stats.textContent = '';
  els.stageLabel.textContent = dict.stageSolving;
  els.stageOverlay.hidden = true;
  els.announce.textContent = dict.announceSolving;
  if (window.matchMedia('(max-width: 900px)').matches) {
    document.querySelector('.stage-col').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  const worker = new Worker('./js/worker.js', { type: 'module' });
  state.worker = worker;

  worker.onmessage = (e) => {
    if (state.worker !== worker) return;
    const d = t();
    const m = e.data;
    if (m.type === 'progress') {
      if (m.assignments) setScrambleGoal(m.assignments);
      els.progressFill.style.width = `${Math.round(m.progress * 100)}%`;
      els.status.textContent = d.statusGen(m.generation);
      els.stats.textContent = d.statsProgress(m.swaps, (m.elapsed / 1000).toFixed(1));
    } else if (m.type === 'done') {
      state.assignments = m.assignments;
      state.lastDone = { generations: m.generations, swaps: m.swaps, elapsed: m.elapsed };
      state.status = 'done';
      setScrambleGoal(m.assignments);
      settleScramble();
      els.progressFill.style.width = '100%';
      els.status.textContent = d.statusDone;
      els.stats.textContent = d.statsDone(m.generations, m.swaps, (m.elapsed / 1000).toFixed(1));
      els.stageLabel.textContent = d.stageResult;
      els.cancel.hidden = true;
      els.run.disabled = false;
      els.replay.disabled = false;
      els.download.disabled = false;
      const count = n * n;
      const seen = new Uint8Array(count);
      let unique = true;
      for (let i = 0; i < count; i++) {
        const p = m.assignments[i];
        if (p >= count || seen[p]) { unique = false; break; }
        seen[p] = 1;
      }
      state.lastUnique = unique;
      els.provenance.hidden = false;
      els.provenance.textContent = unique ? d.provenanceOk(count) : d.provenanceFail;
      els.announce.textContent = d.announceDone;
      worker.terminate();
      state.worker = null;
    }
  };
  worker.onerror = (err) => {
    if (state.worker !== worker) return;
    console.error(err);
    stopWorker();
    stopScramble();
    state.status = 'idle';
    els.status.textContent = t().statusError;
    els.stats.textContent = t().statsErrorSolver;
    els.cancel.hidden = true;
    els.run.disabled = false;
    els.stageLabel.textContent = t().stageSource;
    paintSource();
  };

  const s = src.slice(), tArr = target.slice(), w = weights.slice();
  worker.postMessage(
    { source: s, target: tArr, weights: w, n, prox: state.prox, algo: state.algo, seed: 12345 },
    [s.buffer, tArr.buffer, w.buffer],
  );
}

function cancel() {
  if (state.status !== 'solving') return;
  stopWorker();
  stopMorph();
  stopScramble();
  state.status = 'idle';
  els.cancel.hidden = true;
  els.run.disabled = false;
  els.progressFill.style.width = '0%';
  paintSource();
  updateIdleUI();
  els.announce.textContent = t().announceCancelled;
}

// Physics replay, after obamify's morph sim: each pixel is a particle pulled toward its
// destination by a cubic spring, repelled by neighbours, aligned with their velocity,
// damped, and clamped to the frame. Rendered as a Voronoi of the particles so the image
// stays full while it flows, then eased into the exact result.
function replay() {
  if (!state.assignments || !state.sourceRGB) return;
  stopScramble();
  if (reduceMotion) {
    stopMorph();
    paintAssignments(state.sourceRGB, state.assignments, state.n);
    return;
  }
  stopMorph();
  const n = state.n, count = n * n, src = state.sourceRGB;
  const dstCell = new Uint32Array(count);
  for (let i = 0; i < count; i++) dstCell[state.assignments[i]] = i;

  const px = new Float32Array(count), py = new Float32Array(count);
  const vx = new Float32Array(count), vy = new Float32Array(count);
  const dx = new Float32Array(count), dy = new Float32Array(count);
  for (let p = 0; p < count; p++) {
    px[p] = (p % n) + 0.5;
    py[p] = ((p / n) | 0) + 0.5;
    dx[p] = (dstCell[p] % n) + 0.5;
    dy[p] = ((dstCell[p] / n) | 0) + 0.5;
  }

  // Padded bucket grid as linked lists: particle in cell (bx, by) lives at (by + 1, bx + 1),
  // so a 3x3 neighbourhood is always in bounds.
  const B = n + 2;
  const head = new Int32Array(B * B);
  const next = new Int32Array(count);
  const ax = new Float32Array(count), ay = new Float32Array(count);

  const S = 256;
  const scale = n / S;
  stage.width = S;
  stage.height = S;
  const img = new ImageData(S, S);
  const data = img.data;
  const pixBase = new Int32Array(S * S);
  const pixCx = new Float32Array(S * S), pixCy = new Float32Array(S * S);
  for (let oy = 0; oy < S; oy++) {
    const cy = (oy + 0.5) * scale;
    const by = Math.min(n - 1, Math.floor(cy));
    for (let ox = 0; ox < S; ox++) {
      const cx = (ox + 0.5) * scale;
      const bx = Math.min(n - 1, Math.floor(cx));
      const i = oy * S + ox;
      pixBase[i] = (by + 1) * B + bx + 1;
      pixCx[i] = cx;
      pixCy[i] = cy;
    }
  }

  // Exact result at S resolution, drawn over the particles during the final fade.
  const finalCanvas = document.createElement('canvas');
  finalCanvas.width = finalCanvas.height = n;
  const fctx = finalCanvas.getContext('2d');
  const fimg = new ImageData(n, n);
  for (let i = 0; i < count; i++) {
    const o = i * 4, q = state.assignments[i] * 3;
    fimg.data[o] = src[q]; fimg.data[o + 1] = src[q + 1]; fimg.data[o + 2] = src[q + 2]; fimg.data[o + 3] = 255;
  }
  fctx.putImageData(fimg, 0, 0);

  const DST_FORCE = 0.8, DAMP = 0.97, MAXV = 1.5, PERSONAL = 0.95, ALIGN = 0.8;
  const SPRING = 4, REPULSION = 0.25;
  const wall = PERSONAL * 0.5;
  const STEP = 1 / 60;
  const FADE = 0.18;
  const P2 = PERSONAL * PERSONAL;
  let age = 0, acc = 0, last = 0, fade = 0, fading = false;

  const simStep = () => {
    head.fill(-1);
    for (let p = 0; p < count; p++) {
      const bx = Math.min(n - 1, Math.max(0, px[p] | 0));
      const by = Math.min(n - 1, Math.max(0, py[p] | 0));
      const idx = (by + 1) * B + bx + 1;
      next[p] = head[idx];
      head[idx] = p;
    }
    const elapsed = age * STEP;
    const factor = Math.min(Math.pow(elapsed * DST_FORCE, 3), 1000);
    for (let p = 0; p < count; p++) {
      const x = px[p], y = py[p];
      const ddx = dx[p] - x, ddy = dy[p] - y;
      const dist = Math.sqrt(ddx * ddx + ddy * ddy);
      let fx = (ddx * dist * factor * SPRING) / n;
      let fy = (ddy * dist * factor * SPRING) / n;
      if (x < wall) fx += (wall - x) / wall;
      else if (x > n - wall) fx -= (x - (n - wall)) / wall;
      if (y < wall) fy += (wall - y) / wall;
      else if (y > n - wall) fy -= (y - (n - wall)) / wall;
      const bx = Math.min(n - 1, Math.max(0, x | 0));
      const by = Math.min(n - 1, Math.max(0, y | 0));
      let avgX = 0, avgY = 0, cnt = 0;
      for (let oy = by; oy <= by + 2; oy++) {
        const rowBase = oy * B;
        for (let ox = bx; ox <= bx + 2; ox++) {
          for (let q = head[rowBase + ox]; q !== -1; q = next[q]) {
            if (q === p) continue;
            const rx = px[q] - x, ry = py[q] - y;
            const d2 = rx * rx + ry * ry;
            if (d2 > 0 && d2 < P2) {
              const d = Math.sqrt(d2);
              const w = (1 / d) * (PERSONAL - d) / PERSONAL * REPULSION;
              fx -= rx * w;
              fy -= ry * w;
              avgX += vx[q] * w;
              avgY += vy[q] * w;
              cnt += w;
            }
          }
        }
      }
      if (cnt > 0) {
        fx += (avgX / cnt - vx[p]) * ALIGN;
        fy += (avgY / cnt - vy[p]) * ALIGN;
      }
      ax[p] = fx;
      ay[p] = fy;
    }
    for (let p = 0; p < count; p++) {
      vx[p] = (vx[p] + ax[p]) * DAMP;
      vy[p] = (vy[p] + ay[p]) * DAMP;
      px[p] += Math.max(-MAXV, Math.min(MAXV, vx[p]));
      py[p] += Math.max(-MAXV, Math.min(MAXV, vy[p]));
    }
    age++;
  };

  const render = () => {
    let o = 0;
    for (let i = 0, total = S * S; i < total; i++) {
      const base = pixBase[i];
      const cx = pixCx[i], cy = pixCy[i];
      let best = -1, bestD = Infinity;
      for (let dy = -B; dy <= B; dy += B) {
        for (let dx = -1; dx <= 1; dx++) {
          for (let q = head[base + dy + dx]; q !== -1; q = next[q]) {
            const rx = px[q] - cx, ry = py[q] - cy;
            const d2 = rx * rx + ry * ry;
            if (d2 < bestD) { bestD = d2; best = q; }
          }
        }
      }
      if (best < 0) {
        const row = (base / B) | 0, col = base % B;
        for (let yy = Math.max(0, row - 2); yy <= Math.min(B - 1, row + 2); yy++) {
          for (let xx = Math.max(0, col - 2); xx <= Math.min(B - 1, col + 2); xx++) {
            for (let q = head[yy * B + xx]; q !== -1; q = next[q]) {
              const rx = px[q] - cx, ry = py[q] - cy;
              const d2 = rx * rx + ry * ry;
              if (d2 < bestD) { bestD = d2; best = q; }
            }
          }
        }
      }
      const q = (best < 0 ? 0 : best) * 3;
      data[o] = src[q]; data[o + 1] = src[q + 1]; data[o + 2] = src[q + 2]; data[o + 3] = 255;
      o += 4;
    }
    stageCtx.putImageData(img, 0, 0);
    if (fade > 0) {
      stageCtx.globalAlpha = fade;
      stageCtx.imageSmoothingEnabled = false;
      stageCtx.drawImage(finalCanvas, 0, 0, S, S);
      stageCtx.globalAlpha = 1;
    }
  };

  const finish = () => {
    state.morphRaf = 0;
    resizeStage(n);
    paintAssignments(src, state.assignments, n);
  };

  const frame = (now) => {
    if (!last) last = now;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!fading) {
      acc += dt;
      let steps = 0;
      while (acc >= STEP && steps < 3) { simStep(); acc -= STEP; steps++; }
      if (steps === 3) acc = 0;
      if (steps > 0) {
        if (age % 6 === 0) {
          let sum = 0, max = 0;
          for (let p = 0; p < count; p++) {
            const ddx = dx[p] - px[p], ddy = dy[p] - py[p];
            const d = Math.sqrt(ddx * ddx + ddy * ddy);
            sum += d;
            if (d > max) max = d;
          }
          if ((sum / count < 0.05 && max < 0.4) || age > 60 * 8) { fading = true; fade = 0; }
        }
        render();
      }
    } else {
      fade += dt / FADE;
      if (fade >= 1) { finish(); return; }
      render();
    }
    state.morphRaf = requestAnimationFrame(frame);
  };
  state.morphRaf = requestAnimationFrame(frame);
}

function download() {
  if (!state.assignments || !state.sourceRGB) return;
  const n = state.n;
  const tmp = document.createElement('canvas');
  tmp.width = tmp.height = n;
  const tctx = tmp.getContext('2d');
  const img = new ImageData(n, n);
  const d = img.data, src = state.sourceRGB;
  for (let i = 0; i < n * n; i++) {
    const o = i * 4, q = state.assignments[i] * 3;
    d[o] = src[q]; d[o + 1] = src[q + 1]; d[o + 2] = src[q + 2]; d[o + 3] = 255;
  }
  tctx.putImageData(img, 0, 0);
  const out = document.createElement('canvas');
  out.width = out.height = 1024;
  const octx = out.getContext('2d');
  octx.imageSmoothingEnabled = false;
  octx.drawImage(tmp, 0, 0, 1024, 1024);
  out.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `jokowify-${state.name || 'portrait'}-${n}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }, 'image/png');
}

async function init() {
  buildSamples();
  bindEvents();
  syncCropInputs();
  els.prox.value = state.prox;
  els.proxOut.textContent = String(state.prox);
  setLang('id');
  resizeStage(state.n);
  paintGhost();
  updateCropPreview();
  try {
    const [tb, wb] = await Promise.all([
      fetch('assets/target.png').then((r) => r.blob()).then(createImageBitmap),
      fetch('assets/weights.png').then((r) => r.blob()).then(createImageBitmap),
    ]);
    targetBitmap = tb;
    weightsBitmap = wb;
    paintGhost();
  } catch (err) {
    console.error('target assets failed to load', err);
  }
}

init();
