"""Build app/src/data/sambhashanam_forms.json — the verb-form lists of the Sambhashanam course.

For the 126 everyday roots of the reviewed kṛt set (app/src/data/krt.json):
  * tenses: लट्, लङ्, लुङ्, लृट्, लोट्, विधिलिङ् — all nine forms, from dhatu_400_tinanta.json
    (vidyut-prakriya, checked against SanskritVerb, Samsaadhanii and Heritage; see
    data-source/17-dhatu-400/README.md). Roots that are not in that file fall back to
    app/src/data/verbs.json (25 roots), then app/src/data/play_dhatu.json (no लुङ् there).
  * kṛdantas: क्त्वा, ल्यप्, तुमुन्, क्त, क्तवतु, तव्यत्, अनीयर्, शतृ, शानच् — from krt.json.

Usage (from the repository root):
    python data-source/24-sambhashanam/build_forms.py
"""
import json, os, re, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
DATA = os.path.join(ROOT, 'app', 'src', 'data')
def load(p): return json.load(open(p, encoding='utf-8'))

KRT = load(os.path.join(DATA, 'krt.json'))
TIN = load(os.path.join(ROOT, 'dhatu_400_tinanta.json'))
VERBS = load(os.path.join(DATA, 'verbs.json'))
PLAY = load(os.path.join(DATA, 'play_dhatu.json'))
VID = load(os.path.join(os.path.dirname(__file__), 'vidyut_forms_29.json'))

LAK = ['lat', 'lan', 'lun', 'lrt', 'lot', 'vidhilin']
KRTS = ['क्त्वा', 'ल्यप्', 'तुमुन्', 'क्त', 'क्तवतु', 'तव्यत्', 'अनीयर्', 'शतृ', 'शानच्']
P_ORDER = ['prathama_purusha', 'madhyama_purusha', 'uttama_purusha']
V_ORDER = ['ekavacana', 'dvivacana', 'bahuvacana']

def num(gana):  # "भ्वादिः (1st Class)" → 1
    m = re.search(r'(\d+)', gana or ''); return int(m.group(1)) if m else 0

def grid9(g):
    """dhatu-400 conjugation grid → 9 strings (प्रथम एक/द्वि/बहु, मध्यम…, उत्तम…); variants joined by ' / '"""
    if not g: return None
    out = []
    for p in P_ORDER:
        for v in V_ORDER:
            c = (g.get(p) or {}).get(v)
            if not c: out.append(''); continue
            fs = [c['form']] + [x for x in c.get('variants', []) if x != c['form']]
            out.append(' / '.join(fs))
    return out

by_lemma = {}
for r in TIN: by_lemma.setdefault(r['lemma'], []).append(r)

def match_tinanta(k):
    cands = by_lemma.get(k['w'], [])
    if not cands: return None
    g = num(k['gana'])
    same = [r for r in cands if num(r['gana']) == g]
    if not same: return None          # a different root that happens to look the same
    both = [r for r in same if r['pada'] == k['pada']]
    return (both or same)[0]

def from_verbs(w, voice):
    for v in VERBS:
        if v['w'] == w and voice in v:
            out = {}
            for L in LAK:
                rows = v[voice].get(L)
                if not rows: continue
                cells = []
                for row in rows:
                    for c in row:
                        if not c: cells.append(''); continue
                        alts = [a.strip() for a in (c[1] or '').split('/') if a.strip()]
                        fs = [c[0]] + [a for a in alts if a != c[0]]
                        cells.append(' / '.join(fs))
                out[L] = cells
            return out
    return None

def from_play(w, g):
    for r in PLAY['roots']:
        if r[1] == w and r[2] == g:
            return {L: [c.replace('|', ' / ') for c in r[5][L]] for L in LAK if L in r[5]}
    return None

