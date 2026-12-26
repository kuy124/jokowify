# JOKOWI-FY

[Bahasa Indonesia](#bahasa-indonesia) · [English](#english)

**Demo langsung / Live demo:** https://kuy124.github.io/jokowify/

---

## Bahasa Indonesia

Susun ulang piksel foto Anda sendiri menjadi potret yang menyerupai Joko Widodo, mekanisme yang sama dengan [obamify](https://github.com/Spu7Nix/obamify).

Hasilnya adalah **permutasi**: setiap piksel pada hasil adalah salah satu piksel foto Anda, dipindahkan ke sel baru. Tidak ada yang diwarnai ulang, dicampur, atau disalin dari potret Jokowi. Potret hanya menjadi *panduan* ke mana warna seharusnya pergi.

### Menjalankan

```sh
npm start        # http://localhost:5173
npm test         # tes engine
```

Tanpa dependensi, tanpa langkah build. Server statis apa pun bisa dipakai; worker modul butuh http(s), jadi jangan buka `index.html` lewat `file://`.

### Cara kerja

1. Potong input menjadi persegi dan resampel ke sel `n × n` (default 128).
2. Resampel potret panduan Jokowi dan peta kepentingannya (wajah tinggi, latar rendah) ke grid yang sama.
3. Selesaikan masalah penugasan: setiap sel target mendapat tepat satu piksel sumber, dengan meminimalkan

   ```
   cost = colourDist² × weight + (spatialDist² × proximity)²
   ```

   - `colourDist²` = jarak RGB kuadrat antara piksel sumber dan warna sel target.
   - `spatialDist²` = jarak kuadrat antara sel asal piksel dan sel target.
   - `weight` = kepentingan sel target (0–255), sehingga wajah mendapat pasangan terbaik.
   - `proximity` = seberapa kuat piksel ditarik ke posisi asalnya.
4. Gambar piksel yang ditugaskan dan ekspor sebagai PNG 1024×1024 nearest-neighbour.

#### Algoritma

- **Cepat** (default): pencarian lokal tukar acak yang di-anneal, keluarga yang sama dengan solver cepat obamify. Mulai dari input yang belum disentuh dan hanya menerima tukar yang menurunkan biaya total. `8 × n²` percobaan tukar per generasi, radius pencarian menyusut 1% per generasi, seed deterministik `12345`. Sekitar 1–2 detik pada 128².
- **Akurat**: Hungarian / Kuhn–Munkres pada matriks biaya `n² × n²` penuh. Optimal untuk bobot yang dipilih, tetapi O(n⁶), jadi dibatasi 32×32 (beberapa detik).

#### Kontrol

- **Resolusi** 64–256 (16–32 pada mode akurat). Lebih tinggi = lebih detail, lebih lambat.
- **Kedekatan** 0–50, default 13 (default obamify). `0` = kemiripan terkuat (pencocokan warna murni); lebih tinggi mempertahankan lebih banyak susunan asli foto, sehingga foto sumber tetap dikenali pada teksturnya.
- **Potong**: geser X/Y dan zoom memilih persegi yang dikirim ke solver.

### Struktur proyek

```
index.html        UI
styles.css        gaya minimal datar
engine.js         solver murni: heuristik, solver cepat/akurat, potong, render
engine.test.mjs   suite node:test
js/worker.js      worker solver (mengalirkan pratinjau)
js/app.js         wiring UI, potong, replay morph, ekspor PNG
assets/           potret panduan Jokowi, peta bobot, font
samples/          input contoh
tools/make_assets.py  membangun ulang target.png + weights.png dari assets/jokowi.jpg
server.mjs        server statis tanpa dependensi
```

### Kredit dan lisensi

- **Potret panduan**: [Joko Widodo 2019 official portrait](https://commons.wikimedia.org/wiki/File:Joko_Widodo_2019_official_portrait.jpg), domain publik, Kementerian Sekretariat Negara Republik Indonesia.
- **Contoh**:
  - `samples/kucing.jpg`: "Cat November 2010-1a" oleh Alvesgaspar, CC BY-SA 3.0, Wikimedia Commons.
  - `samples/bromo.jpg`: oleh Riza Nugraha, CC BY 2.0.
  - `samples/kopi.jpg`: oleh Bex Walton, CC BY 2.0.
  - `samples/batik.jpg`: oleh Fpangestuphotographer, CC BY-SA 4.0.
- **Font**: Anton, Instrument Serif, Space Mono, SIL Open Font License 1.1.
- **Algoritma**: terinspirasi oleh [Spu7Nix/obamify](https://github.com/Spu7Nix/obamify) (MIT).
- **Lisensi**: MIT, lihat [LICENSE](LICENSE).

---

## English

Rearrange any photo's own pixels into a portrait that resembles Joko Widodo, the same mechanism as [obamify](https://github.com/Spu7Nix/obamify).

The output is a **permutation**: every pixel in the result is one of your input pixels, moved to a new cell. Nothing is recoloured, blended, or copied from the Jokowi portrait. The portrait is only a *guide* for where colours should go.

### Run

```sh
npm start        # http://localhost:5173
npm test         # engine tests
```

No dependencies, no build step. Any static server works; a module worker needs http(s), so don't open `index.html` via `file://`.

### How it works

1. Crop the input to a square and resample to `n × n` cells (default 128).
2. Resample the Jokowi guide portrait and its importance map (face high, background low) to the same grid.
3. Solve an assignment problem: each target cell gets exactly one source pixel, minimising

   ```
   cost = colourDist² × weight + (spatialDist² × proximity)²
   ```

   - `colourDist²` = squared RGB distance between the source pixel and the target cell's colour.
   - `spatialDist²` = squared distance between the pixel's original cell and the target cell.
   - `weight` = importance of the target cell (0–255), so the face gets the best matches.
   - `proximity` = how strongly pixels are pulled toward their original position.
4. Paint the assigned pixels and export as a 1024×1024 nearest-neighbour PNG.

#### Algorithms

- **Fast** (default): annealed random-swap local search, the same family as obamify's fast solver. Starts from the untouched input and only accepts swaps that lower total cost. `8 × n²` swap attempts per generation, search radius shrinking 1% per generation, deterministic seed `12345`. About 1–2 s at 128².
- **Exact**: Hungarian / Kuhn–Munkres on the full `n² × n²` cost matrix. Optimal for the chosen weights, but O(n⁶), so it is capped at 32×32 (a few seconds).

#### Controls

- **Resolution** 64–256 (16–32 in exact mode). Higher = more detail, slower.
- **Proximity** 0–50, default 13 (obamify's default). `0` = strongest likeness (pure colour matching); higher keeps more of your photo's original layout, so the source image stays recognisable in the texture.
- **Crop**: shift X/Y and zoom pick the square that gets fed to the solver.

### Project layout

```
index.html        UI
styles.css        flat minimal styling
engine.js         pure solver: heuristic, fast/exact solvers, crop, render
engine.test.mjs   node:test suite
js/worker.js      solver worker (streams previews)
js/app.js         UI wiring, crop, morph replay, PNG export
assets/           Jokowi guide portrait, weights map, fonts
samples/          sample inputs
tools/make_assets.py  rebuilds target.png + weights.png from assets/jokowi.jpg
server.mjs        zero-dependency static server
```

### Credits and licences

- **Guide portrait**: [Joko Widodo 2019 official portrait](https://commons.wikimedia.org/wiki/File:Joko_Widodo_2019_official_portrait.jpg), public domain, Ministry of State Secretariat of the Republic of Indonesia.
- **Samples**:
  - `samples/kucing.jpg`: "Cat November 2010-1a" by Alvesgaspar, CC BY-SA 3.0, Wikimedia Commons.
  - `samples/bromo.jpg`: by Riza Nugraha, CC BY 2.0.
  - `samples/kopi.jpg`: by Bex Walton, CC BY 2.0.
  - `samples/batik.jpg`: by Fpangestuphotographer, CC BY-SA 4.0.
- **Fonts**: Anton, Instrument Serif, Space Mono, SIL Open Font License 1.1.
- **Algorithm**: inspired by [Spu7Nix/obamify](https://github.com/Spu7Nix/obamify) (MIT).
- **License**: MIT, see [LICENSE](LICENSE).
