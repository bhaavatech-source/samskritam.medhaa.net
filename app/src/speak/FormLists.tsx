// ═══════════════════════════════════════════════════════════════
//  speak/FormLists.tsx — रूपसूची: the verb-form lists (shown in व्याकरणम्, linked from सम्भाषणम्).
//  Page #grammar/forms (and #grammar/forms/ktva …; the old #speak/forms… addresses lead there): one list per tense or kṛdanta, an overview
//  with one line per verb, every form of a verb on tap, and a short memory test.
//  <LessonForms> shows the list that belongs to a lesson inside its Learn step.
// ═══════════════════════════════════════════════════════════════
import React, { useEffect, useMemo, useState } from "react";
import { useLang } from "../settings";
import { useSaDeva } from "../i18n/script";
import { speak } from "../speech";
import { KsTop } from "../kosha/Kosha";
import { RupaSarani } from "../kosha/RupaSarani";
import { LingaNoms, DeclPanel } from "../kosha/Linga";
import {
  loadForms, TENSES, KRTS, OVERVIEW, isTense, cellForms, voicesOf, verbMeaning, first, makeFormQuestions,
  PERSONS, NUMBERS, type FormsData, type FormVerb, type FormQ,
} from "./forms";

/** ASCII names for the address bar: #grammar/forms/ktva */
export const URL_KEY: Record<string, string> = {
  lat: "lat", lan: "lan", lun: "lun", lrt: "lrt", lot: "lot", vidhilin: "vidhilin",
  "क्त्वा": "ktva", "ल्यप्": "lyap", "तुमुन्": "tumun", "क्त": "kta", "क्तवतु": "ktavatu", "तव्यत्": "tavyat",
  "अनीयर्": "aniyar", "शतृ": "shatr", "शानच्": "shanac", sarani: "tables",
};
const FROM_URL = Object.fromEntries(Object.entries(URL_KEY).map(([k, v]) => [v, k]));
export const colFromUrl = (s: string | undefined) => (s && FROM_URL[s]) || "overview";

function useForms() {
  const [d, setD] = useState<FormsData | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => { loadForms().then(setD, e => setErr(String(e?.message || e))); }, []);
  return { d, err };
}

const Say: React.FC<{ t: string }> = ({ t }) => <button className="ks-speak" onClick={e => { e.stopPropagation(); speak(t); }} aria-label={`Listen: ${t}`}>🔊</button>;

/** the forms in one cell of a list: "करोति · कुरुते", with परस्मै / आत्मने or the prefix of ल्यप् */
const Cell: React.FC<{ v: FormVerb; col: string }> = ({ v, col }) => {
  const S = useSaDeva();
  const fs = cellForms(v, col);
  if (!fs.length) return <span className="sp-f-none">—</span>;
  return <span className="sp-f-cell">{fs.map((f, i) => (
    <span key={i} className="sp-f-form">
      {f.tag && <small className="sp-f-tag">{S(f.tag)}</small>}
      <b className="ks-l-sa">{S(f.form)}</b>
    </span>))}</span>;
};

