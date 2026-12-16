# Desain: Tahap 5 — Kanji N5-N4 dari kanji-readings, 50 Bab Baru

Tanggal: 2026-12-16
Status: menunggu tinjauan spec
Aplikasi: `belajar.html` (Irodori Kanji Path, 45 bab, JLPT N5-N4)
Referensi perilaku: `C:\Projek\learn-jp-main\learn-jp-main` (dibaca, bukan disalin)

## 1. Latar belakang dan masalah

Aplikasi mengklaim cakupan JLPT N5-N4, tetapi kurikulumnya hanya memuat 360
kanji dari 45 bab Irodori. Kanji dasar N5-N4 yang lazim muncul di materi
Irodori — angka 三 四 五, 学校, 川, 赤, 六 sampai 十, 上 下 外, 女 男, 万 億 枚
— tidak pernah diajarkan. Selisihnya bukan opini: perbandingan terhadap daftar
bacaan kanji di aplikasi referensi menunjukkan 397 kanji N5-N4 yang sudah
punya kata Irodori di bank kosakata referensi tetapi belum ada di kurikulum ini.

Akibatnya:

- Pengguna menamatkan "45 bab" dan tetap belum bisa membaca teks N4 dasar.
- Klaim "N5-N4" di judul, deskripsi, dan footer tidak didukung isi.
- Kanji seperti 三 四 五 baru muncul sebagai komponen di teka-teki, bukan
  sebagai materi yang diuji.

## 2. Tujuan

1. Menambahkan 397 kanji N5-N4 yang belum tercakup sebagai **Tahap 5**, 50 bab
   (bab 46-95), 8 kanji per bab kecuali bab terakhir yang berisi 5.
2. Setiap kanji baru punya baris data lengkap: kanji, kun, on, arti Indonesia,
   kata Irodori, bacaan kata, arti kata, contoh kalimat + furigana + terjemahan
   (bila sumbernya lengkap), dan petunjuk radikal.
3. Semua kanji baru langsung ikut di semua mesin yang ada: teka-teki buta
   (arti/bacaan, pilihan ganda dan tulis), kuis konteks, tantangan global
   cakupan tahap 5, dan progres lokal.
4. Klaim N5-N4 di UI menjadi benar: total 95 bab, 757 kanji.

## 3. Bukan tujuan

- Tidak menyalin kode, komponen, atau gaya visual dari aplikasi referensi.
- Tidak menambahkan 57 kanji berkategori `adv` (杯 爺 婆 叔 蛇 噌 酢 胡椒 刺 菓
 瓜 葱 呂 椅 団 炊 携 鞄 傘 眼 鹸 浴 邪 怪 髭 喉 丈 踏 賃 鋏 糊 俳 趣 漫 釣 猿
 象 咲 壊 渇 痩 濡 褒 諦 緊 欲 恥 悔 羨 硬 綺麗 賑 魔 抵 贈) — di luar target N4
  dan mengaburkan kurikulum.
- Tidak mengubah nomor bab 1-45, urutan tahap 1-4, atau isi baris kanji lama.
- Tidak menambah backend, akun, audio rekaman, atau proses build. Aplikasi tetap
  statis dan tetap jalan lewat `file://`.
- Tidak menyentuh logika penilaian di `js/quiz-core.js`; aturan jawaban yang
  sudah ditetapkan tidak berubah.
- Tidak menyisipkan kanji baru ke bab lama.

## 4. Keputusan desain

| Topik | Keputusan |
| --- | --- |
| Cakupan | 397 kanji N5-N4, tanpa kanji `adv` |
| Struktur | Tahap 5, bab 46-95, 8 kanji/bab (bab 95 berisi 5) |
| Nomor bab | Ditambahkan di belakang; bab 1-45 tidak berubah |
| Sumber bacaan | `kanji-readings.js` (KANJIDIC2, CC BY-SA 4.0) |
| Sumber kata & kalimat | `bigvocab.js`, `extra-vocab.js`, `irodori-a1-vocab.js` |
| Arti kanji & petunjuk radikal | Ditulis baru dalam bahasa Indonesia |
| Kanji tanpa kata di sumber | 5 kanji (建 幼 稚 飽 緒) — katanya ditulis sendiri |
| Furigana | Dibangkitkan dari kamus kata→bacaan; bagian tak dikenal dibiarkan polos |
| Validator | Batas bab tidak lagi dikunci 45; diturunkan dari data + cek 1-5 tahap |
| Urutan pengerjaan | 10 batch × 5 bab; tiap batch lolos tes + validator sebelum lanjut |
| Progres lama | Tidak berubah; penyebut global naik dari 45 ke 95 bab |

