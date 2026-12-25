"""Check the conversations (samvada_*.py): word counts, speakers, answers among the options, and every
   Sanskrit word against the forms the app already has (verb tables, kṛdanta declensions, noun declensions,
   avyayas, pronouns, the lesson sentences, common_forms.tsv). Unknown words are listed for checking by hand;
   once checked they go in samvada_forms.tsv.
   python check_samvada.py <app dir>"""
import json, re, sys, glob, os, importlib
APP = sys.argv[1] if len(sys.argv) > 1 else '../../app'
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
TOK = re.compile(r'[ऀ-ॿ]+')
F = set()
def strings(o):
    if isinstance(o, str): yield o
    elif isinstance(o, dict):
        for v in o.values(): yield from strings(v)
    elif isinstance(o, list):
        for v in o: yield from strings(v)
def take(path):
    d = json.load(open(path, encoding='utf-8'))
    if isinstance(d, dict): d.pop('conv', None)        # the conversations themselves do not count as evidence
    for s in strings(d):
        for x in re.split(r'[\s/|,]+', s): 
            if TOK.fullmatch(x): F.add(x)
for p in [f'{APP}/src/data/rupa_sarani.json', f'{APP}/src/data/words.json', f'{APP}/src/data/avyaya.json',
          f'{APP}/src/data/sambhashanam.json', f'{APP}/src/data/sambhashanam_forms.json', f'{APP}/src/data/sentences.json',
          f'{APP}/src/data/grammar.json'] + glob.glob(f'{APP}/public/linga/*.json'):
    if os.path.exists(p): take(p)
for t in TOK.findall(open(f'{APP}/src/i18n/pronouns.ts', encoding='utf-8').read()): F.add(t)
for f in ('common_forms.tsv', 'samvada_forms.tsv'):
    p = os.path.join(HERE, f)
    if os.path.exists(p):
        for ln in open(p, encoding='utf-8'):
            if ln.strip() and not ln.startswith('#'): F.add(ln.split('\t')[0].strip())
norm = lambda t: t[:-1] + 'म्' if t.endswith('ं') else t
known = lambda t: t in F or norm(t) in F
total_bad = {}
for mod in sorted(glob.glob(os.path.join(HERE, 'samvada_*.py'))):
    C = importlib.import_module(os.path.basename(mod)[:-3]).C
    for c in C:
        n = sum(len(TOK.findall(l[1])) for l in c['l'])
        sp = {l[0] for l in c['l']}
        assert sp <= set(range(len(c['sp']))), c['sa']
        for q in c['q']: assert q[3] in q[2], (c['sa'], q)
        for l in c['l']: assert len(l) == 5 and all(l[1:]), (c['sa'], l)
        print(f"{c['after']}  {c['sa']:<24} {len(c['l']):>2} lines  {n:>3} words  {'OK' if 200 <= n <= 320 else '<-- length'}")
        texts = [l[1] for l in c['l']] + [x for q in c['q'] for x in [q[0], *q[2]]]
        for t in texts:
            for w in TOK.findall(t.replace('।', ' ')):
                if not known(w): total_bad.setdefault(w, set()).add(c['after'])
print(len(F), 'known forms;', len(total_bad), 'words to check by hand:')
for w, s in sorted(total_bad.items(), key=lambda x: sorted(x[1])[0]): print(' ', w, sorted(s))
