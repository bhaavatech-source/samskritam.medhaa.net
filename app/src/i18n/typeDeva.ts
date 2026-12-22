// ═══════════════════════════════════════════════════════════════
//  i18n/typeDeva.ts — type Sanskrit in Roman letters, get Devanāgarī.
//  For answer boxes: a learner without a Devanāgarī keyboard can write
//    IAST            bhavāmi, kṛṣṇaḥ, saṃskṛtam
//    Harvard-Kyoto   bhavAmi, kRSNaH, saMskRtam
//    ITRANS-style    bhavaami, kRRiShNaH, sa.nskRRitam   (ch = च, chh = छ, sh = श, Sh = ष)
//  Text that is already in Devanāgarī passes through unchanged.
// ═══════════════════════════════════════════════════════════════

// longest spellings first, so "aa" wins over "a" and "kh" over "k"
const VOWELS: [string, string, string][] = [   // spelling, letter, sign after a consonant
  ["RRI", "ॠ", "ॄ"], ["RRi", "ऋ", "ृ"], ["R^i", "ऋ", "ृ"], ["R^I", "ॠ", "ॄ"], ["LLi", "ऌ", "ॢ"], ["L^i", "ऌ", "ॢ"],
  ["RR", "ॠ", "ॄ"], ["lR", "ऌ", "ॢ"], ["aa", "आ", "ा"], ["ii", "ई", "ी"], ["ee", "ई", "ी"], ["uu", "ऊ", "ू"], ["oo", "ऊ", "ू"],
  ["ai", "ऐ", "ै"], ["au", "औ", "ौ"],
  ["ā", "आ", "ा"], ["ī", "ई", "ी"], ["ū", "ऊ", "ू"], ["ṝ", "ॠ", "ॄ"], ["ṛ", "ऋ", "ृ"], ["ḷ", "ऌ", "ॢ"], ["r̥", "ऋ", "ृ"],
  ["A", "आ", "ा"], ["I", "ई", "ी"], ["U", "ऊ", "ू"], ["R", "ऋ", "ृ"],
  ["a", "अ", ""], ["i", "इ", "ि"], ["u", "उ", "ु"], ["e", "ए", "े"], ["o", "ओ", "ो"], ["E", "ऐ", "ै"], ["O", "औ", "ौ"],
];
const CONS: [string, string][] = [
  ["kSh", "क्ष"], ["kṣ", "क्ष"], ["kS", "क्ष"], ["GY", "ज्ञ"], ["jñ", "ज्ञ"], ["dny", "ज्ञ"],
  ["cchh", "च्छ"], ["cch", "च्छ"], ["chh", "छ"], ["Ch", "छ"], ["kh", "ख"], ["gh", "घ"], ["ch", "च"], ["jh", "झ"], ["Th", "ठ"], ["Dh", "ढ"], ["th", "थ"], ["dh", "ध"],
  ["ph", "फ"], ["bh", "भ"], ["Sh", "ष"], ["sh", "श"], ["~N", "ङ"], ["~n", "ञ"],
  ["ṭh", "ठ"], ["ḍh", "ढ"], ["ṅ", "ङ"], ["ñ", "ञ"], ["ṭ", "ट"], ["ḍ", "ड"], ["ṇ", "ण"], ["ś", "श"], ["ṣ", "ष"],
  ["k", "क"], ["g", "ग"], ["G", "ङ"], ["c", "च"], ["j", "ज"], ["J", "ञ"], ["T", "ट"], ["D", "ड"], ["N", "ण"],
  ["t", "त"], ["d", "द"], ["n", "न"], ["p", "प"], ["b", "ब"], ["m", "म"], ["y", "य"], ["r", "र"], ["l", "ल"],
  ["v", "व"], ["w", "व"], ["z", "श"], ["S", "ष"], ["s", "स"], ["h", "ह"], ["x", "क्ष"], ["f", "फ"], ["q", "क"],
];
const MARKS: [string, string][] = [
  [".n", "ं"], [".m", "ं"], ["ṃ", "ं"], ["ṁ", "ं"], ["M", "ं"], ["ḥ", "ः"], ["H", "ः"], [".N", "ँ"], [".a", "ऽ"], ["'", "ऽ"],
  ["||", "॥"], ["|", "।"], [".", "।"],
];

const isDeva = (s: string) => /[\u0900-\u097F]/.test(s);

export function romanToDeva(input: string): string {
  if (!input || isDeva(input)) return input;
  const s = input.normalize("NFC");
  let out = ""; let pending = false;            // a consonant was written and still has no vowel
  let i = 0;
  const close = () => { if (pending) { out += "्"; pending = false; } };
  while (i < s.length) {
    const rest = s.slice(i);
    const v = VOWELS.find(([k]) => rest.startsWith(k));
    if (v) { out += pending ? v[2] : v[1]; pending = false; i += v[0].length; continue; }
    const c = CONS.find(([k]) => rest.startsWith(k));
    if (c) { close(); out += c[1]; pending = true; i += c[0].length; continue; }
    const m = MARKS.find(([k]) => rest.startsWith(k));
    if (m) {
      if (m[1] === "।" || m[1] === "॥") close();
      else pending = false;                      // ं ः ँ after a bare consonant keep its inherent a: saMskRtam, rAmaH
      out += m[1]; i += m[0].length; continue;
    }
    close(); out += s[i]; i += 1;               // spaces, digits, punctuation
  }
  close();
  return out;
}
