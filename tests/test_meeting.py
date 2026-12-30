"""No card in a meeting, and none in the middle of a sentence."""
from datetime import datetime, timedelta
import sys
import unittest
from unittest.mock import MagicMock, Mock

from eyecare.bridge import HeadlessController, OWN_CAMERA_S
from eyecare.core.inputs import Summary
from eyecare.core.live import Live, defaults
from eyecare.core.meeting import ENDLESS_S, GRACE_S, Meeting
from eyecare.platforms import Availability, MediaUse, WindowInfo

NOW = datetime(2026, 3, 2, 14)


class Length(unittest.TestCase):
    def test_begins_at_once_and_ends_after_a_while(self):
        m = Meeting()
        self.assertFalse(m.tick(False))
        self.assertTrue(m.tick(True))
        self.assertEqual([m.tick(False) for _ in range(GRACE_S)], [True] * (GRACE_S - 1) + [False])
        self.assertTrue(m.tick(True))

    def test_unknown_is_no_meeting(self):
        self.assertFalse(any(Meeting().tick(None) for _ in range(5)))

    def test_a_program_that_never_lets_go(self):
        m = Meeting()
        held = [m.tick(True) for _ in range(ENDLESS_S + 100)]
        self.assertEqual(sum(held), ENDLESS_S - 1)
        for _ in range(GRACE_S):
            m.tick(False)
        self.assertTrue(m.tick(True))

    def test_a_computer_that_slept(self):
        m = Meeting()
        m.tick(True)
        self.assertFalse(m.tick(False, 600))


class Typing(unittest.TestCase):
    def live(self, **config):
        return Live(defaults() | dict(adaptive_s=5, minimum_s=5) | config, NOW)

    def shown(self, m, typing, n=400, ctx="code", level="normal"):
        """The seconds at which a card came, with typing(second)."""
        return [i for i in range(1, n) if m.step(m.u.now + timedelta(seconds=1), ctx, level, lambda: True, typing=typing(i))]

    def test_three_minutes_at_most(self):
        for level in ("normal", "high"):
            for ctx in ("code", "other", "busy"):
                self.assertEqual(self.shown(self.live(), lambda i: True, ctx=ctx, level=level), [184 if level == "high" else 185], (ctx, level))

    def test_comes_when_the_hands_stop(self):
        self.assertEqual(self.shown(self.live(), lambda i: i <= 60), [62])
        self.assertEqual(self.shown(self.live(), lambda i: i <= 60 and i % 2), [61])  # one second without keys is no stop
        self.assertEqual(self.shown(self.live(), lambda i: False), [5])

    def test_a_meeting_does_not_use_up_the_patience(self):
        m = self.live()
        m.meeting = True
        self.assertEqual(self.shown(m, lambda i: True, 1000), [])
        m.meeting = False
        self.assertEqual(self.shown(m, lambda i: i <= 60), [62])

    def test_nor_does_putting_it_off(self):
        m = self.live()
        self.assertTrue(self.shown(m, lambda i: False, 6))
        m.action("snooze", wait=300)
        self.assertEqual(self.shown(m, lambda i: i <= 350, 500), [352])


