"""Synthetic evidence only. These tests never open a screen capture session."""
from datetime import datetime
import unittest
from experiments.paired import Pair,synthetic,defaults


class PairedTests(unittest.TestCase):
    def test_matched_timeline(self):
        rows=synthetic()
        for r in rows.values():
            self.assertEqual(r["input_only"]["first_cue"],1200)
        self.assertEqual(rows["neutral"]["different_state_seconds"],0)
        self.assertEqual(rows["unknown"]["different_state_seconds"],0)
        self.assertEqual(rows["one_indicator"]["with_visual"]["first_cue"],1154)
        self.assertEqual(rows["three_indicators"]["with_visual"]["first_cue"],1072)

    def test_missing_or_excluded_input(self):
        pair=Pair(defaults(),datetime(2026,1,1,9))
        for ctx in ("locked","missing","unknown","muted","sleep","rest"):
            pair.tick("code","normal",3)
            self.assertEqual(pair.bonus,.12)
            pair.tick(ctx,"unknown",1)
            self.assertEqual(pair.bonus,0)
        pair.tick("code","low",3)
        pair.tick("code","low",-1)
        self.assertEqual(pair.bonus,0)

    def test_safety_unchanged(self):
        pair=Pair(defaults(),datetime(2026,1,1,9))
        for _ in range(1250):pair.tick("fight","low",3)
        for r in pair.outcomes:
            self.assertIsNone(r["first_cue"])
        pair.tick("code","normal",1)
        self.assertEqual([r["first_cue"] for r in pair.outcomes],[1251,1251])
        for _ in range(300):pair.tick("locked","unknown",None)
        self.assertEqual(pair.u.streak,0)
        self.assertFalse(any(p.shown for p in pair.policies))

    def test_summary_omits_sample_values(self):
        pair=Pair(defaults(),datetime(2026,1,1,9))
        pair.tick("other","low",3)
        self.assertEqual(set(pair.report()),{"seconds","valid_feature_seconds","context_seconds",
                                         "different_state_seconds","input_only","with_visual"})
