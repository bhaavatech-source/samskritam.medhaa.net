// ═══════════════════════════════════════════════════════════════
//  kosha/Kosha.tsx — the reference books behind the game
//  शब्दकोशः (words + declensions), धातुकोशः (verbs + kṛdantas),
//  वाक्यकोशः (sentences + avyayas), दोषसूचनाः (all flags).
//  Every form and meaning has a ⚑ to report a mistake.
// ═══════════════════════════════════════════════════════════════
import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  WORDS, GRAMMAR, loadDhatu400Data, SENTENCES, AVYAYA, AVYAYA_CATS, ERRORS, LANGS, VIBHAKTI, VIBHAKTI_EN, VACANA, PURUSHA, LAKARA, LAKARA_ORDER, LAKARA_INFO, wordKind, shabdaName,
  wordMeaning, avyayaMeaning, sentMeaning, sentRoman, VACANA_EN, type Word, type Avyaya,
  type Dhatu400, type Dhatu400Conjugation, type Dhatu400Krt, type Dhatu400KrtForm, type UpasargaCombo,
} from "../data";
import { FlagButton, Review } from "../FlagUI";
import { romanize } from "../i18n/roman";

/** the meaning read aloud in Latin letters, under a meaning in a non-Latin script */
/** a reading in a table cell: shown only when readings are switched on */
export const RomS: React.FC<{ t: string; l: string }> = ({ t, l }) => { const on = useReadings(); const r = on ? romanize(t, l) : ""; return r ? <i className="ks-roman-s" dir="ltr">{r}</i> : null; };
/** the reading under a main meaning: a small "Aa" chip until tapped; tapping the reading hides it again (for every meaning) */
export const Rom: React.FC<{ t: string }> = ({ t }) => {
  const on = useReadings();
  if (!t) return null;
  return on
    ? <p className="ks-roman" lang="und-Latn" dir="ltr" onClick={() => setReadings(false)} title="Hide readings">{t}</p>
    : <button className="ks-roman-btn" onClick={() => setReadings(true)} title="Show how to read it in Latin letters" aria-label="Show reading">Aa</button>;
};
import { nounGloss, caseRole } from "../i18n/forms";
import { flagsCSV, importFlags, ISSUES, OK, removeFlag, saveFile, useFlags, type FlagKind } from "../flags";
import { useLang, useReadings, setReadings } from "../settings";
import { speak } from "../speech";
import { sa, useSa } from "../i18n/script";
import { UpasargaForRoot, ComboCard, comboLabel, comboSearch, rootKey, PREFIX_BY_ROOT, CAT } from "./Upasarga";
import { RupaHub, takeUnadiRequest } from "./Unadi";
import { loadRupaTable, slpForms, KRT_SUFFIXES, type RupaTable } from "./RupaNirmana";
import { SambhashanamLink } from "../speak/Sambhashanam";
import "./kosha.css";
import { PlayLink } from "../play/Play";
import { FormFinder } from "../search/FormFinder";
import { orderForms } from "../i18n/formOrder";
import { useLinga, LingaNoms, DeclPanel, type LingaFile } from "./Linga";

/** the id after the view in the address (#verbs/MDH-272 → MDH-272), as left by a search result */
const hashId = (): string | null => { try { return decodeURIComponent(location.hash.slice(1).split("/")[1] ?? "") || null; } catch { return null; } };

const searchTokens = (text: string) => text.toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);
const foldSearchDiacritics = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
function searchScore(text: string, query: string) {
  const queryOptions = [
    { terms: searchTokens(query), folded: false },
    { terms: searchTokens(sa(query, "iast")), folded: false },
    { terms: searchTokens(foldSearchDiacritics(sa(query, "iast"))), folded: true },
  ];
  const candidateTokens = [
    ...searchTokens(text),
    ...searchTokens(sa(text, "iast")),
  ];
  const foldedCandidateTokens = searchTokens(foldSearchDiacritics(sa(text, "iast")));
  for (const { terms, folded } of queryOptions) {
    if (!terms.length) continue;
    const candidates = folded ? foldedCandidateTokens : candidateTokens;
    if (terms.every(term => candidates.includes(term))) return folded ? 1 : 2;
    if (terms.every(term => candidates.some(word => word.startsWith(term)))) return 1;
  }
  return 0;
}

// ── shared list + detail layout ────────────────────────────────
export function ListDetail<T>({ items, idOf, kind, label, search, detail, placeholder, initial, listHidden, toggleList, listLabel = "list", above }: {
  items: T[]; idOf: (x: T) => string; kind: FlagKind; label: (x: T) => React.ReactNode;
  search: (x: T) => string; detail: (x: T) => React.ReactNode; placeholder: string; initial?: string | null;
  listHidden?: boolean; toggleList?: () => void; listLabel?: string;
  /** shown above the list for the current query; it may report the ids it found (they join the list) and select one */
  above?: (q: string, found: (ids: string[]) => void, select: (id: string) => void) => React.ReactNode;
}) {
  const { flags } = useFlags();
  const generatedListId = useId();
  const [localListHidden, setLocalListHidden] = useState(false);
  const [q, setQ] = useState("");
  const [only, setOnly] = useState(false);
  const [sel, setSel] = useState<string | null>(initial ?? null);
  const [found, setFound] = useState<string[]>([]);
  const listRef = useRef<HTMLDivElement>(null);
  const isListHidden = listHidden ?? localListHidden;
  const onToggleList = toggleList ?? (() => setLocalListHidden(hidden => !hidden));
  useEffect(() => { if (initial) listRef.current?.querySelector(".on")?.scrollIntoView({ block: "nearest" }); }, [initial]);
  const flaggedIds = useMemo(() => new Set(flags.filter(f => f.kind === kind).map(f => f.id)), [flags, kind]);
  const foundSet = useMemo(() => new Set(found), [found]);
  const list = items.map((item, index) => ({ item, index, score: q ? searchScore(search(item), q.trim()) : 0 }))
    .filter(({ item, score }) => (!q || foundSet.has(idOf(item)) || score > 0) && (!only || flaggedIds.has(idOf(item))))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(({ item }) => item);
  const selected = items.find(x => idOf(x) === sel);
  const cur = (selected && list.includes(selected) ? selected : undefined) ?? list[0] ?? items[0];
  return (
    <>
      <div className="ks-tools">
        <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={placeholder} aria-label="Search" />
        <label className="ks-only"><input type="checkbox" checked={only} onChange={e => setOnly(e.target.checked)} /> ⚑ only flagged</label>
        <span className="ks-count">{list.length} / {items.length}</span>
        <button type="button" className="ks-list-toggle" aria-expanded={!isListHidden} aria-controls={generatedListId} onClick={onToggleList}>
          {isListHidden ? `Show ${listLabel}` : `Hide ${listLabel}`}
        </button>
      </div>
      {above?.(q, setFound, setSel)}
      <div className={`ks-body${isListHidden ? " ks-body-list-hidden" : ""}`}>
        <div className="ks-list" id={generatedListId} role="listbox" ref={listRef}>
          {list.map(x => (
            <button key={idOf(x)} role="option" aria-selected={cur === x} className={cur === x ? "on" : ""} onClick={() => setSel(idOf(x))}>
              {label(x)}{flaggedIds.has(idOf(x)) && <span className="ks-flagdot">⚑</span>}
            </button>
          ))}
          {!list.length && <p className="ks-none">Nothing matches.</p>}
        </div>
        <div className="ks-detail">{cur ? detail(cur) : null}</div>
      </div>
    </>
  );
}

