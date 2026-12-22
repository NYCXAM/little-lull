# Adaptive Eye Care Assistant

Windows 桌面护眼助手。按连续使用时间、当日累计和近期输入活动估计休息时机，在合适的时候给出可忽略的角落提示。估计值不代表医学测量。

## 代码结构

- [core](eyecare/core) 负责计时、负荷、输入强度、画面特征判断、历史和音效合成。只处理标量与配置，不导入 Qt 或平台模块。
- [ui](eyecare/ui) 负责 Qt 主界面、诊断图表、提示和设置。系统能力统一通过 [DesktopServices](eyecare/platforms/__init__.py) 获取。
- [platforms/windows](eyecare/platforms/windows) 包含 DXGI、Direct3D、Raw Input、前台窗口、热键、自启和声音播放。[services.py](eyecare/platforms/windows/services.py) 将原生窗口状态转换成共享的 WindowInfo，输入适配器将 DLL 数据转换成 Summary，画面适配器只向上提供 Frame 和状态。
- [platforms/macos](eyecare/platforms/macos) 仅预留目录。当前只支持 Windows。后续适配时在平台包中实现服务并注册到 backend()，应用名单和快捷键默认值也需按平台配置。

新增算法放入 core，新增界面放入 ui。需要新的系统能力时，先扩展 DesktopServices，再在平台目录实现。运行 `python -m unittest tests.test_platform_boundary` 可检查共享层依赖和原生输入转换。

## 在 Windows 上运行

使用 64 位 Python 3.13、Visual Studio C++ Build Tools 和 Windows SDK。在仓库根目录打开 PowerShell。

~~~powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\silent\build.cmd
.\benchmark\build.cmd
.\歇一会.cmd
~~~

构建脚本仍将采样程序输出到 benchmark、输入 DLL 输出到 silent。急停文件仍是 `benchmark/STOP`。设置中的四套提示音保留原有选择，每套都有独立的四音开始旋律、两组各两音的眨眼双拍和五音结束旋律。

手动启动会打开主页，关闭窗口后保留托盘运行。只有登录自启或显式传入 --tray 时才静默启动。左键打开状态页，右键可暂停、开始休息、切换前台屏幕检测或查看趋势。在「设置 → 提醒」可切换迷你浮窗或昼夜景观伴侣。已运行旧版时，请从托盘退出再启动新版。

[核心重构说明](docs/CORE_REFACTOR.md)记录当前算法、设置、归档口径和验证范围。默认自适应，连续使用、当日时长、近期输入与可选前台屏幕特征共同决定提醒和建议时长。实时诊断可展开查看各项贡献。前台屏幕检测首次需授权，可另选随助手启动。静止无输入只暂停，不会计作休息。

主页每秒更新前台场景、判断依据、游戏时长与近一分钟的输入、亮区、类文字块和画面变化。可将窗口留在副屏。切回助手时保留上个外部应用的判断和时间，图中空白代表缺少样本。游戏静默不会冻结主页。

全屏窗口通过桌面、显示器与排除检查后可尝试 DXGI 检测。已标记的名单游戏默认只按时间和输入估算，如需画面，请在「设置 → 屏幕与计时」单独勾选「允许检测名单游戏画面」。静默例外、仅禁采样、受保护内容和演示模式仍受限制。没有可用画面时主页显示原因。更改原生采样器后需重新编译并重启助手。

卡片可开始、稍后或换一个活动。点击空白或超时会忽略。开始后可在托盘或状态页结束，建议满 60 秒时先提示一次，短建议按实际目标提示。确认完成且达到有效门槛才重置。游戏内提示默认关闭，需在「长时与游戏」单独启用。到期且停手满 10 秒时，游戏角标成功显示后播放一次开始旋律。关闭提示音、夜间静音生效或选择「无声穿透角标」时保持无声。旧版 [联合检测](docs/JOINT_TRIAL.md) 与 [单款游戏实验](docs/GAME_AND_REST.md) 仅供历史对照。

[新增功能和验收记录](docs/NEW_FEATURES.md)涵盖游戏结算、临时专注、前台区域与多屏跟随、HDR 降级、柔音、负荷归因、故障恢复、自启与热键。升级后请重新授权前台屏幕检测。屏幕授权与 Windows 自启相互独立。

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

默认关闭前台屏幕采样。手动开启后在本机处理并丢弃画面，不记录键位、文字、鼠标轨迹或手柄按键。用户设置与汇总在本机 %LOCALAPPDATA%\AdaptiveEyeCare，未纳入仓库。时间线使用合成数据。基准结果只包含测量数据和环境说明。
