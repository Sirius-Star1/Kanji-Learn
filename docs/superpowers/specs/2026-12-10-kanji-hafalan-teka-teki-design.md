# Desain: Hafalan 5–12 Kanji, Teka-teki Dua Mode, dan Buka Bab via Teka-teki

Tanggal: 2026-12-10
Status: disetujui secara konsep, menunggu tinjauan spec
Aplikasi: `belajar.html` (Irodori Kanji Path, 45 bab, JLPT N5–N4)

## 1. Latar belakang dan masalah

Aplikasi saat ini memaksa setiap bab berisi tepat 5 kanji. Teka-teki radikal
menampilkan komponen lalu meminta pengguna memilih kanji (arah terbalik), dan
bab berikutnya baru terbuka setelah **teka-teki dan kuis konteks** sama-sama
lulus. Akibatnya:

- Kepadatan materi per bab seragam, padahal tiap bab Irodori berbeda.
- Teka-teki tidak menguji apa yang dilihat pengguna (kanji) dan tidak melatih
  produksi jawaban.
- Pengguna yang sudah hafal bentuk kanji tetap tertahan oleh kuis konteks.

## 2. Tujuan

1. Setiap bab berisi 5–12 kanji sesuai kepadatan materinya; total naik dari
   225 menjadi sekitar 360–400.
2. Teka-teki menampilkan kanji dan meminta arti serta bacaan, dengan dua mode
   jawab: pilihan ganda atau tulis sendiri (hiragana/romaji).
3. Menuntaskan teka-teki sudah cukup untuk membuka bab berikutnya dan
   menghitung bab selesai.
4. Setiap kanji terpapar 2 kali dalam satu sesi (arti + bacaan); jawaban salah
   memicu pengulangan ke-3.
5. Kuis konteks tetap tersedia sebagai bonus dan menentukan bintang.

## 3. Bukan tujuan

- Tidak mengubah kurikulum 45 bab atau urutan tahap.
- Tidak menambah audio rekaman; tetap memakai Web Speech API.
- Tidak menambah backend, akun, atau sinkronisasi.
- Tidak membangun framework atau proses build; aplikasi tetap statis dan bisa
  dibuka lewat `file://`.
- Tidak mengubah kuis konteks menjadi wajib.
- Tidak menjanjikan setiap entri baru punya contoh kalimat.

## 4. Keputusan desain

| Topik | Keputusan |
| --- | --- |
| Jumlah kanji | 5–12 per bab, divalidasi otomatis |
| Arah soal teka-teki | Kanji ditampilkan; jawab arti atau bacaan |
| Mode jawab | Pilihan ganda atau tulis; pilihan diingat |
| Pengulangan | 2 soal per kanji + 1 soal susulan per kanji yang dijawab salah |
| Syarat lulus | ≥80% jawaban benar |
| Syarat buka bab | Bab sebelumnya `riddlePassed` |
| Bab selesai | `riddlePassed` |
| Bintang | 1 = teka-teki lulus; 2 = teka-teki + konteks lulus; 3 = keduanya 100% |
| Kuis konteks | Bonus, tetap dapat dikerjakan kapan saja |
| Struktur file | Data dan logika murni dipisah; UI tetap di `belajar.html` |
| Konten baru | Sumber utama 12 kosakata blueprint per bab; PDF N4 sebagai pelengkap terverifikasi |

## 5. Arsitektur file

```
belajar.html                 markup, CSS, perekat UI
js/data.js                   window.KURIKULUM = { chapters, radicalClues }
js/quiz-core.js              fungsi murni + ekspor ganda (window & CommonJS)
tests/quiz-core.test.mjs     tes Node (node:test)
tools/validate-data.mjs      validator data 45 bab
```

- `js/data.js` dan `js/quiz-core.js` dimuat dengan `<script src>` biasa, bukan
  ES module, agar `file://` tetap bekerja.
- `js/quiz-core.js` mengakhiri dengan pola ekspor ganda:
  `if (typeof module !== 'undefined') module.exports = API;`
  sehingga tes Node dapat mengimpor fungsi yang sama dengan yang dipakai UI.
- `belajar.html` tidak lagi mendefinisikan `CHAPTERS_DATA` maupun
  `JP_RADICAL_CLUES`; keduanya pindah ke `js/data.js`.
- Semua CSS tetap inline di `belajar.html`.

## 6. Model data

### 6.1 Entri kanji

Format array 14 kolom dipertahankan agar kompatibel dengan kode yang ada:

```
[0] kanji        [7] kalimatJp      (opsional)
[1] kun          [8] furiganaJp     (opsional)
[2] on           [9] artiKalimat    (opsional)
[3] arti         [10] petunjukRadikal Indonesia (tidak dipakai UI)
[4] kata         [11..13] dicadangkan
[5] bacaKata
[6] artiKata
```