## 5. Sumber data dan atribusi

| Asal | Dipakai untuk | Catatan |
| --- | --- | --- |
| `kanji-readings.js` | `[1] kun`, `[2] on`, daftar 397 kanji | Header berkas menyebut KANJIDIC2 / EDRDG, CC BY-SA 4.0. Atribusi ditulis di `README.md` dan komentar `js/data.js`. |
| `bigvocab.js` (1000 kata), `extra-vocab.js` (238), `irodori-a1-vocab.js` | `[4]` kata, `[5]` bacaan, `[6]` arti kata, `[7]` kalimat, `[9]` arti kalimat | Hanya entri yang punya kelima field dipakai. 1.316 entri memenuhi syarat. |
| `kanji-levels.js` | Memilih kanji N5/N4 dan membuang `adv` | Klasifikasinya hasil kurasi aplikasi referensi, bukan daftar resmi JLPT; dipakai hanya sebagai saringan kasar. |
| Penulisan sendiri | `[3]` arti kanji, `[10]` petunjuk radikal, 5 kata yang tidak ada di sumber | Ditulis untuk aplikasi ini. |

Aturan pemilihan kata per kanji:

1. Kata harus memuat kanji tersebut.
2. Panjang kata ≤ 4 karakter (dihitung per karakter, bukan byte).
3. Diutamakan kata yang belum dipakai 45 bab lama (189 kandidat bentrok).
4. Bila ada beberapa kandidat, ambil yang paling pendek.
5. Bila tidak ada kandidat, kata ditulis sendiri dan ditandai di commit message.

## 6. Model data

### 6.1 Baris kanji (11 kolom, format yang sudah ada)

```
[0] kanji           [6] artiKata
[1] kun             [7] kalimatJp
[2] on              [8] furiganaJp
[3] arti            [9] artiKalimat
[4] kata            [10] petunjukRadikal
[5] bacaKata
```

Isi tiap kolom untuk 397 kanji baru:

| Kolom | Aturan | Contoh |
| --- | --- | --- |
| `[0]` | Satu karakter kanji, unik di seluruh kurikulum | `三` |
| `[1]` | Dari `kunyomi`, `-` di depan dibuang, `a.b` → `a(b)`, digabung `・`; kosong bila tidak ada | `み(つ)` |
| `[2]` | Dari `onyomi`, digabung `・`; kosong bila tidak ada | `サン` |
| `[3]` | Arti Indonesia, gaya yang sudah dipakai; alternatif dipisah `/` | `Tiga` |
| `[4]` | Kata Irodori, 2-6 karakter | `三つ` |
| `[5]` | Bacaan kata, **hiragana** (katakana dikonversi, `ー` dan `・` boleh) | `みっつ` |
| `[6]` | Arti kata dari sumber | `Tiga buah` |
| `[7]` | Kalimat contoh dari sumber | `りんごを三つください。` |
| `[8]` | `<ruby>kata<rt>bacaan</rt></ruby>` dibangkitkan dari kamus | `<ruby>三<rt>みっ</rt></ruby>つ` |
| `[9]` | Terjemahan kalimat dari sumber | `Tolong tiga apel.` |
| `[10]` | Petunjuk radikal Indonesia, satu kalimat | `Tiga garis horizontal bertumpuk, garis bawah paling panjang.` |

Aturan turunan:

- `[1]` atau `[2]` boleh kosong; salah satu wajib terisi. Kanji yang tidak punya
  kun maupun on ditolak validator.
- Jika salah satu dari `[7] [8] [9]` tidak tersedia, ketiganya diisi `""`.
  Kartu hafalan lalu menyembunyikan blok contoh, dan entri dilewati saat
  membangun soal konteks. Perilaku ini sudah ada dan tidak diubah.
- `[5]` wajib hiragana. Kata berkatakana seperti `バス停` tetap sah di `[4]`,
  karena `[5]` disimpan sebagai `ばすてい`.
- `[10]` wajib terisi untuk semua kanji baru. Petunjuk tidak boleh menyebut
  bacaan yang sama dengan jawaban soal bacaan.

### 6.2 Petunjuk radikal

`radicalClues` di `js/data.js` mendapat 397 entri baru dengan bentuk:

```js
"[kanji]": {
  parts: ["[komponen] ([nama])", "..."],   // 2-3 bagian
  clue: "[kalimat Indonesia berpola sama dengan 360 entri lama]"
}
```

Bentuk `clue` mengikuti pola entri yang sudah ada, termasuk penyisipan romaji
dalam tanda kurung agar sakelar Romaji ON/OFF tetap bekerja.

### 6.3 Entri bab

```js
{
  ch: 46, stage: 5,
  title: "Angka & Sekolah",
  desc: "Angka dasar, 学校, dan kosakata kelas.",
  kanji: [ /* 8 baris 11 kolom */ ]
}
```

### 6.4 Progres

Skema v2 tidak berubah. Kunci progres tetap nomor bab (`chapters["46"]`).
Bab 46 baru terbuka setelah bab 45 lulus — rantai unlock memanjang, tanpa
perubahan kode.

## 7. Pembagian 50 bab

49 bab berisi 8 kanji, bab 95 berisi 5. Urutan mengikuti urutan tematik
`kanji-readings.js` sehingga tiap bab jatuh pada satu tema.

| Bab | Judul | Kanji |
| --- | --- | --- |
| 46 | Angka & Sekolah | 三 四 五 供 学 校 中 空 |
| 47 | Warna & Kata Ganti | 川 赤 青 白 黒 様 失 僕 |
| 48 | Keluarga | 彼 女 両 親 祖 夫 妻 息 |
| 49 | Orang & Sebutan | 娘 先 徒 男 身 同 後 昨 |
| 50 | Cuaca & Waktu | 晩 去 秒 冬 雲 晴 曇 温 |
| 51 | Musim & Angka Lanjut | 季 六 七 八 九 十 湯 紅 |
| 52 | Bahan Makanan | 乳 酒 鶏 卵 玉 砂 糖 醤 |
| 53 | Masakan Jepang | 油 寿 司 丼 単 唐 揚 鳥 |
| 54 | Makanan Sehari-hari | 枝 豆 箱 腐 納 汁 握 部 |
| 55 | Rumah | 屋 居 玄 関 庭 鍵 机 布 |
| 56 | Perabot & Peralatan | 枕 棚 冷 蔵 庫 濯 器 除 |
| 57 | Barang Pribadi | 帯 財 切 雑 誌 辞 石 歯 |
| 58 | Alat Elektronik | 段 卓 充 自 販 池 懐 灯 |
| 59 | Pakaian & Perlengkapan | 用 箸 置 服 洋 帽 靴 下 |
| 60 | Aksesori & Wajah | 袋 指 輪 腕 衣 顔 耳 鼻 |
| 61 | Tubuh | 舌 首 肩 胸 背 足 膝 骨 |
| 62 | Kesehatan | 声 血 医 者 看 護 師 我 |
| 63 | Desa & Kota | 康 射 村 都 市 外 港 停 |
| 64 | Fasilitas Umum | 便 局 喫 画 通 橋 差 点 |
| 65 | Jalan & Arah | 信 号 上 隣 西 向 建 更 |
| 66 | Bangunan | 堂 倉 横 奥 京 協 番 商 |
| 67 | Kota & Transportasi | 街 廊 客 幹 線 飛 船 符 |
| 68 | Perjalanan | 期 券 乗 航 観 光 荷 速 |
| 69 | Kereta & Stasiun | 路 員 発 快 各 改 札 留 |
| 70 | Sekolah | 授 業 宿 題 質 問 答 練 |
| 71 | Belajar | 復 科 鉛 筆 消 板 数 英 |
| 72 | Bahasa & Pendaftaran | 法 意 幼 稚 申 込 房 具 |
| 73 | Dunia Kerja | 課 僚 残 接 研 修 警 察 |
| 74 | Profesi | 官 防 士 優 農 職 工 張 |
| 75 | Kegiatan & Pertandingan | 籍 球 真 絵 合 勝 負 応 |
| 76 | Kehidupan & Olahraga | 産 恋 愛 踊 散 柔 湖 太 |
| 77 | Alam & Hewan | 陽 星 然 島 岸 犬 猫 馬 |
| 78 | Alam & Tanaman | 羊 虫 草 桜 葉 富 泉 持 |
| 79 | Kata Kerja I | 死 吸 貰 思 走 取 撮 降 |
| 80 | Kata Kerja II | 渡 泊 治 磨 鳴 泣 探 落 |
| 81 | Kata Kerja III | 閉 続 頼 包 並 役 似 弾 |
| 82 | Kata Kerja IV | 曲 忘 捨 倒 片 掛 変 増 |
| 83 | Kata Kerja V | 迎 投 感 割 折 飽 準 紹 |
| 84 | Kata Kerja VI | 介 案 内 絡 束 配 慮 卒 |
| 85 | Hasil & Usaha | 成 功 敗 表 現 謝 努 力 |
| 86 | Adjektiva I | 善 管 苦 越 低 良 悪 暖 |
| 87 | Adjektiva II | 涼 重 早 暗 狭 酸 嬉 悲 |
| 88 | Adjektiva III | 寂 難 易 弱 厚 薄 細 深 |
| 89 | Adjektiva IV | 浅 珍 正 暇 嫌 得 全 険 |
| 90 | Adjektiva V | 幸 簡 複 丁 寧 由 必 要 |
| 91 | Adjektiva VI | 素 敵 鮮 特 平 確 駄 派 |
| 92 | Adverbia | 効 是 非 再 普 最 突 例 |
| 93 | Bilangan & Kata Bantu | 緒 度 誰 歳 万 億 枚 冊 |
| 94 | Ukuran & Keperluan | 回 才 方 秘 密 的 価 替 |
| 95 | Warna | 額 領 黄 緑 紫 |

