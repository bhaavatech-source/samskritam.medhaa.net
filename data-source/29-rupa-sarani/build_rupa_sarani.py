"""Build app/src/data/rupa_sarani.json — the full form tables (रूपसारणी) shown in सम्भाषणम् and the धातुकोशः.

Every root of the 400-root list (dhatu_400_tinanta.json / dhatu_400_krt.json, repository root; duplicates
that point to another entry through `same_root_as` are left out), plus the everyday roots of the
Sambhashanam verb lists that are not in that list (their tenses come from sambhashanam_forms.json).

  tenses: लट्, लङ्, लुङ्, लृट्, लोट्, विधिलिङ् — all nine forms of each voice the root has
  kṛdantas: the twenty of dhatu_400_krt.json; for the 126 reviewed roots the reviewed cells of
            app/src/data/krt.json win, and forms the review removed as non-words stay out.

Usage (from the repository root):
    python data-source/29-rupa-sarani/build_rupa_sarani.py
"""
import json, os, re

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
DATA = os.path.join(ROOT, 'app', 'src', 'data')
def load(p): return json.load(open(p, encoding='utf-8'))

TIN = load(os.path.join(ROOT, 'dhatu_400_tinanta.json'))
K400 = {r['dhatu_id']: r for r in load(os.path.join(ROOT, 'dhatu_400_krt.json'))}
KRT = load(os.path.join(DATA, 'krt.json'))
SPF = load(os.path.join(DATA, 'sambhashanam_forms.json'))

LAK = ['lat', 'lrt', 'lot', 'lan', 'vidhilin', 'lun']   # in the order they are taught
LAK_NAMES = {'lat': ['लट्', 'Present'], 'lan': ['लङ्', 'Past (imperfect)'], 'lun': ['लुङ्', 'Past (aorist)'],
             'lrt': ['लृट्', 'Future'], 'lot': ['लोट्', 'Imperative'], 'vidhilin': ['विधिलिङ्', 'Should / may']}
# the twenty kṛdantas, in teaching order, with their group
KRTS = [
    ('क्त्वा', 'avyaya', 'having done (no prefix)'), ('ल्यप्', 'avyaya', 'having done (with a prefix)'),
    ('तुमुन्', 'avyaya', 'to do, in order to'), ('णमुल्', 'avyaya', 'doing again and again'),
    ('शतृ', 'present', 'doing (परस्मैपद)'), ('शानच्', 'present', 'doing (आत्मनेपद)'),
    ('क्त', 'past', 'done (past participle)'), ('क्तवतु', 'past', 'one who did'),
    ('तव्यत्', 'krtya', 'to be done'), ('अनीयर्', 'krtya', 'worth doing'), ('यत्', 'krtya', 'to be done'),
    ('ण्यत्', 'krtya', 'to be done'), ('क्यप्', 'krtya', 'to be done'),
    ('ण्वुल्', 'agent', 'doer'), ('तृच्', 'agent', 'doer'),
    ('ल्युट्', 'noun', 'the act of doing'), ('क्तिन्', 'noun', 'the act (feminine)'), ('घञ्', 'noun', 'the act (masculine)'),
    ('अच्', 'noun', 'doer / act'), ('अप्', 'noun', 'the act'),
]
RULE_ONLY = {'क्तिन्', 'घञ्', 'अच्', 'अप्'}   # derivable by rule, not every form is in use
# forms the review of krt.json removed as mechanically generated non-words
REMOVED = {'पट्टिः', 'लिक्तिः', 'हस्तिः', 'उत्तिः', 'ज्वल्तिः', 'चल्तिः', 'फल्तिः', 'लप्तिः', 'नत्तिः', 'सत्तिः', 'मुत्तिः', 'कुप्तिः',
           'रुक्तिः', 'शुब्धिः', 'क्रुद्धिः', 'दग्धिः', 'नष्टिः', 'शुक्तिः', 'गृढिः', 'भ्रागः', 'मद्गः', 'तर्गः', 'याकः', 'धाः', 'गाः', 'लद्गः', 'गामः', 'संगुज्य'}
P_ORDER = ['prathama_purusha', 'madhyama_purusha', 'uttama_purusha']
V_ORDER = ['ekavacana', 'dvivacana', 'bahuvacana']

def num(g):
    m = re.search(r'(\d+)', g or ''); return int(m.group(1)) if m else 0

def grid9(g):
    if not g: return None
    out = []
    for p in P_ORDER:
        for v in V_ORDER:
            c = (g.get(p) or {}).get(v)
            if c and not c.get('form'): c = None
            out.append(' / '.join([c['form']] + [x for x in c.get('variants', []) if x != c['form']]) if c else '')
    return out if any(out) else None

def plain_first(c):
    """लोट्: the plain form first (भवतु, भव), the तातङ् form (भवतात्, 7.1.35) after it"""
    fs = c.split(' / ')
    return ' / '.join([f for f in fs if not f.endswith('तात्')] + [f for f in fs if f.endswith('तात्')]) if len(fs) > 1 else c

def tenses(conj):
    out = {}
    for L in LAK:
        g = grid9(((conj or {}).get(L) or {}).get('conjugation_grid'))
        if g: out[L] = [plain_first(c) for c in g] if L == 'lot' else g
    return out

# the reviewed kṛt set, by (root, gaṇa)
reviewed = {(k['w'], num(k['gana'])): k for k in KRT}
everyday = {(v['w'], v['g']): v for v in SPF['verbs']}

