import unittest
from datetime import datetime,timedelta
import json
from eyecare.live import Live,defaults
from eyecare.archive import Archive
from eyecare.vision import Frame


class ArchiveTests(unittest.TestCase):
    def setUp(self):
        self.m=Live(defaults(),datetime(2026,1,1,23,59,57))

    def step(self,**kwargs):
        m=self.m
        m.step(m.u.now+timedelta(seconds=1),"code","high",lambda:True,**kwargs)

    def test_midnight_and_restart(self):
        m=self.m
        frame=Frame(.1,.8,.9,.8,.3,0,.8,.4,11,.5,.3,1)
        for _ in range(3):self.step(frame=frame)
        self.assertEqual(m.u.daily,0)
        self.assertEqual(m.u.streak,3)
        old=m.archive.days["2026-01-01"]
        self.assertEqual(old["hours"][23],4.5)
        for k in ("bright_s","dense_s","dynamic_s","high_s","use_s","longest_s"):
            self.assertEqual(old[k],3)
        self.step()
        clone=Live(m.c,m.u.now,json.loads(json.dumps(m.snapshot())))
        self.assertEqual(clone.archive.series(2,"use_s"),[3,1])
        self.assertEqual(clone.archive.series(2,"average"),[3,1])
        self.assertEqual(clone.archive.today["hours"][0],1.5)
        self.assertNotIn("Frame",str(clone.snapshot()))

    def test_round_restart_and_long_gap(self):
        m=self.m
        self.step()
        saved=json.dumps(m.snapshot())
        resumed=Live(m.c,m.u.now+timedelta(seconds=1),json.loads(saved))
        self.assertEqual(resumed.u.contributions(),m.u.contributions())
        self.assertEqual(resumed.archive.today["current_s"],1)
        away=Live(m.c,m.u.now+timedelta(minutes=30),json.loads(saved))
        self.assertEqual(away.u.streak,0)
        self.assertEqual(away.archive.today["away_reset"],1)
        self.assertEqual(away.archive.today["complete"],0)

    def test_rest_and_away(self):
        m=self.m
        m.action("start")
        for _ in range(60):self.step()
        m.action("complete")
        m.eye_feedback(False)
        self.assertEqual(m.archive.days["2026-01-01"]["rest_s"],3)
        self.assertEqual(m.archive.today["rest_s"],57)
        self.assertEqual(m.archive.today["feedback"],{"better":1})
        self.assertEqual(m.archive.series(2,"rate"),[None,1])
        self.step(still=150)
        self.assertEqual(m.archive.today["idle_s"],1)
        m.step(m.u.now+timedelta(minutes=30),"code","low",lambda:True)
        self.assertEqual(m.archive.today["away_reset"],1)
        self.assertEqual(m.archive.today["complete"],1)

    def test_retention_and_unknown(self):
        now=datetime(2026,1,2)
        a=Archive(dict(day="2026-01-01",daily=90,stats={"manual":{"complete":10}}),now)
        self.assertEqual(a.series(2,"use_s"),[90,0])
        self.assertEqual(a.series(2,"rate"),[None,None])
        self.assertTrue(a.days["2026-01-01"]["legacy"])
        for i in range(200):a.advance(now+timedelta(days=i))
        self.assertEqual(len(a.days),180)
        self.assertNotIn("2026-01-01",a.days)