/** every form of one verb: six tenses (3 × 3, each voice) and the nine kṛdantas */
export const VerbCard: React.FC<{ v: FormVerb; d: FormsData }> = ({ v, d }) => {
  const S = useSaDeva();
  const [decl, setDecl] = useState<string | null>(null);
  return (
    <div className="sp-f-card">
      <div className="sp-f-krts">{KRTS.filter(c => v.k[c]).map(c => v.k[c][2] && v.rid
        ? <button key={c} type="button" className="sp-f-krt lg-open" onClick={e => { e.stopPropagation(); setDecl(c); }} title="All forms in every gender">
            <small>{S(d.cols[c][0])}</small> <b className="ks-l-sa">{S(v.k[c][2]!.filter(Boolean).join(" · "))}</b> <span className="lg-more">›</span></button>
        : <span key={c} className="sp-f-krt"><small>{S(d.cols[c][0])}</small> <b className="ks-l-sa">{S(v.k[c][1] ? `${v.k[c][1]} + ${v.w} → ${v.k[c][0]}` : v.k[c][0])}</b></span>)}
      </div>
      {decl && v.rid && <DeclPanel fileId={v.rid} entry={decl} title={v.k[decl][0].split(" / ")[0]} sub={`${v.w} + ${decl}`} S={S} onClose={() => setDecl(null)} />}
      <div className="sp-f-tables">{TENSES.flatMap(c => voicesOf(v, c).map(x => (
        <div key={c + x} className="ks-table-wrap sp-f-tense">
          <table className="ks-karaka">
            <caption><b className="ks-l-sa">{S(d.cols[c][0])}</b> · {d.cols[c][1]}{voicesOf(v, c).length > 1 ? ` · ${S(x === "P" ? "परस्मैपदम्" : "आत्मनेपदम्")}` : ""}</caption>
            <thead><tr><th /> {NUMBERS.map(n => <th key={n}>{S(n)}</th>)}</tr></thead>
            <tbody>{PERSONS.map((p, i) => (
              <tr key={p}><th>{S(p)}</th>{[0, 1, 2].map(j => { const f = v.t[x]![c]![i * 3 + j]; return <td key={j} className="ks-l-sa">{S(f)}</td>; })}</tr>))}
            </tbody>
          </table>
        </div>)))}
      </div>
    </div>);
};

/** a short memory test: ten "root → form" questions */
const MemoryTest: React.FC<{ d: FormsData; cols: string[]; onClose: () => void }> = ({ d, cols, onClose }) => {
  const S = useSaDeva(); const lang = useLang();
  const [round, setRound] = useState(0);
  const qs = useMemo(() => makeFormQuestions(d, cols, 10, lang), [d, cols, lang, round]);
  const [i, setI] = useState(0); const [chosen, setChosen] = useState<string | null>(null); const [score, setScore] = useState(0);
  if (i >= qs.length) return (
    <div className="sp-done pass">
      <p className="sp-bigscore">{score} / {qs.length}</p>
      <div className="sp-donebtns">
        <button className="sp-go" onClick={() => { setRound(r => r + 1); setI(0); setScore(0); setChosen(null); }}>पुनः · Ten more</button>
        <button className="sp-ghost" onClick={onClose}>सूची · Back to the list</button>
      </div>
    </div>);
  const q: FormQ = qs[i];
  return (
    <div className="sp-practice">
      <div className="sp-ptop"><span>{i + 1} / {qs.length}</span><span className="sp-bar" aria-hidden="true"><span style={{ width: `${100 * i / qs.length}%` }} /></span><span>Score: {score}</span></div>
      <p className="un-ask">{S("उचितं रूपं चिनुत")} · Choose the right form</p>
      <p className="sp-prompt ks-l-sa">{S(q.prompt)}</p>
      <div className="un-opts">{q.options.map(o => (
        <button key={o} disabled={chosen !== null} onClick={() => { setChosen(o); if (o === q.answer) setScore(n => n + 1); }}
          className={`un-opt ks-l-sa ${chosen === null ? "" : o === q.answer ? "ok" : o === chosen ? "bad" : "dim"}`}>{S(o)}</button>))}</div>
      {chosen !== null && <>
        <p className={`un-verdict ${chosen === q.answer ? "ok" : "bad"}`}>{chosen === q.answer ? "साधु! · Correct" : "उत्तरम् · Answer:"} <span className="ks-l-sa">{S(q.why)}</span></p>
        <div className="un-next"><span /><button className="on" onClick={() => { setI(i + 1); setChosen(null); }}>{i + 1 < qs.length ? "अग्रे · Next" : "फलम् · Result"}</button></div>
      </>}
    </div>);
};

