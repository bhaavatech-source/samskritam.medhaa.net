// ═══════════════════════════════════════════════════════════════
//  speak/course.ts — the सम्भाषणम् course data and the helpers that the lessons (Sambhashanam.tsx)
//  and the daily review (Review.tsx) share.
// ═══════════════════════════════════════════════════════════════
import sambhashanamUrl from "../data/sambhashanam.json?url";

/** sentence: Sanskrit, English, Hindi, Telugu, id in the sentence book ("" if new) */
export type Sent = [string, string, string, string, string];
/** exercise: c = choose, t = transform; prompt, options, answer, hint / instruction */
export type Ex = ["c" | "t", string, string[], string, string];
export type Lesson = { id: string; lv: number; sa: string; en: string; point: string[]; pattern: string[][];
  vocab: [string, string, string, string][]; s: Sent[]; ex: Ex[] };
/** संवादः: a conversation after every unit of five lessons. sp = speakers [Sanskrit, English];
 *  l = lines [speaker, Sanskrit, English, Hindi, Telugu]; q = questions [Sanskrit, English, options, answer] */
export type Conv = { after: string; sa: string; en: string; scene: string; sp: [string, string][];
  l: [number, string, string, string, string][]; q: [string, string, string[], string][] };
export type Course = { levels: [number, string, string, string][]; lessons: Lesson[]; conv?: Conv[] };

let course: Promise<Course> | null = null;
export function loadCourse(): Promise<Course> {
  course ??= fetch(sambhashanamUrl).then(r => { if (!r.ok) throw new Error(`Could not load the lessons (HTTP ${r.status}).`); return r.json(); });
  course.catch(() => { course = null; });
  return course;
}
// progress: best score (0–100) per lesson, in this browser only
const KEY = "medhaa.sambhashanam.v1";
export const PASS = 80;
export function readProgress(): Record<string, number> { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { return {}; } }
export function saveProgress(p: Record<string, number>) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* storage unavailable */ } }

// best score (0–100) in each conversation's questions, in this browser only
const CONV_KEY = "medhaa.sambhashanam.samvada.v1";
export function readConvScores(): Record<string, number> { try { return JSON.parse(localStorage.getItem(CONV_KEY) || "{}"); } catch { return {}; } }
export function saveConvScore(after: string, score: number) {
  const p = readConvScores(); if ((p[after] ?? -1) >= score) return;
  p[after] = score; try { localStorage.setItem(CONV_KEY, JSON.stringify(p)); } catch { /* storage unavailable */ }
}

const MEAN_IDX: Record<string, number> = { en: 1, hi: 2, te: 3 };
export const meaning = (s: Sent, lang: string) => s[MEAN_IDX[lang] ?? 1];
export const vocabMeaning = (v: [string, string, string, string], lang: string) => v[MEAN_IDX[lang] ?? 1];

/** the meaning of every sentence of a lesson in the reader's language. Where two sentences would read the
 *  same (Telugu and Hindi often do not show भवान् / भवती), the English tag "(to a man)" … is added;
 *  `clear[i]` is false when a meaning still cannot be told apart, so practice does not ask about it. */
export function lessonMeanings(l: Lesson, lang: string): { text: string[]; clear: boolean[] } {
  const text = l.s.map(s => meaning(s, lang));
  const count = (t: string[]) => t.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map<string, number>());
  let c = count(text);
  const out = text.map((t, i) => {
    if ((c.get(t) ?? 0) < 2) return t;
    const tag = l.s[i][1].match(/\(([^)]*)\)\s*$/);
    return tag && !t.includes(tag[0]) ? `${t} ${tag[0]}` : t;
  });
  c = count(out);
  return { text: out, clear: out.map(t => (c.get(t) ?? 0) < 2) };
}


// ── words of a sentence ──
export const words = (s: string) => s.replace(/[।॥?!]/g, " ").split(/\s+/).filter(Boolean);
/** अहं / अहम् are the same word: compare without the final anusvāra-or-m difference */
export const norm = (w: string) => w.replace(/ं$/, "म्");
/** words whose place in the sentence matters; sentences with them (or with a comma) are not used for word tiles */
export const FIXED = new Set(["च", "वा", "अपि", "इति", "न", "एव", "हि", "तु", "खलु", "चेत्", "मा", "यदि", "तर्हि", "यदा", "तदा", "यत्", "किन्तु", "परन्तु", "अतः", "यतः"]);
export const sameMultiset = (a: string[], b: string[]) => a.length === b.length && [...a].map(norm).sort().join(" ") === [...b].map(norm).sort().join(" ");

