from datetime import datetime
import unittest
from eyecare.core.audio import audible
from eyecare.core.live import defaults


class AudioTests(unittest.TestCase):
    def test_quiet(self):
        now=datetime(2026,1,1,23)
        self.assertFalse(audible(defaults() | {"quiet_night":True},now))
        self.assertFalse(audible(defaults() | {"sound":False},now))
        self.assertTrue(audible(defaults(),now))
