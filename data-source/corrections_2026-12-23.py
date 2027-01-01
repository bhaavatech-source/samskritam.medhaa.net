"""Shabda-rupa corrections of 2026-12-23 for app/src/data/words.json (safe to run again).

The reviewed declension rules live in 01-shabda-words/form_corrections_2026_12_23.py;
tools/build_game_data.py applies the same rules whenever the learner data is rebuilt.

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

4. app/src/data/words.json: correct alternatives that were missing (checked against vidyut-prakriya):
   निट्सु / निट्त्सु, प्रावृट्सु, त्विट्सु, मधुलिट्सु; अप्सरःसु / अप्सरस्सु, वेधःसु, उषःसु;
   मूर्ध्नि / मूर्धनि, सीम्नि / सीमनि; हे जन्मन् / जन्म, चर्मन् / चर्म, वर्त्मन् / वर्त्म.
5. dhatu_400_tinanta.json (repository root), checked against vidyut-prakriya:
   मार्ग् (मार्गँ अन्वेषणे 10.0384) takes णिच् always — मार्गति, ममार्गे … removed;
   मन्त्र् (मत्रिँ गुप्तपरिभाषणे 10.0199) — the णिच् forms मन्त्रयति … added beside मन्त्रति ….
   The cells are in corrections_2026-12-23_verbs.json.

Run from the repository root:  python data-source/corrections_2026-12-23.py
"""
import json, os, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
sys.path.insert(0, os.path.join(ROOT, 'data-source', '01-shabda-words'))
from form_corrections_2026_12_23 import add_missing_alternatives, apply_traditional_order

P = os.path.join(ROOT, 'app', 'src', 'data', 'words.json')
W = json.load(open(P, encoding='utf-8'))

changed = apply_traditional_order(W)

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

# ── 4. missing alternatives in noun tables ──
W = json.load(open(P, encoding='utf-8'))
n = add_missing_alternatives(W)
json.dump(W, open(P, 'w', encoding='utf-8'), ensure_ascii=False, indent=None, separators=(',', ':'))
print(n, 'noun alternatives added')

# ── 5. मार्ग् and मन्त्र् in the 400-root verb data ──
TP = os.path.join(ROOT, 'dhatu_400_tinanta.json')
VP = os.path.join(os.path.dirname(__file__), 'corrections_2026-12-23_verbs.json')
if os.path.exists(TP):
    raw = open(TP, encoding='utf-8').read()
    T = json.loads(raw)
    by = {r['id']: r for r in T}
    n = 0
    for rid, key, L, pk, vk, forms in json.load(open(VP, encoding='utf-8')):
        cell = by[rid][key][L]['conjugation_grid'][pk][vk]
        if [cell['form']] + cell.get('variants', []) != forms:
            cell['form'] = forms[0]; cell['variants'] = forms[1:]; n += 1
    if n:
        indent = 2 if raw.startswith('[\n  ') else (1 if raw.startswith('[\n ') else None)
        json.dump(T, open(TP, 'w', encoding='utf-8'), ensure_ascii=False, indent=indent)
    print(n, 'verb cells changed')