Aturan:

- Wajib: `kanji`, `arti`, `kata`, `bacaKata`, `artiKata`.
- Opsional: `kun`, `on`, kalimat, furigana, terjemahan, petunjuk.
- Jika (`kalimatJp`, `furiganaJp`, `artiKalimat`) tidak lengkap, ketiganya
  dianggap kosong: kartu hafalan menyembunyikan blok contoh, dan entri
  dilewati saat membangun soal konteks.
- `bacaKata` harus hiragana (boleh mengandung `ー`, `・`, spasi, atau angka).
- `arti` boleh berisi beberapa alternatif dipisah `/` atau `,`.
- Kanji harus unik di seluruh kurikulum.

### 6.2 Progres (skema v2)

```js
{
  version: 2,
  unlockAll: false,
  lastChapter: null,
  lastTab: 'flashcard',
  settings: { riddleInput: 'choice' }, // 'choice' | 'type'
  chapters: {
    1: {
      riddlePassed: false,
      contextPassed: false,
      bestRiddlePct: 0,
      bestContextPct: 0
    }
  }
}
```

Migrasi dari skema lama:

- `bestRiddle` (0–5) → `bestRiddlePct = round(bestRiddle / 5 * 100)`.
- `bestContext` (0–5) → `bestContextPct = round(bestContext / 5 * 100)`.
- `riddlePassed` dan `contextPassed` dipertahankan.
- `version` lama tanpa nilai dianggap v1 dan dimigrasikan sekali.
- Data rusak/tidak dapat diurai → mulai dari progres kosong tanpa menghapus
  data lama sampai penyimpanan berikutnya berhasil.

## 7. Aturan progres

Fungsi `getChapterStatus(chNum)` mengembalikan:

- `isUnlocked`: `chNum === 1` atau `userProgress.unlockAll` atau
  `chapters[chNum - 1].riddlePassed`.
- `isCompleted`: `riddlePassed`.
- `isBonusComplete`: `riddlePassed && contextPassed`.
- `stars`: 0 bila belum lulus teka-teki; 1 bila lulus teka-teki; 2 bila
  keduanya lulus; 3 bila `bestRiddlePct === 100 && bestContextPct === 100`.
- `learnedKanji`: `riddlePassed ? chapter.kanji.length : 0`.

Konsekuensi UI:

- Bilah progres bab = jumlah `riddlePassed` / 45.
- Progres kanji = jumlah `learnedKanji` / total kanji.
- Resume membuka bab pertama yang terbuka dan belum `riddlePassed`.
- Tombol "berikutnya" di header memakai `isUnlocked` (bukan `isCompleted`).

## 8. Mesin teka-teki

### 8.1 Pembuatan soal

Untuk setiap kanji pada bab:

- Satu soal **arti**: prompt menampilkan kanji; jawaban = arti.
- Satu soal **bacaan**: prompt menampilkan kanji; jawaban = bacaan.
- Kedua soal diacak bersama.
- Jika sebuah soal dijawab salah, satu soal susulan untuk kanji yang sama
  ditambahkan ke akhir antrean (jenisnya boleh sama atau berbeda). Dengan
  demikian satu kanji muncul 2 kali, atau 3 kali bila perlu penguatan.
- Total soal awal = `2 × jumlah kanji` (10–24); bertambah selama ada jawaban
  salah.
- Skor dihitung dari semua soal yang benar / total soal yang benar-benar
  dikerjakan, termasuk soal susulan.
- Lulus bila `persentase ≥ 80`.

Soal konteks tetap satu soal per kanji yang punya kalimat lengkap.

### 8.2 Pilihan ganda

- Soal arti: 4 opsi arti; 3 pengecoh diambil dari kanji lain di seluruh bank.
- Soal bacaan: 4 opsi bacaan; 3 pengecoh diambil dari `bacaKata` kanji lain.
- Opsi harus unik (tidak ada dua teks sama) dan memuat jawaban benar.
- Bila bank tidak cukup untuk 4 opsi unik, ulangi pengambilan hingga opsi unik
  terpenuhi; bila tetap mustahil, kurangi menjadi 3 opsi (tidak pernah 2).

### 8.3 Tulis sendiri

**Arti (bahasa Indonesia):**

- Normalisasi: huruf kecil, trim, hapus tanda baca akhir, rapikan spasi ganda.
- Alternatif jawaban: pecahan `arti` pada `/` dan `,`, ditambah `artiKata`.
- Cocok bila sama persis setelah normalisasi, atau jarak edit ≤1 untuk
  alternatif dengan panjang ≥5 huruf.
- Toleransi tidak berlaku untuk alternatif pendek agar tidak terlalu longgar.

