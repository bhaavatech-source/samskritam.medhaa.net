// ═══════════════════════════════════════════════════════════════
//  speak/Samvada.tsx — संवादः: a conversation of about 200–250 words after every unit of five lessons
//  (#speak/samvada/1-05). Three ways to use it:
//    पठत शृणुत  read and listen: every line can be played, or the whole conversation in turn; the
//               meaning stays hidden until the line is tapped
//    भूमिका      play a part: choose a speaker; the other lines are read aloud, and at your lines the
//               meaning is shown and you say the Sanskrit before checking
//    प्रश्नाः     five questions in Sanskrit about the conversation; the best score is kept in this browser
//  Data: sambhashanam.json → conv (data-source/24-sambhashanam/samvada_*.py).
// ═══════════════════════════════════════════════════════════════
import React, { useEffect, useMemo, useRef, useState } from "react";
import { shuffle } from "../data";
import { useLang } from "../settings";
import { useSaDeva } from "../i18n/script";
import { speak, speakThen } from "../speech";
import { KsTop } from "../kosha/Kosha";
import { saveConvScore, readConvScores, type Conv } from "./course";

type Line = Conv["l"][number];
const MEAN: Record<string, number> = { en: 2, hi: 3, te: 4 };
const meaningOf = (l: Line, lang: string) => l[MEAN[lang] ?? 2];
const Say: React.FC<{ t: string }> = ({ t }) => <button className="ks-speak" onClick={() => speak(t)} aria-label={`Listen: ${t}`}>🔊</button>;
type Mode = "read" | "role" | "quiz";

export const SamvadaView: React.FC<{ c: Conv; n: number; total: number; prev?: Conv; next?: Conv; open: (after: string) => void; back: () => void }> =
  ({ c, n, total, prev, next, open, back }) => {
  const S = useSaDeva();
  const [mode, setMode] = useState<Mode>("read");
  const tab = (m: Mode, sa: string, en: string) => (
    <button role="tab" aria-selected={mode === m} className={`ks-tag ${mode === m ? "on" : ""}`} onClick={() => setMode(m)}>{S(sa)} · {en}</button>);
  return (
    <div className="ks sp-page sv-page">
      <div className="sp-crumbs"><button className="un-link" onClick={back}>← सम्भाषणम् · all lessons</button><span>संवादः {n} / {total}</span></div>
      <KsTop title={`संवादः · ${S(c.sa)}`} en={c.en} sub={c.scene} />
      <p className="sv-cast"><span>{S("पात्राणि")} · Speakers:</span>{c.sp.map(([sa, en], k) => <span key={k} className={`sv-who sv-s${k % 5}`}><b className="ks-l-sa">{S(sa)}</b> {en}</span>)}</p>
      <div className="sp-modes" role="tablist" aria-label="Way of practising">
        {tab("read", "पठत शृणुत", "Read and listen")}
        {tab("role", "भूमिका", "Play a part")}
        {tab("quiz", "प्रश्नाः", "Questions")}
      </div>
      {mode === "read" ? <ReadListen c={c} /> : mode === "role" ? <RolePlay key={c.after} c={c} toQuiz={() => setMode("quiz")} /> : <Quiz key={c.after} c={c} />}
      <div className="sp-nav">
        {prev ? <button onClick={() => open(prev.after)}>← संवादः {n - 1} {S(prev.sa)}</button> : <span />}
        {next ? <button onClick={() => open(next.after)}>संवादः {n + 1} {S(next.sa)} →</button> : <span />}
      </div>
    </div>);
};

