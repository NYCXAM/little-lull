import unittest
from datetime import datetime
from unittest.mock import patch
from eyecare.audio import audible,beat_due,synth,Player
from eyecare.live import defaults

class AudioTests(unittest.TestCase):
    def test_wave(self):
        clips=[synth(kind,40) for kind in ("start","finish","beat")]
        self.assertTrue(all(x[:4]==b"RIFF" for x in clips))
        self.assertEqual(len(set(clips)),3)
        self.assertLess(sum(map(len,clips)),60000)
        self.assertFalse(any(synth("start",0)[44:]))
        with patch("winsound.PlaySound") as play:
            player=Player()
            player.play("beat",30)
            play.assert_called_once()
            player.stop()
            play.assert_called_with(None,0)
            player.cache.cleanup()
    def test_slots(self):
        previous=0
        beats=[]
        for i in range(151):
            n=beat_due(i/10,previous)
            if n:
                previous=n
                beats.append(i)
        self.assertEqual(beats,[38,75,113])
    def test_quiet(self):
        now=datetime(2026,1,1,23)
        self.assertFalse(audible(defaults() | {"quiet_night":True},now))
        self.assertFalse(audible(defaults() | {"sound":False},now))
        self.assertTrue(audible(defaults(),now))
