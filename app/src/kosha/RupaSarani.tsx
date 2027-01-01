// ═══════════════════════════════════════════════════════════════
//  kosha/RupaSarani.tsx — रूपसारणी: two big tables of verb forms, like a spreadsheet.
//    तिङन्तसारणी — one row per root × voice × lakāra (लट् लृट् लोट् लङ् विधिलिङ् लुङ्), the nine forms across
//    कृदन्तसारणी — one row per root, the twenty kṛdantas across
//  Rows and columns can be shown or hidden (lakāra, voice, gaṇa, person, number, kṛdanta, single rows),
//  and the table as it is shown — or the whole of it — downloads as a PDF (print window) or an Excel file.
//  Used in the धातुकोशः (all roots) and in सम्भाषणम् › रूपसूची (starts with the everyday roots).
//  Data: app/src/data/rupa_sarani.json (data-source/29-rupa-sarani/build_rupa_sarani.py).
// ═══════════════════════════════════════════════════════════════
import React, { useEffect, useMemo, useState } from "react";
import { useLang } from "../settings";
import { useSa, useSaDeva } from "../i18n/script";
import { downloadXlsx, type XlsxSheet } from "./xlsx";
import { orderCell } from "../i18n/formOrder";
import { DeclPanel } from "./Linga";
import dataUrl from "../data/rupa_sarani.json?url";

type Voice = "P" | "A";
export type SaraniRoot = {
  id: string; w: string; iast: string; g: number; code: string; pada: "P" | "A" | "U";
  m: Partial<Record<"en" | "hi" | "te", string>>;
  t: Partial<Record<Voice, Partial<Record<string, string[]>>>>;
  k: Record<string, [string, string, string[]?]>;   // kṛdanta → [form, prefix / tag, [पुं, स्त्री, नपुं] nominative]
  ev?: 1; opt?: { v: Voice; note: string };
  up?: 1; cit?: string;                       // a prefixed verb (उपसर्ग + धातु) and its citation form
};
/** the root cell: "भू (1)", or for a prefixed verb "प्रहरति (प्र + हृ)" */
const rootLabel = (r: SaraniRoot, S: (t: string) => string) => r.up ? `${S(r.cit ?? r.w)} (${S(r.w)})` : `${S(r.w)} (${r.g})`;

type SaraniData = { lak: [string, string, string][]; krt: [string, string, string, 0 | 1][]; roots: SaraniRoot[] };

let pending: Promise<SaraniData> | null = null;
function loadSarani(): Promise<SaraniData> {
  pending ??= fetch(dataUrl).then(r => { if (!r.ok) throw new Error(`Could not load the form tables (HTTP ${r.status}).`); return r.json(); })
    .then((d: SaraniData) => {   // lakāras and alternatives in the order the tradition teaches them (formOrder.ts)
      const TRAD = ["lat", "lit", "lut", "lrt", "lot", "lan", "vidhilin", "asirlin", "lun", "lrn"];
      d.lak.sort((a, b) => TRAD.indexOf(a[0]) - TRAD.indexOf(b[0]));
      for (const r of d.roots) for (const ls of Object.values(r.t)) for (const [L, cells] of Object.entries(ls ?? {}))
        if (cells) (ls as Record<string, string[]>)[L] = cells.map(c => orderCell(c, { lakara: L, gana: r.g, root: r.w }));
      return d;
    });
  pending.catch(() => { pending = null; });
  return pending;
}

const PERS: [string, string][] = [["प्रथमपुरुषः", "3rd person"], ["मध्यमपुरुषः", "2nd person"], ["उत्तमपुरुषः", "1st person"]];
const NUMS: [string, string, string][] = [["एकवचनम्", "एक", "sg"], ["द्विवचनम्", "द्वि", "du"], ["बहुवचनम्", "बहु", "pl"]];
const VOICE: Record<Voice, [string, string]> = { P: ["परस्मैपदम्", "P"], A: ["आत्मनेपदम्", "Ā"] };
const PADA: Record<string, string> = { P: "परस्मैपदी", A: "आत्मनेपदी", U: "उभयपदी" };
const GROUPS: [string, string, string][] = [
  ["avyaya", "अव्ययानि", "indeclinables"], ["present", "वर्तमानकृदन्ते", "present participles"], ["past", "भूतकृदन्ते", "past participles"],
  ["krtya", "कृत्याः", "‘to be done’"], ["agent", "कर्तृवाचकाः", "doer"], ["noun", "भाववाचकाः", "action nouns"],
];
const GANA = ["भ्वादिः", "अदादिः", "जुहोत्यादिः", "दिवादिः", "स्वादिः", "तुदादिः", "रुधादिः", "तनादिः", "क्र्यादिः", "चुरादिः"];
const PAGE = 150;

const toggle = <T,>(set: T[], x: T) => set.includes(x) ? set.filter(y => y !== x) : [...set, x];
const meaning = (r: SaraniRoot, lang: string) => (lang === "hi" || lang === "te" ? r.m[lang] : undefined) ?? r.m.en ?? "";

/** a row of chips that switch things on and off */
const Chips: React.FC<{ label: string; items: { key: string; sa: string; en?: string; on: boolean; flip: () => void }[]; all?: () => void }> = ({ label, items, all }) => (
  <div className="rs-chips" role="group" aria-label={label}>
    <small>{label}</small>
    {items.map(i => <button key={i.key} type="button" aria-pressed={i.on} className={`ks-tag ${i.on ? "on" : ""}`} onClick={i.flip} title={i.en}>{i.sa}</button>)}
    {all && <button type="button" className="un-link rs-all" onClick={all}>all</button>}
  </div>);

