from datetime import datetime,timedelta,timezone
import unittest

from eyecare.core.daylight import daylight,options
from eyecare.core.live import defaults, upgrade, Live
from eyecare.core.inputs import Summary
from eyecare.core.vision import Frame, Signals, recognize
from experiments.paired import Pair


class DaylightTests(unittest.TestCase):
    def test_boundary(self):
        c=defaults() | dict(sunset=16*60+50)
        for hour,minute,expected in [(16,49,True),(16,50,False),(17,0,False),(21,59,False),(2,0,False)]:
            now=datetime(2026,12,1,hour,minute)
            self.assertEqual(any(a.get("daylight") for a in options(c,now)),expected)
            self.assertTrue(any(a["name"]=="室内远眺" for a in options(c,now)))
        self.assertTrue(c["sound"])
        self.assertFalse(daylight(defaults(),datetime(2026,12,1,17))[0])

    def test_auto_and_manual(self):
        c=defaults() | dict(solar=True,lat=39,lon=-77)
        now=datetime(2026,6,20,19,tzinfo=timezone(timedelta(hours=-4)))
        self.assertTrue(daylight(c,now)[0])
        self.assertFalse(daylight(c,now.replace(hour=4))[0])
        self.assertFalse(daylight(c|{"dark_date":str(now.date())},now)[0])
        self.assertTrue(daylight(c|{"dark_date":str(now.date())},now+timedelta(days=1))[0])
        self.assertFalse(daylight(c|{"lat":""},now)[0])
        self.assertTrue(daylight(c|{"lat":""},now.replace(hour=10))[0])
        self.assertFalse(daylight(c|{"early":120},now)[0])

    def test_legacy(self):
        c=upgrade({"activities":[dict(name="改名",day=False)]})
        self.assertTrue(c["activities"][0]["daylight"])
        self.assertFalse(c["activities"][0]["day"])
        self.assertEqual(len(c["activities"]),7)

    def test_short_break(self):
        m=Live(defaults(),datetime(2026,12,1,13))
        m.u.streak=500
        m.replace("轻柔完整眨眼")
        m.action("start")
        m.timer_elapsed()
        m.action("complete")
        self.assertEqual(m.u.streak,500)
        self.assertEqual(m.stats["activity/轻柔完整眨眼"]["complete"],1)


class SignalTests(unittest.TestCase):
    f=Frame(.8,.9,1,.8,.1,-.1,.4,.5,11,.02,.3,.5)
    now=datetime(2026,12,1,12)

    def setUp(self):
        self.obs=Signals(self.now.date())

    def tick(self,i,frame=f,keys=0,scroll=0,reset=False):
        self.obs.tick(self.now+timedelta(seconds=i),"other","low",Summary(keys,0,0,1,1),
                      -1,scroll,(i,frame,"timeout"),"浏览器",reset=reset)

    def test_no_app_name(self):
        self.tick(1)
        self.tick(1)  # A duplicate sample must not double exposure.
        self.assertEqual(self.obs.scene[0],"疑似阅读")
        self.tick(2,keys=3)
        self.tick(3,keys=3)
        self.assertEqual(self.obs.scene[0],"疑似编辑")
        self.tick(4,None)
        self.assertEqual(self.obs.round["coverage"],3)
        self.assertEqual(self.obs.round["overlap"],3)
        self.assertIn("超时",self.obs.lines()[2])
        self.tick(9,scroll=4)
        self.assertEqual(self.obs.round["wheel"],1)
        self.assertEqual(self.obs.round["observed"],5)
        self.tick(10,reset=True)
        self.assertEqual(self.obs.round["coverage"],1)
        self.assertEqual(self.obs.today["coverage"],5)
        self.tick(86401)
        self.assertEqual(self.obs.today["coverage"],1)

    def test_motion_needs_repetition_and_no_scroll(self):
        from dataclasses import replace
        f=replace(self.f,change=.8)
        self.assertNotEqual(recognize([f],False,False,False)[0],"疑似视频")
        self.assertEqual(recognize([f,f],False,False,False)[0],"疑似视频")
        self.assertNotEqual(recognize([f,f],False,True,False)[0],"疑似视频")
        self.assertEqual(recognize([f,f],False,True,False)[0],"疑似阅读")
        self.assertNotEqual(recognize([f,f,self.f],False,False,False)[0],"疑似视频")
        self.assertNotEqual(recognize([f,replace(f,height=26)],False,True,False)[0],"疑似阅读")

    def test_duplicate_frame_does_not_credit_next_second(self):
        self.tick(1)
        self.obs.tick(self.now+timedelta(seconds=2),"other","low",Summary(1,0,0,1,1),
                      -1,0,(1,self.f,""),"浏览器")
        self.assertEqual(self.obs.round["coverage"],1)
        self.assertEqual(self.obs.round["input"],2)
        self.assertEqual(self.obs.baseline[False][0],1)
        self.assertIn("没有新样本",self.obs.lines()[2])
        self.tick(3)
        self.assertEqual(self.obs.round["coverage"],2)

    def test_stale_visual_pending(self):
        for ctx,indicator in [("code",-1),("unknown",3),("code",3)]:
            pair=Pair(defaults(),self.now)
            for _ in range(1071):pair.tick("code","low",3)
            pair.tick("code","high",3)
            self.assertIsNotNone(pair.policies[1].due)
            pair.tick(ctx,"low",indicator)
            if ctx=="code" and indicator==3:
                self.assertEqual(pair.outcomes[1]["first_cue"],1073)
            else:
                self.assertIsNone(pair.outcomes[1]["first_cue"])
                pair.tick("code","low",3)
                self.assertIsNone(pair.outcomes[1]["first_cue"])

    def test_motion_and_scene_totals(self):
        from dataclasses import replace
        from eyecare.core.vision import motion_label
        moved=replace(self.f,change=.62)
        self.assertEqual(motion_label([moved],False),"单次切换")
        self.assertEqual(motion_label([moved,moved],True),"近期滚动")
        self.tick(1,moved)
        self.tick(2,moved)
        self.tick(3,None)
        self.assertEqual(self.obs.round["covered_疑似视频"],1)
        self.assertEqual(self.obs.round["motion_持续大范围变化"],1)
        self.assertIn("视频 0:01",self.obs.lines()[1])
        self.assertEqual(self.obs.round["coverage"],2)