verbs, report = [], {'tinanta': 0, 'verbs.json': 0, 'play_dhatu': 0, 'none': 0}
for k in KRT:
    g = num(k['gana'])
    pada = {'परस्मैपदी': 'P', 'आत्मनेपदी': 'A', 'उभयपदी': 'U'}.get(k['pada'], 'P')
    e = {'id': k['id'], 'w': k['w'], 'g': g, 'pada': pada, 'en': k['en'], 'm': {}, 't': {}, 'k': {}}
    r = match_tinanta(k)
    if r:
        e['m'] = {x: r['meanings'][x] for x in ('en', 'hi', 'te') if r['meanings'].get(x)}
        main = {L: grid9((r['lakara_conjugations'].get(L) or {}).get('conjugation_grid')) for L in LAK}
        voice = 'A' if r['pada'] == 'आत्मनेपदी' else 'P'
        e['t'][voice] = {L: v for L, v in main.items() if v}
        if 'lakara_conjugations_atmanepada' in r:
            a = {L: grid9((r['lakara_conjugations_atmanepada'].get(L) or {}).get('conjugation_grid')) for L in LAK}
            a = {L: v for L, v in a.items() if v}
            if a: e['t']['A'] = a
        e['src'] = 'dhatu-400 ' + r['id']; report['tinanta'] += 1
    elif k['w'] in VID:
        x = VID[k['w']]
        e['t'] = {v: x[v] for v in ('P', 'A') if v in x}
        e['src'] = 'vidyut ' + x['code']; report['vidyut'] = report.get('vidyut', 0) + 1
    else:
        for voice in ('P', 'A'):
            t = from_verbs(k['w'], voice)
            if t: e['t'][voice] = t
        if e['t']: e['src'] = 'verbs.json'; report['verbs.json'] += 1
        else:
            t = from_play(k['w'], g)
            if t:
                e['t']['A' if pada == 'A' else 'P'] = t; e['src'] = 'play_dhatu.json'; report['play_dhatu'] += 1
            else: report['none'] += 1
    for s in KRTS:
        f = k['f'].get(s)
        if f and f[0]:
            note = re.search(r'with prefix ([^\s)]+)', f[1] or '')
            e['k'][s] = [f[0], note.group(1) if note else '']
    verbs.append(e)

verbs.sort(key=lambda e: (e['g'], KRT.index(next(x for x in KRT if x['id'] == e['id']))))
out = {
    'cols': {
        'lat': ['लट्', 'Present', 'वर्तमानकालः'], 'lan': ['लङ्', 'Past (imperfect)', 'अनद्यतनभूतः'],
        'lun': ['लुङ्', 'Past (aorist)', 'सामान्यभूतः'], 'lrt': ['लृट्', 'Future', 'सामान्यभविष्यत्'],
        'lot': ['लोट्', 'Imperative', 'आज्ञा'], 'vidhilin': ['विधिलिङ्', 'Should / may', 'विधिः'],
        'क्त्वा': ['क्त्वा', 'having done (no prefix)', 'पूर्वकालः'], 'ल्यप्': ['ल्यप्', 'having done (with a prefix)', 'पूर्वकालः'],
        'तुमुन्': ['तुमुन्', 'to do, in order to', 'प्रयोजनम्'], 'क्त': ['क्त', 'done (past participle)', 'भूतकृदन्तम्'],
        'क्तवतु': ['क्तवतु', 'one who did', 'भूतकृदन्तम्'], 'तव्यत्': ['तव्यत्', 'to be done, ought to', 'कृत्यम्'],
        'अनीयर्': ['अनीयर्', 'to be done, worth doing', 'कृत्यम्'], 'शतृ': ['शतृ', 'doing (परस्मैपद)', 'वर्तमानकृदन्तम्'],
        'शानच्': ['शानच्', 'doing (आत्मनेपद)', 'वर्तमानकृदन्तम्'],
    },
    'verbs': verbs,
}
# लोट्: the plain form first (भवतु, भव); the तातङ् form (भवतात्, 7.1.35) after it
def plain_first(c):
    fs = c.split(' / ')
    return ' / '.join([f for f in fs if not f.endswith('तात्')] + [f for f in fs if f.endswith('तात्')]) if len(fs) > 1 else c
for v in verbs:
    for ls in v['t'].values():
        if 'lot' in ls: ls['lot'] = [plain_first(c) for c in ls['lot']]
dst = os.path.join(DATA, 'sambhashanam_forms.json')
open(dst, 'w', encoding='utf-8').write(json.dumps(out, ensure_ascii=False, separators=(',', ':')))
print(len(verbs), 'verbs;', report, '→', os.path.relpath(dst, ROOT))