/** one tense with all nine forms: a row per verb (and per voice), प्रथम / मध्यम / उत्तम × एक / द्वि / बहु across */
const TenseNine: React.FC<{ d: FormsData; col: string; rows: FormVerb[] }> = ({ d, col, rows }) => {
  const S = useSaDeva(); const lang = useLang();
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <table className="ks-karaka sp-f-list sp-f-nine">
      <thead>
        <tr><th rowSpan={2}>#</th><th rowSpan={2}>{S("धातुः")} · verb</th>{PERSONS.map(p => <th key={p} colSpan={3} className="sp-f-pers">{S(p)}</th>)}</tr>
        <tr>{PERSONS.flatMap(p => NUMBERS.map(n => <th key={p + n}><small>{S(n.replace("वचनम्", ""))}</small></th>))}</tr>
      </thead>
      <tbody>{rows.map((v, n) => {
        const vs = voicesOf(v, col);
        return (
          <React.Fragment key={v.id}>
            {vs.map((x, k) => (
              <tr key={x} className={`sp-f-row ${openId === v.id ? "open" : ""} ${k ? "cont" : ""}`} onClick={() => setOpenId(openId === v.id ? null : v.id)} tabIndex={k ? -1 : 0}
                onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpenId(openId === v.id ? null : v.id); } }}
                aria-expanded={openId === v.id} title="Tap to see every form of this verb">
                {k === 0 && <td className="sp-f-n" rowSpan={vs.length}>{n + 1}</td>}
                {k === 0 && <td rowSpan={vs.length} className="sp-f-verb"><b className="ks-l-sa">{S(v.w)}</b> <small className="sp-f-gana">{v.g}</small> <Say t={vs.map(y => first(v.t[y]![col]![0])).join(", ")} /><br /><small dir="auto">{verbMeaning(v, lang)}</small>
                  {vs.length > 1 && <small className="sp-f-vo">{S("परस्मै / आत्मने")}</small>}</td>}
                {v.t[x]![col]!.map((f, i) => <td key={i} className={`ks-l-sa sp-f-9 ${i % 3 === 0 ? "pstart" : ""}`}>{vs.length > 1 && i === 0 && <small className="sp-f-tag">{S(x === "P" ? "परस्मै" : "आत्मने")}</small>}{S(f)}</td>)}
              </tr>))}
            {openId === v.id && <tr className="sp-f-detail"><td colSpan={11}><VerbCard v={v} d={d} /></td></tr>}
          </React.Fragment>);
      })}</tbody>
    </table>);
};

/** the list of one column, or the overview; rows open to show every form of the verb.
 *  A tense shows all nine forms unless `one` asks for the he / she form only. */
