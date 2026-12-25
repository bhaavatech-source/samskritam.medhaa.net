// ═══════════════════════════════════════════════════════════════
//  kosha/Linga.tsx — लिङ्गभेदाः: the masculine, feminine and neuter forms of kṛdanta and taddhita words,
//  and their full declensions (8 cases × 3 numbers) on tap.
//  Data: app/public/linga/<root id>.json and app/public/linga/taddhita.json
//  (data-source/30-linga-rupa/build_linga_rupa.py, derived with vidyut-prakriya).
//  Used by the रूपसारणी tables, the सम्भाषणम् verb lists, the धातुकोशः participles and the तद्धित examples.
// ═══════════════════════════════════════════════════════════════
import React, { useEffect, useState } from "react";

export type Decl = string[][];                                  // [number: एक, द्वि, बहु][case: प्रथमा … सम्बोधनम्]
export type GenderKey = "m" | "f" | "n";
export type LingaFile = Record<string, Partial<Record<GenderKey, Decl>>>;

export const GENDER: Record<GenderKey, [string, string, string]> = {
  m: ["पुंलिङ्गम्", "पुं", "masculine"], f: ["स्त्रीलिङ्गम्", "स्त्री", "feminine"], n: ["नपुंसकलिङ्गम्", "नपुं", "neuter"],
};
const CASES: [string, string][] = [["प्रथमा", "nom."], ["द्वितीया", "acc."], ["तृतीया", "instr."], ["चतुर्थी", "dat."],
  ["पञ्चमी", "abl."], ["षष्ठी", "gen."], ["सप्तमी", "loc."], ["सम्बोधनम्", "voc."]];
const NUMBERS = ["एकवचनम्", "द्विवचनम्", "बहुवचनम्"];

const url = (f: string) => new URL(`linga/${f}`, document.baseURI).href;
const files = new Map<string, Promise<LingaFile | null>>();
/** the declensions of one root's kṛdantas (or "taddhita" for the taddhita examples); null if there are none */
export function loadLinga(id: string): Promise<LingaFile | null> {
  if (!files.has(id)) files.set(id, fetch(url(`${id}.json`)).then(r => (r.ok ? r.json() : null)).catch(() => null));
  return files.get(id)!;
}
export function useLinga(id?: string | null): LingaFile | null {
  const [d, setD] = useState<LingaFile | null>(null);
  useEffect(() => { let on = true; setD(null); if (id) loadLinga(id).then(x => { if (on) setD(x); }); return () => { on = false; }; }, [id]);
  return d;
}

/** "पुं पठितः · स्त्री पठिता · नपुं पठितम्" — only the genders the word has */
export const LingaNoms: React.FC<{ g?: string[]; S: (t: string) => string; onOpen?: () => void; className?: string }> = ({ g, S, onOpen, className }) => {
  if (!g || !g.some(Boolean)) return null;
  const body = (["m", "f", "n"] as GenderKey[]).map((k, i) => g[i] ? <span key={k} className="lg-n"><small>{S(GENDER[k][1])}</small> <b className="ks-l-sa">{S(g[i])}</b></span> : null);
  return onOpen
    ? <button type="button" className={`lg-noms lg-open ${className ?? ""}`} onClick={e => { e.stopPropagation(); onOpen(); }} title="All forms in every gender">{body}<span className="lg-more">रूपाणि ›</span></button>
    : <span className={`lg-noms ${className ?? ""}`}>{body}</span>;
};

/** the declension tables of one word in each of its genders (a panel over the page) */
export const DeclPanel: React.FC<{ fileId: string; entry: string; title: string; sub?: string; S: (t: string) => string; onClose: () => void }> = ({ fileId, entry, title, sub, S, onClose }) => {
  const file = useLinga(fileId);
  const forms = file?.[entry];
  const keys = (["m", "f", "n"] as GenderKey[]).filter(k => forms?.[k]);
  const [g, setG] = useState<GenderKey | "all">("all");
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", esc); return () => document.removeEventListener("keydown", esc);
  }, [onClose]);
  const shown = g === "all" ? keys : keys.filter(k => k === g);
  return (
    <div className="lg-back" role="dialog" aria-modal="true" aria-label={`${title}: forms`} onClick={onClose}>
      <div className="lg-panel" onClick={e => e.stopPropagation()}>
        <div className="lg-head">
          <div><b className="ks-l-sa">{S(title)}</b>{sub && <small> · {S(sub)}</small>}</div>
          <button type="button" className="lg-x" onClick={onClose} aria-label="Close">✕</button>
        </div>
        {!file && <p className="ks-note-plain" role="status">रूपाणि आनीयन्ते… · Loading…</p>}
        {file && !forms && <p className="ks-note-plain">The full forms of this word are not available yet.</p>}
        {forms && <>
          {keys.length > 1 && <div className="lg-tabs" role="tablist">
            <button role="tab" aria-selected={g === "all"} className={`ks-tag ${g === "all" ? "on" : ""}`} onClick={() => setG("all")}>{S("त्रिषु लिङ्गेषु")} · all</button>
            {keys.map(k => <button key={k} role="tab" aria-selected={g === k} className={`ks-tag ${g === k ? "on" : ""}`} onClick={() => setG(k)}>{S(GENDER[k][0])} · {GENDER[k][2]}</button>)}
          </div>}
          <div className={`lg-tables ${shown.length > 1 ? "multi" : ""}`}>
            {shown.map(k => (
              <div key={k} className="lg-one">
                <h5>{S(GENDER[k][0])} <small>{GENDER[k][2]}</small></h5>
                <div className="ks-table-wrap"><table className="ks-table lg-table">
                  <thead><tr><th>{S("विभक्तिः")}</th>{NUMBERS.map(n => <th key={n}>{S(n)}</th>)}</tr></thead>
                  <tbody>{CASES.map(([c, en], ci) => (
                    <tr key={c}><th>{S(c)} <small>{en}</small></th>{[0, 1, 2].map(n => <td key={n} className="ks-form ks-l-sa">{S(forms[k]![n]?.[ci] || "—")}</td>)}</tr>))}</tbody>
                </table></div>
              </div>))}
          </div>
        </>}
      </div>
    </div>);
};
