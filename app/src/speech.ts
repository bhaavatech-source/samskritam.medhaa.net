// speech.ts — read Sanskrit aloud.
//  1. the Samskrita-vāk recording of the text, when there is one (public/vak-audio)
//  2. otherwise the browser's Hindi voice
//
// Recordings: public/vak-audio/index.json   {"ext":"mp3"}   ← its presence switches recordings on
//             public/vak-audio/<first 2 letters of key>/<key>.mp3
// key = 64-bit FNV-1a of the UTF-8 bytes of speechText(text), as 16 hex letters.
// A script that makes recordings must use exactly the same speechText and key.

type ResponsiveVoice = { cancel: () => void; speak: (t: string, v: string, o: object) => void };
const responsive = () => (window as unknown as { responsiveVoice?: ResponsiveVoice }).responsiveVoice;

// ── recordings ──
const DIR = "./vak-audio/";
let ext = "";                          // "" = no recordings on this site
const missing = new Set<string>();     // texts without a recording: ask for each only once
if (typeof window !== "undefined") {
  fetch(DIR + "index.json")
    .then(r => r.ok ? r.json() : null)
    .then((d: { ext?: unknown } | null) => { if (d && (d.ext === "mp3" || d.ext === "wav")) ext = d.ext; })
    .catch(() => { /* no recordings: the browser voice is used */ });
}

export const speechText = (text: string): string =>
  text.normalize("NFC").replace(/[\u200c\u200d]/g, "").replace(/_{3,}/g, " ")
    .replace(/[।॥,;.!?"“”‘’()|–—…-]/g, " ").replace(/\s+/g, " ").trim();

export const recordingKey = (text: string): string => {
  let h = 0xcbf29ce484222325n;
  for (const b of new TextEncoder().encode(speechText(text))) h = ((h ^ BigInt(b)) * 0x100000001b3n) & 0xffffffffffffffffn;
  return h.toString(16).padStart(16, "0");
};

// ── playing ──
let player: HTMLAudioElement | null = null;   // one player, reused: phones then allow the next line to play by itself
let turn = 0;                                 // a newer call always wins over an older one
let pending: (() => void) | null = null;      // "finished" of the line now being read

const stopAll = () => {
  turn++;
  if (pending) setTimeout(pending, 0);        // an interrupted line counts as finished
  pending = null;
  try { player?.pause(); } catch { /* nothing to stop */ }
  try { const rv = responsive(); if (rv) rv.cancel(); else window.speechSynthesis?.cancel(); } catch { /* nothing to stop */ }
};

const browserVoice = (text: string, done: () => void) => {
  try {
    const t = text.replace(/___/g, "").replace(/[।॥]/g, " ");
    const rv = responsive();
    if (rv) { rv.speak(t, "Hindi Female", { rate: 0.85, onend: done }); return; }
    if (!window.speechSynthesis) { setTimeout(done, 400); return; }
    const u = new SpeechSynthesisUtterance(t);
    u.lang = "hi-IN"; u.rate = 0.8; u.onend = done; u.onerror = done;
    window.speechSynthesis.speak(u);
  } catch { setTimeout(done, 400); }
};

const start = (text: string, done: () => void) => {
  stopAll();
  const mine = turn;
  let ended = false;
  const finish = () => { if (ended) return; ended = true; if (pending === finish) pending = null; done(); };
  pending = finish;
  const key = ext && speechText(text) ? recordingKey(text) : "";
  if (!key || missing.has(key)) { browserVoice(text, finish); return; }

  const a = player ??= new Audio();
  let settled = false;
  const fallback = () => {
    if (settled || mine !== turn) return;
    settled = true;
    clearTimeout(slow);
    a.pause();
    browserVoice(text, finish);
  };
  const slow = setTimeout(fallback, 4000);    // very slow connection
  a.onplaying = () => { if (mine === turn) clearTimeout(slow); };
  a.onended = () => { if (!settled && mine === turn) finish(); };
  a.onerror = () => { if (mine === turn) { missing.add(key); fallback(); } };
  a.src = `${DIR}${key.slice(0, 2)}/${key}.${ext}`;
  a.play().catch(fallback);
};

export const speak = (text: string) => start(text, () => { /* nothing to do afterwards */ });

/** read a line, then call onEnd (used to play a whole conversation line by line). Returns a function that stops it. */
export const speakThen = (text: string, onEnd: () => void): (() => void) => {
  let live = true;
  start(text, () => { if (live) { live = false; onEnd(); } });
  const mine = turn;
  return () => { live = false; if (mine === turn) stopAll(); };
};
