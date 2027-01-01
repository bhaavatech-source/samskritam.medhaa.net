"""Gender forms (लिङ्गभेदाः) of the kṛdantas, with full declensions.

For every root of app/src/data/rupa_sarani.json and every kṛdanta it lists, vidyut-prakriya derives the
word; the result is used only when its masculine (or, for one-gender nouns, its own) nominative singular
is the form the table already shows. Output:
  app/src/data/rupa_sarani.json  — each kṛdanta cell gets a third element: [पुं, स्त्री, नपुं] nominative singular
  app/public/linga/<root id>.json — {kṛdanta: {m|f|n: [[8 cases] × 3 numbers]}}, loaded when a learner taps a form
Fix applied after vidyut: ण्वुल् feminine takes इ before क (प्रत्ययस्थात्कात्पूर्वस्यात इदाप्यसुपः 7.3.44): पाठिका.

Needs: pip install vidyut==0.4.0 ; the Dhātupāṭha at data-source/23-unadi/tools/vidyut-data/dhatupatha.tsv
Run from the repository root:  python data-source/30-linga-rupa/build_linga_rupa.py
"""
import json, os, re
from vidyut.prakriya import Vyakarana, Dhatu, Gana, Krt, Taddhita, Pratipadika, Pada, Linga, Vibhakti, Vacana, Sanadi, Antargana
from vidyut.lipi import transliterate, Scheme

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
DATA = os.path.join(ROOT, 'app', 'src', 'data')
OUT = os.path.join(ROOT, 'app', 'public', 'linga')
V = Vyakarana()
dev = lambda s: transliterate(s, Scheme.Slp1, Scheme.Devanagari)
slp = lambda s: transliterate(s, Scheme.Devanagari, Scheme.Slp1)

GANA = [None, Gana.Bhvadi, Gana.Adadi, Gana.Juhotyadi, Gana.Divadi, Gana.Svadi, Gana.Tudadi, Gana.Rudhadi, Gana.Tanadi, Gana.Kryadi, Gana.Curadi]
LING = {'m': Linga.Pum, 'f': Linga.Stri, 'n': Linga.Napumsaka}
VIB = [Vibhakti.Prathama, Vibhakti.Dvitiya, Vibhakti.Trtiya, Vibhakti.Caturthi, Vibhakti.Panchami, Vibhakti.Sasthi, Vibhakti.Saptami, Vibhakti.Sambodhana]
VAC = [Vacana.Eka, Vacana.Dvi, Vacana.Bahu]
# kṛdanta → (vidyut Krt, genders it takes)
KRT = {'शतृ': ('Satf', 'mfn'), 'शानच्': ('SAnac', 'mfn'), 'क्त': ('kta', 'mfn'), 'क्तवतु': ('ktavatu', 'mfn'),
       'तव्यत्': ('tavyat', 'mfn'), 'अनीयर्': ('anIyar', 'mfn'), 'यत्': ('yat', 'mfn'), 'ण्यत्': ('Ryat', 'mfn'),
       'क्यप्': ('kyap', 'mfn'), 'ण्वुल्': ('Rvul', 'mfn'), 'तृच्': ('tfc', 'mfn'),
       'ल्युट्': ('lyuw', 'n'), 'क्तिन्': ('ktin', 'f'), 'घञ्': ('GaY', 'm'), 'अच्': ('ac', 'm'), 'अप्': ('ap', 'm')}
PAUS = {'द्': 'त्', 'ग्': 'क्', 'ड्': 'ट्', 'ब्': 'प्'}

def clean(fs):
    fs = list(dict.fromkeys(fs))
    return [f for f in fs if not (f[-2:] in PAUS and f[:-2] + PAUS[f[-2:]] in fs)]

def decline(pr, L, context):
    rows = []
    for va in VAC:
        row = []
        for vi in VIB:
            try:
                forms = clean(dev(p.text) for p in V.derive(Pada.Subanta(pr, L, vi, va)))
            except Exception as error:
                raise RuntimeError(f"{context}: failed to derive {L} {vi} {va}") from error
            if not forms:
                raise RuntimeError(f"{context}: no forms derived for {L} {vi} {va}")
            row.append(' / '.join(forms))
        rows.append(row)
    return rows

def decline_genders(pr, genders, context):
    return {g: decline(pr, LING[g], f"{context} {g}") for g in genders}

dp = {}
for line in open(os.path.join(ROOT, 'data-source', '23-unadi', 'tools', 'vidyut-data', 'dhatupatha.tsv'), encoding='utf-8').read().splitlines()[1:]:
    c, d = line.split('\t')[:2]; dp.setdefault(c, d)
