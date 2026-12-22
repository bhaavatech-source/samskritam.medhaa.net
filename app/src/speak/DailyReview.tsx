// ═══════════════════════════════════════════════════════════════
//  speak/DailyReview.tsx — पुनरावृत्तिः: the daily review of सम्भाषणम्  (#speak/review)
//  Everything from the lessons the learner has completed comes back on a spaced schedule
//  (review.ts): sentences, the lesson exercises answered wrongly, and verb forms.
//  How an item is asked depends on how well it is known:
//    new          → choose the meaning, or hear it (no text) and choose the meaning
//    known a bit  → build it from word tiles, or hear it
//    known        → संस्कृतेन वदत: see the meaning, say or type the Sanskrit, then check
//  Forms: choose the form first, later type or say it.
// ═══════════════════════════════════════════════════════════════
import React, { useEffect, useMemo, useState } from "react";
import { shuffle } from "../data";
import { useLang } from "../settings";
import { useSaDeva } from "../i18n/script";
import { romanToDeva } from "../i18n/typeDeva";
import { speak } from "../speech";
import { KsTop } from "../kosha/Kosha";
import { loadForms, LESSON_FORMS, formItemsFor, formItem, type FormsData } from "./forms";
import { PASS, lessonMeanings, words, norm, FIXED, sameMultiset, type Course, type Lesson } from "./course";
import { grade, planSession, stats, readStore, compareWords, normWord, MASTERED, dayStr } from "./review";

const canSpeak = () => typeof window !== "undefined" && !!((window as unknown as { responsiveVoice?: unknown }).responsiveVoice || window.speechSynthesis);

/** everything the learner may review: the items of each completed lesson, in course order */
function candidatesOf(data: Course, progress: Record<string, number>, forms: FormsData | null, lang: string): string[] {
  const out: string[] = [];
  for (const l of data.lessons) {
    if ((progress[l.id] ?? 0) < PASS) continue;
    const { clear } = lessonMeanings(l, lang);
    l.s.forEach((_, i) => { if (clear[i]) out.push(`s:${l.id}:${i}`); });
    if (forms && LESSON_FORMS[l.id]) out.push(...formItemsFor(forms, LESSON_FORMS[l.id]));
  }
  return out;
}
function validator(data: Course, forms: FormsData | null) {
  const byId = new Map(data.lessons.map(l => [l.id, l]));
  return (id: string) => {
    const [k, a, b] = id.split(":");
    if (k === "s") return !!byId.get(a)?.s[Number(b)];
    if (k === "x") return !!byId.get(a)?.ex[Number(b)];
    if (k === "f") return !!forms?.verbs.some(v => v.id === a);
    return false;
  };
}

/** the numbers for the card on the course page; loads the verb forms in the background */
export function useReviewSummary(data: Course | null, progress: Record<string, number>) {
  const lang = useLang();
  const [forms, setForms] = useState<FormsData | null>(null);
  useEffect(() => { if (data && Object.values(progress).some(p => p >= PASS)) loadForms().then(setForms, () => { /* forms optional */ }); }, [data, progress]);
  return useMemo(() => data ? stats(candidatesOf(data, progress, forms, lang), validator(data, forms)) : null, [data, progress, forms, lang]);
}

/** the card on the course page */
export const ReviewCard: React.FC<{ data: Course; progress: Record<string, number>; open: () => void }> = ({ data, progress, open }) => {
  const st = useReviewSummary(data, progress);
  if (!st) return null;
  const started = st.total > 0;
  const todo = st.due + st.newAvail;
  return (
    <div className={`rv-card ${todo ? "" : "rv-done"}`}>
      <div>
        <b className="ks-l-sa">पुनरावृत्तिः · Daily review</b>
        {!started ? <span>Finish your first lesson and its sentences start coming back here, so that you keep them.</span>
          : <span>{todo ? `${st.due} due today${st.newAvail ? ` · ${st.newAvail} new` : ""}` : "All done for today — come back tomorrow."}
              {" · "}{st.mastered} mastered of {st.total}{st.streak ? ` · ${st.streak}-day streak 🔥` : ""}</span>}
      </div>
      {started && <button className={todo ? "sp-go" : "sp-ghost"} onClick={open}>{todo ? "आरभताम् · Start review →" : "अधिकम् · Practise more"}</button>}
    </div>);
};

