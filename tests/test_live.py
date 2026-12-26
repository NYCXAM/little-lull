from datetime import datetime,timedelta
import sys
import unittest
from unittest.mock import patch
from eyecare.core.engine import ORDINARY
from eyecare.core.live import Live, defaults, category, options
from eyecare.core.inputs import Baselines
if sys.platform == "win32":
    from eyecare.platforms.windows.inputs import Summary, library


class LiveTests(unittest.TestCase):
    def setUp(self):
        self.enterContext(patch.dict(ORDINARY,input=0,visual=0))  # a second counts as one here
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
        self.assertFalse(any(self.tick(20,"muted")))
        self.assertFalse(self.m.prompt)
        self.assertEqual(self.tick(8,"other"),[True]+[False]*7)
        self.assertEqual(self.m.stats["1/other"]["shown"],1)
        self.assertEqual(self.m.stats["1/other"]["wait"],21)
        self.tick(1,"locked")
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
        self.m.action("snooze",wait=9)
        self.assertEqual(self.tick(9),[False]*8+[True])
        self.m.rate("late",4)
        self.m.rate("early",1)
        self.assertEqual(self.m.stats["1/code"]["rating"],4)
        self.m.action("start")
        self.tick(1)
        self.m.action("interrupt")
        self.assertEqual(self.m.stats["1/code"]["interrupt"],1)
        self.assertNotIn("complete",self.m.stats["1/code"])

    def test_exceptions(self):
        for ctx in ("unknown","locked","missing","muted","assistant"):
            self.assertFalse(any(self.tick(6,ctx)))
        self.assertFalse(self.m.prompt)

    def test_full_screen_and_films_are_reminded(self):
        for ctx in ("busy","video"):
            self.setUp()
            self.assertEqual(self.tick(3,ctx),[False,False,True],ctx)
            self.tick(4,ctx)
            self.assertTrue(self.m.prompt)  # and the card stays until it is answered

    def play(self,quiet,**config):
        """When cards come in a game; quiet(second) is how long the hands have rested."""
        m=Live(self.c | dict(max_defer_s=30,cooldown_s=200) | config,self.m.u.now)
        return m,[i for i in range(1,100) if m.step(m.u.now+timedelta(seconds=1),"fps","high",lambda:True,quiet_s=quiet(i))]

    def test_one_card_at_a_lull_in_a_game(self):
        m,shown=self.play(lambda i:max(0,i-10))
        self.assertEqual((shown,m.prompt_trigger),([20],"game_lull"))
        m,shown=self.play(lambda i:0)  # no lull: it comes all the same
        self.assertEqual((shown,m.prompt_trigger),([32],"threshold"))
        self.assertEqual(self.play(lambda i:99)[1],[2])
        self.assertEqual(self.play(lambda i:0,game_cue=False)[1],[2])

    def test_left_alone_or_sealed_waits(self):
        for what in ("quiet_app","sealed"):
            for ctx in ("busy","video","code"):
                self.setUp()
                setattr(self.m,what,True)
                self.assertFalse(any(self.tick(30,ctx)),(what,ctx))
                setattr(self.m,what,False)
                self.assertTrue(any(self.tick(3,ctx)),(what,ctx))

    def test_a_card_nobody_answers_in_a_game(self):
        def go(ctx,n,quiet=99):
            return [i for i in range(1,n+1) if m.step(m.u.now+timedelta(seconds=1),ctx,"low",lambda:True,quiet_s=quiet)]
        def faded():
            m=Live(self.c | dict(adaptive_s=60,fixed_s=60,minimum_s=10,cooldown_s=900,ml_assist=True),self.m.u.now)
            while not m.prompt:m.step(m.u.now+timedelta(seconds=1),"fps","low",lambda:True,quiet_s=99)
            m.fade()
            return m
        m=faded()
        self.assertFalse(m.prompt)
        self.assertEqual(m.timing.resolved("threshold"),0)  # no refusal
        self.assertEqual(go("fps",1000)[0],900)  # the game goes on
        m=faded()
        go("fps",899)
        self.assertEqual(go("fps",300,quiet=0),[181])  # and waits for a lull as before
        m=faded()
        go("fps",30)
        self.assertEqual(go("other",60),[8])  # the game ends
        self.assertEqual(m.prompt_trigger,"post_game")
        m.fade()
        self.assertEqual(go("other",890)[0],120)  # elsewhere it is back sooner
        self.assertEqual(m.timing.resolved("post_game"),0)

    def test_an_untouched_card_comes_back_later_each_time(self):
        def until_shown(m):
            for n in range(1,2000):
                if m.step(m.u.now+timedelta(seconds=1),"code","low",lambda:True):return n
        def fresh(saved=None):
            return Live(self.c | dict(adaptive_s=600,fixed_s=600,minimum_s=600,snooze_s=300,effective_break_s=30),self.m.u.now,saved)
        m=fresh()
        until_shown(m)
        for wait in (120,300,600,900,900):
            m.fade()
            self.assertEqual(m.estimate(),wait)
            self.assertEqual(until_shown(m),wait)
        m.action("snooze")  # the pause before the next card is the one that was asked for
        self.assertEqual(until_shown(m),300)
        m.action("start")
        m.action("interrupt",3)
        self.assertEqual(m.passed,5)  # that was no break
        m.action("start")
        m.action("complete",60)
        until_shown(m)
        m.fade()
        self.assertEqual(until_shown(m),120)
        m.fade()
        m.mark_rested(120)
        self.assertEqual(m.passed,0)
        until_shown(m)
        m.fade()
        again=Live(m.c,m.u.now,m.snapshot())  # started anew in the meantime
        self.assertEqual((again.passed,again.snooze),(1,120))

    def test_a_card_that_came_early_comes_back_too(self):
        m=Live(self.c | dict(adaptive_s=600,fixed_s=600,minimum_s=10),self.m.u.now)
        for _ in range(520):self.assertFalse(m.step(m.u.now+timedelta(seconds=1),"code","low",lambda:True))
        m.step(m.u.now+timedelta(seconds=1),"code","low",lambda:True,boundary="switch")
        self.assertTrue(m.pre_due_note)
        m.fade()
        came=[i for i in range(1,130) if m.step(m.u.now+timedelta(seconds=1),"code","low",lambda:True)]
        self.assertEqual(came,[120])

    def test_the_sound_comes_before_the_card_where_no_card_can(self):
        m=Live(self.c | dict(cooldown_s=20),self.m.u.now)
        m.sealed,rung=True,[]
        for i in range(1,40):
            self.assertFalse(m.step(m.u.now+timedelta(seconds=1),"fps","low",lambda:True,quiet_s=i))
            if m.ring(i,lambda:True):rung.append(i)
        self.assertEqual(rung,[10,30])
        m.sealed=False
        self.assertTrue(any(m.step(m.u.now+timedelta(seconds=1),"other","low",lambda:True) for _ in range(9)))
        self.assertIsNone(m.ring(99,lambda:True))

    def test_timing_and_restart(self):
        self.tick(3)
        self.m.action("snooze")
        self.m=Live(self.c,self.m.u.now,self.m.snapshot())
        self.assertEqual(self.m.u.daily,3)
        self.assertEqual(self.tick(5),[False]*4+[True])
        self.assertNotIn("exe",str(self.m.snapshot()))

    def test_night(self):
        self.assertFalse(any("窗外" in a["name"] for a in options(self.c,datetime(2026,1,1,2))))

    @unittest.skipUnless(sys.platform == "win32", "Windows native input.dll controller test")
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
