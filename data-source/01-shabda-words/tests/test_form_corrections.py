import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from form_corrections_2026_12_23 import (
    ADD,
    VRTRAHAN,
    add_missing_alternatives,
    apply_traditional_order,
)


class FormCorrectionsTests(unittest.TestCase):
    def test_adds_all_reviewed_alternatives_idempotently(self):
        words = []
        for stem, cells in ADD.items():
            declensions = [[''] * 8 for _ in range(3)]
            for number, case, target in cells:
                declensions[number][case] = target.split(' / ')[-1]
            words.append({'w': stem, 'd': declensions})

        self.assertEqual(add_missing_alternatives(words), len(ADD))
        for word in words:
            for number, case, target in ADD[word['w']]:
                self.assertEqual(word['d'][number][case], target)
        self.assertEqual(add_missing_alternatives(words), 0)

    def test_replaces_irregular_vrtrahan_table(self):
        word = {'w': 'वृत्रहन्', 'd': [[''] * 8 for _ in range(3)]}
        self.assertEqual(apply_traditional_order([word]), 1)
        self.assertEqual(word['d'], VRTRAHAN)
        self.assertEqual(apply_traditional_order([word]), 0)

    def test_places_primary_pada_form_first(self):
        word = {'w': 'पाद', 'd': [['पदा / पादेन'] + [''] * 7, [''] * 8, [''] * 8]}
        self.assertEqual(apply_traditional_order([word]), 1)
        self.assertEqual(word['d'][0][0], 'पादेन / पदा')


if __name__ == '__main__':
    unittest.main()