const FormList: React.FC<{ d: FormsData; col: string; q: string; limit?: number; one?: boolean }> = ({ d, col, q, limit, one }) => {
  const S = useSaDeva(); const lang = useLang();
  const [openId, setOpenId] = useState<string | null>(null);
  const cols = col === "overview" ? OVERVIEW : [col];
  const needle = q.trim().toLowerCase();
  const rows = d.verbs.filter(v => cols.some(c => cellForms(v, c).length) && (!needle || [v.w, verbMeaning(v, lang), v.en,
    ...Object.values(v.k).map(k => k[0]), ...Object.values(v.t).flatMap(t => Object.values(t ?? {}).flat())].join(" ").toLowerCase().includes(needle)));
  const shown = limit ? rows.slice(0, limit) : rows;
  const [decl, setDecl] = useState<FormVerb | null>(null);
  const hasG = !isTense(col) && col !== "overview" && rows.some(v => v.k[col]?.[2]);
  if (isTense(col) && !one) return (
    <div className="ks-table-wrap">
      <TenseNine d={d} col={col} rows={shown} />
      {!rows.length && <p className="ks-note-plain">No verb matches “{q}”.</p>}
    </div>);
  return (
    <div className="ks-table-wrap">
      <table className={`ks-karaka sp-f-list ${col === "overview" ? "wide" : ""}`}>
        <thead><tr><th>#</th><th>{S("धातुः")} · verb</th>{cols.map(c => <th key={c}><span className="ks-l-sa">{S(d.cols[c][0])}</span>{col !== "overview" && <small> · {d.cols[c][1]}</small>}</th>)}{col !== "overview" && <th />}</tr></thead>
        <tbody>{shown.map((v, n) => (
          <React.Fragment key={v.id}>
            <tr className={`sp-f-row ${openId === v.id ? "open" : ""}`} onClick={() => setOpenId(openId === v.id ? null : v.id)} tabIndex={0}
              onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpenId(openId === v.id ? null : v.id); } }}
              aria-expanded={openId === v.id} title="Tap to see every form of this verb">
              <td className="sp-f-n">{n + 1}</td>
              <td><b className="ks-l-sa">{S(v.w)}</b> <small className="sp-f-gana">{v.g}</small><br /><small dir="auto">{verbMeaning(v, lang)}</small></td>
              {cols.map(c => <td key={c}>{hasG && v.k[c]?.[2] && v.rid
                ? <LingaNoms g={v.k[c][2]} S={S} onOpen={() => setDecl(v)} />
                : <Cell v={v} col={c} />}</td>)}
              {col !== "overview" && <td>{cellForms(v, col).length > 0 && <Say t={cellForms(v, col).map(f => first(f.form)).join(", ")} />}</td>}
            </tr>
            {openId === v.id && <tr className="sp-f-detail"><td colSpan={cols.length + 3}><VerbCard v={v} d={d} /></td></tr>}
          </React.Fragment>))}
        </tbody>
      </table>
      {!rows.length && <p className="ks-note-plain">No verb matches “{q}”.</p>}
      {decl && decl.rid && <DeclPanel fileId={decl.rid} entry={col} title={decl.k[col][0].split(" / ")[0]} sub={`${decl.w} + ${col}`} S={S} onClose={() => setDecl(null)} />}
    </div>);
};

