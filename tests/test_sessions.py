from datetime import datetime,timedelta
import unittest
from eyecare.core.live import Live, defaults

class SessionTests(unittest.TestCase):
    def setUp(self):
        self.m=Live(defaults(),datetime(2026,1,1,22))
    def run_for(self,n,ctx="desktop",level="normal"):
        m=self.m
        m.sealed=ctx in ("fps","fight","immersive")  # these games own the screen, so nothing shows before they end
        return sum(m.step(m.u.now+timedelta(seconds=1),ctx,level,lambda:True) for _ in range(n))
    def test_settle(self):
        self.run_for(1800,"immersive","high")
        self.assertFalse(self.run_for(2))
        self.run_for(10,"fps")
        self.assertFalse(self.run_for(7))
        self.assertEqual(self.run_for(1),1)
        self.assertIn("30 分钟",self.m.debrief)
        self.assertFalse(self.m.choice().get("daylight"))
        self.assertEqual(self.m.choice()["seconds"],120)
    def test_focus(self):
        self.m.focus(30)
        self.run_for(900)
        self.m=Live(defaults(),self.m.u.now,self.m.snapshot())
        self.assertEqual(self.m.focus_left,900)
        self.assertFalse(self.run_for(900))
        self.assertEqual(self.m.u.streak,1800)
        self.assertEqual(self.run_for(5),1)
    def test_exit_and_short_activity(self):
        self.run_for(1300,"fps")
        m=self.m
        m.sealed=False
        self.assertTrue(m.step(m.u.now+timedelta(seconds=1),"desktop","low",lambda:True,game_exited=True))
        m.replace("轻柔完整眨眼")
        self.assertEqual(m.choice()["seconds"],15)

    def test_manual(self):
        self.run_for(1800,"fight")
        self.run_for(3)
        self.m.action("start")
        self.assertFalse(self.m.game_session_s)
