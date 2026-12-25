// ═══════════════════════════════════════════════════════════════
//  speak/forms.ts — the verb-form lists of सम्भाषणम् (data and helpers).
//  126 everyday roots: six tenses (लट्, लृट्, लोट्, लङ्, विधिलिङ्, लुङ्; all nine forms,
//  परस्मैपद and/or आत्मनेपद) and nine kṛdantas (क्त्वा … शानच्).
//  Data: app/src/data/sambhashanam_forms.json (data-source/24-sambhashanam/build_forms.py).
// ═══════════════════════════════════════════════════════════════
import { shuffle } from "../data";
import { orderCell } from "../i18n/formOrder";
import formsUrl from "../data/sambhashanam_forms.json?url";

export type Voice = "P" | "A";
export type FormVerb = {
  id: string; w: string; g: number; pada: "P" | "A" | "U"; en: string;
  m: Partial<Record<"en" | "hi" | "te", string>>;
  t: Partial<Record<Voice, Partial<Record<string, string[]>>>>;   // tense → 9 forms
  k: Record<string, [string, string, string[]?]>;                 // kṛt → [form, prefix used in ल्यप्, [पुं, स्त्री, नपुं] nominative]
  rid?: string;                                                   // the root's file of gender declensions: app/public/linga/<rid>.json
};
export type FormsData = { cols: Record<string, [string, string, string]>; verbs: FormVerb[] };

let pending: Promise<FormsData> | null = null;
export function loadForms(): Promise<FormsData> {
  pending ??= fetch(formsUrl).then(r => { if (!r.ok) throw new Error(`Could not load the verb forms (HTTP ${r.status}).`); return r.json(); })
    .then((d: FormsData) => {   // alternatives in the order the tradition teaches them (formOrder.ts)
      for (const v of d.verbs) for (const ls of Object.values(v.t)) for (const [L, cells] of Object.entries(ls ?? {}))
        (ls as Record<string, string[]>)[L] = (cells as string[]).map(c => orderCell(c, { lakara: L, gana: v.g, root: v.w }));
      return d;
    });
  pending.catch(() => { pending = null; });
  return pending;
}

export const TENSES = ["lat", "lrt", "lot", "lan", "vidhilin", "lun"] as const;   // in the order they are taught
export const KRTS = ["क्त्वा", "ल्यप्", "तुमुन्", "क्त", "क्तवतु", "तव्यत्", "अनीयर्", "शतृ", "शानच्"] as const;
export const isTense = (c: string) => (TENSES as readonly string[]).includes(c);
/** the columns of the one-line-per-verb overview */
export const OVERVIEW = ["lat", "lrt", "lan", "lun", "क्त्वा", "तुमुन्", "क्त", "क्तवतु", "तव्यत्"];

/** which lists belong to which lesson */
export const LESSON_FORMS: Record<string, string[]> = {
  "1-04": ["lat"], "1-05": ["lat"], "1-14": ["lot"], "1-15": ["lrt"], "1-16": ["क्त्वा"], "1-17": ["तुमुन्"],
  "1-18": ["क्तवतु"], "1-19": ["क्त"], "1-20": ["तव्यत्", "अनीयर्"], "2-02": ["lan"], "2-03": ["lan"], "2-04": ["vidhilin"],
  "2-10": ["ल्यप्"], "2-11": ["क्त्वा", "ल्यप्", "तुमुन्"], "2-15": ["शतृ", "शानच्"], "2-16": ["lat", "lrt", "lan", "क्तवतु"],
  "3-04": ["lun"],
};

export const PERSONS = ["प्रथमपुरुषः", "मध्यमपुरुषः", "उत्तमपुरुषः"];
export const NUMBERS = ["एकवचनम्", "द्विवचनम्", "बहुवचनम्"];

export function verbMeaning(v: FormVerb, lang: string): string {
  return (lang === "hi" || lang === "te" ? v.m[lang] : undefined) ?? v.m.en ?? v.en;
}
/** the voices a verb has for a tense, परस्मैपद first */
export const voicesOf = (v: FormVerb, col: string): Voice[] => (["P", "A"] as Voice[]).filter(x => v.t[x]?.[col]?.length);
/** the forms to show in a list cell: 3rd person singular of each voice, or the kṛdanta */
export function cellForms(v: FormVerb, col: string): { form: string; tag: string }[] {
  if (isTense(col)) return voicesOf(v, col).map(x => ({ form: v.t[x]![col]![0], tag: "" }));   // both voices, परस्मैपद first, no label
  const k = v.k[col];
  return k ? [{ form: k[0], tag: k[1] ? `${k[1]} +` : "" }] : [];
}
/** first of "अपठीत् / अपाठीत्" */
export const first = (s: string) => s.split(" / ")[0];

