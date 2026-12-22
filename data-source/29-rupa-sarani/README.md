# 29 · रूपसारणी — full form tables

Three big tables of verb forms. You can show or hide rows and columns, and download them as PDF or Excel.
They appear in two places:

- **धातुकोशः**, in the tab *रूपसारणी · Form tables*. It starts with all roots.
- **सम्भाषणम् › रूपसूची**, in the chip *रूपसारणी*. It starts with the 126 everyday roots.

| Table | Rows | Columns |
|---|---|---|
| सर्वलकारसारणी | root × voice | all six lakāras side by side: 6 × 9 = 54 cells, plus any kṛdantas. A tick-grid picks single cells (e.g. लुङ् प्र·एक + उ·एक + लोट् मध्यम), whole tenses or a person/number across all tenses. The choice is remembered on the device (localStorage) |
| तिङन्तसारणी | root × voice × lakāra (लट्, लङ्, लुङ्, लृट्, लोट्, विधिलिङ्) | 9 forms: प्रथम / मध्यम / उत्तम × एक / द्वि / बहु |
| कृदन्तसारणी | root | 20 kṛdantas in 6 groups (अव्यय, वर्तमान, भूत, कृत्य, कर्तृ, भाव) |

**Show or hide**

- Rows can be filtered by everyday roots or all roots, by gaṇa, by lakāra and by voice. You can also hide single rows with ×.
- Columns can be filtered by person and number, by kṛdanta or kṛdanta group, and by the meaning and gaṇa columns.
- Order: root by root, or tense by tense.

**Downloads**

- PDF "full" on the all-tenses table prints the tense-by-tense layout, because 54 columns don't fit a page.
- PDF "this view" / "full" opens a print window (A4 landscape) where you choose *Save as PDF*. Devanāgarī shaping needs the browser.
- Excel "this view" gives one sheet. Excel "full (all sheets)" gives three sheets, *All tenses*, *Tinanta* and *Krdanta*, with English, Hindi and Telugu meanings.
- The Excel files are written by `app/src/kosha/xlsx.ts`, which needs no library. They have frozen headers and filter buttons.

**Data:** `app/src/data/rupa_sarani.json` is built by `build_rupa_sarani.py`. Run it from the repository root:

    python data-source/29-rupa-sarani/build_rupa_sarani.py

Sources:

- `dhatu_400_tinanta.json` and `dhatu_400_krt.json`. Entries marked `same_root_as` are skipped, which leaves 363 roots.
- The 30 extra everyday roots of `sambhashanam_forms.json`, for 393 roots in total.
- For the 126 everyday roots, the reviewed kṛt cells of `krt.json` win. Forms that review removed as non-words stay out.

- The 150 upasarga + dhātu verbs of the धातुकोशः (`grammar.json` › `upasarga.combos`, forms from `upasarga_forms.json`): tenses only, no kṛdantas. Shown as प्रहरति (प्र + हृ). Pausal duplicates such as प्राहरद् are dropped. That makes 543 verbs.
- Verb filter: everyday (126) · all roots (393) · with prefixes (150) · everything (543).

Display rules:

- In लोट्, the plain form comes first and the तातङ् form second (भवतु / भवतात्).
- Kṛdantas marked * (क्तिन्, घञ्, अच्, अप्) are derived by rule. Not every one is in use.
- Run `build_forms.py` (24-sambhashanam) first if the everyday lists change.
