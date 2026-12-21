# Adaptive Eye Care Assistant

Windows 桌面护眼助手。按连续使用时间、当日累计和近期输入活动估计休息时机，在合适的时候给出可忽略的角落提示。估计值不代表医学测量。

## 在 Windows 上运行

使用 64 位 Python 3.13、Visual Studio C++ Build Tools 和 Windows SDK。在仓库根目录打开 PowerShell。

~~~powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\silent\build.cmd
.\benchmark\build.cmd
.\歇一会.cmd
~~~

状态页可开启[主屏与输入联合检测](docs/OBSERVATION.md)，查看最近任务、亮度、文字行、画面变化、输入和本轮/今日时长。[读写试用与实测记录](docs/JOINT_TRIAL.md)说明联合证据如何影响自适应间隔、静止时如何等待，以及休息时长怎样改变下一轮。默认手动窗外时段为 07:00–17:00，可在日照设置中修改或使用粗略坐标计算。

直接点通知里的「开始休息」进入倒计时。一分钟后响一次，短活动按原时长提示，之后继续计时，点击「结束休息」才结束。点通知其他区域或不操作都会忽略本轮建议。左键单击托盘里的绿色眼睛打开状态页，右键可暂停或退出。普通应用默认允许有声提醒，已配置的游戏保持静默。在「设置 → 应用」勾选已打开的应用即可静默，无需填写路径。详见[试用说明](docs/STAGE4.md)。

[第五阶段提示安全测试](docs/STAGE5.md)记录了格斗、FPS、本地视频和模拟会议的单次实测。可在「设置 → 长时与游戏」单独开启[街霸 6 停手提示与长时休息](docs/GAME_AND_REST.md)。

## 开发与验证

| 目录 | 用途 |
| --- | --- |
| [eyecare](eyecare) | 桌面入口、决策引擎、前台分类和[合成回放](docs/REPLAY.md) |
| [silent](silent) | Windows 原生输入聚合模块和[静默试验](silent/README.md) |
| [benchmark](benchmark) | 独立的屏幕采样实验与[实测记录](benchmark/REPORT.md) |
| [tests](tests) | 决策、控制器和桌面检查 |
| [docs](docs) | [项目目标](docs/DEVELOPMENT_BRIEF.md)与[开发计划](docs/DEVELOPMENT_PLAN.md) |

~~~powershell
.\.venv\Scripts\python.exe -m unittest -v
.\.venv\Scripts\python.exe -m eyecare.demo
.\.venv\Scripts\python.exe -m tests.check_desktop
.\benchmark\build.cmd
.\.venv\Scripts\python.exe -m unittest discover -s benchmark
~~~

桌面检查短暂显示无声测试提示。合成回放生成本地 replay.html。编译前先退出正在使用相同 DLL 的助手。独立采样实验必须按[实验说明](benchmark/README.md)显式开启。

## 隐私

默认关闭主屏采样。手动开启后在本机处理并丢弃画面，不记录键位、文字、鼠标轨迹或手柄按键。用户设置与汇总在本机 %LOCALAPPDATA%\AdaptiveEyeCare，未纳入仓库。时间线使用合成数据。基准结果只包含测量数据和环境说明。
