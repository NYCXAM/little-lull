from datetime import datetime,timedelta
import unittest
from unittest.mock import patch
from eyecare.core.engine import ORDINARY
from eyecare.core.live import defaults, Live
from eyecare.core.fight import Fight
from eyecare.core.inputs import Summary


class GameTests(unittest.TestCase):
    def setUp(self):
        self.now=datetime(2026,12,21,3)
        self.game=Fight(self.now.date())
        self.s=Summary(0,0,0,1,1)

    def tick(self,changes=0,active=0,mouse=0,slot=0,eligible=True,advance=1):
        self.now+=timedelta(seconds=advance)
        self.s.pad_active=active
        self.s.other_active=mouse
        return self.game.tick(self.now,eligible,self.s,changes,slot)

    def test_only_after_active_and_ten_quiet_seconds(self):
        self.assertFalse(any(self.tick() for _ in range(12)))
        self.tick(2,1)
        self.assertFalse(any(self.tick(0,1) for _ in range(20)))
        self.assertFalse(any(self.tick() for _ in range(9)))
        self.assertFalse(self.tick(mouse=1))
        self.assertFalse(any(self.tick() for _ in range(9)))
        self.assertTrue(self.tick())
        self.game.sent=True
        self.assertFalse(self.tick())
        self.assertEqual(self.game.counts["active"],21)
        self.assertEqual(self.game.counts["changes"],2)
        self.assertEqual(self.game.counts["pauses"],1)

    def test_missing_slot_switch_focus_or_gap(self):
        for params in [dict(slot=-2),dict(slot=1),dict(eligible=False),dict(advance=2),dict(changes=-1)]:
            self.tick(1,1)
            self.tick(**params)
            self.assertFalse(any(self.tick() for _ in range(15)))

    def test_expiration(self):
        self.tick(2,1)
        for _ in range(60):self.tick()
        self.assertFalse(self.tick())

    def test_policy_gate(self):
        self.enterContext(patch.dict(ORDINARY,input=0,visual=0))  # a second counts as one here
        for strategy in ("fixed","adaptive"):
            m=Live(defaults()|dict(strategy=strategy,game_cue=True,adaptive_s=3,fixed_s=3),self.now)
            m.sealed=True
            for i in range(3):
                self.assertIsNone(m.ring(10,lambda:True))
                self.assertFalse(m.step(m.u.now+timedelta(seconds=1),"fight","low",lambda:True))
            self.assertIsNone(m.ring(9,lambda:True))
            self.assertTrue(m.ring(10,lambda:True))
            self.assertIsNone(m.ring(11,lambda:True))
            self.assertFalse(m.prompt)


class RecoveryTests(unittest.TestCase):
    def setUp(self):
        self.m=Live(defaults()|dict(long_breaks=True),datetime(2026,12,21,3))
        self.m.u.streak=3600

    def test_recommendation_and_cap(self):
        m=self.m
        self.assertEqual(m.choice()["seconds"],90)
        m.c["max_break_s"]=75
        self.assertEqual(m.choice()["seconds"],75)
        m.u.streak=3599
        self.assertEqual(m.choice()["seconds"],60)
        m.u.streak=4000
        m.replace("轻柔完整眨眼")
        self.assertEqual(m.choice()["seconds"],15)
        m.replace("放松肩颈")
        self.assertEqual(m.choice()["seconds"],30)
        m.replace("室内远眺")
        self.assertEqual(m.choice()["seconds"],75)

    def test_end_is_explicit(self):
        m=self.m
        m.action("start")
        self.assertTrue(m.timer_elapsed())
        self.assertFalse(m.timer_elapsed())
        for _ in range(180):
            self.assertFalse(m.step(m.u.now+timedelta(seconds=1),"other","high",lambda:True))
        self.assertTrue(m.rest)
        self.assertEqual(m.u.daily,0)
        self.assertEqual(m.stats["manual"],dict(start=1,elapsed=1))
        m.action("complete")
        self.assertEqual(m.last_break["seconds"],180)
        self.assertFalse(m.recovery)
        self.assertEqual(m.u.streak,0)

    def test_one_shorter_cycle(self):
        self.enterContext(patch.dict(ORDINARY,input=0,visual=0))  # a second counts as one here
        for seconds in (59,60,89,90):
            for mode in ("adaptive","fixed"):
                m=Live(defaults()|dict(strategy=mode,long_breaks=True),self.m.u.now)
                m.u.streak=4500
                m.action("start")
                m.action("complete",seconds)
                self.assertEqual(m.recovery,seconds<90)
                if seconds<60:
                    self.assertEqual(m.u.streak,75)
                    self.assertEqual(m.estimate(),825)
                    continue
                target=900 if seconds<90 else m.c[mode+"_s"]
                self.assertEqual(m.estimate(),target)
                self.assertEqual(Live(m.c,m.u.now,m.snapshot()).estimate(),target)
                for i in range(target):
                    delivered=m.step(m.u.now+timedelta(seconds=1),"other","low",lambda:True)
                    self.assertEqual(delivered,i==target-1)
                m.action("start")
                m.action("complete",60)
                self.assertFalse(m.recovery)
                self.assertEqual(m.estimate(),m.c[mode+"_s"])