type RQ =
  | { id: string; kind: "mean" | "listen" | "ex" | "formc"; prompt: string; sub?: string; ask: string; options: string[]; answer: string; audio?: string; hint?: string }
  | { id: string; kind: "build"; prompt: string; ask: string; answer: string; target: string[]; tiles: string[] }
  | { id: string; kind: "say" | "formsay"; prompt: string; sub?: string; ask: string; answer: string; accept: string[]; audio: string };

function makeQ(id: string, data: Course, forms: FormsData | null, lang: string, box: number): RQ | null {
  const [k, a, b] = id.split(":");
  if (k === "f") {
    if (!forms) return null;
    const f = formItem(forms, id, lang); if (!f) return null;
    if (box >= 2) return { id, kind: "formsay", prompt: f.prompt, sub: f.sub, ask: "रूपं वदत लिखत वा · Say or type the form", answer: f.answer, accept: f.all, audio: f.all[0] };
    return { id, kind: "formc", prompt: f.prompt, sub: f.sub, ask: "रूपं चिनुत · Choose the form", options: f.options, answer: f.all[0] };
  }
  const l: Lesson | undefined = data.lessons.find(x => x.id === a); if (!l) return null;
  if (k === "x") {
    const e = l.ex[Number(b)]; if (!e) return null;
    return { id, kind: "ex", prompt: e[1], ask: e[0] === "c" ? "उचितं चिनुत · Choose the right one" : `परिवर्तयत · ${e[4]}`, hint: e[0] === "c" ? e[4] : "",
      options: shuffle([...e[2]]), answer: e[3] };
  }
  const i = Number(b); const s = l.s[i]; if (!s) return null;
  const { text, clear } = lessonMeanings(l, lang);
  const sa = s[0]; const mean = text[i];
  const ws = words(sa);
  const tileable = ws.length >= 3 && ws.length <= 7 && !sa.includes(",") && !ws.some(w => FIXED.has(w));
  const mode = box >= 2 ? "say" : box === 1 ? (tileable && Math.random() < 0.6 ? "build" : canSpeak() ? "listen" : "mean") : (canSpeak() && Math.random() < 0.5 ? "listen" : "mean");
  if (mode === "say") return { id, kind: "say", prompt: mean, sub: `${l.id} · ${l.en}`, ask: "संस्कृतेन वदत · Say it in Sanskrit", answer: sa, accept: [sa], audio: sa };
  if (mode === "build") {
    const own = new Set(ws.map(norm));
    const others = [...new Set(l.s.flatMap(x => words(x[0])))].filter(w => !own.has(norm(w)) && !w.includes(","));
    const alike = others.filter(w => ws.some(t => t.slice(0, 2) === w.slice(0, 2)));
    const extra = [...shuffle(alike), ...shuffle(others)].filter((w, n, arr) => arr.indexOf(w) === n).slice(0, 2);
    return { id, kind: "build", prompt: mean, ask: "वाक्यं रचयत · Make the sentence (any word order)", answer: ws.join(" "), target: ws, tiles: shuffle([...ws, ...extra]) };
  }
  const pool = [...new Set(l.s.map((_, j) => j).filter(j => j !== i && clear[j] && text[j] !== mean).map(j => text[j]))];
  const options = shuffle([mean, ...shuffle(pool).slice(0, 3)]);
  return mode === "listen"
    ? { id, kind: "listen", prompt: sa, ask: "श्रुत्वा अर्थं चिनुत · Listen, then choose the meaning", options, answer: mean, audio: sa }
    : { id, kind: "mean", prompt: sa, ask: "अर्थं चिनुत · Choose the meaning", options, answer: mean, audio: sa };
}

