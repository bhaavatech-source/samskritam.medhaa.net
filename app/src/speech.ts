// speech.ts — read Sanskrit aloud with the browser's Hindi voice (Devanāgarī is read well by hi-IN voices)
export const speak = (text: string) => {
  try {
    const t = text.replace(/___/g, "").replace(/[।॥]/g, " ");
    const rv = (window as unknown as { responsiveVoice?: { cancel: () => void; speak: (t: string, v: string, o: object) => void } }).responsiveVoice;
    if (rv) { rv.cancel(); rv.speak(t, "Hindi Female", { rate: 0.85 }); return; }
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(t);
    u.lang = "hi-IN"; u.rate = 0.8;
    window.speechSynthesis.speak(u);
  } catch { /* no voice available */ }
};

/** read a line, then call onEnd (used to play a whole conversation line by line). Returns a function that stops it. */
export const speakThen = (text: string, onEnd: () => void): (() => void) => {
  let live = true;
  const done = () => { if (live) { live = false; onEnd(); } };
  try {
    const t = text.replace(/[।॥]/g, " ");
    const rv = (window as unknown as { responsiveVoice?: { cancel: () => void; speak: (t: string, v: string, o: object) => void } }).responsiveVoice;
    if (rv) { rv.cancel(); rv.speak(t, "Hindi Female", { rate: 0.85, onend: done }); }
    else if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(t);
      u.lang = "hi-IN"; u.rate = 0.8; u.onend = done; u.onerror = done;
      window.speechSynthesis.speak(u);
    } else setTimeout(done, 400);
  } catch { setTimeout(done, 400); }
  return () => {
    live = false;
    try {
      const rv = (window as unknown as { responsiveVoice?: { cancel: () => void } }).responsiveVoice;
      if (rv) rv.cancel(); else window.speechSynthesis?.cancel();
    } catch { /* nothing to stop */ }
  };
};
