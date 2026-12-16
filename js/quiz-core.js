(function () {
  'use strict';

  function normalizeText(value) {
    return String(value == null ? '' : value)
      .normalize('NFKC')
      .toLowerCase()
      .trim()
      .replace(/[。．.!！?？,，、;；:：'"“”‘’]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function unique(list) {
    return [...new Set(list.filter(Boolean))];
  }

  /**
   * Arti kanji yang sah sebagai jawaban. Hanya dari kolom arti kanji (data[3]);
   * arti kata Irodori (data[6]) milik kata, bukan milik kanji, sehingga tidak
   * ikut diterima di soal arti kanji. Mode tulis dan pilihan ganda memakai
   * daftar yang sama supaya penilaiannya konsisten.
   */
  function meaningAlternatives(item) {
    const text = String((item && item.data && item.data[3]) || '');
    const out = [];
    for (const part of text.split(/[\/／,、]/)) {
      const value = part.trim();
      if (value) out.push(value);
    }
    return unique(out);
  }

  /** Arti yang ditampilkan pada tombol/soal: segmen pertama sebelum garis miring. */
  function primaryMeaning(item) {
    const parts = String((item && item.data && item.data[3]) || '')
      .split(/[\/／,、]/)
      .map(part => part.trim())
      .filter(Boolean);
    return parts[0] || '';
  }

  function isOneCharMissing(value, target) {
    if (target.length !== value.length + 1) return false;
    let i = 0;
    let j = 0;
    let skipped = false;
    while (i < value.length && j < target.length) {
      if (value[i] === target[j]) {
        i++;
        j++;
      } else {
        if (skipped) return false;
        skipped = true;
        j++;
      }
    }
    return i === value.length;
  }

  function isMeaningCorrect(input, item) {
    const value = normalizeText(input);
    if (!value) return false;
    for (const alt of meaningAlternatives(item)) {
      const target = normalizeText(alt);
      if (!target) continue;
      if (value === target) return true;
      if (isOneCharMissing(value, target)) return true;
    }
    return false;
  }

  function katakanaToHiragana(text) {
    return String(text || '').replace(/[\u30a1-\u30f6]/g, ch =>
      String.fromCharCode(ch.charCodeAt(0) - 0x60)
    );
  }

  function hiraganaToRomaji(src) {
    const map = {
      'きゃ': 'kya', 'きゅ': 'kyu', 'きょ': 'kyo', 'しゃ': 'sha', 'しゅ': 'shu', 'しょ': 'sho',
      'ちゃ': 'cha', 'ちゅ': 'chu', 'ちょ': 'cho', 'にゃ': 'nya', 'にゅ': 'nyu', 'にょ': 'nyo',
      'ひゃ': 'hya', 'ひゅ': 'hyu', 'ひょ': 'hyo', 'みゃ': 'mya', 'みゅ': 'myu', 'みょ': 'myo',
      'りゃ': 'rya', 'りゅ': 'ryu', 'りょ': 'ryo', 'ぎゃ': 'gya', 'ぎゅ': 'gyu', 'ぎょ': 'gyo',
      'じゃ': 'ja', 'じゅ': 'ju', 'じょ': 'jo', 'びゃ': 'bya', 'びゅ': 'byu', 'びょ': 'byo',
      'ぴゃ': 'pya', 'ぴゅ': 'pyu', 'ぴょ': 'pyo',
      'あ': 'a', 'い': 'i', 'う': 'u', 'え': 'e', 'お': 'o',
      'か': 'ka', 'き': 'ki', 'く': 'ku', 'け': 'ke', 'こ': 'ko',
      'さ': 'sa', 'し': 'shi', 'す': 'su', 'せ': 'se', 'そ': 'so',
      'た': 'ta', 'ち': 'chi', 'つ': 'tsu', 'て': 'te', 'と': 'to',
      'な': 'na', 'に': 'ni', 'ぬ': 'nu', 'ね': 'ne', 'の': 'no',
      'は': 'ha', 'ひ': 'hi', 'ふ': 'fu', 'へ': 'he', 'ほ': 'ho',
      'ま': 'ma', 'み': 'mi', 'む': 'mu', 'め': 'me', 'も': 'mo',
      'や': 'ya', 'ゆ': 'yu', 'よ': 'yo',
      'ら': 'ra', 'り': 'ri', 'る': 'ru', 'れ': 're', 'ろ': 'ro',
      'わ': 'wa', 'を': 'o', 'ん': 'n',
      'が': 'ga', 'ぎ': 'gi', 'ぐ': 'gu', 'げ': 'ge', 'ご': 'go',
      'ざ': 'za', 'じ': 'ji', 'ず': 'zu', 'ぜ': 'ze', 'ぞ': 'zo',
      'だ': 'da', 'ぢ': 'ji', 'づ': 'zu', 'で': 'de', 'ど': 'do',
      'ば': 'ba', 'び': 'bi', 'ぶ': 'bu', 'べ': 'be', 'ぼ': 'bo',
      'ぱ': 'pa', 'ぴ': 'pi', 'ぷ': 'pu', 'ぺ': 'pe', 'ぽ': 'po',
      'ー': '-'
    };
    let out = '';
    let i = 0;
    while (i < src.length) {
      if (src[i] === 'っ' && i + 1 < src.length) {
        const nextTwo = src.slice(i + 1, i + 3);
        const nextOne = src[i + 1];
        const rom = map[nextTwo] || map[nextOne] || '';
        if (rom) out += rom[0];
        i++;
        continue;
      }
      const pair = src.slice(i, i + 2);
      if (map[pair]) {
        out += map[pair];
        i += 2;
        continue;
      }
      const single = src[i];
      if (map[single]) out += map[single];
      else if (!/[０-９0-9]/.test(single)) out += single;
      i++;
    }
    return out;
  }

  function normalizeRomaji(value) {
    let s = String(value || '')
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[^a-z]/g, '');
    s = s
      .replace(/sy/g, 'sh')
      .replace(/ty/g, 'ch')
      .replace(/zy/g, 'j')
      .replace(/si/g, 'shi')
      .replace(/ti/g, 'chi')
      .replace(/tu/g, 'tsu')
      .replace(/hu/g, 'fu')
      .replace(/zi/g, 'ji')
      .replace(/ou/g, 'o')
      .replace(/oo/g, 'o')
      .replace(/uu/g, 'u')
      .replace(/aa/g, 'a')
      .replace(/ii/g, 'i')
      .replace(/ee/g, 'e');
    return s;
  }

  /** Kata Irodori yang dipakai sebagai soal berupa kanji tunggal itu sendiri. */
  function isBareKanjiWord(item) {
    if (!item || !item.data) return false;
    const word = String(item.data[4] || '').trim();
    const kanji = String(item.data[0] || '').trim();
    return Boolean(word) && word === kanji;
  }

  function readingAlternatives(item) {
    if (!item || !item.data) return [];
    const sources = [item.data[5]];
    // Hanya kata berupa kanji tunggal yang bacaan kanjinya sah sebagai jawaban;
    // untuk kata majemuk (日曜日, 誕生日) jawabannya tetap bacaan kata tersebut.
    if (isBareKanjiWord(item)) sources.push(item.data[1], item.data[2]);
    const out = [];
    for (const raw of sources) {
      const text = String(raw || '');
      for (const part of text.split('・')) {
        const cleaned = katakanaToHiragana(part)
          .replace(/[〜～]/g, '')
          .replace(/[()（）]/g, '')
          .trim();
        if (cleaned) out.push(cleaned);
      }
    }
    return unique(out);
  }

  function isReadingCorrect(input, item) {
    const raw = String(input == null ? '' : input).normalize('NFKC').trim();
    if (!raw) return false;

    // Kana (hiragana/katakana) harus eksak; katakana dinormalkan ke hiragana.
    if (!/[a-z]/i.test(raw)) {
      const compactKana = katakanaToHiragana(raw).toLowerCase().replace(/[\s・\-]/g, '');
      if (!compactKana) return false;
      return readingAlternatives(item).some(alt => alt.replace(/[\s・]/g, '') === compactKana);
    }

    // Romaji/Latin boleh toleran satu huruf, termasuk kata pendek.
    const typed = normalizeRomaji(raw);
    if (!typed) return false;
    return readingAlternatives(item).some(alt => {
      const expected = normalizeRomaji(hiraganaToRomaji(alt));
      if (!expected) return false;
      if (typed === expected) return true;
      return isOneCharMissing(typed, expected);
    });
  }

  function shuffle(arr, rng = Math.random) {
    const out = [...arr];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  function moraLength(value) {
    return [...String(value || '').replace(/[\s']/g, '')].length;
  }

  /**
   * Pengecoh arti. Setiap kandidat diuji langsung dengan penilai jawaban, jadi
   * opsi yang bisa diterima (termasuk karena toleransi satu huruf) tidak pernah
   * muncul sebagai pengecoh.
   */
  function meaningDistractors(item, allItems, rng, count) {
    const used = new Set([primaryMeaning(item)]);
    const pool = [];
    for (const other of shuffle((allItems || []).filter(x => x !== item), rng)) {
      const label = primaryMeaning(other);
      if (!label || used.has(label)) continue;
      if (isMeaningCorrect(label, item)) continue;
      used.add(label);
      pool.push(label);
      if (pool.length >= count) break;
    }
    return pool;
  }

  /** Pengecoh bacaan: diutamakan yang jumlah moranya mirip agar panjang kata tidak jadi petunjuk. */
  function readingDistractors(item, allItems, rng, count) {
    const answer = String((item.data && item.data[5]) || '').trim();
    const answerMora = moraLength(answer);
    const seen = new Set([answer.replace(/[\s・]/g, '')]);
    const scored = [];

    for (const other of shuffle((allItems || []).filter(x => x !== item), rng)) {
      const value = String((other.data && other.data[5]) || '').trim();
      const key = value.replace(/[\s・]/g, '');
      if (!value || seen.has(key)) continue;
      if (isReadingCorrect(value, item)) continue;
      seen.add(key);
      scored.push({ value, gap: Math.abs(moraLength(value) - answerMora) });
    }

    scored.sort((a, b) => a.gap - b.gap);
    return scored.slice(0, count).map(entry => entry.value);
  }

  function buildQuestion(item, aspect, allItems, rng = Math.random) {
    const reading = aspect === 'reading';
    let answerValue;
    let pool;

    if (reading) {
      answerValue = String((item.data && item.data[5]) || '').trim();
      pool = readingDistractors(item, allItems, rng, 3);
    } else {
      answerValue = primaryMeaning(item);
      pool = meaningDistractors(item, allItems, rng, 3);
    }

    const options = shuffle([answerValue, ...pool], rng);
    return {
      aspect,
      item,
      options,
      answerIdx: options.indexOf(answerValue),
      answerValue,
      kind: 'kanji'
    };
  }

  function buildChapterQuestionSet(items, allItems, rng = Math.random) {
    const questions = [];
    for (const item of items) {
      questions.push(buildQuestion(item, 'meaning', allItems, rng));
      questions.push(buildQuestion(item, 'reading', allItems, rng));
    }
    return shuffle(questions, rng);
  }

  function createQuizSession({ questions, reinforcementFactory = null }) {
    const queue = [...(questions || [])];
    let index = 0;
    let score = 0;
    let finished = queue.length === 0;
    let answered = false;
    const wrongItems = [];
    const wrongQuestions = [];
    const results = [];
    const exposures = new Map();
    const reinforced = new Set();

    function current() {
      return queue[index];
    }

    function answer({ choiceIndex, text, mode } = {}) {
      if (answered || finished) {
        return { empty: false, correct: false, already: true };
      }
      const q = current();
      if (!q) return { empty: false, correct: false, already: true };
      if (mode === 'type' && String(text == null ? '' : text).trim() === '') {
        return { empty: true };
      }
      let correct = false;
      if (mode === 'type') {
        correct = q.aspect === 'meaning'
          ? isMeaningCorrect(text, q.item)
          : isReadingCorrect(text, q.item);
      } else {
        correct = choiceIndex === q.answerIdx;
      }

      answered = true;
      results.push({ question: q, correct, answeredIndex: choiceIndex });
      if (correct) {
        score++;
      } else {
        if (!wrongItems.includes(q.item)) wrongItems.push(q.item);
        wrongQuestions.push(q);
      }

      const seen = (exposures.get(q.item) || 0) + 1;
      exposures.set(q.item, seen);
      if (
        !correct &&
        reinforcementFactory &&
        !reinforced.has(q.item) &&
        seen < 3
      ) {
        const extra = reinforcementFactory(q);
        if (extra) {
          reinforced.add(q.item);
          queue.push(extra);
        }
      }

      return { empty: false, correct, correctAnswer: q.answerValue };
    }

    function next() {
      if (index < queue.length - 1) {
        index++;
        answered = false;
        return true;
      }
      finished = true;
      return false;
    }

    function summary() {
      const total = results.length;
      const pct = total ? Math.round((score / total) * 100) : 0;
      return {
        score,
        total,
        pct,
        passed: total > 0 && pct >= 80,
        finished,
        wrongItems,
        wrongQuestions
      };
    }

    function progress() {
      return { index, total: queue.length, score, answered };
    }

    function shuffleRemaining(rng = Math.random) {
      const start = answered ? index + 1 : index;
      const tail = shuffle(queue.slice(start), rng);
      for (let i = 0; i < tail.length; i++) queue[start + i] = tail[i];
      return tail.length;
    }

    return { current, answer, next, summary, progress, shuffleRemaining };
  }

  function clampPct(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return 0;
    return Math.max(0, Math.min(100, Math.round(n)));
  }

  function emptyProgress() {
    return {
      version: 2,
      unlockAll: false,
      lastChapter: 1,
      lastTab: 'peta',
      settings: { riddleInput: 'choice' },
      chapters: {}
    };
  }

  function migrateProgress(raw) {
    const out = emptyProgress();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;

    if (typeof raw.unlockAll === 'boolean') out.unlockAll = raw.unlockAll;
    if (Number.isInteger(raw.lastChapter)) out.lastChapter = raw.lastChapter;
    if (typeof raw.lastTab === 'string') out.lastTab = raw.lastTab;

    const input = raw.settings && raw.settings.riddleInput;
    if (input === 'choice' || input === 'type') out.settings.riddleInput = input;

    const source = raw.chapters && typeof raw.chapters === 'object' ? raw.chapters : {};
    for (const key of Object.keys(source)) {
      const chNum = Number(key);
      const existing = source[key];
      if (!Number.isInteger(chNum) || !existing || typeof existing !== 'object') continue;
      const riddlePct = existing.bestRiddlePct != null
        ? clampPct(existing.bestRiddlePct)
        : clampPct((Number(existing.bestRiddle) || 0) / 5 * 100);
      const contextPct = existing.bestContextPct != null
        ? clampPct(existing.bestContextPct)
        : clampPct((Number(existing.bestContext) || 0) / 5 * 100);
      out.chapters[chNum] = {
        riddlePassed: Boolean(existing.riddlePassed),
        contextPassed: Boolean(existing.contextPassed),
        bestRiddlePct: riddlePct,
        bestContextPct: contextPct
      };
    }
    return out;
  }

  function getChapterStatus(progress, chNum, chapters) {
    const p = progress || emptyProgress();
    const chapter = (chapters || []).find(c => c.ch === chNum);
    const entry = p.chapters && p.chapters[chNum] ? p.chapters[chNum] : {};
    const riddlePassed = Boolean(entry.riddlePassed);
    const contextPassed = Boolean(entry.contextPassed);
    const bestRiddlePct = clampPct(entry.bestRiddlePct);
    const bestContextPct = clampPct(entry.bestContextPct);
    const isUnlocked = chNum === 1 || Boolean(p.unlockAll) ||
      Boolean(p.chapters && p.chapters[chNum - 1] && p.chapters[chNum - 1].riddlePassed);
    const isCompleted = riddlePassed;
    const isBonusComplete = riddlePassed && contextPassed;
    let stars = 0;
    if (riddlePassed) stars = 1;
    if (isBonusComplete) stars = 2;
    if (isBonusComplete && bestRiddlePct === 100 && bestContextPct === 100) stars = 3;
    return {
      isUnlocked,
      isCompleted,
      isBonusComplete,
      stars,
      learnedKanji: riddlePassed && chapter ? chapter.kanji.length : 0,
      riddlePassed,
      contextPassed,
      bestRiddlePct,
      bestContextPct
    };
  }

  function getGlobalStats(progress, chapters) {
    const list = chapters || [];
    let completedChapters = 0;
    let masteredKanji = 0;
    let totalKanji = 0;
    for (const chapter of list) {
      totalKanji += chapter.kanji ? chapter.kanji.length : 0;
      const status = getChapterStatus(progress, chapter.ch, list);
      if (status.isCompleted) completedChapters++;
      masteredKanji += status.learnedKanji;
    }
    return {
      completedChapters,
      masteredKanji,
      totalKanji,
      totalChapters: list.length
    };
  }

  const API = {
    normalizeText,
    meaningAlternatives,
    primaryMeaning,
    isMeaningCorrect,
    readingAlternatives,
    readingDistractors,
    isBareKanjiWord,
    isReadingCorrect,
    hiraganaToRomaji,
    katakanaToHiragana,
    shuffle,
    buildQuestion,
    buildChapterQuestionSet,
    createQuizSession,
    migrateProgress,
    getChapterStatus,
    getGlobalStats
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  if (typeof window !== 'undefined') window.QuizCore = API;
})();