by_deva = {}
for c, d in dp.items(): by_deva.setdefault((dev(re.sub(r'[~\\^]', '', d)), int(c[:2])), c)
v29 = json.load(open(os.path.join(ROOT, 'data-source', '24-sambhashanam', 'vidyut_forms_29.json'), encoding='utf-8'))
v29codes = {}
for k, v in (v29.items() if isinstance(v29, dict) else []):
    if isinstance(v, dict) and v.get('code'): v29codes[k] = v['code']

def dhatus(r):
    code = r.get('code') or v29codes.get(r['w']) or v29codes.get(r['id'])
    if not code:   # the extra everyday roots: find the root in the Dhātupāṭha of its gaṇa
        bare = r['w'].rstrip('्')
        code = next((c for (w, g), c in by_deva.items() if g == r['g'] and w.rstrip('्').replace('ँ', '').startswith(bare)), None)
    if not code or code not in dp: return []
    g = int(code[:2]); d = Dhatu.mula(dp[code], GANA[g])
    if g == 6 and 93 <= int(code[3:]) <= 128: d = Dhatu.mula(dp[code], GANA[g], antargana=Antargana.Kutadi)   # कुटादि
    if dp[code] in ('iN', 'i\\N'): d = d.with_prefixes(['aDi'])                                                  # अधि + इङ्
    out = [d]
    if 'णिजन्त' in r['w']: out = [d.with_sanadi([Sanadi.Ric])]
    return out

A_STEM = {'शानच्', 'क्त', 'तव्यत्', 'अनीयर्', 'यत्', 'ण्यत्', 'क्यप्', 'ण्वुल्', 'घञ्', 'अच्', 'अप्', 'ल्युट्', 'क्तिन्'}
def by_stem(k, form, gens):
    """when vidyut cannot derive the kṛdanta itself (passive शानच् पठ्यमानः, कुटादि …): decline the stem the table
    shows — an a-stem (and its feminine in आ / इका), a neuter in -अम् or a feminine in -इः"""
    if k == 'क्तवतु' and form.endswith('वान्'):     # लज्जितवान्: declined like a मतुप् stem (लज्जित + वत्)
        pr = Pratipadika.taddhitanta(Pratipadika.basic(slp(form[:-4])), Taddhita.matup)
        t = decline_genders(pr, gens, f"{form} {k}")
        return t if form in t['m'][0][0].split(' / ') else None
    if k not in A_STEM: return None
    if form.endswith('ः') and not form.endswith('िः'): stem = form[:-1]
    elif form.endswith('म्') and k == 'ल्युट्': stem = form[:-2]
    elif form.endswith('िः') and k == 'क्तिन्': stem = form[:-1]
    else: return None
    t = {}
    for g in gens:
        if g == 'f':
            fs = (re.sub(r'क$', 'िक', stem) if k == 'ण्वुल्' else stem) + ('' if k == 'क्तिन्' else 'ा')
            pr = Pratipadika.basic(slp(fs)) if k == 'क्तिन्' else Pratipadika.nyap(slp(fs))
        else: pr = Pratipadika.basic(slp(stem))
        t[g] = decline(pr, LING[g], f"{form} {k} {g}")
    first = t[gens[0]][0][0].split(' / ')
    return t if form in first else None