### 7.1 Tahap 5 di UI

```js
STAGES_META[5] = {
  id: 5,
  name: "Tahap 5: Inti N5-N4",
  subtitle: "Kanji dasar N5-N4 yang belum tercakup jalur Irodori (Bab 46-95)"
};
STAGE_SHORT[5] = "Inti N5-N4";
```

Labelnya menyebut asalnya dengan jujur: lanjutan pengayaan kanji dasar, bukan
kelanjutan cerita buku Irodori.

## 8. Perubahan kode

### 8.1 `js/data.js`

- 50 entri bab baru (`ch` 46-95, `stage` 5).
- 397 baris kanji 11 kolom.
- 397 entri `radicalClues`.
- Komentar kepala berkas: sumber bacaan, sumber kata, atribusi KANJIDIC2.

### 8.2 `tools/validate-data.mjs`

| Sekarang | Menjadi |
| --- | --- |
| `chapters.length !== 45` | `chapters.length < 1`; jumlah bab dicetak, tidak dikunci |
| `ch.ch < 1 \|\| ch.ch > 45` | Nomor bab harus berurutan `1..N` tanpa lompat |
| Kanji per bab 5-12 | Tetap 5-12 |
| Tidak ada cek tahap | `stage` harus bilangan bulat 1-5 dan setiap tahap terisi |
| Tidak ada cek clue | Setiap kanji Tahap 5 ada di `radicalClues`, dan tiap entri punya `parts` ≥ 1 dan `clue` tidak kosong; bab 1-45 memakai petunjuk cadangan UI |
| Tidak ada cek kun/on | Minimal salah satu dari `[1]`/`[2]` terisi |
| Cek duplikat kanji | Tetap |

Validator tetap keluar dengan kode 1 bila ada satu pelanggaran, dan mencetak
ringkasan `OK: N bab, M kanji unik`.

### 8.3 `belajar.html`

| Lokasi | Perubahan |
| --- | --- |
| `:7-8` meta description & `<title>` | Jumlah bab dihapus dari teks statis, diganti kalimat tanpa angka |
| `:1202` `0% (0/45 bab)` | Teks awal diganti placeholder tanpa angka; sudah ditimpa `:1773` saat init |
| `:1214-1218` tombol filter tahap | Diisi dari `STAGES_META` saat init; label rentang dihitung dari data, bukan string mati |
| `:1297` `BAB 1 DARI 45` | Teks awal diganti placeholder; sudah ditimpa `:2176` saat bab dibuka |
| `:1499-1504` opsi cakupan tantangan | Opsi tahap dibangkitkan dari `STAGES_META`, termasuk tahap 5 |
| `:1559` `STAGES_META` | Tambah tahap 5 |
| `:1560-1579` subjudul tahap 1-4 | Rentang `(Bab 1-11)` diganti hasil hitung dari data |
| `:1627` `STAGE_SHORT` | Tambah tahap 5 |
| `:1873` komentar peta alur | Angka 45 dihapus dari komentar |
| `:2156` `if (target < 1 \|\| target > 45)` | Ganti `> CHAPTERS_DATA.length` |
| `:2495-2510` `startGlobalChallenge` | Rantai `scope === 'stageN'` diganti satu aturan: `scope.startsWith('stage')` → filter `it.stage === Number(scope.slice(5))` |

