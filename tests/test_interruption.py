from datetime import datetime,timedelta
from unittest import TestCase
from eyecare.fight import Interruption
from eyecare.live import defaults,Live
from eyecare.passive import State,regression


class ProtectionTests(TestCase):
    now=datetime(2026,12,21,12)

    def setUp(self):
        self.cost=Interruption()

    def scene(self,**changes):
        self.now+=timedelta(seconds=1)
        values=dict(window=1,ctx="other",full=False,confined=False,controller=False,
                    active=False,moving=False,high=False,sticky=90)
        return self.cost.tick(self.now,**(values|changes))

    def test_controller_and_switch(self):
        self.assertEqual(self.scene(controller=True,moving=True),"immersive")
        for _ in range(89):self.assertEqual(self.scene(),"immersive")
        self.assertEqual(self.scene(),"other")
        self.scene(controller=True)
        self.assertEqual(self.scene(window=2),"other")

    def test_fps_and_cutscene(self):
        for _ in range(3):
            self.assertEqual(self.scene(confined=True,full=True,moving=True,active=True),"immersive")
        for _ in range(50):self.assertEqual(self.scene(full=True),"immersive")
        self.assertEqual(self.scene(ctx="muted"),"muted")

    def test_quns_busy_unlisted_borderless_vs_exclusive(self):
        self.assertEqual(self.scene(ctx="busy",full=True,controller=True,quns_busy=False),"busy")
        self.assertEqual(self.scene(ctx="busy",full=True,quns_busy=True),"busy")
        self.assertEqual(self.scene(ctx="busy",full=True,controller=True,quns_busy=True),"immersive")
        for _ in range(20):
            self.assertEqual(self.scene(ctx="busy",full=True,quns_busy=True),"immersive")
        self.assertEqual(self.scene(ctx="busy",full=True,quns_busy=False),"busy")

    def test_video_and_typing(self):
        self.assertEqual(self.scene(moving=True),"video")
        self.assertEqual(self.scene(),"other")
        for _ in range(4):self.scene(active=True)
        for _ in range(3):
            self.scene()
            self.assertTrue(self.cost.busy)
        self.scene()
        self.assertFalse(self.cost.busy)

    def test_ceiling_and_fallback(self):
        for ctx,level,cap,at in (("video","low","card",4),("code","high","escalate",4),
                                 ("code","low","subtle",1),("code","low","off",None),
                                 ("immersive","high","card",None)):
            m=Live(defaults()|dict(ceiling=cap,adaptive_s=1,max_defer_s=3),self.now)
            seen=[]
            for i in range(1,9):
                m.step(m.u.now+timedelta(seconds=1),ctx,level,lambda:True,
                       passive=lambda a:seen.append(i) or True)
                self.assertIsNone(m.prompt)
            self.assertEqual(seen,[at] if at else [])

    def test_corner_positions_across_dpi(self):
        from PySide6.QtCore import QRect
        from eyecare.passive import corner_position
        for area in (QRect(-1920,0,1920,1080),QRect(0,0,1280,720),QRect(2560,-100,720,1280)):
            x,y=corner_position(area,312,150)
            self.assertTrue(area.contains(QRect(x,y,312,150)))
            self.assertEqual(area.right()-x-311,24)
        self.assertIsNone(corner_position(QRect(0,0,320,180),312,150))

    def test_secondary_borderless(self):
        from dataclasses import replace
        bounds=(-1920,0,0,1080)
        base=State(10,bounds,bounds,"secondary",(1920,1080,144,32,0),bounds,0x90000000,144)
        self.assertTrue(base.borderless)
        self.assertFalse(replace(base,window_style=0x90c00000).borderless)
        for key,value in (("dpi",96),("cursor",(0,0,100,100)),("hwnd",11)):
            self.assertEqual(regression(base,replace(base,**{key:value})),key+"_changed")
