r"""
vak_trial.py - make 100 trial recordings with Samskrita-vak and a page to check them by ear.

Before running: start the speech server on the desktop, and keep the SSH connection open
(ssh -L 8000:127.0.0.1:8000 ...). Nothing to install; Python 3 only.

    python tools\speech\vak_trial.py                    voice male_2
    python tools\speech\vak_trial.py --voice male_3     another voice
    python tools\speech\vak_trial.py --fresh            make every recording again (after a change on the server)

Reads  app\src\data\{words,verbs,krt,avyaya,sentences}.json   (never changes them)
Writes tools\speech\trial-<voice>\                            (page.html and the recordings; ignored by Git)
If it is interrupted, run it again: it continues where it stopped.
"""
import argparse, array, io, json, os, random, re, sys, time, unicodedata, urllib.error, urllib.request, wave, webbrowser

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "..", "app", "src", "data")
sys.stdout.reconfigure(encoding="utf-8", errors="replace")
WEB = urllib.request.build_opener(urllib.request.ProxyHandler({}))      # never through a proxy

ap = argparse.ArgumentParser()
ap.add_argument("--voice", default="male_2")
ap.add_argument("--api", default="http://127.0.0.1:8000")
ap.add_argument("--fresh", action="store_true")
ap.add_argument("--no-open", action="store_true")
args = ap.parse_args()
if not re.fullmatch(r"\w+", args.voice):
    sys.exit("The voice name may hold only letters, digits and _")
OUT = os.path.join(HERE, "trial-" + args.voice)


# ── the same text rule and key as app\src\speech.ts: keep the two alike ──
def speech_text(t):
    t = re.sub("[\u200c\u200d]", "", unicodedata.normalize("NFC", t))
    t = re.sub("_{3,}", " ", t)
    t = re.sub("[।॥,;.!?\"“”‘’()|–—…-]", " ", t)
    return re.sub(r"\s+", " ", t).strip()

def recording_key(t):
    h = 0xCBF29CE484222325
    for b in speech_text(t).encode("utf-8"):
        h = ((h ^ b) * 0x100000001B3) & 0xFFFFFFFFFFFFFFFF
    return f"{h:016x}"


# ── choose the words ──
def load(name):
    with open(os.path.join(DATA, name + ".json"), encoding="utf-8") as fh:
        return json.load(fh)

def strings(x):
    if isinstance(x, str): yield x
    elif isinstance(x, list):
        for v in x: yield from strings(v)
    elif isinstance(x, dict):
        for v in x.values(): yield from strings(v)

WORD = re.compile("[\u0900-\u0963\u0971-\u097f]{2,16}")
def words(xs):
    return sorted({unicodedata.normalize("NFC", x) for x in xs if WORD.fullmatch(x)})

def choose():
    nouns = words(f for w in load("words") for f in strings(w["d"]))
    verbs = words(cell[0] for v in load("verbs") for pada in ("P", "A") for table in (v.get(pada) or {}).values()
                  for row in table or [] for cell in row or [] if cell)
    krt = load("krt")
    absol = words(k["f"][n][0] for k in krt for n in ("क्त्वा", "ल्यप्", "तुमुन्") if k["f"].get(n))
    avy = words(a["sa"] for a in load("avyaya")["items"])
    lines = sorted({s["sa"] for s in load("sentences") if 2 <= len(s["sa"].split()) <= 5})
    ends = lambda xs, pat: [x for x in xs if re.search(pat + "$", x)]
    groups = [
        ("Final short a",          "Is the last a heard? rāma, not rām",       ends(nouns + verbs + avy, "[क-ह]"), ["राम"]),
        ("Visarga",                "Is ḥ clear at the end?",                   ends(nouns, "ः"), ["रामः"]),
        ("Verbs in -ti, -tu",      "Is the last syllable complete?",           ends(verbs, "[तट][िु]"), ["गच्छति"]),
        ("Final m",                "Is m closed at the end?",                  ends(nouns + verbs, "म्"), []),
        ("Other final consonants", "No extra vowel after t, n",                ends(nouns + verbs, "[तन]्"), []),
        ("Final long ā, ī, ū",     "Is the vowel long enough?",                ends(nouns, "[ाीू]"), []),
        ("Final e, ai, o, au",     "Is the vowel right and complete?",         ends(nouns + verbs, "[ेैोौ]"), []),
        ("ऋ, क्ष, ज्ञ, ष्ण",          "Are these sounds right?",                  [x for x in nouns if re.search("ृ|ऋ|क्ष|ज्ञ|ष्ण", x)], ["रामेण"]),
        ("-tvā, -ya, -tum",        "Is the ending complete?",                  absol, ["पठित्वा"]),
        ("Short sentences",        "Are the words clear and well separated?",  lines, []),
    ]
    rnd, used, picked = random.Random(108), set(), []
    for title, ask, pool, first in groups:
        pool = [x for x in dict.fromkeys(pool) if x not in used and x not in first]
        rnd.shuffle(pool)
        chosen = [x for x in first if x not in used]
        for x in pool:
            if len(chosen) == 10: break
            chosen.append(x)
        used.update(chosen)
        picked += [{"group": title, "ask": ask, "text": x} for x in chosen]
    return picked


