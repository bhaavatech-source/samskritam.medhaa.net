# 30 · लिङ्गभेदाः — gender forms of kṛdanta and taddhita words

Adjectival kṛdantas and taddhitas are shown in all three genders, with their full declensions available on tap.

**Kṛdantas, three genders:** शतृ, शानच्, क्त, क्तवतु, तव्यत्, अनीयर्, यत्, ण्यत्, क्यप्, ण्वुल्, तृच्.
For example पठन् / पठन्ती / पठत्, पठितः / पठिता / पठितम्, पाठकः / पाठिका / पाठकम्, पठिता / पठित्री / पठितृ.

**Kṛdantas, one gender:** these are declined in that gender alone.
- ल्युट् (neuter)
- क्तिन् (feminine)
- घञ्, अच्, अप् (masculine)

**Taddhita examples:**
- Adjectives (छ, ठक्, मतुप्, इनि, तरप्, मयट्, डट् …) get three genders.
- Abstract nouns get their own gender: तल् feminine; त्व, ष्यञ्, यक् neuter; इमनिच् masculine.
- Names of descendants get the masculine only.
- Collective nouns (हास्तिकम्, द्वितयम्) are neuter only.
- Indeclinables are left out.

## Where the forms appear

- **रूपसारणी** (Dhātukośa and Sambhashanam): in the kṛdanta table, and in the kṛdanta columns of the all-tenses sheet. The chip *लिङ्गानि · पुं · स्त्री · नपुं* splits each adjective into three columns, and it applies to the PDF and Excel too. Tapping a form opens its declension.
- **रूपसूची** (Sambhashanam): the nine kṛdanta lists, and the participle chips in each verb card.
- **धातुकोशः:** the participle table of every verb.
- **व्याकरणम् › तद्धिताः:** under each example.

## Data

`build_linga_rupa.py` uses vidyut-prakriya 0.4.0. It writes:

- `app/public/linga/<root id>.json`: one file per root, `{kṛdanta: {m|f|n: [[8 cases] × 3 numbers]}}`.
- `app/public/linga/taddhita.json`: the same for the taddhita examples, keyed `"<suffix id>:<example number>"`.
- In `app/src/data/rupa_sarani.json` and `sambhashanam_forms.json`, each kṛdanta cell gets `[पुं, स्त्री, नपुं]` nominatives.

Every result is checked: it is used only if its nominative singular is the form the tables already show. A failed or empty case derivation stops the build with the word, gender, case, and number; it is not written as a blank cell.

Corrections to vidyut:

- The ण्वुल् and कन् feminines take इ before क (प्रत्ययस्थात्कात्पूर्वस्यात इदाप्यसुपः 7.3.44): पाठिका, पुत्रिका.
- Where vidyut cannot derive a word, the word is declined from its stem: passive शानच् (पठ्यमानः), कुटादि roots, and क्तवतु through a मतुप् stem.
- Taddhita feminines follow the suffix: टाप्, ङीप् (टिड्ढाणञ्… 4.1.15) or इका.
- Where vidyut gives a second word (श्रेयान् / ज्यायान्, लज्ज्यः / लद्ग्यः), only the word in the tables is kept.

Two cells have no gender forms: क्रम् शतृ and चक्ष् तृच्.

Build order, run from the repository root:

1. `python data-source/29-rupa-sarani/build_rupa_sarani.py`
2. `python data-source/24-sambhashanam/build_forms.py`
3. `python data-source/30-linga-rupa/build_linga_rupa.py`

Run this script last: the other two rewrite the files it adds the gender forms to.
