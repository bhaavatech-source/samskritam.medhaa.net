"""Shabda-rupa corrections of 2026-12-23 for app/src/data/words.json (safe to run again).

1. Where a cell has alternatives, the form the tradition teaches first comes first:
   - अस्मद् / युष्मद्: the full forms before the short enclitic ones (माम् / मा, मम / मे, अस्माकम् / नः …);
   - the visarga spelling before the doubled one in the locative plural (मनःसु / मनस्सु, षट्सु / षट्त्सु);
   - -अन् and दधि / अक्षि / अस्थि: the syncopated form first (राज्ञि / राजनि, नाम्नि, अह्नी, दध्नि …);
   - पाद: the पाद- forms before the optional पद्- forms (पादेन / पदा);
   - नृ: नृणाम् / नॄणाम्.
2. वृत्रहन्: the weak cases take घ्न (हो हन्तेर्ञ्णिन्नेषु 7.3.54: वृत्रघ्ना, वृत्रघ्नि …) and the strong
   cases are वृत्रहणम्, वृत्रहणौ, वृत्रहणः (the long vowel is only in वृत्रहा, 6.4.12–13).

3. app/src/data/sambhashanam.json: lakāras named in the order they are taught
   (लट् लिट् लुट् लृट् लोट् लङ् लिङ् लुङ् लृङ्) in lessons 2-16, 3-13 and 3-20.

Run from the repository root:  python data-source/corrections_2026-12-23.py
"""
import json, os, re

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
P = os.path.join(ROOT, 'app', 'src', 'data', 'words.json')
W = json.load(open(P, encoding='utf-8'))

ENCLITIC = {'मा', 'मे', 'नौ', 'नः', 'त्वा', 'ते', 'वाम्', 'वः'}
SYNCOPE_STEMS = {'दधि', 'अक्षि', 'अस्थि', 'सक्थि'}

def key(stem, f):
    """lower comes first"""
    if f in ENCLITIC: return 2
    if re.search(r'(स्सु|ष्षु|ट्त्सु)$', f): return 1
    if stem == 'पाद' and not f.startswith('पाद'): return 1
    if stem == 'नृ' and 'नॄ' in f: return 1
    if (stem.endswith('न्') or stem in SYNCOPE_STEMS) and re.search(r'[नणम]ि$|[नणम]ी$', f) and not re.search(r'्[नण]ि$|्[नण]ी$|ज्ञि$|ज्ञी$', f):
        return 1                                   # राजनि after राज्ञि, नामनी after नाम्नी
    return 0

VRTRAHAN = [
    ['वृत्रहा', 'वृत्रहणम्', 'वृत्रघ्ना', 'वृत्रघ्ने', 'वृत्रघ्नः', 'वृत्रघ्नः', 'वृत्रघ्नि / वृत्रहणि', 'वृत्रहन्'],
    ['वृत्रहणौ', 'वृत्रहणौ', 'वृत्रहभ्याम्', 'वृत्रहभ्याम्', 'वृत्रहभ्याम्', 'वृत्रघ्नोः', 'वृत्रघ्नोः', 'वृत्रहणौ'],
    ['वृत्रहणः', 'वृत्रघ्नः', 'वृत्रहभिः', 'वृत्रहभ्यः', 'वृत्रहभ्यः', 'वृत्रघ्नाम्', 'वृत्रहसु', 'वृत्रहणः'],
]

changed = 0
for w in W:
    if w['w'] == 'वृत्रहन्' and w['d'] != VRTRAHAN:
        w['d'] = [row[:] for row in VRTRAHAN]; changed += 1
    for row in w['d']:
        for i, cell in enumerate(row):
            if ' / ' not in cell: continue
            fs = cell.split(' / ')
            new = ' / '.join(sorted(fs, key=lambda f: key(w['w'], f)))
            if new != cell:
                row[i] = new; changed += 1

json.dump(W, open(P, 'w', encoding='utf-8'), ensure_ascii=False, indent=None, separators=(',', ':'))
print(changed, 'cells changed')

# ── 3. lakāra order in the lesson texts ──
SP = os.path.join(ROOT, 'app', 'src', 'data', 'sambhashanam.json')
txt = open(SP, encoding='utf-8').read()
FIX = [
    ('लट्, लङ्, लृट्, क्तवतु', 'लट्, लृट्, लङ्, क्तवतु'),
    ('लट् (पठ्यते), लङ् (अपठ्यत), लोट् (पठ्यताम्) and विधिलिङ् (पठ्येत)', 'लट् (पठ्यते), लोट् (पठ्यताम्), लङ् (अपठ्यत) and विधिलिङ् (पठ्येत)'),
    ('लट् ↔ लङ् ↔ लिट् ↔ लृट्', 'लट् ↔ लिट् ↔ लृट् ↔ लङ्'),
]
n = 0
for a, b in FIX:
    n += txt.count(a); txt = txt.replace(a, b)
open(SP, 'w', encoding='utf-8').write(txt)
print(n, 'lesson texts changed')
