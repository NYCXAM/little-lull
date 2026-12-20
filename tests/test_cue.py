from dataclasses import replace
import unittest
from experiments.cue_trial import State,regression,Mode,c


class CueTests(unittest.TestCase):
    def setUp(self):
        self.state=State(1,(0,0,100,100),(0,0,100,100),"one",(100,100,60,32,0))

    def test_stable(self):
        self.assertEqual(regression(self.state,self.state),"")
        self.assertEqual(c.sizeof(Mode),220)

    def test_fail_closed(self):
        self.assertEqual(regression(self.state,None),"state_unavailable")
        for name,value in dict(hwnd=2,bounds=(0,0,5,5),cursor=(0,0,1,1),display="two",
                               resolution=(100,100,120,32,0)).items():
            self.assertEqual(regression(self.state,replace(self.state,**{name:value})),name+"_changed")