**Bacaan:**

- Menerima hiragana atau romaji.
- Alternatif bacaan: `bacaKata`; kun dalam format `た(べる)` dibaca utuh
  (`たべる`); on dipisah `・` dan katakana dikonversi ke hiragana.
- Normalisasi romaji: huruf kecil, hapus spasi/tanda baca, samakan varian
  `shi/si`, `chi/ti`, `tsu/tu`, `fu/hu`, `ji/zi`, `sha/sya`, `cha/tya`,
  `ja/zya`, dan vokal panjang (`ou/oo`, `uu`, `aa`, `ii`, `ee`).
- Cocok bila input hiragana sama dengan salah satu alternatif, atau romaji
  ternormalisasi sama dengan hasil `hiraganaToRomaji` alternatif.
- Tidak membedakan huruf besar/kecil.

**Interaksi input:**

- Satu `<input type="text">` dengan label eksplisit; Enter mengirim.
- Tombol "Periksa" tersedia untuk pengguna sentuh.
- Setelah dijawab, input dinonaktifkan dan jawaban benar ditampilkan.
- Fokus berpindah ke tombol "Soal berikutnya" setelah umpan balik.
- Status umpan balik diumumkan lewat `aria-live="polite"`.

### 8.4 Anti-bocor jawaban

Sebelum dijawab:

- Furigana pada kanji target, romaji bacaan, dan tombol audio disembunyikan
  atau dinonaktifkan.
- Prompt tidak menampilkan `kata` yang mengandung bacaan.
- Setelah dijawab, furigana, audio, arti, bacaan, dan penjelasan radikal
  ditampilkan.

### 8.5 Mode dan tantangan global

- Mode jawab dipilih lewat kontrol tersegmentasi di HUD: "Pilihan ganda" dan
  "Tulis jawaban". Pilihan disimpan di `settings.riddleInput`.
- Mengganti mode berlaku untuk soal berikutnya; soal yang sedang dijawab tidak
  berubah.
- Tantangan global 50 soal selalu memakai pilihan ganda dan memakai soal
  arah-baru (kanji → arti/bacaan), bukan soal radikal lama.
- Soal radikal lama (`buildRiddleQuestion` arah komponen → kanji) dihapus dari
  alur; penjelasan radikal tetap tampil di umpan balik.

## 9. Perubahan UI

- Semua angka tetap dihitung dari data: total kanji, jumlah kanji bab, jumlah
  soal, total bab. Tidak ada lagi `225`, `5 kanji`, `kelima`, atau `4 dari 5`
  yang ditulis mati.
- Hero, header, judul progres kanji, meta resume, subjudul bab, panel hafalan,
  modal tantangan, dan footer memakai nilai dinamis.
- Panel hafalan menampilkan satu kartu per kanji (5–12) tanpa perubahan tata
  letak; grid sudah responsif.
- Tab konteks diberi penanda "Bonus" dan teks bahwa langkah ini opsional.
- Hasil teka-teki:
  - Aksi utama: "Lanjut ke Bab N+1" bila lulus dan bab berikutnya ada.
  - Aksi sekunder: "Latihan konteks (opsional)".
  - Bila gagal: "Ulangi bagian ini".
- Hasil kuis konteks tetap seperti sekarang, tetapi aksi utama kembali ke peta
  atau ke bab berikutnya tanpa mengunci apa pun.
- Lencana bintang mengikuti aturan baru.

## 10. Konten: penambahan kanji

### 10.1 Sumber

1. `gen/content_s.py`, `content_e1.py`, `content_e2.py`, `content_pi.py` —
   12 kosakata inti per bab, sudah selaras tema.
2. `KANJI N4 (JFT).pdf` — daftar kata N4; hanya dipakai setelah dipasangkan
   dengan bacaan dan artinya dan diperiksa manual. PDF ini diketahui punya
   arti tertukar dan urutan halaman yang perlu dibalik.
3. Pengetahuan umum JLPT N5–N4 untuk bacaan/arti, hanya bila yakin.

### 10.2 Aturan kurasi

- Prioritaskan kata dari kosakata blueprint bab yang bersangkutan.
- Hanya tambahkan kanji yang belum ada di bank.
- Target 5–12 kanji per bab; jangan memaksakan 12 bila materi tidak mendukung.
- Jangan mengarang contoh kalimat. Bila tidak ada kalimat yang yakin benar,
  kosongkan ketiga field kalimat.
- Jangan menebak bacaan. Bila bacaan tidak dapat dipastikan, gunakan bacaan
  kata Irodori sebagai `bacaKata` dan kosongkan `kun`/`on`.
- Setiap entri baru dicatat di daftar verifikasi batch dengan sumbernya.

