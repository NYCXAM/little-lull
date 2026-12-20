import unittest
from eyecare.silent_trial import Baselines, Summary, library


class SilentTests(unittest.TestCase):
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
        self.assertEqual(max(b.history["code"]),3)
        for _ in range(3):
            level=b.level("pdf",Summary(5,0,0,1,1))
        self.assertEqual(level,"high")

    def test_aggregate_schema(self):
        self.assertEqual([n for n,_ in Summary._fields_],
                         ["releases","clicks","moving","valid","session"])