export const ReviewView: React.FC<{ data: Course; progress: Record<string, number>; back: () => void }> = ({ data, progress, back }) => {
  const S = useSaDeva(); const lang = useLang();
  const [forms, setForms] = useState<FormsData | null>(null);
  const [formsTried, setFormsTried] = useState(false);
  useEffect(() => { loadForms().then(setForms, () => undefined).finally(() => setFormsTried(true)); }, []);
  const [round, setRound] = useState(0);
  const [extra, setExtra] = useState(false);             // "practise more": the whole set, not only what is due
  const plan = useMemo(() => {
    if (!formsTried) return null;
    const cands = candidatesOf(data, progress, forms, lang); const valid = validator(data, forms);
    const p = planSession(cands, valid);
    let ids = [...p.due, ...p.fresh];
    if (!ids.length && extra) ids = shuffle(cands.filter(valid)).slice(0, 15);
    // mix them, but keep new items after the first few due ones
    return shuffle(ids).sort((x, y) => Number(p.fresh.includes(x)) - Number(p.fresh.includes(y)) || 0);
  }, [formsTried, data, progress, forms, lang, round, extra]);   // eslint-disable-line react-hooks/exhaustive-deps

  const [queue, setQueue] = useState<string[]>([]);
  const [pos, setPos] = useState(0);
  const [firstTry, setFirstTry] = useState<Record<string, boolean>>({});
  useEffect(() => { if (plan) { setQueue(plan); setPos(0); setFirstTry({}); } }, [plan]);

  const id = queue[pos];
  const box = id ? readStore().cards[id]?.b ?? 0 : 0;
  const q = useMemo(() => id ? makeQ(id, data, forms, lang, box) : null, [id, pos]);   // eslint-disable-line react-hooks/exhaustive-deps

  const finish = (ok: boolean) => {
    if (!id) return;
    if (!(id in firstTry)) { grade(id, ok); setFirstTry(f => ({ ...f, [id]: ok })); }
    if (!ok && queue.indexOf(id, pos + 1) < 0 && queue.filter(x => x === id).length < 2) setQueue(qq => [...qq, id]);   // once more at the end
  };
  const next = () => { setPos(p => p + 1); window.scrollTo(0, 0); };

  if (!plan) return <div className="ks sp-page"><p className="ks-note-plain" role="status">पुनरावृत्तिः सज्जीक्रियते… · Getting your review ready…</p></div>;
  const head = (
    <>
      <div className="sp-crumbs"><button className="un-link" onClick={back}>← सम्भाषणम् · all lessons</button><span /></div>
      <KsTop title="पुनरावृत्तिः" en="Daily review" sub="A few minutes a day keeps what you have learnt. Items you know come back less and less often; mistakes come back tomorrow. An item is mastered once you have it right on three different days." />
    </>);
  if (!queue.length) {
    const st = stats(candidatesOf(data, progress, forms, lang), validator(data, forms));
    return (
      <div className="ks sp-page">{head}
        <div className="sp-done pass">
          <p className="sp-verdict">{st.total ? "आजस्य पुनरावृत्तिः समाप्ता · Nothing is due today." : "Complete a lesson first — its sentences then come back here."}</p>
          {st.total > 0 && <p>{st.mastered} mastered · {st.learning} learning · {st.unseen} not yet seen{st.streak ? ` · ${st.streak}-day streak` : ""}</p>}
          <div className="sp-donebtns">
            {st.total > 0 && <button className="sp-ghost" onClick={() => { setExtra(true); setRound(r => r + 1); }}>अधिकम् · Practise 15 more anyway</button>}
            <button className="sp-go" onClick={back}>सम्भाषणम् · Back to the course</button>
          </div>
        </div>
      </div>);
  }
  if (pos >= queue.length) {
    const tried = Object.values(firstTry); const right = tried.filter(Boolean).length;
    const st = stats(candidatesOf(data, progress, forms, lang), validator(data, forms));
    const tomorrow = Object.values(readStore().cards).filter(c => c.due <= dayStr(new Date(Date.now() + 864e5))).length;
    return (
      <div className="ks sp-page">{head}
        <div className="sp-done pass">
          <p className="sp-bigscore">{right} / {tried.length}</p>
          <p className="sp-verdict">साधु! · Review done for today{st.streak > 1 ? ` — ${st.streak} days in a row 🔥` : ""}.</p>
          <p>{st.mastered} mastered · {st.learning} learning · about {tomorrow} due tomorrow</p>
          <div className="sp-donebtns">
            <button className="sp-ghost" onClick={() => { setExtra(true); setRound(r => r + 1); }}>अधिकम् · Practise more</button>
            <button className="sp-go" onClick={back}>सम्भाषणम् · Back to the course</button>
          </div>
        </div>
      </div>);
  }
  return (
    <div className="ks sp-page">{head}
      <div className="ks-card">
        <div className="sp-practice">
          <div className="sp-ptop"><span>{pos + 1} / {queue.length}</span><span className="sp-bar" aria-hidden="true"><span style={{ width: `${100 * pos / queue.length}%` }} /></span>
            <span>{box >= MASTERED ? "known well" : box >= 2 ? "getting there" : box === 1 ? "learning" : "new"}</span></div>
          {q ? <Question key={`${id}-${pos}`} q={q} S={S} onAnswer={finish} onNext={next} /> : <SkipMissing onNext={next} />}
        </div>
      </div>
    </div>);
};