SP = os.path.join(DATA, 'rupa_sarani.json')
S = json.load(open(SP, encoding='utf-8'))
os.makedirs(OUT, exist_ok=True)
stats = {'cells': 0, 'matched': 0, 'no_root': 0, 'mismatch': 0}; misses = []
for r in S['roots']:
    if r.get('up'): continue
    ds = dhatus(r)
    if not ds: stats['no_root'] += 1; continue
    table = {}
    for k, cell in r['k'].items():
        if k not in KRT: continue
        stats['cells'] += 1
        ours = [x.strip() for x in cell[0].split(' / ')]
        enum, gens = KRT[k]
        done = False; derivation_errors = []
        for d in ds:
            try: pr = Pratipadika.krdanta(d, getattr(Krt, enum))
            except Exception as error:
                derivation_errors.append(str(error))
                continue
            first = gens[0]
            try:
                nom = clean(dev(p.text) for p in V.derive(Pada.Subanta(pr, LING[first], Vibhakti.Prathama, Vacana.Eka)))
            except Exception as error:
                raise RuntimeError(f"{r['w']} {k}: failed to derive nominative singular") from error
            if not set(nom) & set(ours): continue
            t = decline_genders(pr, gens, f"{r['w']} {k}")
            if set(nom) - set(ours):           # vidyut gives other words too (लद्ग्यः beside लज्ज्यः): keep the table's word only
                pre = tuple(o[:-2] for o in ours)
                for g in t:
                    for row in t[g]:
                        for i, c in enumerate(row):
                            keep = [x for x in c.split(' / ') if x.startswith(pre)]
                            if keep: row[i] = ' / '.join(keep)
            if k == 'ण्वुल्' and 'f' in t:     # पाठका → पाठिका (7.3.44), for each form the table shows
                fems = []
                for o in ours:
                    fems.append(decline(Pratipadika.nyap(slp(re.sub(r'क$', 'िक', o[:-1]) + 'ा')), Linga.Stri, f"{r['w']} {k} {o} feminine"))
                if fems:
                    t['f'] = [[' / '.join(dict.fromkeys(x for f in fems for x in f[n][c].split(' / ') if x)) for c in range(8)] for n in range(3)]
            table[k] = t
            cell[:] = [cell[0], cell[1], [t[g][0][0] if g in t else '' for g in 'mfn']] if gens == 'mfn' else [cell[0], cell[1], [t[g][0][0] if g in t else '' for g in 'mfn']]
            stats['matched'] += 1; done = True
            break
        if not done:
            t = by_stem(k, ours[0], gens)
            if t:
                table[k] = t; cell[:] = [cell[0], cell[1], [t[g][0][0] if g in t else '' for g in 'mfn']]
                stats['by_stem'] = stats.get('by_stem', 0) + 1; done = True
        if not done:
            stats['mismatch'] += 1
            miss = f"{r['w']} {k}: {cell[0]}"
            if derivation_errors: miss += " · Vidyut: " + " | ".join(derivation_errors)
            misses.append(miss)
    if table:
        json.dump(table, open(os.path.join(OUT, f"{r['id']}.json"), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
json.dump(S, open(SP, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(stats); print('not matched (no gender forms):', misses)

# ── the same gender forms in the सम्भाषणम् verb lists (sambhashanam_forms.json); rid = the file in public/linga ──
FP = os.path.join(DATA, 'sambhashanam_forms.json')
F = json.load(open(FP, encoding='utf-8'))
by_id = {r['id']: r for r in S['roots']}
n = 0
for v in F['verbs']:
    m = re.search(r'MDH-\d+', v.get('src', ''))
    rid = m.group(0) if m else v['id']
    r = by_id.get(rid)
    if not r: continue
    v['rid'] = rid
    for k, cell in v['k'].items():
        rc = r['k'].get(k)
        if rc and len(rc) > 2 and rc[0].split(' / ')[0] == cell[0].split(' / ')[0]:
            v['k'][k] = [cell[0], cell[1] if len(cell) > 1 else '', rc[2]]; n += 1
json.dump(F, open(FP, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(n, 'kṛdanta cells of the verb lists got gender forms')

# ── taddhita examples (grammar.json › taddhita): app/public/linga/taddhita.json, entries "<suffix id>:<example number>" ──
# Adjectives get three genders; the feminine follows the suffix: ङीप् for टित् / ढ / अण् / ठक् / ठञ् … (टिड्ढाणञ्… 4.1.15),
# -इका for कन् (7.3.44), टाप् otherwise. Abstract nouns keep their own gender, names of descendants the masculine.
# Indeclinables (avyaya, cvi, samāsānta, धा, कृत्वसुच्, सुच्, शस्, वति) are left out.
TD_FEM_I = {'ठक्', 'ठञ्', 'मयट्', 'अण् (शैषिकः)', 'ट्युल्', 'चरट्', 'डट्', 'तमट्', 'डट् + थुक्', 'मात्रच्', 'द्वयसच्', 'दघ्नच्', 'ढञ्', 'तयप्'}
TD_FEM_IKA = {'कन्'}
TD_BHAVA = {'तल्': 'f', 'त्व': 'n', 'इमनिच्': 'm', 'ष्यञ्': 'n', 'यक्': 'n', 'अण् (भावे)': 'n'}
TD_SKIP = {'धा', 'कृत्वसुच्', 'सुच्', 'शस्', 'वति'}
from vidyut.prakriya import Taddhita
G = json.load(open(os.path.join(DATA, 'grammar.json'), encoding='utf-8'))['taddhita']['list']
def nom1(pr, L, context):
    try:
        return [dev(p.text) for p in V.derive(Pada.Subanta(pr, L, Vibhakti.Prathama, Vacana.Eka))]
    except Exception as error:
        raise RuntimeError(f"{context}: failed to derive nominative singular") from error
td_out = {}; td_stat = {'ok': 0, 'skip': 0, 'miss': []}
for x in G:
    if x['g'] in ('avyaya', 'cvi', 'samasanta') or x['p'] in TD_SKIP: continue
    for i, e in enumerate(x['ex']):
        w = e['w']; t = None; failure = None
        try:
            if x['p'] in TD_BHAVA:                              # one gender
                g = TD_BHAVA[x['p']]
                if g == 'f' and w.endswith('ा'): pr = Pratipadika.nyap(slp(w))
                elif g == 'n' and w.endswith('म्'): pr = Pratipadika.basic(slp(w[:-2]))
                elif g == 'm' and w.endswith('मा'): pr = Pratipadika.basic(slp(w[:-1] + 'न्'))
                else: pr = None
                if pr and w in nom1(pr, LING[g], f"{w} {x['p']}"):
                    t = {g: decline(pr, LING[g], f"{w} {x['p']} {g}")}
            elif w.endswith(('ान्', 'ी')) and x['p'] in ('मतुप्', 'ईयसुन्', 'इनि', 'विनि'):   # श्रीमान्, श्रेयान्, धनी, तपस्वी
                key = slp(x['p']); td = getattr(Taddhita, key, None) or getattr(Taddhita, key.lower(), None)
                pr = Pratipadika.taddhitanta(Pratipadika.basic(slp(e['b'])), td)
                if w in nom1(pr, Linga.Pum, f"{w} {x['p']}"):
                    t = decline_genders(pr, 'mfn', f"{w} {x['p']}")
            elif w.endswith('ः') or (w.endswith('म्') and x['g'] != 'apatya'):
                stem = w[:-1] if w.endswith('ः') else w[:-2]
                pm = Pratipadika.basic(slp(stem))
                if x['g'] == 'apatya':
                    if w in nom1(pm, Linga.Pum, f"{w} {x['p']}"):
                        t = {'m': decline(pm, Linga.Pum, f"{w} {x['p']} m")}
                elif stem.endswith(('अ', 'क', 'ख', 'ग', 'घ', 'च', 'ज', 'ट', 'ठ', 'ड', 'ण', 'त', 'थ', 'द', 'ध', 'न', 'प', 'ब', 'भ', 'म', 'य', 'र', 'ल', 'व', 'श', 'ष', 'स', 'ह')):   # an a-stem
                    if x['p'] in TD_FEM_IKA: pf = Pratipadika.nyap(slp(re.sub(r'क$', 'िक', stem) + 'ा'))
                    elif x['p'] in TD_FEM_I: pf = Pratipadika.nyap(slp(stem + 'ी'))
                    else: pf = Pratipadika.nyap(slp(stem + 'ा'))
                    first = Linga.Pum if w.endswith('ः') else Linga.Napumsaka
                    if w in nom1(pm, first, f"{w} {x['p']}"):
                        t = {'m': decline(pm, Linga.Pum, f"{w} {x['p']} m"),
                             'f': decline(pf, Linga.Stri, f"{w} {x['p']} f"),
                             'n': decline(pm, Linga.Napumsaka, f"{w} {x['p']} n")}
                elif x['g'] == 'apatya' or w.endswith('िः'):
                    if w in nom1(pm, Linga.Pum, f"{w} {x['p']}"):
                        t = {'m': decline(pm, Linga.Pum, f"{w} {x['p']} m")}
        except Exception as error:
            failure = str(error)
            t = None
        if t and w.endswith('म्') and re.search(r'collection|group|herd|flock|set of|pair|triad', e['m'].get('en', ''), re.I):
            t = {'n': t['n']} if 'n' in t else t           # a collective noun (हास्तिकम्, द्वितयम्): neuter only
        if t:                                             # vidyut may add another word (श्रेयान् / ज्यायान्): keep this one
            pre = w[:2]
            for g in t:
                for row in t[g]:
                    for j, c in enumerate(row):
                        keep = [y for y in c.split(' / ') if y.startswith(pre)]
                        if keep: row[j] = ' / '.join(keep)
        if t: td_out[f"{x['id']}:{i}"] = t; td_stat['ok'] += 1
        else: td_stat['miss'].append(failure or f"{x['p']} {w}")
json.dump(td_out, open(os.path.join(OUT, 'taddhita.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('taddhita examples with forms:', td_stat['ok'], '· without:', td_stat['miss'])
