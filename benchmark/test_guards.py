import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch
import trial
from trial import execute, ROOT


class TestGuards(unittest.TestCase):
    def test_actual_gates(self):
        with tempfile.TemporaryDirectory() as folder:
            work=Path(folder)
            def blocked(reason,*args):
                p=subprocess.run([ROOT/"bench.exe",*args],cwd=work,capture_output=True,text=True)
                self.assertEqual(p.returncode,2)
                self.assertIn(reason,p.stderr)
            args=["--enable","wgc","0","1","1500","500"]
            blocked("capture_disabled","wgc")
            blocked("missing_exclusions",*args)
            (work/"exclude.txt").write_text("BENCH.EXE\n",encoding="ascii")
            blocked("excluded_app",*args)
            (work/"STOP").touch()
            blocked("capture_disabled",*args)

    def test_monitor_opt_in_independent_of_index(self):
        for index in ("0","1"):
            for flags in ([],["--monitor"]):
                argv=["trial.py","--enable",*flags,"wgc",index,"unused.csv"]
                with patch("sys.argv",argv),patch("trial.execute",side_effect=RuntimeError) as run:
                    self.assertEqual(trial.main(),2)
                    cmd=run.call_args.args[0]
                    self.assertEqual(cmd[3],index)
                    self.assertEqual("--monitor" in cmd,bool(flags))

    def test_monitor_exclusions(self):
        with tempfile.TemporaryDirectory() as folder:
            for api in ("wgc","dxgi"):
                for rule,reason in [("explorer.exe","shared_display"),
                                    ("*.exe","invalid_exclusions")]:
                    (Path(folder)/"exclude.txt").write_text(rule,encoding="ascii")
                    result=subprocess.run([ROOT/"bench.exe","--enable",api,"0","1",
                                           "1500","500","--check-monitor-only"],cwd=folder,
                                           capture_output=True,text=True)
                    self.assertEqual(result.returncode,2)
                    self.assertIn(reason,result.stderr)

    def test_monitor_no_retarget(self):
        launch=Mock(return_value=subprocess.CompletedProcess([],2,"","blocked: display_changed"))
        with self.assertRaises(RuntimeError):
            execute(["--monitor"],launch,Mock())
        self.assertEqual(launch.call_count,1)

    def test_native_guards(self):
        subprocess.run([ROOT/"bench.exe","--self-test"],check=True)

    def test_transient_recovery(self):
        for reason in ("invalid_summary","sustained_overhead","display_changed","HRESULT 887A0026"):
            launch=Mock(side_effect=[subprocess.CompletedProcess([],2,"partial","blocked: "+reason),
                                     subprocess.CompletedProcess([],0,"fresh","")])
            delay=Mock()
            self.assertEqual(execute([],launch,delay),"fresh")
            delay.assert_called_once_with(5)

    def test_hard_stop(self):
        for reason in ("HRESULT 80070005","hdr_or_unknown","shared_display","capture_disabled"):
            launch=Mock(return_value=subprocess.CompletedProcess([],2,"","blocked: "+reason))
            with self.assertRaises(RuntimeError):
                execute([],launch)
            self.assertEqual(launch.call_count,1)

    def test_bounded_retry(self):
        launch=Mock(return_value=subprocess.CompletedProcess([],2,"","blocked: no_valid_frames"))
        with self.assertRaises(RuntimeError):
            execute([],launch,Mock())
        self.assertEqual(launch.call_count,2)

if __name__=="__main__":
    unittest.main()
