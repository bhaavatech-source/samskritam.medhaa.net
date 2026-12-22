// ═══════════════════════════════════════════════════════════════
//  speak/review.ts — पुनरावृत्तिः: the daily review of सम्भाषणम् (spaced repetition).
//  What is reviewed: the sentences of every lesson the learner has completed, a few verb forms of
//  the lessons that teach a form, and everything answered wrongly in a lesson's practice.
//  Each item sits in a box 0–6; a right answer moves it up one box (at most once a day) and it comes
//  back after 0, 1, 2, 4, 8, 16, 32 days; a wrong answer sends it back to box 1 (tomorrow).
//  An item is "mastered" from box 4: answered right on at least three different days.
//  Kept in this browser only (localStorage).
// ═══════════════════════════════════════════════════════════════

/** item ids: "s:1-04:7" a sentence · "x:1-04:3" a lesson exercise · "f:SF-012:lun:3" a verb form (cell 0–8) */
export type Card = { b: number; due: string; last?: string; seen: number; ok: number; miss: number; first?: string };   // first: the day it was first reviewed as a new item
type Store = { cards: Record<string, Card>; days: string[] };

const KEY = "medhaa.sambhashanam.review.v1";
export const INTERVALS = [0, 1, 2, 4, 8, 16, 32];
export const MASTERED = 4;
export const NEW_PER_DAY = 10;
export const SESSION_MAX = 25;

const pad = (n: number) => String(n).padStart(2, "0");
export const dayStr = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const addDays = (day: string, n: number) => { const [y, m, d] = day.split("-").map(Number); return dayStr(new Date(y, m - 1, d + n)); };

export function readStore(): Store {
  try { const s = JSON.parse(localStorage.getItem(KEY) || "null"); if (s && s.cards) return { cards: s.cards, days: s.days ?? [] }; } catch { /* storage unavailable */ }
  return { cards: {}, days: [] };
}
function writeStore(s: Store) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage unavailable */ } }

/** record an answer: right → one box up (once a day), wrong → box 1, back tomorrow */
export function grade(id: string, ok: boolean) {
  const s = readStore(); const today = dayStr();
  const c: Card = s.cards[id] ?? { b: 0, due: today, seen: 0, ok: 0, miss: 0, first: today };
  c.seen++;
  if (ok) {
    c.ok++;
    if (c.last !== today || c.b === 0) c.b = Math.min(c.b + 1, INTERVALS.length - 1);
    c.due = addDays(today, INTERVALS[c.b]);
  } else {
    c.miss++; c.b = 1; c.due = addDays(today, 1);
  }
  c.last = today;
  s.cards[id] = c;
  if (!s.days.includes(today)) s.days = [...s.days, today].slice(-400);
  writeStore(s);
}

/** a mistake in a lesson's practice: the item is due in today's review */
export function addMistake(id: string) {
  const s = readStore(); const today = dayStr();
  const c = s.cards[id];
  s.cards[id] = c ? { ...c, b: Math.min(c.b, 1), due: today } : { b: 0, due: today, seen: 0, ok: 0, miss: 1 };
  writeStore(s);
}

/** consecutive days with a review, ending today or yesterday */
export function streak(days: string[]): number {
  const set = new Set(days); let d = dayStr(); if (!set.has(d)) d = addDays(d, -1);
  let n = 0; while (set.has(d)) { n++; d = addDays(d, -1); }
  return n;
}

/** today's session: due items first (oldest first), then up to NEW_PER_DAY new ones from `candidates` */
export function planSession(candidates: string[], valid: (id: string) => boolean): { due: string[]; fresh: string[] } {
  const s = readStore(); const today = dayStr();
  const due = Object.entries(s.cards).filter(([id, c]) => c.due <= today && valid(id))
    .sort((a, b) => a[1].due.localeCompare(b[1].due) || a[1].b - b[1].b).map(([id]) => id).slice(0, SESSION_MAX);
  const newToday = Object.values(s.cards).filter(c => c.first === today).length;
  const room = Math.max(0, Math.min(NEW_PER_DAY - newToday, SESSION_MAX - due.length));
  const fresh = candidates.filter(id => !s.cards[id] && valid(id)).slice(0, room);
  return { due, fresh };
}

export function stats(candidates: string[], valid: (id: string) => boolean) {
  const s = readStore(); const today = dayStr();
  const cards = Object.entries(s.cards).filter(([id]) => valid(id)).map(([, c]) => c);
  const unseen = candidates.filter(id => !s.cards[id] && valid(id)).length;
  return {
    due: cards.filter(c => c.due <= today).length,
    newAvail: Math.min(unseen, Math.max(0, NEW_PER_DAY - Object.values(s.cards).filter(c => c.first === today).length)),
    unseen,
    learning: cards.filter(c => c.b < MASTERED).length,
    mastered: cards.filter(c => c.b >= MASTERED).length,
    total: cards.length + unseen,
    streak: streak(s.days),
    doneToday: s.days.includes(today),
  };
}

// ── comparing what the learner typed with the answer ──
/** spelling differences that do not matter: punctuation, अहं / अहम्, संभवति / सम्भवति */
export function normWord(w: string): string {
  return w.replace(/[।॥?!,.;:"'‘’“”()\-–—\u200c\u200d]/g, "")
    .replace(/[ङञणनम]्(?=[क-ह])/g, "ं")
    .replace(/ं$/, "म्");
}
export const normWords = (s: string) => s.split(/\s+/).map(normWord).filter(Boolean);
/** the same words in any order; returns what is missing and what is extra */
export function compareWords(typed: string, answer: string): { ok: boolean; missing: string[]; extra: string[] } {
  const a = normWords(answer); const t = normWords(typed);
  const left = [...a]; const extra: string[] = [];
  for (const w of t) { const k = left.indexOf(w); if (k >= 0) left.splice(k, 1); else extra.push(w); }
  return { ok: !left.length && !extra.length, missing: left, extra };
}
