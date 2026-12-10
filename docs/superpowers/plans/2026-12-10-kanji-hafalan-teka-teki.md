# Kanji Hafalan 5–12, Teka-teki Dua Mode, dan Progres Baru — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Memperluas tiap bab menjadi 5–12 kanji, mengganti teka-teki menjadi arah kanji → arti/bacaan dengan mode pilihan ganda dan tulis, serta membuka bab berikutnya cukup dengan lulus teka-teki.

**Architecture:** Data kurikulum dan kamus radikal dipindah ke `js/data.js`; aturan murni (normalisasi jawaban, pembuatan soal, sesi kuis, progres, migrasi) masuk `js/quiz-core.js` dan diuji dengan `node:test`. `belajar.html` tetap memuat markup, CSS, dan perekat UI. Validator data menjaga 45 bab tetap 5–12 kanji dan bebas duplikat.

**Tech Stack:** HTML/CSS/JavaScript vanilla, `<script src>` biasa untuk kompatibilitas `file://`, Node.js `node:test` untuk tes, Python 3 hanya untuk skrip ekstraksi data sekali pakai.

**Spec:** `docs/superpowers/specs/2026-12-10-kanji-hafalan-teka-teki-design.md`

## Global Constraints

- Setiap bab wajib berisi 5–12 kanji; kanji unik di seluruh kurikulum.
- Field wajib entri: `kanji`, `arti`, `kata`, `bacaKata`, `artiKata`. Field kalimat boleh kosong dan jika kosong ketiganya harus kosong.
- `bacaKata` hanya hiragana, `ー`, `・`, spasi, dan angka.
- Syarat lulus kuis: `persentase >= 80`.
- Buka bab: bab sebelumnya `riddlePassed`; `isCompleted = riddlePassed`.
- Bintang: 1 = teka-teki lulus, 2 = teka-teki + konteks lulus, 3 = keduanya 100%.
- Pengulangan: tiap kanji 2 soal dasar (arti + bacaan); jawaban salah menambah 1 soal susulan, maksimal 3 kemunculan per kanji.
- Tidak ada framework, bundler, atau proses build. Aplikasi harus tetap bisa dibuka dari `file://`.
- Jangan mengarang kalimat, bacaan, atau arti. Entri yang tidak yakin dilewati.
- Tidak ada angka `225`, `5 kanji`, atau `4 dari 5` yang ditulis mati di UI.
- Tes dijalankan dengan `node --test`; validator dengan `node tools/validate-data.mjs`.

## Review Focus

- **Romaji vs hiragana:** pengguna mengetik `shokuji`, `syokuji`, `sokuji`, atau `shokuzi` untuk bacaan `しょくじ`; semua varian wajar harus diterima, bukan hanya satu bentuk konversi.
- **Bacaan ganda:** kanji dengan beberapa on/kun (mis. `人` = ひと, ジン, ニン) harus menerima bacaan yang sah, bukan hanya `bacaKata` dari satu kata.
- **Alternatif arti:** entri berarti `Depan / Sebelum` harus menerima `depan`, `sebelum`, dan `di depan` tanpa menolak karena tanda `/`.
- **Input kosong:** menekan Enter/Periksa dengan input kosong tidak boleh menghabiskan percobaan atau menambah soal susulan.
- **Soal terakhir dijawab salah:** soal susulan yang ditambahkan setelah soal terakhir harus tetap ditampilkan dan dihitung, bukan terlewat.
- **Progres lama/rusak:** `bestRiddle: 5` pada skema v1 harus menjadi 100%, dan JSON rusak tidak boleh membuat aplikasi crash.

---

### Task 1: Pisahkan data ke `js/data.js` dan tambahkan validator

**Files:**
- Create: `tools/extract-data.py`
- Create: `js/data.js`
- Create: `tools/validate-data.mjs`
- Modify: `belajar.html:1498-3012` (hapus literal data setelah ekstraksi)
- Test: `tools/validate-data.mjs`

**Interfaces:**
- Produces: `window.KURIKULUM = { chapters, radicalClues }`; ekspor CommonJS yang sama untuk Node.
- Produces: `node tools/validate-data.mjs` keluar dengan kode 0 bila data valid, 1 dengan daftar kesalahan bila tidak.

- [ ] **Step 1: Tulis validator yang gagal karena data belum ada**

Buat `tools/validate-data.mjs`:

```js
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const data = require('../js/data.js');
const errors = [];
const hiragana = /^[ぁ-んー・\s0-9０-９]+$/;
const seen = new Map();
const { chapters } = data;
if (!Array.isArray(chapters) || chapters.length !== 45) {
  errors.push(`jumlah bab harus 45, ditemukan ${chapters ? chapters.length : 'tidak ada'}`);
}
for (const ch of chapters || []) {
  if (!Number.isInteger(ch.ch) || ch.ch < 1 || ch.ch > 45) errors.push(`nomor bab tidak sah: ${ch.ch}`);
  if (!Array.isArray(ch.kanji) || ch.kanji.length < 5 || ch.kanji.length > 12) {
    errors.push(`bab ${ch.ch}: jumlah kanji ${ch.kanji ? ch.kanji.length : 0}, harus 5-12`);
  }
  for (const k of ch.kanji || []) {
    if (!k[0] || !k[3] || !k[4] || !k[5] || !k[6]) errors.push(`bab ${ch.ch}: field wajib kosong pada ${k[0] || '(tanpa kanji)'}`);
    if (k[5] && !hiragana.test(k[5])) errors.push(`bab ${ch.ch}: bacaKata bukan hiragana: ${k[5]}`);
    if (seen.has(k[0])) errors.push(`kanji ganda: ${k[0]} di bab ${seen.get(k[0])} dan ${ch.ch}`);
    else seen.set(k[0], ch.ch);
    const sentence = [k[7], k[8], k[9]];
    if (sentence.some(Boolean) && !sentence.every(Boolean)) errors.push(`bab ${ch.ch}: kalimat ${k[0]} harus lengkap atau kosong semua`);
  }
}
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`OK: ${chapters.length} bab, ${seen.size} kanji unik`);
```

- [ ] **Step 2: Jalankan validator untuk memastikan gagal**

Run: `node tools/validate-data.mjs`
Expected: FAIL karena `../js/data.js` belum ada.

- [ ] **Step 3: Tulis skrip ekstraksi data**

Buat `tools/extract-data.py` yang membaca `belajar.html`, mengambil literal `const CHAPTERS_DATA = ...;` dan `const JP_RADICAL_CLUES = ...;` dengan pencocokan kurung kurawal/siku, lalu menulis `js/data.js` dalam bentuk:

```js
// Dibangkitkan dari belajar.html pada 2026-12-10. Sumber kebenaran ada di file ini.
(function (root) {
  const CHAPTERS_DATA = [ /* literal hasil ekstraksi */ ];
  const JP_RADICAL_CLUES = { /* literal hasil ekstraksi */ };
  const api = { chapters: CHAPTERS_DATA, radicalClues: JP_RADICAL_CLUES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.KURIKULUM = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
```

