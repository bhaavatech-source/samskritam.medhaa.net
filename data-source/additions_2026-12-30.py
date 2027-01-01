"""Adds the root मन्थ् — 01.0044 मथिँ हिंसासङ्क्लेशनयोः (भ्वादिः, परस्मैपदी, सेट्) — as MDH-411. Safe to run again.

The verb book had two of the three roots spelt मन्थ्: 01.0048 and 09.0047 मन्थँ विलोडने. The third differs in
sense and, being इदित्, keeps its nasal: कर्मणि मन्थ्यते (not मथ्यते), क्त मन्थितः (not मथितः), आशीर्लिङ् मन्थ्यात्.

Forms: vidyut-prakriya 0.4.0. All 90 kartari forms agree with SanskritVerb; all 180 kartari and karmaṇi forms
and the ten kṛdantas that can be compared agree with ashtadhyayi.com. The meanings in English, Telugu and
Hindi are drafts: please review them.

Only the new root is added; the records and tables of the other roots stay as they are. Changes:
  dhatu_400_tinanta.json, dhatu_400_krt.json          the record
  app/public/rupa/, app/public/linga/, rupa_sarani    its form tables
  tools/sanadi_forms.json, 17-dhatu-400/tools/map.json
and rebuilds app/src/data/play_dhatu.json and app/public/forms/ from these files.

Run from the repository root:  python data-source/additions_2026-12-30.py
"""
import json, os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
P = lambda *a: os.path.join(ROOT, *a)
def load(p):
    with open(p, encoding="utf-8") as fh: return json.load(fh)
def save(p, x):
    with open(p, "w", encoding="utf-8", newline="") as fh: json.dump(x, fh, ensure_ascii=False, separators=(",", ":"))
A = load(os.path.join(HERE, "additions_2026-12-30.json"))
ID, CODE = A["id"], A["code"]

def append(name, record, key):
    """add one record at the end of the file; every other character stays as it is"""
    p = P(name)
    with open(p, encoding="utf-8", newline="") as fh: s = fh.read()
    if any(r[key] == ID for r in json.loads(s)): return print(name, "- already there")
    nl = "\r\n" if "\r\n" in s else "\n"
    body = s.rstrip()
    if not body.endswith(nl + " }" + nl + "]"): sys.exit(name + ": unexpected end of file; nothing was changed in it")
    text = json.dumps(record, ensure_ascii=False, indent=1).split("\n")
    new = body[:-len(nl + "]")] + "," + nl + nl.join(" " + l for l in text) + nl + "]" + s[len(body):]
    json.loads(new)
    with open(p + ".tmp", "w", encoding="utf-8", newline="") as fh: fh.write(new)
    os.replace(p + ".tmp", p)
    print(name, "- added")

append("dhatu_400_tinanta.json", A["tinanta"], "id")
append("dhatu_400_krt.json", A["krt"], "dhatu_id")

save(P("app/public/rupa", CODE + ".json"), A["rupa"])
os.makedirs(P("app/public/linga"), exist_ok=True)
save(P("app/public/linga", ID + ".json"), A["linga"])
ix = load(P("app/public/rupa/index.json"))
if all(r[0] != CODE for r in ix): save(P("app/public/rupa/index.json"), sorted(ix + [A["rupa_index"]], key=lambda r: r[0]))

p = P("app/src/data/rupa_sarani.json"); s = load(p); ids = [r["id"] for r in s["roots"]]
if ID not in ids:
    after = A["sarani"]["after"]
    s["roots"].insert(ids.index(after) + 1 if after in ids else len(ids), A["sarani"]["entry"]); save(p, s)

p = P("data-source/17-dhatu-400/tools/map.json")
with open(p, encoding="utf-8", newline="") as fh: raw = fh.read()
if ID not in json.loads(raw):
    i = raw.rindex("}"); entry = json.dumps({ID: A["map"]}, ensure_ascii=False)[1:-1]
    new = raw[:i].rstrip() + ", " + entry + raw[i:]
    json.loads(new)
    with open(p, "w", encoding="utf-8", newline="") as fh: fh.write(new)

# the saved causatives and desideratives name each root by its place in the list that build_form_index.py makes
seen = list(dict.fromkeys(r["dhatupatha"]["code"] for r in load(P("dhatu_400_tinanta.json"))))
p = P("tools/sanadi_forms.json"); s = load(p)
if CODE not in s["plain"]:
    s["plain"][CODE] = A["sanadi"]["plain"]
    s["prefixed"] += [[x[0], seen.index(CODE), *x[1:]] for x in A["sanadi"]["prefixed"]]
    save(p, s)

env = {**os.environ, "PYTHONUTF8": "1"}
for args in (["tools/build_play_dhatu.py", "dhatu_400_tinanta.json", "app/src/data/play_dhatu.json"], ["tools/build_form_index.py"]):
    print("running", args[0], "...", flush=True)
    subprocess.run([sys.executable, *args], cwd=ROOT, env=env, check=True)
print("DONE")