/** one line: speaker, the Sanskrit (tap for the meaning), listen */
const LineRow: React.FC<{ c: Conv; l: Line; open: boolean; toggle: () => void; playing?: boolean; lang: string }> = ({ c, l, open, toggle, playing, lang }) => {
  const S = useSaDeva();
  const ref = useRef<HTMLLIElement>(null);
  useEffect(() => { if (playing) ref.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [playing]);
  return (
    <li ref={ref} className={`sv-line sv-s${l[0] % 5} ${playing ? "playing" : ""}`}>
      <span className="sv-who ks-l-sa">{S(c.sp[l[0]][0])}</span>
      <div className="sv-body">
        <div className="sv-sa"><button className="ks-l-sa" onClick={toggle} aria-expanded={open}>{S(l[1])}</button><Say t={l[1]} /></div>
        {open && <p className="sv-mean" dir="auto">{meaningOf(l, lang)}</p>}
      </div>
    </li>);
};

const ReadListen: React.FC<{ c: Conv }> = ({ c }) => {
  const S = useSaDeva(); const lang = useLang();
  const [shown, setShown] = useState<Set<number>>(new Set());
  const [playing, setPlaying] = useState<number | null>(null);
  useEffect(() => {
    if (playing === null) return;
    return speakThen(c.l[playing][1], () => setPlaying(p => p !== null && p + 1 < c.l.length ? p + 1 : null));
  }, [playing, c]);
  const allShown = shown.size === c.l.length;
  const toggle = (i: number) => setShown(p => { const s = new Set(p); if (s.has(i)) s.delete(i); else s.add(i); return s; });
  return <>
    <div className="sp-listenhead">
      <p className="ks-l-en">Read or listen to each line and try to understand it; tap a line to see its meaning.</p>
      <span className="sv-btns">
        {playing === null
          ? <button className="sp-ghost" onClick={() => setPlaying(0)}>▶ {S("सर्वं शृणुत")} · Play all</button>
          : <button className="sp-ghost" onClick={() => setPlaying(null)}>■ {S("विरमत")} · Stop</button>}
        <button className="un-link" onClick={() => setShown(allShown ? new Set() : new Set(c.l.map((_, i) => i)))}>{allShown ? "अर्थान् गोपयत · Hide meanings" : "सर्वान् अर्थान् दर्शयत · Show all meanings"}</button>
      </span>
    </div>
    {!["en", "hi", "te"].includes(lang) && <p className="ks-note-plain">Meanings are shown in English for now; other languages are being added.</p>}
    <ol className="sv-lines">{c.l.map((l, i) => <LineRow key={i} c={c} l={l} lang={lang} open={shown.has(i)} toggle={() => toggle(i)} playing={playing === i} />)}</ol>
  </>;
};

/** भूमिका: the learner speaks one part; the other lines are read aloud and move on by themselves */
const RolePlay: React.FC<{ c: Conv; toQuiz: () => void }> = ({ c, toQuiz }) => {
  const S = useSaDeva(); const lang = useLang();
  const [role, setRole] = useState<number | null>(null);
  const [pos, setPos] = useState(0);
  const [said, setSaid] = useState(false);
  const [auto, setAuto] = useState(true);
  const cur = c.l[pos];
  const mine = cur && cur[0] === role;
  const nextLine = () => { setSaid(false); setPos(p => p + 1); };
  useEffect(() => {                                   // the other speakers' lines are read aloud
    if (role === null || !cur || mine) return;
    return speakThen(cur[1], () => { if (auto) nextLine(); });
  }, [role, pos, auto]);                              // eslint-disable-line react-hooks/exhaustive-deps
  if (role === null) return (
    <div className="sv-choose">
      <p>{S("भूमिकां चिनुत")} · Choose your part. The other lines are read aloud; at your lines you see the meaning and say the Sanskrit yourself.</p>
      <div className="ks-chips">{c.sp.map(([sa, en], k) => c.l.some(l => l[0] === k) &&
        <button key={k} className={`sp-chip sv-s${k % 5}`} onClick={() => { setRole(k); setPos(0); setSaid(false); }}><b className="ks-l-sa">{S(sa)}</b> {en} <small>({c.l.filter(l => l[0] === k).length} lines)</small></button>)}</div>
    </div>);
  const myLines = c.l.filter(l => l[0] === role).length;
  return <>
    <div className="sv-rolehead">
      <span>{S("भवान् / भवती")} · You are <b className="ks-l-sa">{S(c.sp[role][0])}</b> ({myLines} lines)</span>
      <label className="sv-auto"><input type="checkbox" checked={auto} onChange={e => setAuto(e.target.checked)} /> move on after each line</label>
      <button className="un-link" onClick={() => setRole(null)}>change part</button>
    </div>
    <ol className="sv-lines">
      {c.l.slice(0, pos).map((l, i) => <LineRow key={i} c={c} l={l} lang={lang} open={false} toggle={() => speak(l[1])} />)}
      {cur && (mine
        ? <li className={`sv-line sv-s${cur[0] % 5} sv-turn`}>
            <span className="sv-who ks-l-sa">{S(c.sp[cur[0]][0])}</span>
            <div className="sv-body">
              <p className="sv-prompt">{S("भवतः वारः")} · Your turn — say this in Sanskrit:</p>
              <p className="sv-mean" dir="auto">{meaningOf(cur, lang)}</p>
              {said
                ? <div className="sv-sa"><b className="ks-l-sa">{S(cur[1])}</b><Say t={cur[1]} /></div>
                : <button className="sp-reveal" onClick={() => { setSaid(true); speak(cur[1]); }}>उक्तम् · I said it — show the Sanskrit</button>}
            </div>
          </li>
        : <LineRow c={c} l={cur} lang={lang} open={false} toggle={() => speak(cur[1])} playing />)}
    </ol>
    {cur
      ? <div className="sp-stepnav"><span className="ks-l-en">{pos + 1} / {c.l.length}</span>
          <button className="sp-go" onClick={nextLine} disabled={mine && !said}>अग्रे · Next →</button></div>
      : <div className="sv-end">
          <p><b>{S("समाप्तम्")}!</b> · You have spoken all {myLines} lines of {S(c.sp[role][0])}.</p>
          <span className="ks-chips">
            <button className="sp-ghost" onClick={() => { setPos(0); setSaid(false); }}>पुनः · Again</button>
            <button className="sp-ghost" onClick={() => setRole(null)}>अन्या भूमिका · Another part</button>
            <button className="sp-go" onClick={toQuiz}>प्रश्नाः · Questions →</button>
          </span>
        </div>}
  </>;
};

const Quiz: React.FC<{ c: Conv }> = ({ c }) => {
  const S = useSaDeva();
  const [round, setRound] = useState(0);
  const qs = useMemo(() => c.q.map(q => ({ q, opts: shuffle([...q[2]]) })), [c, round]);    // eslint-disable-line react-hooks/exhaustive-deps
  const [i, setI] = useState(0);
  const [chosen, setChosen] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const best = readConvScores()[c.after];
  if (i >= qs.length) {
    const pct = Math.round(100 * score / qs.length);
    return (
      <div className="sp-result">
        <p className="sp-bigscore">{pct}%</p>
        <p>{score} / {qs.length} {S("सम्यक्")} · correct{best !== undefined ? ` · best so far ${Math.max(best, pct)}%` : ""}</p>
        <span className="ks-chips"><button className="sp-go" onClick={() => { setRound(r => r + 1); setI(0); setScore(0); setChosen(null); }}>पुनः · Try again</button></span>
      </div>);
  }
  const { q, opts } = qs[i];
  const answer = (o: string) => {
    setChosen(o);
    const ok = o === q[3]; const s = score + (ok ? 1 : 0);
    if (ok) setScore(s);
    if (i === qs.length - 1) saveConvScore(c.after, Math.round(100 * s / qs.length));
  };
  const right = chosen === q[3];
  return (
    <div className="sp-practice">
      <div className="sp-ptop"><span>{i + 1} / {qs.length}</span><span className="sp-bar" aria-hidden="true"><span style={{ width: `${100 * i / qs.length}%` }} /></span><span>Score: {score}</span></div>
      <div className="ks-head"><p className="sp-prompt ks-l-sa">{S(q[0])}</p><Say t={q[0]} /></div>
      <p className="ks-l-en">{q[1]}</p>
      <div className="un-opts">{opts.map((o, k) => (
        <button key={k} onClick={() => answer(o)} disabled={chosen !== null}
          className={`un-opt ks-l-sa ${chosen === null ? "" : o === q[3] ? "ok" : o === chosen ? "bad" : "dim"}`}>{S(o)}</button>))}</div>
      {chosen !== null && <>
        <p className={`un-verdict ${right ? "ok" : "bad"}`}>{right ? "साधु! · Correct" : <>उत्तरम् · Answer: <span className="ks-l-sa">{S(q[3])}</span></>}</p>
        <div className="sp-stepnav"><span /><button className="sp-go" onClick={() => { setI(i + 1); setChosen(null); }}>{i === qs.length - 1 ? "फलम् · See the score" : "अग्रे · Next →"}</button></div>
      </>}
    </div>);
};
