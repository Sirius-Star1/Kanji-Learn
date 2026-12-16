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
  // Awalan "di" tidak pernah ditambahkan sendiri: hanya bentuk yang ada di data yang sah.
  assert.equal(core.isMeaningCorrect('di depan', multi), false);
});

test('arti toleran satu huruf hilang, bukan huruf salah', () => {
  assert.equal(core.isMeaningCorrect('maka', item), true);
  assert.equal(core.isMeaningCorrect('makam', item), false);
  const pendek = { data: ['日', 'ひ', 'ニチ', 'Hari', '日曜日', 'にちようび', 'Hari Minggu', '', '', '', ''] };
  assert.equal(core.isMeaningCorrect('har', pendek), true);
  assert.equal(core.isMeaningCorrect('haru', pendek), false);
  assert.equal(core.isMeaningCorrect('hr', pendek), false);
});

test('bacaan menerima hiragana, katakana, dan romaji', () => {
  assert.equal(core.isReadingCorrect('たべる', item), true);
  assert.equal(core.isReadingCorrect('タベル', item), true);
  assert.equal(core.isReadingCorrect('taberu', item), true);
});

test('bacaan kana harus eksak, tanpa toleransi salah ketik', () => {
  assert.equal(core.isReadingCorrect('たへる', item), false);
  assert.equal(core.isReadingCorrect('タヘル', item), false);
});

test('bacaan romaji toleran satu huruf hilang, termasuk kata pendek', () => {
  assert.equal(core.isReadingCorrect('taber', item), true);
  assert.equal(core.isReadingCorrect('taberux', item), false);
  assert.equal(core.isReadingCorrect('tabe', item), false);
  assert.equal(core.isReadingCorrect('tabori', item), false);
  const eki = { data: ['駅', 'えき', 'エキ', 'Stasiun', '駅', 'えき', 'Stasiun', '', '', '', ''] };
  assert.equal(core.isReadingCorrect('ek', eki), true);
  assert.equal(core.isReadingCorrect('e', eki), false);
});

test('bacaan menerima varian romaji wajar', () => {
  const sho = { data: ['食', 'た(べる)', 'ショク', 'Makan', '食事', 'しょくじ', 'Makan', '', '', '', ''] };
  for (const v of ['shokuji', 'syokuji', 'sokuji', 'shokuzi']) {
    assert.equal(core.isReadingCorrect(v, sho), true, v);
  }
});

test('bacaan hanya menerima bacaan kata yang ditanyakan', () => {
  const hito = { data: ['人', 'ひと', 'ジン・ニン', 'Orang', '日本人', 'にほんじん', 'Orang Jepang', '', '', '', ''] };
  assert.equal(core.isReadingCorrect('にほんじん', hito), true);
  assert.equal(core.isReadingCorrect('nihonjin', hito), true);
  assert.equal(core.isReadingCorrect('ひと', hito), false);
  assert.equal(core.isReadingCorrect('じん', hito), false);
});

test('kanji tunggal tetap menerima kun dan on yang sah', () => {
  const ima = { data: ['今', 'いま', 'コン・キン', 'Sekarang', '今', 'いま', 'Sekarang', '', '', '', ''] };
  assert.equal(core.isReadingCorrect('いま', ima), true);
  assert.equal(core.isReadingCorrect('こん', ima), true);
  assert.equal(core.isReadingCorrect('きん', ima), true);
  assert.equal(core.isReadingCorrect('ima', ima), true);
});

test('input kosong bukan jawaban benar', () => {
  assert.equal(core.isMeaningCorrect('   ', item), false);
  assert.equal(core.isReadingCorrect('', item), false);
});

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
  const qs = core.buildChapterQuestionSet(bank.slice(0, 1), bank, () => 0.5);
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

test('mengacak antrean tidak menggeser soal yang sudah dijawab', () => {
  const qs = core.buildChapterQuestionSet(bank, bank, () => 0.5);
  const session = core.createQuizSession({ questions: qs });
  const first = session.current();
  session.answer({ choiceIndex: first.answerIdx, mode: 'choice' });
  const answeredItem = first.item;
  session.shuffleRemaining(() => 0.1);
  assert.equal(session.current().item, answeredItem);
  assert.equal(session.progress().index, 0);
  session.next();
  assert.equal(session.progress().index, 1);
  assert.equal(session.progress().commented, undefined);
});

test('arti tidak menerima tambahan awalan di secara otomatis', () => {
  const shoku = { data: ['食', 'た(べる)', 'ショク', 'Makan', '食べる', 'たべる', 'Makan', '', '', '', ''] };
  assert.equal(core.isMeaningCorrect('makan', shoku), true);
  assert.equal(core.isMeaningCorrect('dimakan', shoku), false);
  assert.equal(core.isMeaningCorrect('memakan', shoku), false);
  const hon = { data: ['本', 'ほん', 'ホン', 'Buku / Asal', '本', 'ほん', 'Buku', '', '', '', ''] };
  assert.equal(core.isMeaningCorrect('buku', hon), true);
  assert.equal(core.isMeaningCorrect('asal', hon), true);
  assert.equal(core.isMeaningCorrect('dibuku', hon), false);
});

test('opsi arti tidak pernah berisi jawaban lain yang juga benar', () => {
  const tahun = itemOf('年', 'Tahun', 'とし');
  const tahu = itemOf('知', 'Tahu / Mengerti', 'しる');
  const bankTahun = [tahun, tahu, itemOf('山', 'Gunung', 'やま'), itemOf('川', 'Sungai', 'かわ'), itemOf('海', 'Laut', 'うみ')];
  for (let i = 0; i < 12; i++) {
    const q = core.buildQuestion(tahun, 'meaning', bankTahun, Math.random);
    const hits = q.options.filter(option => core.isMeaningCorrect(option, tahun));
    assert.equal(hits.length, 1, JSON.stringify(q.options));
  }
});

test('opsi bacaan memakai bacaan kata dan menolak kun kanji majemuk', () => {
  const hi = { data: ['日', 'ひ・か', 'ニチ・ジツ', 'Hari / Matahari', '日曜日', 'にちようび', 'Hari Minggu', '', '', '', ''] };
  assert.equal(core.isReadingCorrect('にちようび', hi), true);
  assert.equal(core.isReadingCorrect('ひ', hi), false);
  assert.equal(core.isReadingCorrect('にち', hi), false);
  assert.equal(core.isBareKanjiWord(hi), false);
});
