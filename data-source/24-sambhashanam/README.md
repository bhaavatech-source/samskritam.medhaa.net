# 24 · सम्भाषणम् (graded spoken Sanskrit)

A three-level course in spoken Sanskrit, built on 2026-11-17.

## Levels

| Level | Status | Content |
|---|---|---|
| 1 | 20 lessons (`L1a.py`, `L1b.py`, `L1c.py`) | Greetings; the verb अस्; एषः/सः/कः; present tense (all persons); the seven cases and the vocative; indeclinables of place, time and question; लोट्; ऌट्; -त्वा; -तुम्; -तवत्; -त; -तव्य/-अनीय |
| 2 | 20 lessons (`L2a.py`, `L2b.py`, `L2c.py`) | आत्मनेपद लट्; लङ् (both padas); विधिलिङ्; numbers; time and weekdays; paired indeclinables (यदि…तर्हि, यद्यपि…तथापि); उपरि/अधः etc. with the 6th case; उपपदविभक्तयः; ल्यप्; क्त्वा ↔ ल्यप् ↔ तुमुन्; passive लट्; impersonal (भावे); कर्तरि ↔ कर्मणि; शतृ/शानच्; tense changes (लट् ↔ लङ् ↔ क्तवतु ↔ ऌट्); सर्व, अन्य, कश्चित्, किञ्चित्; adjective agreement; इ/उ/ऋ stems; conversations at the shop, on a journey, at the doctor's |
| 3 | 20 lessons (`L3a.py`, `L3b.py`, `L3c.py`) | causatives (णिच्); desideratives (सन्); लिट् in narration; मा + लुङ्; आशीर्लिङ्; ऌङ् conditionals; relative clauses (यः…सः, यत्र…तत्र, यथा…तथा); इति; सति सप्तमी; compounds (तत्पुरुष, कर्मधारय, द्विगु, द्वन्द्व, बहुव्रीहि, अव्ययीभाव); तद्धित suffixes; passive in other lakāras; -तुकाम/-तुमनस् and णमुल्; comparatives and superlatives; formal speech; telephone and letters; opinions and reasons; storytelling; mixed transformations |

## Lesson format

Each lesson in `L*.py` has these fields:

- `id`, `sa`, `en`
- `point`: key points in English with Sanskrit examples
- `pattern`: a table
- `vocab`: word, gender, English, Hindi, Telugu. With a gender given (`m`, `f`, `n`), the word is declined by `decl.py` for checking; `adj` declines it in all three genders.
- `s`: model sentences in Sanskrit with English, Hindi and Telugu
- `ex`: exercises
  - `("c", prompt, options, answer, hint)` — choose the right form or reply
  - `("t", sentence, instruction, options, answer)` — transform a sentence

Practice on the site adds two more exercise types made from the sentences: arranging the words, and choosing the meaning.

## Checking

`run_check.py L1a L1b L1c L2a L2b L2c L3a L3b L3c` checks every word of every sentence and every correct answer against:

- the verb tables (`app/public/rupa`: 357 roots, all lakāras, active and passive, prefixes, kṛt forms with their declension)
- the noun declensions (`words.json`)
- the vocabulary of each lesson (declined by `decl.py`, ṇatva included)
- the avyaya list and pronouns
- `common_forms.tsv` (forms checked by hand)

All three levels (60 lessons, 1,549 sentences and answers) pass with no unknown forms. Errors found this way and corrected:

- Level 1: वसिष्यथः → वत्स्यथः; लिखितुम् → लेखितुम्
- Level 2: प्रस्थास्यति → प्रस्थास्यते (प्र + स्था is आत्मनेपदी); आसन्दे → आसने
- Level 3 (while writing): उवासुः → ऊषुः (वस् लिट् 3rd plural)

Forms not in the tables (adjectives, causatives, desideratives, compounds, taddhitas, some aorists) were checked by hand and recorded in `common_forms.tsv`.

The paths in `checker.py` and `run_check.py` point to the workspace where the checks were run; adjust them to run locally.

## Building the site data

```
python build_sambhashanam.py data-source/24-sambhashanam app/src/data/sentences.json app/src/data/sambhashanam.json
```

Sentences that also appear in the sentence book (वाक्यकोशः) keep a link to their SN- id; the three levels share 30 of them.

## Verb-form lists (रूपसूची)

The course has a page of verb-form lists (`#speak/forms`, `app/src/speak/FormLists.tsx`), and the lessons that teach a form (1-04, 1-05, 1-14 … 1-20, 2-02 … 2-04, 2-10, 2-11, 2-15, 2-16, 3-04) show the matching list in their Learn step and add three list questions to their practice.

It covers the 126 roots of the reviewed kṛt set: six tenses (लट्, लङ्, लुङ्, लृट्, लोट्, विधिलिङ्; all nine forms, each voice) and nine kṛdantas (क्त्वा, ल्यप्, तुमुन्, क्त, क्तवतु, तव्यत्, अनीयर्, शतृ, शानच्).