# ── the speech server ──
def get(url, body=None):
    req = urllib.request.Request(url, json.dumps(body).encode() if body else None, {"Content-Type": "application/json"})
    with WEB.open(req, timeout=120) as r:
        return r.read()

def generate(text):
    for attempt in range(3):
        try:
            res = json.loads(get(args.api + "/api/generate", {"text": text, "voice_id": args.voice}))
            return get(args.api + res["audio_url"])
        except urllib.error.HTTPError as e:
            if e.code < 500 or attempt == 2: raise
        except (urllib.error.URLError, OSError):
            if attempt == 2: raise
        time.sleep(2)

def tidy(data):
    """Cut the silence at the start, add a short rest at the end. Returns (wav bytes, seconds, does it end abruptly?)"""
    with wave.open(io.BytesIO(data)) as w:
        if w.getsampwidth() != 2 or w.getnchannels() != 1:
            raise ValueError("expected 16-bit mono sound")
        rate, a = w.getframerate(), array.array("h", w.readframes(w.getnframes()))
    if sys.byteorder == "big": a.byteswap()
    step = rate // 100                                                   # 10 ms
    rms = lambda s: (sum(v * v for v in s) / max(1, len(s))) ** 0.5
    levels = [rms(a[i:i + step]) for i in range(0, len(a), step)]
    top = max(levels, default=0)
    if top < 100: raise ValueError("the recording is silent")
    first = next(i for i, v in enumerate(levels) if v > top * 0.02)
    abrupt = rms(a[-3 * step:]) > 0.15 * rms(a)
    a = a[max(0, first * step - rate * 6 // 100):]
    for i in range(min(step, len(a))): a[-1 - i] = a[-1 - i] * i // step   # no click at the end
    a.extend([0] * (rate * 15 // 100))
    seconds = len(a) / rate
    if sys.byteorder == "big": a.byteswap()
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate); w.writeframes(a.tobytes())
    return buf.getvalue(), round(seconds, 2), abrupt


PAGE = r"""<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Samskrita-vāk trial</title><style>
body{font:16px/1.5 system-ui,"Noto Sans Devanagari","Nirmala UI",sans-serif;max-width:860px;margin:0 auto;padding:16px 16px 60px;color:#1e2638;background:#fff}
header{position:sticky;top:0;background:#fff;padding:10px 0;border-bottom:1px solid #ccd2e0;z-index:1;display:flex;flex-wrap:wrap;gap:12px;align-items:center}
h1{font-size:1.3rem;margin:8px 0}h2{font-size:1.1rem;margin:28px 0 0}h2+p{margin:0 0 8px;color:#526079}
.row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:8px;border-bottom:1px solid #e6e9f2}.row.on{background:#eef2ff}
.w{flex:1 1 200px;font-size:1.35rem}.w small{font-size:.8rem;color:#9a3412;margin-left:8px}
button,select{font:inherit;min-height:42px;padding:4px 14px;border:1px solid #8a94ab;border-radius:8px;background:#fff;color:inherit;cursor:pointer}
button[aria-pressed=true].ok{background:#166534;color:#fff}button[aria-pressed=true].no{background:#b91c1c;color:#fff}
textarea{width:100%;height:180px;font:inherit}</style>
<h1>Samskrita-vāk trial: __VOICE__</h1><p>Play each word, then mark it. Your marks are kept in this browser.</p>
<header><b id="n"></b><button id="next">▶ Next unmarked</button><button id="copy">Copy results</button><span id="msg" role="status"></span></header>
<main id="m"></main><textarea id="out" hidden readonly aria-label="Results"></textarea>
<script>
const D=__DATA__,V="__VOICE__",K="vak-trial-__RUN__",$=s=>document.querySelector(s);
const WHY=["ending is cut","final a is missing","a sound is wrong","vowel length is wrong","unclear or noisy","other"];
let M={};try{M=JSON.parse(localStorage.getItem(K))||{}}catch{}
const A=new Audio(),R=[];let g="";
const el=(t,p,o={})=>{const e=Object.assign(document.createElement(t),o);p.append(e);return e};
const play=i=>{R.forEach((r,j)=>r.d.classList.toggle("on",i===j));A.src=D[i].file;A.play().catch(()=>{$("#msg").textContent="This recording could not be played."})};
const show=()=>{let ok=0,no=0;D.forEach((x,i)=>{const m=M[x.key],r=R[i];r.ok.ariaPressed=m?.v==="ok";r.no.ariaPressed=m?.v==="no";r.why.hidden=m?.v!=="no";if(m?.why)r.why.value=m.why;ok+=m?.v==="ok";no+=m?.v==="no"});
 $("#n").textContent=`${ok} right · ${no} wrong · ${D.length-ok-no} left`;try{localStorage.setItem(K,JSON.stringify(M))}catch{}};
D.forEach((x,i)=>{if(x.group!==g){g=x.group;el("h2",$("#m"),{textContent:g});el("p",$("#m"),{textContent:x.ask})}
 const d=el("div",$("#m"),{className:"row"}),r={d};R.push(r);
 el("button",d,{textContent:"▶",ariaLabel:"Play "+x.text,onclick:()=>play(i)});const w=el("span",d,{className:"w",lang:"sa",textContent:x.text});if(x.abrupt)el("small",w,{lang:"en",textContent:"check the ending"});
 r.ok=el("button",d,{className:"ok",textContent:"✓ Right",onclick:()=>{M[x.key]={v:"ok"};show()}});
 r.no=el("button",d,{className:"no",textContent:"✗ Wrong",onclick:()=>{M[x.key]={v:"no",why:r.why.value};show()}});
 r.why=el("select",d,{ariaLabel:"What is wrong with "+x.text,onchange:()=>{M[x.key]={v:"no",why:r.why.value};show()}});WHY.forEach(t=>el("option",r.why,{textContent:t}))});
$("#next").onclick=()=>{const i=D.findIndex(x=>!M[x.key]);if(i<0){$("#msg").textContent="All are marked. Press Copy results.";return}R[i].d.scrollIntoView({block:"center"});play(i)};
$("#copy").onclick=async()=>{const w=D.filter(x=>M[x.key]?.v==="no"),t=[`Samskrita-vāk trial, ${V}: ${$("#n").textContent}`,...w.map(x=>`${x.text} | ${x.group} | ${M[x.key].why}`)].join("\n");
 const o=$("#out");o.value=t;o.hidden=false;try{await navigator.clipboard.writeText(t);$("#msg").textContent="Copied. Paste it in the chat."}catch{o.scrollIntoView();o.select();$("#msg").textContent="Copy the text in the box below."}};
show();
</script></html>"""


def main():
    try:
        voices = [v["id"] for v in json.loads(get(args.api + "/api/voices"))["voices"]]
    except (urllib.error.URLError, OSError, ValueError, KeyError):
        sys.exit(f"Cannot reach the speech server at {args.api}.\nStart it on the desktop and open the SSH connection first.")
    if args.voice not in voices:
        sys.exit(f"The server has no voice {args.voice}. It has: {', '.join(voices)}")
    items = choose()
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, ".gitignore"), "w") as fh: fh.write("*\n")
    info_path = os.path.join(OUT, "recordings.json")
    saved = {"run": str(int(time.time())), "items": {}}
    if not args.fresh and os.path.exists(info_path):
        with open(info_path, encoding="utf-8") as fh: saved = json.load(fh)
    info, failed = saved["items"], []
    for n, x in enumerate(items, 1):
        x["key"] = recording_key(x["text"]); x["file"] = x["key"] + ".wav"
        path = os.path.join(OUT, x["file"])
        if not (x["key"] in info and os.path.exists(path)):
            try:
                sound, seconds, abrupt = tidy(generate(x["text"]))
            except (urllib.error.URLError, OSError, ValueError, KeyError, EOFError, wave.Error) as e:
                failed.append(x); print(f"{n:3}/{len(items)}  {x['text']}   FAILED: {e}"); continue
            with open(path, "wb") as fh: fh.write(sound)
            info[x["key"]] = {"text": x["text"], "seconds": seconds, "abrupt": abrupt}
            with open(info_path, "w", encoding="utf-8") as fh: json.dump(saved, fh, ensure_ascii=False, indent=1)
        x.update(abrupt=info[x["key"]]["abrupt"])
        print(f"{n:3}/{len(items)}  {x['text']}   {info[x['key']]['seconds']} s{'   check the ending' if x['abrupt'] else ''}")
    good = [x for x in items if x not in failed]
    page = PAGE.replace("__VOICE__", args.voice).replace("__RUN__", args.voice + "-" + saved["run"]) \
               .replace("__DATA__", json.dumps(good, ensure_ascii=False).replace("<", "\\u003c"))
    page_path = os.path.join(OUT, "page.html")
    with open(page_path, "w", encoding="utf-8") as fh: fh.write(page)
    print(f"\nRecordings: {len(good)}   failed: {len(failed)}   ending to check: {sum(x['abrupt'] for x in good)}")
    if failed: print("Run the script again to retry the failed ones.")
    print("Page:", page_path)
    if good and not args.no_open: webbrowser.open("file:///" + page_path.replace("\\", "/").lstrip("/"))

main()