Skrip harus mempertahankan teks Jepang apa adanya (UTF-8) dan gagal dengan pesan jelas bila literal tidak ditemukan.

- [ ] **Step 4: Jalankan ekstraksi**

Run: `python tools/extract-data.py`
Expected: `js/data.js` tercipta; jumlah bab 45 dan jumlah kanji 225.

- [ ] **Step 5: Jalankan validator**

Run: `node tools/validate-data.mjs`
Expected: PASS dengan `OK: 45 bab, 225 kanji unik`.

- [ ] **Step 6: Hubungkan `belajar.html` ke `js/data.js`**

Tambahkan sebelum `<script>` inline:

```html
<script src="js/data.js"></script>
```

Di dalam script inline, hapus literal `const CHAPTERS_DATA = [...]` dan `const JP_RADICAL_CLUES = {...}`; ganti dengan:

```js
const CHAPTERS_DATA = window.KURIKULUM.chapters;
const JP_RADICAL_CLUES = window.KURIKULUM.radicalClues;
```

- [ ] **Step 7: Verifikasi aplikasi masih memuat data**

Run: `node tools/validate-data.mjs` (PASS) dan buka `belajar.html`; peta bab harus menampilkan 45 bab dan kartu bab 1 tetap berisi 5 kanji.

- [ ] **Step 8: Commit**

```bash
git add js/data.js tools/extract-data.py tools/validate-data.mjs belajar.html
git commit -m "refactor: pisahkan data kurikulum dan tambahkan validator"
```

---

### Task 2: Normalisasi dan pencocokan jawaban tulis

**Files:**
- Create: `js/quiz-core.js`
- Test: `tests/quiz-core.test.mjs`

**Interfaces:**
- Produces: `normalizeText(value) -> string`
- Produces: `meaningAlternatives(item) -> string[]`
- Produces: `isMeaningCorrect(input, item) -> boolean`
- Produces: `readingAlternatives(item) -> string[]` (hiragana)
- Produces: `isReadingCorrect(input, item) -> boolean`
- Produces: `hiraganaToRomaji(hiragana) -> string`
- Produces: `katakanaToHiragana(text) -> string`

- [ ] **Step 1: Tulis tes yang gagal**

Buat `tests/quiz-core.test.mjs` dengan `createRequire` ke `../js/quiz-core.js` dan tes:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const core = require('../js/quiz-core.js');

const item = {
  data: ['食', 'た(べる)', 'ショク', 'Makan', '食べる', 'たべる', 'Makan', '', '', '', '']
};

test('arti menerima alternatif dan mengabaikan tanda baca', () => {
  assert.equal(core.isMeaningCorrect('makan', item), true);
  assert.equal(core.isMeaningCorrect(' Makan. ', item), true);
});

test('arti dengan garis miring menerima setiap alternatif', () => {
  const multi = { data: ['前', 'まえ', 'ゼン', 'Depan / Sebelum', '名前', 'なまえ', 'Nama', '', '', '', ''] };
  assert.equal(core.isMeaningCorrect('sebelum', multi), true);
  assert.equal(core.isMeaningCorrect('depan', multi), true);
});

test('arti toleran satu salah ketik hanya untuk kata panjang', () => {
  assert.equal(core.isMeaningCorrect('makam', item), true);
  const pendek = { data: ['日', 'ひ', 'ニチ', 'Hari', '日曜日', 'にちようび', 'Hari Minggu', '', '', '', ''] };
  assert.equal(core.isMeaningCorrect('haru', pendek), false);
});

test('bacaan menerima hiragana dan romaji', () => {
  assert.equal(core.isReadingCorrect('たべる', item), true);
  assert.equal(core.isReadingCorrect('taberu', item), true);
});

test('bacaan menerima varian romaji wajar', () => {
  const sho = { data: ['食', 'た(べる)', 'ショク', 'Makan', '食事', 'しょくじ', 'Makan', '', '', '', ''] };
  for (const v of ['shokuji', 'syokuji', 'sokuji', 'shokuzi']) {
    assert.equal(core.isReadingCorrect(v, sho), true, v);
  }
});

test('bacaan menerima on dan kun lain yang sah', () => {
  const hito = { data: ['人', 'ひと', 'ジン・ニン', 'Orang', '日本人', 'にほんじん', 'Orang Jepang', '', '', '', ''] };
  assert.equal(core.isReadingCorrect('ひと', hito), true);
  assert.equal(core.isReadingCorrect('じん', hito), true);
  assert.equal(core.isReadingCorrect('にん', hito), true);
});