export const Tabs: React.FC<{ tabs: [string, string][]; on: string; set: (k: string) => void }> = ({ tabs, on, set }) => (
  <div className="ks-tabs">{tabs.map(([k, v]) => <button key={k} className={k === on ? "on" : ""} onClick={() => set(k)}>{v}</button>)}</div>
);
export const Speak: React.FC<{ t: string }> = ({ t }) => <button className="ks-speak" onClick={() => speak(t)} aria-label={`Listen: ${t}`}>🔊</button>;
const Pill: React.FC<{ k: string }> = ({ k }) => <span className={`ks-pill ks-pill-${k}`}>{k}</span>;

// ── शब्दकोशः ───────────────────────────────────────────────────
const WordDetail: React.FC<{ w: Word }> = ({ w }) => {
  const lang = useLang();
  const S = useSa();
  const [pdfError, setPdfError] = useState<string | null>(null);
  const langs = Object.keys(LANGS).filter(k => w.m?.[k]?.[0]);
  const downloadPdf = () => {
    try {
      openReferencePdf("शब्दकोशः · Noun Book", [wordPdfEntry(w, S)],
        "English and Hindi meanings · Sanskrit in the currently selected script", [wordDeclensionPdfTable(w, S)]);
      setPdfError(null);
    } catch (error) {
      setPdfError(error instanceof Error ? error.message : String(error));
    }
  };
  return (
    <div className="ks-card">
      <div className="ks-head">
        <h3>{S(w.w)}</h3><Speak t={w.w} />
        <span className="ks-sub"><b className="ks-kind">{S(shabdaName(w)[0])}</b> · {shabdaName(w)[1]} · {w.cat}</span>
        {w.cat !== "participle" && <PlayLink kind="w" id={w.id} />}
        <button type="button" className="ks-list-toggle" onClick={downloadPdf}>⬇ This Shabda + meanings (PDF)</button>
      </div>
      {pdfError && <p className="ks-note" role="alert">{pdfError}</p>}
      <p className="ks-count">PDF includes English and Hindi meanings with the complete declension table. Choose “Save as PDF” in the print dialog.</p>
      <p className="ks-main-meaning" dir="auto">{wordMeaning(w, lang)}</p>
      <Rom t={romanize(wordMeaning(w, lang), lang)} />
      <div className="ks-table-wrap">
        <table className="ks-table">
          <thead><tr><th>{S("विभक्तिः")}</th>{VACANA.map(v => <th key={v}>{S(v)}</th>)}</tr></thead>
          <tbody>
            {VIBHAKTI.map((vb, vi) => (
              <tr key={vb}>
                <th>{S(vb)}<small>{VIBHAKTI_EN[vi]}</small>{lang !== "en" && <small className="ks-role">{caseRole(lang, vi)}</small>}</th>
                {[0, 1, 2].map(n => {
                  const f = w.d[n]?.[vi];
                  if (!f) return <td key={n} className="ks-empty">—</td>;
                  const gl = nounGloss(w, vi, n, lang);
                  return (
                    <td key={n} className="ks-form">{vi === 7 && <span className="ks-he">{S("हे")} </span>}{S(f)}
                      <FlagButton t={{ kind: "word", id: w.id, field: `d:${vi},${n}`, value: f, where: `${w.w} — ${vb} ${VACANA[n]}` }} />
                      <span className="ks-gloss" dir="auto">{gl}<RomS t={gl} l={lang} /><Review t={{ kind: "word", id: w.id, field: `gloss:${lang}:d:${vi},${n}`, value: gl, where: `${w.w} — ${vb} ${VACANA[n]} — meaning (${LANGS[lang]})` }} /></span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="ks-note">🌐 The line under each form is its meaning in <b>{LANGS[lang]}</b>{lang === "en" ? "" : ", built from that language's case pattern"}.</p>
      {w.ch > 0 && <p className="ks-note rv-only">🔁 {w.ch} forms in this table were regenerated with the Pāṇinian engine and differ from the old table — please check them first.</p>}
      <h4>सर्वभाषासु अर्थाः · Meaning in every language <small className="rv-only">(label = source; <b>draft</b> needs the most checking)</small></h4>
      <div className="ks-meanings">
        {langs.map(k => (
          <div key={k} className={k === lang ? "on" : ""}>
            <b>{LANGS[k]}</b><span>{w.m[k][0]}{romanize(w.m[k][0], k) && <i className="ks-roman-s">{romanize(w.m[k][0], k)}</i>}</span><Pill k={w.m[k][1]} />
            <Review t={{ kind: "word", id: w.id, field: "meaning:" + k, value: w.m[k][0], where: `${w.w} — meaning (${LANGS[k]})` }} />
          </div>
        ))}
      </div>
      {w.notes?.length > 0 && <p className="ks-note">{w.notes.join(" · ")}</p>}
      <p className="ks-id">{w.id}</p>
    </div>
  );
};
const GENDERS: [string, string, string][] = [["all", "सर्वे", "all"], ["m", "पुंलिङ्गाः", "masculine"], ["f", "स्त्रीलिङ्गाः", "feminine"], ["n", "नपुंसकलिङ्गाः", "neuter"]];
const ENDS: [string, string, string][] = [["all", "सर्वे", "all"], ["ac", "अजन्ताः", "vowel-ending"], ["hal", "हलन्ताः", "consonant-ending"]];
export const WordBook: React.FC = () => {
  const lang = useLang();
  const S = useSa();
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [g, setG] = useState("all");
  const [end, setEnd] = useState("all");
  const [pronounsOnly, setPronounsOnly] = useState(false);
  const [listHidden, setListHidden] = useState(false);
  const [start] = useState(() => hashId());   // #words/<id> opens that word
  const isHal = (w: Word) => w.w.endsWith("्");
  const matches = (w: Word, gg: string, ee: string, sarvanamaOnly: boolean) =>
    (gg === "all" || w.g === gg) && (ee === "all" || (ee === "hal") === isHal(w)) && (!sarvanamaOnly || w.cat === "pronoun");
  const items = WORDS.filter(w => matches(w, g, end, pronounsOnly));
  const count = (gg: string, ee: string, sarvanamaOnly = pronounsOnly) =>
    WORDS.filter(w => matches(w, gg, ee, sarvanamaOnly)).length;
  const downloadPdf = () => {
    const entries = WORDS.map(w => wordPdfEntry(w, S));
    const declensions = WORDS.map(w => wordDeclensionPdfTable(w, S));
    try {
      openReferencePdf("शब्दकोशः · Noun Book", entries,
        "Complete word list with declension tables · English and Hindi meanings · Sanskrit in the currently selected script",
        declensions);
      setPdfError(null);
    } catch (error) {
      setPdfError(error instanceof Error ? error.message : String(error));
    }
  };
  return (
    <div className="ks">
      <KsTop title="शब्दकोशः" en="Noun Book" sub={`${WORDS.length} words with all their forms and meanings in ${Object.keys(LANGS).length - 1} languages.`} />
      <div className="ks-tools ks-export">
        <button type="button" className="ks-list-toggle" onClick={downloadPdf}>⬇ Full Shabda list + meanings (PDF)</button>
        <span className="ks-count">All words with full declensions and English/Hindi meanings · choose “Save as PDF” in the print dialog</span>
      </div>
      {pdfError && <p className="ks-note" role="alert">{pdfError}</p>}
      <div className="ks-chips gr-filter">
        {GENDERS.map(([k, sa, en]) => <button key={k} className={`ks-tag ${g === k ? "on" : ""}`} onClick={() => setG(k)} title={en}>{S(sa)} <small>({count(k, end)})</small></button>)}
        <button type="button" className={`ks-tag ${pronounsOnly ? "on" : ""}`} title="Pronouns only" onClick={() => {
          const enable = !pronounsOnly;
          setPronounsOnly(enable);
          if (enable) { setG("all"); setEnd("all"); }
        }}>{S("सर्वनामशब्दाः")} <small>({count("all", "all", true)})</small></button>
      </div>
      <div className="ks-chips gr-filter">{ENDS.map(([k, sa, en]) => <button key={k} className={`ks-tag ${end === k ? "on" : ""}`} onClick={() => setEnd(k)} title={en}>{S(sa)} <small>({count(g, k)})</small></button>)}</div>
      <ListDetail key={g + end} initial={start} items={items} idOf={w => w.id} kind="word" placeholder="Search a word or any form: राम, rāma, boy, रामेण…"
        listHidden={listHidden} toggleList={() => setListHidden(hidden => !hidden)} listLabel="shabda list"
        above={(q, found, select) => <FormFinder q={q} verbs={false} onIds={found} onWord={select} />}
        search={w => [w.w, w.iast, w.d[0]?.[0], ...Object.values(w.m ?? {}).map(m => m[0])].join(" ")}
        label={w => <><span className="ks-l-sa">{S(w.w)}</span><span className="ks-l-en">{wordMeaning(w, lang).split(";")[0]}</span><span className="ks-l-kind">{S(wordKind(w)[0])}</span>{w.ch > 0 && <span className="ks-l-ch" title="regenerated forms">🔁{w.ch}</span>}</>}
        detail={w => <WordDetail w={w} />} />
    </div>
  );
};

// ── धातुकोशः ───────────────────────────────────────────────────
type Dhatu400Mode = "kartari" | "atmanepada" | "karmani" | "bhave";
const UPASARGA_SLP: Record<string, string> = {
  "प्र": "pra", "परा": "parA", "अप": "apa", "सम्": "sam", "अनु": "anu", "अव": "ava",
  "निस्": "nis", "निर्": "nir", "दुस्": "dus", "दुर्": "dur", "वि": "vi", "आङ्": "AN",
  "नि": "ni", "अधि": "aDi", "अपि": "api", "अति": "ati", "सु": "su", "उद्": "ud",
  "अभि": "aBi", "प्रति": "prati", "परि": "pari", "उप": "upa",
};
const PrefixedKrtTable: React.FC<{ items: UpasargaCombo[]; root: Dhatu400 }> = ({ items, root }) => {
  const S = useSa();
  const [table, setTable] = useState<RupaTable | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    setError(false);
    loadRupaTable(root.dhatupatha.code).then(t => active && setTable(t)).catch(() => active && setError(true));
    return () => { active = false; };
  }, [root.dhatupatha.code]);
  if (!items.length) return null;
  if (error) return <p className="ks-note" role="alert">Prefixed कृत् forms could not be loaded.</p>;
  if (!table) return <p className="ks-note" role="status">Loading prefixed कृत् रूपाणि…</p>;
  const rows = items.map(c => {
    const key = c.u.map(u => UPASARGA_SLP[u] ?? u).join(",");
    const krt = table[key]?.k;
    if (!krt) return null;
    return <tbody key={c.id}>
      <tr><th colSpan={3} className="ks-l-sa">{S(c.w)} · {S([...c.u, c.d].join(" + "))}</th></tr>
      {KRT_SUFFIXES.filter(([suffix]) => krt[suffix]).map(([suffix, name, meaning]) => {
        const forms = slpForms(krt[suffix]);
        return <tr key={suffix}><th>{S(name)}</th><td className="ks-form">{forms.length ? S(forms[0]) : "—"}{forms.length > 1 && <span className="ks-alt"> / {forms.slice(1).map(S).join(" / ")}</span>}</td><td>{meaning}</td></tr>;
      })}
    </tbody>;
  }).filter(Boolean);
  if (!rows.length) return null;
  return <>
    <h4>उपसर्गयुक्तकृदन्तानि · Prefixed participles &amp; verbal nouns</h4>
    <div className="ks-table-wrap"><table className="ks-table ks-krt">
      <thead><tr><th>प्रत्ययः</th><th>रूपम्</th><th>अर्थः · English</th></tr></thead>
      {rows}
    </table></div>
  </>;
};
const PrefixedKrtForRoot: React.FC<{ root: Dhatu400 }> = ({ root }) => {
  const items = GRAMMAR.upasarga.combos.filter(c => rootKey(c.d, c.g) === rootKey(root.lemma, root.gana));
  return <PrefixedKrtTable items={items} root={root} />;
};
// ── roots with the same spelling: मन्थ् is 01.0044 मथिँ हिंसासङ्क्लेशनयोः, 01.0048 मन्थँ and 09.0047 मन्थँ विलोडने ──
/** spelling → its different Dhātupāṭha entries, in the order of the Dhātupāṭha (repeated records of one entry count once) */
const sameSpelling = (roots: Dhatu400[]): Map<string, Dhatu400[]> => {
  const by = new Map<string, Map<string, Dhatu400>>();
  roots.forEach(v => {
    const m = by.get(v.lemma) ?? by.set(v.lemma, new Map()).get(v.lemma)!;
    if (!m.has(v.dhatupatha.code)) m.set(v.dhatupatha.code, v);
  });
  return new Map([...by].map(([k, m]) => [k, [...m.values()].sort((a, b) => a.dhatupatha.code.localeCompare(b.dhatupatha.code))]));
};
const ganaName = (v: Dhatu400) => v.gana.split(" (")[0];

const Dhatu400Detail: React.FC<{ v: Dhatu400; krt?: Dhatu400Krt; twins?: Dhatu400[]; open?: (id: string) => void }> = ({ v, krt, twins = [], open }) => {
  const lang = useLang();
  const S = useSa();
  const [mode, setMode] = useState<Dhatu400Mode>("kartari");
  const [lk, setLk] = useState("lat");
  const [pdfError, setPdfError] = useState<string | null>(null);
  const choices: [Dhatu400Mode, string, Record<string, Dhatu400Conjugation> | undefined][] = [
    ["kartari", `कर्तरि · ${v.pada}`, v.lakara_conjugations],
    ["atmanepada", "आत्मनेपदम् · Atmanepada", v.lakara_conjugations_atmanepada],
    ["karmani", "कर्मणि · Passive", v.karmani_conjugations],
    ["bhave", "भावे · Impersonal", v.bhave_conjugations],
  ].filter((x): x is [Dhatu400Mode, string, Record<string, Dhatu400Conjugation>] => !!x[2]);
  const selected = choices.find(x => x[0] === mode) ?? choices[0];
  const forms = selected[2] || v.lakara_conjugations;
  const lakaras = LAKARA_ORDER.filter(x => forms[x]);
  const lakara = forms[lk] ? lk : lakaras[0];
  const grid = forms[lakara]?.conjugation_grid;
  const lakaraInfo = forms[lakara]?.lakara_meaning ?? LAKARA_INFO[lakara];
  const meaning = v.meanings[lang] || v.meanings.en || v.gloss_verb_en;
  const downloadPdf = () => {
    const entry: ReferencePdfEntry = {
      id: v.id,
      type: "धातुः · Root",
      headword: S(v.lemma),
      iast: v.iast,
      english: v.meanings.en || v.gloss_verb_en,
      hindi: v.meanings.hi || "",
      details: [S(v.gana), S(v.pada), S(v.transitivity), `${v.dhatupatha.code} · ${S(v.dhatupatha.aupadeshika)} · ${S(v.dhatupatha.artha)}`].join(" · "),
    };
    const formTables: ReferencePdfTable[] = choices.flatMap(([, modeLabel, modeForms]) =>
      modeForms ? LAKARA_ORDER.flatMap(lakaraKey => {
        const passive = modeLabel.startsWith("कर्मणि") || modeLabel.startsWith("भावे");
        const conjugation = modeForms[lakaraKey];
        if (!conjugation) return [];
        const grid = conjugation.conjugation_grid;
        const personKeys = ["prathama_purusha", "madhyama_purusha", "uttama_purusha"] as const;
        const numberKeys = ["ekavacana", "dvivacana", "bahuvacana"] as const;
        return [{
          title: `${modeLabel} · ${S(conjugation.lakara_name_sa || LAKARA[lakaraKey][0])} (${conjugation.lakara_name_en || LAKARA[lakaraKey][1]})`,
          headers: [S("पुरुषः"), ...VACANA.map(S)],
          rows: PURUSHA.map((person, personIndex) => [
            S(person),
            ...numberKeys.map(number => {
              const cell = grid[personKeys[personIndex]]?.[number];
              if (!cell?.form) return "—";
              const forms = orderForms([cell.form, ...(cell.variants ?? [])], { lakara: lakaraKey, gana: v.gana, root: v.lemma, passive }).map(S).join(" / ");
              const glosses = [
                cell.meanings?.en ? `English: ${cell.meanings.en}` : "",
                cell.meanings?.hi ? `हिन्दी: ${cell.meanings.hi}` : "",
              ].filter(Boolean);
              return glosses.length ? `${forms}\n${glosses.join("\n")}` : forms;
            }),
          ]),
        }];
      }) : [],
    );
    if (krt) {
      const krtRows = [...Object.entries(krt.krt_rupas), ...Object.entries(krt.restricted_krt)]
        .map(([suffix, form]) => [
          S(suffix),
          form.form ? [form.form, ...(form.variants ?? [])].map(S).join(" / ") : "—",
          form.meaning_en || form.status || form.note || "",
          form.attested_in_dictionary ? "in dictionary" : form.tier || form.status || "",
        ]);
      if (krtRows.length) formTables.push({
        title: "कृदन्तानि · Participles & verbal nouns",
        headers: ["प्रत्ययः", "रूपम्", "Meaning", "Source / status"],
        rows: krtRows,
      });
    }
    try {
      openReferencePdf("धातुकोशः · Dhātu Book", [entry], "English and Hindi meanings · Sanskrit in the currently selected script", formTables);
      setPdfError(null);
    } catch (error) {
      setPdfError(error instanceof Error ? error.message : String(error));
    }
  };
  return (
    <div className="ks-card">
      <div className="ks-head">
        <h3>{S(v.lemma)}</h3><Speak t={v.lemma} />
        <span className="ks-sub"><b className="ks-kind">{S([`${v.lemma} ${v.dhatupatha.artha ?? ""}`.trim(), v.gana, v.pada].filter(Boolean).join(" · "))}</b> · {S(v.transitivity)} · {v.iast} · {v.dhatupatha.code}</span>
        <PlayLink kind="d" id={v.id} />
        <button type="button" className="ks-list-toggle" onClick={downloadPdf}>Download this Dhātu PDF</button>
      </div>
      <p className="ks-main-meaning" dir="auto">{meaning} <span className="ks-artha">({v.dhatupatha.artha})</span></p>
      {twins.length > 1 && <nav className="ks-twins" aria-label="Roots with the same spelling">
        <h4>{S("समानरूपाः धातवः")} · {twins.length} roots are spelt {S(v.lemma)}</h4>
        <ul>{twins.map(t => {
          const here = t.dhatupatha.code === v.dhatupatha.code;
          return <li key={t.dhatupatha.code}><button type="button" aria-current={here || undefined} disabled={here} onClick={() => open?.(t.id)}>
            <b>{S(`${t.dhatupatha.aupadeshika} ${t.dhatupatha.artha}`)}</b>
            <span>{S(ganaName(t))} · {S(t.lakara_conjugations.lat?.conjugation_grid.prathama_purusha?.ekavacana?.form ?? "")} · {t.dhatupatha.code}</span>
            <span dir="auto">{t.meanings[lang] || t.meanings.en}</span></button></li>;
        })}</ul>
      </nav>}
      {pdfError && <p className="ks-note" role="alert">{pdfError}</p>}
      <h4>रूपाणि · Forms</h4>
      <div className="ks-chips">{choices.map(([key, label]) =>
        <button key={key} className={key === selected[0] ? "on" : ""} onClick={() => setMode(key)}>{label}</button>)}</div>
      <div className="ks-chips ks-chips-sm">{lakaras.map(x =>
        <button key={x} className={x === lakara ? "on" : ""} onClick={() => setLk(x)}>{LAKARA[x][0]} <small>{LAKARA[x][1]}</small></button>)}</div>
      {lakaraInfo && <p className="ks-lak-info"><b>{S(LAKARA[lakara][0])}</b> <span className="ks-lak-sutra">{S(lakaraInfo.sutra)}</span>
        <span className="ks-lak-meaning-sa">{S(lakaraInfo.sa)}</span>{lakaraInfo.en} <span className="ks-lak-term">{lakaraInfo.term}</span></p>}
      <div className="ks-table-wrap">
        <table className="ks-table">
          <thead><tr><th>{S("पुरुषः")}</th>{VACANA.map(n => <th key={n}>{S(n)}</th>)}</tr></thead>
          <tbody>{PURUSHA.map((person, pi) => {
            const personKey = (["prathama_purusha", "madhyama_purusha", "uttama_purusha"] as const)[pi];
            const personGrid = grid?.[personKey];
            return <tr key={person}><th>{S(person)}</th>{(["ekavacana", "dvivacana", "bahuvacana"] as const).map((number, ni) => {
              const cell = personGrid?.[number];
              if (!cell?.form) return <td key={number} className="ks-empty">—</td>;
              const gloss = cell.meanings?.[lang] || cell.meanings?.en || "";
              const alts = orderForms([cell.form, ...(cell.variants ?? [])], { lakara, gana: v.gana, root: v.lemma, passive: selected[0] === "karmani" || selected[0] === "bhave" });
              return <td key={number} className="ks-form">{S(alts[0])}{alts.length > 1 ? <span className="ks-alt"> / {alts.slice(1).map(S).join(" / ")}</span> : null}
                <FlagButton t={{ kind: "verb", id: v.id, field: `${selected[0]}:${lakara}:${pi},${ni}`, value: cell.form, where: `${v.lemma} — ${selected[1]} ${LAKARA[lakara][0]} ${person} ${VACANA[ni]}` }} />
                <span className="ks-gloss" dir="auto">{gloss}{gloss && <RomS t={gloss} l="en" />}</span>
              </td>;
            })}</tr>;
          })}</tbody>
        </table>
      </div>
      <UpasargaForRoot lemma={v.lemma} gana={v.gana} />
      <PrefixedKrtForRoot root={v} />
      {krt && <Dhatu400KrtTable r={krt} />}
      <p className="ks-id">{v.id}</p>
    </div>
  );
};
/** the nominative singular in each gender, when the declension file has this word (its first gender shows the table's form) */
const nomsOf = (f: LingaFile | null, suffix: string, form?: string): string[] | undefined => {
  const e = f?.[suffix]; if (!e || !form) return undefined;
  const g = (["m", "f", "n"] as const).map(k => e[k]?.[0]?.[0] ?? "");
  const firstG = g.find(Boolean) ?? "";
  return firstG.split(" / ").includes(form) ? g : undefined;
};
const Dhatu400KrtTable: React.FC<{ r: Dhatu400Krt }> = ({ r }) => {
  const S = useSa();
  const lf = useLinga(r.dhatu_id);
  const [decl, setDecl] = useState<string | null>(null);
  const forms = (entries: [string, Dhatu400KrtForm][]) => entries.map(([suffix, item]) => (
    <tr key={suffix}><th>{suffix}</th><td className="ks-form">{item.form ? <>{S(item.form)}{item.variants?.length ? <span className="ks-alt"> / {item.variants.map(x => S(x)).join(" / ")}</span> : null}
      {nomsOf(lf, suffix, item.form) && <div><LingaNoms g={nomsOf(lf, suffix, item.form)} S={S} onOpen={() => setDecl(suffix)} /></div>}
      <FlagButton t={{ kind: "krt", id: r.dhatu_id, field: suffix, value: item.form, where: `${r.lemma} + ${suffix}` }} /></> : "—"}</td>
      <td>{item.meaning_en || item.status || item.note || ""}</td><td className="rv-only">{item.attested_in_dictionary ? "in dictionary" : item.tier || item.status || ""}</td></tr>
  ));
  const restricted = Object.entries(r.restricted_krt);
  return <>
    {decl && <DeclPanel fileId={r.dhatu_id} entry={decl} title={r.krt_rupas[decl]?.form ?? decl} sub={`${r.lemma} + ${decl}`} S={S} onClose={() => setDecl(null)} />}
    <h4>कृदन्तानि · Participles &amp; verbal nouns <small className="ks-note-plain">· tap the gender forms for every case</small></h4>
    <div className="ks-table-wrap"><table className="ks-table ks-krt">
      <thead><tr><th>प्रत्ययः</th><th>रूपम्</th><th>अर्थः · English</th><th className="rv-only">source / status</th></tr></thead>
      <tbody>{forms(Object.entries(r.krt_rupas))}</tbody>
    </table></div>
    {restricted.length > 0 && <>
      <h4>विशिष्टप्रत्ययाः · Restricted derivations</h4>
      <div className="ks-table-wrap"><table className="ks-table ks-krt">
        <thead><tr><th>प्रत्ययः</th><th>रूपम्</th><th>अर्थः / नियमः</th><th className="rv-only">source / status</th></tr></thead>
        <tbody>{forms(restricted)}</tbody>
      </table></div>
    </>}
  </>;
};

type ReferencePdfEntry = {
  id: string;
  type: string;
  headword: string;
  iast: string;
  english: string;
  hindi: string;
  details: string;
};
type ReferencePdfTable = { title: string; headers: string[]; rows: string[][] };

function wordPdfEntry(w: Word, S: (text: string | undefined | null) => string): ReferencePdfEntry {
  const [genderSa, genderEn] = shabdaName(w);
  return {
    id: w.id,
    type: "शब्दः · Noun",
    headword: S(w.w),
    iast: w.iast,
    english: w.m.en?.[0] || "",
    hindi: w.m.hi?.[0] || "",
    details: [S(genderSa), genderEn, w.cat].filter(Boolean).join(" · "),
  };
}

function wordDeclensionPdfTable(w: Word, S: (text: string | undefined | null) => string): ReferencePdfTable {
  return {
    title: `${S(w.w)} · ${w.iast} · Declension`,
    headers: ["विभक्तिः · Case", ...VACANA.map((number, index) => `${S(number)} · ${VACANA_EN[index]}`)],
    rows: VIBHAKTI.map((vibhakti, caseIndex) => [
      `${S(vibhakti)} · ${VIBHAKTI_EN[caseIndex]}`,
      ...[0, 1, 2].map(number => {
        const form = w.d[number]?.[caseIndex];
        if (!form) return "—";
        const english = nounGloss(w, caseIndex, number, "en");
        const hindi = nounGloss(w, caseIndex, number, "hi");
        return [
          S(form),
          ...(english ? [`English: ${english}`] : []),
          ...(hindi ? [`हिन्दी: ${hindi}`] : []),
        ].join("\n");
      }),
    ]),
  };
}

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, character => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[character]!);

function openReferencePdf(title: string, entries: ReferencePdfEntry[], subtitle: string, formTables: ReferencePdfTable[] = []) {
  const printWindow = window.open("", "_blank");
  if (!printWindow) throw new Error("Allow pop-ups for this site, then try downloading the PDF again.");

  const rows = entries.map(entry => `<tr>
    <td><strong>${escapeHtml(entry.headword)}</strong><small>${escapeHtml(entry.type)} · ${escapeHtml(entry.id)}</small></td>
    <td lang="und-Latn">${escapeHtml(entry.iast)}</td>
    <td><b>English:</b> ${escapeHtml(entry.english)}<br><b>हिन्दी:</b> ${escapeHtml(entry.hindi || "उपलब्ध नहीं")}</td>
    <td>${escapeHtml(entry.details)}</td>
  </tr>`).join("");
  const extraTables = formTables.map(table => `<section>
    <h2>${escapeHtml(table.title)}</h2>
    <table class="forms">
      <thead><tr>${table.headers.map(header => `<th>${escapeHtml(header)}</th>`).join("")}</tr></thead>
      <tbody>${table.rows.map(row => `<tr>${row.map((cell, index) => `${index === 0 ? "<th>" : "<td>"}${escapeHtml(cell).replace(/\n/g, "<br>")}${index === 0 ? "</th>" : "</td>"}`).join("")}</tr>`).join("")}</tbody>
    </table>
  </section>`).join("");

  printWindow.document.open();
  printWindow.document.write(`<!doctype html>
    <html lang="sa">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>${escapeHtml(title)} · Saṃskṛtamedhā</title>
        <link rel="preconnect" href="https://fonts.googleapis.com">
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
        <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;600;700&family=Noto+Sans+Telugu:wght@400;600&family=Noto+Sans+Kannada:wght@400;600&family=Noto+Sans+Malayalam:wght@400;600&family=Noto+Sans+Bengali:wght@400;600&family=Noto+Sans+Oriya:wght@400;600&family=Noto+Sans+Gujarati:wght@400;600&family=Noto+Serif+Grantha&family=Poppins:wght@400;600;700&display=swap" rel="stylesheet">
        <style>
          @page { size: A4 portrait; margin: 12mm; }
          * { box-sizing: border-box; }
          body { color: #172033; font: 9pt/1.4 "Noto Sans Devanagari","Noto Serif Grantha","Noto Sans Telugu","Noto Sans Kannada","Noto Sans Malayalam","Noto Sans Bengali","Noto Sans Oriya","Noto Sans Gujarati",Poppins,sans-serif; }
          h1 { margin: 0 0 4px; color: #9a3412; font-size: 18pt; }
          .subtitle { margin: 0 0 14px; color: #475569; font-size: 9pt; }
          table { width: 100%; border-collapse: collapse; table-layout: fixed; }
          th, td { padding: 5px 6px; border: 1px solid #cbd5e1; text-align: left; vertical-align: top; overflow-wrap: anywhere; }
          th { background: #f1eafa; color: #5b21b6; font-weight: 700; }
          th:nth-child(1) { width: 20%; } th:nth-child(2) { width: 14%; } th:nth-child(3) { width: 38%; } th:nth-child(4) { width: 28%; }
          tr { break-inside: avoid; page-break-inside: avoid; }
          td strong { display: block; font-size: 12pt; font-weight: 600; }
          td small { display: block; margin-top: 2px; color: #64748b; font-size: 7pt; }
          thead { display: table-header-group; }
          h2 { margin: 14px 0 5px; color: #5b21b6; font-size: 11pt; }
          .forms { margin-bottom: 10px; }
          .forms th, .forms td { padding: 4px; }
          .forms th { width: auto; }
        </style>
      </head>
      <body>
        <h1>${escapeHtml(title)}</h1>
        <p class="subtitle">${escapeHtml(subtitle)} · ${entries.length} entries</p>
        <table>
          <thead><tr><th>शब्दः / Headword</th><th>IAST</th><th>Meanings</th><th>Details</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
        ${extraTables}
      </body>
    </html>`);
  printWindow.document.close();
  void printWindow.document.fonts.ready.then(() => {
    if (printWindow.closed) return;
    printWindow.focus();
    printWindow.print();
  });
}

/** the three kinds of verb by पदम्, for the filter in the verb list: [as in the data, plural heading, English] */
type PadaKind = "परस्मैपदी" | "आत्मनेपदी" | "उभयपदी";
const PADA_KINDS: [PadaKind, string, string][] = [
  ["परस्मैपदी", "परस्मैपदिनः", "Parasmaipada verbs"], ["आत्मनेपदी", "आत्मनेपदिनः", "Ātmanepada verbs"], ["उभयपदी", "उभयपदिनः", "Ubhayapada verbs"]];

export const VerbBook: React.FC = () => {
  const lang = useLang();
  const S = useSa();
  const [unadiStart] = useState(takeUnadiRequest);   // opened from a link to the Uṇādi words or quiz
  const [tab, setTab] = useState(unadiStart ? "make" : "all");
  const [focus, setFocus] = useState<string | null>(() => hashId());   // #verbs/MDH-272 opens that root
  const [padaOnly, setPadaOnly] = useState<PadaKind | "all">("all");     // परस्मैपदिनः / आत्मनेपदिनः / उभयपदिनः only
  const [data, setData] = useState<{ tinanta: Dhatu400[]; krt: Dhatu400Krt[] } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    loadDhatu400Data().then(set => {
      if (active) setData(set);
    }).catch(error => {
      console.error("Failed to load the expanded dhātu data.", error);
      if (active) setLoadError(error instanceof Error ? error.message : String(error));
    });
    return () => { active = false; };
  }, []);
  if (loadError) return <div className="ks"><KsTop title="धातुकोशः" en="Verb book" sub="The verbs could not be opened. Please check the connection and reload the page." />
    <p className="ks-note" role="alert">{loadError}</p></div>;
  if (!data) return <div className="ks"><KsTop title="धातुकोशः" en="Verb book" sub="" />
    <p className="ks-note" role="status">Opening the verbs…</p></div>;
  const { tinanta, krt } = data;
  const twinsOf = sameSpelling(tinanta);
  const rootById = new Map(tinanta.map(v => [v.id, v]));
  /** the class and the sense, shown in the lists only where another root has the same spelling */
  const twinNote = (v?: Dhatu400) => v && (twinsOf.get(v.lemma)?.length ?? 0) > 1
    ? <span className="ks-l-twin">{S(ganaName(v))} · {S(v.dhatupatha.artha)}</span> : null;
  type VerbBookItem = { kind: "root"; v: Dhatu400 } | { kind: "combo"; c: (typeof GRAMMAR.upasarga.combos)[number] };
  const verbItems: VerbBookItem[] = [
    ...tinanta.map(v => ({ kind: "root" as const, v })),
    ...GRAMMAR.upasarga.combos.map(c => ({ kind: "combo" as const, c })),
  ];
  // पदम् of every entry. A prefixed verb follows its root, except where its own form shows that the prefix
  // changes it: संगच्छते, प्रतिष्ठते, आदत्ते (आत्मनेपदम् by 1.3.19–1.3.64) or अत्येति (परस्मैपदम्).
  const rootPada = new Map(tinanta.map(v => [rootKey(v.lemma, v.gana), v.pada]));
  const padaOf = (x: VerbBookItem): PadaKind | undefined => {
    const p = x.kind === "root" ? x.v.pada : (() => {
      const r = rootPada.get(rootKey(x.c.d, x.c.g)); const note = `${x.c.cg ?? ""} ${x.c.note ?? ""}`.toLowerCase();
      if (x.c.w.endsWith("ते") && (r === "परस्मैपदी" || note.includes("ātmanepada"))) return "आत्मनेपदी";
      if (x.c.w.endsWith("ति") && r === "आत्मनेपदी") return "परस्मैपदी";
      return r;
    })();
    return PADA_KINDS.find(k => k[0] === p)?.[0];
  };
  const padaCount = (k: PadaKind) => verbItems.filter(x => padaOf(x) === k).length;
  const shownVerbs = padaOnly === "all" ? verbItems : verbItems.filter(x => padaOf(x) === padaOnly);
  type KrtBookItem = { kind: "root"; r: Dhatu400Krt } | { kind: "combo"; c: (typeof GRAMMAR.upasarga.combos)[number] };
  const krtItems: KrtBookItem[] = [
    ...krt.map(r => ({ kind: "root" as const, r })),
    ...GRAMMAR.upasarga.combos.map(c => ({ kind: "combo" as const, c })),
  ];
  const downloadPdf = () => {
    const entries: ReferencePdfEntry[] = [
      ...tinanta.map(v => ({
        id: v.id,
        type: "धातुः · Root",
        headword: S(v.lemma),
        iast: v.iast,
        english: v.meanings.en || v.gloss_verb_en,
        hindi: v.meanings.hi || "",
        details: [S(v.gana), S(v.pada), S(v.transitivity), `${v.dhatupatha.code} · ${S(v.dhatupatha.aupadeshika)} · ${S(v.dhatupatha.artha)}`].join(" · "),
      })),
      ...GRAMMAR.upasarga.combos.map(c => {
        return {
          id: c.id,
          type: "उपसर्गयोगः · Prefixed verb",
          headword: S(c.w),
          iast: sa(c.w, "iast"),
          english: c.m.en,
          hindi: c.m.hi || "",
          details: [S([...c.u, c.d].join(" + ")), S(c.g), CAT[c.cat][1], c.att].filter(Boolean).join(" · "),
        };
      }),
    ];
    try {
      openReferencePdf("धातुकोशः · Dhātu Book", entries, "English and Hindi meanings · Sanskrit in the currently selected script");
      setPdfError(null);
    } catch (error) {
      setPdfError(error instanceof Error ? error.message : String(error));
    }
  };
  return (
    <div className="ks">
      <KsTop title="धातुकोशः" en="Verb book" sub={`${verbItems.length} verb entries (${tinanta.length} roots + ${GRAMMAR.upasarga.combos.length} upasarga-dhātu combinations) and ${krtItems.length} kṛdanta entries (${krt.length} roots + ${GRAMMAR.upasarga.combos.length} combinations).`} />
      <p className="ks-note">धातुरूपाणि includes {tinanta.length} root entries and {GRAMMAR.upasarga.combos.length} prefixed (upasarga-dhātu) entries ({verbItems.length} total). कृदन्तानि includes {krtItems.length} entries.</p>
      <div className="ks-tools ks-export">
        <button type="button" className="ks-list-toggle" onClick={downloadPdf}>Download full Dhātu list PDF</button>
        <span className="ks-count">All roots and prefixed entries with meanings · choose “Save as PDF” in the print dialog</span>
      </div>
      {pdfError && <p className="ks-note" role="alert">{pdfError}</p>}
      <Tabs tabs={[
        ["all", `धातुरूपाणि · All entries (${verbItems.length})`],
        ["krt400", `कृदन्तानि · All entries (${krtItems.length})`],
        ["sarani", "रूपसारणी · Form tables (PDF / Excel) ↗"],
        ["make", "रूपनिर्माणम् · Make any form"],
      ]} on={tab} set={k => { if (k === "sarani") location.hash = "grammar/forms/tables"; else setTab(k); }} />
      {tab === "all" && <div className="ks-chips ks-chips-sm ks-pada-filter" role="group" aria-label="पदम् · which verbs">
        <button className={padaOnly === "all" ? "on" : ""} onClick={() => setPadaOnly("all")}>{S("सर्वे")} · All <small>{verbItems.length}</small></button>
        {PADA_KINDS.map(([k, pl, en]) => <button key={k} className={padaOnly === k ? "on" : ""} onClick={() => setPadaOnly(k)}>{S(pl)} · {en} <small>{padaCount(k)}</small></button>)}
      </div>}
      {tab === "make" ? <RupaHub start={unadiStart ?? "forms"} />
        : tab === "all" ? <ListDetail<VerbBookItem> key={`${focus ?? "all"}|${padaOnly}`} initial={focus} items={shownVerbs} idOf={x => x.kind === "root" ? x.v.id : x.c.id} kind="verb" placeholder="Search a root or prefixed verb: गम्, gam, to go, अनुभवति, अनु, अवाप्…"
          above={(q, found, select) => <FormFinder q={q} nouns={false} onIds={found} onRoot={select} />}
          search={x => x.kind === "root"
            ? [x.v.lemma, x.v.iast, x.v.gana, x.v.dhatupatha.artha, ...Object.values(x.v.meanings), PREFIX_BY_ROOT.get(rootKey(x.v.lemma, x.v.gana)) ?? ""].join(" ")
            : comboSearch(x.c)}
          label={x => x.kind === "root"
            ? <><span className="ks-l-sa">{S(x.v.lemma)}</span>{twinNote(x.v)}<span className="ks-l-en">{x.v.meanings[lang] || x.v.meanings.en}</span></>
            : comboLabel(x.c, lang, S)}
          detail={x => x.kind === "root"
            ? <Dhatu400Detail key={x.v.id} v={x.v} krt={krt.find(r => r.dhatu_id === x.v.id)} twins={twinsOf.get(x.v.lemma)}
                open={id => { setPadaOnly("all"); setFocus(id); }} />
            : <ComboCard c={x.c} openRoot={() => {
                const root = tinanta.find(v => rootKey(v.lemma, v.gana) === rootKey(x.c.d, x.c.g));
                if (root) setFocus(root.id);
              }} rootLabel={tinanta.find(v => rootKey(v.lemma, v.gana) === rootKey(x.c.d, x.c.g))?.lemma} />} />
        : <ListDetail<KrtBookItem> items={krtItems} idOf={x => x.kind === "root" ? x.r.dhatu_id : x.c.id} kind="krt" placeholder="Search a root or prefixed कृदन्त: गत्वा, प्रहरति, अनुभूय…"
          search={x => x.kind === "root"
            ? [x.r.lemma, x.r.meaning_en, ...Object.values(x.r.krt_rupas).map(f => f.form || "")].join(" ")
            : comboSearch(x.c)}
          label={x => x.kind === "root"
            ? <><span className="ks-l-sa">{S(x.r.lemma)}</span>{twinNote(rootById.get(x.r.dhatu_id))}<span className="ks-l-en">{x.r.meaning_en}</span></>
            : comboLabel(x.c, lang, S)}
          detail={x => x.kind === "root"
            ? <div className="ks-card"><div className="ks-head"><h3>{S(x.r.lemma)}</h3><Speak t={x.r.lemma} /><span className="ks-sub">{x.r.gana} · {x.r.pada}</span></div>
              <p className="ks-main-meaning" dir="auto">{x.r.meaning_en}</p><Dhatu400KrtTable r={x.r} /><p className="ks-id">{x.r.dhatu_id}</p></div>
            : (() => {
                const root = tinanta.find(v => rootKey(v.lemma, v.gana) === rootKey(x.c.d, x.c.g));
                const meaning = (x.c.m as Record<string, string>);
                return <div className="ks-card">
                  <div className="ks-head"><h3>{S(x.c.w)}</h3>{x.c.fin && <Speak t={x.c.w} />}<span className="ks-sub">{S([...x.c.u, x.c.d].join(" + "))}</span></div>
                  <p className="ks-main-meaning" dir="auto">{meaning[lang] || x.c.m.en}</p>
                  {root
                    ? <PrefixedKrtTable items={[x.c]} root={root} />
                    : <p className="ks-note">The कृत् forms of this root are not available yet.</p>}
                  <p className="ks-id">{x.c.id}</p>
                </div>;
              })()} />}
    </div>
  );
};

const AvyayaDetail: React.FC<{ a: Avyaya }> = ({ a }) => {
  const S = useSa();
  const [pdfError, setPdfError] = useState<string | null>(null);
  const downloadPdf = () => {
    const category = AVYAYA_CATS[a.cat];
    try {
      openReferencePdf("अव्ययकोशः · Indeclinables", [{
        id: a.sa,
        type: "अव्ययम् · Indeclinable",
        headword: S(a.sa),
        iast: sa(a.sa, "iast"),
        english: a.en,
        hindi: a.hi,
        details: [category ? S(category[0]) : "", category?.[1] || a.cat].filter(Boolean).join(" · "),
      }], "English and Hindi meanings · Sanskrit in the currently selected script");
      setPdfError(null);
    } catch (error) {
      setPdfError(error instanceof Error ? error.message : String(error));
    }
  };
  const meanings = ([["en", "English", a.en, ""], ["hi", "हिन्दी", a.hi, "draft"], ["te", "తెలుగు", a.te, "draft"]] as const);
  return (
    <div className="ks-card">
      <div className="ks-head">
        <h3>{S(a.sa)}</h3><Speak t={a.sa} /><span className="ks-sub">{AVYAYA_CATS[a.cat]?.[0]} · {AVYAYA_CATS[a.cat]?.[1]}
          <FlagButton t={{ kind: "avyaya", id: a.sa, field: "cat", value: a.cat, where: `${a.sa} — category` }} /></span>
        <button type="button" className="ks-list-toggle" onClick={downloadPdf}>Download this Avyaya PDF</button>
      </div>
      {pdfError && <p className="ks-note" role="alert">{pdfError}</p>}
      <div className="ks-meanings">
        {meanings.map(([key, name, value, provenance]) => (
          <div key={key}><b>{name}</b><span>{value}{romanize(value, key) && <i className="ks-roman-s">{romanize(value, key)}</i>}</span>{provenance && <Pill k={provenance} />}
            <FlagButton t={{ kind: "avyaya", id: a.sa, field: "meaning:" + key, value, where: `${a.sa} — meaning (${name})` }} /></div>
        ))}
      </div>
      <p className="ks-id">{a.cat}</p>
    </div>
  );
};

// ── वाक्यकोशः ──────────────────────────────────────────────────
export const SentenceBook: React.FC = () => {
  const lang = useLang();
  const S = useSa();
  const [tab, setTab] = useState("s");
  const [avyayaPdfError, setAvyayaPdfError] = useState<string | null>(null);
  const downloadAvyayaPdf = () => {
    const entries = AVYAYA.map(a => {
      const category = AVYAYA_CATS[a.cat];
      return {
        id: a.sa,
        type: "अव्ययम् · Indeclinable",
        headword: S(a.sa),
        iast: sa(a.sa, "iast"),
        english: a.en,
        hindi: a.hi,
        details: [category ? S(category[0]) : "", category?.[1] || a.cat].filter(Boolean).join(" · "),
      };
    });
    try {
      openReferencePdf("अव्ययकोशः · Indeclinables", entries,
        "Complete indeclinable list · English and Hindi meanings · Sanskrit in the currently selected script");
      setAvyayaPdfError(null);
    } catch (error) {
      setAvyayaPdfError(error instanceof Error ? error.message : String(error));
    }
  };
  return (
    <div className="ks">
      <KsTop title="वाक्यकोशः" en="Sentences & little words" sub={`${SENTENCES.length} everyday sentences, ${ERRORS.length} mistakes and their corrections, and ${AVYAYA.length} अव्ययानि. Ślokas (पदच्छेदः, पद्यविश्लेषणम्) are now in साहित्यम्.`} />
      <Tabs tabs={[["s", `वाक्यानि · Sentences (${SENTENCES.length})`], ["e", `अशुद्धिशोधनम् · Mistakes (${ERRORS.length})`], ["a", `अव्ययानि · Avyayas (${AVYAYA.length})`]]} on={tab} set={setTab} />
      {tab === "s" && <SambhashanamLink />}
      <p className="ks-note-plain">📜 पदच्छेदः, पद्यविश्लेषणम्, रघुवंशम्, अलङ्काराः, छन्दांसि → <a href="#sahitya">साहित्यम् · Literature</a></p>
      {tab === "e"
        ? <ListDetail items={ERRORS} idOf={e => e.id} kind="sentence" placeholder="Search a sentence…"
            search={e => [e.wrong, e.right, e.id].join(" ")}
            label={e => <><span className="ks-l-sa ks-l-sent">{S(e.right)}</span></>}
            detail={e => (
              <div className="ks-card">
                <div className="ks-err"><span className="ks-err-x">✗</span><span className="ks-sent-big ks-wrong">{S(e.wrong)}</span></div>
                <div className="ks-err"><span className="ks-sent-big">{S(e.right)}</span><Speak t={e.right} />
                  <FlagButton t={{ kind: "sentence", id: e.id, field: "error-pair", value: `${e.wrong} → ${e.right}`, where: `${e.id} — error correction` }} /></div>
                {e.note && <p className="ks-note">Reviewed: {e.note}</p>}
                <p className="ks-id">{e.id}</p>
              </div>)} />
        : tab === "s"
        ? <ListDetail items={SENTENCES} idOf={s => s.id} kind="sentence" placeholder="Search Sanskrit or English…"
            search={s => [s.sa, s.en, s.cat, s.cat_sa, s.id].join(" ")}
            label={s => <><span className="ks-l-sa ks-l-sent">{S(s.sa)}</span><span className="ks-l-en" dir="auto">{sentMeaning(s, lang)}</span></>}
            detail={s => (
              <div className="ks-card">
                <div className="ks-head"><h3 className="ks-sent">{S(s.sa)}</h3><Speak t={s.sa} />
                  <FlagButton t={{ kind: "sentence", id: s.id, field: "sa", value: s.sa, where: `${s.id} — Sanskrit` }} /></div>
                <p className="ks-main-meaning" dir="auto">{sentMeaning(s, lang)} <FlagButton t={{ kind: "sentence", id: s.id, field: "meaning:" + lang, value: sentMeaning(s, lang), where: `${s.id} — meaning (${LANGS[lang]})` }} /></p>
                <Rom t={sentRoman(s, lang)} />
                {lang !== "en" && <p className="ks-note-plain">English: {s.en}</p>}
                <div className="ks-chips"><span className="ks-tag">{S(s.cat_sa)}</span><span className="ks-tag">{s.cat}</span></div>
                {s.fixed?.length > 0 && <p className="ks-note">✎ Spelling already corrected: {s.fixed.join(" · ")}</p>}
                <p className="ks-id">{s.id}</p>
              </div>)} />
        : <>
            <div className="ks-tools ks-export">
              <button type="button" className="ks-list-toggle" onClick={downloadAvyayaPdf}>Download full Avyaya list PDF</button>
              <span className="ks-count">All indeclinables with English and Hindi meanings · choose “Save as PDF” in the print dialog</span>
            </div>
            {avyayaPdfError && <p className="ks-note" role="alert">{avyayaPdfError}</p>}
            <ListDetail items={AVYAYA} idOf={a => a.sa} kind="avyaya" placeholder="Search: कुत्र, where, ఎక్కడ…"
            search={a => [a.sa, a.en, a.hi, a.te, a.cat].join(" ")}
            label={a => <><span className="ks-l-sa">{S(a.sa)}</span><span className="ks-l-en">{avyayaMeaning(a, lang)}</span></>}
            detail={a => <AvyayaDetail a={a} />} />
          </>}
    </div>
  );
};

// ── दोषसूचनाः ──────────────────────────────────────────────────
export const FlagsPage: React.FC = () => {
  const { flags: all, online, note } = useFlags();
  const [showOk, setShowOk] = useState(false);
  const oks = all.filter(f => f.issue === OK);
  const flags = showOk ? oks : all.filter(f => f.issue !== OK);
  const file = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState("");
  const stamp = new Date().toISOString().slice(0, 10);
  const issueName = (k: string) => k === OK ? "✓ correct" : ISSUES.find(x => x[0] === k)?.[1].split(" · ")[1] ?? k;
  return (
    <div className="ks">
      <KsTop title="दोषसूचनाः" en="Reported mistakes" sub={online ? "Flags are saved online with this page and in this browser — Claude can read them when you ask for fixes." : "Flags are saved in this browser. Export them and send the file to Claude for fixing."} />
      <div className="ks-flagbar">
        <div className="ks-tabs" style={{ margin: 0 }}>
          <button className={!showOk ? "on" : ""} onClick={() => setShowOk(false)}>⚑ Mistakes ({all.length - oks.length})</button>
          <button className={showOk ? "on" : ""} onClick={() => setShowOk(true)}>✓ Marked correct ({oks.length})</button>
        </div>
        <button className="gs-primary" disabled={!all.length} onClick={() => saveFile(`samskrita-medhaa-review-${stamp}.csv`, flagsCSV(all), "text/csv")}>⬇ Excel / CSV</button>
        <button disabled={!all.length} onClick={() => saveFile(`samskrita-medhaa-review-${stamp}.json`, JSON.stringify(all, null, 1), "application/json")}>⬇ JSON (for Claude)</button>
        <button onClick={() => file.current?.click()}>⬆ Import flags…</button>
        <input ref={file} type="file" accept=".json,application/json" hidden onChange={async e => {
          const f = e.target.files?.[0]; if (!f) return;
          try { setMsg(`Imported ${importFlags(await f.text())} new flags.`); } catch { setMsg("That file is not a flags export."); }
          e.target.value = "";
        }} />
        {(note || msg) && <span className="ks-note">{msg || note}</span>}
      </div>
      {flags.length ? (
        <div className="ks-table-wrap">
          <table className="ks-table ks-flags">
            <thead><tr><th>Where</th><th>Now</th><th>Problem</th><th>Should be</th><th>Note</th><th>Date</th><th></th></tr></thead>
            <tbody>{flags.map(f => (
              <tr key={(f._doc ?? "") + f.ts + f.field}>
                <td>{f.where}<small>{f.kind} · {f.id}</small></td>
                <td className="ks-form">{f.value}</td><td>{issueName(f.issue)}</td>
                <td className="ks-form">{f.fix}</td><td>{f.note}</td>
                <td>{new Date(f.ts).toLocaleDateString()}</td>
                <td><button className="ks-del" onClick={() => removeFlag(f)} aria-label="Remove flag">✕</button></td>
              </tr>))}</tbody>
          </table>
        </div>
      ) : <p className="ks-empty-big">No flags yet. Tap ⚑ next to any form or meaning — in the books or during a game.</p>}
    </div>
  );
};

export const KsTop: React.FC<{ title: string; en: string; sub: string }> = ({ title, en, sub }) => (
  <div className="jy-top">
    <div><h2 className="jy-title">{title} <span>· {en}</span></h2><p className="jy-sub">{sub}</p></div>
  </div>
);