const SkipMissing: React.FC<{ onNext: () => void }> = ({ onNext }) => { useEffect(onNext, [onNext]); return null; };

const Question: React.FC<{ q: RQ; S: (t: string) => string; onAnswer: (ok: boolean) => void; onNext: () => void }> = ({ q, S, onAnswer, onNext }) => {
  const [done, setDone] = useState<null | { ok: boolean; note?: string }>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [built, setBuilt] = useState<number[]>([]);
  const [typed, setTyped] = useState("");
  const [shown, setShown] = useState(false);              // "say" without typing: the answer is shown, waiting for the learner's own verdict
  useEffect(() => { if (q.kind === "listen") speak(q.audio!); }, [q]);
  const settle = (ok: boolean, note?: string) => { setDone({ ok, note }); onAnswer(ok); };
  const sayAnswer = () => { if ("audio" in q && q.audio) speak(q.audio); };

  let body: React.ReactNode;
  if (q.kind === "mean" || q.kind === "listen" || q.kind === "ex" || q.kind === "formc") {
    const saOpts = q.kind === "ex" || q.kind === "formc";
    body = <>
      {q.kind === "listen"
        ? <div className="rv-listen"><button className="rv-play" onClick={() => speak(q.audio!)} aria-label="Play the sentence again">🔊</button>
            <span>{done ? <b className="ks-l-sa">{S(q.prompt)}</b> : "Listen — the sentence is hidden until you answer."}</span></div>
        : <div className="ks-head"><p className="sp-prompt ks-l-sa">{S(q.prompt)}</p>{q.kind === "mean" && <button className="ks-speak" onClick={() => speak(q.audio!)} aria-label="Listen">🔊</button>}</div>}
      {q.sub && <p className="ks-l-en">{S(q.sub)}</p>}
      {q.hint && <p className="ks-l-en">{q.hint}</p>}
      <div className="un-opts">{q.options.map((o, k) => (
        <button key={k} disabled={!!done} dir="auto" onClick={() => { setChosen(o); settle(o === q.answer); }}
          className={`un-opt ${saOpts ? "ks-l-sa" : ""} ${!done ? "" : o === q.answer ? "ok" : o === chosen ? "bad" : "dim"}`}>{saOpts ? S(o) : o}</button>))}</div>
    </>;
  } else if (q.kind === "build") {
    body = <>
      <p className="sp-prompt" dir="auto">{q.prompt}</p>
      <div className="sp-built ks-l-sa" aria-live="polite">{built.map(k => S(q.tiles[k])).join(" ") || " "}</div>
      <div className="sp-tiles">{q.tiles.map((w, k) => (
        <button key={k} className="sp-tile ks-l-sa" disabled={built.includes(k) || !!done} onClick={() => setBuilt([...built, k])}>{S(w)}</button>))}</div>
      {!done && <div className="sp-buildbtns">
        <button className="un-link" disabled={!built.length} onClick={() => setBuilt(built.slice(0, -1))}>↶ undo</button>
        <button className="un-link" disabled={!built.length} onClick={() => setBuilt([])}>✕ clear</button>
        <button className="sp-go" disabled={!built.length} onClick={() => settle(sameMultiset(built.map(k => q.tiles[k]), q.target))}>परीक्षत · Check</button>
      </div>}
    </>;
  } else {
    const deva = romanToDeva(typed);
    const check = () => {
      if (q.kind === "formsay") {
        const ok = q.accept.some(a => normWord(a) === normWord(deva.trim()));
        settle(ok, ok ? "" : `You wrote ${deva.trim()}.`);
      } else {
        const r = compareWords(deva, q.answer);
        settle(r.ok, r.ok ? "" : [r.missing.length ? `Missing: ${r.missing.join(", ")}` : "", r.extra.length ? `Not in the answer: ${r.extra.join(", ")}` : ""].filter(Boolean).join(" · "));
      }
      sayAnswer();
    };
    body = <>
      <p className={q.kind === "formsay" ? "sp-prompt ks-l-sa" : "sp-prompt"} dir="auto">{q.kind === "formsay" ? S(q.prompt) : q.prompt}</p>
      {q.sub && <p className="ks-l-en">{S(q.sub)}</p>}
      {!done && !shown && <>
        <p className="ks-l-en rv-tip">First say it aloud. Then type it to check, or just show the answer.</p>
        <input className="rv-type ks-l-sa" value={typed} onChange={e => setTyped(e.target.value)} autoComplete="off" autoCapitalize="off" spellCheck={false}
          onKeyDown={e => { if (e.key === "Enter" && typed.trim()) check(); }}
          placeholder={q.kind === "formsay" ? "Type the form: गच्छति or gacchati" : "Type in Devanāgarī or Roman: ahaM gacchAmi"} aria-label="Your answer" />
        {typed && deva !== typed && <p className="rv-preview ks-l-sa" aria-live="polite">{deva}</p>}
        <div className="sp-buildbtns">
          <button className="un-link" onClick={() => { setShown(true); sayAnswer(); }}>उत्तरं दर्शयतु · I said it — show the answer</button>
          <button className="sp-go" disabled={!typed.trim()} onClick={check}>परीक्षत · Check</button>
        </div>
      </>}
      {shown && !done && <>
        <div className="rv-answer"><b className="ks-l-sa">{S(q.answer)}</b><button className="ks-speak" onClick={sayAnswer} aria-label="Listen">🔊</button></div>
        <p className="ks-l-en">Was yours the same (any word order is fine)?</p>
        <div className="sp-buildbtns">
          <button className="sp-ghost" onClick={() => settle(false)}>✗ पुनः · Not yet</button>
          <button className="sp-go" onClick={() => settle(true)}>✓ आम् · I had it right</button>
        </div>
      </>}
    </>;
  }

  return <>
    <p className="un-ask">{S(q.ask)}</p>
    {body}
    {done && <>
      <p className={`un-verdict ${done.ok ? "ok" : "bad"}`}>{done.ok ? "साधु! · Correct" : <>उत्तरम् · Answer: <span className={q.kind === "mean" || q.kind === "listen" ? "" : "ks-l-sa"}>{q.kind === "mean" || q.kind === "listen" ? q.answer : S(q.answer)}</span></>}
        {(q.kind === "say" || q.kind === "formsay" || q.kind === "build" || q.kind === "listen") && <button className="ks-speak" onClick={() => speak("audio" in q && q.audio ? q.audio : q.answer)} aria-label="Listen">🔊</button>}</p>
      {done.note && <p className="ks-l-en sp-why ks-l-sa">{done.note}</p>}
      {!done.ok && <p className="ks-l-en">It comes back at the end of this session, and again tomorrow.</p>}
      <div className="un-next"><span /><button className="on" onClick={onNext}>अग्रे · Next</button></div>
    </>}
  </>;
};
