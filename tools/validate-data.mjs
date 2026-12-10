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