Yang **tidak** berubah: `js/quiz-core.js`, aturan jawaban, CSS, alur layar.

### 8.4 `README.md`

- Jumlah bab/kanji diperbarui.
- Bagian sumber data + atribusi KANJIDIC2 (CC BY-SA 4.0) dan bank kosakata.
- Catatan 5 kanji yang katanya ditulis sendiri.

README masuk `.gitignore`, jadi perubahan ini tidak ikut commit.

## 9. Tes

| Berkas | Isi |
| --- | --- |
| `tests/curriculum-integrity.test.mjs` | Sapuan seluruh kurikulum: nomor bab berurutan, kanji unik, tiap kanji punya clue, tiap bab punya 5-12 kanji, setiap kanji × 2 aspek menghasilkan tepat satu jawaban benar. Otomatis naik dari 720 ke ±1.514 soal. |
| `tests/curriculum-integrity.test.mjs` | Cek baru: tidak ada kanji dengan `[1]` dan `[2]` sama-sama kosong; tidak ada `bacaKata` non-hiragana; semua kanji `adv` tidak masuk kurikulum. |
| `tests/quiz-core.test.mjs` | Tidak berubah. |

Perintah verifikasi per batch:

```
node --test tests/
node tools/validate-data.mjs
```

## 10. Pengerjaan bertahap

10 batch × 5 bab (40 kanji). Tiap batch:

1. Tulis 5 entri bab + 40 baris kanji + 40 clue radikal.
2. `node tools/validate-data.mjs` → harus `OK`.
3. `node --test tests/` → harus hijau.
4. Commit terpisah dengan pesan yang menyebut nomor bab.

Setelah batch 10: perbarui `README.md`, jalankan sapuan soal penuh (±1.514
soal), dan smoke test browser: peta 95 bab, filter tahap 5, bab 46, tantangan
cakupan tahap 5, teka-teki bab 95 (5 kanji).

## 11. Konsekuensi dan risiko

| Hal | Dampak | Penanganan |
| --- | --- | --- |
| Penyebut progres naik 45 → 95 | Orang yang tadinya "20/45 bab" menjadi "20/95 bab" | Diterima; menyembunyikan penyebut berarti memalsukan progres. Dicatat di commit dan README. |
| Rantai unlock memanjang | Bab 46 terkunci sampai bab 45 lulus | Wajar untuk tahap baru; tombol buka-semua tetap ada |
| Petunjuk radikal 397 entri | Beban penulisan terbesar; kualitas bisa tidak rata | Ditulis per batch, dicek validator, dan ditinjau manusia per batch |
| Furigana otomatis | Bisa salah bila kata muncul dengan bacaan berbeda di kalimat | Bagian tak dikenal dibiarkan polos; salah baca lebih buruk daripada tanpa ruby. Setiap batch diperiksa mata pada 40 baris baru |
| Klasifikasi N5/N4 dari aplikasi referensi | Bukan daftar resmi JLPT (JLPT tidak menerbitkan sejak 2010) | Hanya dipakai sebagai saringan; 57 kanji `adv` dibuang. Dicatat di README |
| 189 kata bentrok dengan 45 bab lama | Soal bacaan bisa mengulang kata | Diutamakan kata lain; bentrok yang tersisa diterima karena kanji berbeda |
| 136 entri bab 1-45 tanpa `radicalClues` | Teka-teki lama memakai petunjuk cadangan dari kata Irodori | Tidak termasuk lingkup penambahan; validator menuntut clue hanya untuk Tahap 5 |

## 12. Kriteria selesai

- [ ] `js/data.js` memuat 95 bab, 757 kanji unik, 621 entri `radicalClues` (397 baru + 224 lama).
- [ ] `node tools/validate-data.mjs` keluar `OK: 95 bab, 757 kanji unik`.
- [ ] `node --test tests/` hijau, termasuk sapuan ±1.514 soal tanpa soal ambigu.
- [ ] Filter tahap di peta menampilkan 5 tombol dengan rentang bab yang benar.
- [ ] Bab 46 bisa dibuka, kartu hafalan, teka-teki dua mode, dan kuis konteks
      berjalan tanpa error konsol.
- [ ] Tantangan global cakupan "Tahap 5" menghasilkan soal dari bab 46-95.
- [ ] Tidak ada teks UI yang menyebut 45 bab atau 360 kanji secara statis.
- [ ] Progres `localStorage` lama tetap terbaca (tak ada reset paksa).