```
python data-source/24-sambhashanam/build_forms.py
```

writes `app/src/data/sambhashanam_forms.json`. Sources:
- tenses of 96 roots: `dhatu_400_tinanta.json` (repository root; see `data-source/17-dhatu-400/README.md`)
- tenses of the other 29 roots: `vidyut_forms_29.json`, derived the same way with vidyut-prakriya 0.4.0 from the Dhātupāṭha entry named in the file
- tenses of कथ्: `app/src/data/verbs.json`
- kṛdantas: `app/src/data/krt.json`

The tense lists show all nine forms; *He / she form only* switches back to one column. For every root, with show/hide and PDF / Excel downloads, see `data-source/29-rupa-sarani` (रूपसारणी).

## Daily review (पुनरावृत्तिः) — `app/src/speak/Review.tsx`, `review.ts`

The daily review is the address `#speak/review`; a card on the course page shows how much is due.

What comes back:

- the sentences of every lesson completed (80% or more);
- six verb forms per column for the lessons that teach forms;
- every exercise, sentence or form answered wrongly in a lesson's practice. These come back the same day.

The schedule is a Leitner box system, kept in the browser (`localStorage` key `medhaa.sambhashanam.review.v1`):

- A right answer moves an item up one box, at most once a day. The waits are 0, 1, 2, 4, 8, 16 and 32 days.
- A wrong answer sends the item back to box 1 (tomorrow) and asks it again at the end of the session.
- An item is *mastered* from box 4: right on three different days.
- At most 10 new items a day, and 25 items a session.

How an item is asked depends on its box:

- **new:** choose the meaning, or hear the sentence with no text and choose the meaning;
- **box 1:** build it from word tiles, or listen;
- **box 2 and up:** *संस्कृतेन वदत* — see the meaning, say it aloud, then type it to check or show the answer and mark yourself.

Typed answers can be in Devanāgarī or Roman letters (IAST, Harvard-Kyoto or ITRANS-style; `app/src/i18n/typeDeva.ts`). They are compared word by word in any order. Punctuation, अहं / अहम् and सम्भवति / संभवति count as the same.

The Listen step of each lesson also has a *Say it* mode: the meaning is shown, the Sanskrit is hidden until tapped.

## संवादाः (conversations)

After every unit of five lessons there is a conversation: twelve in all, four per level. Each is about 210–250 words, written in the grammar and vocabulary of the course so far.

| After | Conversation | After | Conversation |
|---|---|---|---|
| 1-05 | नूतनः मित्रम् (a new friend at school) | 2-15 | वार्षिकोत्सवः (the school's annual day) |
| 1-10 | पितामहस्य आगमनम् (grandfather comes to visit) | 2-20 | आपणे शाटिकाक्रयणम् (buying a saree) |
| 1-15 | उद्यानयात्रा (a day at the riverside garden) | 3-05 | पितामह्याः कथा (grandmother's story) |
| 1-20 | परीक्षायाः पूर्वम् (the day before the exam) | 3-10 | वृष्टेः प्रतीक्षा (waiting for the rain) |
| 2-05 | विवाहः स्पर्धा च (a wedding and a race) | 3-15 | हिमालययात्रायाः योजना (planning a trip to the Himalayas) |
| 2-10 | रेलस्थानके (at the railway station) | 3-20 | सङ्गोष्ठ्यै निमन्त्रणम् (inviting a guest speaker) |

Files `samvada_1.py`, `samvada_2.py`, `samvada_3.py`:

- One entry per conversation, with:
  - `after`: the lesson after which it comes
  - `sa`, `en`: the title
  - `scene`: one line of scene-setting
  - `sp`: the speakers, `[Sanskrit, English]`
  - `l`: the lines, `(speaker, Sanskrit, English, Hindi, Telugu)`
  - `q`: five questions, `(Sanskrit, English, options, answer)`
- `build_sambhashanam.py` adds them to `sambhashanam.json` as `conv`.

**Checking:** run `python check_samvada.py <app dir>`.

It checks the following:

- every conversation is 200–320 words
- the speakers and answers are valid
- every word is a known form

A word counts as known if it is in one of these:

- the verb tables
- the kṛdanta declensions
- the noun declensions
- the avyayas and pronouns
- the lesson and sentence-book sentences
- `common_forms.tsv`
- `samvada_forms.tsv`, which lists the forms checked by hand

**In the app** (`app/src/speak/Samvada.tsx`, address `#speak/samvada/1-05`), each unit ends with a conversation card. The conversation can be used in three ways:

- read and listen: each line, or the whole conversation in turn, with the meaning on tap
- play a part: the other lines are read aloud; at your own lines you see the meaning and say the Sanskrit before checking
- five questions in Sanskrit, with the best score kept in the browser
