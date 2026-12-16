import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const data = require('../js/data.js');
const errors = [];
const hiragana = /^[ぁ-んー・\s0-9０-９]+$/;
const seen = new Map();
const { chapters, radicalClues } = data;
const STAGES = [1, 2, 3, 4, 5];

if (!Array.isArray(chapters) || chapters.length === 0) {
  errors.push('kurikulum kosong');
}
chapters?.forEach((ch, i) => {
  if (ch.ch !== i + 1) errors.push(`nomor bab harus berurutan: posisi ${i + 1} berisi bab ${ch.ch}`);
  if (!STAGES.includes(ch.stage)) errors.push(`bab ${ch.ch}: tahap tidak sah: ${ch.stage}`);
  if (!ch.title || !ch.desc) errors.push(`bab ${ch.ch}: judul atau deskripsi kosong`);
  if (!Array.isArray(ch.kanji) || ch.kanji.length < 5 || ch.kanji.length > 12) {
    errors.push(`bab ${ch.ch}: jumlah kanji ${ch.kanji ? ch.kanji.length : 0}, harus 5-12`);
  }
  for (const k of ch.kanji || []) {
    if (!k[0] || !k[3] || !k[4] || !k[5] || !k[6] || !k[10]) {
      errors.push(`bab ${ch.ch}: field wajib kosong pada ${k[0] || '(tanpa kanji)'}`);
    }
    if (!k[1] && !k[2]) errors.push(`bab ${ch.ch}: ${k[0]} tidak punya kun maupun on`);
    if (k[5] && !hiragana.test(k[5])) errors.push(`bab ${ch.ch}: bacaKata bukan hiragana: ${k[5]}`);
    if (seen.has(k[0])) errors.push(`kanji ganda: ${k[0]} di bab ${seen.get(k[0])} dan ${ch.ch}`);
    else seen.set(k[0], ch.ch);
    const sentence = [k[7], k[8], k[9]];
    if (sentence.some(Boolean) && !sentence.every(Boolean)) errors.push(`bab ${ch.ch}: kalimat ${k[0]} harus lengkap atau kosong semua`);
    const clue = radicalClues?.[k[0]];
    if (ch.stage === 5) {
      if (!clue) errors.push(`bab ${ch.ch}: petunjuk radikal ${k[0]} tidak ada`);
      else if (!Array.isArray(clue.parts) || clue.parts.length === 0 || !clue.clue) {
        errors.push(`bab ${ch.ch}: petunjuk radikal ${k[0]} tidak lengkap`);
      }
    }
  }
});
for (const stage of STAGES) {
  if (!chapters?.some((ch) => ch.stage === stage)) errors.push(`tahap ${stage} tidak punya bab`);
}
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`OK: ${chapters.length} bab, ${seen.size} kanji unik, ${Object.keys(radicalClues).length} petunjuk radikal`);
