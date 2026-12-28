"""When the surroundings of a theme play during a break."""
from datetime import datetime
import unittest

from eyecare.bridge import HeadlessController


class AmbienceTests(unittest.TestCase):
    def setUp(self):
        self.app = HeadlessController(testing=True)
        self.app.live.c["night_start"], self.app.live.c["night_end"] = 22, 7

    def heard(self):
        return self.app.state_snapshot()["live"]["rest"]["ambience"]

    def test_a_break_that_was_asked_for(self):
        self.app.perform("start_rest")
        self.assertIs(self.heard(), True)
        self.app.perform("save_config", {"config": {"rest_sound": False}})
        self.assertIs(self.heard(), False)  # can be switched on again from the break
        self.app.live.milestone = True
        self.assertIsNone(self.heard())  # over: the reminder sound has the word

    def test_not_without_reminder_sounds_or_in_quiet_hours(self):
        self.app.perform("start_rest")
        c = self.app.live.c
        c.update(sound=False)
        self.assertIsNone(self.app.ambience(datetime(2026, 1, 1, 12)))
        c.update(sound=True, quiet_night=True)
        self.assertIsNone(self.app.ambience(datetime(2026, 1, 1, 23)))
        self.assertIs(self.app.ambience(datetime(2026, 1, 1, 12)), True)

    def test_not_in_a_pomodoro_break_that_began_by_itself(self):
        self.app.perform("desk_pom_skip")  # on to the break
        self.app._pom_rest("quiet")
        self.assertIsNone(self.heard())
        self.app._end_pom_rest()
        self.app._pom_rest("asked")
        self.assertIs(self.heard(), True)
        self.app.live.ctx = "locked"
        self.assertIsNone(self.heard())


if __name__ == "__main__":
    unittest.main()
