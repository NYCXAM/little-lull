import unittest
from datetime import datetime,timedelta
from types import SimpleNamespace
from eyecare.core.insights import Highlights,shares,dominant
from eyecare.core.engine import Usage

class Insights(unittest.TestCase):
    def setUp(self):
        self.h=Highlights()
        self.now=datetime(2026,1,1,22)
        self.advance(30,.3)
    def advance(self,n,value,night=True):
        for _ in range(n):
            self.now+=timedelta(seconds=1)
            self.h.tick(self.now,night,SimpleNamespace(bright=value) if value else None)
    def test_night(self):
        self.advance(179,.82)
        self.assertFalse(self.h.label)
        self.advance(1,.82)
        self.assertIn("82%",self.h.label)
        self.assertIn("深色模式",self.h.advice(self.now))
        self.assertFalse(self.h.advice(self.now))
        self.advance(1,None)
        self.assertFalse(self.h.label)
    def test_day_and_personal(self):
        self.advance(300,.95,False)
        self.assertFalse(self.h.label)
        self.h=Highlights()
        self.advance(300,.83)
        self.assertFalse(self.h.label)
    def test_causes(self):
        u=Usage(self.now)
        u.streak=900
        u.input_s=90
        u.visual={"detail":120,"bright":1}
        self.assertAlmostEqual(sum(v for _,v in shares(u)),1)
        self.assertIn("文字",dominant(u))
        self.assertIn("键鼠",dominant(u))