### 10.3 Tahapan

| Batch | Cakupan | Perkiraan tambahan |
| --- | --- | --- |
| 1 | Bab 1–11 (Starter) | +35–55 |
| 2 | Bab 12–23 (Dasar 1) | +35–55 |
| 3 | Bab 24–35 (Dasar 2) | +35–55 |
| 4 | Bab 36–45 (Pra-menengah) | +35–55 |

Setiap batch harus lolos `tools/validate-data.mjs` dan spot-check 10 entri
sebelum batch berikutnya dimulai.

## 11. Aksesibilitas

- Target sentuh minimal 44×44 px untuk opsi, tombol mode, dan tombol periksa.
- Fokus terlihat pada input, opsi, dan tombol; urutan tab logis.
- Input memiliki `<label>` nyata (bukan placeholder saja).
- Umpan balik benar/salah diumumkan lewat `aria-live`.
- Kanji target tetap terbaca pembaca layar; bacaan tidak diumumkan sebelum
  dijawab.
- Layout tidak mengalami scroll horizontal pada 320 px.
- `prefers-reduced-motion` tetap dihormati.

## 12. Penanganan kesalahan

- localStorage tidak tersedia/penuh → progres berjalan di memori dan
  `console.warn`; aplikasi tidak berhenti.
- Data progres rusak → mulai kosong, jangan crash.
- Bank kanji tidak cukup untuk pengecoh → kurangi jumlah opsi, jangan tampilkan
  opsi duplikat.
- Input kosong saat dikirim → tidak dihitung salah; tampilkan pesan "Isi
  jawaban dahulu".
- Soal konteks untuk entri tanpa kalimat → entri dilewati.

## 13. Pengujian

### 13.1 Tes otomatis (`node --test`)

- Normalisasi dan pencocokan arti: alternatif, tanda baca, toleransi 1 edit,
  penolakan untuk kata pendek.
- Pencocokan bacaan: hiragana, romaji, varian `shi/si`, vokal panjang, on
  katakana.
- Pembuatan soal: 2 soal per kanji, jenis bergantian, opsi unik, jawaban benar
  selalu ada.
- Susulan salah: kanji salah muncul 3 kali; kanji benar 2 kali.
- Aturan lulus 80% untuk jumlah soal 10, 16, dan 24.
- Progres: buka bab dari `riddlePassed`; bintang 1/2/3; `learnedKanji`.
- Migrasi v1 → v2, termasuk `bestRiddle 5` → 100%.

### 13.2 Validator data

- 45 bab, nomor unik dan berurutan.
- Setiap bab 5–12 kanji.
- Kanji unik global; field wajib terisi.
- `bacaKata` hiragana.
- Total kanji konsisten dengan ringkasan yang ditampilkan.

### 13.3 Uji manual

- Mode pilihan ganda dan tulis pada satu bab.
- Jawaban romaji dan hiragana untuk bacaan.
- Ulangi soal salah dan cek total soal bertambah.
- Muat progres lama (v1) dan pastikan bintang/progres masuk akal.
- Buka bab berikutnya hanya dengan teka-teki.
- Keyboard saja, 320 px, dan pembaca layar ringkas.

## 14. Kriteria penerimaan

1. Bab dengan 5 kanji dan bab dengan 12 kanji sama-sama dapat diselesaikan.
2. Tidak ada angka `225`/`5` yang tersisa sebagai nilai tetap di UI.
3. Teka-teki menampilkan kanji, bukan komponen sebagai prompt utama.
4. Kedua mode jawab bekerja; romaji dan hiragana diterima.
5. Setiap kanji muncul minimal 2 kali; yang salah muncul 3 kali.
6. Lulus teka-teki membuka bab berikutnya tanpa kuis konteks.
7. Bintang mengikuti aturan baru dan progres lama tidak hilang.
8. `node --test` lulus dan `tools/validate-data.mjs` lulus untuk seluruh 45 bab.
9. Aplikasi tetap dapat dibuka langsung dari `file://`.

## 15. Risiko dan mitigasi

| Risiko | Mitigasi |
| --- | --- |
| Arti/bacaan baru salah | Kurasi manual, sumber blueprint, tandai yang belum terverifikasi, larang menebak |
| File HTML membengkak | Data dipisah ke `js/data.js`; validator menjaga konsistensi |
| Regresi progres pengguna lama | Migrasi eksplisit + tes migrasi |
| Kuis 24 soal terasa panjang | Pengulangan hanya 2× + susulan untuk yang salah; progress bar jelas |
| Toleransi arti terlalu longgar | Toleransi 1 edit hanya untuk alternatif ≥5 huruf |
| Mode tulis membocorkan jawaban | Furigana/audio/romaji disembunyikan sampai dijawab |
