import sys
import unittest
from eyecare.core.inputs import Baselines
from eyecare.platforms.windows.inputs import Summary, library


class SilentTests(unittest.TestCase):
    @unittest.skipUnless(sys.platform == "win32", "Windows native input.dll bucket test")
    def test_native_buckets(self):
        self.assertEqual(library().checkBuckets(),1)

    def test_unknown_device(self):
        b=Baselines()
        self.assertEqual(b.level("pdf",Summary()),"unknown")
        self.assertFalse(b.history)

    def test_quiet_focus_switch(self):
        b=Baselines()
        quiet=Summary(0,0,0,1,1)
        for _ in range(3):
            level=b.level("fps",quiet)
        self.assertEqual(level,"low")
        self.assertEqual(b.level("pdf",quiet),"unknown")

    def test_bounded_and_separate(self):
        b=Baselines()
        for _ in range(200):
            b.level("code",Summary(30,30,20,1,1))
        self.assertEqual(len(b.history["code"]),180)
        self.assertAlmostEqual(max(b.history["code"]),2.45)
        for _ in range(3):
            level=b.level("pdf",Summary(8,0,0,1,1))
        self.assertEqual(level,"high")

    def test_typing_thresholds_and_session_fallback(self):
        for releases,expected in ((1,"low"),(5,"normal"),(6,"elevated"),(8,"high")):
            b=Baselines()
            for _ in range(3):
                level=b.level("code",Summary(releases,0,0,1,1))
            self.assertEqual(level,expected)
        for slots,expected in ((4,"low"),(12,"normal"),(15,"elevated"),(19,"high")):
            b=Baselines()
            for _ in range(3):
                s=Summary(0,0,0,1,1)
                s.session_slots=slots
                level=b.level("busy",s)
            self.assertEqual(level,expected)

    def test_mouse_glide_vs_whipping_and_sustained_combat(self):
        # Straight cursor glide stays normal.
        b=Baselines()
        for _ in range(10):
            s=Summary(0,0,20,1,1)
            s.turns=0
            level=b.level("other",s)
        self.assertEqual(level,"normal")
        # Rapid mouse whipping (direction reversals) reaches high and stays high.
        b=Baselines()
        for _ in range(60):
            s=Summary(0,0,20,1,1)
            s.turns=8
            level=b.level("other",s)
        self.assertEqual(level,"high")
        # Sustained elevated dungeon combat stays high even after baseline warmup.
        b=Baselines()
        for _ in range(60):
            s=Summary(0,0,0,1,1)
            s.session_slots=19
            level=b.level("busy",s)
        self.assertEqual(level,"high")
        # Non-elevated combat combining keys, clicks and mouse stays high after warmup.
        b=Baselines()
        for _ in range(60):
            s=Summary(4,2,16,1,1)
            s.turns=4
            level=b.level("fps",s)
        self.assertEqual(level,"high")

    def test_aggregate_schema(self):
        self.assertEqual([n for n,_ in Summary._fields_],
                         ["releases","clicks","moving","valid","session"])
