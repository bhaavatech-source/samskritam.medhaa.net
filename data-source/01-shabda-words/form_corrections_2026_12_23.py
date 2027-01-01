"""Reviewed declension corrections shared by the word-data builder and the one-off updater."""

import re

ENCLITIC = {'मा', 'मे', 'नौ', 'नः', 'त्वा', 'ते', 'वाम्', 'वः'}
SYNCOPE_STEMS = {'दधि', 'अक्षि', 'अस्थि', 'सक्थि'}

VRTRAHAN = [
    ['वृत्रहा', 'वृत्रहणम्', 'वृत्रघ्ना', 'वृत्रघ्ने', 'वृत्रघ्नः', 'वृत्रघ्नः', 'वृत्रघ्नि / वृत्रहणि', 'वृत्रहन्'],
    ['वृत्रहणौ', 'वृत्रहणौ', 'वृत्रहभ्याम्', 'वृत्रहभ्याम्', 'वृत्रहभ्याम्', 'वृत्रघ्नोः', 'वृत्रघ्नोः', 'वृत्रहणौ'],
    ['वृत्रहणः', 'वृत्रघ्नः', 'वृत्रहभिः', 'वृत्रहभ्यः', 'वृत्रहभ्यः', 'वृत्रघ्नाम्', 'वृत्रहसु', 'वृत्रहणः'],
]

ADD = {
    'निश्': [(2, 6, 'निट्सु / निट्त्सु')],
    'प्रावृष्': [(2, 6, 'प्रावृट्सु / प्रावृट्त्सु')],
    'त्विष्': [(2, 6, 'त्विट्सु / त्विट्त्सु')],
    'मधुलिह्': [(2, 6, 'मधुलिट्सु / मधुलिट्त्सु')],
    'अप्सरस्': [(2, 6, 'अप्सरःसु / अप्सरस्सु')],
    'वेधस्': [(2, 6, 'वेधःसु / वेधस्सु')],
    'उषस्': [(2, 6, 'उषःसु / उषस्सु')],
    'मूर्धन्': [(0, 6, 'मूर्ध्नि / मूर्धनि')],
    'सीमन्': [(0, 6, 'सीम्नि / सीमनि')],
    'जन्मन्': [(0, 7, 'जन्मन् / जन्म')],
    'चर्मन्': [(0, 7, 'चर्मन् / चर्म')],
    'वर्त्मन्': [(0, 7, 'वर्त्मन् / वर्त्म')],
}


def _alternative_key(stem, form):
    if form in ENCLITIC:
        return 2
    if re.search(r'(स्सु|ष्षु|ट्त्सु)$', form):
        return 1
    if stem == 'पाद' and not form.startswith('पाद'):
        return 1
    if stem == 'नृ' and 'नॄ' in form:
        return 1
    if (stem.endswith('न्') or stem in SYNCOPE_STEMS) and re.search(r'[नणम]ि$|[नणम]ी$', form) and not re.search(r'्[नण]ि$|्[नण]ी$|ज्ञि$|ज्ञी$', form):
        return 1
    return 0


def apply_traditional_order(words):
    changed = 0
    for word in words:
        if word['w'] == 'वृत्रहन्' and word['d'] != VRTRAHAN:
            word['d'] = [row[:] for row in VRTRAHAN]
            changed += 1
        for row in word['d']:
            for i, cell in enumerate(row):
                if ' / ' not in cell:
                    continue
                forms = cell.split(' / ')
                ordered = ' / '.join(sorted(forms, key=lambda form: _alternative_key(word['w'], form)))
                if ordered != cell:
                    row[i] = ordered
                    changed += 1
    return changed


def add_missing_alternatives(words):
    changed = 0
    for word in words:
        for number, case, target in ADD.get(word['w'], []):
            current = word['d'][number][case]
            if current == target:
                continue
            if set(current.split(' / ')) <= set(target.split(' / ')):
                word['d'][number][case] = target
                changed += 1
    return changed


def apply_word_form_corrections(words):
    return apply_traditional_order(words) + add_missing_alternatives(words)
