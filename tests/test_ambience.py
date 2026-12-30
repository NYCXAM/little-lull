"""When the surroundings of a theme play."""
from datetime import datetime
import unittest

from eyecare.bridge import HeadlessController
from eyecare.core.engine import validate
from eyecare.core.live import defaults, upgrade


class AmbienceTests(unittest.TestCase):
    def setUp(self):
        self.app = HeadlessController(testing=True)
        self.app.live.c["night_start"], self.app.live.c["night_end"] = 22, 7

    def heard(self):
        return self.app.state_snapshot()["live"]["ambience"]

    def choose(self, when):
        self.assertTrue(self.app.perform("save_config", {"config": {"rest_sound": when}})["ok"])

    def test_a_break_that_was_asked_for(self):
        self.assertIs(self.heard(), False)
        self.app.perform("start_rest")
        self.assertIs(self.heard(), True)
        self.choose("off")
        self.assertIs(self.heard(), False)
        self.choose("rest")
        self.app.live.milestone = True
        self.assertIs(self.heard(), False)  # over: the reminder sound has the word

    def test_all_the_time(self):
        self.choose("always")
        self.assertIs(self.heard(), True)
        self.app.interruption.quiet = 600
        self.assertIs(self.heard(), False)  # nobody there: the computer may go to sleep
        self.app.perform("start_rest")
        self.assertIs(self.heard(), True)  # in a rest there is no input either
        self.app.live.milestone = True
        self.assertIs(self.heard(), False)
        self.app.interruption.quiet = 0
        self.assertIs(self.heard(), True)

    def test_never_behind_a_locked_screen_or_in_a_meeting(self):
        for when in ("always", "rest"):
            self.choose(when)
            self.app.perform("start_rest")
            for ctx, meeting, plays in (("code", False, True), ("locked", False, False), ("sleep", False, False), ("code", True, False)):
                self.app.live.ctx, self.app.talking = ctx, meeting
                self.assertIs(self.app.ambience(self.app.live.u.now), plays, (when, ctx, meeting))
            self.app.live.ctx, self.app.talking = "code", False

    def test_not_while_everything_is_paused(self):
        for when in ("always", "rest"):
            self.choose(when)
            self.app.perform("start_rest")
            self.assertIs(self.heard(), True)
            self.app.perform("toggle_pause")
            self.assertIs(self.heard(), False)
            self.app.perform("toggle_pause")
            self.assertIs(self.heard(), True)
            self.assertEqual(self.app.live.c["rest_sound"], when)

    def test_the_switch_it_used_to_be(self):
        for old, new in ((True, "rest"), (False, "off"), ("always", "always")):
            self.assertEqual(upgrade(defaults() | {"rest_sound": old})["rest_sound"], new)
        self.assertEqual(defaults()["rest_sound"], "rest")
        with self.assertRaises(ValueError):
            validate(defaults() | {"rest_sound": True})

    def test_not_without_reminder_sounds_or_in_quiet_hours(self):
        self.app.perform("start_rest")
        c = self.app.live.c
        c.update(sound=False)
        self.assertFalse(self.app.ambience(datetime(2026, 1, 1, 12)))
        c.update(sound=True, quiet_night=True)
        self.assertFalse(self.app.ambience(datetime(2026, 1, 1, 23)))
        self.assertIs(self.app.ambience(datetime(2026, 1, 1, 12)), True)

    def test_not_in_a_pomodoro_break_that_began_by_itself(self):
        self.app.perform("desk_pom_skip")  # on to the break
        self.app._pom_rest("quiet")
        self.assertIs(self.heard(), False)
        self.app._end_pom_rest()
        self.app._pom_rest("asked")
        self.assertIs(self.heard(), True)
        self.app.live.ctx = "locked"
        self.assertIs(self.heard(), False)


if __name__ == "__main__":
    unittest.main()