test('input kosong bukan jawaban benar', () => {
  assert.equal(core.isMeaningCorrect('   ', item), false);
  assert.equal(core.isReadingCorrect('', item), false);
});
```

- [ ] **Step 2: Jalankan tes untuk memastikan gagal**

Run: `node --test tests/quiz-core.test.mjs`
Expected: FAIL karena `js/quiz-core.js` belum ada.

- [ ] **Step 3: Implementasikan fungsi normalisasi**

Di `js/quiz-core.js`, tulis:

- `normalizeText`: `String(value).normalize('NFKC').toLowerCase().trim().replace(/[。．.!！?？,，、;；:：'"]/g, '').replace(/\s+/g, ' ')`.
- `meaningAlternatives`: gabungkan `item.data[3]` dan `item.data[6]`, pecah pada `/`, `／`, `,`, `、`; buang kosong; sertakan bentuk tanpa awalan `di ` bila ada.
- `isMeaningCorrect`: untuk setiap alternatif, cocokkan persis setelah normalisasi; jika panjang ≥5, izinkan Levenshtein ≤1.
- `katakanaToHiragana`: geser kode titik Unicode `0x30A1–0x30F6` sebanyak `0x60`.
- `readingAlternatives`: `bacaKata`; kun `た(べる)` → `たべる`; on dipisah `・` lalu katakana→hiragana; buang `〜`/`～`.
- `hiraganaToRomaji`: pindahkan implementasi yang ada di `belajar.html:2728-2779` ke core apa adanya.
- `isReadingCorrect`: normalisasi input; cocokkan dengan alternatif (hiragana); jika input latin, bandingkan `normalizeRomaji(input)` dengan `normalizeRomaji(hiraganaToRomaji(alt))`. `normalizeRomaji` menyeragamkan varian di Review Focus (`shi/si`, `chi/ti`, `tsu/tu`, `fu/hu`, `ji/zi`, `sha/sya`, `cha/tya`, `ja/zya`, `shu/syu`, `sho/syo`, `cho/tyo`, `ju/zyu`, `jo/zyo`) dan vokal panjang.

Akhiri file dengan ekspor ganda:

```js
const API = { normalizeText, meaningAlternatives, isMeaningCorrect, readingAlternatives, isReadingCorrect, hiraganaToRomaji, katakanaToHiragana };
if (typeof module !== 'undefined' && module.exports) module.exports = API;
if (typeof window !== 'undefined') window.QuizCore = API;
```

- [ ] **Step 4: Jalankan tes**

Run: `node --test tests/quiz-core.test.mjs`
Expected: PASS semua tes Task 2.

- [ ] **Step 5: Commit**

```bash
git add js/quiz-core.js tests/quiz-core.test.mjs
git commit -m "feat: normalisasi dan pencocokan jawaban arti/bacaan"
```

---

### Task 3: Pembuat soal dan sesi kuis dengan pengulangan

**Files:**
- Modify: `js/quiz-core.js`
- Test: `tests/quiz-core.test.mjs`

**Interfaces:**
- Consumes: `isMeaningCorrect`, `isReadingCorrect` dari Task 2.
- Produces: `buildQuestion(item, aspect, allItems, rng) -> Question`
- Produces: `buildChapterQuestionSet(items, allItems, rng) -> Question[]`
- Produces: `createQuizSession({ questions, reinforcementFactory }) -> Session`
- Question: `{ aspect: 'meaning'|'reading'|null, item, options: string[], answerIdx: number, answerValue: string, kind: string }`
- Session: `current()`, `answer({ choiceIndex, text, mode })`, `next()`, `summary()`, `progress()`.
- `summary()`: `{ score, total, pct, passed, finished, wrongItems, wrongQuestions }`; `total` = jumlah soal yang sudah dijawab, `wrongItems` = item unik yang salah, `wrongQuestions` = soal yang dijawab salah.
- `progress()`: `{ index, total, score, answered }`; `total` = panjang antrean saat ini (termasuk susulan).

- [ ] **Step 1: Tulis tes yang gagal**

Tambahkan ke `tests/quiz-core.test.mjs`:

```js
function itemOf(kanji, arti, baca) {
  return { ch: 1, chTitle: 'Uji', stage: 1, data: [kanji, '', '', arti, baca, baca, arti, '', '', '', ''] };
}
const bank = [
  itemOf('山', 'Gunung', 'やま'),
  itemOf('川', 'Sungai', 'かわ'),
  itemOf('海', 'Laut', 'うみ'),
  itemOf('空', 'Langit', 'そら'),
  itemOf('雨', 'Hujan', 'あめ')
];

test('setiap kanji menghasilkan satu soal arti dan satu soal bacaan', () => {
  const qs = core.buildChapterQuestionSet(bank, bank, () => 0.5);
  assert.equal(qs.length, bank.length * 2);
  for (const it of bank) {
    assert.equal(qs.filter(q => q.item === it && q.aspect === 'meaning').length, 1);
    assert.equal(qs.filter(q => q.item === it && q.aspect === 'reading').length, 1);
  }
});

test('pilihan ganda berisi empat opsi unik dan jawaban benar ada di dalamnya', () => {
  const q = core.buildQuestion(bank[0], 'meaning', bank, () => 0.3);
  assert.equal(q.options.length, 4);
  assert.equal(new Set(q.options).size, 4);
  assert.equal(q.options[q.answerIdx], q.answerValue);
});

test('jawaban salah menambahkan satu soal susulan kanji yang sama', () => {
  let qs = core.buildChapterQuestionSet(bank.slice(0, 1), bank, () => 0.5);
  const seen = [];
  const session = core.createQuizSession({
    questions: qs,
    reinforcementFactory: (q) => {
      seen.push(q.item);
      return core.buildQuestion(q.item, q.aspect === 'meaning' ? 'reading' : 'meaning', bank, () => 0.5);
    }
  });
  const first = session.current();
  session.answer({ choiceIndex: (first.answerIdx + 1) % 4, mode: 'choice' });
  session.next();
  assert.equal(session.progress().total, 3);
  assert.equal(seen.length, 1);
});

test('soal susulan tidak ditambahkan lebih dari satu kali per kanji', () => {
  const qs = core.buildChapterQuestionSet(bank.slice(0, 1), bank, () => 0.5);
  const session = core.createQuizSession({ questions: qs, reinforcementFactory: (q) => core.buildQuestion(q.item, 'meaning', bank, () => 0.5) });
  for (let i = 0; i < 6 && !session.summary().finished; i++) {
    const q = session.current();
    session.answer({ choiceIndex: (q.answerIdx + 1) % 4, mode: 'choice' });
    session.next();
  }
  assert.equal(session.progress().total, 3);
});

test('soal susulan setelah soal terakhir tetap tampil', () => {
  const qs = core.buildChapterQuestionSet(bank.slice(0, 1), bank, () => 0.5);
  const session = core.createQuizSession({ questions: qs, reinforcementFactory: (q) => core.buildQuestion(q.item, 'reading', bank, () => 0.5) });
  while (session.progress().index < 1) {
    const q = session.current();
    session.answer({ choiceIndex: (q.answerIdx + 1) % 4, mode: 'choice' });
    session.next();
  }
  const last = session.current();
  session.answer({ choiceIndex: (last.answerIdx + 1) % 4, mode: 'choice' });
  session.next();
  assert.equal(session.summary().finished, false);
  assert.ok(session.current());
});

test('lulus memakai ambang 80 persen', () => {
  const qs = core.buildChapterQuestionSet(bank, bank, () => 0.5);
  const session = core.createQuizSession({ questions: qs });
  let answered = 0;
  while (!session.summary().finished) {
    const q = session.current();
    const correct = answered < 8;
    session.answer({ choiceIndex: correct ? q.answerIdx : (q.answerIdx + 1) % 4, mode: 'choice' });
    session.next();
    answered++;
  }
  const s = session.summary();
  assert.equal(s.pct, 80);
  assert.equal(s.passed, true);
});

test('input kosong tidak menambah soal dan tidak menandai terjawab', () => {
  const qs = core.buildChapterQuestionSet(bank.slice(0, 1), bank, () => 0.5);
  const session = core.createQuizSession({ questions: qs, reinforcementFactory: () => { throw new Error('tidak boleh dipanggil'); } });
  const before = session.progress();
  const res = session.answer({ text: '   ', mode: 'type' });
  assert.equal(res.empty, true);
  assert.deepEqual(session.progress(), before);
});
```

- [ ] **Step 2: Jalankan tes untuk memastikan gagal**

Run: `node --test tests/quiz-core.test.mjs`
Expected: FAIL karena `buildQuestion`/`createQuizSession` belum ada.

- [ ] **Step 3: Implementasikan pembuat soal**

- `buildQuestion(item, aspect, allItems, rng = Math.random)`:
  - `answerValue = aspect === 'meaning' ? item.data[3] : item.data[5]`.
  - Pengecoh: `allItems` dengan jawaban berbeda, ambil maksimal 3 secara acak; pastikan teks opsi unik; jika kurang dari 3, kurangi opsi (minimum 3 total).
  - `options = shuffle([answerValue, ...distractors], rng)`, `answerIdx = options.indexOf(answerValue)`.
  - Kembalikan `{ aspect, item, options, answerIdx, answerValue, kind: 'kanji' }`.
- `buildChapterQuestionSet(items, allItems, rng)`: dua soal per item (arti, bacaan), lalu `shuffle` seluruhnya.
- `shuffle(arr, rng)`: Fisher–Yates memakai `rng`.
- `createQuizSession({ questions, reinforcementFactory = null })`:
  - Simpan `queue = [...questions]`, `index = 0`, `score = 0`, `wrongItems = []`, `exposures = Map`, `answered = false`, `results = []`.
  - `current()` → `queue[index]`.
  - `answer({ choiceIndex, text, mode })`:
    - Jika `answered`, kembalikan `{ empty: false, correct: false, already: true }`.
    - Mode `type` dan `text.trim() === ''` → `{ empty: true }` tanpa mengubah state.
    - Tentukan benar: mode `choice` → `choiceIndex === q.answerIdx`; mode `type` → `q.aspect === 'meaning' ? isMeaningCorrect(text, q.item) : isReadingCorrect(text, q.item)`.
    - Tandai `answered = true`; jika benar `score++`, jika salah dorong `q.item` ke `wrongItems`.
    - Hitung `exposures` per kanji; jika salah dan `reinforcementFactory` ada dan exposures < 3, dorong soal baru dari factory ke `queue`.
    - Kembalikan `{ empty: false, correct, correctAnswer: q.answerValue }`.
  - `next()`: jika `index < queue.length - 1`, `index++`, `answered = false`, `true`; jika tidak, `finished = true`, `false`.
  - `summary()`: `{ score, total: results.length, pct, passed: pct >= 80, finished, wrongItems, wrongQuestions }`. `wrongItems` berisi item unik, `wrongQuestions` berisi setiap soal yang dijawab salah.
  - `progress()`: `{ index, total: queue.length, score, answered }`.
  - Perbarui `results` setiap `answer` (bukan `next`) agar soal terakhir yang dijawab salah tetap bisa menambah susulan sebelum `next`.

- [ ] **Step 4: Jalankan tes**

Run: `node --test tests/quiz-core.test.mjs`
Expected: PASS semua tes Task 2 dan Task 3.

- [ ] **Step 5: Commit**

```bash
git add js/quiz-core.js tests/quiz-core.test.mjs
git commit -m "feat: pembuat soal dan sesi kuis dengan pengulangan"
```

---

### Task 4: Progres, bintang, dan migrasi skema

**Files:**
- Modify: `js/quiz-core.js`
- Test: `tests/quiz-core.test.mjs`

**Interfaces:**
- Produces: `migrateProgress(raw) -> ProgressV2`
- Produces: `getChapterStatus(progress, chNum, chapters) -> { isUnlocked, isCompleted, isBonusComplete, stars, learnedKanji, riddlePassed, contextPassed, bestRiddlePct, bestContextPct }`
- Produces: `getGlobalStats(progress, chapters) -> { completedChapters, masteredKanji, totalKanji, totalChapters }`

- [ ] **Step 1: Tulis tes yang gagal**

```js
test('bab berikutnya terbuka hanya dari riddlePassed', () => {
  const chapters = [
    { ch: 1, kanji: [1, 2], stage: 1 },
    { ch: 2, kanji: [3, 4], stage: 1 }
  ];
  const p1 = core.migrateProgress({ chapters: { 1: { riddlePassed: false, contextPassed: true } } });
  assert.equal(core.getChapterStatus(p1, 2, chapters).isUnlocked, false);
  const p2 = core.migrateProgress({ chapters: { 1: { riddlePassed: true } } });
  assert.equal(core.getChapterStatus(p2, 2, chapters).isUnlocked, true);
});

test('bintang mengikuti aturan 1/2/3', () => {
  const chapters = [{ ch: 1, kanji: [1], stage: 1 }];
  assert.equal(core.getChapterStatus(core.migrateProgress({ chapters: { 1: { riddlePassed: true } } }), 1, chapters).stars, 1);
  assert.equal(core.getChapterStatus(core.migrateProgress({ chapters: { 1: { riddlePassed: true, contextPassed: true } } }), 1, chapters).stars, 2);
  assert.equal(core.getChapterStatus(core.migrateProgress({ chapters: { 1: { riddlePassed: true, contextPassed: true, bestRiddlePct: 100, bestContextPct: 100 } } }), 1, chapters).stars, 3);
});

test('migrasi v1 mengubah skor 5 menjadi 100 persen', () => {
  const p = core.migrateProgress({ chapters: { 1: { riddlePassed: true, bestRiddle: 5, bestContext: 4 } } });
  assert.equal(p.version, 2);
  assert.equal(p.chapters[1].bestRiddlePct, 100);
  assert.equal(p.chapters[1].bestContextPct, 80);
});

test('progres rusak jatuh ke progres kosong tanpa melempar', () => {
  const p = core.migrateProgress('bukan objek');
  assert.equal(p.version, 2);
  assert.deepEqual(p.chapters, {});
  assert.equal(p.settings.riddleInput, 'choice');
});

test('statistik hanya menghitung bab yang riddlePassed', () => {
  const chapters = [
    { ch: 1, kanji: [1, 2, 3], stage: 1 },
    { ch: 2, kanji: [4, 5], stage: 1 }
  ];
  const p = core.migrateProgress({ chapters: { 1: { riddlePassed: true }, 2: { contextPassed: true } } });
  const s = core.getGlobalStats(p, chapters);
  assert.equal(s.completedChapters, 1);
  assert.equal(s.masteredKanji, 3);
  assert.equal(s.totalKanji, 5);
});
```

- [ ] **Step 2: Jalankan tes untuk memastikan gagal**

Run: `node --test tests/quiz-core.test.mjs`
Expected: FAIL karena fungsi belum ada.

- [ ] **Step 3: Implementasikan progres**

- `migrateProgress(raw)`:
  - Jika `raw` bukan objek atau `null` → progres kosong v2.
  - Salin `unlockAll`, `lastChapter`, `lastTab`.
  - `settings.riddleInput` default `'choice'`, hanya terima `'choice'`/`'type'`.
  - Untuk setiap bab: pertahankan `riddlePassed`/`contextPassed`; `bestRiddlePct = clamp(round(existing.bestRiddlePct ?? (existing.bestRiddle ?? 0) / 5 * 100))`; sama untuk konteks.
  - Jangan memodifikasi objek input.
- `getChapterStatus`:
  - `isUnlocked = chNum === 1 || progress.unlockAll || Boolean(progress.chapters[chNum - 1]?.riddlePassed)`.
  - `isCompleted = riddlePassed`, `isBonusComplete = riddlePassed && contextPassed`.
  - `stars` sesuai aturan; `learnedKanji = riddlePassed ? chapter.kanji.length : 0`.
- `getGlobalStats`: jumlahkan `isCompleted` dan `learnedKanji`.

- [ ] **Step 4: Jalankan tes**

Run: `node --test tests/quiz-core.test.mjs`
Expected: PASS semua tes Task 2–4.

- [ ] **Step 5: Commit**

```bash
git add js/quiz-core.js tests/quiz-core.test.mjs
git commit -m "feat: aturan progres, bintang, dan migrasi skema v2"
```

---

### Task 5: Muat core di UI dan hilangkan angka mati

**Files:**
- Modify: `belajar.html` (markup hero/header/footer/modal, script inline)
- Test: `tools/validate-data.mjs`, pemeriksaan manual

**Interfaces:**
- Consumes: `window.KURIKULUM` (Task 1), `window.QuizCore` (Task 2–4).
- Produces: `getChapterStatus`, `updateGlobalStatsUI`, `renderChapterHeader` memakai core.

- [ ] **Step 1: Muat `js/quiz-core.js`**

Tambahkan setelah `js/data.js`:

```html
<script src="js/quiz-core.js"></script>
```

- [ ] **Step 2: Ganti fungsi progres lokal dengan core**

- Ganti isi `getChapterStatus(chNum)` menjadi:

```js
function getChapterStatus(chNum) {
  return window.QuizCore.getChapterStatus(userProgress, chNum, CHAPTERS_DATA);
}
```

- Ganti `updateGlobalStatsUI` agar memakai `window.QuizCore.getGlobalStats(userProgress, CHAPTERS_DATA)`.
- Ganti `renderKanjiProgressUI` agar memakai `st.learnedKanji` dari `getChapterStatus`, bukan `getChapterLearnedKanji`.
- Ganti `executeResetProgress` agar memakai `createFreshProgress()` yang mengembalikan `{ version: 2, unlockAll: false, chapters: {}, lastChapter: null, lastTab: 'flashcard', settings: { riddleInput: 'choice' } }`.
- `loadProgress` memanggil `window.QuizCore.migrateProgress(parsed)` sebelum disimpan ke `userProgress`.

- [ ] **Step 3: Tambahkan ID untuk angka dinamis**

Ubah markup:

- Hero: `<h1 class="hero-title"><span id="hero-chapters">45</span> bab.<br /><span id="hero-kanji">225</span> kanji.<br /><em>Satu alur.</em></h1>`
- Hero facts: beri `id="hero-fact-kanji"` pada `<strong>`.
- Kanji progress title: `id="kanji-progress-title"` sudah ada; isi dinamis.
- Header kanji count: sudah `id="header-kanji-count"`.
- Resume meta: sudah `id="resume-meta"`.
- Modal tantangan: beri `id="challenge-modal-desc"` dan `id="challenge-scope-all"` pada opsi "Seluruh kurikulum".
- Footer: beri `<span id="footer-stats">`.

- [ ] **Step 4: Tulis `renderStaticStats()`**

Fungsi ini dipanggil sekali di `DOMContentLoaded` dan setelah reset:

```js
function renderStaticStats() {
  const totalCh = CHAPTERS_DATA.length;
  const totalK = window.QuizCore.getGlobalStats(userProgress, CHAPTERS_DATA).totalKanji;
  document.getElementById('hero-chapters').textContent = totalCh;
  document.getElementById('hero-kanji').textContent = totalK;
  document.getElementById('hero-fact-kanji').textContent = totalK;
  document.getElementById('kanji-progress-title').textContent = `Progres ${totalK} kanji`;
  document.getElementById('challenge-modal-desc').textContent = `Soal diambil dari bank ${totalK} kanji kurikulum Irodori. Pilih cakupan dan jenis soal, lalu mulai.`;
  document.getElementById('challenge-scope-all').textContent = `Seluruh kurikulum (Bab 1-${totalCh}, ${totalK} kanji)`;
  document.getElementById('footer-stats').textContent = `${totalCh} bab · ${totalK} kanji N5-N4 · progres tersimpan lokal`;
}
```

- [ ] **Step 5: Ganti teks jumlah kanji per bab**

- `updateGlobalStatsUI`: `${masteredKanji}/${totalK}`, `${pct}% (${completedChapters}/${totalCh} bab)`.
- Resume meta: `${resumeChapter.kanji.length} kanji · ${status.isBonusComplete ? '2' : status.riddlePassed ? '1' : '0'}/2 kuis selesai`.
- `renderChapterHeader`: subjudul `${chObj.kanji.length} kanji target. Lulus teka-teki untuk membuka bab berikutnya; kuis konteks bersifat bonus.`
- Panel hafalan: judul `Sudah mengenali ${chObj.kanji.length} kanji?` dan deskripsi `Capai minimal 80% di teka-teki untuk membuka bab berikutnya.`

- [ ] **Step 6: Verifikasi**

Run: `node --test tests/quiz-core.test.mjs` (PASS)
Run: `node tools/validate-data.mjs` (PASS)
Buka `belajar.html`: header, hero, footer, dan modal menampilkan total dari data; tidak ada `225` yang tersisa sebagai teks tetap.

- [ ] **Step 7: Commit**

```bash
git add belajar.html
git commit -m "feat: muat core di UI dan tampilkan statistik dinamis"
```

---

### Task 6: UI teka-teki arah kanji dengan mode pilihan ganda/tulis

**Files:**
- Modify: `belajar.html` (markup kuis, CSS, `renderQuizUI`, `handleQuizAnswer`, `nextQuizQuestion`, `startChapterQuiz`)
- Test: manual + tes core

**Interfaces:**
- Consumes: `buildChapterQuestionSet`, `buildQuestion`, `createQuizSession` (Task 3).
- Produces: `quizSession` global (menggantikan `quizState` untuk riddle); `submitRiddleInput()`; `setRiddleInputMode(mode)`.

- [ ] **Step 1: Tambahkan kontrol mode di HUD**

Di `#quiz-hud .quiz-tools`, sebelum tombol furigana, tambahkan:

```html
<div class="input-mode" role="group" aria-label="Mode jawaban teka-teki">
  <button type="button" id="input-mode-choice" class="tool-btn" aria-pressed="true" onclick="setRiddleInputMode('choice')">Pilihan ganda</button>
  <button type="button" id="input-mode-type" class="tool-btn" aria-pressed="false" onclick="setRiddleInputMode('type')">Tulis jawaban</button>
</div>
```

Tambahkan CSS minimal: `.input-mode{display:inline-flex;gap:4px}`, tombol tetap memakai gaya `.tool-btn`, dan pada ≤520px label boleh disingkat menjadi `PG`/`Tulis` lewat CSS `@media`.

- [ ] **Step 2: Tambahkan area kanji dan input**

Di dalam `#quiz-question-card`, setelah `#quiz-parts-bar`, tambahkan:

```html
<div id="quiz-kanji-wrap" class="quiz-kanji-wrap hidden">
  <div id="quiz-kanji-display" class="quiz-kanji-display font-jp" aria-live="polite"></div>
  <p id="quiz-kanji-reading" class="quiz-kanji-reading hidden"></p>
</div>

<div id="quiz-input-wrap" class="quiz-input-wrap hidden">
  <label for="quiz-answer-input" id="quiz-input-label">Jawaban</label>
  <div class="quiz-input-row">
    <input id="quiz-answer-input" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" />
    <button type="button" class="btn btn-primary" onclick="submitRiddleInput()">Periksa</button>
  </div>
  <p id="quiz-input-hint" class="quiz-input-hint"></p>
</div>
```

Tambahkan CSS: `.quiz-kanji-display{font-size:96px;line-height:1.1;text-align:center}`; pada ≤520px `font-size:72px`; `.quiz-input-row{display:flex;gap:8px}`; input `min-height:44px;font-size:18px;flex:1`.

- [ ] **Step 3: Ganti `startChapterQuiz` untuk riddle**

Tambahkan deklarasi state di dekat `quizState`:

```js
let quizSession = null;
```

```js
function startChapterQuiz(mode) {
  const chObj = findChapter(activeChapterNum);
  const items = chObj.kanji.map(k => ({ ch: chObj.ch, chTitle: chObj.title, stage: chObj.stage, data: k }));
  if (mode === 'riddle') {
    const questions = window.QuizCore.buildChapterQuestionSet(items, ALL_KANJI_ITEMS);
    quizSession = window.QuizCore.createQuizSession({
      questions,
      reinforcementFactory: (q) => window.QuizCore.buildQuestion(
        q.item,
        q.aspect === 'meaning' ? 'reading' : 'meaning',
        ALL_KANJI_ITEMS
      )
    });
    quizState.mode = 'riddle';
    quizState.isGlobalChallenge = false;
    renderQuizUI();
    return;
  }
  // konteks: lewati entri tanpa kalimat lengkap
  const contexts = items
    .filter(it => it.data[7] && it.data[8] && it.data[9])
    .map(buildContextQuestion);
  quizSession = window.QuizCore.createQuizSession({ questions: contexts });
  quizState.mode = 'context';
  quizState.isGlobalChallenge = false;
  renderQuizUI();
}
```

Jika `contexts.length === 0`, tampilkan pesan di `#quiz-prompt`: "Belum ada contoh kalimat untuk bab ini. Latihan konteks akan tersedia setelah kalimat ditambahkan." dan sembunyikan opsi/input.

- [ ] **Step 4: Tulis `renderQuizUI` baru**

Untuk `q.kind === 'kanji'`:

- Tampilkan `#quiz-kanji-wrap`; isi `#quiz-kanji-display` dengan `q.item.data[0]`.
- Sembunyikan furigana/romaji/audio sebelum dijawab: `#quiz-kanji-reading` kosong dan `#quiz-audio-btn` `disabled = true`.
- Prompt: `q.aspect === 'meaning' ? 'Kanji ini artinya apa?' : 'Bagaimana cara membaca kanji ini?'`.
- Highlight kosong; translation kosong.
- Jika mode `'type'`: sembunyikan `#quiz-options-grid`, tampilkan `#quiz-input-wrap`; set label `Arti (bahasa Indonesia)` atau `Bacaan (hiragana/romaji)`; hint `Contoh: makan` atau `Contoh: たべる / taberu`.
- Jika mode `'choice'`: tampilkan opsi, sembunyikan input.
- Setiap soal baru: `input.value = ''`, `disabled = false`, fokus input (mode tulis) atau fokus opsi pertama (mode pilihan), dan `aria-live` direset.

Untuk `q.kind === 'context'`: pertahankan rendering lama (highlight, prompt, opsi) dan sembunyikan `#quiz-kanji-wrap` + `#quiz-input-wrap`.

- [ ] **Step 5: Tulis `submitRiddleInput` dan `setRiddleInputMode`**

```js
function setRiddleInputMode(mode) {
  userProgress.settings.riddleInput = mode;
  saveProgress();
  document.getElementById('input-mode-choice').setAttribute('aria-pressed', String(mode === 'choice'));
  document.getElementById('input-mode-type').setAttribute('aria-pressed', String(mode === 'type'));
  if (activeChapterTab === 'riddle' && quizState.mode === 'riddle') renderQuizUI();
}

function submitRiddleInput() {
  const input = document.getElementById('quiz-answer-input');
  if (!input || input.disabled) return;
  const text = input.value;
  if (!text.trim()) {
    document.getElementById('quiz-input-hint').textContent = 'Isi jawaban dahulu.';
    input.focus();
    return;
  }
  applyQuizAnswer({ text, mode: 'type' });
}
```

- [ ] **Step 6: Ubah `handleQuizAnswer` menjadi `applyQuizAnswer`**

- `applyQuizAnswer({ choiceIndex, text, mode })` memanggil `quizSession.answer(...)`.
- Jika `res.empty` → tampilkan pesan, jangan lanjut.
- Jika sudah terjawab → abaikan.
- Umpan balik: benar/salah, jawaban benar, arti, bacaan, penjelasan radikal.
- Setelah dijawab: tampilkan `#quiz-kanji-reading` berisi `bacaKata (romaji)` dan aktifkan audio.
- Nonaktifkan opsi/input.
- `handleQuizAnswer(idx)` menjadi pembungkus `applyQuizAnswer({ choiceIndex: idx, mode: 'choice' })`.
- Perbarui skor/progress dari `quizSession.progress()`.
- Jangan memakai `setTimeout` untuk fokus; pindahkan fokus ke tombol "Soal berikutnya" di feedback.

- [ ] **Step 7: Ubah `nextQuizQuestion`**

```js
function nextQuizQuestion() {
  document.getElementById('quiz-next-dock').classList.add('hidden');
  if (quizSession.next()) {
    renderQuizUI();
    scrollToQuizTop();
  } else {
    finishQuiz();
  }
}
```

- [ ] **Step 8: Ganti semua referensi `quizState.questions`/`quizState.index`**

Cari seluruh sisa referensi dan arahkan ke sesi:

- `renderQuizUI`: `const q = quizSession.current(); const total = quizSession.progress().total;`
- `speakCurrentTarget`: `const q = quizSession.current(); const text = q.item ? q.item.data[4] : q.audioText;`
- `handleGlobalKeydown`: pakai `quizSession.progress().answered` dan `quizSession.current()`.
- `shuffleActiveQuiz`: bila mode teka-teki, cukup acak soal yang belum dijawab dengan mengubah `quizSession.queue` (tambahkan metode `shuffleRemaining(rng)` di core) atau hapus tombol acak untuk teka-teki. Pilih menghapus tombol acak dari mode teka-teki agar tidak menduplikasi logika antrean; tombol tetap ada untuk konteks.
- `finishQuiz`: diganti pada Task 7.

- [ ] **Step 9: Perbarui tantangan global ke arah soal baru**

`startGlobalChallenge`:

- Bangun `questions` dari `selectedItems` dengan `window.QuizCore.buildQuestion(it, idx % 2 === 0 ? 'meaning' : 'reading', ALL_KANJI_ITEMS)`.
- `quizSession = window.QuizCore.createQuizSession({ questions })` tanpa `reinforcementFactory` (tetap 50 soal).
- Tetap pilihan ganda: paksa `setRiddleInputMode('choice')` sebelum render, dan sembunyikan kontrol mode saat `quizState.isGlobalChallenge`.
- `quizState.mode = 'riddle'`, `isGlobalChallenge = true`.
- Perbarui `document.getElementById('chapter-subtitle')` menjadi "50 soal acak: tebak arti dan bacaan kanji yang ditampilkan."

- [ ] **Step 10: Tangani keyboard**

- Enter di `#quiz-answer-input` memanggil `submitRiddleInput()`.
- `handleGlobalKeydown` hanya memproses A–D/1–4 bila mode pilihan ganda dan target bukan input.
- Pastikan input tulis tidak memicu shortcut global.

- [ ] **Step 11: Verifikasi manual**

Buka bab 1, tab Teka-teki:

- Mode pilihan ganda: soal menampilkan kanji besar, 4 opsi arti/bacaan.
- Mode tulis: input muncul; `taberu` dan `たべる` diterima untuk bacaan; arti Indonesia diterima.
- Jawaban salah menampilkan bacaan/arti dan menambah satu soal susulan di akhir.
- Sebelum dijawab, audio nonaktif dan tidak ada furigana/romaji yang membocorkan bacaan.
- Tantangan global menampilkan kanji dan hanya pilihan ganda.

- [ ] **Step 12: Commit**

```bash
git add belajar.html
git commit -m "feat: teka-teki arah kanji dengan mode pilihan ganda dan tulis"
```

---

### Task 7: Hasil kuis, bintang, konteks bonus, dan buka bab

**Files:**
- Modify: `belajar.html` (`finishQuiz`, `handleResultPrimaryNext`, `retryWrongQuizQuestions`, `restartActiveQuiz`, `renderChapterHeader`, hasil panel markup)
- Test: tes core Task 4 + manual

**Interfaces:**
- Consumes: `quizSession.summary()`, `getChapterStatus`, `migrateProgress`.
- Produces: alur hasil yang membuka bab berikutnya dari `riddlePassed`.

- [ ] **Step 1: Tambahkan aksi sekunder di panel hasil**

Di `.result-actions`, setelah tombol utama, tambahkan:

```html
<button type="button" id="res-bonus-context-btn" class="btn btn-quiet hidden" onclick="openBonusContext()">Latihan konteks (opsional)</button>
```

- [ ] **Step 2: Tulis ulang penyimpanan hasil**

Di `finishQuiz`:

```js
const summary = quizSession.summary();
const pct = summary.pct;
const passed = summary.passed;
if (!quizState.isGlobalChallenge && !quizState.isRetryWrong) {
  const rec = userProgress.chapters[activeChapterNum] || {};
  if (quizState.mode === 'riddle') {
    rec.bestRiddlePct = Math.max(rec.bestRiddlePct || 0, pct);
    if (passed) rec.riddlePassed = true;
  } else if (quizState.mode === 'context') {
    rec.bestContextPct = Math.max(rec.bestContextPct || 0, pct);
    if (passed) rec.contextPassed = true;
  }
  userProgress.chapters[activeChapterNum] = rec;
  saveProgress();
  renderChapterHeader();
  updateGlobalStatsUI();
}
```

- [ ] **Step 3: Atur aksi hasil**

- Jika global: utama "Kembali ke peta 45 bab →".
- Jika tidak lulus: utama "Ulangi bagian ini →"; konteks bonus disembunyikan.
- Jika lulus teka-teki: utama `Lanjut ke Bab N+1 →` bila `activeChapterNum < 45 && getChapterStatus(activeChapterNum + 1).isUnlocked`; jika belum terbuka, "Kembali ke peta". Tampilkan tombol bonus konteks bila `!userProgress.chapters[activeChapterNum]?.contextPassed`.
- Jika lulus konteks: utama `Lanjut ke Bab N+1 →` bila memungkinkan, selain itu kembali ke peta. Tombol bonus disembunyikan.
- `handleResultPrimaryNext` memakai `quizSession.summary().passed`, bukan `quizState.lastPassed`: global/peta → `navigateTo('roadmap')`; gagal → `restartActiveQuiz()`; lulus → `openChapter(activeChapterNum + 1)` bila terbuka.
- `openBonusContext()` → `switchChapterTab('context')` dan sembunyikan panel hasil.

- [ ] **Step 4: Perbarui daftar soal salah**

- `res-wrong-val` = `summary.wrongQuestions.length`.
- `res-retry-wrong-num` = `summary.wrongQuestions.length`.
- Kartu salah dibangun dari `summary.wrongQuestions`: tampilkan `q.item.data[0]` (kanji), `q.answerValue`, `q.item.data[5]`, dan `q.item.data[3]`.
- Jika `summary.wrongQuestions.length === 0`, sembunyikan tombol retry dan kotak salah.

- [ ] **Step 5: Perbarui bintang dan label tab**

- `renderChapterHeader` memakai `st.stars` dari core (sudah) dan menambahkan kelas `is-bonus` pada tab konteks.
- Teks tab konteks: `Konteks <span class="tab-bonus">Bonus</span>`.
- Panel langkah 2: teks "Lulus teka-teki untuk membuka bab berikutnya. Kuis konteks menambah bintang."

- [ ] **Step 6: Perbaiki retry dan restart**

- `retryWrongQuizQuestions`: ambil `summary().wrongQuestions`; bila mode teka-teki, bangun ulang tiap soal dengan `buildQuestion(q.item, q.aspect, ALL_KANJI_ITEMS)`; bila konteks, bangun ulang dengan `buildContextQuestion(q.item)`. Buat sesi baru tanpa `reinforcementFactory` untuk retry, set `quizState.isRetryWrong = true`, render.
- `restartActiveQuiz`: `startChapterQuiz(quizState.mode)`.
- `finishQuiz` untuk sesi retry tidak menyimpan progres bab.

- [ ] **Step 7: Verifikasi manual**

- Lulus teka-teki bab 1 → bab 2 terbuka dan tombol utama menuju bab 2.
- Kerjakan konteks → bintang naik dari 1 ke 2; keduanya 100% → 3 bintang.
- Gagal teka-teki → tombol "Ulangi bagian ini", bab berikutnya tetap terkunci.
- Ulangi soal salah → hanya soal salah yang muncul; hasilnya tidak mengubah progres bab.

- [ ] **Step 8: Commit**

```bash
git add belajar.html
git commit -m "feat: hasil kuis, bintang, konteks bonus, dan buka bab via teka-teki"
```

---

### Task 8: Konten batch 1 — Bab 1–11 (Starter)

**Files:**
- Modify: `js/data.js`
- Create: `docs/superpowers/plans/2026-12-10-kanji-content-batch-1.md` (manifest verifikasi)

**Interfaces:**
- Consumes: format entri 14 kolom dari Task 1.
- Produces: setiap bab 1–11 berisi 6–10 kanji.

- [ ] **Step 1: Pilih kandidat per bab**

Untuk setiap bab 1–11, baca judul/tema bab dan kosakata blueprint yang paling dekat dari `gen/content_s.py`; pilih kata yang mengandung kanji baru (belum ada di bank) dan selaras tema. Catat di manifest: bab, kata, bacaan, arti, sumber.

- [ ] **Step 2: Tulis entri baru**

Tambahkan 0–5 entri per bab (target 8 kanji per bab, minimum tetap 5). Aturan:

- `kanji` = satu kanji baru dari kata tersebut.
- `kata` = kata blueprint; `bacaKata` = bacaan kata (hiragana); `artiKata` = arti kata.
- `arti` = arti kanji tunggal.
- `kun`/`on` hanya diisi bila yakin; jika tidak, string kosong.
- Kalimat: hanya bila ada kalimat blueprint yang yakin; jika tidak, tiga field kalimat kosong.
- Jangan duplikasi kanji yang sudah ada.

- [ ] **Step 3: Validasi**

Run: `node tools/validate-data.mjs`
Expected: PASS; total kanji bertambah; semua bab 1–11 berisi 5–12.

- [ ] **Step 4: Spot-check 10 entri**

Periksa 10 entri baru terhadap sumber: kanji, bacaan, arti, dan arti kata. Perbaiki yang salah. Catat hasil di manifest.

- [ ] **Step 5: Verifikasi UI**

Buka bab dengan kanji terbanyak di batch ini; kartu hafalan dan teka-teki menampilkan jumlah baru; soal arti/bacaan memakai entri baru.

- [ ] **Step 6: Commit**

```bash
git add js/data.js docs/superpowers/plans/2026-12-10-kanji-content-batch-1.md
git commit -m "content: tambah kanji batch 1 (bab 1-11)"
```

---

### Task 9: Konten batch 2 — Bab 12–23 (Dasar 1)

**Files:**
- Modify: `js/data.js`
- Create: `docs/superpowers/plans/2026-12-10-kanji-content-batch-2.md`

**Interfaces:**
- Consumes: format entri Task 1; aturan kurasi Task 8.
- Produces: setiap bab 12–23 berisi 6–10 kanji.

- [ ] **Step 1: Pilih kandidat**

Gunakan `gen/content_e1.py` dan tema bab 12–23. Catat kandidat di manifest.

- [ ] **Step 2: Tambahkan entri**

Target 8 kanji per bab (boleh 5–12). Ikuti aturan Task 8 Step 2.

- [ ] **Step 3: Validasi**

Run: `node tools/validate-data.mjs`
Expected: PASS; total kanji bertambah; tidak ada duplikat.

- [ ] **Step 4: Spot-check 10 entri dan verifikasi UI**

Periksa 10 entri baru; buka satu bab untuk memastikan kartu dan soal benar.

- [ ] **Step 5: Commit**

```bash
git add js/data.js docs/superpowers/plans/2026-12-10-kanji-content-batch-2.md
git commit -m "content: tambah kanji batch 2 (bab 12-23)"
```

---

### Task 10: Konten batch 3 — Bab 24–35 (Dasar 2)

**Files:**
- Modify: `js/data.js`
- Create: `docs/superpowers/plans/2026-12-10-kanji-content-batch-3.md`

**Interfaces:**
- Consumes: format entri Task 1; aturan kurasi Task 8.
- Produces: setiap bab 24–35 berisi 6–10 kanji.

- [ ] **Step 1: Pilih kandidat**

Gunakan `gen/content_e2.py` dan tema bab 24–35. Catat kandidat di manifest.

- [ ] **Step 2: Tambahkan entri**

Target 8 kanji per bab (boleh 5–12). Ikuti aturan Task 8 Step 2.

- [ ] **Step 3: Validasi**

Run: `node tools/validate-data.mjs`
Expected: PASS.

- [ ] **Step 4: Spot-check 10 entri dan verifikasi UI**

Periksa 10 entri baru; buka satu bab.

- [ ] **Step 5: Commit**

```bash
git add js/data.js docs/superpowers/plans/2026-12-10-kanji-content-batch-3.md
git commit -m "content: tambah kanji batch 3 (bab 24-35)"
```

---

### Task 11: Konten batch 4 — Bab 36–45 (Pra-menengah)

**Files:**
- Modify: `js/data.js`
- Create: `docs/superpowers/plans/2026-12-10-kanji-content-batch-4.md`

**Interfaces:**
- Consumes: format entri Task 1; aturan kurasi Task 8.
- Produces: setiap bab 36–45 berisi 6–10 kanji.

- [ ] **Step 1: Pilih kandidat**

Gunakan `gen/content_pi.py` dan tema bab 36–45. Catat kandidat di manifest.

- [ ] **Step 2: Tambahkan entri**

Target 8 kanji per bab (boleh 5–12). Ikuti aturan Task 8 Step 2.

- [ ] **Step 3: Validasi**

Run: `node tools/validate-data.mjs`
Expected: PASS; total kanji final tercatat.

- [ ] **Step 4: Spot-check 10 entri dan verifikasi UI**

Periksa 10 entri baru; buka satu bab tahap 4.

- [ ] **Step 5: Commit**

```bash
git add js/data.js docs/superpowers/plans/2026-12-10-kanji-content-batch-4.md
git commit -m "content: tambah kanji batch 4 (bab 36-45)"
```

---

### Task 12: Verifikasi menyeluruh dan dokumentasi

**Files:**
- Modify: `README.md`
- Modify: `belajar.html` (perbaikan yang ditemukan saat verifikasi)

**Interfaces:**
- Consumes: semua tugas sebelumnya.
- Produces: aplikasi yang lolos tes, validator, dan smoke test.

- [ ] **Step 1: Jalankan seluruh tes**

Run: `node --test tests/quiz-core.test.mjs`
Expected: PASS semua.

Run: `node tools/validate-data.mjs`
Expected: `OK: 45 bab, <total> kanji unik` dengan total 360–400.

- [ ] **Step 2: Smoke test browser**

Buka `belajar.html` dari `file://` dan periksa:

- Peta menampilkan 45 bab dan total kanji yang benar.
- Bab 1 dan bab dengan 10+ kanji dapat dibuka.
- Mode pilihan ganda dan tulis bekerja; romaji/hiragana diterima.
- Menjawab salah soal terakhir memunculkan soal susulan.
- Lulus teka-teki membuka bab berikutnya.
- Konteks menaikkan bintang.
- Progres lama (v1) dimigrasikan tanpa crash.
- 320 px tanpa scroll horizontal; keyboard saja bisa menyelesaikan satu soal.

- [ ] **Step 3: Perbarui README**

Tambahkan bagian singkat: struktur `js/` dan `tests/`, cara menjalankan `node --test tests/quiz-core.test.mjs` dan `node tools/validate-data.mjs`, serta catatan bahwa sumber konten baru adalah blueprint dan PDF N4 yang diverifikasi manual.

- [ ] **Step 4: Commit**

```bash
git add README.md belajar.html
git commit -m "docs: cara menjalankan tes dan validator data"
```

---

## Catatan eksekusi

- Semua perintah dijalankan dari akar repo.
- Bila `node --test` tidak tersedia, naikkan versi Node ke 18+; jangan mengganti dengan tes manual.
- Bila validator menemukan entri lama yang tidak memenuhi aturan (mis. kalimat tidak lengkap), perbaiki data lama di batch terkait, bukan melonggarkan validator.
- Bila sebuah bab tidak punya cukup kandidat kanji yang yakin, biarkan 5–7 kanji; jangan mengarang.