type Table = { title: string; groups: [string, number][]; head: string[]; rows: string[][]; widths: number[]; freeze: number;
  ck?: (string | undefined)[] };   // the kṛdanta of each column (tap a form for its declension)

// ── print window → PDF ──
// A4 landscape. Words are never broken; alternatives wrap only at " / ". A table wider than the page is
// printed in parts: each part repeats the number, root, meaning and pada columns and takes as many
// whole column groups (lakāras, kṛdanta groups) as fit, so every form stays readable.
const escHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const PAGE_MM = 277;                                   // A4 landscape minus 10 mm margins
const FORM_MM = 21;                                    // one form column at 8.5 pt
const fixedMm = (h: string, i: number) => i === 0 ? 7 : i === 1 ? 20 : /meaning|अर्थ|అర్థ/.test(h) ? 30 : /गण/.test(h) ? 17 : /पद/.test(h) ? 16 : 18;

function printTable(t: Table, subtitle: string) {
  const w = window.open("", "_blank");
  if (!w) { alert("Allow pop-ups for this site, then press the PDF button again."); return; }
  const nFixed = t.groups.length ? t.groups[0][1] : 2;
  const fixedW = t.head.slice(0, nFixed).map(fixedMm);
  const room = Math.max(3, Math.floor((PAGE_MM - fixedW.reduce((a, b) => a + b, 0)) / FORM_MM));
  // column groups after the fixed ones: [label, first column, count]
  const groups: [string, number, number][] = [];
  if (t.groups.length > 1) { let c = nFixed; for (const [g, n] of t.groups.slice(1)) { groups.push([g, c, n]); c += n; } }
  else groups.push(["", nFixed, t.head.length - nFixed]);
  // pack whole groups into parts; a group wider than a page is cut into page-wide pieces
  const parts: [string, number, number][][] = []; let cur: [string, number, number][] = []; let used = 0;
  for (const [g, c0, n] of groups) {
    for (let k = 0; k < n; k += room) {
      const m = Math.min(room, n - k);
      if (used + m > room && cur.length) { parts.push(cur); cur = []; used = 0; }
      cur.push([g, c0 + k, m]); used += m;
    }
  }
  if (cur.length) parts.push(cur);
  const fixedIdx = [...Array(nFixed).keys()];
  const isWrap = (i: number) => /meaning|अर्थ|అర్థ/.test(t.head[i] ?? "");
  const tableHtml = (part: [string, number, number][], k: number) => {
    const cols = [...fixedIdx, ...part.flatMap(([, c0, m]) => [...Array(m).keys()].map(j => c0 + j))];
    const nForms = cols.length - nFixed;               // few columns: give each more room, so "a / b" stays on one line
    const formW = Math.max(FORM_MM, Math.min(34, (PAGE_MM - fixedW.reduce((x, y) => x + y, 0)) / Math.max(1, nForms)));
    const widths = [...fixedW, ...cols.slice(nFixed).map(() => formW)];
    const total = widths.reduce((a, b) => a + b, 0);
    return `${parts.length > 1 ? `<h2>भागः ${k + 1} / ${parts.length} · ${escHtml(part.map(p => p[0]).filter((g, i, a) => g && a.indexOf(g) === i).join(", "))}</h2>` : ""}
<table style="width:${Math.min(100, Math.round(100 * total / PAGE_MM))}%"><colgroup>${widths.map(x => `<col style="width:${(100 * x / total).toFixed(2)}%">`).join("")}</colgroup>
<thead>${part.some(p => p[0]) ? `<tr><th colspan="${nFixed}"></th>${part.map(([g, , m]) => `<th colspan="${m}" class="g">${escHtml(g)}</th>`).join("")}</tr>` : ""}
<tr>${cols.map((i, n) => `<th class="${n < nFixed ? "fx" : "fm"}">${escHtml(t.head[i] ?? "")}</th>`).join("")}</tr></thead>
<tbody>${t.rows.map(r => `<tr>${cols.map((i, n) => `<td class="${n === 0 ? "n" : n === 1 ? "r" : n < nFixed ? (isWrap(i) ? "m" : "fx") : "fm"}">${escHtml(r[i] ?? "").replace(/ \/ /g, " /<wbr> ")}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  };
  w.document.open();
  w.document.write(`<!doctype html><html lang="sa"><head><meta charset="UTF-8"><title>${escHtml(t.title)} · Saṃskṛtamedhā</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;600;700&family=Noto+Sans+Telugu:wght@400;600&family=Noto+Sans+Kannada:wght@400;600&family=Noto+Sans+Malayalam:wght@400;600&family=Noto+Sans+Bengali:wght@400;600&family=Noto+Sans+Oriya:wght@400;600&family=Noto+Sans+Gujarati:wght@400;600&family=Noto+Serif+Grantha&family=Poppins:wght@400;600&display=swap" rel="stylesheet">
<style>
@page { size: A4 landscape; margin: 10mm; }
* { box-sizing: border-box; }
body { margin: 0; color: #172033; font: 8.5pt/1.35 "Noto Sans Devanagari","Noto Serif Grantha","Noto Sans Telugu","Noto Sans Kannada","Noto Sans Malayalam","Noto Sans Bengali","Noto Sans Oriya","Noto Sans Gujarati",Poppins,sans-serif; }
h1 { margin: 0 0 2px; color: #9a3412; font-size: 15pt; } p.sub { margin: 0 0 8px; color: #475569; font-size: 8pt; }
h2 { margin: 10px 0 4px; color: #5b21b6; font-size: 10.5pt; break-after: avoid; }
h2 ~ h2 { break-before: page; }
table { border-collapse: collapse; table-layout: fixed; }
th, td { border: 1px solid #cbd5e1; padding: 3px 4px; vertical-align: middle; word-break: keep-all; overflow-wrap: normal; hyphens: none; }
thead { display: table-header-group; } tr { break-inside: avoid; }
thead th { background: #f1eafa; color: #5b21b6; font-weight: 600; text-align: center; white-space: nowrap; }
thead th.g { font-size: 9pt; border-bottom: 2px solid #c4b5fd; }
thead th.fx { text-align: left; }
tbody tr:nth-child(even) td { background: #faf8fd; }
td.n { text-align: right; color: #64748b; white-space: nowrap; }
td.r { font-weight: 700; white-space: nowrap; }
td.fx { text-align: left; white-space: nowrap; font-size: 7.5pt; }
td.m { text-align: left; font-size: 7.5pt; line-height: 1.25; }
td.fm { text-align: center; font-size: 9pt; }
@media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
</style></head><body>
<h1>${escHtml(t.title)}</h1><p class="sub">${escHtml(subtitle)} · ${t.rows.length} rows${parts.length > 1 ? ` · ${parts.length} parts, so that every form fits the page` : ""} · tip: in the print window untick “Headers and footers”</p>
${parts.map(tableHtml).join("\n")}
</body></html>`);
  w.document.close();
  void w.document.fonts.ready.then(() => { if (!w.closed) { w.focus(); w.print(); } });
}
const toSheet = (t: Table, name: string): XlsxSheet => ({ name, groups: t.groups, head: t.head, rows: t.rows, widths: t.widths, freezeCols: t.freeze });

// ═══ तिङन्तसारणी ═══
type TinState = { lak: string[]; voices: Voice[]; pers: number[]; nums: number[]; showM: boolean; showG: boolean; byLak: boolean; m3?: boolean };
const TIN_ALL: TinState = { lak: ["lat", "lrt", "lot", "lan", "vidhilin", "lun"], voices: ["P", "A"], pers: [0, 1, 2], nums: [0, 1, 2], showM: true, showG: true, byLak: false };
type TinRow = { key: string; r: SaraniRoot; v: Voice; L: string; f: string[] };

function tinRows(d: SaraniData, roots: SaraniRoot[], s: TinState): TinRow[] {
  const out: TinRow[] = [];
  const lakOrder = d.lak.map(l => l[0]).filter(L => s.lak.includes(L));
  const push = (r: SaraniRoot, L: string) => (["P", "A"] as Voice[]).forEach(v => {
    const f = s.voices.includes(v) ? r.t[v]?.[L] : undefined;
    if (f) out.push({ key: `${r.id}|${v}|${L}`, r, v, L, f });
  });
  if (s.byLak) lakOrder.forEach(L => roots.forEach(r => push(r, L)));
  else roots.forEach(r => lakOrder.forEach(L => push(r, L)));
  return out;
}

function tinTable(d: SaraniData, rows: TinRow[], s: TinState, S: (t: string) => string, lang: string): Table {
  const lakName = Object.fromEntries(d.lak.map(([k, sa, en]) => [k, `${sa} (${en})`]));
  const cells = s.pers.flatMap(p => s.nums.map(n => [p, n] as const));
  const fixed = ["#", S("धातुः"), ...(s.showM ? mHead(s.m3) : []), ...(s.showG ? [S("गणः")] : []), S("पदम्"), S("लकारः")];
  return {
    title: "तिङन्तसारणी · Tiṅanta forms", freeze: 2,
    groups: [["", fixed.length], ...s.pers.map(p => [`${S(PERS[p][0])} · ${PERS[p][1]}`, s.nums.length] as [string, number])],
    head: [...fixed, ...cells.map(([, n]) => `${S(NUMS[n][0])}`)],
    widths: [5, 12, ...(s.showM ? mHead(s.m3).map(() => 22) : []), ...(s.showG ? [10] : []), 12, 18, ...cells.map(() => 16)],
    rows: rows.map((x, i) => [String(i + 1), rootLabel(x.r, S), ...(s.showM ? mCells(x.r, lang, s.m3) : []), ...(s.showG ? [S(GANA[x.r.g - 1] ?? "")] : []),
      S(VOICE[x.v][0]), S(lakName[x.L] ?? x.L), ...cells.map(([p, n]) => S(x.f[p * 3 + n] ?? ""))]),
  };
}

// ═══ कृदन्तसारणी ═══
type KrtState = { krts: string[]; showM: boolean; showG: boolean; m3?: boolean; lg?: boolean };
/** kṛdantas that are adjectives, so have three genders (the others are one-gender nouns or indeclinables) */
const ADJ = new Set(["शतृ", "शानच्", "क्त", "क्तवतु", "तव्यत्", "अनीयर्", "यत्", "ण्यत्", "क्यप्", "ण्वुल्", "तृच्"]);
const G3 = ["पुं", "स्त्री", "नपुं"];
/** the kṛdanta columns: one per kṛdanta, or (lg) पुं · स्त्री · नपुं for each adjective */
const krtCols = (ks: string[], lg?: boolean) => ks.flatMap(k => lg && ADJ.has(k) ? [0, 1, 2].map(g => ({ k, g })) : [{ k, g: -1 }]);
const krtCell = (c: [string, string, string[]?] | undefined, k: string, g: number, S: (t: string) => string) =>
  !c ? "" : g < 0 ? S(c[1] && k !== "ल्यप्" ? `${c[0]} (${c[1]})` : c[0]) : S(c[2]?.[g] ?? (g === 0 ? c[0] : ""));
/** the meaning columns: the reader's language, or (full downloads) English, हिन्दी and తెలుగు */
const mHead = (m3?: boolean) => m3 ? ["meaning", "अर्थः (हिन्दी)", "అర్థం (తెలుగు)"] : ["अर्थः · meaning"];
const mCells = (r: SaraniRoot, lang: string, m3?: boolean) => m3 ? [r.m.en ?? "", r.m.hi ?? "", r.m.te ?? ""] : [meaning(r, lang)];
function krtTable(d: SaraniData, roots: SaraniRoot[], s: KrtState, S: (t: string) => string, lang: string): Table {
  const cols = d.krt.filter(k => s.krts.includes(k[0]));
  const fixed = ["#", S("धातुः"), ...(s.showM ? mHead(s.m3) : []), ...(s.showG ? [S("गणः")] : []), S("पदम्")];
  const groups: [string, number][] = [["", fixed.length]];
  const kc = krtCols(cols.map(k => k[0]), s.lg);
  if (s.lg) for (const [k, , , rule] of cols) groups.push([`${S(k)}${rule ? " *" : ""}`, ADJ.has(k) ? 3 : 1]);
  else for (const [g, sa, en] of GROUPS) { const n = cols.filter(k => k[1] === g).length; if (n) groups.push([`${S(sa)} · ${en}`, n]); }
  const rule = new Set(cols.filter(k => k[3]).map(k => k[0]));
  return {
    title: "कृदन्तसारणी · Kṛdanta forms", freeze: 2, groups,
    head: [...fixed, ...kc.map(({ k, g }) => g < 0 ? `${S(k)}${rule.has(k) ? " *" : ""}` : S(G3[g]))],
    widths: [5, 12, ...(s.showM ? mHead(s.m3).map(() => 22) : []), ...(s.showG ? [10] : []), 11, ...kc.map(() => 15)],
    rows: roots.map((r, i) => [String(i + 1), rootLabel(r, S), ...(s.showM ? mCells(r, lang, s.m3) : []), ...(s.showG ? [S(GANA[r.g - 1] ?? "")] : []), S(PADA[r.pada]),
      ...kc.map(({ k, g }) => krtCell(r.k[k], k, g, S))]),
    ck: [...fixed.map(() => undefined), ...kc.map(({ k }) => k)],
  };
}

// ═══ सर्वलकारसारणी: every lakāra in one sheet, one row per root (and voice); any of the 54 cells can be picked ═══
const SHORT_P = ["प्र", "म", "उ"]; const SHORT_N = ["एक", "द्वि", "बहु"];
const cellId = (L: string, i: number) => `${L}:${i}`;
type WideState = { pick: string[]; krts: string[]; voices: Voice[]; showM: boolean; showG: boolean; m3?: boolean; lg?: boolean };
type WideRow = { key: string; r: SaraniRoot; v: Voice; first: boolean };
const WIDE_KEY = "rupa-sarani-wide-v1";
function loadWide(d: SaraniData): WideState {
  const all = d.lak.flatMap(([L]) => [...Array(9).keys()].map(i => cellId(L, i)));
  const base: WideState = { pick: all, krts: [], voices: ["P", "A"], showM: true, showG: false, lg: true };
  try {
    const saved = JSON.parse(localStorage.getItem(WIDE_KEY) || "null");
    if (saved && Array.isArray(saved.pick)) return { ...base, ...saved, pick: saved.pick.filter((x: string) => all.includes(x)) };
  } catch { /* storage unavailable */ }
  return base;
}
/** the picked cells, in table order */
const wideCols = (d: SaraniData, s: WideState) => d.lak.flatMap(([L]) => [...Array(9).keys()].filter(i => s.pick.includes(cellId(L, i))).map(i => ({ L, i })));

function wideRows(d: SaraniData, roots: SaraniRoot[], s: WideState): WideRow[] {
  const cols = wideCols(d, s); const out: WideRow[] = [];
  for (const r of roots) {
    let first = true;
    for (const v of ["P", "A"] as Voice[]) {
      if (!s.voices.includes(v) || !r.t[v]) continue;
      const has = cols.some(({ L, i }) => r.t[v]?.[L]?.[i]) || (first && s.krts.some(k => r.k[k]));
      if (!has) continue;
      out.push({ key: `${r.id}|${v}`, r, v, first }); first = false;
    }
  }
  return out;
}
function wideTable(d: SaraniData, rows: WideRow[], s: WideState, S: (t: string) => string, lang: string): Table {
  const cols = wideCols(d, s);
  const kcols = d.krt.filter(k => s.krts.includes(k[0]));
  const fixed = ["#", S("धातुः"), ...(s.showM ? mHead(s.m3) : []), ...(s.showG ? [S("गणः")] : []), S("पदम्")];
  const groups: [string, number][] = [["", fixed.length]];
  for (const [L, sa, en] of d.lak) { const n = cols.filter(c => c.L === L).length; if (n) groups.push([`${S(sa)} · ${en}`, n]); }
  const kc = krtCols(kcols.map(k => k[0]), s.lg);
  if (kcols.length && s.lg) for (const [k] of kcols) groups.push([S(k), ADJ.has(k) ? 3 : 1]);
  else if (kcols.length) groups.push([`${S("कृदन्तानि")} · participles`, kcols.length]);
  return {
    title: "सर्वलकारसारणी · All tenses in one sheet", freeze: 2, groups,
    head: [...fixed, ...cols.map(({ i }) => S(`${SHORT_P[Math.floor(i / 3)]}·${SHORT_N[i % 3]}`)), ...kc.map(({ k, g }) => g < 0 ? `${S(k)}${kcols.find(x => x[0] === k)?.[3] ? " *" : ""}` : S(G3[g]))],
    widths: [5, 12, ...(s.showM ? mHead(s.m3).map(() => 22) : []), ...(s.showG ? [10] : []), 12, ...cols.map(() => 15), ...kc.map(() => 15)],
    rows: rows.map((x, n) => [String(n + 1), rootLabel(x.r, S), ...(s.showM ? mCells(x.r, lang, s.m3) : []), ...(s.showG ? [S(GANA[x.r.g - 1] ?? "")] : []),
      S(VOICE[x.v][0]), ...cols.map(({ L, i }) => S(x.r.t[x.v]?.[L]?.[i] ?? "")),
      ...kc.map(({ k, g }) => krtCell(x.first ? x.r.k[k] : undefined, k, g, S))]),
    ck: [...fixed.map(() => undefined), ...cols.map(() => undefined), ...kc.map(({ k }) => k)],
  };
}

/** the tick-grid: lakāras down, the nine person × number cells across */
const PickGrid: React.FC<{ d: SaraniData; pick: string[]; set: (p: string[]) => void; S: (t: string) => string }> = ({ d, pick, set, S }) => {
  const all = d.lak.flatMap(([L]) => [...Array(9).keys()].map(i => cellId(L, i)));
  const flip = (ids: string[]) => { const on = ids.every(x => pick.includes(x)); set(on ? pick.filter(x => !ids.includes(x)) : [...new Set([...pick, ...ids])]); };
  const rowIds = (L: string) => [...Array(9).keys()].map(i => cellId(L, i));
  const colIds = (i: number) => d.lak.map(([L]) => cellId(L, i));
  const st = (ids: string[]) => ids.every(x => pick.includes(x)) ? "on" : ids.some(x => pick.includes(x)) ? "some" : "";
  const preset = (label: string, ids: string[]) => <button type="button" className="ks-tag" onClick={() => set(ids)}>{label}</button>;
  return (
    <div className="rs-pick">
      <div className="rs-presets">
        <small>Quick picks</small>
        {preset("सर्वम् · all 54", all)}
        {preset("रिक्तम् · clear", [])}
        {preset("प्र·एक of every tense", colIds(0))}
        {preset("एकवचनानि · singulars", d.lak.flatMap(([L]) => [0, 3, 6].map(i => cellId(L, i))))}
        {preset("प्रथमपुरुषः · 3rd person", d.lak.flatMap(([L]) => [0, 1, 2].map(i => cellId(L, i))))}
      </div>
      <div className="rs-gridwrap">
        <table className="rs-grid">
          <thead>
            <tr><th rowSpan={2}><button type="button" className={`rs-c ${st(all)}`} onClick={() => flip(all)} title="Everything on / off">✓</button></th>
              {PERS.map(([sa, en]) => <th key={sa} colSpan={3} title={en}>{S(sa)}</th>)}</tr>
            <tr>{[...Array(9).keys()].map(i => <th key={i}><button type="button" className={`rs-h ${st(colIds(i))}`} onClick={() => flip(colIds(i))}
              title={`${PERS[Math.floor(i / 3)][1]} ${NUMS[i % 3][2]} in every tense`}>{S(SHORT_N[i % 3])}</button></th>)}</tr>
          </thead>
          <tbody>{d.lak.map(([L, sa, en]) => (
            <tr key={L}>
              <th><button type="button" className={`rs-h ${st(rowIds(L))}`} onClick={() => flip(rowIds(L))} title={`${en}: all nine on / off`}>{S(sa)}</button></th>
              {[...Array(9).keys()].map(i => {
                const id = cellId(L, i); const on = pick.includes(id);
                return <td key={i} className={i % 3 === 0 ? "pstart" : ""}><button type="button" className={`rs-c ${on ? "on" : ""}`} aria-pressed={on} onClick={() => flip([id])}
                  aria-label={`${sa} ${PERS[Math.floor(i / 3)][0]} ${NUMS[i % 3][0]}`} title={`${sa} · ${PERS[Math.floor(i / 3)][1]} ${NUMS[i % 3][2]}`}>{on ? "✓" : ""}</button></td>;
              })}
            </tr>))}
          </tbody>
        </table>
      </div>
      <small className="rs-picknote">Tap a box for one form, a tense name for its whole row, एक / द्वि / बहु for that column in every tense. Your choice is remembered on this device.</small>
    </div>);
};

// ═══ the component ═══
/** start: which table opens first · everyday: start with the 126 everyday roots · deva: "Auto" script means Devanāgarī (learning pages) */
type Tab = "all" | "tin" | "krt";
type Scope = "ev" | "roots" | "up" | "all";
export const RupaSarani: React.FC<{ start?: Tab; everyday?: boolean; deva?: boolean }> = ({ start = "all", everyday = false, deva = false }) => {
  const Sd = useSaDeva(); const Sa = useSa(); const lang = useLang();
  const S0 = deva ? Sd : Sa;
  const S = (t: string) => S0(t);
  const [d, setD] = useState<SaraniData | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => { loadSarani().then(setD, e => setErr(String(e?.message || e))); }, []);

  const [tab, setTab] = useState<Tab>(start);
  const [scope, setScope] = useState<Scope>(everyday ? "ev" : "all");
  const [ganas, setGanas] = useState<number[]>([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  const [q, setQ] = useState("");
  const [hiddenBy, setHiddenBy] = useState<Record<Tab, string[]>>({ all: [], tin: [], krt: [] });
  const hidden = hiddenBy[tab];
  const setHidden = (f: (h: string[]) => string[]) => setHiddenBy(h => ({ ...h, [tab]: f(h[tab]) }));
  const [limit, setLimit] = useState(PAGE);
  const [tin, setTin] = useState<TinState>({ ...TIN_ALL, lak: ["lat"] });
  const [krt, setKrt] = useState<KrtState>({ krts: ["क्त्वा", "ल्यप्", "तुमुन्", "शतृ", "शानच्", "क्त", "क्तवतु", "तव्यत्", "अनीयर्"], showM: true, showG: false, lg: true });
  const [decl, setDecl] = useState<{ id: string; k: string; title: string; sub: string } | null>(null);
  const [wide, setWideRaw] = useState<WideState | null>(null);
  const setWide = (f: (w: WideState) => WideState) => setWideRaw(w => {
    if (!w) return w; const n = f(w);
    try { localStorage.setItem(WIDE_KEY, JSON.stringify(n)); } catch { /* storage unavailable */ }
    return n;
  });
  useEffect(() => { if (d && !wide) setWideRaw(loadWide(d)); }, [d, wide]);
  const [showControls, setShowControls] = useState(true);
  const [full, setFull] = useState(false);            // the table alone, filling the screen
  useEffect(() => {
    if (!full) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setFull(false); };
    document.addEventListener("keydown", esc); document.body.classList.add("rs-noscroll");
    return () => { document.removeEventListener("keydown", esc); document.body.classList.remove("rs-noscroll"); };
  }, [full]);
  useEffect(() => { setLimit(PAGE); }, [tab, scope, ganas, q, tin, krt, wide]);

  const roots = useMemo(() => {
    if (!d) return [];
    const needle = q.trim().toLowerCase();
    return d.roots.filter(r => (scope === "all" || (scope === "ev" ? r.ev : scope === "up" ? r.up : !r.up)) && ganas.includes(r.g) && (!needle || [r.w, r.cit, r.iast, r.m.en, r.m.hi, r.m.te,
      ...Object.values(r.k).map(k => k[0]), ...Object.values(r.t).flatMap(t => Object.values(t ?? {}).flat())].join(" ").toLowerCase().includes(needle)));
  }, [d, scope, ganas, q]);

  const tinR = useMemo(() => d ? tinRows(d, roots, tin).filter(x => !hidden.includes(x.key)) : [], [d, roots, tin, hidden]);
  const krtR = useMemo(() => roots.filter(r => !hidden.includes(r.id) && krt.krts.some(k => r.k[k])), [roots, krt, hidden]);
  const wideR = useMemo(() => d && wide ? wideRows(d, roots, wide).filter(x => !hidden.includes(x.key)) : [], [d, roots, wide, hidden]);

  if (!d || !wide) return <p className="ks-note-plain" role={err ? "alert" : "status"}>{err || "सारणी आनीयते… · Loading the tables…"}</p>;

  const allKrt = d.krt.map(k => k[0]);
  const viewTable = () => tab === "all" ? wideTable(d, wideR, wide, S, lang) : tab === "tin" ? tinTable(d, tinR, tin, S, lang) : krtTable(d, krtR, krt, S, lang);
  const allCells = d.lak.flatMap(([L]) => [...Array(9).keys()].map(i => cellId(L, i)));
  const fullWide = () => wideTable(d, wideRows(d, d.roots, { pick: allCells, krts: [], voices: ["P", "A"], showM: true, showG: true, m3: true }), { pick: allCells, krts: [], voices: ["P", "A"], showM: true, showG: true, m3: true }, S, lang);
  const fullTin = () => tinTable(d, tinRows(d, d.roots, TIN_ALL), { ...TIN_ALL, m3: true }, S, lang);
  const fullKrt = () => krtTable(d, d.roots.filter(r => Object.keys(r.k).length), { krts: allKrt, showM: true, showG: true, m3: true, lg: true }, S, lang);
  const note = "Sanskrit in the currently selected script · ‘a / b’ = both forms are correct · * formed by rule; check usage before use";
  const stamp = new Date().toISOString().slice(0, 10);

  const view = viewTable();
  const nFixed = view.groups[0][1];
  const shown = view.rows.slice(0, limit);
  const rowKeys = tab === "all" ? wideR.map(x => x.key) : tab === "tin" ? tinR.map(x => x.key) : krtR.map(r => r.id);
  const sheetName = { all: "All tenses", tin: "Tinanta", krt: "Krdanta" }[tab];

  return (
    <div className={`rs ${full ? "rs-full" : ""}`}>
      <div className="rs-fullbar">
        <button type="button" className="ks-list-toggle" onClick={() => setFull(f => !f)} aria-pressed={full}
          title={full ? "Back to the page (Esc)" : "Show only the table, using the whole screen"}>{full ? "✕ पूर्वरूपम् · Exit full screen" : "⛶ पूर्णपटलम् · Full screen"}</button>
      </div>
      <div className="ks-tabs rs-tabs" role="tablist">
        <button role="tab" aria-selected={tab === "all"} className={tab === "all" ? "on" : ""} onClick={() => setTab("all")}>{S("सर्वलकारसारणी")} · All tenses in one sheet</button>
        <button role="tab" aria-selected={tab === "tin"} className={tab === "tin" ? "on" : ""} onClick={() => setTab("tin")}>{S("तिङन्तसारणी")} · Tiṅanta table</button>
        <button role="tab" aria-selected={tab === "krt"} className={tab === "krt" ? "on" : ""} onClick={() => setTab("krt")}>{S("कृदन्तसारणी")} · Kṛdanta table</button>
      </div>

      <div className="rs-panel">
        <div className="rs-panelhead">
          <b>{S("दर्शयतु / गोपयतु")} · Show / hide</b>
          <button type="button" className="un-link" onClick={() => setShowControls(c => !c)} aria-expanded={showControls}>{showControls ? "hide options ▲" : "show options ▼"}</button>
        </div>
        {showControls && <>
          <p className="rs-sub">Rows</p>
          <Chips label="धातवः · verbs" items={([
            ["ev", "दैनन्दिनाः", "everyday", d.roots.filter(r => r.ev).length],
            ["roots", "धातवः", "all roots", d.roots.filter(r => !r.up).length],
            ["up", "सोपसर्गाः", "with prefixes", d.roots.filter(r => r.up).length],
            ["all", "सर्वे", "everything", d.roots.length],
          ] as [Scope, string, string, number][]).map(([k, sa, en, n]) => ({ key: k, sa: `${S(sa)} · ${en} (${n})`, on: scope === k, flip: () => setScope(k) }))} />
          <Chips label="गणाः · classes" all={() => setGanas([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])}
            items={GANA.map((g, i) => ({ key: g, sa: `${i + 1} ${S(g)}`, on: ganas.includes(i + 1), flip: () => setGanas(x => toggle(x, i + 1)) }))} />
          {tab === "tin" && <>
            <Chips label="लकाराः · tenses" all={() => setTin(s => ({ ...s, lak: TIN_ALL.lak }))}
              items={d.lak.map(([k, sa, en]) => ({ key: k, sa: S(sa), en, on: tin.lak.includes(k), flip: () => setTin(s => ({ ...s, lak: toggle(s.lak, k) })) }))} />
            <Chips label="पदम् · voice" items={(["P", "A"] as Voice[]).map(v => ({ key: v, sa: S(VOICE[v][0]), on: tin.voices.includes(v), flip: () => setTin(s => ({ ...s, voices: toggle(s.voices, v) })) }))} />
            <Chips label="क्रमः · order" items={[
              { key: "r", sa: `${S("धातुक्रमेण")} · root by root`, on: !tin.byLak, flip: () => setTin(s => ({ ...s, byLak: false })) },
              { key: "l", sa: `${S("लकारक्रमेण")} · tense by tense`, on: tin.byLak, flip: () => setTin(s => ({ ...s, byLak: true })) },
            ]} />
          </>}
          {tab === "all" && <Chips label="पदम् · voice" items={(["P", "A"] as Voice[]).map(v => ({ key: v, sa: S(VOICE[v][0]), on: wide.voices.includes(v), flip: () => setWide(w => ({ ...w, voices: toggle(w.voices, v) })) }))} />}
          <p className="rs-sub">Columns</p>
          {tab === "all" ? <>
            <PickGrid d={d} pick={wide.pick} set={p => setWide(w => ({ ...w, pick: p }))} S={S} />
            <Chips label="कृदन्तानि · add" items={d.krt.map(([k, , en, rule]) => ({ key: k, sa: S(k) + (rule ? "*" : ""), en, on: wide.krts.includes(k), flip: () => setWide(w => ({ ...w, krts: toggle(w.krts, k) })) }))}
              all={() => setWide(w => ({ ...w, krts: w.krts.length ? [] : allKrt }))} />
            <Chips label="अन्यत् · other" items={[
              { key: "m", sa: "अर्थः · meaning", on: wide.showM, flip: () => setWide(w => ({ ...w, showM: !w.showM })) },
              { key: "g", sa: `${S("गणः")} · class name`, on: wide.showG, flip: () => setWide(w => ({ ...w, showG: !w.showG })) },
              { key: "lg", sa: `${S("लिङ्गानि")} · पुं · स्त्री · नपुं`, en: "Masculine, feminine and neuter of each participle", on: !!wide.lg, flip: () => setWide(w => ({ ...w, lg: !w.lg })) },
            ]} />
          </> : tab === "tin" ? <>
            <Chips label="पुरुषाः · persons" items={PERS.map(([sa, en], i) => ({ key: sa, sa: S(sa), en, on: tin.pers.includes(i), flip: () => setTin(s => ({ ...s, pers: toggle(s.pers, i).sort() })) }))} />
            <Chips label="वचनानि · numbers" items={NUMS.map(([sa, , en], i) => ({ key: sa, sa: S(sa), en, on: tin.nums.includes(i), flip: () => setTin(s => ({ ...s, nums: toggle(s.nums, i).sort() })) }))} />
            <Chips label="अन्यत् · other" items={[
              { key: "m", sa: "अर्थः · meaning", on: tin.showM, flip: () => setTin(s => ({ ...s, showM: !s.showM })) },
              { key: "g", sa: `${S("गणः")} · class name`, on: tin.showG, flip: () => setTin(s => ({ ...s, showG: !s.showG })) },
            ]} />
          </> : <>
            <Chips label="वर्गाः · groups" items={GROUPS.map(([g, sa, en]) => {
              const ks = d.krt.filter(k => k[1] === g).map(k => k[0]);
              const on = ks.every(k => krt.krts.includes(k));
              return { key: g, sa: S(sa), en, on, flip: () => setKrt(s => ({ ...s, krts: on ? s.krts.filter(k => !ks.includes(k)) : [...new Set([...s.krts, ...ks])] })) };
            })} all={() => setKrt(s => ({ ...s, krts: allKrt }))} />
            <Chips label="कृदन्तानि · each" items={d.krt.map(([k, , en, rule]) => ({ key: k, sa: S(k) + (rule ? "*" : ""), en, on: krt.krts.includes(k), flip: () => setKrt(s => ({ ...s, krts: toggle(s.krts, k) })) }))} />
            <Chips label="अन्यत् · other" items={[
              { key: "m", sa: "अर्थः · meaning", on: krt.showM, flip: () => setKrt(s => ({ ...s, showM: !s.showM })) },
              { key: "g", sa: `${S("गणः")} · class name`, on: krt.showG, flip: () => setKrt(s => ({ ...s, showG: !s.showG })) },
              { key: "lg", sa: `${S("लिङ्गानि")} · पुं · स्त्री · नपुं`, en: "Masculine, feminine and neuter of each participle", on: !!krt.lg, flip: () => setKrt(s => ({ ...s, lg: !s.lg })) },
            ]} />
          </>}
        </>}
      </div>

      <div className="rs-bar">
        <input className="sp-f-search rs-search" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Search a root, a meaning or any form: गम्, go, गच्छति…" aria-label="Search the table" />
        <div className="rs-dl">
          <span>PDF</span>
          <button type="button" className="ks-list-toggle" onClick={() => printTable(view, `${note} · this view`)} title="The table as shown now (choose ‘Save as PDF’ in the print window)">⬇ this view</button>
          <button type="button" className="ks-list-toggle" onClick={() => printTable(tab === "krt" ? fullKrt() : fullTin(), `${note} · full table`)} title={tab === "all" ? "Every root and tense, one row per tense so that it fits the page (long: choose ‘Save as PDF’)" : "Every root, every column (long: choose ‘Save as PDF’)"}>⬇ full</button>
          <span>Excel</span>
          <button type="button" className="ks-list-toggle" onClick={() => downloadXlsx(`${sheetName.toLowerCase().replace(" ", "-")}-view-${stamp}`, [toSheet(view, sheetName)])} title="The table as shown now">⬇ this view</button>
          <button type="button" className="ks-list-toggle" onClick={() => downloadXlsx(`rupa-sarani-full-${stamp}`, [toSheet(fullWide(), "All tenses"), toSheet(fullTin(), "Tinanta"), toSheet(fullKrt(), "Krdanta")])} title="Every root and column — three sheets: all tenses in one, tense by tense, kṛdantas">⬇ full (all sheets)</button>
        </div>
      </div>

      <p className="rs-count">
        <b>{view.rows.length}</b> rows{tab === "all" && view.head.length === nFixed ? " — tick some forms above" : ""} · {view.head.length - nFixed} form columns
        {hidden.length > 0 && <> · {hidden.length} hidden <button type="button" className="un-link" onClick={() => setHidden(() => [])}>show again</button></>}
        {view.ck?.some(Boolean) && <> · tap a participle for all its forms in every gender</>}
        {(tab === "krt" ? krt.krts : tab === "all" ? wide.krts : []).some(k => d.krt.find(x => x[0] === k)?.[3]) && <> · * formed by rule; not every form is in use</>}
      </p>

      <div className="ks-table-wrap rs-wrap">
        <table className="ks-karaka rs-table">
          <thead>
            <tr className="rs-groups">{view.groups.map(([g, n], i) => <th key={i} colSpan={n + (i === 0 ? 1 : 0)}>{g}</th>)}</tr>
            <tr><th className="rs-x" aria-label="hide" />{view.head.map((h, i) => <th key={i} className={i === 1 ? "rs-root" : i >= nFixed ? "rs-fh" : "rs-fx"}>{h}</th>)}</tr>
          </thead>
          <tbody>{shown.map((r, n) => {
            const prev = n > 0 && shown[n - 1][1] === r[1];
            return (
              <tr key={rowKeys[n]} className={prev ? "rs-cont" : "rs-first"}>
                <td className="rs-x"><button type="button" onClick={() => setHidden(h => [...h, rowKeys[n]])} title="Hide this row" aria-label="Hide this row">×</button></td>
                {r.map((c, i) => {
                  const k = view.ck?.[i];
                  const rid = rowKeys[n].split("|")[0];
                  const open = k && c ? () => setDecl({ id: rid, k, title: (d.roots.find(x => x.id === rid)?.k[k]?.[0] ?? c).split(" / ")[0], sub: `${r[1]} + ${k}` }) : undefined;
                  return <td key={i} className={`${i === 0 ? "rs-n" : i === 1 ? "rs-root" : i >= nFixed ? "ks-l-sa rs-form" : "rs-fx"}${open ? " rs-lg" : ""}`} dir="auto"
                    onClick={open} title={open ? "Tap: every form in every gender" : undefined}>{c}</td>;
                })}
              </tr>);
          })}</tbody>
        </table>
      </div>
      {decl && <DeclPanel fileId={decl.id} entry={decl.k} title={decl.title} sub={decl.sub} S={S} onClose={() => setDecl(null)} />}
      {!view.rows.length && <p className="ks-note-plain">Nothing to show — switch on a tense, a voice or a column above{q ? `, or change “${q}”` : ""}.</p>}
      {view.rows.length > limit && <div className="rs-more">
        <button type="button" className="ks-list-toggle" onClick={() => setLimit(l => l + PAGE * 2)}>Show {Math.min(PAGE * 2, view.rows.length - limit)} more</button>
        <button type="button" className="un-link" onClick={() => setLimit(view.rows.length)}>show all {view.rows.length}</button>
      </div>}
    </div>);
};

export default RupaSarani;
