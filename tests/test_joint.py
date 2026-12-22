from dataclasses import replace
from datetime import datetime,timedelta
import unittest
from eyecare.core.live import Live, defaults
from eyecare.core.vision import Signals, Frame, recognize
from eyecare.core.inputs import Summary


class JointTests(unittest.TestCase):
    now=datetime(2026,12,20,12)
    text=Frame(.8,.91,1,.85,.05,.0,.5,.26,22,.02,.075,1,0,0)

    def setUp(self):
        self.s=Signals(self.now.date())
        self.m=Live(defaults()|dict(strategy="adaptive"),self.now)

    def step(self,frame=text,scroll=0,level="low",keys=0,valid=True,reason="",no_pad=True):
        now=self.m.u.now+timedelta(seconds=1)
        s=Summary(keys,0,0,int(valid),1)
        s.other_active=int(bool(keys or scroll))
        s.no_pad=no_pad
        self.s.tick(now,"other",level,s,-1,scroll,(now.timestamp(),frame,reason),"匿名")
        return self.m.step(now,"other",level,lambda:True,
            rates=self.s.rates,still=self.s.still)

    def test_same_input_different_screen(self):
        dense=replace(self.text,text=.65,height=9,density=.38)
        dark=replace(self.text,bright=0,median=.1,p90=.3,text=.02,height=22,density=.01)
        results=[]
        for frame in (dense,dark):
            self.setUp()
            for i in range(1200):
                if self.step(frame,scroll=int(i%4==0)):break
            self.assertTrue(self.m.prompt)
            results.append((self.m.t,self.m.choice()["seconds"]))
            self.assertAlmostEqual(sum(self.m.u.contributions().values()),self.m.u.streak+self.m.visual_bonus)
        self.assertLess(results[0][0],results[1][0])
        self.assertGreater(results[0][1],results[1][1])
        self.assertGreaterEqual(results[1][1],self.m.c["effective_break_s"])
        self.m.action("start")
        self.m.action("complete",60)
        self.assertEqual(self.m.visual_bonus,0)

    def test_delay_static_then_resume(self):
        for no_update in (False,True):
            self.setUp()
            self.m.u.streak=1188
            self.step()
            for _ in range(15):
                self.assertFalse(self.step(None,reason="no_update") if no_update else
                                 self.step(replace(self.text,unchanged=1,change=0)))
            self.assertEqual(self.s.round["coverage"],1 if no_update else 16)
            self.assertEqual(self.m.u.streak,1204)
            self.assertIn("静止",self.m.result["state"])
            due=self.m.p[1].due
            self.assertGreater(self.m.visual_bonus,1)
            self.assertTrue(self.step(scroll=1))
            self.assertEqual(self.m.result["wait"],17-due)

    def test_static_requires_positive_evidence(self):
        still=replace(self.text,unchanged=1,change=0)
        for _ in range(12):self.step(None,reason="no_update")
        self.assertEqual(self.s.still,0)
        for _ in range(12):self.step(still,no_pad=False)
        self.assertEqual(self.s.still,0)
        for _ in range(12):self.step(still)
        self.assertTrue(self.m.still_wait)
        self.step(None,reason="timeout")
        self.assertTrue(self.m.still_wait)  # Missing evidence cannot prove a return.
        self.step(still,valid=False)
        self.assertEqual(self.s.scene[0],"未知")
        self.assertFalse(self.m.still_wait)

    def test_local_video_needs_repeated_region_and_no_scroll(self):
        local=replace(self.text,text=0,height=-1,change=.06,cluster=6)
        self.assertEqual(recognize([local]*3,False,False,False)[:2],("疑似视频","弱"))
        self.assertNotEqual(recognize([local]*3,False,True,False)[0],"疑似视频")
        self.assertNotEqual(recognize([local]*2,False,False,False)[0],"疑似视频")

    def test_real_interval_and_cap(self):
        for enabled,strategy,target in [(True,"adaptive",None),(False,"adaptive",1200),(True,"fixed",1500)]:
            self.setUp()
            self.m.c.update(visual_trial=enabled,strategy=strategy)
            for i in range(1500):
                if self.step(scroll=int(i%5==0)):break
            if target:self.assertEqual(self.m.t,target)
            else:self.assertLess(self.m.t,1200)
            self.assertLessEqual(self.m.visual_bonus,.45*self.m.t)
            if not enabled:self.assertEqual(self.m.visual_bonus,0)

    def test_night_motion_smoothing_and_cap(self):
        from eyecare.core.vision import visual_rate
        f=replace(self.text,bright=1,contrast=1,median=1,text=.8,density=.5,
                  height=5,tint=-.6,saturation=1,change=1)
        day=visual_rate(f,False,0,[0]*10)
        night=visual_rate(f,True,.5,[1]*10)
        self.assertGreater(night["bright"],day["bright"])
        self.assertGreater(night["color"],day["color"])
        self.assertGreater(night["motion"],day["motion"])
        self.assertLessEqual(sum(self.m.habits.scale(night,1.5).values()),.450001)
        self.step(f)
        self.assertLess(sum(self.s.rates.values()),sum(night.values())*.3)
        self.m.c["visual_percent"]=0
        old=self.m.visual_bonus
        self.step(f)
        self.assertEqual(self.m.visual_bonus,old)

    def test_native_scope_and_no_update(self):
        import time
        from eyecare.platforms.windows.capture import Monitor
        monitor=Monitor.__new__(Monitor)
        for frame,reason in ((self.text,""),(None,"no_update")):
            stamp=time.monotonic()
            monitor.latest=(stamp,frame,reason,125)
            self.assertEqual(monitor.sample(125),(stamp,frame,reason))
            self.assertIsNone(monitor.sample(126)[1])
            self.assertNotEqual(monitor.sample(126)[2],"no_update")

    def test_pauses_disabled_and_visual_resume(self):
        self.m.c["idle_pause_s"]=0
        self.step()
        for _ in range(150):self.step(None,reason="no_update")
        self.assertEqual(self.m.u.streak,151)
        self.m.c["idle_pause_s"]=120
        self.step(None,reason="no_update")
        self.assertTrue(self.m.u.idle_paused)
        self.step(replace(self.text,change=.7))
        self.assertFalse(self.m.u.idle_paused)
        self.assertEqual(self.m.u.streak,152)

    def test_idle_freezes_and_resumes(self):
        self.step()
        for _ in range(120):self.step(None,reason="no_update")
        u=self.m.u
        before=(u.daily,u.contributions())
        for _ in range(300):self.step(None,reason="no_update")
        self.assertTrue(u.idle_paused)
        self.assertEqual((u.daily,u.contributions()),before)
        self.assertGreater(u.streak,0)
        self.assertIsNone(self.m.last_break)
        self.step(keys=1)
        self.assertFalse(u.idle_paused)
        self.assertEqual(u.daily,before[0]+1)

    def test_blinking_caret_still_allows_idle_pause(self):
        static=replace(self.text,unchanged=1,change=0,cluster=0)
        caret=replace(self.text,unchanged=0,change=0,cluster=0)
        self.step(static)
        for i in range(125):
            self.step(caret if i%5==0 else static)
        self.assertTrue(self.m.u.idle_paused)
        frozen=self.m.u.streak
        for i in range(10):
            self.step(caret if i%2==0 else static)
        self.assertEqual(self.m.u.streak,frozen)
        self.step(replace(self.text,change=.2,cluster=0))
        self.assertFalse(self.m.u.idle_paused)
        self.assertEqual(self.m.u.streak,frozen+1)

    def test_short_loss_and_privacy_boundary(self):
        for _ in range(10):self.step()
        old=self.m.visual_bonus
        self.step(None,reason="timeout")
        self.assertGreater(self.m.visual_bonus,old)
        self.step(None,reason="protected_content")
        self.assertFalse(self.s.rates)
        self.assertIsNone(self.s.cached)

    def test_missing_picture_cannot_end_idle(self):
        m=self.m
        self.step()
        for still in (120,0,0,0):
            m.step(m.u.now+timedelta(seconds=1),"code","low",lambda:True,
                   still=still,resumed=False)
            self.assertTrue(m.u.idle_paused)
        self.assertEqual(m.u.streak,1)
        m.step(m.u.now+timedelta(seconds=1),"code","low",lambda:True,resumed=True)
        self.assertEqual(m.u.streak,2)

    def test_sleep_and_jitter(self):
        self.step()
        for gap in (5,60,1800):
            self.m.step(self.m.u.now+timedelta(seconds=gap),"code","low",lambda:True)
            self.assertEqual(self.m.u.streak,int(gap!=1800))
        self.assertEqual(self.m.u.missing,65)
        self.assertEqual(self.m.u.away_reset,1)
        self.assertIsNone(self.m.last_break)

    def test_rest_bonus_applies_once(self):
        for long,seconds,interval in [(False,60,1200),(False,89,1200),(False,90,1260),
                (False,120,1320),(False,600,1500),(True,60,900),(True,90,1200),(True,120,1260)]:
            m=Live(defaults()|dict(strategy="adaptive",long_breaks=True),self.now)
            m.u.streak=4000 if long else 1200
            m.action("start")
            m.action("complete",seconds)
            self.assertEqual(m.estimate(),interval)
            self.assertEqual(Live(m.c,self.now,m.snapshot()).estimate(),interval)
            m.action("start")
            m.action("complete",60)
            self.assertEqual(m.estimate(),1200)