/** one memory question: "गम् → लुङ्?" with four forms to choose from */
export type FormQ = { prompt: string; col: string; root: string; id: string; answer: string; options: string[]; why: string };
export function makeFormQuestions(d: FormsData, cols: string[], n: number, lang: string): FormQ[] {
  const out: FormQ[] = [];
  const pool = shuffle(d.verbs.flatMap(v => cols.filter(c => cellForms(v, c).length).map(c => ({ v, c }))));
  for (const { v, c } of pool) {
    if (out.length >= n) break;
    const answer = first(cellForms(v, c)[0].form);
    // wrong options: the same verb in other columns, and other verbs in this column
    const sameVerb = Object.keys(d.cols).filter(x => x !== c).flatMap(x => cellForms(v, x).map(f => first(f.form)));
    const sameCol = d.verbs.filter(x => x !== v).flatMap(x => cellForms(x, c).map(f => first(f.form)));
    const right = new Set(cellForms(v, c).flatMap(f => f.form.split(" / ")));   // every correct form, both voices
    const wrong = [...new Set([...shuffle(sameVerb).slice(0, 2), ...shuffle(sameCol).slice(0, 3)])].filter(x => !right.has(x));
    if (wrong.length < 3) continue;
    const [sa, en] = d.cols[c];
    out.push({
      prompt: `${v.w} (${verbMeaning(v, lang)}) → ${sa}`, col: c, root: v.w, id: v.id, answer,
      options: shuffle([answer, ...wrong.slice(0, 3)]),
      why: `${v.w} + ${sa} → ${cellForms(v, c).map(f => f.form).join(" · ")}  (${en})`,
    });
  }
  return out;
}

// ── single forms for the daily review: "f:<verb id>:<column>:<cell>" ──
const CELL_NAME = ["प्रथमपुरुषः एकवचनम्", "प्रथमपुरुषः द्विवचनम्", "प्रथमपुरुषः बहुवचनम्", "मध्यमपुरुषः एकवचनम्", "मध्यमपुरुषः द्विवचनम्",
  "मध्यमपुरुषः बहुवचनम्", "उत्तमपुरुषः एकवचनम्", "उत्तमपुरुषः द्विवचनम्", "उत्तमपुरुषः बहुवचनम्"];
const CELL_EN = ["he / she", "they two", "they", "you", "you two", "you all", "I", "we two", "we"];

/** the review items for a lesson that teaches forms: six everyday verbs per column, a different person / number each */
export function formItemsFor(d: FormsData, cols: string[]): string[] {
  const out: string[] = [];
  for (const c of cols) {
    const vs = d.verbs.filter(v => cellForms(v, c).length).slice(0, 6);
    vs.forEach((v, k) => out.push(`f:${v.id}:${c}:${isTense(c) ? (k * 4) % 9 : 0}`));
  }
  return out;
}

export type FormItem = { prompt: string; sub: string; answer: string; all: string[]; options: string[] };   // all: every accepted form
/** one form to recall: the question, every correct spelling, and four options for the easier way of asking */
export function formItem(d: FormsData, id: string, lang: string): FormItem | null {
  const [, vid, col, cs] = id.split(":"); const cell = Number(cs) || 0;
  const v = d.verbs.find(x => x.id === vid); if (!v || !d.cols[col]) return null;
  let answer = ""; let other: string[] = [];
  if (isTense(col)) {
    const vs = voicesOf(v, col); if (!vs.length) return null;
    answer = v.t[vs[0]]![col]![cell] ?? "";
    other = vs.slice(1).flatMap(x => (v.t[x]![col]![cell] ?? "").split(" / ")).filter(Boolean);   // a verb with both voices: either form is right
  } else answer = v.k[col]?.[0] ?? "";
  if (!answer) return null;
  const all = [...answer.split(" / "), ...other];
  const [sa, en] = d.cols[col];
  // wrong options: the same verb in another tense or person, and another verb in the same place
  const pool = new Set<string>();
  if (isTense(col)) {
    for (const x of voicesOf(v, col)) v.t[x]![col]!.forEach((f, k) => { if (k !== cell) pool.add(first(f)); });
    for (const t of TENSES) if (t !== col) for (const x of voicesOf(v, t)) pool.add(first(v.t[x]![t]![cell]));
  } else for (const k of KRTS) if (k !== col && v.k[k]) pool.add(v.k[k][0]);
  for (const x of shuffle(d.verbs).slice(0, 6)) if (x !== v) { const f = isTense(col) ? x.t.P?.[col]?.[cell] ?? x.t.A?.[col]?.[cell] : x.k[col]?.[0]; if (f) pool.add(first(f)); }
  const wrong = shuffle([...pool].filter(w => w && !all.includes(w))).slice(0, 3);
  return {
    prompt: `${v.w} (${verbMeaning(v, lang)}) → ${sa}`,
    sub: isTense(col) ? `${CELL_NAME[cell]} · ${CELL_EN[cell]} · ${en}` : en,
    answer, all, options: shuffle([all[0], ...wrong]),
  };
}