class InMeeting(unittest.TestCase):
    def setUp(self):
        self.c = HeadlessController(testing=True)
        self.b = self.c.backend = MagicMock(BROWSERS=set())
        self.b.is_game_app.side_effect = lambda exe: exe == "game.exe"
        self.b.media_use.return_value = MediaUse(False, False)
        self.c.backlight = self.c.game_process = self.c.dimmer = None
        self.c._allowed_shell = lambda: Availability.AVAILABLE
        self.now = self.c.live.u.now = NOW
        self.c.live.change_settings(self.c.live.c | dict(adaptive_s=60, fixed_s=60, minimum_s=30, checkin=False, min_break_s=15))

    def use(self, n, exe="notes.exe"):
        self.b.foreground_id.return_value, self.b.foreground_exe.return_value = hash(exe), exe
        self.b.snapshot.return_value = WindowInfo(hash(exe), False, False, 96, 109)
        for _ in range(n):
            self.now += timedelta(seconds=1)
            self.c.sample((self.now, exe, exe, Summary(clicks=1, moving=3, valid=1, session=1), -1, -1))
        return bool(self.c.live.prompt)

    def test_waits_for_the_end(self):
        self.b.media_use.return_value = MediaUse(True, None, ("zoom.exe",))
        self.assertFalse(self.use(300))
        self.assertEqual(self.c.state_snapshot()["live"]["meeting"], dict(apps=["zoom.exe"]))
        self.assertGreater(self.c.live.u.streak, 250)  # the eyes work all the same
        self.b.media_use.return_value = MediaUse(False, None)
        self.assertFalse(self.use(GRACE_S - 5))
        self.assertTrue(self.use(20))
        self.assertIsNone(self.c.state_snapshot()["live"]["meeting"])

    def test_takes_a_card_back(self):
        self.assertTrue(self.use(120))
        self.b.media_use.return_value = MediaUse(False, True)
        self.assertFalse(self.use(4))

    def test_switched_off_or_not_known(self):
        for off, use in ((True, MediaUse(True, True)), (False, MediaUse()), (False, "nonsense")):
            self.setUp()
            self.c.live.c["meeting_quiet"] = not off
            self.b.media_use.return_value = use
            self.assertTrue(self.use(120), use)
            self.assertEqual(self.b.media_use.called, not off)

    def test_the_background_sound_stops_even_if_the_reminders_go_on(self):
        self.c.live.c.update(meeting_quiet=False, rest_sound="always")
        self.use(5)
        self.assertTrue(self.c.ambience(self.now))
        self.b.media_use.return_value = MediaUse(True, None, ("zoom.exe",))
        self.assertTrue(self.use(120))
        self.assertFalse(self.c.ambience(self.now))
        self.assertIsNone(self.c.state_snapshot()["live"]["meeting"])

    def test_a_failure_leaves_the_reminders(self):
        self.b.media_use.side_effect = OSError
        self.assertTrue(self.use(120))

    def test_voice_chat_in_a_game(self):
        self.b.media_use.return_value = MediaUse(True, False, ("zoom.exe",))
        self.use(5, "game.exe")
        self.assertFalse(self.c.live.meeting)
        self.use(5)
        self.assertTrue(self.c.live.meeting)

    def test_a_voice_channel_is_no_meeting(self):
        self.b.media_use.return_value = MediaUse(True, True, ("discord.exe",))
        self.assertTrue(self.use(120))
        self.b.media_use.return_value = MediaUse(True, False, ("discord.exe", "zoom.exe"))
        self.assertFalse(self.use(4))
        self.assertEqual(self.c.state_snapshot()["live"]["meeting"], dict(apps=["zoom.exe"]))

    def test_says_when_the_camera_may_be_our_own(self):
        def told():
            return self.b.media_use.call_args.args[0]
        self.use(4)
        self.assertFalse(told())
        self.c.live.c["camera"] = True
        self.use(4)
        self.assertTrue(told())
        self.c.live.c["camera"] = False
        self.use(2)
        self.assertTrue(told())
        self.use(OWN_CAMERA_S + 2)
        self.assertFalse(told())

    def test_the_pomodoro_is_quiet_too(self):
        self.b.media_use.return_value = MediaUse(True)
        self.use(3)
        self.c.perform("desk_pom_toggle")
        self.c.desk.tick = Mock(return_value="break")
        self.use(1)
        self.assertEqual((self.c.last_toast["kind"], self.c.last_toast["sound"]), ("pomodoro_break", None))
        self.assertEqual(self.c.pom_card, "")


class Windows(unittest.TestCase):
    RUNNING = {1: ("explorer.exe", 0), 10: ("adaptive-eye-care.exe", 1), 11: ("msedgewebview2.exe", 10), 12: ("msedgewebview2.exe", 11),
               20: ("ms-teams.exe", 1), 21: ("msedgewebview2.exe", 20), 22: ("msedgewebview2.exe", 21), 30: ("nvidia broadcast.exe", 1)}

    def test_who_it_is(self):
        from eyecare.platforms.windows import media
        self.assertEqual(media.names([12, 11, 10, 30, 99], self.RUNNING), set())
        self.assertEqual(media.names([22, 12], self.RUNNING), {"ms-teams.exe"})

    def test_reading(self):
        from eyecare.platforms.windows import media
        def says(*pids):
            def ask(out, room):
                out[:len(pids)] = pids
                return len(pids)
            return ask
        watch = media.Watch(running=lambda: self.RUNNING)
        self.assertEqual(watch.read(Mock(microphoneUsers=says(22), cameraUsers=says(12))), MediaUse(True, False, ("ms-teams.exe",)))
        self.assertEqual(watch.read(Mock(microphoneUsers=says(), cameraUsers=lambda out, room: -1)), MediaUse(False, None))

    def test_without_the_library(self):
        from eyecare.platforms.windows import media
        watch = media.Watch(load=Mock(side_effect=OSError))
        self.assertEqual(watch.use(), MediaUse())
        watch.thread.join(5)
        self.assertEqual(watch.use(), MediaUse())
        self.assertEqual(watch.load.call_count, 1)

    @unittest.skipUnless(sys.platform == "win32", "Windows native media.dll")
    def test_native(self):
        from eyecare.platforms.windows import media
        lib = media.library()
        lib.beginMedia()
        try:
            self.assertIsNotNone(media.users(lib.microphoneUsers))  # also with no microphone at all
            media.users(lib.cameraUsers)  # may not know before the first report
        finally:
            lib.endMedia()


if __name__ == "__main__":
    unittest.main()
