import unittest
from datetime import datetime
from unittest.mock import patch
from eyecare.core.audio import MELODIES, RHYTHMS, RATE, PRESETS, audible, beat_due, synth
from eyecare.platforms.windows.audio import Player
from eyecare.core.live import defaults

class AudioTests(unittest.TestCase):
    def test_wave(self):
        for preset in PRESETS:
            clips=[synth(kind,40,preset) for kind in ("start","finish","beat")]
            self.assertTrue(all(x[:4]==b"RIFF" for x in clips))
            self.assertEqual(len(set(clips)),3)
            for kind, clip in zip(("start","finish","beat"), clips):
                self.assertLess(len(clip), 2 * RATE * 1.8)
                self.assertTrue(3 <= len(MELODIES[preset][kind]) <= 5)
                self.assertEqual(len(MELODIES[preset][kind]), len(RHYTHMS[kind]))
        self.assertFalse(any(synth("start",0)[44:]))
        from array import array
        for preset in PRESETS:
            for kind,low,high in (("start",8000,20000),("finish",8000,22000),("beat",3000,10000)):
                pcm=array("h")
                pcm.frombytes(synth(kind,100,preset)[44:])
                self.assertEqual((pcm[0],pcm[-1]),(0,0))
                self.assertLess(max(map(abs,pcm[:80])),750)  # first 5 ms
                self.assertLess(max(map(abs,pcm[-320:])),80)
                for onset, _, _ in RHYTHMS[kind]:
                    start=int(onset*RATE)
                    self.assertGreater(max(map(abs,pcm[start:start+RATE//8])),1500)
                peak=max(abs(v) for v in pcm)
                self.assertGreaterEqual(peak,low)
                self.assertLessEqual(peak,high)
        with patch("winsound.PlaySound") as play:
            player=Player()
            player.play("beat",30,"wood")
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
