import tempfile
import unittest
from pathlib import Path
from eyecare.core.workspace import Desk
from eyecare.core.tactile import gesture


class DeskTest(unittest.TestCase):
    def test_rest_and_storage(self):
        with tempfile.TemporaryDirectory() as folder:
            now=[0]
            path=Path(folder)/"desk.json"
            d=Desk(path,lambda:now[0])
            d.data.update(note="明天",tasks=[dict(text="读书",done=False,rounds=0)])
            d.reset(1)
            d.toggle()
            now[0]=20
            d.tick(True)
            now[0]=400
            d.tick(False)
            self.assertEqual(d.left,40)
            now[0]+=40
            self.assertTrue(d.tick(False))
            self.assertFalse(d.tick(False))
            saved=Desk(path)
            self.assertEqual(saved.task["rounds"],1)
            self.assertEqual(saved.data["note"],"明天")
            self.assertIsNone(saved.deadline)

    def test_sounds(self):
        for voice in ("wood","drop","bell","bowl"):
            for kind in ("tick","tap","near","lift","land"):
                self.assertTrue(gesture(kind,35,voice).startswith(b"RIFF"))