/** the whole page: #grammar/forms */
export const FormsView: React.FC<{ col: string; setCol: (c: string) => void; back?: () => void }> = ({ col, setCol, back }) => {
  const S = useSaDeva();
  const { d, err } = useForms();
  const [q, setQ] = useState("");
  const [testing, setTesting] = useState(false);
  const [one, setOne] = useState(false);
  // the intro and the list chips can be folded away (remembered on this device)
  const [folded, setFoldedRaw] = useState(() => { try { return localStorage.getItem("rupa-suchi-folded") === "1"; } catch { return false; } });
  const setFolded = (f: boolean) => { setFoldedRaw(f); try { localStorage.setItem("rupa-suchi-folded", f ? "1" : "0"); } catch { /* storage unavailable */ } };
  const colName = col === "overview" ? "सारांशः" : col === "sarani" ? "रूपसारणी" : d?.cols[col]?.[0] ?? col;
  useEffect(() => { setTesting(false); }, [col]);
  const chip = (c: string, sa: string, en: string) => (
    <button key={c} role="tab" aria-selected={col === c} className={`ks-tag ${col === c ? "on" : ""}`} onClick={() => setCol(c)} title={en}>{S(sa)}</button>);
  return (
    <div className="ks sp-page sp-forms">
      {back && <div className="sp-crumbs"><button className="un-link" onClick={back}>← सम्भाषणम् · all lessons</button><span /></div>}
      <KsTop title="रूपसूची" en="Verb-form lists" sub={folded ? "" : "126 everyday verbs in six tenses (all nine forms) and nine kṛdantas. Read them aloud, tap a verb to see all its forms, and test yourself. The full tables have every root, with PDF and Excel downloads."} />
      {!d ? <p className="ks-note-plain" role={err ? "alert" : "status"}>{err || "रूपाणि आनीयन्ते… · Loading the forms…"}</p> : <>
        {folded ? (
          <div className="sp-f-folded">
            <span>{S("सूची")} · List: <b className="ks-l-sa">{S(colName)}</b></span>
            <button type="button" className="un-link" onClick={() => setFolded(false)} aria-expanded={false}>{S("सूचीः दर्शयतु")} · show the lists ▼</button>
          </div>
        ) : <>
        <div className="sp-f-foldbar"><button type="button" className="un-link" onClick={() => setFolded(true)} aria-expanded={true}>{S("गोपयतु")} · hide these ▲</button></div>
        <div className="sp-f-tabs" role="tablist" aria-label="Lists">
          <div><small>सर्वम् · All</small>{chip("overview", "सारांशः", "One line per verb: the main forms side by side")}</div>
          <div><small>{S("कालाः")} · Tenses</small>{TENSES.map(c => chip(c, d.cols[c][0], d.cols[c][1]))}</div>
          <div><small>{S("कृदन्तानि")} · Participles</small>{KRTS.map(c => chip(c, d.cols[c][0], d.cols[c][1]))}</div>
          <div><small>{S("सारणी")} · Full tables</small>{chip("sarani", "रूपसारणी · all roots, PDF / Excel", "Every root: tenses with all nine forms and twenty kṛdantas; show or hide rows and columns; download")}</div>
        </div>
        </>}
        {col === "sarani" ? <RupaSarani everyday deva /> : <>
        <div className="sp-f-head">
          <div>
            <b className="ks-l-sa">{col === "overview" ? S("सारांशः") : S(d.cols[col][0])}</b>
            <span> · {col === "overview" ? "the main forms of every verb, side by side" : `${d.cols[col][1]} — ${isTense(col) ? (one ? "he / she form (3rd person singular) only" : "all nine forms: three persons × three numbers") : "masculine · feminine · neuter — tap for every form"}; tap a verb for all its forms`}</span>
          </div>
          <div className="sp-f-headbtns">
            {isTense(col) && !testing && <button className="sp-ghost" onClick={() => setOne(o => !o)} aria-pressed={!one}>{one ? "सर्वाणि रूपाणि · Show all nine" : "एकम् · He / she form only"}</button>}
            <button className="sp-go" onClick={() => setTesting(t => !t)}>{testing ? "सूची · Show the list" : "स्मरणपरीक्षा · Test yourself"}</button>
          </div>
        </div>
        {testing
          ? <MemoryTest key={col} d={d} cols={col === "overview" ? OVERVIEW : [col]} onClose={() => setTesting(false)} />
          : <>
              <input className="sp-f-search" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Search a verb, a meaning or any form: गम्, go, गत्वा…" aria-label="Search the verbs" />
              <FormList d={d} col={col} q={q} one={one} />
            </>}
        </>}
      </>}
    </div>);
};

/** inside a lesson's Learn step: the full list for the form the lesson teaches */
export const LessonForms: React.FC<{ cols: string[]; open: (col: string) => void }> = ({ cols, open }) => {
  const S = useSaDeva();
  const { d } = useForms();
  const [all, setAll] = useState(false);
  if (!d) return null;
  return (
    <section className="sp-f-lesson">
      <h4>{S("रूपसूची")} · Forms to remember <span className="ks-l-en">— {d.verbs.length} everyday verbs</span></h4>
      {cols.map(c => (
        <div key={c} className="sp-f-lessoncol">
          <p><b className="ks-l-sa">{S(d.cols[c][0])}</b> · {d.cols[c][1]}{isTense(c) ? " — all nine forms" : ""}</p>
          <FormList d={d} col={c} q="" limit={all ? undefined : 8} />
          <div className="sp-f-more">
            <button className="un-link" onClick={() => setAll(a => !a)}>{all ? "Show fewer" : `Show all ${d.verbs.filter(v => cellForms(v, c).length).length}`}</button>
            <button className="un-link" onClick={() => open(c)}>Open in व्याकरणम् › रूपसूची · test yourself →</button>
          </div>
        </div>))}
    </section>);
};