roots = []
seen = set()
for r in TIN:
    if r.get('same_root_as'): continue
    g = num(r['gana'])
    e = {'id': r['id'], 'w': r['lemma'], 'iast': r.get('iast', ''), 'g': g, 'code': r['dhatupatha']['code'],
         'pada': {'परस्मैपदी': 'P', 'आत्मनेपदी': 'A', 'उभयपदी': 'U'}.get(r['pada'], 'P'),
         'm': {x: r['meanings'][x] for x in ('en', 'hi', 'te') if r['meanings'].get(x)}, 't': {}, 'k': {}}
    main = tenses(r['lakara_conjugations'])
    if main: e['t']['A' if r['pada'] == 'आत्मनेपदी' else 'P'] = main
    a = tenses(r.get('lakara_conjugations_atmanepada'))
    if a: e['t']['A'] = a
    o = r.get('optional_other_pada')        # e.g. वृत्: परस्मैपद only in लृट्, लुङ् … (1.3.91)
    if o:
        v = 'P' if o['pada'] == 'परस्मैपदी' else 'A'
        extra = tenses(o.get('conjugations'))
        if extra:
            e['t'].setdefault(v, {}).update({L: f for L, f in extra.items() if L not in e['t'].get(v, {})})
            e['opt'] = {'v': v, 'note': o.get('note', '')}
    # kṛdantas
    rev = reviewed.get((r['lemma'], g))
    k4 = (K400.get(r['id']) or {}).get('krt_rupas', {})
    for s, _, _ in KRTS:
        f = k4.get(s) or {}
        form = f.get('form')
        if rev is not None:                     # reviewed root: a cell the review dropped stays out
            if s not in rev['f']: continue
            form = rev['f'][s][0]; f = {**f, 'variants': []}
        if not form or form in REMOVED: continue
        alts = [x for x in f.get('variants', []) if x != form and x not in REMOVED]
        tag = ''
        if s == 'ल्यप्':
            m = re.search(r'with prefix ([^\s)]+)', f.get('meaning_en', '') or (rev['f'][s][1] if rev and s in rev['f'] else ''))
            tag = m.group(1) if m else ''
        elif f.get('prayoga'): tag = 'कर्मणि'
        e['k'][s] = [' / '.join([form] + alts), tag]
    if (r['lemma'], g) in everyday: e['ev'] = 1
    seen.add((r['lemma'], g))
    roots.append(e)

# everyday roots that the 400-root list does not have
for v in SPF['verbs']:
    if (v['w'], v['g']) in seen: continue
    rev = reviewed.get((v['w'], v['g']))
    e = {'id': v['id'], 'w': v['w'], 'iast': '', 'g': v['g'], 'code': '', 'pada': v['pada'],
         'm': v['m'] or {'en': v['en']}, 't': v['t'], 'k': {}, 'ev': 1}
    for s, _, _ in KRTS:
        if rev and s in rev['f'] and rev['f'][s][0] and rev['f'][s][0] not in REMOVED:
            m = re.search(r'with prefix ([^\s)]+)', rev['f'][s][1] or '') if s == 'ल्यप्' else None
            e['k'][s] = [rev['f'][s][0], m.group(1) if m else '']
    roots.append(e)

roots.sort(key=lambda e: (e['g'], e['code'] or '99', e['w']))

# the upasarga + dhātu verbs of the धातुकोशः (grammar.json › upasarga.combos; forms: upasarga_forms.json)
GANA_NAME = ['भ्वादि', 'अदादि', 'जुहोत्यादि', 'दिवादि', 'स्वादि', 'तुदादि', 'रुधादि', 'तनादि', 'क्र्यादि', 'चुरादि']
PAUSAL = {'द्': 'त्', 'ग्': 'क्', 'ड्': 'ट्', 'ब्': 'प्'}
def clean(c):
    fs = [f for f in c.split(' / ') if f]
    fs = [f for f in fs if not (f[-2:] in PAUSAL and f[:-2] + PAUSAL[f[-2:]] in fs)]   # प्राहरद् beside प्राहरत्
    return ' / '.join(dict.fromkeys(fs))
UF = load(os.path.join(DATA, 'upasarga_forms.json'))
COMBOS = load(os.path.join(DATA, 'grammar.json'))['upasarga']['combos']
prefixed = []
for c in COMBOS:
    f = UF.get(c['id'])
    if not f: continue
    g = GANA_NAME.index(c['g']) + 1 if c['g'] in GANA_NAME else 0
    t = {}
    for key, v in (('kartari_P', 'P'), ('kartari_A', 'A')):
        ls = {L: [clean(x) for x in f[key][L]] for L in LAK if f.get(key, {}).get(L)}
        if ls:
            if 'lot' in ls: ls['lot'] = [plain_first(x) for x in ls['lot']]
            t[v] = ls
    if not t: continue
    prefixed.append({'id': c['id'], 'w': ' + '.join([{'आङ्': 'आ'}.get(x, x) for x in c['u']] + [c['d']]), 'iast': '', 'g': g, 'code': '',
                     'pada': 'U' if len(t) == 2 else next(iter(t)), 'm': {x: c['m'][x] for x in ('en', 'hi', 'te') if c['m'].get(x)},
                     't': t, 'k': {}, 'up': 1, 'cit': c['w']})
roots += prefixed
out = {
    'lak': [[L] + LAK_NAMES[L] for L in LAK],
    'krt': [[s, grp, en, 1 if s in RULE_ONLY else 0] for s, grp, en in KRTS],
    'roots': roots,
}
dst = os.path.join(DATA, 'rupa_sarani.json')
open(dst, 'w', encoding='utf-8').write(json.dumps(out, ensure_ascii=False, separators=(',', ':')))
print(len(roots) - len(prefixed), 'roots +', len(prefixed), 'prefixed verbs,', sum(1 for r in roots if r.get('ev')), 'everyday →', os.path.relpath(dst, ROOT), os.path.getsize(dst), 'bytes')
