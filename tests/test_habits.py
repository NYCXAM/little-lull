from datetime import datetime,timedelta
import unittest
from eyecare.core.live import Live, defaults, upgrade


class HabitTests(unittest.TestCase):
    def setUp(self):
        self.m=Live(defaults()|dict(adaptive_s=2,minimum_s=1,cooldown_s=1),datetime(2026,1,1,12))

    def tick(self,n=1):
        for _ in range(n):
            self.m.step(self.m.u.now+timedelta(seconds=1),"code","low",lambda:True,rates={"bright":.1})

    def test_repeated_offers_and_choice(self):
        m=self.m
        self.tick(2)
        first=m.choice()
        self.tick(2)
        self.assertEqual(first,m.choice())
        m.fade()
        self.tick(120)
        self.assertNotEqual(first["name"],m.choice()["name"])
        previous=m.choice()["name"]
        m.action("replace")
        self.assertNotEqual(previous,m.choice()["name"])
        self.assertEqual(m.habits.activities[previous]["replace"],1)
        m.action("start")
        m.action("complete",60)
        m.eye_feedback(True)
        self.assertEqual(m.habits.sensitivity,1.03)
        self.assertEqual(m.habits.weights["bright"],1.04)
        m.eye_feedback(True)
        self.assertEqual(m.habits.sensitivity,1.03)

    def test_legacy_default_and_explicit_rotation(self):
        old=upgrade(dict(strategy="rotate",ceiling="passive",capture_start=True))
        self.assertEqual(old["strategy"],"adaptive")
        self.assertFalse(old["capture_start"])
        self.assertEqual(upgrade(old|dict(strategy="rotate"))["strategy"],"rotate")

    def test_bounds_persistence_reset(self):
        m=self.m
        m.c.update(adaptive_s=1200,minimum_s=1000)
        for answer,expected in (("early",.75),("late",1.35)):
            for _ in range(40):
                m.feedback="1/code"
                m.feedback_factor="color"
                m.rate(answer,1)
            self.assertEqual(m.habits.sensitivity,expected)
            if answer=="early":self.assertEqual(m.habits.weights["color"],0)
        self.assertEqual(m.policy_config()["adaptive_s"],1000)
        clone=Live(m.c,m.u.now,m.snapshot())
        self.assertEqual(clone.habits.snapshot(),m.habits.snapshot())
        clone.reset_learning()
        self.assertEqual(clone.habits.sensitivity,1)
        self.assertEqual(clone.policy_config()["adaptive_s"],1200)
        self.assertTrue(clone.stats)

    def test_filter_before_preference(self):
        m=self.m
        sun=m.c["activities"][0]
        sun["preference"]=1
        m.selected=sun["name"]
        self.assertEqual(m.choice()["name"],sun["name"])
        self.assertNotEqual(m.choice(m.u.now.replace(hour=18))["name"],sun["name"])
        m.c["max_break_s"]=30
        self.assertNotEqual(m.choice()["name"],sun["name"])
        self.assertLessEqual(m.choice()["seconds"],30)

    def test_an_untouched_card_teaches_nothing(self):
        self.tick(2)
        m=self.m
        m.level="high"
        before=m.timing.pre_due_threshold("threshold"),m.ml.snapshot()
        for _ in range(5):
            m.fade()
            self.tick(900)
            self.assertTrue(m.prompt)
        self.assertEqual((m.timing.pre_due_threshold("threshold"),m.ml.snapshot()["accept"]),(before[0],before[1]["accept"]))
        self.assertEqual((m.habits.sensitivity,m.habits.delay),(1,{}))
        self.assertEqual(upgrade({"ceiling":"passive","sf6_cue":True})["game_cue"],True)

    def test_delay_decays_on_comfort_and_accepted_start(self):
        m=self.m
        self.tick(2)
        m.action("snooze")
        m.habits.inconvenience("code")
        self.assertEqual(m.habits.delay["code"],10)
        m.feedback="1/code"
        m.feedback_context="code"
        m.rate("ok",1)
        self.assertEqual(m.habits.delay["code"],5)
        self.tick(601)
        self.assertTrue(m.prompt)
        m.action("start")
        self.assertNotIn("code",m.habits.delay)
