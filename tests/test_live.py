from datetime import datetime,timedelta
import unittest
from eyecare.core.live import Live, defaults, category, options
from eyecare.core.inputs import Baselines
from eyecare.platforms.windows.inputs import Summary, library


class LiveTests(unittest.TestCase):
    def setUp(self):
        self.c=defaults() | dict(adaptive_s=3,fixed_s=5,minimum_s=2,effective_break_s=3,
                                 snooze_s=5,cooldown_s=7)
        self.m=Live(self.c,datetime(2026,1,1,12))

    def tick(self,n=1,ctx="code",verify=lambda:True):
        return [self.m.step(self.m.u.now+timedelta(seconds=1),ctx,"low",verify)
                for _ in range(n)]

    def test_all_apps(self):
        self.assertEqual(category("chrome.exe",self.c),"other")
        self.assertEqual(category("",self.c),"unknown")
        self.assertEqual(category("cs2.exe",self.c),"fps")
        self.assertEqual(category("code.exe",self.c|dict(app_off={"code.exe":["remind"]})),"code")
        self.assertEqual(category("code.exe",self.c|dict(app_off={"code.exe":["watch"]})),"other")
        self.assertTrue(self.c["sound"])

    def test_cancel_at_delivery(self):
        self.assertFalse(any(self.tick(3,verify=lambda:False)))
        self.assertFalse(any(self.tick(20,"fps")))
        self.assertFalse(self.m.prompt)
        self.assertEqual(self.tick(8,"other"),[False]*7+[True])
        self.assertEqual(self.m.stats["1/other"]["shown"],1)
        self.assertEqual(self.m.stats["1/other"]["wait"],28)
        self.tick(1,"fight")
        self.assertFalse(self.m.prompt)

    def test_silent_and_rotation(self):
        self.c["strategy"]="rotate"
        self.assertEqual(sum(self.tick(10)),1)
        self.assertEqual(self.m.stats["0/code"]["shadow"],1)
        self.assertNotIn("shown",self.m.stats["0/code"])
        self.m.action("start")
        self.tick(3,"other")
        self.m.action("complete")
        self.assertEqual(self.m.stats["1/code"]["complete"],1)
        self.assertEqual(self.tick(5),[False]*4+[True])
        self.assertEqual(self.m.active,0)
        self.assertEqual(self.m.stats["1/code"]["shadow"],1)

    def test_responses(self):
        self.tick(3)
        before=self.m.choice()
        self.m.action("replace")
        self.assertNotEqual(before,self.m.choice())
        self.m.action("snooze")
        self.assertEqual(self.tick(5),[False]*4+[True])
        self.m.action("ignore")
        self.assertEqual(self.tick(7),[False]*6+[True])
        self.m.rate("late",4)
        self.m.rate("early",1)
        self.assertEqual(self.m.stats["1/code"]["rating"],4)
        self.m.action("start")
        self.tick(1)
        self.m.action("interrupt")
        self.assertEqual(self.m.stats["1/code"]["interrupt"],1)
        self.assertNotIn("complete",self.m.stats["1/code"])

    def test_exceptions(self):
        for ctx in ("unknown","locked","missing","busy","muted","assistant","fps","fight"):
            self.assertFalse(any(self.tick(6,ctx)))
        self.assertFalse(self.m.prompt)

    def test_timing_and_restart(self):
        self.tick(3)
        self.m.action("snooze")
        self.m=Live(self.c,self.m.u.now,self.m.snapshot())
        self.assertEqual(self.m.u.daily,3)
        self.assertEqual(self.tick(5),[False]*4+[True])
        self.assertNotIn("exe",str(self.m.snapshot()))

    def test_night(self):
        self.assertFalse(any("窗外" in a["name"] for a in options(self.c,datetime(2026,1,1,2))))

    def test_controller(self):
        self.assertEqual(library().checkController(),1)
        b=Baselines()
        for _ in range(3):level=b.level("fight",Summary(0,0,0,1,1),8)
        self.assertEqual(level,"high")
        self.assertEqual(b.history["fight"][-1],1)
        self.assertEqual(b.level("fight",Summary(5,0,0,1,1),8),"high")
        self.assertEqual(b.history["fight"][-1],1)

    def test_manual(self):
        self.m.action("start")
        self.tick(5)
        self.m.action("complete")
        self.assertEqual(self.m.stats["manual"],dict(start=1,complete=1))

if __name__=="__main__":unittest.main()
