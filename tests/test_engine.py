import unittest
from unittest.mock import patch
from eyecare.core.engine import ORDINARY, Usage, suggested_seconds
from eyecare.core.config import ROOT, read
from tests.examples import build, case, cases, code, fps, pdf, replay, segment
from eyecare.core.focus import classify

C = read(ROOT / "settings.json")
CASES = cases


def events(result, policy, text):
    return [r["t"] for r in result["rows"] if text in r["pair"][policy]["event"]]


class ReplayTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.enterClassContext(patch.dict(ORDINARY,input=0,visual=0))  # a second counts as one here
        cls.results = build(C, CASES)

    def test_determinism(self):
        self.assertEqual(self.results, build(C, CASES))

    def test_fight(self):
        r = self.results[0]
        for i, due in enumerate([1500, 800]):
            self.assertEqual(events(r, i, "产生建议"), [due])
            self.assertEqual(events(r, i, "模拟轻提示"), [1572])
            self.assertEqual(r["stats"][i]["longest"], 1572-due)
        self.assertTrue(any("回合中" in row["pair"][1]["timing"] for row in r["rows"]))

    def test_low_input(self):
        game, reading = self.results[1:3]
        for r in (game, reading):
            self.assertEqual(r["rows"][-1]["daily"], 1800)
            self.assertIn("不能证明离开", r["rows"][-1]["note"])
        for i, t in enumerate([1500, 1200]):
            self.assertEqual(events(game, i, "模拟轻提示"), [])
            self.assertEqual(events(reading, i, "模拟轻提示"), [t])

    def test_indefinite(self):
        r = self.results[3]
        self.assertEqual([s["longest"] for s in r["stats"]], [3900, 4600])
        for i in range(2):
            self.assertEqual(len(events(r, i, "产生建议")), 1)
            self.assertFalse(events(r, i, "模拟轻提示"))

    def test_recheck_at_night(self):
        r = self.results[4]
        for i in range(2):
            shown = [row for row in r["rows"] if "模拟轻提示" in row["pair"][i]["event"]]
            self.assertEqual(len(shown), 2)
            self.assertIn("看窗外", shown[0]["pair"][i]["event"])
            self.assertIn("02:00:00", shown[1]["time"])
            self.assertIn("室内", shown[1]["pair"][i]["event"])
            self.assertEqual(shown[1]["pair"][i]["wait"], 28800)

    def test_cancel(self):
        r = self.results[5]
        for i in range(2):
            self.assertEqual(events(r, i, "撤销建议"), [2100])
            self.assertFalse(events(r, i, "模拟轻提示"))

    def test_responses(self):
        r = self.results[6]
        for i, stats in enumerate(r["stats"]):
            self.assertEqual(stats, dict(ignore=2, start=2, interrupt=1,
                                         complete=1, shown=4, longest=0))
            self.assertEqual(events(r, i, "模拟轻提示")[1:], [2400,3300,3900])
            self.assertEqual(events(r, i, "有效休息"), [4011])

    def test_interrupt_after_threshold_keeps_load(self):
        r=replay(case("interrupt",segment(pdf,850),dict(action="start",seconds=100),
                      segment(pdf,1,action="interrupt")),C)
        self.assertEqual(r["rows"][-1]["streak"],851)
        self.assertFalse(events(r,1,"有效休息"))

    def test_clock(self):
        rows = self.results[7]["rows"]
        self.assertEqual(next(r["daily"] for r in rows if r["t"]==120), 0)
        gap = next(r for r in rows if r["t"]==300)
        self.assertEqual((gap["daily"],gap["streak"],gap["missing"]), (60,180,120))
        self.assertTrue(gap["gap"])
        self.assertEqual((rows[-1]["daily"], rows[-1]["streak"]), (120,60))
        self.assertFalse(rows[-1]["gap"])

    def test_independent_input_effects(self):
        rs = self.results[8:]
        self.assertEqual([events(r,1,"产生建议") for r in rs], [[800],[1200],[800]])
        self.assertEqual([events(r,1,"模拟轻提示") for r in rs], [[1600],[1600],[800]])
        self.assertTrue(all(events(r,0,"模拟轻提示")==[1500] for r in rs))

    def test_foreground(self):
        self.assertEqual(classify("CS2.EXE", C["apps"]), "fps")
        self.assertEqual(classify("msedge.exe", C["apps"]), "unknown")
        self.assertEqual(classify("notcs2.exe", C["apps"]), "unknown")

    def test_exact_switch_and_withdraw(self):
        for i, t in enumerate((1500,1200)):
            r = replay(case("switch",segment(pdf,t),segment(fps,60)), C)
            self.assertFalse(events(r,i,"模拟轻提示"))
            r = replay(case("switch",segment(pdf,t+1),segment(fps,60)), C)
            self.assertEqual(events(r,i,"撤下提示"),[t+1])

    def test_limits(self):
        short = case("short",segment(pdf,1500),segment(pdf,700,action="snooze"))
        for i in range(2):
            r = replay(short,C | dict(snooze_s=1,max_break_s=30))
            times = events(r,i,"模拟轻提示")
            self.assertEqual(times[1]-times[0],600)
            self.assertIn("30s",r["rows"][-1]["pair"][i]["activity"])
            for overrides in (dict(ceiling="off"),dict(max_break_s=10)):
                self.assertFalse(events(replay(short,C | overrides),i,"模拟轻提示"))

    def test_break_clears_snooze_only(self):
        r = replay(case("reset",segment(pdf,1500),segment(pdf,1,action="snooze"),
                        dict(context="locked",seconds=60),segment(pdf,1600)),
                   C | dict(snooze_s=28800,away_reset_s=60))
        self.assertEqual(events(r,1,"模拟轻提示"),[1200,2761])
        self.assertEqual(events(r,0,"模拟轻提示"),[1500,3061])

    def test_a_long_day_asks_for_longer_rests_not_shorter_rounds(self):
        r = replay(case("daily",segment(code,800),dict(context="sleep",seconds=60),
                        segment(pdf,1300)), C | dict(daily_after_s=800,away_reset_s=60))
        self.assertEqual(events(r,1,"模拟轻提示"),[2060])
        rests = [suggested_seconds(Usage(None,streak=1200,daily=h*3600),C) for h in (1,2,4,8,12)]
        self.assertEqual(rests,[60,60,75,100,100])

    def test_missing_and_unknown(self):
        r = replay(case("unknown",dict(context="missing",seconds=2400),
                        segment("msedge.exe",1800)),C)
        self.assertEqual(r["rows"][-1]["streak"],1800)
        self.assertFalse(events(r,1,"模拟轻提示"))

if __name__ == "__main__":
    unittest.main()
